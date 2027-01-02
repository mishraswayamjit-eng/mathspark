/**
 * Where the geometry board's two parts go in its box: the shape on top (or on the left) and the
 * working under it (or beside it). Pure. Drawn by ./GeometryBoard.tsx.
 */

import { LABEL_PX } from './draw';

/** Labels are LABEL_PX in the drawing's units: drawn from 17 to 30 px (text-stage) on the stage. */
const MIN_LABEL = 17;
export const MAX_SCALE = 30 / LABEL_PX;
/** The working's type on the stage: text-board, and the least it may shrink to before rows are dropped. */
const WORK_PX = 44;
const WORK_MIN_PX = 24;
/**
 * A row of working is this many times its type size tall: its line (ROW_EM − ROW_PAD_EM, the
 * line height the board sets on the working) and its padding above and below (ROW_PAD_EM).
 */
export const ROW_EM = 1.62;
export const ROW_PAD_EM = 0.24;
/**
 * The check's heading ("Check", over its first row): its type is max(20 px, 0.55 em) at this
 * line height. It sits in the working too, so the working has room for it as well as its rows;
 * without it, in the last move the heading pushed the ringed answer's row up under the shape.
 */
export const CHECK_HEAD_LEADING = 1.25;

/** The height of the check's heading over a row of working in type `font`, px. */
export function checkHeadH(font: number): number {
  return Math.ceil(Math.max(20, 0.55 * font) * CHECK_HEAD_LEADING);
}

/** The working's height for `n` rows in type `font` (with the check's heading when the scene has a check), px. */
export function workHeight(n: number, font: number, pad: number, check: boolean): number {
  return Math.round(n * ROW_EM * font + pad + (check ? checkHeadH(font) : 0));
}

export interface StageLayout {
  side: boolean;
  /** The drawing's scale (px per unit) and its size. */
  k: number;
  figW: number;
  figH: number;
  /** The working's area and its type size. */
  workW: number;
  workH: number;
  font: number;
}

/**
 * The stage layout for a box of w × h. Stacked: the shape over the working, the working
 * tall enough for (up to) three rows. Side by side, when the box is wide enough that the
 * shape at about half its width still draws its labels at 19 px or more: the shape on the
 * left, the working on the right, full height. `check`: the scene has a check, whose heading
 * takes a little room in the working.
 */
export function stageLayout(w: number, h: number, sw: number, sh: number, rows: number, check = false): StageLayout {
  const gap = 0;
  const side = (() => {
    if (w < 900) return null;
    const figW = Math.round(w * 0.56);
    const k = Math.min(figW / sw, (h - 16) / sh, MAX_SCALE);
    if (k * LABEL_PX < 19) return null;
    return { side: true, k, figW, figH: h, workW: w - figW, workH: h, font: WORK_PX };
  })();
  if (side) return side;
  const want = Math.max(1, Math.min(rows, 3));
  let best: StageLayout | null = null;
  for (let n = want; n >= 1 && !best; n--) {
    for (let font = WORK_PX; font >= WORK_MIN_PX; font -= 2) {
      const workH = workHeight(n, font, 16, check);
      const room = h - workH - gap;
      const k = Math.min((w - 16) / sw, (room - 12) / sh, MAX_SCALE);
      if (k * LABEL_PX >= MIN_LABEL) {
        best = { side: false, k, figW: w, figH: room, workW: w, workH, font };
        break;
      }
    }
  }
  if (best) return best;
  // A very short box: the smallest working, and the shape as big as what is left allows.
  const workH = workHeight(1, WORK_MIN_PX, 12, check);
  const room = Math.max(0, h - workH);
  return { side: false, k: Math.max(0.1, Math.min((w - 16) / sw, (room - 12) / sh, MAX_SCALE)), figW: w, figH: room, workW: w, workH, font: WORK_MIN_PX };
}

/**
 * The layout in a box narrower than the stage (a phone, the practice sheet, the developer
 * gallery): the shape over the working, using the box's height (--board-h). The working keeps
 * two to four rows by the box's height (the camera keeps the latest in view), in bigger type
 * when the box is tall, and room for the check's heading; the shape has the rest.
 */
export function phoneLayout(w: number, h: number, rows: number, check = false): StageLayout {
  const font = h >= 400 ? 30 : 24;
  let n = Math.max(1, Math.min(rows, h >= 480 ? 4 : 3));
  let workH = workHeight(n, font, 12, check);
  // A short box keeps two rows, so the shape and its labels (20 px and more) have room.
  while (n > 1 && h - workH < (h < 360 ? 190 : 150)) {
    n -= 1;
    workH = workHeight(n, font, 12, check);
  }
  return { side: false, k: 1, figW: w, figH: Math.max(90, h - workH), workW: w, workH, font };
}
