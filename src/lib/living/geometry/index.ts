/**
 * The geometry board's entry in the registry (src/lib/living/registry.ts): area, perimeter
 * and angles on a twin stage. See ./fromLesson.ts for when it teaches a question and
 * ./checks.ts for its truth rules.
 */

import type { BoardLogic } from '../registry';
import { geometryProblems } from './checks';
import { GEOMETRY_NODES, geometryFromLesson } from './fromLesson';
import type { GeoScene } from './types';

export const geometryLogic: BoardLogic<GeoScene> = {
  board: 'geometry',
  nodes: GEOMETRY_NODES,
  fromLesson: geometryFromLesson,
  problems: geometryProblems,
  samples: [
    'VAR_G5_vary_perimeter_area_V317', // rectangle area: rows of squares
    'VAR_G5_vary_perimeter_area_V301', // triangle area: box it in, the corners turn over
    'VAR_G5_vary_angles_V03',          // supplement: the arm sweeps a half turn, protractor check
    'PH3_EXT_G5_WS_B6_022_02',         // third angle: tear the corners onto a straight line
  ],
};
