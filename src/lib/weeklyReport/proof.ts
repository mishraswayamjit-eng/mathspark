// "Proof of learning": one pair of questions from the child's own week. A
// question they missed, and a different question on the same topic that they
// later got right on the first try with no hints.
//
// Chosen by rule from Attempt rows; nothing is written by a model and nothing is
// explained. The email shows the two question texts and the days, no more.

import { istDayNumber } from '@/lib/sharedUtils';

const IST_OFFSET_MS = 330 * 60 * 1000;
const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

/** The India-time weekday name of a moment, e.g. "Monday". */
export function istWeekday(when: Date): string {
  return DAY_NAMES[new Date(when.getTime() + IST_OFFSET_MS).getUTCDay()];
}

/** Words that mean the question cannot be read without its picture or table. */
const NEEDS_A_PICTURE = /\b(figure|diagram|shown|above|below|following|graph|chart|picture|image|table|grid|pattern|shaded|number line|clock)\b/i;

/**
 * True when a question's text can stand on its own in an email: plain words and
 * numbers, a sensible length, no maths markup, not an interactive question and
 * not one that points at a picture. When unsure, the answer is no.
 */
export function isEmailSafeQuestion(q: {
  questionText: string;
  questionLatex?: string | null;
  interactionType?: string | null;
}): boolean {
  const text = (q.questionText ?? '').trim();
  if (text.length < 12 || text.length > 220) return false;
  if (q.interactionType) return false;
  if ((q.questionLatex ?? '').trim() !== '') return false;
  if (/[\\$<>{}_^|]/.test(text) || text.indexOf('\n') !== -1) return false;
  if (NEEDS_A_PICTURE.test(text)) return false;
  return true;
}

export interface ProofAttempt {
  questionId: string;
  topicId: string;
  questionText: string;
  /** isEmailSafeQuestion() for this question. */
  emailSafe: boolean;
  isCorrect: boolean;
  hintUsed: number;
  createdAt: Date;
}

export interface ProofSide {
  questionId: string;
  questionText: string;
  at: Date;
  /** India-time weekday, e.g. "Monday". */
  day: string;
}

export interface ProofPair {
  topicId: string;
  missed: ProofSide;
  solved: ProofSide;
}

function side(a: ProofAttempt): ProofSide {
  return { questionId: a.questionId, questionText: a.questionText.trim(), at: a.createdAt, day: istWeekday(a.createdAt) };
}

/**
 * Every pair this week's attempts allow, best first.
 *
 * Only a child's FIRST try at each question in the list counts (a second go
 * comes after the answer was shown). For each topic:
 *   - missed: the earliest first try that was not right;
 *   - solved: a first try at a DIFFERENT question, right, with no hints, on a
 *     later India-time day than the miss.
 * Both texts must be email-safe. Best first = the most recent solve; ties go to
 * the topic id, then the question id, so the choice never depends on row order.
 */
export function proofCandidates(attempts: ProofAttempt[]): ProofPair[] {
  const ordered = [...attempts].sort(
    (a, b) => a.createdAt.getTime() - b.createdAt.getTime() || a.questionId.localeCompare(b.questionId),
  );
  const seen: Record<string, boolean> = {};
  const firstTries: ProofAttempt[] = [];
  for (const a of ordered) {
    if (seen[a.questionId]) continue;
    seen[a.questionId] = true;
    firstTries.push(a);
  }

  const missByTopic: Record<string, ProofAttempt> = {};
  for (const a of firstTries) {
    if (!a.isCorrect && a.emailSafe && !missByTopic[a.topicId]) missByTopic[a.topicId] = a;
  }

  const pairs: ProofPair[] = [];
  for (const a of firstTries) {
    const miss = missByTopic[a.topicId];
    if (!miss) continue;
    if (!a.isCorrect || a.hintUsed !== 0 || !a.emailSafe) continue;
    if (a.questionId === miss.questionId) continue;
    if (istDayNumber(a.createdAt) <= istDayNumber(miss.createdAt)) continue;
    pairs.push({ topicId: a.topicId, missed: side(miss), solved: side(a) });
  }
  return pairs.sort(
    (a, b) =>
      b.solved.at.getTime() - a.solved.at.getTime() ||
      a.topicId.localeCompare(b.topicId) ||
      a.solved.questionId.localeCompare(b.solved.questionId),
  );
}

/**
 * The pair to show, or null. `triedBefore` holds the ids of questions the child
 * had already tried before this week: a solve of one of those is not a first
 * try, so that pair is passed over.
 */
export function pickProofPair(candidates: ProofPair[], triedBefore: ReadonlySet<string>): ProofPair | null {
  for (const pair of candidates) {
    if (!triedBefore.has(pair.solved.questionId)) return pair;
  }
  return null;
}
