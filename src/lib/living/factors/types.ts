/**
 * The factor tree and Venn board ('factors'): Living Maths for HCF and LCM.
 *
 * A scene is stages ("lines") played in a fixed order, each a list of frames
 * (one move and one spoken phrase per frame):
 *
 *   tree     the first number grows its factor tree, smallest prime first, one split
 *            per frame; primes get a ring           (the first frame also shows both roots)
 *   primes   its prime line, "56 = 2 × 2 × 2 × 7", built from copies of the leaves
 *   tree     the same for the second number
 *   primes   its prime line
 *   venn     two circles; a prime both numbers have goes in the middle (one copy from
 *            each line meet there), the rest stay on their own side
 *   product  the primes that make the answer, multiplied: "2 × 2 × 2 = 8"
 *            (the middle for an HCF, everything for an LCM; left out when the answer
 *            is one prime on its own)
 *   result   "HCF = 8", ringed
 *   check    each number given back from the circles: "8 × 7 = 56", ticked
 *
 * Every number on the board says where it came from (a tree node, a chip in the
 * Venn, a token on an earlier line or a working note), so the board can fly copies
 * and the truth checks (checks.ts) can follow every number back to the trees.
 * Client-safe: no server imports.
 */

import type { BaseFrame, SceneBase } from '../scene';
import type { StepAsk } from '../types';

/** Which number: the first (indigo, left circle) or the second (teal, right circle). */
export type Side = 0 | 1;

export type FactorGoal = 'hcf' | 'lcm';

export interface TreeNode {
  id: string;
  value: number;
  of: Side;
  /** The node it was split from. Absent: the tree's root (the number itself). */
  parent?: string;
  /** prime: split off as the smallest prime; rest: what is left to split. */
  kind: 'root' | 'prime' | 'rest';
  /** True when the value is prime: a leaf, and it gets a ring. */
  prime: boolean;
}

export type Region = 'left' | 'both' | 'right';

/** A prime in the Venn diagram. */
export interface Chip {
  id: string;
  value: number;
  region: Region;
  /**
   * The prime-line tokens it is a copy of ('L<line>:<token>'): one for a side region,
   * one from each number's line for the middle (the pair that meets there).
   */
  from: string[];
}

/** A piece of a written line: "56", "=", "2", "×", "HCF". */
export interface RowToken {
  id: string;
  text: string;
  /** num: a number (it must come from somewhere); op: a sign; label: a word. */
  role: 'num' | 'op' | 'label';
}

/** A working note written above a row ("2 × 3"), built from chips, that drops in as one number. */
export interface RowNote {
  id: string;
  text: string;
  /** The token of this row it becomes. */
  at: string;
  /** The chips it is built from ('c:<chip>'). */
  from: string[];
}

/** What a choice that doesn't work plays out on the board, before the turn is offered again. */
export type FactorMiss =
  /** One prime too many in the middle: that circle now holds `makes`, which is not its number. */
  | { kind: 'overlapExtra'; circle: Side; prime: number; makes: number }
  /** Only the middle for an LCM: both circles stick out of it. */
  | { kind: 'middleOnly' };

export interface FactorAsk extends StepAsk {
  /** What the board shows for a choice that doesn't work, by choice index. */
  shows?: Record<number, FactorMiss>;
}

export interface FactorFrame extends BaseFrame {
  /** Tree nodes born now (both children of one split, or the roots). */
  grow?: string[];
  /** Tree nodes ringed now (primes). */
  ring?: string[];
  /** The two Venn circles are drawn now. */
  circles?: boolean;
  /** Chips that land in the Venn now (copies fly in from their prime lines). */
  place?: string[];
  /** Tokens of this line's row that appear now. */
  show?: string[];
  /**
   * Where a shown token comes from: 'n:<node>', 'c:<chip>', 'L<line>:<token>' (an earlier
   * line, or a token already shown on this one) or 'note:<id>'. Signs and words may have none.
   */
  from?: Record<string, string[]>;
  notes?: RowNote[];
  /** Lit while said: 'n:<node>', 'c:<chip>', 'L<line>:<token>' or 'region:<left|both|right>'. */
  lift?: string[];
  /** Ring this line's row: the answer. */
  ringRow?: boolean;
  /** Tick this line's row: a check that worked. */
  tick?: boolean;
  ask?: FactorAsk;
}

export type FactorLineKind = 'tree' | 'primes' | 'venn' | 'product' | 'result' | 'check';

export interface FactorLine {
  kind: FactorLineKind;
  /** tree, primes: which number. check: which number it gives back. */
  of?: Side;
  /** A row's text, its tokens joined by spaces. Absent on tree and venn lines. */
  text?: string;
  tokens?: RowToken[];
  frames: FactorFrame[];
}

export interface FactorScene extends SceneBase {
  board: 'factors';
  goal: FactorGoal;
  numbers: [number, number];
  /** By Euclid, never from the trees: the checks compare the two routes. */
  expect: { hcf: number; lcm: number; value: number };
  nodes: TreeNode[];
  chips: Chip[];
  lines: FactorLine[];
}

/** A source on a line: 'L<n>:<token>'. */
export function lineSource(s: string): { line: number; id: string } | null {
  const m = /^L(\d+):(.+)$/.exec(s);
  return m ? { line: Number(m[1]), id: m[2] } : null;
}
