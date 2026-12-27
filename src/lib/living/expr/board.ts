/**
 * The expressions board ('expr') as the registry holds it (src/lib/living/registry.ts):
 * its chapters, its lesson adapter, its truth rules and its gallery samples.
 *
 * It is listed after the place-value board, so on chapters both serve (ops1, ops2,
 * decimals) it is the fallback; it refuses single-operation lines anyway.
 */

import type { BoardLogic } from '../registry';
import type { ExprScene } from './types';
import { EXPR_NODES, exprFromLesson } from './fromLesson';
import { exprProblems } from './checks';

export const exprLogic: BoardLogic<ExprScene> = {
  board: 'expr',
  nodes: EXPR_NODES,
  fromLesson: exprFromLesson,
  problems: exprProblems,
  samples: ['EXT_G5_FP_2016_023', 'G5A_BODMAS_003', 'VAR2_EXT_G5_WS_01_010_04', 'VAR2_EXT_G5_WS_01_003_01'],
};
