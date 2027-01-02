/**
 * Where everything sits on the digit-test board, worked out once per scene so nothing on
 * the board ever shifts (each animation is one journey to a fixed place). In board units:
 * the board is DIGIT_W wide and the view scales it to the phone.
 *
 *   which    one block per number, top to bottom: its digit tiles on the left, the rows of
 *            its test on the right, one under another; the check across the bottom
 *   nudge    the two numbers side by side with a times sign between, then one row under
 *            another: the last digits multiplied, the count, the answer, and the check
 *   missing  the pattern's tiles across the top, the digits we can see added under them,
 *            then one line per digit tried (the sum on the left, the times table on the
 *            right), the answer, and the check
 *   solve    the pattern's tiles across the top, then one row under another in the order
 *            they are written; tries or totals written together sit two to a line
 *   pairs    the number's tiles across the top, the factor pairs two to a line, then the
 *            count, the answer and the lists one under another
 *   rule     as a nudge: the HCF and the LCM side by side, then one row under another
 *
 * Pure and client-safe; the unit tests check nothing overlaps.
 */

import type { DigitScene } from './digitTypes';

export const DIGIT_W = 360;
/** A digit tile, and the room between tiles. */
export const TILE = 30;
export const TILE_BIG = 36;
const GAP = 4;
/** Height of a written row. */
export const ROW_H = 34;

export interface Pt {
  x: number;
  y: number;
}

export interface RowSpot {
  x: number;
  y: number;
  /** left: the row starts at x; center: the row is centred on x. */
  align: 'left' | 'center';
}

export interface DigitLayout {
  width: number;
  height: number;
  /** Size of each number's tiles. */
  tileSize: Record<string, number>;
  /** Centre of each tile, keyed 'd:<number>:<index>'. */
  tiles: Record<string, Pt>;
  /** The box around each number's tiles (for its ring). */
  boxes: Record<string, { x: number; y: number; w: number; h: number }>;
  rows: Record<string, RowSpot>;
  /** A times sign between two numbers (a nudge). */
  times?: Pt;
}

export function digitLayout(scene: DigitScene): DigitLayout {
  const tiles: Record<string, Pt> = {};
  const boxes: DigitLayout['boxes'] = {};
  const rows: Record<string, RowSpot> = {};
  const tileSize: Record<string, number> = {};
  let y = 22;

  if (scene.mode === 'which') {
    const longest = Math.max(...scene.numbers.map((n) => n.digits.length));
    const x0 = 16;
    const right = x0 + longest * (TILE + GAP) - GAP + 18;
    for (const n of scene.numbers) {
      tileSize[n.id] = TILE;
      const tileY = y + TILE / 2 + 2;
      n.digits.forEach((_, j) => { tiles[`d:${n.id}:${j}`] = { x: x0 + TILE / 2 + j * (TILE + GAP), y: tileY }; });
      const w = n.digits.length * (TILE + GAP) - GAP;
      boxes[n.id] = { x: x0, y: tileY - TILE / 2, w, h: TILE };
      const mine = scene.rows.filter((r) => r.of === n.id && r.kind !== 'check');
      mine.forEach((r, k) => { rows[r.id] = { x: right, y: y + ROW_H / 2 + k * ROW_H, align: 'left' }; });
      y += Math.max(TILE + 10, mine.length * ROW_H);
      // The check sits right under the number that passes, so the end shows both.
      const check = scene.rows.find((r) => r.kind === 'check' && r.of === n.id);
      if (check) {
        y += 4;
        rows[check.id] = { x: x0 + 2, y: y + ROW_H / 2, align: 'left' };
        y += ROW_H;
      }
      y += 16;
    }
    return { width: DIGIT_W, height: y + 22, tileSize, tiles, boxes, rows };
  }

  // rule: the HCF and the LCM side by side, like a nudge's two numbers, and its rows under them.
  if (scene.mode === 'nudge' || scene.mode === 'rule') {
    const SIGN = 34;
    const widths = scene.numbers.map((n) => n.digits.length * (TILE_BIG + GAP) - GAP);
    let x = (DIGIT_W - (widths[0] + SIGN + (widths[1] ?? 0))) / 2;
    const tileY = y + TILE_BIG / 2;
    let times: Pt | undefined;
    scene.numbers.forEach((n, i) => {
      tileSize[n.id] = TILE_BIG;
      n.digits.forEach((_, j) => { tiles[`d:${n.id}:${j}`] = { x: x + TILE_BIG / 2 + j * (TILE_BIG + GAP), y: tileY }; });
      boxes[n.id] = { x, y: tileY - TILE_BIG / 2, w: widths[i], h: TILE_BIG };
      x += widths[i];
      if (i === 0) {
        times = { x: x + SIGN / 2, y: tileY };
        x += SIGN;
      }
    });
    y += TILE_BIG + 14;
    for (const r of scene.rows) {
      if (r.kind === 'prod' || r.kind === 'result') y += 8;
      rows[r.id] = { x: DIGIT_W / 2, y: y + ROW_H / 2, align: 'center' };
      y += ROW_H;
    }
    return { width: DIGIT_W, height: y + 22, tileSize, tiles, boxes, rows, times };
  }

  if (scene.mode === 'solve' || scene.mode === 'pairs') {
    const n = scene.numbers[0];
    tileSize[n.id] = TILE_BIG;
    const w = n.digits.length * (TILE_BIG + GAP) - GAP;
    const x0 = (DIGIT_W - w) / 2;
    const tileY = y + TILE_BIG / 2;
    n.digits.forEach((_, j) => { tiles[`d:${n.id}:${j}`] = { x: x0 + TILE_BIG / 2 + j * (TILE_BIG + GAP), y: tileY }; });
    boxes[n.id] = { x: x0, y: tileY - TILE_BIG / 2, w, h: TILE_BIG };
    y += TILE_BIG + 12;
    const kinds = scene.rows.reduce<Record<string, string>>((m, r) => { m[r.id] = r.kind; return m; }, {});
    /** Rows that may share a line, two to a line, when written in the same frame (or, for pairs, always). */
    const twin = (k: string) => (scene.mode === 'pairs' ? k === 'pair' : k === 'try' || k === 'apart');
    const order: string[][] = [];
    for (const line of scene.lines) for (const f of line.frames) if (f.rows?.length) order.push(f.rows);
    if (scene.mode === 'pairs') {
      // All the pairs share one run of lines, whatever frame wrote them.
      const pairs = order.flat().filter((id) => kinds[id] === 'pair');
      const rest = order.map((g) => g.filter((id) => kinds[id] !== 'pair')).filter((g) => g.length);
      order.splice(0, order.length, pairs, ...rest);
    }
    let prevKind = '';
    for (const group of order) {
      let i = 0;
      while (i < group.length) {
        const id = group[i];
        const k = kinds[id];
        if (k === 'check' && prevKind !== 'check') y += 6;
        if ((k === 'result' || k === 'split' || k === 'known' || k === 'found') && prevKind) y += 4;
        if (twin(k) && i + 1 < group.length && kinds[group[i + 1]] === k) {
          rows[id] = { x: DIGIT_W * 0.27, y: y + ROW_H / 2, align: 'center' };
          rows[group[i + 1]] = { x: DIGIT_W * 0.73, y: y + ROW_H / 2, align: 'center' };
          i += 2;
        } else {
          rows[id] = { x: DIGIT_W / 2, y: y + ROW_H / 2, align: 'center' };
          i += 1;
        }
        y += ROW_H;
        prevKind = k;
      }
    }
    return { width: DIGIT_W, height: y + 22, tileSize, tiles, boxes, rows };
  }

  // Missing digit.
  const n = scene.numbers[0];
  tileSize[n.id] = TILE_BIG;
  const w = n.digits.length * (TILE_BIG + GAP) - GAP;
  const x0 = (DIGIT_W - w) / 2;
  const tileY = y + TILE_BIG / 2;
  n.digits.forEach((_, j) => { tiles[`d:${n.id}:${j}`] = { x: x0 + TILE_BIG / 2 + j * (TILE_BIG + GAP), y: tileY }; });
  boxes[n.id] = { x: x0, y: tileY - TILE_BIG / 2, w, h: TILE_BIG };
  y += TILE_BIG + 12;
  for (const r of scene.rows) {
    if (r.kind === 'known') {
      rows[r.id] = { x: DIGIT_W / 2, y: y + ROW_H / 2, align: 'center' };
      y += ROW_H + 4;
    } else if (r.kind === 'try') {
      rows[r.id] = { x: DIGIT_W * 0.27, y: y + ROW_H / 2, align: 'center' };
      const fact = scene.rows.find((f) => f.kind === 'fact' && f.digit === r.digit);
      if (fact) rows[fact.id] = { x: DIGIT_W * 0.74, y: y + ROW_H / 2, align: 'center' };
      y += ROW_H;
    } else if (r.kind === 'result' || r.kind === 'check') {
      y += r.kind === 'result' ? 8 : 4;
      rows[r.id] = { x: DIGIT_W / 2, y: y + ROW_H / 2, align: 'center' };
      y += ROW_H;
    }
  }
  return { width: DIGIT_W, height: y + 22, tileSize, tiles, boxes, rows };
}
