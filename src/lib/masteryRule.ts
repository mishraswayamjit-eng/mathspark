/**
 * The one rule for calling a topic "Mastered" (owner decision, Dec 2026): a single
 * right answer, or a handful, is not mastery.
 *
 *   Mastered    at least MASTERED_MIN_TRIES counted answers AND at least 80% of them right
 *   Practicing  at least 40% right (also the best a topic can be with fewer counted answers)
 *   NotStarted  under 40% right, or nothing counted yet
 *
 * "Counted answers" for the stored level are the last 10 first tries of a day
 * (`lastTenFirstTries` in src/lib/mastery.ts). The colour bands on screens
 * (`masteryBand` in src/lib/masteryBand.ts) apply the same minimum before their
 * "Mastered" band.
 *
 * Pure: no database. Safe for server and client code.
 */

import type { MasteryLevel } from '@/types';

/** The fewest counted answers before a topic can be called Mastered. */
export const MASTERED_MIN_TRIES = 5;

/** Share of counted answers that must be right for Mastered. */
export const MASTERED_MIN_RATIO = 0.8;

/** Share of counted answers that must be right for Practicing. */
export const PRACTICING_MIN_RATIO = 0.4;

/** True when there are enough counted answers for a topic to be called Mastered at all. */
export function enoughForMastered(counted: number): boolean {
  return counted >= MASTERED_MIN_TRIES;
}

/** The stored mastery level from `correct` right answers out of `counted` counted answers. */
export function masteryLevelFrom(correct: number, counted: number): MasteryLevel {
  if (!(counted > 0)) return 'NotStarted';
  const ratio = correct / counted;
  if (ratio >= MASTERED_MIN_RATIO && enoughForMastered(counted)) return 'Mastered';
  if (ratio >= PRACTICING_MIN_RATIO) return 'Practicing';
  return 'NotStarted';
}
