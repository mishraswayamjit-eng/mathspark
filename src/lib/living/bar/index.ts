/**
 * The bar-model board ('bar') as the registry holds it (src/lib/living/registry.ts).
 * Server and client safe: no React, no database, no model calls.
 */

import type { BoardLogic } from '../registry';
import { barProblems } from './checks';
import { BAR_NODES, barFromLesson } from './fromLesson';
import type { BarScene } from './types';

export const barLogic: BoardLogic<BarScene> = {
  board: 'bar',
  nodes: BAR_NODES,
  fromLesson: barFromLesson,
  problems: barProblems,
  samples: [
    'BOOST_EXT_G5_WS_B3_019_06', 'BOOST_EXT_G5_WS_B2_018_07', 'VAR_G5_vary_simple_interest_V02', 'BOOST_EXT_G5_WS_B2_026_06',
    // The money and mixed recipes: the year strip (time, rate, deposit, two accounts), per cents, ages, averages, a gap.
    'AIGEN_grade5_54d4577b-f74a-4fe4-a21b-2102d004b5ea', 'EXT_G5_FP_2019_031', 'EXT_G5_FP_2019_004', 'AIGEN_grade5_1ffea6d1-eb13-49bd-ab99-25ec5bedcaf1',
    'EXT_G5_FP_2019_016', 'EXT_G5_FP_2019_002', 'EXT_G5_FP_2016_005', 'BOOST_EXT_G5_WS_B2_015_06', 'VAR2_EXT_G5_WS_B2_012_02',
    'VAR_EXT_G5_WS_B2_012_01', 'EXT_G5_WS_B3_030',
  ],
};
