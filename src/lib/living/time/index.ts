/**
 * The time board (`board: 'time'`; design/living-maths/boards/time.md): clocks and calendars.
 * A clock scene sweeps the hands along a time line of equal hops (arrival, how long, the
 * 24-hour clock, a clock that gains or loses, together again, changing units); a calendar scene
 * lights a month page, steps a weekday marker and counts whole weeks and the days left over
 * (weekday from a date, the same date in later years, days between dates, a date some days on,
 * how many of one weekday in a month).
 *
 * It serves Grade 5 Measurement (time questions) and, in Grade 5 HCF and LCM, only "together
 * again at what time". Grade 4 Time and Grade 4 Factors borrow it (src/lib/living/borrowed.ts).
 * Registered in BOARDS after the bar board, the unit ladder and the counting board, so it only
 * sees questions they leave.
 */

import type { BoardLogic } from '../registry';
import { timeProblems } from './checks';
import { TIME_NODES, timeFromLesson } from './fromLesson';
import type { TimeScene } from './types';

export const timeLogic: BoardLogic<TimeScene> = {
  board: 'time',
  nodes: TIME_NODES,
  fromLesson: timeFromLesson,
  problems: timeProblems,
  samples: [
    'G5A_MEASUREMENT_019',
    'EXT_G5_FP_2020_017',
  ],
};
