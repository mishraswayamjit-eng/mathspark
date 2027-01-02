import { describe, expect, it } from 'vitest';
import { livingPlan, livingSpokenLines } from '@/lib/living/beats';
import { countProblems } from '@/lib/living/counting/checks';
import { countingFromLesson } from '@/lib/living/counting/fromLesson';
import { countBoardAt } from '@/lib/living/counting/state';
import type { CountScene } from '@/lib/living/counting/types';
import { g4GateProblems } from '@/lib/living/g4Gate';
import { numbersIn } from '@/lib/living/lessonParts';
import { boardOf, livingLessonFor } from '@/lib/living/registry';
import { cursorsOf } from '@/lib/living/scene';
import { censusQuestions, type CensusQuestion } from '../../../scripts/living/census';

/**
 * Grade 4 Living Maths, round 43, agent F: the pairs shape on the counting board ("8 people, each
 * pair shakes hands once", "points A to H on a circle, join every pair", "2 games with every
 * other"). The group is drawn as dots on a ring; each dot's new lines are drawn in turn (n − 1,
 * n − 2, ... 1), added, and checked with n × (n − 1) ÷ 2. The checks walk every pair and compare.
 * The reader runs only for Grade 4 questions, after every other counting reading refuses.
 */

const OPEN = [4, 5] as const;

/** Newly served by this round, each listed by name. */
const PAIRS_IDS = [
  'G4D_COUNTING_001',
  'G4D_COUNTING_002',
  'G4D_COUNTING_003',
  'G4D_COUNTING_005',
  'G4D_COUNTING_006',
  'G4D_COUNTING_007',
  'Q_CH21_013',
  'G4A_COUNTING_019',
  'EXT_G4_FP_2021_004',
  'PYQ_2016_Q17',
  'PYQ_2019_Q07',
] as const;

describe('Grade 4 round 43 F: pairs on the counting board', () => {
  const g4 = new Map(censusQuestions(4, { grades: OPEN }).map((q) => [q.id, q]));
  const question = (id: string): CensusQuestion & { beats: NonNullable<CensusQuestion['beats']> } => {
    const q = g4.get(id);
    if (!q || !q.beats) throw new Error(`no Grade 4 lesson for ${id}`);
    return q as CensusQuestion & { beats: NonNullable<CensusQuestion['beats']> };
  };

  it.each(PAIRS_IDS)('%s: served on the counting board, true, gated and on the key', (id) => {
    const q = question(id);
    const lesson = livingLessonFor(q.node, q.id, q.beats, q.keyed, OPEN);
    expect(lesson).not.toBeNull();
    const scene = lesson!.scene as CountScene;
    expect(scene.board).toBe('counting');
    expect(scene.shape).toBe('pairs');
    expect(boardOf(scene)?.problems(scene)).toEqual([]);
    expect(countProblems(scene)).toEqual([]);
    expect(g4GateProblems(lesson!, q.beats)).toEqual([]);
    // Ends on the keyed number (no hand-back).
    expect(lesson!.after).toEqual([]);
    expect(numbersIn(q.keyed)).toEqual([scene.answer]);
    // The lesson's own opening plays first, as written.
    expect(lesson!.intro).toEqual(q.beats.slice(0, lesson!.intro.length));
    for (const c of cursorsOf(scene)) countBoardAt(scene, c);
    const plan = livingPlan(lesson!);
    for (const line of livingSpokenLines(plan)) {
      expect(line).not.toMatch(/\b(wrong|incorrect|failed|error)\b/i);
      expect(line).not.toMatch(/^[a-z]/);
    }
    expect(plan.asks.filter(Boolean).length).toBeLessThanOrEqual(2);
  });

  it('draws each dot’s new lines in turn and checks them against n × (n − 1) ÷ 2', () => {
    const q = question('PYQ_2019_Q07');
    const scene = livingLessonFor(q.node, q.id, q.beats, q.keyed, OPEN)!.scene as CountScene;
    expect(scene.pairs?.n).toBe(8);
    expect(scene.pairs?.fans).toEqual([7, 6, 5, 4, 3, 2, 1]);
    expect(scene.answer).toBe(28);
    const games = question('EXT_G4_FP_2021_004');
    const g = livingLessonFor(games.node, games.id, games.beats, games.keyed, OPEN)!.scene as CountScene;
    expect(g.pairs?.pairs).toBe(6);
    expect(g.pairs?.times).toBe(2);
    expect(g.answer).toBe(12);
  });

  it('a pairs scene with a miscounted fan is caught by the checks', () => {
    const q = question('G4D_COUNTING_001');
    const scene = livingLessonFor(q.node, q.id, q.beats, q.keyed, OPEN)!.scene as CountScene;
    const bad: CountScene = { ...scene, pairs: { ...scene.pairs!, fans: [...scene.pairs!.fans].reverse() } };
    expect(countProblems(bad).length).toBeGreaterThan(0);
  });

  it('never touches a Grade 5 question: the pairs reading gives nothing there', () => {
    const g5 = censusQuestions(5, { grades: OPEN }).filter((q) => q.beats);
    expect(g5.length).toBeGreaterThan(1000);
    for (const q of g5) {
      const scene = countingFromLesson(q.id, q.beats!, q.keyed, 'gr5_counting')?.scene as CountScene | undefined;
      expect(scene?.shape, q.id).not.toBe('pairs');
    }
  });
});
