/**
 * The place-value board, as the registry holds it (src/lib/living/registry.ts).
 * Design: design/living-maths/boards/place-value.md, option A (sliding digits, with
 * one counters close-up at the first regroup).
 */

import type { BoardLogic } from '../registry';
import { PLACE_NODES, placeFromLesson } from './fromLesson';
import { placeProblems } from './checks';
import type { PlaceScene } from './types';

export const placeLogic: BoardLogic<PlaceScene> = {
  board: 'place',
  nodes: PLACE_NODES,
  fromLesson: placeFromLesson,
  problems: placeProblems,
  samples: ['EXT_G5_FP_2016_019', 'EXT_G5_FP_2018_022', 'EXT_G5_FP_2023_020', 'G5A_DECIMALS_014'],
};
