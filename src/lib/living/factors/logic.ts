/**
 * The factor tree and Venn board, as the registry (src/lib/living/registry.ts) holds it:
 * its chapters, how it turns a lesson into a Living lesson, its truth rules and a few
 * questions for the developer gallery. Pure: no React, no database.
 *
 * Five kinds of scene share the board: factor trees and a Venn for the HCF and LCM of two
 * numbers; the digit-test scene for divisibility rules, hidden digits worked out and factor
 * pairs (digitTypes.ts); and prime rows for the HCF and LCM of three or four numbers, or of
 * two the Venn cannot hold (rowsTypes.ts); and for divisibility, the multiples strip and the
 * sieve (divTypes.ts). Trees are tried first, then digit tests, prime rows, the strip and the
 * sieve.
 */

import type { TeachBeat } from '@/lib/teach/types';
import type { LivingLesson } from '../lessonParts';
import type { BoardLogic, LessonAccept } from '../registry';
import { isGrade4Question } from '../expr/grade4';
import { factorProblems } from './checks';
import { digitProblems } from './digitChecks';
import { digitsFromLesson } from './digitFromLesson';
import { isDigitScene, isRowsScene, type FactorBoardScene } from './digitTypes';
import { sieveFromLesson, stripFromLesson } from './divFromLesson';
import { isSieveScene, isStripScene } from './divTypes';
import { FACTOR_NODES, factorsFromLesson } from './fromLesson';
import { rowsProblems } from './rowsChecks';
import { rowsFromLesson } from './rowsFromLesson';
import { ruleFromLesson } from './ruleFromLesson';
import { sieveProblems } from './sieveChecks';
import { stripProblems } from './stripChecks';

/** The Living lesson for this question: factor trees if they fit, else a digit test, else prime rows, else the multiples strip, else the sieve. */
export function factorBoardFromLesson(
  questionId: string,
  beats: TeachBeat[],
  correctOptionText: string,
  node?: string,
  accept?: LessonAccept<FactorBoardScene>,
): LivingLesson<FactorBoardScene> | null {
  void node;
  const first = factorsFromLesson(questionId, beats, correctOptionText)
    ?? digitsFromLesson(questionId, beats, correctOptionText)
    ?? rowsFromLesson(questionId, beats, correctOptionText)
    ?? stripFromLesson(questionId, beats, correctOptionText)
    ?? sieveFromLesson(questionId, beats, correctOptionText);
  // Grade 4 only, and only when the ways above make nothing the registry would show: the
  // lesson shapes the board learned for Grade 4 (design/living-maths/G4-PLAN.md). Grade 5 is
  // never asked (no `accept`, and the readers refuse any other id), so its scenes stay as they were.
  if (!isGrade4Question(questionId) || (first && (!accept || accept(first)))) return first;
  const g4 = ruleFromLesson(questionId, beats, correctOptionText);
  return g4 && (!accept || accept(g4)) ? g4 : first;
}

export function factorBoardProblems(scene: FactorBoardScene): string[] {
  if (isStripScene(scene)) return stripProblems(scene);
  if (isSieveScene(scene)) return sieveProblems(scene);
  return isDigitScene(scene) ? digitProblems(scene) : isRowsScene(scene) ? rowsProblems(scene) : factorProblems(scene);
}

export const factorLogic: BoardLogic<FactorBoardScene> = {
  board: 'factors',
  nodes: FACTOR_NODES,
  fromLesson: factorBoardFromLesson,
  problems: factorBoardProblems,
  samples: [
    'BOOST_EXT_G5_WS_B4_007_07', // HCF of 56 and 48: unequal twos, both turns
    'BOOST_EXT_G5_WS_B4_013_05', // LCM of 18 and 8
    'EXT_G5_WS_B6_007', // 39 and 51 leave remainder 3: the lesson's own intro, then trees for 36 and 48
    'VAR_EXT_G5_WS_B4_011_04', // LCM of 4 and 7: nothing shared, the middle stays empty
    'VAR_EXT_G5_WS_B3_016_02', // which number does 12 divide: last two digits, then the digit sum
    'EXT_G5_WS_B4_009', // 7✻✻5 by 9: digits tried from 0 up until the digit sum lands on 18
    'EXT_G5_WS_B4_012', // ✻5✻0 by 11: a double can't be 5, so 11 apart: 8 + 8 = 16
    'G5A_DIVISIBILITY_001', // 4P27Q by 5 and 9: Q = 0 or 5, then the digit sum in each case; 3 numbers
    'AIGEN_grade5_bbb676d2-26ea-4c51-8708-762cf1fcaf29', // factors of 72 in pairs until they meet: 12
    'EXT_G5_WS_B3_016', // the multiples strip: jump to 57 × 20, hop back past 999 to 969
    'AIGEN_grade5_1bac6564-782c-49c3-a343-aaebe55372db', // counting tracks of 3 and 5 meet at 15; the one multiple between 40 and 60
    'IPMTB_grade5_ch01_q036', // the sieve: primes from 2 to 49, counted row by row: 15
  ],
};
