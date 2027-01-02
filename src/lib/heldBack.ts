/**
 * Bank questions held back from every child until a person resolves them
 * (design/INTEGRITY-AUDIT.md, B3 and B4).
 *
 * The list is src/data/heldBackQuestions.json, written by
 * `python -X utf8 scripts/audit/held_back.py` from the bank with the fix overlay
 * laid on top. A row is on it when its notes or steps contradict its keyed answer
 * (which is right is not known) or when two of its options say the same thing.
 * No key is changed: a person re-derives it, and the row leaves the list on the
 * next run of the script.
 *
 * This is the ONE list. It is read by:
 *   - every database read of servable questions, through `USABLE_QUESTION_FILTER`
 *     (src/lib/db.ts): practice, "Try one like it", the diagnostic, the daily plan's
 *     reads and the mock pools;
 *   - the skill drills (src/lib/drillBand.ts);
 *   - the stored daily copies of Grades 2 and 6-9 (src/app/api/daily-challenge-data);
 *   - the daily plan builder (scripts/daily/build.py), which never plans one.
 * src/lib/__tests__/heldBack.test.ts works the list out again from the files.
 *
 * Pure: no file or network access. Safe to import anywhere.
 */

import heldBackJson from '@/data/heldBackQuestions.json';

interface HeldBackRow {
  grade: number;
  key: string;
  reasons: string[];
}

const ROWS = (heldBackJson as unknown as { questions: Record<string, HeldBackRow> }).questions;

/** The ids held back, in id order. */
export const HELD_BACK_QUESTION_IDS: readonly string[] = Object.keys(ROWS);

const HELD = new Set<string>(HELD_BACK_QUESTION_IDS);

/** True when a bank question (or a stored copy of it, by its source id) must not be given to a child. */
export function isHeldBackQuestion(id: string | null | undefined): boolean {
  return typeof id === 'string' && HELD.has(id);
}

interface StoredQuestionLike {
  sourceId?: unknown;
  questionNumber?: unknown;
  correctAnswer: string;
  [key: string]: unknown;
}

interface StoredChallengeLike<Q extends StoredQuestionLike> {
  questions: Q[];
  answerKey?: unknown;
  questionsCount?: unknown;
  [key: string]: unknown;
}

/**
 * A stored daily challenge (data/daily-challenges.json, Grades 2 and 6-9) with its
 * held-back questions taken out, renumbered from 1 with its answer key rebuilt to
 * match. The same challenge object comes back when nothing is held back, so the
 * GET that shows it and the POST that marks it always agree.
 */
export function storedChallengeWithoutHeldBack<Q extends StoredQuestionLike, C extends StoredChallengeLike<Q>>(
  challenge: C,
): C {
  const kept = challenge.questions.filter((q) => !isHeldBackQuestion(typeof q.sourceId === 'string' ? q.sourceId : null));
  if (kept.length === challenge.questions.length) return challenge;
  const questions = kept.map((q, i) => ({ ...q, questionNumber: i + 1 }));
  const answerKey: Record<string, string> = {};
  for (let i = 0; i < questions.length; i++) answerKey[String(i + 1)] = questions[i].correctAnswer;
  return { ...challenge, questions, answerKey, questionsCount: questions.length };
}
