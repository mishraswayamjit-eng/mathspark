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

/** A speed's unit: "km/hr" is { dist: 'km', time: 'h' }. */
export interface SpeedUnit {
  dist: DistUnit;
  time: TimeUnit;
}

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
  /**
   * A stop the question leaves out of the time ("excluding the break", "not counted"). It
   * is drawn grey, takes no room on the clock strip and is not part of the total time.
   * Only a stop, and only in an average-speed scene.
   */
  excluded?: boolean;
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
  /** Two movers: the phases that run now, in order (both tokens move and the shared clock runs). */
  run?: string[];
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

// ── Two movers on one road (second round, Dec 2026) ─────────────────────────

export type MoverId = 'A' | 'B';

export interface PairMover {
  id: MoverId;
  /** As the story writes it ("Neha", "Grandfather"). */
  name: string;
  /** Lane colour: A indigo, B teal. */
  tone: 'a' | 'b';
}

/**
 * A stretch of time in which each mover runs at one steady speed, or stands. Positions
 * are measured along the road from its left end, in the scene's distance unit.
 */
export interface PairPhase {
  id: string;
  time: Q;
  /** +1 runs right, −1 runs left, 0 stands (or has finished its part). */
  dir: Record<MoverId, 1 | 0 | -1>;
  /** The speed in this phase (0 when standing). */
  speed: Record<MoverId, Q>;
}

/**
 * Two movers on one road, sharing one clock. 'towards': they start at the two ends and run at
 * each other (the gap closes by the sum of the speeds). 'chase': both start at the left end,
 * one first; the gap closes by the difference. They meet at the end of phase `meet`.
 *
 * Slots: speed:A, speed:B (the legend), speed:A:P2 (a new speed in a later phase), dist:A:P1
 * (how far A runs in P1), time:P1, total:time, total:dist (the road, a brace), close (how much
 * the gap closes in one time unit).
 */
export interface JourneyPair {
  kind: 'towards' | 'chase';
  movers: [PairMover, PairMover];
  /** The road's length; both movers stay on it. */
  road: Q;
  /** Where each mover starts. */
  start: Record<MoverId, Q>;
  phases: PairPhase[];
  meet: string;
}

export interface JourneyScene extends SceneBase {
  board: 'journey';
  units: JourneyUnits;
  /** The trip's legs (empty for two movers: see `pair`). */
  legs: JourneyLeg[];
  /** Two movers on one road, instead of one trip. */
  pair?: JourneyPair;
  /**
   * The one leg's speed as the story gives it, in another unit; the scene changes it into its
   * own units first (slots conv:from, conv:mid "36000 m in 1 h", then speed:L1). With `pure`,
   * changing the unit is the whole question: the leg is the speed followed for one hour.
   */
  convert?: { from: Q; unit: SpeedUnit; pure?: boolean };
  /** A train passing a pole or a man: the leg's distance is the train's own length. */
  train?: { length: Q; past: 'pole' | 'man' };
  /**
   * A train crossing a platform, bridge or tunnel: the leg's distance is the train's own length
   * plus the other length (the front goes across, then the back must clear it). Drawn as an
   * ordinary one-leg trip; the sum of the two lengths is worked out on the ladder. With `find`,
   * the other length is what is asked: the scene ends on the whole distance moved, and the
   * lesson's own ending takes the train's length away.
   */
  cross?: { length: Q; other: Q; what: 'platform' | 'bridge' | 'tunnel'; find?: 'other' };
  /**
   * "32 m in 4 minutes; at the same speed, how far in 25 minutes?": the story gives a sample
   * distance and time, and the one leg is the asked time at that same speed. The speed is the
   * sample's distance over its time, worked out on the ladder; the leg's distance follows from it.
   * `hours`: the asked time as the story wrote it, in hours, for a trip measured in minutes
   * ("in 1 hour" is 60 minutes, changed on the ladder first).
   */
  sample?: { dist: Q; time: Q; hours?: Q };
  /**
   * Another mover who covers the trip's whole distance in the same whole time at one steady
   * speed (a bus beside a train, a friend who cycles there and back): its speed is the trip's
   * average speed, which the scene rings.
   */
  twin?: { name: string; dist: Q };
  /** Numbers the lesson told the child before the scene: the only values a scene may write without working. */
  givens: number[];
  /** The ringed slot and its value. */
  answer: { at: Slot; value: Q };
  lines: JourneyStage[];
}
