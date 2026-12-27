/**
 * The tape shared by the bar-model board and the fractions board: one bar cut into
 * parts, laid out from exact sizes so equal parts are exactly equal and bars on the
 * same scale line up. Pure: no React, client- and server-safe.
 *
 * A part's size is in "units" (an exact fraction, src/lib/living/build/rational.ts).
 * A fraction bar is a whole of 1 cut into pieces of 1/8; a bar-model bar is, say,
 * 3 parts of a ratio. Bars drawn together share one scale (one `pxPerUnit`, from `scaleFor`), so the
 * same size is the same length on every bar.
 */

import * as R from '../build/rational';
import type { Q } from '../build/rational';

/** How a part is coloured. The two boards give them the same meaning (design/living-maths/boards/DECISIONS.md). */
export type TapeTone =
  | 'plain'    // an unshaded part
  | 'a'        // the part we want (action, indigo)
  | 'b'        // the other quantity (strong, teal)
  | 'taken'    // taken or given away (star, yellow)
  | 'unknown'  // what we are finding: dashed outline, "?"
  | 'check';   // shown in the check (success, green)

export interface TapePart {
  /** Stable id, so a board can move, cut and label the same part across moves. */
  id: string;
  /** Its size, exactly. */
  units: Q;
  tone?: TapeTone;
  /** Written inside: "13", "1/8", "?", "₹15". */
  label?: string;
  /** Counters drawn inside (a fraction of a set). Leave out for none. */
  counters?: number;
}

export interface TapeBar {
  id: string;
  parts: TapePart[];
  /** Written to the left of the bar: "Arjun", "3/4". */
  name?: string;
}

/** Where a part sits, in px from the left of the bar. */
export interface PartBox {
  id: string;
  x: number;
  w: number;
}

/** The total size of a bar. */
export function barUnits(bar: TapeBar): Q {
  return bar.parts.reduce((s, p) => R.add(s, p.units), R.ZERO);
}

/**
 * The boxes of a bar's parts at a scale. Edges are worked out from exact running
 * totals, so rounding never makes two equal parts look different by more than a
 * pixel, and the bar ends exactly where its size says.
 */
export function partBoxes(bar: TapeBar, pxPerUnit: number): PartBox[] {
  const out: PartBox[] = [];
  let run: Q = R.ZERO;
  for (const p of bar.parts) {
    const x0 = Math.round(R.toNumber(run) * pxPerUnit);
    run = R.add(run, p.units);
    const x1 = Math.round(R.toNumber(run) * pxPerUnit);
    out.push({ id: p.id, x: x0, w: x1 - x0 });
  }
  return out;
}

/** The scale that fits the longest of these bars into `width` px. */
export function scaleFor(bars: TapeBar[], width: number): number {
  const longest = bars.reduce((m, b) => Math.max(m, R.toNumber(barUnits(b))), 0);
  return longest > 0 ? width / longest : 0;
}

/** The thinnest part a phone can show clearly, in px. Thinner bars are refused by the boards. */
export const MIN_PART_PX = 6;

/**
 * Truth rules every tape obeys, whichever board draws it: sizes are positive, ids
 * are unique, and (when given) the bar is exactly `whole` long. Empty means fine.
 */
export function tapeProblems(bar: TapeBar, whole?: Q): string[] {
  const out: string[] = [];
  const ids = new Set<string>();
  for (const p of bar.parts) {
    if (ids.has(p.id)) out.push(`bar ${bar.id}: part id ${p.id} is used twice`);
    ids.add(p.id);
    if (R.sign(p.units) <= 0) out.push(`bar ${bar.id}: part ${p.id} has no size`);
    if (p.counters !== undefined && (!Number.isInteger(p.counters) || p.counters < 0)) out.push(`bar ${bar.id}: part ${p.id} has a broken counter count`);
  }
  if (whole && !R.eq(barUnits(bar), whole)) out.push(`bar ${bar.id}: the parts do not add up to the whole`);
  return out;
}

/** True when every part of the bar is the same size (a fraction bar, "3 equal parts"). */
export function equalParts(bar: TapeBar): boolean {
  return bar.parts.every((p) => R.eq(p.units, bar.parts[0].units));
}
