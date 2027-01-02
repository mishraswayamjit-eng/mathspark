import { describe, expect, it } from 'vitest';
import { livingPlan, livingSpokenLines } from '@/lib/living/beats';
import { barFromLesson } from '@/lib/living/bar/fromLesson';
import { barProblems } from '@/lib/living/bar/checks';
import type { BarScene } from '@/lib/living/bar/types';
import { countProblems } from '@/lib/living/counting/checks';
import { countingFromLesson } from '@/lib/living/counting/fromLesson';
import { countBoardAt } from '@/lib/living/counting/state';
import type { CountScene } from '@/lib/living/counting/types';
import { g4GateProblems } from '@/lib/living/g4Gate';
import { numbersIn, type LivingLesson } from '@/lib/living/lessonParts';
import { boardOf, livingLessonFor } from '@/lib/living/registry';
import { cursorsOf, type SceneBase } from '@/lib/living/scene';
import { censusQuestions, type CensusQuestion } from '../../../scripts/living/census';

/**
 * Grade 4 Living Maths, round 43, agent F.
 *   pairs (counting board)  "8 people, each pair shakes hands once", "points A to H on a circle, join
 *     every pair", "2 games with every other": the group as dots on a ring, each dot's new lines in
 *     turn (n − 1, n − 2, ... 1), added, and checked with n × (n − 1) ÷ 2. The checks walk every pair.
 *     The other way round ("15 segments: how many points?"): the points arrive one at a time, each
 *     joining every point before it (1, 2, 3 ... new lines), until the lines told are reached.
 *   missing part (bar board)  "Total 139. Mon 41, Tue 29, Wed 25, Thu 24, Fri ?": the parts end to
 *     end under the total, the lesson's own running sums, then the total take away what we know.
 * Both readers run only for Grade 4 questions, after every other reading of their board refuses.
 */

const OPEN = [4, 5] as const;

/** Newly served by this round, each listed by name, with the board that serves it. */
const SERVED: ReadonlyArray<readonly [string, 'counting' | 'bar']> = [
  ['G4D_COUNTING_001', 'counting'],
  ['G4D_COUNTING_002', 'counting'],
  ['G4D_COUNTING_003', 'counting'],
  ['G4D_COUNTING_005', 'counting'],
  ['G4D_COUNTING_006', 'counting'],
  ['G4D_COUNTING_007', 'counting'],
  ['Q_CH21_013', 'counting'],
  ['G4A_COUNTING_019', 'counting'],
  ['EXT_G4_FP_2021_004', 'counting'],
  ['PYQ_2016_Q17', 'counting'],
  ['PYQ_2019_Q07', 'counting'],
  ['PYQ_2018_Q12', 'counting'],
  ['EXT_G4_FP_2021_014', 'counting'],
  ['G4D_COUNTING_008', 'counting'],
  ['G4A_DATA_016', 'bar'],
  ['G4A_DATA_022', 'bar'],
  ['G4D_DATA_005', 'bar'],
];

type Q4 = CensusQuestion & { beats: NonNullable<CensusQuestion['beats']> };

describe('Grade 4 round 43 F', () => {
  const g4 = new Map(censusQuestions(4, { grades: OPEN }).map((q) => [q.id, q]));
  const question = (id: string): Q4 => {
    const q = g4.get(id);
    if (!q || !q.beats) throw new Error(`no Grade 4 lesson for ${id}`);
    return q as Q4;
  };
  const lessonOf = (id: string): LivingLesson<SceneBase> => {
    const q = question(id);
    const lesson = livingLessonFor(q.node, q.id, q.beats, q.keyed, OPEN);
    if (!lesson) throw new Error(`${id} is not served`);
    return lesson;
  };

  it.each(SERVED)('%s: served on the %s board, true, gated and on the key', (id, board) => {
    const q = question(id);
    const lesson = livingLessonFor(q.node, q.id, q.beats, q.keyed, OPEN);
    expect(lesson).not.toBeNull();
    const scene = lesson!.scene;
    expect(scene.board).toBe(board);
    expect(boardOf(scene)?.problems(scene)).toEqual([]);
    expect(g4GateProblems(lesson!, q.beats)).toEqual([]);
    // Ends on the keyed number (no hand-back).
    expect(lesson!.after).toEqual([]);
    const answer = board === 'counting' ? (scene as CountScene).answer : Number((scene as BarScene).answer.value.n) / Number((scene as BarScene).answer.value.d);
    expect(numbersIn(q.keyed)).toEqual([answer]);
    // The lesson's own opening plays first, as written.
    expect(lesson!.intro).toEqual(q.beats.slice(0, lesson!.intro.length));
    if (board === 'counting') {
      const cs = scene as CountScene;
      expect(cs.shape).toBe('pairs');
      expect(countProblems(cs)).toEqual([]);
      for (const c of cursorsOf(cs)) countBoardAt(cs, c);
    } else {
      expect(barProblems(scene as BarScene)).toEqual([]);
      expect((scene as BarScene).title).toBe('The missing part of a total');
    }
    const plan = livingPlan(lesson!);
    for (const line of livingSpokenLines(plan)) {
      expect(line).not.toMatch(/\b(wrong|incorrect|failed|error)\b/i);
      expect(line).not.toMatch(/^[a-z]/);
    }
    expect(plan.asks.filter(Boolean).length).toBeLessThanOrEqual(2);
  });

  it('pairs: draws each dot’s new lines in turn and checks them against n × (n − 1) ÷ 2', () => {
    const scene = lessonOf('PYQ_2019_Q07').scene as CountScene;
    expect(scene.pairs?.n).toBe(8);
    expect(scene.pairs?.fans).toEqual([7, 6, 5, 4, 3, 2, 1]);
    expect(scene.answer).toBe(28);
    const g = lessonOf('EXT_G4_FP_2021_004').scene as CountScene;
    expect(g.pairs?.pairs).toBe(6);
    expect(g.pairs?.times).toBe(2);
    expect(g.answer).toBe(12);
  });

  it('pairs the other way round: the points arrive one at a time until the lines told', () => {
    const run = lessonOf('PYQ_2018_Q12').scene as CountScene;
    expect(run.pairs?.grow).toBe('run');
    expect(run.pairs?.fans).toEqual([1, 2, 3, 4, 5]);
    expect(run.pairs?.pairs).toBe(15);
    expect(run.answer).toBe(6);
    expect(run.rows.map((r) => r.text)).toEqual(['1 + 2 = 3', '3 + 3 = 6', '6 + 4 = 10', '10 + 5 = 15', '6', '6 × 5 = 30', '30 ÷ 2 = 15']);
    const sum = lessonOf('G4D_COUNTING_008').scene as CountScene;
    expect(sum.pairs?.grow).toBe('sum');
    expect(sum.answer).toBe(9);
    expect(sum.rows.map((r) => r.text).slice(0, 2)).toEqual(['1 + 2 + 3 + 4 + 5 + 6 + 7 + 8 = 36', '8 + 1 = 9']);
    // A point shown before its turn is caught.
    const early: CountScene = { ...run, lines: run.lines.map((l, i) => (i === 0 ? { ...l, frames: l.frames.map((f) => ({ ...f, show: [...(f.show ?? []), 'dot:5'] })) } : l)) };
    expect(countProblems(early).length).toBeGreaterThan(0);
  });

  it('pairs: a miscounted fan is caught by the checks', () => {
    const scene = lessonOf('G4D_COUNTING_001').scene as CountScene;
    const bad: CountScene = { ...scene, pairs: { ...scene.pairs!, fans: [...scene.pairs!.fans].reverse() } };
    expect(countProblems(bad).length).toBeGreaterThan(0);
  });

  it('missing part: the running sums are the lesson’s own, and the rest is the total take away them', () => {
    const scene = lessonOf('G4D_DATA_005').scene as BarScene;
    const ledgers = scene.lines.flatMap((l) => l.frames.flatMap((f) => (f.ledger ? [f.ledger] : [])));
    expect(ledgers).toEqual(['41 + 29 = 70', '70 + 25 = 95', '95 + 24 = 119', '139 − 119 = 20', '119 + 20 = 139']);
  });

  it('still refuses what it cannot show truthfully', () => {
    const none = (id: string) => {
      const q = question(id);
      return livingLessonFor(q.node, q.id, q.beats, q.keyed, OPEN);
    };
    // Check rows come between the sum and the games: not the lesson's order.
    expect(none('G4D_COUNTING_004')).toBeNull();
    // A different route (15 people, the lesson's own sums): not read.
    expect(none('EXT_G4_FP_2023_035')).toBeNull();
    // The 18 part is too thin for its number at 20px on a phone.
    expect(none('G4D_DATA_011')).toBeNull();
  });

  it('never touches a Grade 5 question', () => {
    const g5 = censusQuestions(5, { grades: OPEN }).filter((q) => q.beats);
    expect(g5.length).toBeGreaterThan(1000);
    for (const q of g5) {
      const count = countingFromLesson(q.id, q.beats!, q.keyed, 'gr5_counting')?.scene as CountScene | undefined;
      expect(count?.shape, q.id).not.toBe('pairs');
    }
    for (const q of g5.filter((x) => x.node === 'gr5_mixed' || x.node === 'gr5_percentage' || x.node === 'gr5_operations1')) {
      expect(barFromLesson(q.id, q.beats!, q.keyed, q.node)?.scene.title, q.id).not.toBe('The missing part of a total');
    }
  });
});
