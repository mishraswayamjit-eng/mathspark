/**
 * The sequence strip, as the registry (src/lib/living/registry.ts) holds it: its chapter,
 * how it turns a lesson into a Living lesson, its truth rules and the design's gallery
 * questions (design/living-maths/boards/sequence-strip.md, section 9). Pure: no React, no
 * database.
 */

import type { BoardLogic } from '../registry';
import { sequenceProblems } from './checks';
import { MIXED_SEQUENCE_NODES, OFFSET_SEQUENCE_NODES, SEQUENCE_NODES, sequenceFromLesson } from './fromLesson';
import type { SequenceScene } from './types';

export const sequenceLogic: BoardLogic<SequenceScene> = {
  board: 'sequence',
  // The general reader's chapter, gr5_mixed with its narrow readers only (mixed-round3.md), and
  // gr5_placevalue with its steps-from-a-start reader only (number-round3.md).
  nodes: new Set([...Array.from(SEQUENCE_NODES), ...Array.from(MIXED_SEQUENCE_NODES), ...Array.from(OFFSET_SEQUENCE_NODES)]),
  fromLesson: sequenceFromLesson,
  problems: sequenceProblems,
  samples: [
    'IPMTB_grade5_ch03_q028', // a missing term in an add pattern
    'IPMTB_grade5_ch03_q018', // a multiply pattern
    'IPMTB_grade5_ch03_q023', // growing jumps
    'IPMTB_grade5_ch03_q017', // a far term on a squeezed strip
    'IPMTB_grade5_ch03_q025', // a sum by pairing the ends
    'EXT_G5_FP_2021_005', // odd one out
    'EXT_G5_FP_2024_029', // a far term counted from a later box
    'AIGEN_grade5_a58b48cf-6b71-4d3b-904e-a16f27fc528c', // a story with a stated jump
    'PH3_EXT_G5_WS_B3_026_03_b', // consecutive numbers from their average
    'IPMTB_grade5_ch03_q006', // the first n numbers
  ],
};
