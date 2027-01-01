/**
 * The factor board reading Grade 4 lessons (design/living-maths/G4-PLAN.md, Phase 2, agent B).
 *
 * Grade 4 Factors & Multiples borrows the Grade 5 chapters gr5_hcflcm and gr5_divisibility.
 * Grade 4 lessons find a small HCF by listing every factor of each number, tell LCM and HCF
 * stories without a goal line, write the numbers to test on the question line, hide digits as
 * ★ or a gap, and count multiples "From 100 to 300". These tests run the board over EVERY
 * Grade 4 Factors question, as the lesson route would with LIVING_GRADES=5,4, and hold:
 *   - each served scene passes the factor board's own problems() with nothing found;
 *   - it ends on a number of the keyed answer, or hands back to the lesson's own ending,
 *     and a hand-back scene never calls its value "the answer";
 *   - no child-facing line says "wrong", "incorrect", "failed" or "error";
 *   - each route serves what it was written for, and refuses what it must (a story with a
 *     third number, an incomplete factor list).
 * Grade 5 is held byte for byte elsewhere (livingGrade5Unchanged, livingServedGuard,
 * livingFactorsGuard*). No database, no model.
 */

import { beforeAll, describe, expect, it } from 'vitest';
import type { TeachBeat } from '@/lib/teach/types';
import { numbersIn } from '@/lib/living/lessonParts';
import { livingLessonFor } from '@/lib/living/registry';
import { factorBoardProblems } from '@/lib/living/factors/logic';
import { factorsFromLesson } from '@/lib/living/factors/fromLesson';
import type { FactorBoardScene } from '@/lib/living/factors/digitTypes';
import type { LivingLesson } from '@/lib/living/lessonParts';
import { censusQuestions, type CensusQuestion } from '../../../scripts/living/census';

const OPEN = [4, 5] as const;

/** Served on branch lm-g4 before this work: 40. After: 81. */
const FLOOR = 81;

const BANNED = /\b(wrong|incorrect|failed|error)\b/i;

function lessonOf(q: CensusQuestion): LivingLesson | null {
  return q.beats ? livingLessonFor(q.node, q.id, q.beats, q.keyed, OPEN) : null;
}

function says(l: LivingLesson): string[] {
  return l.scene.lines.flatMap((line) => line.frames.map((f) => f.say));
}

describe('factor board, Grade 4 Factors & Multiples', () => {
  let qs: CensusQuestion[] = [];
  const served = new Map<string, LivingLesson>();

  beforeAll(() => {
    qs = censusQuestions(4, { grades: OPEN }).filter((q) => q.node === 'gr4_factors');
    for (const q of qs) {
      const l = lessonOf(q);
      if (l) served.set(q.id, l);
    }
  }, 120000);

  it('serves at least the measured count, every one on the factor board', () => {
    expect(qs.length).toBe(160);
    expect(served.size).toBeGreaterThanOrEqual(FLOOR);
    for (const [id, l] of Array.from(served)) expect(l.scene.board, id).toBe('factors');
    for (const q of qs) expect(!!q.board, q.id).toBe(served.has(q.id));
  });

  it('every served scene passes the factor board’s truth checks', () => {
    for (const [id, l] of Array.from(served)) expect(factorBoardProblems(l.scene as FactorBoardScene), id).toEqual([]);
  });

  it('every served scene reaches a number of the keyed answer, or hands back to the lesson', () => {
    const offenders: string[] = [];
    for (const q of qs) {
      const l = served.get(q.id);
      if (!l || l.after.length > 0) continue;
      const want = numbersIn(q.keyed);
      const shown = new Set(numbersIn(JSON.stringify(l.scene).replace(/\\"/g, ' ')));
      if (want.length === 0 || !want.some((n) => shown.has(n))) offenders.push(`${q.id}: keyed ${q.keyed}`);
    }
    expect(offenders).toEqual([]);
  });

  it('a hand-back scene never calls its value “the answer”, and no line uses a banned word', () => {
    for (const [id, l] of Array.from(served)) {
      for (const s of says(l)) {
        expect(BANNED.test(s), `${id}: ${s}`).toBe(false);
        if (l.after.length > 0) expect(/\bthe answer\b/i.test(s), `${id}: ${s}`).toBe(false);
      }
    }
  });

  it('HCF by factor lists: trees replace the lists, and the plan to list them is not played first', () => {
    for (const id of ['VAR_G4_vary_hcf_lcm_V38', 'VAR_EXT_G4_FP_2020_020_02_b2', 'PYQ_2016_Q15', 'Q_CH06_005']) {
      const l = served.get(id);
      expect(l, id).toBeDefined();
      if (!l) continue;
      expect(l.scene.title, id).toMatch(/^HCF of \d+ and \d+$/);
      expect(l.after, id).toEqual([]);
      for (const b of l.intro) expect(/\blist|\ball the factors\b/i.test(b.say), `${id}: ${b.say}`).toBe(false);
    }
  });

  it('stories: the turn names the goal, or the lesson’s lists back exactly two numbers', () => {
    expect(served.get('G4A_FACTORS_008')?.scene.title).toBe('HCF of 48 and 60');
    expect(served.get('Q_CH06_014')?.scene.title).toBe('HCF of 48 and 36');
    expect(served.get('PYQ_2018_Q01')?.scene.title).toBe('HCF of 84 and 108');
    expect(served.get('G4A_FACTORS_014')?.scene.title).toBe('LCM of 10 and 15');
    // Bells at 9:00: the scene finds 36, and the lesson itself says 9:36.
    const bells = served.get('Q_CH06_013');
    expect(bells?.scene.title).toBe('LCM of 12 and 18');
    expect(bells?.after.length).toBeGreaterThan(0);
    // Buses every 15 and 20 minutes from 6:00 to 10:00: the scene finds 60, the lesson counts 5.
    expect(served.get('G4A_FACTORS_018')?.scene.title).toBe('LCM of 15 and 20');
    expect(served.get('G4A_FACTORS_018')?.after.length).toBeGreaterThan(0);
    expect(served.get('EXT_G4_FP_2025_025')?.scene.title).toBe('LCM of 12 and 18');
  });

  it('a story about three numbers is never taught as two', () => {
    // Lights every 4, 6 and 9 seconds: LCM(4, 9) is 36 too, but the 6 matters.
    expect(served.has('G4A_FACTORS_007')).toBe(false);
    // Groups of 4, 5 or 6 with 3 over.
    expect(served.has('G4A_FACTORS_019')).toBe(false);
  });

  it('digit tests, hidden digits, counts in a range and even factors read Grade 4 lines', () => {
    for (const id of ['Q_CH06_003', 'Q_CH06_004', 'Q_CH06_016', 'G4A_FACTORS_011', 'EXT_G4_FP_2020_014', 'EXT_G4_FP_2023_036']) {
      expect(served.get(id)?.scene.title, id).toMatch(/^Which number does \d+ divide\?$/);
    }
    for (const id of ['PYQ_2018_Q16', 'PYQ_2019_Q21', 'EXT_G4_FP_2020_040', 'G4A_FACTORS_010']) expect(served.has(id), id).toBe(true);
    for (const id of ['PH3_EXT_G4_FP_2016_003_01', 'PH3_EXT_G4_FP_2025_004_01', 'PYQ_2019_Q35']) {
      expect(served.get(id)?.scene.title, id).toMatch(/^Count the multiples of /);
    }
    expect(served.get('G4A_FACTORS_013')?.scene.title).toBe('Even factors of 48');
  });
});

describe('factor trees on made-up Grade 4 lessons', () => {
  const w = (text: string, tone?: 'given' | 'answer') => ({ op: 'write' as const, id: text, text, ...(tone ? { tone } : {}) });
  const hcfLesson = (list12: string, list15 = '1, 3, 5, 15'): TeachBeat[] => [
    { say: 'Find the H C F of 12 and 15.', board: [w('HCF of 12 and 15 = ?', 'given')] },
    { say: 'We list the factors of each number.', board: [w(`Factors of 12: ${list12}`), w(`Factors of 15: ${list15}`)] },
    { say: 'In both lists: 1 and 3.', board: [w('In both lists: 1, 3')] },
    { say: 'So the H C F is 3.', board: [w('HCF = 3', 'answer')] },
  ];

  it('serves a complete factor list, and refuses lists with a factor missing', () => {
    expect(factorsFromLesson('T1', hcfLesson('1, 2, 3, 4, 6, 12'), '3')?.scene.title).toBe('HCF of 12 and 15');
    // One complete list is the lesson's method (stories list the factors of one number only).
    expect(factorsFromLesson('T1', hcfLesson('1, 2, 3, 6, 12'), '3')?.scene.title).toBe('HCF of 12 and 15');
    expect(factorsFromLesson('T1', hcfLesson('1, 2, 3, 6, 12', '1, 3, 15'), '3')).toBeNull();
  });

  it('refuses a story whose lists back no pair, or back two different pairs', () => {
    const story = (lines: string[]): TeachBeat[] => [
      { say: 'Garlands of 10 or 15, or 6.', board: [w('Garlands of 10, 15 or 6. Smallest = ?', 'given')] },
      { say: 'We want the L C M.' },
      { say: 'Count up.', board: lines.map((t) => w(t)) },
      { say: 'So 30.', board: [w('30 flowers', 'answer')] },
    ];
    // 10 and 15 both backed at 30, and 6 worked with too: three numbers, refused.
    expect(factorsFromLesson('T2', story(['Multiples of 15: 15, 30', '10 × 3 = 30', '6 × 5 = 30']), '30')).toBeNull();
    // Nothing backs a pair: refused.
    expect(factorsFromLesson('T2', story(['15 + 15 = 30']), '30')).toBeNull();
    // 10 and 15 backed, 6 never worked with: served.
    expect(factorsFromLesson('T2', story(['Multiples of 15: 15, 30', '10 × 3 = 30']), '30')?.scene.title).toBe('LCM of 10 and 15');
  });
});
