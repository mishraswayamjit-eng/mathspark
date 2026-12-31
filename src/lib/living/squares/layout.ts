/**
 * Where things go on the square and root board's pictures, as pure functions of the
 * picture and the room it has, so the view draws from them and the tests (and the
 * truth rules for picture claims) can check them without a browser. Client-safe.
 */

/** The narrowest strip a part may be drawn, in px (design: at least 16 on a phone). */
export const STRIP_MIN = 16;
/** Fence marks are at least this far apart on a phone. */
export const FENCE_GAP_MIN = 64;

/**
 * Widths of a strip square's parts across `width` px: each at least `min`, the rest
 * shared in proportion. A wider part is never drawn narrower than a smaller one, and
 * the widths add up to `width`.
 */
export function stripWidths(parts: number[], width: number, min = STRIP_MIN): number[] {
  const total = parts.reduce((a, b) => a + b, 0);
  const spare = Math.max(0, width - min * parts.length);
  return parts.map((p) => min + (spare * p) / total);
}

/**
 * The x of each value on a fence line `width` px wide, with `pad` px kept free at each
 * end: in order, evenly spread (distances are not to scale, so no move asks a child to
 * read a size off the picture). Equal values share a place.
 */
export function fencePlaces(values: number[], width: number, pad = 34): Map<number, number> {
  const distinct = Array.from(new Set(values)).sort((a, b) => a - b);
  const out = new Map<number, number>();
  const span = Math.max(0, width - 2 * pad);
  distinct.forEach((v, i) => out.set(v, distinct.length === 1 ? width / 2 : pad + (span * i) / (distinct.length - 1)));
  return out;
}

/** The side of one tile when an n × n square fills a box of `room` px. */
export function tileSize(n: number, room: number): number {
  return Math.max(4, Math.floor(room / Math.max(1, n)));
}
