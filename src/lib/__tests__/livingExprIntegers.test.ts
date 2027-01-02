import { readFileSync } from 'fs';
import path from 'path';
import { describe, expect, it } from 'vitest';
import scripts from '@/data/teach/scripts.json';
import type { TeachBeat } from '@/lib/teach/types';
import { buildExpressionScene, whyNotExpression } from '@/lib/living/expr/build';
import { exprProblems } from '@/lib/living/expr/checks';
import { EXPR_NODES, exprFromLesson, integerFromLesson, keyedPlainly } from '@/lib/living/expr/fromLesson';
import { exprStripAt } from '@/lib/living/expr/state';
import { numValue } from '@/lib/living/expr/tokens';
import type { ExprScene } from '@/lib/living/expr/types';
import { livingPlan, livingSpokenLines } from '@/lib/living/beats';
import { answeredAt } from '@/lib/living/lessonParts';
import { cursorsOf } from '@/lib/living/scene';
import * as R from '@/lib/living/build/rational';

/**
 * Integer scenes on the expressions board (design V3: the ladder with a number-line
 * strip), for gr5_integers.
 */

interface BankQuestion {
  id: string;
  options: Array<{ id: string; text: string }>;
  correctAnswer: string;
}

const LESSONS = scripts as unknown as Record<string, { beats: TeachBeat[] }>;
const FORBIDDEN = /\b(wrong|incorrect|failed|error)\b/i;

function bank(chapter: string): BankQuestion[] {
  return JSON.parse(readFileSync(path.join(process.cwd(), 'data', 'bank', 'grade5', chapter + '.json'), 'utf8')) as BankQuestion[];
}

function correctText(q: BankQuestion): string {
  const opt = q.options.find((o) => o.id === q.correctAnswer) ?? q.options['ABCD'.indexOf(q.correctAnswer)];
  return opt ? opt.text : '';
}

function opsOf(beats: TeachBeat[]) {
  return beats.flatMap((b) => b.board ?? []);
}

function build(start: string): ExprScene {
  const scene = buildExpressionScene({ id: 'int-' + start, start, integers: true });
  if (!scene) throw new Error(`${start}: ${whyNotExpression({ id: 'int', start, integers: true })}`);
  return scene;
}

function clone(scene: ExprScene): ExprScene {
  return JSON.parse(JSON.stringify(scene)) as ExprScene;
}

function hopFrames(scene: ExprScene) {
  return scene.lines.flatMap((l, line) => l.frames.map((f, frame) => ({ f, line, frame }))).filter(({ f }) => f.hop);
}

describe('integer scenes: the generator', () => {
  it('splits one move that crosses 0 so it makes zero first', () => {
    const scene = build('(−6) + 9');
    expect(scene.lines.map((l) => [l.kind ?? 'solve', l.text])).toEqual([
      ['start', '(−6) + 9'],
      ['split', '(−6) + 6 + 3'],
      ['solve', '0 + 3'],
      ['solve', '3'],
      ['check', '3 − 3'],
      ['check', '0'],
    ]);
    expect(scene.value).toBe('3');
    expect(exprProblems(scene)).toEqual([]);
    expect(build('4 − 10').lines.map((l) => l.text).slice(0, 4)).toEqual(['4 − 10', '4 − 4 − 6', '0 − 6', '−6']);
  });

  it('hops along the strip, each hop from where the last landed, onto the ladder\'s number', () => {
    const scene = build('−3 + 8 − 11');
    expect(exprProblems(scene)).toEqual([]);
    expect(hopFrames(scene).map(({ f }) => f.hop)).toEqual([
      { from: '−3', to: '5', by: '+8' },
      { from: '5', to: '−6', by: '−11' },
      { from: '−6', to: '5', by: '+11' }, // the check hops back
    ]);
    const strip = scene.numberLine;
    expect(strip).toBeDefined();
    if (!strip) return;
    expect(strip.min).toBeLessThanOrEqual(-6);
    expect(strip.max).toBeGreaterThanOrEqual(5);
    expect((strip.max - strip.min) / strip.step + 1).toBeLessThanOrEqual(40);
    // The board's view: the marker after each move.
    const ats = cursorsOf(scene).map((c) => exprStripAt(scene, c).at);
    expect(ats[0]).toBeNull();
    expect(ats[ats.length - 1]).toBe(5);
    expect(ats).toContain(-6);
  });

  it('asks which way to hop, and knows where the other way lands', () => {
    const scene = build('−3 + 8 − 11');
    const turns = scene.lines.flatMap((l) => l.frames).filter((f) => f.ask?.wrongWay);
    expect(turns.length).toBe(1);
    const [f] = turns;
    const ask = f.ask;
    if (!ask?.wrongWay || !f.hop) throw new Error('no turn');
    expect(ask.choices).toEqual(['To the left', 'To the right']);
    const by = R.sub(numValue(f.hop.to), numValue(f.hop.from));
    expect(ask.answer).toBe(R.sign(by) > 0 ? 1 : 0);
    expect(R.eq(numValue(ask.wrongWay.to), R.sub(numValue(f.hop.from), by))).toBe(true);
  });

  it('takes away a negative number as a hop to the right', () => {
    const scene = build('2 − (−3) − 8');
    expect(exprProblems(scene)).toEqual([]);
    expect(hopFrames(scene)[0].f.hop).toEqual({ from: '2', to: '5', by: '+3' });
    expect(hopFrames(scene)[0].f.say).toMatch(/^Taking away minus 3 is the same as adding 3: 3 steps to the right/);
  });

  it('refuses what the strip cannot show truthfully', () => {
    for (const start of [
      '3 × (−2)',          // times: not a hop
      '2.5 − 4',           // not whole numbers
      '(2 − 5) + 1',       // brackets
      '−40 + 1 + 45',      // a strip of more than 40 ticks
      '2x − 5',            // letters
    ]) {
      expect(buildExpressionScene({ id: 'r', start, integers: true }), start).toBeNull();
    }
    // Outside integer scenes a single move still belongs to another board.
    expect(buildExpressionScene({ id: 'r', start: '(−6) + 9' })).toBeNull();
  });
});

describe('integer scenes: the truth rules catch a broken strip', () => {
  const scene = build('−3 + 8 − 11');
  const caught = (edit: (s: ExprScene) => void, why: RegExp) => {
    const s = clone(scene);
    edit(s);
    const problems = exprProblems(s);
    expect(problems.some((p) => why.test(p)), problems.join('; ')).toBe(true);
  };

  it('a hop the wrong way', () => caught((s) => {
    const f = hopFrames(s)[0].f;
    if (f.hop) f.hop = { from: '−3', to: '−11', by: '−8' };
  }, /lands on|length or way/));
  it('a hop that does not start where the marker is', () => caught((s) => {
    const f = hopFrames(s)[1].f;
    if (f.hop) f.hop = { ...f.hop, from: '4', by: '−10' };
  }, /does not start where the marker is/));
  it('a hop labelled with the wrong steps', () => caught((s) => {
    const f = hopFrames(s)[0].f;
    if (f.hop) f.hop.by = '+7';
  }, /labelled/));
  it('a missing hop', () => caught((s) => { delete hopFrames(s)[0].f.hop; }, /exactly one hop/));
  it('a marker that starts somewhere else', () => caught((s) => { s.lines[0].frames[1].marker = '3'; }, /marker does not start/));
  it('a strip too short for the hops', () => caught((s) => { if (s.numberLine) s.numberLine.max = 2; }, /not on a tick/));
  it('a strip with more than 40 ticks', () => caught((s) => { s.numberLine = { min: -50, max: 50, step: 1 }; }, /40 ticks/));
  it('a "which way?" turn that says the other way works', () => caught((s) => {
    const f = s.lines.flatMap((l) => l.frames).find((x) => x.ask?.wrongWay);
    if (f?.ask) f.ask.answer = 1 - f.ask.answer;
  }, /way that works/));
  it('a split that does not make zero', () => {
    const s = clone(build('(−6) + 9'));
    const p = s.lines[1].tokens[2];
    const q = s.lines[1].tokens[4];
    if (p.kind === 'num' && q.kind === 'num') { p.text = '5'; q.text = '4'; }
    s.lines[1].text = '(−6) + 5 + 4';
    expect(exprProblems(s).some((x) => /make zero|not worth/.test(x))).toBe(true);
  });
  it('hops on a scene with no number line', () => caught((s) => { delete s.numberLine; }, /no number line/));
});

describe('integer scenes: reading the keyed answer', () => {
  it('reads plain numbers with a unit, and nothing else', () => {
    expect(keyedPlainly('−6°C', R.q(-6))).toBe(true);
    expect(keyedPlainly('-10 metres', R.q(-10))).toBe(true);
    expect(keyedPlainly('+9', R.q(9))).toBe(true);
    expect(keyedPlainly('₹45', R.q(45))).toBe(true);
    expect(keyedPlainly('5°C', R.q(-5))).toBe(false);
    expect(keyedPlainly('5 degrees below zero', R.q(5))).toBe(false);
    expect(keyedPlainly('17 steps to the right', R.q(17))).toBe(false);
    expect(keyedPlainly('-1 metre (1 metre below the surface)', R.q(-1))).toBe(false);
  });
});

describe('integer scenes: every gr5_integers question with a lesson', () => {
  const questions = bank('gr5_integers');
  let lessons = 0;
  let made = 0;
  for (const q of questions) {
    const lesson = LESSONS[q.id];
    if (!lesson) continue;
    lessons++;
    const living = exprFromLesson(q.id, lesson.beats, correctText(q));
    if (!living) continue;
    // A run of single steps ("20 × 5 = 100", "100 − 51 = 49") is a plain ladder, not a strip:
    // its own tests are in livingExprMore.test.ts.
    if (living.scene.run) continue;
    made++;
    // Comparing numbers on the line has no sum to work out: livingExprIntegers2.test.ts checks those.
    if (living.scene.compare) continue;
    it(`${q.id}: ${living.scene.title}`, () => {
      const scene = living.scene;
      expect(exprProblems(scene)).toEqual([]);
      // A line of two or more operations with products too big for a strip ("(−6) × 5 × (−6) × (−3)",
      // G5C, Jan 2027) is worked as a ladder with no number line, as in the other chapters: it has no
      // hops (exprProblems), and livingExprMore.test.ts works out every one of its lines on its own.
      const ladder = !scene.numberLine && scene.lines.every((l) => l.frames.every((f) => !f.hop));
      expect(scene.numberLine !== undefined || ladder).toBe(true);
      expect(living.intro).toEqual(lesson.beats.slice(0, living.intro.length));
      // Not a trap lesson: the working starts before the lesson writes its answer.
      const answered = answeredAt(lesson.beats);
      expect(answered < 0 || living.intro.length <= answered).toBe(true);
      if (living.after.length === 0) {
        // The scene ends on the keyed answer.
        expect(keyedPlainly(correctText(q), numValue(scene.value))).toBe(true);
        expect(scene.lines.flatMap((l) => l.frames).some((f) => f.ring && /answer is/.test(f.say))).toBe(true);
      } else {
        // The lesson's own ending takes over, at a line it wrote ending in the scene's value.
        expect(living.after).toEqual(lesson.beats.slice(lesson.beats.length - living.after.length));
        const reached = lesson.beats[lesson.beats.length - living.after.length - 1];
        const wrote = (reached.board ?? []).some((op) => op.op === 'write' && op.text.replace(/\s+/g, ' ').endsWith('= ' + scene.value));
        expect(wrote).toBe(true);
        expect(opsOf(livingPlan(living).beats)).toEqual(opsOf(lesson.beats));
        // Where we got to, never "the answer".
        expect(scene.lines.flatMap((l) => l.frames).some((f) => /answer is/.test(f.say))).toBe(false);
      }
      const plan = livingPlan(living);
      expect(plan.parts.filter((p) => p === 'scene').length).toBe(cursorsOf(scene).length);
      for (const line of livingSpokenLines(plan)) expect(line).not.toMatch(FORBIDDEN);
      // The marker ends on the check's landing (a gap's check is worked in writing, with no hop: it ends at the higher end).
      if (ladder) return;
      const end = exprStripAt(scene, cursorsOf(scene)[cursorsOf(scene).length - 1]);
      if (scene.gap) expect(end.at).toBe(R.toNumber(numValue(scene.gap.high)));
      else expect(end.at).toBe(R.toNumber(numValue(scene.lines[scene.lines.length - 1].text)));
    });
  }

  it('covers a truthful share of the chapter', () => {
    // eslint-disable-next-line no-console
    console.log(`integer scenes: ${made} of ${lessons}`);
    expect(made).toBeGreaterThanOrEqual(18);
  });
});

describe('integer scenes stay in their chapter', () => {
  it('makes none from lessons in the other chapters', () => {
    for (const chapter of Array.from(EXPR_NODES).filter((c) => c !== 'gr5_integers')) {
      for (const q of bank(chapter)) {
        const lesson = LESSONS[q.id];
        if (!lesson) continue;
        expect(integerFromLesson(q.id, lesson.beats, correctText(q)), `${chapter} ${q.id}`).toBeNull();
      }
    }
  });
});
