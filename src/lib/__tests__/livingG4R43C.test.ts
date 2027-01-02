/**
 * Grade 4 Living Maths, release 4.3 push, agent C: the factor board and the squares board.
 *
 * New Grade 4 readers:
 *   - factors: HCF × LCM = one number × the other (ruleFromLesson, a "rule" digit scene);
 *   - factors: "how many factors" of a square number (the pair r × r gives one factor) and
 *     "in how many ways is N a product of two numbers" (the factor pairs, a "ways" ask);
 *   - squares: a number from the sum of two squares (8² + 15² = x², or a story that squares
 *     two numbers and adds them), shape grade4RootOfSum.
 * Each newly served question below is built as the lesson route builds it (LIVING_GRADES=5,4)
 * and must be on its board, pass the board's own problems() and the Grade 4 gate with
 * nothing found, and end on a number of the keyed answer. The new readers never fire on a
 * Grade 5 question (Grade 5 is also held byte for byte by livingGrade5Unchanged and
 * livingServedGuard). No database, no model.
 */

import { beforeAll, describe, expect, it } from 'vitest';
import { numbersIn, type LivingLesson } from '@/lib/living/lessonParts';
import { livingLessonFor } from '@/lib/living/registry';
import { g4GateProblems } from '@/lib/living/g4Gate';
import { factorBoardProblems } from '@/lib/living/factors/logic';
import { ruleFromLesson } from '@/lib/living/factors/ruleFromLesson';
import { digitsFromLesson } from '@/lib/living/factors/digitFromLesson';
import type { FactorBoardScene } from '@/lib/living/factors/digitTypes';
import { squareProblems } from '@/lib/living/squares/checks';
import { squaresReading } from '@/lib/living/squares/fromLesson';
import type { SquareScene } from '@/lib/living/squares/types';
import { censusQuestions, type CensusQuestion } from '../../../scripts/living/census';

const OPEN = [4, 5] as const;

/** Newly served on the factor board (gr4_factors). */
const FACTORS = [
  'EXT_G4_FP_2022_003', 'EXT_G4_FP_2023_027', 'G4B_FACTORS_072', 'G4B_FACTORS_075', 'G4B_FACTORS_076',
  'G4B_FACTORS_077', 'G4B_FACTORS_078', 'G4B_FACTORS_079', 'G4B_FACTORS_080', 'PYQ_2016_Q03',
  'PYQ_2019_Q22', 'Q_CH06_021',
];

/** Newly served on the squares board (gr4_squares). */
const SQUARES = ['EXT_G4_FP_2020_034', 'EXT_G4_FP_2021_003', 'G4A_SQUARES_033'];

describe('Grade 4 release 4.3, agent C: newly served factor and squares scenes', () => {
  const byId = new Map<string, CensusQuestion>();
  const served = new Map<string, LivingLesson>();

  beforeAll(() => {
    for (const q of censusQuestions(4, { grades: OPEN })) {
      if (!FACTORS.includes(q.id) && !SQUARES.includes(q.id)) continue;
      byId.set(q.id, q);
      const l = q.beats ? livingLessonFor(q.node, q.id, q.beats, q.keyed, OPEN) : null;
      if (l) served.set(q.id, l);
    }
  }, 120000);

  it('every listed question is served, on its own board', () => {
    for (const id of FACTORS) expect(served.get(id)?.scene.board, id).toBe('factors');
    for (const id of SQUARES) expect(served.get(id)?.scene.board, id).toBe('squares');
  });

  it('every scene passes its board’s truth checks and the Grade 4 gate', () => {
    for (const id of FACTORS) {
      const l = served.get(id);
      expect(l, id).toBeDefined();
      if (!l) continue;
      expect(factorBoardProblems(l.scene as FactorBoardScene), id).toEqual([]);
      expect(g4GateProblems(l, byId.get(id)?.beats ?? []), id).toEqual([]);
    }
    for (const id of SQUARES) {
      const l = served.get(id);
      expect(l, id).toBeDefined();
      if (!l) continue;
      expect(squareProblems(l.scene as SquareScene), id).toEqual([]);
      expect(g4GateProblems(l, byId.get(id)?.beats ?? []), id).toEqual([]);
    }
  });

  it('every scene ends on a number of the keyed answer (none hands back)', () => {
    for (const id of [...FACTORS, ...SQUARES]) {
      const l = served.get(id);
      const q = byId.get(id);
      expect(l && q, id).toBeTruthy();
      if (!l || !q) continue;
      expect(l.after, id).toEqual([]);
      const want = numbersIn(q.keyed);
      const shown = new Set(numbersIn(JSON.stringify(l.scene).replace(/\\"/g, ' ')));
      expect(want.length > 0 && want.some((n) => shown.has(n)), `${id}: keyed ${q.keyed}`).toBe(true);
    }
  });

  it('each new reader is the one that serves its questions', () => {
    const rule = ['EXT_G4_FP_2022_003', 'EXT_G4_FP_2023_027', 'G4B_FACTORS_076', 'G4B_FACTORS_077', 'G4B_FACTORS_078', 'G4B_FACTORS_079', 'G4B_FACTORS_080', 'Q_CH06_021'];
    for (const id of FACTORS) {
      const scene = served.get(id)?.scene as { mode?: string; square?: boolean } | undefined;
      if (rule.includes(id)) { expect(scene?.mode, id).toBe('rule'); continue; }
      // The rest are factor pairs: a square's factor count, or the ways to be a product.
      expect(scene?.mode, id).toBe('pairs');
      expect(!!scene?.square || JSON.stringify(scene).includes('"kind":"ways"'), id).toBe(true);
    }
    for (const id of SQUARES) {
      const q = byId.get(id);
      if (!q?.beats) continue;
      expect(squaresReading(q.id, q.beats, q.keyed, 'gr5_squares').shape, id).toBe('grade4RootOfSum');
    }
  });
});

describe('the new readers never fire on a Grade 5 question', () => {
  let g5: CensusQuestion[] = [];
  beforeAll(() => {
    g5 = censusQuestions(5).filter((q) => !!q.beats);
  }, 120000);

  it('HCF × LCM rule, square counts, "ways" and the sum of two squares stay Grade 4 only', () => {
    expect(g5.length).toBeGreaterThan(0);
    const fired: string[] = [];
    for (const q of g5) {
      const beats = q.beats ?? [];
      if (ruleFromLesson(q.id, beats, q.keyed)) fired.push(`${q.id}: rule`);
      const d = digitsFromLesson(q.id, beats, q.keyed)?.scene as { square?: boolean; lines?: { frames: { ask?: { kind?: string } }[] }[] } | undefined;
      if (d?.square) fired.push(`${q.id}: square count`);
      if (JSON.stringify(d ?? {}).includes('"kind":"ways"')) fired.push(`${q.id}: ways`);
      if (squaresReading(q.id, beats, q.keyed, 'gr5_squares').shape === 'grade4RootOfSum') fired.push(`${q.id}: root of sum`);
    }
    expect(fired).toEqual([]);
  }, 120000);
});
