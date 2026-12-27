/** The fractions board ('fractions', the fraction wall), as the registry holds it. */

import type { BoardLogic } from '../registry';
import type { FractionsScene } from './types';
import { FRACTIONS_NODES, fractionsFromLesson } from './fromLesson';
import { fractionsProblems } from './checks';

export const fractionsLogic: BoardLogic<FractionsScene> = {
  board: 'fractions',
  nodes: FRACTIONS_NODES,
  fromLesson: fractionsFromLesson,
  problems: fractionsProblems,
  samples: ['BOOST_EXT_G5_WS_B7_002_05', 'BOOST_EXT_G5_WS_B7_020_05', 'BOOST_EXT_G5_WS_B7_001_05', 'BOOST_EXT_G5_WS_B7_001_07'],
};
