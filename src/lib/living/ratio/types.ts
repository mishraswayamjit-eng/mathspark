/**
 * The ratio (unitary) table board ('ratio'), part A of
 * design/living-maths/boards/ratio-table-unit-ladder.md.
 *
 * Two (or three) labelled rows, one quantity on each ("pencils" over "rupees"); columns are
 * moments of the working ("we know", "one", "we want"). Curved arrows join the columns, one
 * over the top row and its twin under the bottom row, each carrying its factor ("÷ 12").
 * Direct twins have the same sign; inverse twins opposite signs. In a three-row table each
 * arrow is a small factor tag in the gap between its two cells, and a row that does not
 * change carries "=".
 *
 * Every cell holds its final value from the start (frames reveal them), so nothing shifts.
 * Every value is exact (src/lib/living/build/rational.ts) and checked by checks.ts.
 * Client-safe: no server imports.
 */

import type { Q } from '../build/rational';
import type { BaseFrame, SceneBase } from '../scene';
import type { StepAsk } from '../types';
import type { UnitFactId } from '../units';

export type RatioKind = 'direct' | 'inverse' | 'three';

export interface RatioRow {
  id: string;
  /** Written on the left: "pencils", "men", "kg rice". Short. */
  name: string;
  /** Written under the name in small type: "(₹)", "(ml)". Never in a cell. */
  unit?: string;
  /** Rupees: written with two places when not whole, said in rupees and paise. */
  money?: boolean;
  /** Whole numbers only (pencils, men, buckets), except in a column below one. */
  count: boolean;
  /** For the voice: "pencils", "rupees". */
  said: string;
  saidOne: string;
}

export type ColRole = 'know' | 'one' | 'step' | 'want' | 'all' | 'share';

export interface RatioCol {
  id: string;
  /** "we know", "one", "1 man alone", "Yellow", "we want". */
  head: string;
  role: ColRole;
  /** A column below one ("½ minute"): its count cell may be a fraction. */
  part?: boolean;
}

export interface RatioCell {
  row: string;
  col: string;
  value: Q;
  /** Old words kept small under a number a chip rewrote: "1 dozen". */
  caption?: string;
}

export interface RatioArrow {
  id: string;
  row: string;
  /** Column ids. */
  from: string;
  to: string;
  op: '×' | '÷';
  factor: Q;
  /** The arrow on the other row (two-row tables) or on the answer row (three-row tables). */
  twin: string;
}

/** A row that does not change between two neighbouring columns of a three-row table ("="). */
export interface RatioSame {
  id: string;
  row: string;
  from: string;
  to: string;
}

export interface RatioTable {
  id: string;
  /** Over a bridge's tables: "Sameer : Tina = 2 : 3". */
  title?: string;
  kind: RatioKind;
  rows: RatioRow[];
  cols: RatioCol[];
  cells: RatioCell[];
  arrows: RatioArrow[];
  same?: RatioSame[];
  /**
   * Three-row tables: the inputs the check quotes its rate for (1 and 1: "0.2 kg for 1 person
   * for 1 day"; or the inputs we were told when that is not tidy: "1 kg for 6 people for 1 day").
   */
  per?: [Q, Q];
}

/**
 * Board refs: 'table:<t>', 'col:<t>:<col>', 'cell:<t>:<row>:<col>', 'arrow:<id>', 'same:<id>',
 * 'badge:<t>:<col>', 'strip:<t>', 'chip', 'note'.
 */
export type RatioRef = string;

/** A unit fact flying into a cell: "1 dozen = 12". The cell becomes `old` × the facts. */
export interface RatioChip {
  facts: UnitFactId[];
  text: string;
  into: RatioRef;
  /** How many of the big unit the cell held ("3" dozen). */
  old: Q;
  value: Q;
  /** The cell's old words, kept as its caption: "3 dozen". */
  caption: string;
}

export interface RatioNote {
  text: string;
  from?: RatioRef[];
}

export interface RatioWrite {
  at: RatioRef;
  /** Absent: the cell shows "?" (the asked-for cell, until it is worked out). */
  value?: Q;
  text: string;
  from?: RatioRef[];
}

export interface RatioBadge {
  at: RatioRef;
  value: Q;
  text: string;
}

export interface RatioAsk extends StepAsk {
  /**
   * By choice index: the cell the child's choice would write instead, and its value. The board
   * shows it in the retry colour; checked to really break the column's rate (or product).
   */
  lopsided?: Record<number, { cell: RatioRef; value: Q; text: string }>;
}

export interface RatioFrame extends BaseFrame {
  /** Tables and columns appearing now: 'table:<t>' (outline, row names), 'col:<t>:<col>'. */
  show?: RatioRef[];
  chip?: RatioChip;
  /** A line in the hint colour: "fewer men → more hours". */
  hint?: string;
  note?: RatioNote;
  write?: RatioWrite[];
  /** Arrow ids drawn now (twins together). */
  arrows?: string[];
  /** "=" marks drawn now (three-row tables). */
  same?: string[];
  /** The inverse table's product strip: "men × hours = 2880". */
  strip?: { table: string; text: string; value: Q };
  /** A bridge: a copy of a cell flies into the other table. */
  carry?: { from: RatioRef; to: RatioRef };
  /** The table the camera frames (a bridge on a small board). */
  focus?: string;
  badges?: RatioBadge[];
  /** The finished sum, written in the ledger: "18 ÷ 12 = 1.50". */
  ledger?: string;
  ring?: RatioRef;
  tick?: boolean;
  ask?: RatioAsk;
}

export interface RatioStage {
  kind?: 'solve' | 'check';
  frames: RatioFrame[];
}

export interface RatioScene extends SceneBase {
  board: 'ratio';
  /** One table, or two for a bridge. */
  tables: RatioTable[];
  /** Numbers the lesson told the child before the scene: the only values written without working. */
  givens: number[];
  /** The ringed cell and its value. */
  answer: { at: RatioRef; value: Q };
  lines: RatioStage[];
}
