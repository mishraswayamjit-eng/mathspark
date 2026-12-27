/**
 * The factor tree and Venn board, as the registry (src/lib/living/registry.ts) holds it:
 * its chapters, how it turns a lesson into a Living lesson, its truth rules and a few
 * questions for the developer gallery. Pure: no React, no database.
 */

import type { BoardLogic } from '../registry';
import { factorProblems } from './checks';
import { FACTOR_NODES, factorsFromLesson } from './fromLesson';
import type { FactorScene } from './types';

export const factorLogic: BoardLogic<FactorScene> = {
  board: 'factors',
  nodes: FACTOR_NODES,
  fromLesson: factorsFromLesson,
  problems: factorProblems,
  samples: [
    'BOOST_EXT_G5_WS_B4_007_07', // HCF of 56 and 48: unequal twos, both turns
    'BOOST_EXT_G5_WS_B4_013_05', // LCM of 18 and 8
    'EXT_G5_WS_B6_007', // 39 and 51 leave remainder 3: the lesson's own intro, then trees for 36 and 48
    'VAR_EXT_G5_WS_B4_011_04', // LCM of 4 and 7: nothing shared, the middle stays empty
  ],
};
