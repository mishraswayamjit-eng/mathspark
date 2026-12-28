/**
 * The bar-model board ('bar'), option A "one tape with living parts"
 * (design/living-maths/boards/bar-model.md).
 *
 * Every bar the scene will need is placed at its final size from the start, on one
 * shared scale, left-aligned, invisible until shown. Moves happen on the bars: a bar
 * appears, its cuts are drawn, parts are shaded, values are written into parts and
 * braces. A unit card in the top corner holds the one fact of the unitary method
 * ("1 part = 13"). A working note ("104 ÷ 8") is built, held, then drops into what it
 * makes; a ledger under the bars keeps each finished sum ("104 ÷ 8 = 13").
 *
 * Every value is exact (src/lib/living/build/rational.ts) and checked by
 * src/lib/living/bar/checks.ts. Client-safe: no server imports.
 */

import type { Q } from '../build/rational';
import type { BaseFrame, SceneBase } from '../scene';
import type { StepAsk } from '../types';
import type { TapeTone } from '../tape/layout';

export interface BarPart {
  id: string;
  /** Its size on the scene's scale, exactly. */
  units: Q;
  /**
   * A long run of equal parts is drawn short: three parts, a gap, and the last one. The gap
   * stands for this many hidden parts (its size is that many parts), shows "…", and is never labelled.
   */
  gap?: number;
  /**
   * Drawing only: the part is drawn this long (on the scene's scale) instead of `units`, with a
   * break mark across it. For a part far bigger than the others on a bar drawn alone (the
   * principal next to a few years of interest, a gap of 20 parts), so the small parts stay
   * readable. Never changes a value: every value still comes from `units`. Checked: shorter
   * than `units`, still at least as long as the rest of its bar together.
   */
  drawn?: Q;
}

export interface BarDef {
  id: string;
  /** Written to the left of the bar: "Cost", "Amount". Short. */
  name: string;
  parts: BarPart[];
}

/** Where a brace sits: over the bar, just under it, or one level further down. */
export type BracePlace = 'above' | 'below' | 'below2';

export interface BraceDef {
  id: string;
  bar: string;
  /** Neighbouring part ids of that bar, in order. */
  parts: string[];
  place: BracePlace;
}

/** How a value is written: "₹15", "10750 g", "13". */
export interface BarUnit {
  prefix: string;
  suffix: string;
}

/**
 * A value written onto the board. `at` is 'part:<id>' or 'brace:<id>'.
 * A part shows only the number; a brace shows it with the unit. A brace may show "?"
 * (no value) until it is worked out. `from`: what flies in to write it ('card',
 * 'brace:<id>', 'part:<id>'); a frame with a note writes everything from the note.
 */
export interface BarWrite {
  at: string;
  value?: Q;
  text: string;
  from?: string[];
}

/** The unit card: "1 part = 13", "10% = ₹15", "1 year = ₹60". Its value is `units` × the scale's value per unit. */
export interface BarCard {
  label: string;
  units: Q;
  value: Q;
  text: string;
  from?: string[];
}

/** A working note ("104 ÷ 8"), built from copies of `from`, held, then dropped into the frame's writes and card. */
export interface BarNote {
  text: string;
  from?: string[];
}

export interface BarAsk extends StepAsk {
  /**
   * For a choice that is one-sided: the value one part would have if the child's choice were
   * used. The board writes what that does to a brace ("166.4 ≠ 104"); checked to really disagree.
   */
  lopsided?: Record<number, { brace: string; perUnit: Q }>;
}

export interface BarFrame extends BaseFrame {
  /** Bars whose outline and name appear now. */
  show?: string[];
  /** Bars whose cuts are drawn now, like a pen stroke. */
  cut?: string[];
  shade?: Array<{ parts: string[]; tone: TapeTone }>;
  note?: BarNote;
  card?: BarCard;
  write?: BarWrite[];
  /** The finished sum, written in the ledger: "104 ÷ 8 = 13". */
  ledger?: string;
  /** Ring this brace: what the scene worked out. */
  ring?: string;
  /** Tick the ledger line this frame writes: the check came out. */
  tick?: boolean;
  ask?: BarAsk;
}

export interface BarStage {
  kind?: 'solve' | 'check';
  frames: BarFrame[];
}

export interface BarScene extends SceneBase {
  board: 'bar';
  unit: BarUnit;
  /** The value of one unit of size, exactly: every part and brace value is its size times this. */
  perUnit: Q;
  bars: BarDef[];
  braces: BraceDef[];
  /** Numbers the lesson told the child before the scene: the only values a scene may write without working. */
  givens: number[];
  /** The ringed brace and its value. */
  answer: { brace: string; value: Q };
  lines: BarStage[];
}
