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
 *   - no row is left cut at the top edge: of the places that cut no row and keep what is
 *     kept in view, the nearest is taken (when there is none, the place as it was).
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
  /**
   * The same rows with what is written over and under them (a chip, a note), when that
   * reaches further: kept whole too where some place allows it, else only `rows` are.
   */
  whole?: Band[];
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
  // A row the top edge would cut: shown whole, or out of sight. Rows may overlap (a line's
  // chips reach into the line above), so the place is chosen among every position that puts
  // some row's top at the edge or moves it just out of sight: the nearest that cuts no row
  // and keeps what is kept in view.
  const lo = m - top;
  const hi = viewH - m - bottom;
  const pick = (bands: Band[]): number | null => {
    const cuts = (c: number) => bands.some((r) => r.top + c < m - 0.5 && r.bottom + c > 0.5);
    if (!cuts(t)) return t;
    let best: number | null = null;
    for (const r of bands) {
      for (const c of [m - r.top, -r.bottom]) {
        if (c > 0 || c < lo - 0.5 || c > hi + 0.5 || cuts(c)) continue;
        if (best === null || Math.abs(c - t) < Math.abs(best - t) || (Math.abs(c - t) === Math.abs(best - t) && c > best)) best = c;
      }
    }
    return best;
  };
  const at = (opts.whole ? pick([...rows, ...opts.whole]) : null) ?? pick(rows) ?? t;
  return Math.min(0, at);
}
