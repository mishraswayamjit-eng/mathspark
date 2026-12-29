/**
 * Where everything sits on the prime-rows board, worked out once per scene so that nothing
 * on the board ever shifts (each animation is one journey to a fixed place). In board
 * units: the board is ROWS_W wide and the view scales it to its box. ROWS_W is narrower
 * than the tree board's 360 so that on a 340px phone the board is drawn a little over
 * full size and its numbers stay large.
 *
 *   headers   "2s", "3s", "5s" over the columns
 *   rows      one row per number: its label on the left, then its tiles in their slots
 *   below     the answer line, the result and the checks; two checks share a line when
 *             they fit, so on a phone the rows and the newest written row show together
 *
 * Pure and client-safe; the unit tests check nothing overlaps and everything fits.
 */

import type { RowsLine, RowsScene } from './rowsTypes';

export const ROWS_W = 320;
/** Room for the column headers. */
const HEAD = 30;
/** Height of a number's row. */
export const ROW_H = 44;
/** The label column, and where the tiles start. */
const LABEL_X = 30;
const TILES_X = 64;
/** Room between two columns, and the widest a slot may be. */
const COL_GAP = 8;
const SLOT_MAX = 38;
/** Height of a written row, and the extra room over a check that holds a working note. */
const LINE_H = 40;
const NOTE_ROOM = 16;
const ROW_GAP = 26;
const LINE_MAX = ROWS_W - 8;
/** The written rows' type size (board units) and the tree board's measure of its width. */
export const ROW_FONT = 22;
export const LABEL_FONT = 22;
/** The most board height the view promises to show at once. */
export const ROWS_FIT_MAX = 300;

export interface Pt {
  x: number;
  y: number;
}

export interface RowsLayout {
  width: number;
  height: number;
  /** Centre of each number's label. */
  labels: Pt[];
  /** Centre y of each number's row. */
  rowY: number[];
  /** Each tile's centre. */
  tiles: Record<string, Pt>;
  /** Tile diameter and the size of its digits. */
  tile: number;
  tileFont: number;
  /** Each column: its header's centre, and its left and right edges. */
  columns: Array<{ prime: number; header: Pt; left: number; right: number }>;
  /** Top and bottom of the tile rows. */
  rowsTop: number;
  rowsBottom: number;
  /** Centre line and centre x of each written row, by line index. */
  rows: Record<number, number>;
  rowX: Record<number, number>;
  /** How much height the board should show at once (up to ROWS_FIT_MAX). */
  fit: number;
}

export function rowsLayout(scene: RowsScene): RowsLayout {
  const N = scene.numbers.length;
  const slots = scene.columns.reduce((t, c) => t + c.slots, 0);
  const gaps = Math.max(0, scene.columns.length - 1) * COL_GAP;
  const slot = Math.min(SLOT_MAX, (ROWS_W - 4 - TILES_X - gaps) / Math.max(1, slots));
  const tile = Math.floor(slot - 4);
  const tileFont = Math.min(20, Math.floor(tile * 0.62));
  const used = slots * slot + gaps;
  // The tiles sit centred in the room right of the labels.
  const x0 = TILES_X + Math.max(0, (ROWS_W - 4 - TILES_X - used) / 2);
  const slotX = (s: number): number => {
    const ci = scene.columns.findIndex((c) => s >= c.first && s < c.first + c.slots);
    return x0 + s * slot + ci * COL_GAP + slot / 2;
  };

  const rowsTop = HEAD;
  const rowY = scene.numbers.map((_, i) => rowsTop + ROW_H / 2 + i * ROW_H);
  const rowsBottom = rowsTop + N * ROW_H;
  const labels = rowY.map((y) => ({ x: LABEL_X, y }));
  const tiles: Record<string, Pt> = {};
  for (const t of scene.tiles) tiles[t.id] = { x: slotX(t.slot), y: rowY[t.of] };
  const columns = scene.columns.map((c) => {
    const left = slotX(c.first) - slot / 2;
    const right = slotX(c.first + c.slots - 1) + slot / 2;
    return { prime: c.prime, header: { x: (left + right) / 2, y: HEAD / 2 + 2 }, left, right };
  });

  const rows: Record<number, number> = {};
  const rowX: Record<number, number> = {};
  let y = rowsBottom + 12;
  let l = scene.numbers.length + 1;
  while (l < scene.lines.length) {
    const line = scene.lines[l];
    const next = scene.lines[l + 1];
    const pair = next !== undefined && line.kind === 'check' && next.kind === 'check';
    const notes = [line, ...(pair ? [next] : [])].some((x) => x.frames.some((f) => (f.notes ?? []).length > 0));
    const top = y + (notes ? NOTE_ROOM : 0);
    const w = rowsRowWidth(line);
    const w2 = pair ? rowsRowWidth(next) : 0;
    if (pair && Math.max(w, w2) <= LINE_MAX / 2 - ROW_GAP / 2) {
      rows[l] = rows[l + 1] = top + LINE_H / 2;
      rowX[l] = ROWS_W / 4 + textShift(line);
      rowX[l + 1] = (ROWS_W * 3) / 4 + textShift(next);
      l += 2;
    } else {
      rows[l] = top + LINE_H / 2;
      rowX[l] = ROWS_W / 2 + textShift(line);
      l += 1;
    }
    y = top + LINE_H;
  }

  // At once: the tile rows with the answer and the result under them.
  const result = scene.lines.findIndex((x) => x.kind === 'result');
  const answerView = (rows[result] ?? rowsBottom) + LINE_H / 2 + 4;
  const fit = Math.min(ROWS_FIT_MAX, answerView);
  return { width: ROWS_W, height: y + 16, labels, rowY, tiles, tile, tileFont, columns, rowsTop, rowsBottom, rows, rowX, fit };
}

/**
 * How wide a written row is on the board (board units), from its text at ROW_FONT: digits
 * and signs at 0.62em, words at 0.6em, the gaps, plus the ring round a result and the tick
 * after a check. On the generous side, so two rows sharing a line never touch.
 */
export function rowsRowWidth(line: RowsLine): number {
  const tokens = line.tokens ?? [];
  const em = ROW_FONT;
  const text = tokens.reduce((w, t) => w + t.text.length * em * (t.role === 'label' ? 0.62 : 0.64), 0);
  const gaps = Math.max(0, tokens.length - 1) * em * 0.28;
  const extra = line.kind === 'result' ? 36 : line.kind === 'check' ? 30 : 0;
  return Math.ceil(text + gaps + extra);
}

/** A check's tick hangs off its right end: the text sits a little left, so the two are centred. */
function textShift(line: RowsLine): number {
  return line.kind === 'check' ? -14 : 0;
}
