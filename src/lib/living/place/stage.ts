/**
 * Where things sit on the place-value board's stage after a move: the camera (how far
 * the rows have scrolled), which rows peek in at an edge, and where the counters
 * close-up and the "still 412 ✓" badge go so they never cover a digit, a sign, a mark
 * or an answer line.
 *
 * Pure: no React, no DOM. The view (src/components/living/place/PlaceBoard.tsx) draws
 * what this works out, and the tests check it for every scene.
 */

import type { PlaceLayout } from './layout';
import { worthText } from './num';
import { rowOfKey, type Place, type PlaceBoardState, type PlaceFrame, type PlaceScene, type PlaceZoom } from './types';
import type { Cursor } from '../scene';

export interface Rect { x: number; y: number; w: number; h: number }

function overlaps(a: Rect, b: Rect, gap: number): boolean {
  return a.x < b.x + b.w + gap && b.x < a.x + a.w + gap && a.y < b.y + b.h + gap && b.y < a.y + a.h + gap;
}

// ── The camera ───────────────────────────────────────────────────────────────

/** The top and bottom row positions of every row a line works on, with the operands of what it writes. */
export function lineSpan(scene: PlaceScene, line: number, rowY: Map<string, number>): { top: number; bottom: number } | null {
  const ids = lineRows(scene, line);
  let top = Infinity;
  let bottom = -Infinity;
  Array.from(ids).forEach((id) => {
    const y = rowY.get(id);
    if (y === undefined) return;
    top = Math.min(top, y);
    bottom = Math.max(bottom, y);
  });
  return Number.isFinite(top) ? { top, bottom } : null;
}

/** Every row a line works on, with the rows a sum, difference, product or slide it writes came from. */
export function lineRows(scene: PlaceScene, line: number): Set<string> {
  const ids = new Set<string>();
  const add = (key: string) => { if (!key.startsWith('mark:')) ids.add(rowOfKey(key)); };
  for (const fr of (scene.lines[line]?.frames ?? []) as PlaceFrame[]) {
    (fr.show ?? []).forEach(add);
    Object.values(fr.from ?? {}).forEach((src) => src.forEach(add));
    (fr.marks ?? []).forEach((m) => ids.add(m.row));
    (fr.strike ?? []).forEach(add);
    (fr.light?.cells ?? []).forEach(add);
    if (fr.badge) ids.add(fr.badge.row);
    if (fr.ring) ids.add(fr.ring);
    if (fr.tick) ids.add(fr.tick);
    if (fr.tally) ids.add(fr.tally.row);
    (fr.out ?? []).forEach((id) => ids.add(id));
  }
  for (const f of scene.facts) {
    const tied = f.kind === 'sum' ? [...f.rows, f.result]
      : f.kind === 'difference' || f.kind === 'product' ? [f.a, f.b, f.result]
      : f.kind === 'slide' ? [f.from, f.to]
      : [];
    if (tied.length && ids.has(tied[tied.length - 1])) tied.forEach((r) => ids.add(r));
  }
  return ids;
}

export interface PlaceCamera {
  /** How far the rows have moved up (0 or less). */
  cam: number;
  /** The height of the rows' window. */
  viewH: number;
  /** The expanded form's height under the grid (0 when it is not showing). */
  expandH: number;
  contentH: number;
}

/** The camera: keep the row being worked on in view (the expanded form when it shows). */
export function placeCamera(scene: PlaceScene, state: PlaceBoardState, cursor: Cursor, L: PlaceLayout, stageH: number): PlaceCamera {
  const expandH = state.expand ? Math.round(L.cw * 1.9) : 0;
  const viewH = stageH - L.headerH;
  const contentH = L.rowsH + expandH;
  if (contentH <= viewH) return { cam: 0, viewH, expandH, contentH };
  const frame = scene.lines[cursor.line]?.frames[cursor.frame];
  const onExpand = !!state.expand && (!!frame?.expand || state.ticks.size > 0);
  const focusY = onExpand
    ? L.rowsH + expandH / 2
    : (state.focusRow ? L.rowY.get(state.focusRow) ?? 0 : 0) + L.ch / 2;
  let cam = viewH * 0.55 - focusY;
  // Keep every row this line works on in view, with the marks above them (the top number of
  // a sum stays visible while its columns are worked), when they fit.
  const span = lineSpan(scene, cursor.line, L.rowY);
  let top = span ? span.top - L.lane : Infinity;
  let bottom = span ? span.bottom + L.ch : -Infinity;
  if (onExpand) {
    top = Math.min(top, L.rowsH);
    bottom = L.rowsH + expandH;
  }
  if (Number.isFinite(top)) {
    const lo = -top + 2;
    const hi = viewH - bottom - 2;
    // Scroll no further than needed, so the rows above stay in sight too.
    if (lo <= hi) cam = Math.max(lo, Math.min(0, hi));
  }
  return { cam: Math.max(viewH - contentH, Math.min(0, cam)), viewH, expandH, contentH };
}

/**
 * Rows cut by the top or bottom edge of the rows' window that would only peek in (a
 * sliver of digits, or the edge of a ring): the view hides them. A row the eye is on
 * is never hidden, and nor is one that is mostly in view.
 */
export function peekingRows(scene: PlaceScene, state: PlaceBoardState, L: PlaceLayout, camera: PlaceCamera): Set<string> {
  const out = new Set<string>();
  if (camera.contentH <= camera.viewH) return out;
  const top = -camera.cam;
  const bottom = top + camera.viewH;
  for (const r of scene.rows) {
    if (r.id === state.focusRow) continue;
    const y = L.rowY.get(r.id);
    if (y === undefined) continue;
    // The row with its ring (2 px out each side).
    const y1 = y - 2;
    const y2 = y + L.ch + 2;
    const seen = Math.min(y2, bottom) - Math.max(y1, top);
    if (seen <= 0 || (y1 >= top && y2 <= bottom)) continue;
    if (seen < (y2 - y1) * 0.6) out.add(r.id);
  }
  return out;
}

// ── What must not be covered ─────────────────────────────────────────────────

export interface StageGeometry {
  /** The left edge of the board inside the stage. */
  left: number;
  stageW: number;
  stageH: number;
}

/**
 * The boxes on the stage that a close-up or badge must not cover: `hard` is everything
 * showing (digits, signs, answer lines, marks, rings, ticks, the point, the expanded
 * form); `soft` is the empty cells of the rows this line works on, which fill in soon.
 */
export function placeObstacles(
  scene: PlaceScene, state: PlaceBoardState, cursor: Cursor, L: PlaceLayout, camera: PlaceCamera, geo: StageGeometry,
): { hard: Rect[]; soft: Rect[] } {
  const hard: Rect[] = [];
  const soft: Rect[] = [];
  const peek = peekingRows(scene, state, L, camera);
  const dy = L.headerH + camera.cam;
  const dx = geo.left;
  const box = (x: number, y: number, w: number, h: number): Rect => ({ x: x + dx, y: y + dy, w, h });
  const { cw, ch, lane } = L;
  const gridLeft = L.x(scene.columns.high);
  const gridRight = L.x(scene.columns.low) + cw;
  const working = lineRows(scene, cursor.line);
  for (const r of scene.rows) {
    const y = L.rowY.get(r.id);
    if (y === undefined || peek.has(r.id)) continue;
    const shown = r.cells.filter((c) => state.visible.has(c.id));
    for (const c of r.cells) {
      if (state.visible.has(c.id)) hard.push(box(L.x(c.place), y, cw, ch));
      else if (working.has(r.id)) soft.push(box(L.x(c.place), y, cw, ch));
    }
    if (r.op) {
      if (state.visible.has('op:' + r.id)) hard.push(box(0, y, L.gutter, ch));
      else if (working.has(r.id)) soft.push(box(0, y, L.gutter, ch));
    }
    if (r.rule) {
      const rule = box(gridLeft - 2, y - Math.round(lane * 0.25) - 1, gridRight - gridLeft + 4, 5);
      if (state.visible.has('rule:' + r.id)) hard.push(rule);
      else if (working.has(r.id)) soft.push(rule);
    }
    if (shown.length > 0 && L.pointX !== null && r.cells.some((c) => c.place < 0)) hard.push(box(L.pointX - 3, y + ch * 0.72 - 1, 7, 7));
    if (state.rings.has(r.id)) {
      const ps = r.cells.map((c) => c.place);
      const x1 = L.x(Math.max(...ps)) - 3;
      const x2 = L.x(Math.min(...ps)) + cw + 3;
      hard.push(box(x1, y - 2, x2 - x1, ch + 4));
    }
    if (state.tallies.has(r.id)) hard.push(box(L.x(scene.columns.low) + cw, y, L.sumW, ch));
    if (state.ticks.has(r.id)) {
      const tx = L.x(Math.min(...r.cells.map((c) => c.place))) + cw + L.sumW + 4;
      hard.push(box(tx, y, Math.round(cw * 0.8), ch));
    }
  }
  for (const mk of Array.from(state.marks.values())) {
    const y = L.rowY.get(mk.row);
    if (y === undefined || peek.has(mk.row)) continue;
    hard.push(box(L.x(mk.place), y - lane, cw, lane));
  }
  if (state.expand) hard.push(box(0, L.rowsH + 4, L.width, camera.expandH));
  if (L.trayH) hard.push(box(0, L.trayY, L.width, L.trayH));
  return { hard, soft };
}

// ── The counters close-up and the badge ──────────────────────────────────────

export interface ZoomBox {
  form: 'wide' | 'tall' | 'strip';
  /** Size of the counters, 1 at full size. */
  s: number;
  x: number;
  y: number;
  w: number;
  h: number;
  /** The words over the counters, one or two lines ("1 of 10 = 10 of 1"). */
  lines: string[];
  /** Pixel sizes the view draws with. */
  big: number;
  small: number;
  gap: number;
  font: number;
  lineH: number;
}

/** The words over the close-up. */
export function zoomWords(zoom: PlaceZoom): [string, string] {
  const high = worthText(zoom.high);
  const low = worthText(zoom.high - 1);
  return zoom.kind === 'borrow' ? [`1 of ${high}`, `= 10 of ${low}`] : [`10 of ${low}`, `= 1 of ${high}`];
}

/** A generous width for words at this size (extra bold sans). */
function wordsW(text: string, font: number): number {
  return Math.ceil(text.length * font * 0.6);
}

/** Border (2 each side) and padding (4 each side). */
const ZOOM_EDGE = 12;
type ZoomForm = ZoomBox['form'];
const ZOOM_SIZES: Array<{ form: ZoomForm; s: number; oneLine?: boolean }> = [
  { form: 'wide', s: 1 },
  { form: 'wide', s: 0.85 },
  { form: 'tall', s: 0.85 },
  { form: 'wide', s: 0.72 },
  { form: 'tall', s: 0.72 },
  { form: 'strip', s: 0.72 },
  { form: 'wide', s: 0.6 },
  { form: 'tall', s: 0.6 },
  { form: 'strip', s: 0.72, oneLine: true },
  { form: 'strip', s: 0.6, oneLine: true },
];

/**
 * The close-up's size: wide (the big counter beside a 5 × 2 grid, the words above),
 * tall (the big counter above a 2 × 5 grid) or strip (the words beside the counters,
 * for a low band of room).
 */
export function zoomSize(zoom: PlaceZoom, form: ZoomForm, s: number, oneLine = false): Omit<ZoomBox, 'x' | 'y'> {
  const big = Math.round(32 * s);
  const small = Math.round(17 * s);
  const gap = 2;
  const font = Math.max(10, Math.round(11 * s));
  const lineH = font + 3;
  const [a, b] = zoomWords(zoom);
  const one = `${a} ${b}`;
  const grid5 = { w: 5 * small + 4 * gap, h: 2 * small + gap };
  if (form === 'wide') {
    const inner = big + 2 + 6 + grid5.w;
    const lines = wordsW(one, font) <= inner ? [one] : [a, b];
    const w = ZOOM_EDGE + Math.max(inner, ...lines.map((l) => wordsW(l, font)));
    const h = ZOOM_EDGE + lines.length * lineH + 4 + Math.max(big, grid5.h);
    return { form, s, w, h, lines, big, small, gap, font, lineH };
  }
  if (form === 'strip') {
    const lines = oneLine ? [one] : [a, b];
    const words = Math.max(...lines.map((l) => wordsW(l, font)));
    const w = ZOOM_EDGE + words + 6 + big + 2 + 6 + grid5.w;
    const h = ZOOM_EDGE + Math.max(lines.length * lineH, big, grid5.h);
    return { form, s, w, h, lines, big, small, gap, font, lineH };
  }
  const lines = [a, b];
  const inner = Math.max(big, 2 * small + gap, ...lines.map((l) => wordsW(l, font)));
  const h = ZOOM_EDGE + 2 * lineH + 4 + big + 4 + 5 * small + 4 * gap;
  return { form, s, w: ZOOM_EDGE + inner, h, lines, big, small, gap, font, lineH };
}

/**
 * A free spot for a box of w × h on the stage, below the header, as near as can be to
 * the preferred corner (bottom, on `right` or left). Null when there is none.
 */
export function freeSpot(
  w: number, h: number, avoid: Rect[], geo: StageGeometry, top: number, right: boolean, gap = 2,
): { x: number; y: number } | null {
  const xMax = geo.stageW - w - 3;
  const yMax = geo.stageH - h - 2;
  if (xMax < 4 || yMax < top) return null;
  const ax = right ? xMax : 4;
  const spots: Array<{ x: number; y: number; d: number }> = [];
  const xs: number[] = [];
  for (let x = 4; x < xMax; x += 4) xs.push(x);
  xs.push(xMax);
  const ys: number[] = [];
  for (let y = yMax; y > top; y -= 4) ys.push(y);
  ys.push(top);
  for (const y of ys) for (const x of xs) spots.push({ x, y, d: Math.abs(x - ax) + Math.abs(y - yMax) * 1.2 });
  spots.sort((a, b) => a.d - b.d);
  // Only what reaches the stage matters.
  const near = avoid.filter((o) => o.y + o.h > top - gap && o.y < geo.stageH + gap);
  for (const sp of spots) {
    const r = { x: sp.x, y: sp.y, w, h };
    if (!near.some((o) => overlaps(r, o, gap))) return { x: sp.x, y: sp.y };
  }
  return null;
}

export interface PlaceExtras {
  /** The camera for this move: the usual one, or moved a little to make room for the close-up. */
  camera: PlaceCamera;
  zoom: ZoomBox | null;
  /** Where the badge sits, and its size. */
  badge: Rect | null;
  /** The badge sits inside the close-up (there was no room for it on its own). */
  merged: boolean;
  /** False when nothing fitted without covering something (the boxes then sit in a corner). */
  clear: boolean;
}

/** The badge's size: "still 412 ✓" at 12 px extra bold, with its padding and border. */
export function badgeSize(text: string): { w: number; h: number } {
  return { w: Math.ceil((text.length + 2) * 12 * 0.6) + 18, h: 22 };
}

/**
 * Cameras that still keep every row the line works on in view, nearest the usual one
 * first (the usual one first of all).
 */
function cameras(scene: PlaceScene, cursor: Cursor, L: PlaceLayout, camera: PlaceCamera): PlaceCamera[] {
  const out = [camera];
  if (camera.contentH <= camera.viewH) return out;
  const span = lineSpan(scene, cursor.line, L.rowY);
  if (!span) return out;
  const lo = Math.max(camera.viewH - camera.contentH, -(span.top - L.lane) + 2);
  const hi = Math.min(0, camera.viewH - (span.bottom + L.ch) - 2);
  const cams: number[] = [];
  for (let c = lo; c <= hi; c += 6) if (Math.abs(c - camera.cam) >= 3) cams.push(c);
  if (hi > lo && Math.abs(hi - camera.cam) >= 3) cams.push(hi);
  cams.sort((a, b) => Math.abs(a - camera.cam) - Math.abs(b - camera.cam));
  return out.concat(cams.map((cam) => ({ ...camera, cam })));
}

/**
 * Where the counters close-up and the badge go: the first size, from full size down,
 * that has a free spot clear of everything showing and of the empty cells the line
 * fills next; then the same with the rows scrolled a little (keeping the line's rows in
 * view); failing that, clear of everything showing.
 */
export function placeExtras(
  scene: PlaceScene, state: PlaceBoardState, cursor: Cursor, L: PlaceLayout, base: PlaceCamera, geo: StageGeometry, zoomRight: boolean,
): PlaceExtras {
  if (!state.zoom && !state.badge) return { camera: base, zoom: null, badge: null, merged: false, clear: true };
  const top = L.headerH + 2;
  const badgeBox = state.badge ? badgeSize(state.badge.text) : null;
  const tryAt = (camera: PlaceCamera, withSoft: boolean): PlaceExtras | null => {
    const { hard, soft } = placeObstacles(scene, state, cursor, L, camera, geo);
    const avoid = withSoft ? [...hard, ...soft] : hard;
    const badgeAt = (zoom: ZoomBox | null): Rect | null => {
      if (!badgeBox) return null;
      const taken = zoom ? [{ x: zoom.x, y: zoom.y, w: zoom.w, h: zoom.h }] : [];
      const right = !zoom || zoom.x + zoom.w / 2 < geo.stageW / 2;
      const at = freeSpot(badgeBox.w, badgeBox.h, [...avoid, ...taken], geo, top, right);
      return at ? { ...at, ...badgeBox } : null;
    };
    if (!state.zoom) {
      const badge = badgeAt(null);
      return badge ? { camera, zoom: null, badge, merged: false, clear: true } : null;
    }
    for (const size of ZOOM_SIZES) {
      const box = zoomSize(state.zoom, size.form, size.s, size.oneLine);
      const at = freeSpot(box.w, box.h, avoid, geo, top, zoomRight);
      if (at) {
        const zoom = { ...box, ...at };
        if (!badgeBox) return { camera, zoom, badge: null, merged: false, clear: true };
        const badge = badgeAt(zoom);
        if (badge) return { camera, zoom, badge, merged: false, clear: true };
      }
      // No room for the badge on its own: it sits inside the close-up, under the counters.
      if (badgeBox) {
        const w = Math.max(box.w, badgeBox.w + ZOOM_EDGE);
        const h = box.h + badgeBox.h + 4;
        const spot = freeSpot(w, h, avoid, geo, top, zoomRight);
        if (spot) {
          const zoom = { ...box, ...spot, w, h };
          const badge = { x: spot.x + Math.round((w - badgeBox.w) / 2), y: spot.y + h - badgeBox.h - ZOOM_EDGE / 2, ...badgeBox };
          return { camera, zoom, badge, merged: true, clear: true };
        }
      }
    }
    return null;
  };
  const cams = cameras(scene, cursor, L, base);
  for (const withSoft of [true, false]) {
    for (const camera of cams) {
      const got = tryAt(camera, withSoft);
      if (got) return got;
    }
  }
  // Nothing fits clear of everything: the spot that covers least of what is showing.
  let best: PlaceExtras | null = null;
  let bestCover = Infinity;
  for (const camera of cams) {
    const { hard } = placeObstacles(scene, state, cursor, L, camera, geo);
    let cover = 0;
    let zoom: ZoomBox | null = null;
    if (state.zoom) {
      let zBest: { box: ZoomBox; cover: number } | null = null;
      for (const size of ZOOM_SIZES.slice(-3)) {
        const box = zoomSize(state.zoom, size.form, size.s, size.oneLine);
        const at = leastCover(box.w, box.h, hard, geo, top, zoomRight);
        if (at && (!zBest || at.cover < zBest.cover)) zBest = { box: { ...box, x: at.x, y: at.y }, cover: at.cover };
      }
      if (!zBest) continue;
      zoom = zBest.box;
      cover += zBest.cover;
    }
    let badge: Rect | null = null;
    if (badgeBox) {
      const taken = zoom ? [{ x: zoom.x - 2, y: zoom.y - 2, w: zoom.w + 4, h: zoom.h + 4 }] : [];
      const right = !zoom || zoom.x + zoom.w / 2 < geo.stageW / 2;
      // Never over the close-up.
      const at = leastCover(badgeBox.w, badgeBox.h, [...hard, ...taken, ...taken, ...taken, ...taken], geo, top, right);
      if (!at) continue;
      badge = { x: at.x, y: at.y, ...badgeBox };
      cover += at.cover;
    }
    if (cover < bestCover) {
      bestCover = cover;
      best = { camera, zoom, badge, merged: false, clear: false };
    }
  }
  if (best) return best;
  const zoom = state.zoom ? zoomSize(state.zoom, 'wide', 0.72) : null;
  return {
    camera: base,
    zoom: zoom ? { ...zoom, x: zoomRight ? geo.stageW - zoom.w - 8 : 8, y: geo.stageH - zoom.h - 8 } : null,
    badge: badgeBox ? { x: zoomRight ? 8 : geo.stageW - badgeBox.w - 8, y: geo.stageH - badgeBox.h - 8, ...badgeBox } : null,
    merged: false,
    clear: false,
  };
}

/** The spot for a box of w × h that covers the least area of `avoid` (nearest the corner on a tie). */
function leastCover(w: number, h: number, avoid: Rect[], geo: StageGeometry, top: number, right: boolean): { x: number; y: number; cover: number } | null {
  const xMax = geo.stageW - w - 3;
  const yMax = geo.stageH - h - 2;
  if (xMax < 4 || yMax < top) return null;
  const ax = right ? xMax : 4;
  let best: { x: number; y: number; cover: number; d: number } | null = null;
  for (let y = yMax; y >= top; y -= 4) {
    for (let x = 4; x <= xMax; x += 4) {
      let cover = 0;
      for (const o of avoid) {
        const ox = Math.min(x + w, o.x + o.w) - Math.max(x, o.x);
        const oy = Math.min(y + h, o.y + o.h) - Math.max(y, o.y);
        if (ox > 0 && oy > 0) cover += ox * oy;
      }
      const d = Math.abs(x - ax) + Math.abs(y - yMax) * 1.2;
      if (!best || cover < best.cover || (cover === best.cover && d < best.d)) best = { x, y, cover, d };
    }
  }
  return best ? { x: best.x, y: best.y, cover: best.cover } : null;
}

/** The close-up sits on the side with more room beside the two columns being regrouped. */
export function zoomOnRight(L: PlaceLayout, high: Place, avail: number): boolean {
  const shift = Math.max(0, (avail - L.width) / 2);
  return avail - (shift + 4 + L.x(high - 1) + L.cw) > shift + 4 + L.x(high);
}
