/**
 * The journey board ('journey'): speed, distance and time on a road drawn to scale
 * (design/living-maths/boards/journey.md).
 *
 * Two strips share the board's width. The road (top) is the trip's distance, to
 * scale; the clock strip (under it) is the trip's time, to scale. Each part of the
 * trip ("leg") is one coloured piece of both strips; a stop is a yellow piece of the
 * clock strip and a pin on the road (no distance). A token travels the road while a
 * "now" marker sweeps the clock strip, both linear within a leg, so where the token
 * is always matches the time gone. A ladder under the strips keeps each finished sum.
 *
 * Every value is exact (src/lib/living/build/rational.ts) and checked by
 * src/lib/living/journey/checks.ts. Client-safe: no server imports.
 */

import type { Q } from '../build/rational';
import type { BaseFrame, SceneBase } from '../scene';
import type { StepAsk } from '../types';

/** Base units: every distance, time and speed in the scene is in these. Speed = distance per one time unit. */
export type DistUnit = 'km' | 'm' | 'cm' | 'miles';
export type TimeUnit = 'h' | 'min' | 's';

export interface JourneyUnits {
  dist: DistUnit;
  time: TimeUnit;
  /** How a speed is written: "km/hr", "m/s", "cm/min". */
  speed: string;
}

/** Leg colours: two alternating road colours (indigo, teal) and yellow for a stop. */
export type LegTone = 'a' | 'b' | 'taken';

export interface JourneyLeg {
  id: string;
  kind: 'move' | 'stop';
  /** Distance covered, exactly (0 for a stop). */
  dist: Q;
  /** Time taken, exactly, in the base time unit. */
  time: Q;
  /** Speed (move legs; null for a stop). dist = speed × time, exactly. */
  speed: Q | null;
  tone: LegTone;
  /**
   * A single steady leg drawn as equal pieces, one per time unit ("each hour"). Its time
   * is exactly this many units. Only on a scene's only leg.
   */
  steps?: number;
}

/**
 * Where a value is written:
 *   dist:<leg>   over the leg on the road        time:<leg>   under the leg on the clock strip
 *   speed:<leg>  inside the leg on the road      piece:<leg>  over each equal piece of a stepped leg
 *   total:dist   a brace over the whole road     total:time   a brace under the whole clock strip
 *   avg          the average speed card
 */
export type Slot = string;

export interface JourneyWrite {
  at: Slot;
  /** The value, exactly; null shows "?" (not worked out yet). */
  value: Q | null;
  text: string;
}

export interface JourneyAsk extends StepAsk {}

export interface JourneyFrame extends BaseFrame {
  /** The road and clock strip appear. */
  show?: boolean;
  /** A stepped leg is cut into its equal pieces (road and clock). */
  cut?: string;
  write?: JourneyWrite[];
  /** The finished sum, written in the ladder: "90 ÷ 60 = 1.5". */
  ledger?: string;
  /** Legs the token travels now, in order, from where it stands (the clock runs with it). */
  drive?: string[];
  /** The whole trip runs again from the start (the check). */
  replay?: boolean;
  /** Ring this slot: what the scene worked out. */
  ring?: Slot;
  /** Tick the ladder line this frame writes: the check came out. */
  tick?: boolean;
  ask?: JourneyAsk;
}

export interface JourneyStage {
  kind?: 'solve' | 'check';
  frames: JourneyFrame[];
}

export interface JourneyScene extends SceneBase {
  board: 'journey';
  units: JourneyUnits;
  legs: JourneyLeg[];
  /** Numbers the lesson told the child before the scene: the only values a scene may write without working. */
  givens: number[];
  /** The ringed slot and its value. */
  answer: { at: Slot; value: Q };
  lines: JourneyStage[];
}
