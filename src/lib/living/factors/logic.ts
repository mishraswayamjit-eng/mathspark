/**
 * The factor tree and Venn board, as the registry (src/lib/living/registry.ts) holds it:
 * its chapters, how it turns a lesson into a Living lesson, its truth rules and a few
 * questions for the developer gallery. Pure: no React, no database.
 *
 * Two kinds of scene share the board: factor trees and a Venn for HCF and LCM, and the
 * digit-test scene for divisibility rules (digitTypes.ts). Trees are tried first.
 */

import type { TeachBeat } from '@/lib/teach/types';
import type { LivingLesson } from '../lessonParts';
import type { BoardLogic } from '../registry';
import { factorProblems } from './checks';
import { digitProblems } from './digitChecks';
import { digitsFromLesson } from './digitFromLesson';
import { isDigitScene, type FactorBoardScene } from './digitTypes';
import { FACTOR_NODES, factorsFromLesson } from './fromLesson';

/** The Living lesson for this question: factor trees if they fit, else a digit test. */
export function factorBoardFromLesson(questionId: string, beats: TeachBeat[], correctOptionText: string): LivingLesson<FactorBoardScene> | null {
  return factorsFromLesson(questionId, beats, correctOptionText) ?? digitsFromLesson(questionId, beats, correctOptionText);
}

export function factorBoardProblems(scene: FactorBoardScene): string[] {
  return isDigitScene(scene) ? digitProblems(scene) : factorProblems(scene);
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
  ],
};
