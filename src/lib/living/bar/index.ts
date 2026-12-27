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
  samples: ['BOOST_EXT_G5_WS_B3_019_06', 'BOOST_EXT_G5_WS_B2_018_07', 'VAR_G5_vary_simple_interest_V02', 'BOOST_EXT_G5_WS_B2_026_06'],
};
