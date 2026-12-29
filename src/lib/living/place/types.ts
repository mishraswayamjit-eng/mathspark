/**
 * The place-value board ('place'): a chart of labelled columns (Lakhs | Thousands |
 * Ones | point | tenths…) where every digit is a token sitting in a cell. Three kinds
 * of move run on the one grid:
 *   - value: a digit's column gives it its worth; `7 × 10` drops in as `7 0`, in a
 *     row under the number, in the same columns;
 *   - slide: × 10 moves every digit one column left, ÷ 10 one column right. The
 *     point stays still: the digits move;
 *   - regroup: a carried 1 is written above the next column; a borrow crosses out
 *     the lender and writes its new digit above it.
 * Column sums are rows stacked in the same grid, so they line up by themselves.
 *
 * A scene is lines of frames (src/lib/living/scene.ts). Rows are laid out from the
 * start (rows not reached yet are invisible), so nothing on the board ever shifts.
 * `placeBoardAt` works out the board after any frame; the view draws it and animates
 * the difference. The truth rules are in ./checks.ts.
 *
 * Client-safe: no server imports. Nothing here grades a child or touches XP or mastery.
 */

import type { BaseFrame, Cursor, SceneBase } from '../scene';
import type { StepAsk } from '../types';

/** Power of ten: 0 ones, 1 tens, 5 lakhs, −1 tenths. */
export type Place = number;

export interface PlaceCell {
  /** `<row id>.<place>` */
  id: string;
  place: Place;
  /** 0 to 9. */
  digit: number;
}

export type RowRole =
  | 'number'   // the number the question is about, in the chart
  | 'value'    // a digit's place value (7 × 10 = 70)
  | 'face'     // a digit's face value (just the digit)
  | 'operand'  // a number in a column sum
  | 'result'   // the answer line of a column sum, or a slide's new row
  | 'check'    // the check's working
  | 'option';  // a number the question offers to choose from

export type RowOp = '+' | '−' | '×' | '÷';

export interface PlaceRow {
  id: string;
  role: RowRole;
  /** Exact, canonical, no commas: "3911", "3.25". The cells, read by column, make it. */
  value: string;
  cells: PlaceCell[];
  /** The sign in the gutter, for the second number of a sum. Shown with 'op:<row id>'. */
  op?: RowOp;
  /** A line above this row: the answer line of a sum. Shown with 'rule:<row id>'. */
  rule?: boolean;
  /** Which part of the working it belongs to: a little space is left between blocks. */
  block: number;
}

/**
 * A small mark written in the lane above a row: a carried digit over the next
 * column ('carry'), or a lender's or receiver's new value over a crossed-out digit
 * ('borrow'), or what is left over in a short division, written before the next digit down
 * ('rem': 1 ten left over is written as a small 1 by the ones, making 16). A newer mark
 * at the same row and place replaces the older one.
 */
export interface PlaceMark {
  id: string;
  kind: 'carry' | 'borrow' | 'rem';
  row: string;
  place: Place;
  text: string;
}

/** The counters close-up at the first regroup: one counter bursting into ten, or ten joining into one. */
export interface PlaceZoom {
  kind: 'borrow' | 'carry';
  /** The higher of the two columns. */
  high: Place;
}

/** A line under the grid: a number broken into parts that add back to it ("10,000 + 3,000 + 700 + 70 + 3"). */
export interface PlaceExpand {
  /** The row the parts add up to. */
  row: string;
  /** Exact, canonical. */
  parts: string[];
  /** Words before the parts ("13,773 ="), as written. */
  lead: string;
  /** The part to ring: the one the scene worked out. */
  lit?: number;
}

/** A child's turn. `miss` is what the board shows after a choice that doesn't work (never "wrong"). */
export interface PlaceAsk extends StepAsk {
  miss?: Record<number, { row: string; place: Place; text: string }>;
}

export interface PlaceFrame extends BaseFrame {
  /** Cells or whole rows (row id) that appear now, and 'op:<row>' / 'rule:<row>' decorations. */
  show?: string[];
  /** Where a shown cell flies in from: cells (ids) or marks ('mark:<id>'). */
  from?: Record<string, string[]>;
  marks?: PlaceMark[];
  /** Cells crossed out (a lender, a receiver). */
  strike?: string[];
  /** Lit while this phrase is said: whole columns, and single cells. */
  light?: { places?: Place[]; cells?: string[] };
  /** These column headers turn into their worth ("T" → "10"), and stay turned. */
  worth?: Place[];
  zoom?: PlaceZoom;
  /** A badge beside a row while this phrase is said: regrouping keeps the value. */
  badge?: { row: string; text: string };
  /** The expanded-form line under the grid (stays). */
  expand?: PlaceExpand;
  /** Ring a row: the answer (stays). */
  ring?: string;
  /** Tick a row: the check worked out (stays). */
  tick?: string;
  /** An option's digit sum, written in the Sum column beside its row (stays). Its digits fly into it. */
  tally?: { row: string; total: string };
  /** Options crossed out: they miss what the question asks for (stays). */
  out?: string[];
  ask?: PlaceAsk;
}

/** What the scene claims, so the truth rules can check every claim (./checks.ts). */
export type PlaceFact =
  /** `row` is the cell's digit times its column's worth. */
  | { kind: 'value'; cell: string; row: string }
  /** `row` is the cell's digit alone. */
  | { kind: 'face'; cell: string; row: string }
  /** The rows added make `result`; carries are written on `top`. */
  | { kind: 'sum'; rows: string[]; result: string; top: string }
  /** `a` take away `b` is `result`; borrows are written on `a`. */
  | { kind: 'difference'; a: string; b: string; result: string }
  /** `a` times the one digit of `b` is `result`; carries are written on `a`. */
  | { kind: 'product'; a: string; b: string; result: string }
  /** `to` is `from` × 10^by (by < 0: ÷). */
  | { kind: 'slide'; from: string; to: string; by: number }
  /** The check: the two rows are the same number. */
  | { kind: 'same'; a: string; b: string }
  /** The check for a sum of three or four: `row` is what the other numbers make together. */
  | { kind: 'sumOf'; rows: string[]; row: string }
  /** A decimal `a` times the one digit of `b` is `result`, lined up on the point; carries are written on `a`. */
  | { kind: 'decProduct'; a: string; b: string; result: string }
  /** `a` shared by `b` is `result`, column by column from the top; what is left over is written on `a`. */
  | { kind: 'quotient'; a: string; b: string; result: string }
  /** `row` is the place value of a 0 in the chart: 0, whatever its column. */
  | { kind: 'zero'; cell: string; row: string }
  /** Of the options `rows`, `answer` is the one whose digits add up to `target`; the others are crossed out. */
  | { kind: 'pick'; rows: string[]; target: string; answer: string }
  /** The check for a pick: the answer's digits added again from the ones up make `total`. */
  | { kind: 'recount'; row: string; total: string }
  /** `row` is the greatest or smallest number the tray's digits make, each used once (odd or even when asked). */
  | { kind: 'arrange'; row: string; goal: 'greatest' | 'smallest'; parity?: 'odd' | 'even' }
  /** `row` is the smallest or greatest number with `digits` digits. */
  | { kind: 'extreme'; row: string; goal: 'greatest' | 'smallest'; digits: number }
  /** The check for an extreme: `row` is `of` with 1 taken off (smallest) or added (greatest), and has one digit fewer or more. */
  | { kind: 'edge'; row: string; of: string }
  /** Of the options `rows`, `answer` is the greatest or smallest, found column by column from the left; the others are crossed out. */
  | { kind: 'most'; rows: string[]; goal: 'greatest' | 'smallest'; answer: string }
  /** The check for a most: `diff` is `more` − `less`, more than 0. */
  | { kind: 'ahead'; more: string; less: string; diff: string };

export interface PlaceScene extends SceneBase {
  board: 'place';
  system: 'indian';
  /** Columns drawn, highest place first. */
  columns: { high: Place; low: Place };
  /** A Sum column to the right of the chart, for the options' digit sums. */
  sumColumn?: boolean;
  /**
   * The digits a question gives to make a number with, in its order, in a tray under the
   * chart (from the first move). A cell flies from slot i with the source 'tray:i'.
   */
  tray?: number[];
  /** In order down the board. */
  rows: PlaceRow[];
  lines: Array<{ frames: PlaceFrame[] }>;
  facts: PlaceFact[];
  /** What the scene works out. */
  answer: { row: string; value: string };
  /**
   * 'answer': the scene ends on the keyed answer, ringed and checked.
   * 'handback': it stops at a value the lesson itself reaches, and the lesson's own
   * checked ending takes it from there.
   */
  ends: 'answer' | 'handback';
}

// ── The board after a frame ─────────────────────────────────────────────────

export interface PlaceBoardState {
  /** Cells and decorations ('op:<row>', 'rule:<row>') showing. */
  visible: Set<string>;
  /** Rows with anything showing. */
  rowsShown: Set<string>;
  /** The mark showing at each `<row>@<place>`. */
  marks: Map<string, PlaceMark>;
  /** Every mark ever written, by id (a flight may start from one). */
  allMarks: Map<string, PlaceMark>;
  strikes: Set<string>;
  worth: Set<Place>;
  rings: Set<string>;
  ticks: Set<string>;
  /** Digit sums written in the Sum column, by row. */
  tallies: Map<string, string>;
  /** Options crossed out. */
  outs: Set<string>;
  /** Tray digits (by index) that have flown into the chart. */
  trayUsed: Set<number>;
  expand: PlaceExpand | null;
  /** This frame only. */
  light: { places: Set<Place>; cells: Set<string> };
  zoom: PlaceZoom | null;
  badge: { row: string; text: string } | null;
  /** The row the eye should be on (for the camera). */
  focusRow: string | null;
}

/** Every cell id of a row (a whole row may be shown by its id). */
export function rowById(scene: PlaceScene): Map<string, PlaceRow> {
  return new Map(scene.rows.map((r) => [r.id, r]));
}

/** Cell ids and decorations a `show` entry stands for. */
export function expandShow(scene: PlaceScene, id: string): string[] {
  const row = scene.rows.find((r) => r.id === id);
  return row ? row.cells.map((c) => c.id) : [id];
}

/** The row a cell or decoration belongs to. */
export function rowOfKey(key: string): string {
  if (key.startsWith('op:') || key.startsWith('rule:')) return key.slice(key.indexOf(':') + 1);
  const dot = key.lastIndexOf('.');
  return dot > 0 ? key.slice(0, dot) : key;
}

/** The board after the frame at `cursor` (frame −1: before the first move). */
export function placeBoardAt(scene: PlaceScene, cursor: Cursor): PlaceBoardState {
  const state: PlaceBoardState = {
    visible: new Set(),
    rowsShown: new Set(),
    marks: new Map(),
    allMarks: new Map(),
    strikes: new Set(),
    worth: new Set(),
    rings: new Set(),
    ticks: new Set(),
    tallies: new Map(),
    outs: new Set(),
    trayUsed: new Set(),
    expand: null,
    light: { places: new Set(), cells: new Set() },
    zoom: null,
    badge: null,
    focusRow: null,
  };
  const optionRows = scene.rows.some((r) => r.role === 'option');
  for (let l = 0; l < scene.lines.length; l++) {
    const frames = scene.lines[l].frames;
    for (let f = 0; f < frames.length; f++) {
      if (l > cursor.line || (l === cursor.line && f > cursor.frame)) return state;
      const fr = frames[f];
      const now = l === cursor.line && f === cursor.frame;
      for (const id of fr.show ?? []) {
        for (const key of expandShow(scene, id)) {
          state.visible.add(key);
          state.rowsShown.add(rowOfKey(key));
          state.focusRow = rowOfKey(key);
        }
      }
      for (const m of fr.marks ?? []) {
        state.marks.set(m.row + '@' + m.place, m);
        state.allMarks.set(m.id, m);
        state.focusRow = state.focusRow ?? m.row;
      }
      for (const s of fr.strike ?? []) state.strikes.add(s);
      for (const p of fr.worth ?? []) state.worth.add(p);
      if (fr.ring) {
        state.rings.add(fr.ring);
        // Among options, the eye goes to the one picked out (older scenes keep their focus as it was).
        if (optionRows) state.focusRow = fr.ring;
      }
      if (fr.tick) state.ticks.add(fr.tick);
      if (fr.tally) {
        state.tallies.set(fr.tally.row, fr.tally.total);
        state.focusRow = fr.tally.row;
      }
      for (const r of fr.out ?? []) state.outs.add(r);
      for (const src of Object.values(fr.from ?? {}).flat()) if (src.startsWith('tray:')) state.trayUsed.add(Number(src.slice(5)));
      if (fr.expand) state.expand = fr.expand;
      if (now) {
        state.light = { places: new Set(fr.light?.places ?? []), cells: new Set(fr.light?.cells ?? []) };
        state.zoom = fr.zoom ?? null;
        state.badge = fr.badge ?? null;
        if (fr.light?.cells?.length) state.focusRow = state.focusRow ?? rowOfKey(fr.light.cells[0]);
      }
    }
  }
  return state;
}
