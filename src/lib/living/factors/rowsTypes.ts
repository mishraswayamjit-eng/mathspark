/**
 * The prime-rows scene of the factor tree board ('factors', goal 'rows'): Living Maths for
 * the HCF or LCM of three or four numbers, and of two numbers too big for the Venn (more
 * shared primes than its middle holds). It is Variant C of the board's design
 * (design/living-maths/boards/factor-tree.md, "aligned rows for three numbers"):
 *
 *   number   each number in turn breaks into its primes, smallest first; the primes land
 *            as tiles in columns, one column of slots for each prime, so equal primes sit
 *            under each other and "two 2s, not four" is a column you can see
 *   share    one move per prime column. HCF: a band across every row over the slots all
 *            the numbers fill (a prime missing from one number stays out). LCM: the row
 *            with the most of that prime gives its tiles (the tallest stack)
 *   product  copies of the picked tiles fly into "2 × 2 × 3 × 5", then "= 60"
 *            (left out when the answer is one prime on its own)
 *   result   "HCF = 60", ringed
 *   check    each number given back: HCF "60 × 3 = 180" (the 3 is what 180 has left over);
 *            LCM "6 × 12 = 72" (the 12 is what the LCM has that 6 lacks), ticked
 *
 * Every number on the board says where it came from (a tile, a token on an earlier line or
 * a working note), so the board can fly copies and the truth checks (rowsChecks.ts) can
 * follow every number back. Client-safe: no server imports.
 */

import type { BaseFrame, SceneBase } from '../scene';
import type { StepAsk } from '../types';
import type { RowNote, RowToken } from './types';

/** One prime factor of one number, as a tile in its row. */
export interface PrimeTile {
  id: string;
  /** Which number (index into `numbers`): its row. */
  of: number;
  value: number;
  /** Its slot, counted from the left across every column (columns in order, slots in order). */
  slot: number;
}

/** A column of slots for one prime: as many slots as the most of that prime in one number. */
export interface PrimeColumn {
  prime: number;
  /** The first slot of the column. */
  first: number;
  slots: number;
}

export interface RowsFrame extends BaseFrame {
  /** Numbers (row indexes) whose labels appear now. */
  numbers?: number[];
  /** Tiles that land in their row now, in this order. */
  snap?: string[];
  /** Tiles picked now: banded for an HCF, the tallest stack for an LCM. */
  pick?: string[];
  /** Tokens of this line's row that appear now. */
  show?: string[];
  /** Where a shown token comes from: 't:<tile>', 'L<line>:<token>' or 'note:<id>'. Signs and words may have none. */
  from?: Record<string, string[]>;
  /** Working notes over a token of this row, built from tiles ('t:<tile>'). */
  notes?: RowNote[];
  /** Lit while said: 't:<tile>', 'col:<prime>', 'row:<index>' or 'L<line>:<token>'. */
  lift?: string[];
  /** Ring this line's row: the answer. */
  ringRow?: boolean;
  /** Tick this line's row: a check that worked. */
  tick?: boolean;
  ask?: StepAsk;
}

export type RowsLineKind = 'number' | 'share' | 'product' | 'result' | 'check';

export interface RowsLine {
  kind: RowsLineKind;
  /** number: which number breaks into primes. check: which number it gives back. */
  of?: number;
  /** A written row's text, its tokens joined by spaces. Absent on number and share lines. */
  text?: string;
  tokens?: RowToken[];
  frames: RowsFrame[];
}

export interface RowsScene extends SceneBase {
  board: 'factors';
  goal: 'rows';
  want: 'hcf' | 'lcm';
  /** Two to four different whole numbers, in the lesson's order. */
  numbers: number[];
  /** By Euclid, folded over the numbers, never from the tiles: the checks compare the two routes. */
  expect: { hcf: number; lcm: number; value: number };
  columns: PrimeColumn[];
  tiles: PrimeTile[];
  lines: RowsLine[];
}

/** A tile source: 't:<tile>'. */
export function tileSource(s: string): string | null {
  return s.startsWith('t:') ? s.slice(2) : null;
}
