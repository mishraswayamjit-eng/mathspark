// What a parent may set as their child's exam goal: an exam date and a target
// score. Pure, so the rules are unit tested and the form and the route agree.

/** Highest score on the exam paper (40 questions), as on the child's own profile screen. */
export const TARGET_SCORE_MAX = 40;

/** How far ahead an exam date may be. */
const MAX_DAYS_AHEAD = 3 * 366;
const DAY_MS = 24 * 60 * 60 * 1000;
const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

export type GoalResult =
  | { ok: true; examDate: Date | null; targetScore: number | null }
  | { ok: false; problem: string };

/**
 * Checks the form values. `examDate` is "YYYY-MM-DD" or '' (none);
 * `targetScore` is a whole number from 1 to 40, or null (none).
 */
export function parseExamGoal(input: { examDate?: string | null; targetScore?: number | null }, now: Date): GoalResult {
  let examDate: Date | null = null;
  const rawDate = (input.examDate ?? '').trim();
  if (rawDate) {
    const m = DATE_RE.exec(rawDate);
    const d = m ? new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]))) : null;
    // Date.UTC rolls 31 February over to March: reject anything that does not read back the same.
    if (!d || isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== rawDate) {
      return { ok: false, problem: 'Please check the exam date.' };
    }
    if (d.getTime() < now.getTime() - DAY_MS) {
      return { ok: false, problem: 'The exam date needs to be today or later.' };
    }
    if (d.getTime() > now.getTime() + MAX_DAYS_AHEAD * DAY_MS) {
      return { ok: false, problem: 'That exam date is a long way off. Please check the year.' };
    }
    examDate = d;
  }

  let targetScore: number | null = null;
  if (input.targetScore !== null && typeof input.targetScore !== 'undefined') {
    const n = input.targetScore;
    if (typeof n !== 'number' || !Number.isInteger(n) || n < 1 || n > TARGET_SCORE_MAX) {
      return { ok: false, problem: `The target score is a whole number from 1 to ${TARGET_SCORE_MAX}.` };
    }
    targetScore = n;
  }
  return { ok: true, examDate, targetScore };
}
