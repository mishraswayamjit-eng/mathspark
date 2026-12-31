/**
 * The counting boxes board, as the registry (src/lib/living/registry.ts) holds it: its
 * chapters, how it turns a lesson into a Living lesson, its truth rules and a few questions
 * for the developer gallery. Pure: no React, no database.
 */

import type { BoardLogic } from '../registry';
import { countProblems } from './checks';
import { COUNTING_NODES, countingFromLesson } from './fromLesson';
import type { CountScene } from './types';

export const countingLogic: BoardLogic<CountScene> = {
  board: 'counting',
  nodes: COUNTING_NODES,
  fromLesson: countingFromLesson,
  problems: countProblems,
  samples: [
    'PH3_EXT_G5_WS_01_014_03_b', // odd 100 to 140: jumps, fence post, runs of ten
    'PH3_EXT_G5_WS_B4_019_02_b', // even 1 to 31: both bounds drop (first 2, last 30)
    'EXT_G5_WS_B4_003', // multiples of 3 between 60 and 100: hollow posts
    'PH3_EXT_G5_WS_01_003_01', // 50 to 100 by 6: 8 terms, all drawn, listing check
    'PH3_EXT_G5_WS_B2_025_01', // 10 to 210 by 3: 67 terms, drawn short
    'PH3_EXT_G5_WS_01_016_03', // 4-digit odd: slots 9 × 10 × 10 × 5, halving check
    'EXT_G5_WS_01_014', // 2-digit even with an odd tens digit: a condition per box
    'EXT_G5_WS_01_015', // 7, 0, 3, 9 each once: pool, zero cannot lead, example path
    'EXT_G5_WS_01_016', // below 5000: a fixed box, full listing of 6
    'PH3_EXT_G5_WS_01_012_02', // 150 pages: three bands
    'EXT_G5_WS_B4_018', // the digit hunt: 7s in the primes to 100
    'EXT_G5_WS_01_012', // greatest odd number, then the lesson's middle digit
    'EXT_G5_WS_01_011', // greatest number, then the lesson's successor
  ],
};
