/**
 * The unit ladder (`board: 'ladder'`): Grade 5 measurement, changing units one rung at a
 * time, with a grouping strip or glasses as its concrete twin
 * (design/living-maths/boards/ratio-table-unit-ladder.md, part B). Registered in BOARDS
 * after the bar board and the ratio table, so it only sees questions they leave.
 */

import type { BoardLogic } from '../registry';
import { ladderProblems } from './checks';
import { LADDER_NODES, ladderFromLesson } from './fromLesson';
import type { LadderScene } from './types';

export const ladderLogic: BoardLogic<LadderScene> = {
  board: 'ladder',
  nodes: LADDER_NODES,
  fromLesson: ladderFromLesson,
  problems: ladderProblems,
  samples: [
    'VAR2_EXT_G5_WS_B2_026_04',
    'VAR2_EXT_G5_WS_B3_006_04',
    'VAR2_EXT_G5_WS_B6_004_04',
    'VAR2_EXT_G5_WS_B2_026_02',
    'VAR2_EXT_G5_WS_B6_003_02',
    'VAR2_EXT_G5_WS_B6_006_04_p2b',
    'VAR2_EXT_G5_WS_B6_009_02',
    'VAR2_EXT_G5_WS_B6_005_02',
    'G5A_MEASUREMENT_005',
    'G5A_MEASUREMENT_011',
  ],
};
