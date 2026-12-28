// Pure rules of the Daily Challenge: which challenge is today's, how a set of
// answers is marked, what it earns, and how "done today" is remembered. No
// database, no files, no browser: safe to import anywhere and unit-tested.

import { usageDayKey } from '@/lib/sharedUtils';

const DAY_MS = 86_400_000;
const LETTERS = ['A', 'B', 'C', 'D'];

/**
 * `ContentView.kind` of the row that records a finished Daily Challenge. One
 * row per child per India-time day (see `dailyChallengeRefId`): the table's
 * unique key on (student, kind, refId) is what stops a second payment.
 */
export const DAILY_CHALLENGE_KIND = 'daily_challenge';

/** XP for each right answer in the Daily Challenge (the same as a practice question). */
export const DAILY_CHALLENGE_XP_PER_CORRECT = 20;

/** `ContentView.refId` for the challenge of the India-time day `now` falls on: YYYY-MM-DD. */
export function dailyChallengeRefId(now: Date = new Date()): string {
  return usageDayKey(now).toISOString().slice(0, 10);
}

/** Day of the year (1 January = 1) of the India-time date `now` falls on. */
export function indiaDayOfYear(now: Date = new Date()): number {
  const indiaDate = usageDayKey(now); // that date at 00:00 UTC
  const start = Date.UTC(indiaDate.getUTCFullYear(), 0, 0);
  return Math.round((indiaDate.getTime() - start) / DAY_MS);
}

/** Which of a grade's `count` challenges is played on `dayOfYear` (they go round again). */
export function challengeIndexForDay(dayOfYear: number, count: number): number {
  if (!(count > 0)) return -1;
  return (((dayOfYear - 1) % count) + count) % count;
}

export interface DailyChallengeMark {
  /** One entry per question, in order: true when that answer is right. */
  results: boolean[];
  score: number;
  total: number;
}

/**
 * Mark a child's answers against the challenge's own answer key. `answers` must
 * hold exactly one letter A-D per question, in question order; anything else
 * (too few, too many, not a letter) is not marked at all and returns null.
 */
export function gradeDailyChallenge(
  questions: ReadonlyArray<{ correctAnswer: string }>,
  answers: ReadonlyArray<unknown>,
): DailyChallengeMark | null {
  if (questions.length === 0 || answers.length !== questions.length) return null;
  const results: boolean[] = [];
  let score = 0;
  for (let i = 0; i < questions.length; i++) {
    const given = answers[i];
    if (typeof given !== 'string' || LETTERS.indexOf(given) === -1) return null;
    const right = given === questions[i].correctAnswer;
    results.push(right);
    if (right) score++;
  }
  return { results, score, total: questions.length };
}

/** XP a score earns before the day's cap is applied. */
export function dailyChallengeRawXP(score: number): number {
  if (!(score > 0)) return 0;
  return Math.floor(score) * DAILY_CHALLENGE_XP_PER_CORRECT;
}

const MILESTONES: Record<number, string> = {
  7: '🌟 1-Week Warrior',
  30: '💪 Monthly Master',
  100: '🔥 Century Champion',
  365: '🏆 Year-Long Legend',
};

/** The badge line for a streak of exactly this many days, if it is a milestone. */
export function getStreakMilestone(streak: number): string | null {
  return MILESTONES[streak] ?? null;
}

/**
 * Practice moments for the streak: the child's answers plus the moment each
 * Daily Challenge was finished, newest first (the order the streak readers
 * expect). A finished challenge is one moment on its day.
 */
export function mergePracticeMoments(
  attempts: ReadonlyArray<{ createdAt: Date }>,
  challenges: ReadonlyArray<{ completedAt: Date | null }>,
): Array<{ createdAt: Date }> {
  const out: Array<{ createdAt: Date }> = [];
  for (let i = 0; i < attempts.length; i++) out.push({ createdAt: attempts[i].createdAt });
  let added = false;
  for (let i = 0; i < challenges.length; i++) {
    const at = challenges[i].completedAt;
    if (!at) continue;
    out.push({ createdAt: at });
    added = true;
  }
  if (added) out.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  return out;
}
