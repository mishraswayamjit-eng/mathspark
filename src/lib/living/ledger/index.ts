/**
 * The money ledger board ('ledger'): profit and loss as two money bars on one scale, the
 * gap between them, and an account book (design/living-maths/boards/money.md, Part A).
 * Registered before the bar board, so a profit-and-loss lesson the ledger can read is drawn
 * here and anything it refuses still goes to the bar board.
 */

import type { BoardLogic } from '../registry';
import { ledgerProblems } from './checks';
import { LEDGER_NODES, ledgerFromLesson } from './fromLesson';
import type { LedgerScene } from './types';

export { ledgerProblems } from './checks';
export { LEDGER_NODES, ledgerFromLesson, whyNotLedger } from './fromLesson';
export type { LedgerScene } from './types';

/** The developer gallery's questions (money.md A10). */
export const LEDGER_SAMPLES = [
  'G5A_PROFITLOSS_001',
  'G5A_PROFITLOSS_004',
  'G5A_PROFITLOSS_006',
  'AIGEN_grade5_2d5f2d51-7ff9-4342-874b-8b380c7e73c1',
  'AIGEN_grade5_5887181f-13ce-4930-b289-b05daac11269',
  // The diyas: one item at two prices, each part with its own value and its count over it.
  'AIGEN_grade5_476ac6ba-4ad0-44ee-8aef-8f33382e2ac3',
  'AIGEN_grade5_a7e98512-d056-4594-b61d-175eac6373cd',
  'EXT_G5_FP_2021_002',
  'EXT_G5_FP_2022_011',
  'AIGEN_grade5_0b7c7609-4d5f-4e77-8737-0ce08ee5129f',
];

export const ledgerLogic: BoardLogic<LedgerScene> = {
  board: 'ledger',
  nodes: LEDGER_NODES,
  fromLesson: (questionId, beats, correctOptionText, node) => ledgerFromLesson(questionId, beats, correctOptionText, node ?? 'gr5_profitloss'),
  problems: ledgerProblems,
  samples: LEDGER_SAMPLES,
};
