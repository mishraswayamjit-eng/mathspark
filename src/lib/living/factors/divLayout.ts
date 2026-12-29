/**
 * Where everything sits on the strip and sieve boards, worked out once per scene so that
 * nothing ever shifts (each animation is one journey to a fixed place). In board units: the
 * board is DIV_W wide and the view scales it to its box (on a 340px phone a little over full
 * size, so the numbers stay at 20px or more).
 *
 *   strip   counting tracks (a row of dots for each number, the column where they meet), then
 *           the number line: place chips ("×17") and values over the dots, hops under the
 *           line with their step, the given numbers as tall marks labelled at the bottom; a
 *           long range is two windows with a break between
 *   sieve   one or two grids of cells (rows of ten for a range, one row for a list, tens down
 *           and units across for the prime digits)
 *   rows    the written rows under the picture; short rows of one group share a line
 *
 * Pure and client-safe; the unit tests check nothing overlaps and everything fits.
 */

import type { DivLine, DivScene, SieveScene, StripScene } from './divTypes';

export const DIV_W = 320;
/** Written rows: type size, height, room between two rows sharing a line, widest row. */
export const ROW_FONT = 22;
const LINE_H = 40;
const ROW_GAP = 26;
export const LINE_MAX = DIV_W - 8;
/** Numbers a child reads in the picture (board units; the board is drawn at about 1.04 on a phone). */
export const VALUE_FONT = 21;
export const CHIP_FONT = 20;
export const TRACK_FONT = 20;
export const CELL_FONT = 21;
export const MEET_FONT = 22;
/** The most board height the view promises to show at once. */
export const DIV_FIT_MAX = 300;

/** The number line: where one window runs, and the two windows with a break. */
export const LINE_X0 = 30;
export const LINE_X1 = 290;
const SEGS: Array<[number, number]> = [[28, 140], [180, 292]];
export const BREAK_X = 160;
/** Counting tracks: the label column and where the dots run. */
const TRACK_LABEL_X = 22;
const TRACK_X0 = 54;
const TRACK_X1 = 300;
const TRACK_H = 44;
/** The least room between two dot labels on a track for them to be written. */
const DOT_LABEL_ROOM = 30;

/** How wide a number is at a type size (digits about 0.6em; × and the s a little less). */
export function numWidth(text: string, font: number): number {
  return Math.ceil(text.length * 0.6 * font);
}

export interface Pt {
  x: number;
  y: number;
}

export interface StripLay {
  tracks: null | {
    top: number;
    bottom: number;
    meetX: number;
    meetY: number;
    rows: Array<{ id: string; y: number; labelX: number; labelY: number; dots: Array<{ x: number; value: number; label: boolean }> }>;
  };
  line: null | {
    top: number;
    bottom: number;
    y: number;
    chipY: number;
    valueY: number;
    hopY: number;
    boundY: number;
    segs: Array<{ x0: number; x1: number }>;
    breakX: number | null;
  };
  points: Record<string, number>;
  hops: Record<string, { x1: number; x2: number }>;
}

export interface SieveLay {
  grids: Array<{ top: number; left: number; cellW: number; cellH: number; rows: number; cols: number; headTop: number; headLeft: number; bottom: number }>;
  cells: Record<string, Pt>;
}

export interface DivLayout {
  width: number;
  height: number;
  picBottom: number;
  /** Centre line and centre x of each written row, by line index. */
  rows: Record<number, number>;
  rowX: Record<number, number>;
  /** The picture part each line works on (top and bottom), so the camera can keep it in view. */
  focus: Record<number, { top: number; bottom: number }>;
  /** How much height the board should show at once (up to DIV_FIT_MAX). */
  fit: number;
  /**
   * The tallest view a move needs: the picture part it works on with the row it writes. On the
   * lesson stage the board is scaled to show this much when the box has room at full size.
   */
  stageView: number;
  strip?: StripLay;
  sieve?: SieveLay;
}

export function divLayout(scene: DivScene): DivLayout {
  let picBottom: number;
  let strip: StripLay | undefined;
  let sieve: SieveLay | undefined;
  const focus: Record<number, { top: number; bottom: number }> = {};
  if (scene.goal === 'strip') {
    strip = stripLay(scene);
    picBottom = strip.line?.bottom ?? strip.tracks?.bottom ?? 0;
    // Lines about the tracks (their rows, the shortfall rows) look at the tracks; the rest at the line.
    const tracksEnd = lastTrackLine(scene);
    scene.lines.forEach((_, l) => {
      const t = strip!.tracks;
      const n = strip!.line;
      if (t && (l <= tracksEnd || !n)) focus[l] = { top: t.top, bottom: t.bottom };
      else if (n) focus[l] = { top: n.top, bottom: n.bottom };
    });
  } else {
    sieve = sieveLay(scene);
    picBottom = sieve.grids[sieve.grids.length - 1].bottom;
    let g = 0;
    scene.lines.forEach((line, l) => {
      for (const f of line.frames) if (f.grid !== undefined) g = f.grid;
      const grid = sieve!.grids[g];
      focus[l] = { top: g === 0 ? 0 : grid.top - 4, bottom: grid.bottom };
    });
  }

  const rows: Record<number, number> = {};
  const rowX: Record<number, number> = {};
  let y = picBottom + 10;
  let l = 0;
  while (l < scene.lines.length) {
    const line = scene.lines[l];
    if (!line.tokens) { l++; continue; }
    const next = scene.lines[l + 1];
    const pair = next?.tokens !== undefined && line.group !== undefined && next.group === line.group
      && Math.max(divRowWidth(line), divRowWidth(next)) <= LINE_MAX / 2 - ROW_GAP / 2;
    if (pair) {
      rows[l] = rows[l + 1] = y + LINE_H / 2;
      rowX[l] = DIV_W / 4 + textShift(line);
      rowX[l + 1] = (DIV_W * 3) / 4 + textShift(next);
      l += 2;
    } else {
      rows[l] = y + LINE_H / 2;
      rowX[l] = DIV_W / 2 + textShift(line);
      l += 1;
    }
    y += LINE_H;
  }
  const height = y + 14;
  let stageView = 0;
  scene.lines.forEach((line, l) => {
    const f = focus[l];
    const v = line.tokens && rows[l] !== undefined ? rows[l] + 24 - Math.min(f.top, rows[l] - 22) : f.bottom - f.top + 6;
    stageView = Math.max(stageView, v);
  });
  return { width: DIV_W, height, picBottom, rows, rowX, focus, fit: Math.min(DIV_FIT_MAX, height), stageView: Math.min(stageView, height), strip, sieve };
}

/** The last line that works on the tracks: the track rows, and the shortfall rows before them. */
function lastTrackLine(scene: StripScene): number {
  let last = -1;
  scene.lines.forEach((line, l) => {
    if (line.group === 'tracks' || line.group === 'short' || line.frames.some((f) => f.dots || f.meet)) last = l;
  });
  return last;
}

// ── The strip ─────────────────────────────────────────────────────────────────

function stripLay(scene: StripScene): StripLay {
  let top = 0;
  let tracks: StripLay['tracks'] = null;
  if (scene.tracks.length > 0) {
    const meet = scene.step;
    const xOf = (v: number) => TRACK_X0 + ((TRACK_X1 - TRACK_X0) * v) / meet;
    const rows = scene.tracks.map((t, i) => {
      const rowTop = 26 + i * TRACK_H;
      const room = ((TRACK_X1 - TRACK_X0) * t.step) / meet;
      const widest = numWidth(String(meet), TRACK_FONT);
      const label = room >= Math.max(DOT_LABEL_ROOM, widest + 6);
      const dots = Array.from({ length: t.count }, (_, k) => ({ x: xOf(t.step * (k + 1)), value: t.step * (k + 1), label }));
      return { id: t.id, y: rowTop + 30, labelX: TRACK_LABEL_X, labelY: rowTop + 10, dots };
    });
    const bottom = 26 + scene.tracks.length * TRACK_H + 4;
    tracks = { top: 0, bottom, meetX: xOf(meet), meetY: 12, rows };
    top = bottom + 6;
  }
  let line: StripLay['line'] = null;
  const points: Record<string, number> = {};
  const hops: Record<string, { x1: number; x2: number }> = {};
  if (scene.points.length > 0) {
    const nSegs = Math.max(...scene.points.map((p) => p.seg)) + 1;
    const segs = nSegs === 1 ? [{ x0: LINE_X0, x1: LINE_X1 }] : SEGS.map(([x0, x1]) => ({ x0, x1 }));
    for (let s = 0; s < nSegs; s++) {
      const mine = scene.points.filter((p) => p.seg === s);
      const lo = Math.min(...mine.map((p) => p.value));
      const hi = Math.max(...mine.map((p) => p.value));
      for (const p of mine) points[p.id] = hi === lo ? (segs[s].x0 + segs[s].x1) / 2 : segs[s].x0 + ((segs[s].x1 - segs[s].x0) * (p.value - lo)) / (hi - lo);
    }
    for (const h of scene.hops) hops[h.id] = { x1: points[h.from], x2: points[h.to] };
    const hasHops = scene.hops.length > 0;
    line = {
      top,
      chipY: top + 12,
      valueY: top + 35,
      y: top + 58,
      hopY: top + 88,
      boundY: top + (hasHops ? 116 : 90),
      bottom: top + (hasHops ? 130 : 104),
      segs,
      breakX: nSegs > 1 ? BREAK_X : null,
    };
  }
  return { tracks, line, points, hops };
}

// ── The sieve ─────────────────────────────────────────────────────────────────

function sieveLay(scene: SieveScene): SieveLay {
  const grids: SieveLay['grids'] = [];
  const cells: Record<string, Pt> = {};
  let top = 2;
  scene.grids.forEach((g, gi) => {
    const headTop = g.colHeads ? 24 : 0;
    const headLeft = g.rowHeads ? 32 : 0;
    const cellW = Math.min(g.colHeads ? 46 : 44, Math.floor((DIV_W - 10 - headLeft) / g.cols));
    const cellH = g.rows > 5 ? 28 : 32;
    const left = Math.round((DIV_W - headLeft - g.cols * cellW) / 2) + headLeft;
    const gridTop = top + headTop;
    const bottom = gridTop + g.rows * cellH;
    grids.push({ top, left, cellW, cellH, rows: g.rows, cols: g.cols, headTop, headLeft, bottom });
    for (const c of scene.cells.filter((x) => x.grid === gi)) cells[c.id] = { x: left + c.col * cellW + cellW / 2, y: gridTop + c.row * cellH + cellH / 2 };
    top = bottom + 16;
  });
  return { grids, cells };
}

// ── Rows ──────────────────────────────────────────────────────────────────────

/**
 * How wide a written row is on the board (board units), from its text at ROW_FONT: digits
 * and signs at 0.64em, words at 0.6em, the gaps, plus the ring round a result and the tick
 * after a check. On the generous side, so two rows sharing a line never touch.
 */
export function divRowWidth(line: DivLine): number {
  const tokens = line.tokens ?? [];
  const em = ROW_FONT;
  const text = tokens.reduce((w, t) => w + t.text.length * em * (t.role === 'label' ? 0.6 : 0.64), 0);
  const gaps = Math.max(0, tokens.length - 1) * em * 0.28;
  const extra = line.kind === 'result' ? 36 : line.kind === 'check' ? 30 : 0;
  return Math.ceil(text + gaps + extra);
}

/** A check's tick hangs off its right end: the text sits a little left, so the two are centred. */
function textShift(line: DivLine): number {
  return line.kind === 'check' ? -14 : 0;
}
