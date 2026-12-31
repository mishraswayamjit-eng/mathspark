/**
 * The ratio (unitary) table board ('ratio'): the server-side logic the registry
 * (src/lib/living/registry.ts) needs. Design: design/living-maths/boards/ratio-table-unit-ladder.md, part A.
 * Client-safe: no React, no database.
 */

import type { BoardLogic } from '../registry';
import { ratioProblems } from './checks';
import { RATIO_NODES, ratioFromLesson } from './fromLesson';
import type { RatioScene } from './types';

export const ratioLogic: BoardLogic<RatioScene> = {
  board: 'ratio',
  nodes: RATIO_NODES,
  fromLesson: ratioFromLesson,
  problems: ratioProblems,
  samples: [
    'EXT_G5_FP_2017_031',
    'EXT_G5_FP_2016_017',
    'EXT_G5_FP_2016_034',
    'EXT_G5_FP_2025_003',
    'EXT_G5_WS_B3_021',
    'AIGEN_grade5_c8f3a7cb-530e-4e77-9630-f3e546143d59',
    'AIGEN_grade5_29c81b6d-a4f6-47b3-930f-76d2073ba15e',
    'EXT_G5_FP_2017_008',
    'EXT_G5_FP_2023_014',
    'EXT_G5_FP_2019_009',
  ],
};
