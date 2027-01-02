import { readFileSync } from 'fs';
import path from 'path';
import { describe, expect, it } from 'vitest';
import scripts from '@/data/teach/scripts.json';
import type { TeachBeat } from '@/lib/teach/types';
import { livingPlan, livingSpokenLines } from '@/lib/living/beats';
import { cursorsOf } from '@/lib/living/scene';
import { fracBoardAt, tokensText } from '@/lib/living/fractions/board';
import { buildFractionsScene, parseKeyed } from '@/lib/living/fractions/build';
import { fractionsProblems, lineTrue } from '@/lib/living/fractions/checks';
import { figureAgrees, fractionsFromLesson, parseGiven } from '@/lib/living/fractions/fromLesson';
import type { FractionsScene, SymToken } from '@/lib/living/fractions/types';
import { fracName, mixedName, pieceName } from '@/lib/living/fractions/words';

interface BankQuestion {
  id: string;
  source?: string;
  node?: string;
  options: Array<{ id: string; text: string }>;
  correctAnswer: string;
}

const LESSONS = scripts as unknown as Record<string, { beats: TeachBeat[] }>;
const QUESTIONS = JSON.parse(readFileSync(path.join(process.cwd(), 'data', 'bank', 'grade5', 'gr5_fractions.json'), 'utf8')) as BankQuestion[];

function correctText(q: BankQuestion): string {
  const opt = q.options.find((o) => o.id === q.correctAnswer) ?? q.options['ABCD'.indexOf(q.correctAnswer)];
  return opt ? opt.text : '';
}

function sceneFor(id: string): FractionsScene {
  const q = QUESTIONS.find((x) => x.id === id) as BankQuestion;
  const living = fractionsFromLesson(id, LESSONS[id].beats, correctText(q));
  if (!living) throw new Error('no scene for ' + id);
  return living.scene;
}

function keyedMatches(scene: FractionsScene, keyed: string): boolean {
  const answer = scene.lines.find((l) => l.kind === 'answer');
  if (!answer?.ringAt) return false;
  const t = answer.tokens[answer.ringAt.token];
  const written = answer.ringAt.top ? (t.kind === 'frac' ? String(t.n) : '') : answer.ringAt.bottom ? (t.kind === 'frac' ? String(t.d) : '') : tokensText([t]);
  return written === keyed.replace(/\s+/g, ' ').trim();
}

describe('fractions board: names and parsing', () => {
  it('says fractions as names from the table', () => {
    expect(fracName(2, 10)).toBe('two tenths');
    expect(fracName(1, 4)).toBe('one quarter');
    expect(fracName(25, 35)).toBe('twenty-five thirty-fifths');
    expect(fracName(1, 2)).toBe('one half');
    expect(pieceName(48)).toBe('forty-eighth');
    expect(pieceName(49)).toBeNull();
    expect(mixedName(11, 9)).toBe('one whole and two ninths');
    expect(mixedName(9, 9)).toBeNull();
  });

  it('reads the given lines', () => {
    expect(parseGiven('2/10 + 6/10 = ?')).toEqual({ shape: 'add', x: { n: 2, d: 10 }, y: { n: 6, d: 10 } });
    expect(parseGiven('13/15 − 2/3 = ?')).toEqual({ shape: 'subtract', x: { n: 13, d: 15 }, y: { n: 2, d: 3 } });
    expect(parseGiven('Which is greater: 3/4 or 2/8?')).toEqual({ shape: 'compare', x: { n: 3, d: 4 }, y: { n: 2, d: 8 } });
    expect(parseGiven('5/7 = ?/35')).toEqual({ shape: 'equivalent', x: { n: 5, d: 7 }, d: 35 });
    expect(parseGiven('3/4 of 36 = ?')).toEqual({ shape: 'ofAmount', x: { n: 3, d: 4 }, total: 36 });
    expect(parseGiven('Dev: 24 marbles, gives away 1/6')).toEqual({ shape: 'setLeft', who: 'Dev', total: 24, item: 'marbles', x: { n: 1, d: 6 } });
    for (const t of ['1/2 − 1/4 − 1/3 + 1/6 = ?', '6 + □/8 = 7 3/8', '52/68 = ?/153 extra', 'Which is equal to 36/54?']) {
      expect(parseGiven(t), t).toBeNull();
    }
    expect(parseKeyed('4/5')).toEqual({ kind: 'frac', n: 4, d: 5 });
    expect(parseKeyed('27')).toEqual({ kind: 'num', v: 27 });
    expect(parseKeyed('5 1/10')).toBeNull();
    expect(parseKeyed('₹180')).toBeNull();
  });

  it('checks written lines exactly', () => {
    const F = (n: number, d: number): SymToken => ({ kind: 'frac', n, d });
    const N = (v: number): SymToken => ({ kind: 'num', v });
    expect(lineTrue([F(2, 10), { kind: 'op', op: '+' }, F(6, 10), { kind: 'op', op: '=' }, F(4, 5)])).toBe(true);
    expect(lineTrue([F(2, 10), { kind: 'op', op: '+' }, F(6, 10), { kind: 'op', op: '=' }, F(8, 20)])).toBe(false);
    expect(lineTrue([F(3, 4), { kind: 'op', op: 'of' }, N(36), { kind: 'op', op: '=' }, N(27)])).toBe(true);
    expect(lineTrue([F(6, 8), { kind: 'op', op: '>' }, F(2, 8)])).toBe(true);
    expect(lineTrue([F(2, 8), { kind: 'op', op: '>' }, F(6, 8)])).toBe(false);
  });
});

describe('fractions board: the truth rules catch broken scenes', () => {
  const base = () => sceneFor('BOOST_EXT_G5_WS_B7_002_05');

  it('a sound scene has no problems', () => {
    expect(fractionsProblems(base())).toEqual([]);
  });

  it('catches a picture that is not worth its symbol', () => {
    const s = base();
    const pic = s.lines[2].frames.find((f) => f.picture)!;
    if (pic.picture?.kind === 'bar') pic.picture.runs[0].count += 1;
    expect(fractionsProblems(s).length).toBeGreaterThan(0);
  });

  it('catches a ring that is not the key', () => {
    const s = base();
    s.answer.keyed = '8/10';
    expect(fractionsProblems(s).some((p) => p.includes('the ring shows'))).toBe(true);
  });

  it('catches a plumb line that lies', () => {
    const s = sceneFor('BOOST_EXT_G5_WS_B7_020_05');
    const stmt = s.lines.find((l) => l.kind === 'statement')!;
    const f = stmt.frames.find((x) => x.lineUp)!;
    f.lineUp = { rows: [f.lineUp!.rows[1], f.lineUp!.rows[0]], claim: 'greater' };
    expect(fractionsProblems(s).some((p) => p.includes('"greater"'))).toBe(true);
  });

  it('catches a cut that does not keep the amount', () => {
    const s = sceneFor('BOOST_EXT_G5_WS_B7_010_07');
    const cut = s.lines[1].frames[0];
    if (cut.picture?.kind === 'bar') cut.picture.runs[0].count -= 1;
    expect(fractionsProblems(s).length).toBeGreaterThan(0);
  });

  it('catches a forbidden word', () => {
    const s = base();
    s.lines[0].frames[0].say = 'That is wrong.';
    expect(fractionsProblems(s).some((p) => p.includes('never use'))).toBe(true);
  });

  it('refuses pieces too thin to see on a phone', () => {
    // 2/8 or 3/7 needs fifty-sixths (thinner than the owner's 1/48 limit).
    expect(buildFractionsScene({ id: 't', title: 't', question: { shape: 'compare', x: { n: 2, d: 8 }, y: { n: 3, d: 7 } }, keyed: '3/7' })).toBeNull();
    // Forty-eighths are 5 px on a 390 px phone, under the shared tape's 6 px (MIN_PART_PX): refused too.
    expect(buildFractionsScene({ id: 't', title: 't', question: { shape: 'equivalent', x: { n: 3, d: 8 }, d: 48 }, keyed: '18' })).toBeNull();
    // Fortieths are fine.
    expect(buildFractionsScene({ id: 't', title: 't', question: { shape: 'equivalent', x: { n: 7, d: 8 }, d: 40 }, keyed: '35' })).not.toBeNull();
  });

  it('refuses an answer that disagrees with the key', () => {
    expect(buildFractionsScene({ id: 't', title: 't', question: { shape: 'add', x: { n: 2, d: 10 }, y: { n: 6, d: 10 } }, keyed: '8/20' })).toBeNull();
    expect(buildFractionsScene({ id: 't', title: 't', question: { shape: 'ofAmount', x: { n: 3, d: 4 }, total: 36 }, keyed: '28' })).toBeNull();
    expect(buildFractionsScene({ id: 't', title: 't', question: { shape: 'compare', x: { n: 3, d: 4 }, y: { n: 2, d: 8 } }, keyed: '2/8' })).toBeNull();
  });

  it('agrees with the lesson figure or refuses', () => {
    expect(figureAgrees({ shape: 'add', x: { n: 2, d: 10 }, y: { n: 6, d: 10 } }, { kind: 'fractionBars', bars: [{ parts: 10, shaded: 2 }, { parts: 10, shaded: 6 }] })).toBe(true);
    expect(figureAgrees({ shape: 'add', x: { n: 2, d: 10 }, y: { n: 6, d: 10 } }, { kind: 'fractionBars', bars: [{ parts: 10, shaded: 3 }, { parts: 10, shaded: 6 }] })).toBe(false);
    expect(figureAgrees({ shape: 'ofAmount', x: { n: 3, d: 4 }, total: 36 }, { kind: 'set', total: 36, groups: 4 })).toBe(true);
    expect(figureAgrees({ shape: 'ofAmount', x: { n: 3, d: 4 }, total: 36 }, { kind: 'set', total: 36, groups: 3 })).toBe(false);
  });
});

describe('Grade 5 fractions: every question with a lesson', () => {
  let withLesson = 0;
  let made = 0;
  const byShape: Record<string, number> = {};
  for (const q of QUESTIONS) {
    const lesson = LESSONS[q.id];
    if (!lesson) continue;
    withLesson++;
    const living = fractionsFromLesson(q.id, lesson.beats, correctText(q));
    if (!living) continue;
    made++;
    byShape[living.scene.question.shape] = (byShape[living.scene.question.shape] ?? 0) + 1;
    it(q.id + ': ' + living.scene.title, () => {
      const scene = living.scene;
      expect(fractionsProblems(scene)).toEqual([]);
      // The ring is the keyed option, exactly as written.
      expect(keyedMatches(scene, correctText(q))).toBe(true);
      // The lesson's own opening plays first, as written; the scene ends on the answer and its check.
      expect(living.intro).toEqual(lesson.beats.slice(0, living.intro.length));
      expect(living.after).toEqual([]);
      const plan = livingPlan(living);
      expect(plan.parts.filter((p) => p === 'scene').length).toBe(cursorsOf(scene).length);
      for (const line of livingSpokenLines(plan)) expect(line).not.toMatch(/\b(wrong|incorrect|failed|error)\b/i);
      // Every frame can be drawn.
      for (const c of cursorsOf(scene)) expect(fracBoardAt(scene, c).lines[c.line].reached).toBe(true);
      expect(scene.lines.flatMap((l) => l.frames).filter((f) => f.ask).length).toBeLessThanOrEqual(2);
    });
  }

  it('keeps out a lesson that is not one of the fixed shapes', () => {
    const id = 'EXT_G5_FP_2016_029'; // 1/2 − 1/4 − 1/3 + 1/6
    const q = QUESTIONS.find((x) => x.id === id) as BankQuestion;
    expect(fractionsFromLesson(id, LESSONS[id].beats, correctText(q))).toBeNull();
  });

  it('keeps out a lesson that states the answer before working (trap rule)', () => {
    const id = 'BOOST_EXT_G5_WS_B7_002_05';
    const q = QUESTIONS.find((x) => x.id === id) as BankQuestion;
    const beats = LESSONS[id].beats.map((b) => ({ ...b, board: b.board ? [...b.board] : undefined }));
    // Move the answer line up to straight after the given line.
    const answerBeat = beats.findIndex((b) => (b.board ?? []).some((op) => op.op === 'write' && op.tone === 'answer'));
    const [answerOp] = beats[answerBeat].board!.filter((op) => op.op === 'write' && op.tone === 'answer');
    beats[1] = { ...beats[1], board: [answerOp, ...(beats[1].board ?? [])] };
    expect(fractionsFromLesson(id, beats, correctText(q))).toBeNull();
  });

  it('covers most of the template questions', () => {
    // 296 questions, every one with a lesson. The rest keep their ordinary lesson:
    // multi-step stories, three or more terms, mixed numbers, big-number
    // equivalences, orderings, number lines, and bars needing more than 40 pieces.
    // eslint-disable-next-line no-console
    console.log(`fractions board: ${made} scenes of ${withLesson} questions with a lesson`, byShape);
    expect(withLesson).toBeGreaterThan(0);
    // 260 until 2 Jan 2027: the below-grade questions moved to Grade 4 or retired left (scripts/fixes/g5_below_grade.py).
    expect(made).toBeGreaterThanOrEqual(168);
  });
});
