/**
 * The square and root board, as the registry (src/lib/living/registry.ts) holds it: its
 * chapter, how it turns a lesson into a Living lesson, its truth rules and a few
 * questions for the developer gallery. Pure: no React, no database.
 */

import type { BoardLogic } from '../registry';
import { squareProblems } from './checks';
import { SQUARE_NODES, squaresFromLesson } from './fromLesson';
import type { SquareScene } from './types';

export const squaresLogic: BoardLogic<SquareScene> = {
  board: 'squares',
  nodes: SQUARE_NODES,
  fromLesson: squaresFromLesson,
  problems: squareProblems,
  samples: [
    'VAR2_EXT_G5_WS_B5_024_04', // 12²: tiles cut after 10
    'VAR2_EXT_G5_WS_B5_007_04', // 14²: tiles, 140 + 56
    'EXT_G5_FP_2018_034', // 125²: a strip square in three parts
    'VAR2_EXT_G5_WS_B5_001_01', // √484: fences, last digit, test 22
    'VAR2_EXT_G5_WS_B5_007_01', // √81: walk up from 8 × 8
    'EXT_G5_WS_B5_014', // 386 − ? : hop down to 361
    'EXT_G5_WS_B5_015', // 1400 + ? : hop up to 1444
    'AIGEN_grade5_6bbe6abc-c0c0-42b4-926a-2a31c04afbf5', // 39 more make the next square: the gap backwards
    'AIGEN_grade5_f1fe077a-4169-4b2d-8add-83014e721e8e', // a border round 196 tiles
    'IPMTB_grade5_ch04_q002', // which is a square: 69, 111 and 554 in gaps, 289 lands
    'BOOST_EXT_G5_WS_B5_001_05', // √x + 10 = 22
  ],
};
