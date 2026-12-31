/**
 * The camera of a board drawn down the page on a phone (the equations and expressions
 * boards): how far the board is moved up so that what the child must read is in view.
 *
 * All numbers are board pixels, top down, before the move. The answer is the board's
 * translateY (0 or less).
 *   - `must` (the line being worked on, with room for its working notes) is always in view;
 *   - each of `wish`, in order, is brought into view too when it fits with what is already
 *     kept (the line before, while nothing is written on the new one yet; the ringed answer
 *     during the check);
 *   - no row is left cut in half at the top edge: a row the edge would cut is either shown
 *     whole (when that keeps everything kept in view) or moved out of sight.
 *
 * Pure: no React, no DOM.
 */

export interface Band {
  top: number;
  bottom: number;
}

export function phoneCamera(opts: {
  /** Where the board would like to be (its own rule for the line being worked on). */
  want: number;
  /** The window's height. */
  viewH: number;
  must: Band;
  wish: Band[];
  /** Every row showing, so none is left cut at the top. */
  rows: Band[];
  /** Room kept at the window's edges. */
  margin?: number;
}): number {
  const { viewH, must, wish, rows } = opts;
  const m = opts.margin ?? 4;
  let top = must.top;
  let bottom = must.bottom;
  const keep = (t: number) => Math.max(Math.min(t, viewH - m - bottom), m - top);
  let t = keep(Math.min(0, opts.want));
  for (const w of wish) {
    const nt = Math.min(top, w.top);
    const nb = Math.max(bottom, w.bottom);
    if (nb - nt > viewH - 2 * m) continue;
    top = nt;
    bottom = nb;
    t = keep(t);
  }
  // A row the top edge would cut: shown whole, or out of sight. Highest first, so moving
  // one row never leaves another cut.
  const sorted = [...rows].sort((a, b) => b.top - a.top);
  for (let pass = 0; pass < sorted.length; pass++) {
    const cut = sorted.find((r) => r.top + t < 0 && r.bottom + t > 0);
    if (!cut) break;
    const show = -cut.top;
    // What must be read is never moved out of sight, even when it cannot all be shown.
    if (cut.bottom > must.top || bottom + show <= viewH - m) t = show;
    else t = -cut.bottom;
  }
  return Math.min(0, t);
}
