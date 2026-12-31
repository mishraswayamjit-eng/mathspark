/**
 * The place-value board at stage size (the board sizing contract: the top of
 * src/components/living/LivingScene.tsx).
 *
 * The board's layout and its stage rules (src/lib/living/place/layout.ts, stage.ts) work
 * in pixels for a phone, with cells from 28 to 46 px. On the wide lesson stage the board
 * is laid out by those same rules in "design" pixels, on a stage `k` times smaller than
 * the real one, and drawn `k` times bigger. Every position is a design position times k,
 * so the camera, the close-up and the badge keep exactly the places the stage rules
 * chose (and that the unit tests check), and a move lands right at every size.
 *
 * Pure: no React, no DOM.
 */

import { MAX_CELL, placeLayout, type PlaceLayout } from '@/lib/living/place/layout';
import { lineSpan, type PlaceCamera, type Rect, type ZoomBox } from '@/lib/living/place/stage';
import type { PlaceScene } from '@/lib/living/place/types';

/** The largest cell on the stage: digits of 60 px (text-board-lg), for short numbers. */
export const STAGE_MAX_CELL = 91;
/** The smallest cell the stage draws to keep a whole sum in view: 26 px digits. */
export const STAGE_MIN_CELL = 40;

export interface StageFit {
  /** Real pixels per design pixel (1 on a phone). */
  k: number;
  /** The design stage the stage rules work on. */
  stageW: number;
  stageH: number;
  /** The width the layout may use, and its cap on the cell, in design pixels. */
  avail: number;
  maxCell: number;
}

/**
 * How the board fits its stage. `onStage` is false for a narrow box (a phone, the
 * practice sheet), where the board is exactly as it always was.
 *
 * On the stage the cell is as big as the width allows, up to 60 px digits, and as big as
 * lets every row of the tallest line (a whole column sum with its carries) show at once;
 * a sum is read down its columns, so it may be drawn a little smaller to stay whole
 * (down to 26 px digits). When even that would not fit, the board is drawn at its phone
 * size (30 px digits) and the camera scrolls, as on a phone.
 */
/** The phone header: the period names over the column names, each line 20 px type. */
export const PHONE_HEAD_H = 50;
/** The smallest phone cell sized from the height: its digits are 20 px (0.66 of the cell). */
export const PHONE_MIN_CELL = 31;

export function stageFit(scene: PlaceScene, stageW: number, stageH: number, onStage: boolean): StageFit {
  const L = placeLayout(scene, 1e6, MAX_CELL);
  // On a phone the cell is as big as lets the tallest piece of working (a whole column sum,
  // the options side by side, or the rows a line works on) show under the header at once,
  // down to 20 px digits; below that the camera scrolls. Never bigger than a sixth of the box.
  const byRoom = Math.floor(((stageH - PHONE_HEAD_H - 4) * MAX_CELL) / Math.max(1, tallestSum(scene, L) + (L.trayH ? Math.round(MAX_CELL * 0.35) + L.trayH : 0) + Math.round(MAX_CELL * 0.3)));
  const phoneCell = Math.max(PHONE_MIN_CELL, Math.min(Math.floor(stageH / 6.6), byRoom));
  const phone: StageFit = { k: 1, stageW, stageH, avail: Math.max(240, stageW - 8), maxCell: phoneCell };
  if (!onStage || stageW <= 0 || stageH <= 0) return phone;
  const byWidth = (MAX_CELL * (stageW - 8)) / L.width;
  const tallest = tallestSum(scene, L);
  // A tray of digits under the rows stays in view with them.
  const byHeight = (MAX_CELL * stageH) / (L.headerH + tallest + (L.trayH ? Math.round(MAX_CELL * 0.35) + L.trayH : 0) + Math.round(MAX_CELL * 0.3));
  const cell = byHeight >= STAGE_MIN_CELL ? Math.min(byWidth, STAGE_MAX_CELL, byHeight) : Math.min(byWidth, MAX_CELL);
  const k = Math.round((cell / MAX_CELL) * 1000) / 1000;
  if (k === 1) return { k: 1, stageW, stageH, avail: Math.max(240, stageW - 8), maxCell: MAX_CELL };
  const w = stageW / k;
  const h = stageH / k;
  return { k, stageW: w, stageH: h, avail: w - 8 / k, maxCell: MAX_CELL };
}

/**
 * The height of the tallest piece of working that must be seen whole: a column sum,
 * difference or product (its rows, with the marks lane over the top one), or, in a scene
 * without one, the rows a line works on.
 */
function tallestSum(scene: PlaceScene, L: PlaceLayout): number {
  const spanOf = (ids: string[]) => {
    const ys = ids.map((id) => L.rowY.get(id)).filter((y): y is number => y !== undefined);
    return ys.length ? Math.max(...ys) + L.ch - (Math.min(...ys) - L.lane) : 0;
  };
  // Options side by side are compared with each other: they are seen whole too.
  let tallest = spanOf(scene.rows.filter((r) => r.role === 'option').map((r) => r.id));
  for (const f of scene.facts) {
    if (f.kind === 'sum') tallest = Math.max(tallest, spanOf([...f.rows, f.result]));
    else if (f.kind === 'difference' || f.kind === 'product') tallest = Math.max(tallest, spanOf([f.a, f.b, f.result]));
  }
  if (tallest > 0) return tallest;
  for (let l = 0; l < scene.lines.length; l++) {
    const span = lineSpan(scene, l, L.rowY);
    if (span) tallest = Math.max(tallest, span.bottom + L.ch - (span.top - L.lane));
  }
  return tallest;
}

/** A layout drawn k times bigger. */
export function scaleLayout(L: PlaceLayout, k: number): PlaceLayout {
  if (k === 1) return L;
  const rowY = new Map<string, number>();
  L.rowY.forEach((y, id) => rowY.set(id, y * k));
  return {
    cw: L.cw * k,
    ch: L.ch * k,
    lane: L.lane * k,
    gutter: L.gutter * k,
    pointW: L.pointW * k,
    periodGap: L.periodGap * k,
    right: L.right * k,
    sumW: L.sumW * k,
    trayY: L.trayY * k,
    trayH: L.trayH * k,
    headerH: L.headerH * k,
    x: (p) => L.x(p) * k,
    rowY,
    width: L.width * k,
    rowsH: L.rowsH * k,
    pointX: L.pointX === null ? null : L.pointX * k,
  };
}

export function scaleCamera(c: PlaceCamera, k: number): PlaceCamera {
  return k === 1 ? c : { cam: c.cam * k, viewH: c.viewH * k, expandH: c.expandH * k, contentH: c.contentH * k };
}

export function scaleRect(r: Rect, k: number): Rect {
  return k === 1 ? r : { x: r.x * k, y: r.y * k, w: r.w * k, h: r.h * k };
}

export function scaleZoom(z: ZoomBox, k: number): ZoomBox {
  if (k === 1) return z;
  return {
    ...z,
    s: z.s * k,
    x: z.x * k,
    y: z.y * k,
    w: z.w * k,
    h: z.h * k,
    big: Math.round(z.big * k),
    small: Math.round(z.small * k),
    gap: z.gap * k,
    font: Math.round(z.font * k),
    lineH: Math.round(z.lineH * k),
  };
}

// ── Words that fit ──────────────────────────────────────────────────────────

/** Measures a text's width at a size; an estimate is used until the page can measure. */
export type Measure = (text: string, px: number) => number;

/** A generous estimate for extra bold sans, before the real font is measured. */
export const estimate: Measure = (text, px) => text.length * px * 0.62;

/** The largest size from `px` down to `min` at which the text fits `room`, or null if none. */
export function fitSize(text: string, px: number, min: number, room: number, measure: Measure): number | null {
  if (room <= 0) return null;
  const w = measure(text, px);
  if (w <= room) return px;
  const s = Math.floor((px * room) / w);
  return s >= min ? s : null;
}

/** "ten thousands" → "Ten thousands". */
export function sentence(text: string): string {
  return text ? text[0].toUpperCase() + text.slice(1) : text;
}
