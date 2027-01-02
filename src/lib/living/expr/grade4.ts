/**
 * Is this a Grade 4 bank question? (design/living-maths/G4-PLAN.md, Phase 2.)
 *
 * The expressions and place-value boards learned some Grade 4 lesson shapes in Phase 2. Those
 * shapes are tried only for Grade 4 questions, so no Grade 5 scene (served or not) changes:
 * Grade 5's census, availability map and served-boards fixture stay byte-identical. A board is
 * asked with the Grade 5 chapter a Grade 4 topic borrows (src/lib/living/borrowed.ts), so the
 * chapter cannot tell the grades apart; the question id can. Grade 4 bank ids are
 * `G4A_…` and the other authored series `G4<letter>_…` (G4B_, …), `…_G4_…` (EXT_G4,
 * VAR_EXT_G4, BOOST_EXT_G4, PH3_EXT_G4, VAR2_EXT_G4), `Q_CH<n>…`,
 * `Q_DH_…` and `PYQ_<year>…`; no Grade 5 id has any of these forms (the unit tests check both
 * banks: src/lib/__tests__/livingExprG4.test.ts). A Grade 5 question moved down to Grade 4 keeps
 * its `G5` id and is on the moved list instead (../movedToGrade4.ts).
 *
 * Client-safe: no server imports.
 */

import { isMovedToGrade4 } from '../movedToGrade4';

const GRADE4_ID = /(^|_)G4[A-Z]?_|^Q_CH\d|^Q_DH_|^PYQ_\d/;

export function isGrade4Question(questionId: string): boolean {
  return GRADE4_ID.test(questionId) || isMovedToGrade4(questionId);
}
