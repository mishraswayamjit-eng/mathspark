// The words of the exam-readiness view: the child's card on Progress and the
// parent's section of the report. Pure, so the unit tests can check every line
// (never Wrong, Incorrect, Failed or Error; never "past paper", whatever the
// PAST_PAPERS_ENABLED switch says, so no line needs it).
//
// The child never sees the figure itself, only its band on a five-step meter:
// a ten-year-old reads "43" as a mark (design/next-level/ipm-readiness.md,
// decision 1). Strengths always come first. The parent sees the figure, what it
// is built from, and that the weights are the app's estimate.

import type { ExamTopic, ExamTopicState, ReadinessBand } from './model';
import { FULL_COUNT_ANSWERS } from './model';

export const CHILD_TITLE = 'How ready am I for the exam?';
export const PARENT_TITLE = 'Exam readiness';

/** Band names, for both views. */
export const BAND_LABEL: Record<ReadinessBand, string> = {
  getting_started: 'Getting started',
  building_up: 'Building up',
  on_track: 'On track',
  nearly_there: 'Nearly there',
  exam_ready: 'Exam ready',
};

/** The child's line under the meter. */
export const BAND_CHILD_LINE: Record<ReadinessBand, string> = {
  getting_started: 'You have made a start. A little practice each day does it.',
  building_up: 'You are building a good base. Keep going!',
  on_track: 'You are on track. A few topics will take you further.',
  nearly_there: 'Nearly there. Polish a few topics and you are set.',
  exam_ready: 'You are ready. Keep it fresh until the big day!',
};

/** The Progress page's own words for the three states (masteryBand labels). */
export const STATE_LABEL: Record<ExamTopicState, string> = {
  strong: 'Strong',
  getting_there: 'Getting there',
  not_started: 'Not started',
};

function topicsWord(n: number): string {
  return n === 1 ? 'topic' : 'topics';
}

/** "A", "A and B", "A, B and C", "A, B, C and 2 more". */
export function nameList(names: ReadonlyArray<string>, show = 3): string {
  if (names.length === 0) return '';
  if (names.length === 1) return names[0];
  if (names.length <= show) return `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
  return `${names.slice(0, show).join(', ')} and ${names.length - show} more`;
}

/**
 * The child's first line: what is going well, before anything else.
 * `strongNames` are the Strong topics, heaviest first.
 */
export function childCelebration(input: { started: boolean; strongNames: ReadonlyArray<string>; startedCount: number; total: number }): string {
  const { started, strongNames, startedCount, total } = input;
  if (!started) return "Let's get you ready for the exam! Start with the topics below.";
  if (strongNames.length > 0 && strongNames.length >= total) {
    return `You are Strong in every exam topic. Amazing!`;
  }
  if (strongNames.length > 0) {
    return `You are Strong in ${strongNames.length} exam ${topicsWord(strongNames.length)}: ${nameList(strongNames)}. Brilliant!`;
  }
  return `You have started ${startedCount} of ${total} exam ${topicsWord(total)}. Great start!`;
}

/** The heading over the child's list. */
export function childNextHeading(started: boolean, count: number): string {
  if (!started) return 'Start with these';
  return count === 3 ? 'Next three to work on' : 'Next to work on';
}

/** Why a topic is on the child's list: about the paper and the practice, never about the child. */
export function childReason(t: Pick<ExamTopic, 'attempted' | 'state'>): string {
  if (t.attempted === 0) return 'On the exam and not tried yet.';
  if (t.attempted < FULL_COUNT_ANSWERS) return 'A few more answers and this one counts in full.';
  if (t.state === 'strong') return 'Strong already. A little polish finishes it.';
  return 'A little more practice here helps a lot.';
}

/** The button under CHILD_ALL_DONE. */
export const CHILD_ALL_DONE_ACTION = 'Try a practice test';

/** When nothing is left to work on. */
export const CHILD_ALL_DONE = 'Every exam topic is in the bag. Keep them fresh with a practice test!';

/** When the view could not be worked out (a read failed). */
export const CHILD_UNAVAILABLE = 'Sparky could not work out your exam plan just now. Try again in a little while.';

// ─── Parent ──────────────────────────────────────────────────────────────────

/** The words after the figure. */
export const PARENT_OUT_OF = 'out of 100';

/** "42 out of 100". */
export function parentScore(readiness: number): string {
  return `${readiness} ${PARENT_OUT_OF}`;
}

/** What the figure is, in one paragraph. */
export function parentExplainer(name: string, total: number): string {
  return `An estimate of how much of the exam paper ${name} can already do, from practice answers in the ${total} exam ${topicsWord(total)}. `
    + 'Each topic counts by how much it matters in the exam, and counts in full after '
    + `${FULL_COUNT_ANSWERS} answers.`;
}

/** The note under every parent figure. */
export const PARENT_FOOTNOTE =
  "How much each topic counts is the app's estimate of the exam. This is a guide based on practice in MathSpark, not a predicted mark or rank.";

/** No answers yet: no figure. */
export function parentNotStarted(name: string): string {
  return `${name} has not answered any questions in the exam topics yet, so there is no reading. The topics below are the best place to start.`;
}

/** "Strong 3 · Getting there 5 · Not started 13": strengths first. */
export function parentCounts(counts: Record<ExamTopicState, number>): string {
  return `${STATE_LABEL.strong} ${counts.strong} · ${STATE_LABEL.getting_there} ${counts.getting_there} · ${STATE_LABEL.not_started} ${counts.not_started}`;
}

/** A topic's share of the figure as a whole percentage (at least 1 for a topic in scope). */
export function sharePct(share: number): number {
  return Math.max(1, Math.round(share * 100));
}

/** One line for a topic on the parent's list. */
export function parentReason(t: Pick<ExamTopic, 'attempted' | 'correct' | 'pct' | 'share'>): string {
  const paper = `Counts for about ${sharePct(t.share)}% of the figure`;
  if (t.attempted === 0) return `${paper}. Not started yet.`;
  const right = `${t.correct} of ${t.attempted} right`;
  if (t.attempted < FULL_COUNT_ANSWERS) return `${paper}. ${right} so far; too few answers to count in full.`;
  return `${paper}. ${right} (${t.pct}%).`;
}

/** "Strong: Fractions, Equations and 1 more". */
export function parentStrongLine(names: ReadonlyArray<string>): string {
  return `${STATE_LABEL.strong}: ${nameList(names, 5)}.`;
}

export const PARENT_NEXT_HEADING = 'What would help most next';

export const PARENT_ALL_DONE = 'Every exam topic is fully practised. A timed practice test is the best next step.';

export const PARENT_UNAVAILABLE = 'Exam readiness could not be worked out just now. Reload the page to try again.';
