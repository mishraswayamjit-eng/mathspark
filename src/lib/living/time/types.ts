/**
 * Scene data for the time board (`board: 'time'`; design/living-maths/boards/time.md).
 *
 * Two scenes share the board:
 *   - clock: one analogue clock (or two, the real time and a clock that gains or loses) with a
 *     digital read-out, and a time line under it whose hops are drawn the same width each
 *     ("from 10:45, + 15 min to 11:00, + 2 h to 1:00"); or, for changing units, a hand that goes
 *     round once for every hour (or minute, or day) with a turn counter;
 *   - calendar: a month page whose dates fill in and light up, a strip of whole weeks and the
 *     days left over, a row of the seven weekdays with a marker that steps along, or a row of
 *     years for the same date in later years.
 *
 * A frame changes the board (cumulatively); ./board.ts folds the frames into what is drawn.
 * The problem itself is kept in `spec`, so the truth rules (./checks.ts) can work the answer out
 * again on their own and compare.
 *
 * Client-safe: types only.
 */

import type { BaseFrame, SceneBase } from '../scene';
import type { StepAsk } from '../types';
import type { CalDate } from './calendar';
import type { ClockFormat, TimeUnit } from './clock';

export type DialId = 'main' | 'real' | 'odd';

/** What the scene ends on, in the key's own terms. */
export type TimeAnswer =
  | { kind: 'clock'; minutes: number; format: ClockFormat }
  | { kind: 'duration'; minutes: number }
  | { kind: 'number'; value: number }
  | { kind: 'weekday'; day: number }
  | { kind: 'weekdays'; days: number[] }
  | { kind: 'date'; month: number; day: number }
  | { kind: 'year'; year: number }
  | { kind: 'hms'; hours: number; minutes: number };

/** The problem as read from the lesson: the truth rules solve it again from this. */
export type TimeSpec =
  | { shape: 'arrival'; start: number; startFormat: ClockFormat; add: number; keyFormat: ClockFormat }
  | { shape: 'duration'; start: number; end: number; format: ClockFormat }
  | { shape: 'twentyFour'; time: number; from: ClockFormat }
  | { shape: 'fastSlow'; set: number; at: number; perHour: number; unit: 'minute' | 'second'; gains: boolean }
  | { shape: 'together'; start: number; every: number[] }
  | { shape: 'convert'; big: TimeUnit; bigCount: number; small: TimeUnit; smallCount: number; toSmall: boolean; answerHms: boolean }
  | { shape: 'weekdayAfter'; anchor: CalDate; anchorWeekday: number; target: CalDate }
  | { shape: 'daysFromToday'; weekday: number; days: number }
  | { shape: 'sameDateLater'; anchor: CalDate; anchorWeekday: number; year: number }
  | { shape: 'yearOnWeekday'; anchor: CalDate; anchorWeekday: number; want: number }
  | { shape: 'dateAfter'; start: CalDate; days: number }
  | { shape: 'daysBetween'; from: CalDate; to: CalDate; countFirst: boolean }
  | { shape: 'weekdayCount'; length: number; first: number; want: number }
  | { shape: 'fiveTimes'; anchor: CalDate; anchorWeekday: number };

export type TimeRef = 'card' | 'dial' | 'wheel' | 'weeks' | 'years' | `date:${number}`;

export interface Hop {
  /** Running minutes (or days, on a calendar hop) at each end. */
  from: number;
  to: number;
  /** "+ 3 h", "+ 15 min" (clock); "+ 7" (calendar days). */
  label: string;
  /** The tick under the far end: "12:30 am". */
  tick: string;
}

export interface TimeFrame extends BaseFrame {
  /** Clock: set a dial to running minutes `at` (it appears, or its hands sweep on to it). */
  dial?: { id: DialId; at: number; format: ClockFormat; label?: string };
  /** Clock: the read-out of a dial switches to the other clock. */
  readout?: { id: DialId; format: ClockFormat };
  /** Clock: the first tick of the time line. */
  start?: { at: number; tick: string };
  /** Clock or calendar: one hop along the time line. */
  hop?: Hop;
  /** Changing units: the hand goes round, `turns` full turns so far and `part` of the next. */
  turns?: { unit: TimeUnit; turns: number; part: number; per: number; small: TimeUnit };
  /** Calendar: turn to a month page (dates marked on the old page are cleared). */
  page?: { year: number | null; month: number; first: number; length: number };
  /** Calendar: light dates on the page. */
  dates?: Array<{ day: number; tone: 'given' | 'hop' | 'answer' | 'count' | 'extra' }>;
  /** Calendar: the strip of whole weeks and the days left over. */
  weeks?: { total: number; weeks: number; left: number };
  /** Calendar: the weekday row; the marker stands on `at` (and lit `from` before it moved). */
  wheel?: { from: number; at: number; steps: number; back?: boolean };
  /** Calendar: one more year on the row of years. */
  year?: { year: number; weekday: number; step: number; leap: boolean };
  /** A working note: "55 + 40". */
  note?: string;
  /** A finished sum for the ledger: "55 + 40 = 95". */
  ledger?: string;
  /** The answer card: "4:15 am". */
  card?: string;
  ring?: TimeRef[];
  tick?: boolean;
  ask?: StepAsk;
}

export interface TimeStage {
  kind: 'solve' | 'check';
  frames: TimeFrame[];
}

export interface TimeScene extends SceneBase {
  board: 'time';
  /** Which picture: the clock (with its time line or turns) or the calendar. */
  kind: 'clock' | 'calendar';
  spec: TimeSpec;
  answer: TimeAnswer;
  /** The answer as the card writes it (the key's own words, tidied). */
  answerText: string;
  lines: TimeStage[];
}
