/**
 * Grade 5 bank questions moved down to Grade 4 (design/G5-EXAM-LIKENESS.md, section 3).
 *
 * A move keeps the question's id, so children's answers stay attached, and every moved id
 * still names Grade 5 ("G5"). Living Maths reads the grade from the id in two places: the
 * Grade 4 id test (./expr/grade4.ts, `isGrade4Question`) and the Grade 4 geometry reader's gate
 * (./geometry/fromLessonG4.ts, `isGrade4Reader`). Both consult this list, so a moved question is
 * treated as the Grade 4 question it now is.
 *
 * The list is src/data/movedToGrade4.json, written only by
 * `python -X utf8 scripts/fixes/g5_below_grade.py apply move --write` (and emptied again by
 * `undo move --write`). Do not edit it by hand. src/lib/__tests__/livingExprG4.test.ts and
 * livingGeometryG4.test.ts hold it to exactly the Grade 4 bank ids that name Grade 5.
 *
 * Client-safe: no server imports.
 */

import moved from '@/data/movedToGrade4.json';

const MOVED = new Set<string>((moved as { ids: string[] }).ids);

/** The moved ids, in id order. */
export const MOVED_TO_GRADE_4_IDS: readonly string[] = (moved as { ids: string[] }).ids;

/** True for a Grade 5 question that now lives in Grade 4. */
export function isMovedToGrade4(questionId: string): boolean {
  return MOVED.has(questionId);
}
