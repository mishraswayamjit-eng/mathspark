/**
 * Where everything sits on the place-value board, in pixels, for a given width.
 * Every row has its place from the start, so nothing shifts as the board fills.
 *
 *   gutter | columns (highest place on the left) | sum column (digit sums only) | tick room
 *
 * A scene that arranges digits keeps them in a tray under the rows (inside the rows area).
 *
 * A small gap sits between periods (where the commas go: Indian lakhs, thousands,
 * ones) and a narrow column for the point before the tenths. Each row has a lane
 * above it for carries and borrow marks.
 *
 * Pure: no React, no DOM.
 */

import type { Place, PlaceScene } from './types';

export interface PlaceLayout {
  /** Column width. */
  cw: number;
  /** Cell height. */
  ch: number;
  /** The marks lane above every row. */
  lane: number;
  gutter: number;
  pointW: number;
  periodGap: number;
  /** Room on the right for a tick. */
  right: number;
  /** The sum column's width, right of the columns (0 when the scene has none). */
  sumW: number;
  /** The tray of digits under the rows: its top, and height (0 when the scene has none). */
  trayY: number;
  trayH: number;
  /** Header height (period names over place names). */
  headerH: number;
  /** Left edge of a column. */
  x(place: Place): number;
  /** Top of each row's cells (below its lane), from the top of the rows area. */
  rowY: Map<string, number>;
  /** Width of the whole board. */
  width: number;
  /** Height of the rows area. */
  rowsH: number;
  /** Where the decimal point sits (its centre), or null with no decimals. */
  pointX: number | null;
}

/** Period boundaries in the Indian system: a small gap to the left of these places' right neighbours. */
const PERIOD_STARTS = [3, 5, 7];

export const MIN_CELL = 28;
export const MAX_CELL = 46;

/** `maxCell` caps the cell size, so the board can size from the stage height too. */
export function placeLayout(scene: PlaceScene, avail: number, maxCell: number = MAX_CELL): PlaceLayout {
  const { high, low } = scene.columns;
  const n = high - low + 1;
  const boundaries = PERIOD_STARTS.filter((b) => b <= high && b - 1 >= low);
  const hasPoint = low < 0 && high >= 0;
  // First guess the cell from the width, then size the gaps from the cell.
  const sumCols = scene.sumColumn ? 1.5 : 0;
  const guess = Math.floor(avail / (n + 1.6 + sumCols + boundaries.length * 0.22 + (hasPoint ? 0.3 : 0)));
  const cw = Math.max(MIN_CELL, Math.min(MAX_CELL, maxCell, guess));
  const gutter = Math.round(cw * 0.8);
  const periodGap = Math.round(cw * 0.22);
  const pointW = hasPoint ? Math.round(cw * 0.3) : 0;
  const right = Math.round(cw * 0.8);
  const sumW = Math.round(cw * sumCols);
  const x = (p: Place): number => {
    let left = gutter + (high - p) * cw;
    for (const b of boundaries) if (p < b) left += periodGap;
    if (hasPoint && p < 0) left += pointW;
    return left;
  };
  const ch = Math.round(cw * 1.05);
  const lane = Math.round(cw * 0.48);
  const blockGap = Math.round(cw * 0.45);
  const rowY = new Map<string, number>();
  let y = 0;
  let block: number | null = null;
  for (const r of scene.rows) {
    if (block !== null && r.block !== block) y += blockGap;
    block = r.block;
    y += lane;
    rowY.set(r.id, y);
    y += ch;
  }
  const trayY = y + Math.round(cw * 0.35);
  const trayH = scene.tray ? Math.round(cw * 1.25) : 0;
  if (trayH) y = trayY + trayH;
  const width = x(low) + cw + sumW + right;
  return {
    cw,
    ch,
    lane,
    gutter,
    pointW,
    periodGap,
    right,
    sumW,
    trayY,
    trayH,
    headerH: Math.round(cw * 1.0),
    x,
    rowY,
    width,
    rowsH: y + Math.round(cw * 0.3),
    pointX: hasPoint ? x(0) + cw + pointW / 2 : null,
  };
}
