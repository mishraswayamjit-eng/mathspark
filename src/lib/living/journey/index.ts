/**
 * The journey board ('journey') as the registry holds it (src/lib/living/registry.ts).
 * Server and client safe: no React, no database, no model calls.
 */

import type { BoardLogic } from '../registry';
import { journeyProblems } from './checks';
import { JOURNEY_NODES, journeyFromLesson } from './fromLesson';
import type { JourneyScene } from './types';

export const journeyLogic: BoardLogic<JourneyScene> = {
  board: 'journey',
  nodes: JOURNEY_NODES,
  fromLesson: journeyFromLesson,
  problems: journeyProblems,
  samples: ['AIGEN_grade5_005fc3f8-e2b5-4c4a-85d9-7ce326980c6f', 'AIGEN_grade5_4c99bde9-c14b-4e70-aa8f-93924d069dfc', 'AIGEN_grade5_1f368230-2fc1-4206-bff3-18234b041e34', 'G5A_SPEED_001',
    // Second round: two movers (catching up; meeting then running back), a stop left out of an average, a train.
    'AIGEN_grade5_f181bd86-5d01-4cda-bc40-12e4894d07ee', 'AIGEN_grade5_9fab80d7-4e4f-464f-bccd-3901d2bbe536',
    'AIGEN_grade5_760c2d33-3b78-477f-901a-99386bad9471', 'EXT_G5_FP_2018_036'],
};
