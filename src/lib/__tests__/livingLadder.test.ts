import { readFileSync } from 'fs';
import path from 'path';
import { describe, expect, it } from 'vitest';
import scripts from '@/data/teach/scripts.json';
import type { TeachBeat } from '@/lib/teach/types';
import * as R from '@/lib/living/build/rational';
import { barLogic } from '@/lib/living/bar';
import { livingLessonFor } from '@/lib/living/registry';
import { livingPlan, livingSpokenLines } from '@/lib/living/beats';
import { numbersIn } from '@/lib/living/lessonParts';
import { ladderProblems } from '@/lib/living/ladder/checks';
import { ladderFromLesson, ladderFromLessonWith, whyNotLadder } from '@/lib/living/ladder/fromLesson';
import { framesOf, ladderLayout } from '@/lib/living/ladder/board';
import type { LadderFrame, LadderScene } from '@/lib/living/ladder/types';

/**
 * The unit ladder (board 'ladder'): every Grade 5 measurement question with a lesson, its
 * truth rules (each broken on purpose at least once), and every answer worked out again here
 * from the bank question's own words with a unit table of this file's own.
 */

interface BankQuestion {
  id: string;
  questionText: string;
  options: Array<{ id: string; text: string }>;
  correctAnswer: string;
}

const LESSONS = scripts as unknown as Record<string, { beats: TeachBeat[] }>;
const NODE = 'gr5_measurement';
const ROWS = JSON.parse(readFileSync(path.join(process.cwd(), 'data', 'bank', 'grade5', NODE + '.json'), 'utf8')) as BankQuestion[];

function keyed(q: BankQuestion): string {
  const opt = q.options.find((o) => o.id === q.correctAnswer) ?? q.options['ABCD'.indexOf(q.correctAnswer)];
  return opt ? opt.text : '';
}

const clone = <T>(x: T): T => JSON.parse(JSON.stringify(x)) as T;

/** This file's own unit sizes, in the smallest unit of each kind (not src/lib/living/units.ts). */
const SIZE: Record<string, [string, number]> = {
  mm: ['length', 1], cm: ['length', 10], m: ['length', 1000], km: ['length', 1000000],
  g: ['mass', 1], kg: ['mass', 1000], ml: ['capacity', 1], litre: ['capacity', 1000], litres: ['capacity', 1000], l: ['capacity', 1000],
};

/** The answer from the question's words alone, or null when it is not one of the shapes worked out here. */
function fromQuestion(text: string): { value: number; kind: 'convert' | 'containers' | 'prelude' } | null {
  let m = /^Convert (\d+(?:\.\d+)?) (\w+) to (\w+)\.$/.exec(text.trim());
  if (m && SIZE[m[2]] && SIZE[m[3]]) return { value: (Number(m[1]) * SIZE[m[2]][1]) / SIZE[m[3]][1], kind: 'convert' };
  m = /holds (\d+) litres.*glasses of (\d+) ml/.exec(text);
  if (m) return { value: Math.floor((Number(m[1]) * 1000) / Number(m[2])), kind: 'containers' };
  return null;
}

interface Served { id: string; text: string; keyed: string; scene: LadderScene; handBack: boolean; beats: TeachBeat[] }

const SERVED: Served[] = [];
const COUNTS: Record<string, number> = {};
for (const q of ROWS) {
  const l = LESSONS[q.id];
  if (!l) continue;
  const living = livingLessonFor(NODE, q.id, l.beats, keyed(q));
  const board = living ? living.scene.board ?? 'flow' : 'none';
  COUNTS[board] = (COUNTS[board] ?? 0) + 1;
  if (living && living.scene.board === 'ladder') {
    SERVED.push({ id: q.id, text: q.questionText, keyed: keyed(q), scene: living.scene as LadderScene, handBack: living.after.length > 0, beats: l.beats });
  }
}

const shapeOf = (s: LadderScene) => (s.shape === 'containers' ? `containers ${s.fill?.route}` : s.shape === 'prelude' ? (framesOf(s).some((f) => f.join) ? 'prelude join' : 'prelude change') : 'convert');

describe('unit ladder: every Grade 5 measurement question with a lesson', () => {
  it('serves what the design counted (bar first, then the ladder)', () => {
    expect(COUNTS.bar).toBeGreaterThanOrEqual(31);
    // 33 until 2 Jan 2027: the below-grade questions moved to Grade 4 or retired left (scripts/fixes/g5_below_grade.py).
    expect(COUNTS.ladder).toBeGreaterThanOrEqual(29);
  });

  it('covers every shape it was designed for', () => {
    const by: Record<string, number> = {};
    for (const s of SERVED) by[shapeOf(s.scene)] = (by[shapeOf(s.scene)] ?? 0) + 1;
    // 12 until 2 Jan 2027: the below-grade questions moved to Grade 4 or retired left (scripts/fixes/g5_below_grade.py).
    expect(by.convert ?? 0).toBeGreaterThanOrEqual(8);
    expect(by['containers perLitre'] ?? 0).toBeGreaterThanOrEqual(9);
    expect(by['containers share'] ?? 0).toBeGreaterThanOrEqual(1);
    expect(by['containers leftover'] ?? 0).toBeGreaterThanOrEqual(5);
    expect(by['prelude change'] ?? 0).toBeGreaterThanOrEqual(4);
    expect(by['prelude join'] ?? 0).toBeGreaterThanOrEqual(2);
  });

  for (const s of SERVED) {
    it(`${s.id}: ${s.scene.title}`, () => {
      expect(ladderProblems(s.scene)).toEqual([]);
      const value = R.toNumber(s.scene.answer.value);
      if (s.scene.shape === 'prelude') {
        expect(s.handBack).toBe(true);
        // The lesson itself writes the value the scene hands back at.
        const written = s.beats.flatMap((b) => (b.board ?? []).flatMap((op) => (op.op === 'write' ? numbersIn(op.text) : [])));
        expect(written).toContain(value);
      } else {
        expect(s.handBack).toBe(false);
        const key = numbersIn(s.keyed);
        expect(key).toEqual([value]);
        const again = fromQuestion(s.text);
        expect(again, 'worked out again from the question').not.toBeNull();
        expect(again?.kind).toBe(s.scene.shape);
        expect(again?.value).toBe(value);
      }
      const plan = livingPlan({ scene: s.scene, intro: [], story: [], after: [], solvedOps: [] });
      for (const line of livingSpokenLines(plan)) expect(line).not.toMatch(/\b(wrong|incorrect|failed|fail|error)\b/i);
    });
  }

  it('fits every board size it is drawn at', () => {
    for (const s of SERVED) {
      for (const [w, h] of [[340, 300], [600, 400], [830, 530], [1100, 600]]) {
        const l = ladderLayout(s.scene, w, h);
        expect(l.misfits, `${s.id} at ${w}×${h}`).toEqual([]);
        expect(l.h).toBeLessThanOrEqual(w < 560 ? 300 : h);
      }
    }
  });
});

describe('unit ladder: shapes and refusals', () => {
  it('teaches 1400 cm in m up one step, with 14 lots of 100 cm', () => {
    const s = SERVED.find((x) => x.id === 'VAR2_EXT_G5_WS_B3_006_04')?.scene as LadderScene;
    expect(s.group).toMatchObject({ count: 14, unit: 'cm', big: 'm' });
    const move = framesOf(s).find((f) => f.move)?.move;
    expect(move).toMatchObject({ to: 'm', op: '÷' });
    expect(framesOf(s).some((f) => f.ask?.choices.includes('Smaller'))).toBe(true);
  });

  it('pours 20 litres into 300 ml glasses: 66, with 200 ml left and the 67th sticking out', () => {
    const s = SERVED.find((x) => x.id === 'VAR2_EXT_G5_WS_B2_026_02')?.scene as LadderScene;
    expect(s.fill).toMatchObject({ route: 'leftover', glasses: 66 });
    expect(R.toNumber(s.fill!.left)).toBe(200);
    const ask = framesOf(s).find((f) => f.fill?.ghost)?.ask;
    expect(ask?.choices.sort()).toEqual(['66', '67']);
  });

  it('joins 1 kg 350 g into 1350 g and hands back', () => {
    const s = SERVED.find((x) => x.id === 'G5A_MEASUREMENT_005');
    expect(s?.handBack).toBe(true);
    expect(R.toNumber(s!.scene.answer.value)).toBe(1350);
  });

  it('refuses clocks, calendars, one-off puzzles and keys that are not a number', () => {
    const refused = ['G5A_MEASUREMENT_006', 'G5A_MEASUREMENT_007', 'G5A_MEASUREMENT_008', 'G5A_MEASUREMENT_013', 'G5A_MEASUREMENT_016',
      'G5A_MEASUREMENT_017', 'G5A_MEASUREMENT_019', 'G5A_MEASUREMENT_021', 'G5A_MEASUREMENT_022', 'G5A_MEASUREMENT_003', 'G5A_MEASUREMENT_004',
      'G5A_MEASUREMENT_009', 'G5A_MEASUREMENT_012', 'G5A_MEASUREMENT_015', 'G5A_MEASUREMENT_020'];
    for (const id of refused) {
      const q = ROWS.find((r) => r.id === id) as BankQuestion;
      expect(q, id).toBeDefined();
      expect(ladderFromLesson(id, LESSONS[id].beats, keyed(q), NODE), id).toBeNull();
      expect(whyNotLadder(id, LESSONS[id].beats, keyed(q), NODE), id).not.toBeNull();
    }
    const c = SERVED.find((x) => x.id === 'VAR2_EXT_G5_WS_B3_006_04') as Served;
    expect(ladderFromLesson(c.id, c.beats, 'None of these', NODE)).toBeNull();
    expect(ladderFromLesson(c.id, c.beats, '3:50 p.m.', NODE)).toBeNull();
    expect(ladderFromLesson(c.id, c.beats, '15', NODE)).toBeNull();
    expect(ladderFromLesson(c.id, c.beats, keyed(ROWS.find((r) => r.id === c.id)!), 'gr5_variation')).toBeNull();
  });

  it('switch: with SERVE_UNIT_CONVERSIONS off, only the six preludes are served', () => {
    const off = ladderFromLessonWith({ serveUnitConversions: false });
    const on = ladderFromLessonWith({ serveUnitConversions: true });
    let offCount = 0;
    let onCount = 0;
    for (const s of SERVED) {
      const a = off(s.id, s.beats, s.keyed, NODE);
      const b = on(s.id, s.beats, s.keyed, NODE);
      if (a) { offCount++; expect(a.scene.shape).toBe('prelude'); }
      if (b) onCount++;
      if (s.scene.shape !== 'prelude') expect(a, s.id).toBeNull();
    }
    expect(offCount).toBe(6);
    expect(onCount).toBe(SERVED.length);
  });

  it('the bar board keeps every question it serves', () => {
    for (const q of ROWS) {
      const l = LESSONS[q.id];
      if (!l) continue;
      const bar = barLogic.fromLesson(q.id, l.beats, keyed(q), NODE);
      if (!bar || barLogic.problems(bar.scene).length > 0) continue;
      expect(livingLessonFor(NODE, q.id, l.beats, keyed(q))?.scene.board, q.id).toBe('bar');
    }
  });
});

describe('unit ladder: every truth rule catches a broken scene', () => {
  const get = (id: string) => clone((SERVED.find((s) => s.id === id) as Served).scene);
  const CONVERT = 'VAR2_EXT_G5_WS_B3_006_04';
  const LEFTOVER = 'VAR2_EXT_G5_WS_B2_026_02';
  const PER_LITRE = 'VAR2_EXT_G5_WS_B6_006_04_p2b';
  const JOIN = 'G5A_MEASUREMENT_005';
  const broken = (s: LadderScene) => expect(ladderProblems(s).length).toBeGreaterThan(0);
  const frame = (s: LadderScene, test: (f: LadderFrame) => unknown) => framesOf(s).find(test) as LadderFrame;

  it('rule 1: rungs out of order, and a fact card that is not the step', () => {
    const s = get(CONVERT);
    s.rungs = [...s.rungs].reverse();
    broken(s);
    const t = get(CONVERT);
    frame(t, (f) => f.fact).fact!.text = '1 m = 10 cm';
    broken(t);
  });
  it('rule 2: a move with the wrong factor, and a move of two rungs', () => {
    const s = get(CONVERT);
    frame(s, (f) => f.move).move!.factor = R.q(10);
    broken(s);
    const t = get(CONVERT);
    const m = frame(t, (f) => f.move).move!;
    m.to = 'km';
    m.value = R.q(14, 1000);
    broken(t);
  });
  it('rule 3: a move that changes the quantity', () => {
    const s = get(CONVERT);
    frame(s, (f) => f.move).move!.value = R.q(15);
    broken(s);
  });
  it('rule 4: a check that does not come back to the start', () => {
    const s = get(CONVERT);
    frame(s, (f) => f.back).back!.value = R.q(1500);
    broken(s);
  });
  it('rule 5: a join that is not the sum', () => {
    const s = get(JOIN);
    frame(s, (f) => f.join).join!.into.value = R.q(1360);
    broken(s);
  });
  it('rule 6: a grouping strip with the wrong count', () => {
    const s = get(CONVERT);
    s.group!.count = 15;
    broken(s);
  });
  it('rule 7: a leftover not less than a glass, a ghost glass that would fit, and a wrong per-litre count', () => {
    const s = get(LEFTOVER);
    s.fill!.left = R.q(500);
    broken(s);
    const t = get(LEFTOVER);
    t.fill!.whole = R.q(20100);
    broken(t);
    const u = get(PER_LITRE);
    u.fill!.perLitre = 5;
    broken(u);
  });
  it('rule 8: a value with more than three decimal places', () => {
    const s = get(CONVERT);
    frame(s, (f) => f.move).move!.value = R.q(14, 10007);
    broken(s);
  });
  it('rule 9: a note that does not become its value, and a ledger line that is not true', () => {
    const s = get(CONVERT);
    frame(s, (f) => f.note).note = '1400 ÷ 10';
    broken(s);
    const t = get(CONVERT);
    const f = frame(t, (x) => x.ledger);
    f.ledger = '1400 ÷ 100 = 15';
    broken(t);
  });
  it('rule 10: a ring on a value that is not the answer', () => {
    const s = get(CONVERT);
    s.answer.value = R.q(140);
    broken(s);
  });
  it('rule 11: a token that is not a given, a number said that is nowhere, a forbidden word', () => {
    const s = get(CONVERT);
    s.givens = [];
    broken(s);
    const t = get(CONVERT);
    framesOf(t)[0].say += ' Or 777.';
    broken(t);
    const u = get(CONVERT);
    framesOf(u)[0].say += ' That is an error.';
    broken(u);
  });
  it('rule 12: three turns, a right choice the wrong way, a lopsided number that is not the other way', () => {
    const s = get(CONVERT);
    const ask = frame(s, (f) => f.ask).ask!;
    framesOf(s).filter((f) => !f.ask).slice(0, 2).forEach((f) => { f.ask = clone(ask); });
    broken(s);
    const t = get(CONVERT);
    const a = frame(t, (f) => f.ask).ask!;
    a.answer = 1 - a.answer;
    broken(t);
    const u = get(CONVERT);
    const b = frame(u, (f) => f.ask?.lopsided).ask!;
    const k = Number(Object.keys(b.lopsided!)[0]);
    b.lopsided![k].token!.value = R.q(14);
    broken(u);
  });
  it('rule 13: a card too wide for the phone', () => {
    const s = get(CONVERT);
    frame(s, (f) => f.card).card!.text = '1400 centimetres is exactly the same length as 14 metres';
    expect(ladderLayout(s, 340, 300).misfits.length).toBeGreaterThan(0);
    broken(s);
  });
});
