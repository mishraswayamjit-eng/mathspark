// The decisions behind the weekly email to a parent, as pure functions:
// who it goes to, whether one is due, and which kind. Unit tested in
// src/lib/weeklyReport/weeklyReport.test.ts.

import { istDayNumber } from '@/lib/sharedUtils';
import { masteryBand, MASTERY_BANDS } from '@/lib/masteryBand';

const DAY_MS = 24 * 60 * 60 * 1000;

/** The report looks back this far. */
export const REPORT_WEEK_MS = 7 * DAY_MS;

/**
 * A child is not emailed about again until this long after the last email.
 * A little under a week, so a cron run that starts a few minutes early (or a
 * run that finished late last week) still sends, while a second run in the
 * same week sends nothing.
 */
export const REPORT_MIN_GAP_MS = 6 * DAY_MS;

// ── Who gets it ─────────────────────────────────────────────────────────────

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function cleanEmail(raw: string | null | undefined): string | null {
  const email = (raw ?? '').trim().toLowerCase();
  return email && email.length <= 254 && EMAIL_RE.test(email) ? email : null;
}

export interface RecipientInput {
  weeklyReportOptOut: boolean;
  /** The linked parent account, if the child has one. */
  parent: { email: string; deletedAt: Date | null; emailVerifiedAt: Date | null } | null;
}

/**
 * The address the weekly email goes to, or null for "send nothing".
 * Only a linked parent account whose email was confirmed through the parent
 * link gets the email. The address typed at sign-up (Student.parentEmail) is
 * never used: nobody has shown they can read it.
 *   - Unsubscribed: nothing.
 *   - No linked parent account, a closed one, or an unconfirmed one: nothing.
 */
export function reportRecipient(input: RecipientInput): string | null {
  if (input.weeklyReportOptOut) return null;
  if (!input.parent || input.parent.deletedAt || !input.parent.emailVerifiedAt) return null;
  return cleanEmail(input.parent.email);
}

// ── Once a week ─────────────────────────────────────────────────────────────

/** True when no email has gone out for this child in the last REPORT_MIN_GAP_MS. */
export function reportIsDue(lastReportSentAt: Date | null | undefined, now: Date): boolean {
  if (!lastReportSentAt) return true;
  return now.getTime() - lastReportSentAt.getTime() >= REPORT_MIN_GAP_MS;
}

/** The newest `lastReportSentAt` that still counts as due (for the database query). */
export function dueCutoff(now: Date): Date {
  return new Date(now.getTime() - REPORT_MIN_GAP_MS);
}

export type ReportKind = 'weekly' | 'quiet' | 'none';

/**
 * Which email, if any, this child's parent gets.
 *   - practised in the last 7 days            → the weekly report
 *   - did not, but did in the 7 days before   → one short "we missed you" note
 *   - quiet for two weeks or more             → nothing (so the note is sent at
 *     most once after a child goes quiet, and never to a child who never practised)
 */
export function reportKind(input: {
  now: Date;
  lastReportSentAt: Date | null | undefined;
  attemptTimes: Date[];
}): ReportKind {
  if (!reportIsDue(input.lastReportSentAt, input.now)) return 'none';
  const nowMs = input.now.getTime();
  let thisWeek = false;
  let weekBefore = false;
  for (const t of input.attemptTimes) {
    const age = nowMs - t.getTime();
    if (age < 0) continue;
    if (age <= REPORT_WEEK_MS) thisWeek = true;
    else if (age <= 2 * REPORT_WEEK_MS) weekBefore = true;
  }
  if (thisWeek) return 'weekly';
  if (weekBefore) return 'quiet';
  return 'none';
}

// ── The small, honest numbers ───────────────────────────────────────────────

export interface WeekAttempt {
  /** The topic line the answer counts under; null counts in the totals only. */
  topicId: string | null;
  isCorrect: boolean;
  createdAt: Date;
}

export interface WeekTopic {
  topicId: string;
  answered: number;
  correct: number;
}

export interface WeekNumbers {
  questionsAnswered: number;
  questionsCorrect: number;
  /** Different India-time days with at least one answer. */
  daysPractised: number;
  /** Per topic, most answered first. */
  topics: WeekTopic[];
}

/** Counts for the attempts of the last 7 days (older ones in the list are ignored). */
export function weekNumbers(attempts: WeekAttempt[], now: Date): WeekNumbers {
  const since = now.getTime() - REPORT_WEEK_MS;
  const days: Record<number, boolean> = {};
  const byTopic: Record<string, WeekTopic> = {};
  let answered = 0;
  let correct = 0;
  for (const a of attempts) {
    const t = a.createdAt.getTime();
    if (t < since || t > now.getTime()) continue;
    answered++;
    if (a.isCorrect) correct++;
    days[istDayNumber(a.createdAt)] = true;
    if (a.topicId === null) continue;
    const row = byTopic[a.topicId] ?? (byTopic[a.topicId] = { topicId: a.topicId, answered: 0, correct: 0 });
    row.answered++;
    if (a.isCorrect) row.correct++;
  }
  const topics = Object.values(byTopic).sort(
    (a, b) => b.answered - a.answered || a.topicId.localeCompare(b.topicId),
  );
  return { questionsAnswered: answered, questionsCorrect: correct, daysPractised: Object.keys(days).length, topics };
}

// ── Topics that moved up a band ─────────────────────────────────────────────

/** Fewer answers than this before the week is too little to call a band. */
export const MIN_ANSWERS_FOR_BAND = 5;

export interface BandMove {
  topicId: string;
  from: string;
  to: string;
}

/**
 * Topics whose band (src/lib/masteryBand.ts: the same bands the app shows) is
 * higher now than at the start of the week.
 *
 * Worked out from stored numbers only: `Progress.attempted/correct` are the
 * all-time totals now; taking away this week's answers gives the totals at the
 * start of the week. A topic counts only if it already had
 * MIN_ANSWERS_FOR_BAND answers before the week, so a first try is not called a
 * move, and only upward moves are returned.
 */
export function bandMoves(
  progress: Array<{ topicId: string; attempted: number; correct: number }>,
  week: WeekTopic[],
): BandMove[] {
  const rank = (id: string) => MASTERY_BANDS.findIndex((b) => b.id === id);
  const weekBy: Record<string, WeekTopic> = {};
  for (const w of week) weekBy[w.topicId] = w;
  const moves: BandMove[] = [];
  for (const p of progress) {
    const w = weekBy[p.topicId];
    if (!w || w.answered === 0) continue;
    const beforeAttempted = p.attempted - w.answered;
    const beforeCorrect = p.correct - w.correct;
    // Totals that do not add up (a count still catching up) are left out.
    if (beforeAttempted < MIN_ANSWERS_FOR_BAND || beforeCorrect < 0 || beforeCorrect > beforeAttempted) continue;
    if (p.attempted <= 0 || p.correct < 0 || p.correct > p.attempted) continue;
    const before = masteryBand(Math.round((beforeCorrect / beforeAttempted) * 100), beforeAttempted);
    const after = masteryBand(Math.round((p.correct / p.attempted) * 100), p.attempted);
    if (rank(after.id) > rank(before.id)) moves.push({ topicId: p.topicId, from: before.label, to: after.label });
  }
  return moves.sort((a, b) => a.topicId.localeCompare(b.topicId));
}

/**
 * The topic a little more practice would help most: the one practised this week
 * (at least 3 answers) with the lowest share right, if that share is under 75%.
 */
export function topicThatHelpsNext(week: WeekTopic[]): string | null {
  const candidates = week
    .filter((t) => t.answered >= 3 && t.correct / t.answered < 0.75)
    .sort((a, b) => a.correct / a.answered - b.correct / b.answered || b.answered - a.answered || a.topicId.localeCompare(b.topicId));
  return candidates.length > 0 ? candidates[0].topicId : null;
}
