/**
 * Two more scenes of the factor tree board, for divisibility questions
 * (design/living-maths/boards/divisibility-scenes.md):
 *
 *   strip  ('factors', goal 'strip') the multiples strip: counting tracks that meet at a
 *          common multiple, and a number line of multiples with hops of one step, for
 *          "the greatest three-digit multiple of 57", "the least number to add to 555",
 *          "between 40 and 60, none left over in 3s or 5s", "how many below 2009 divide
 *          by 4 and 6";
 *   sieve  ('factors', goal 'sieve') a grid of numbers crossed out rule by rule (the
 *          multiples of 2, 3, 5, 7; a clue such as "1 left over in 3s"; "does it go into
 *          2023?"), with what is left ringed, for "how many primes between 1 and 50",
 *          the odd one out, clues and divisor tests.
 *
 * Both are a picture with written rows under it. A scene is lines of frames like every
 * Living scene: a line is a picture move ('pic') or a written row. Every number on a row
 * says where it came from (a point, a cell, an earlier row, or the row's own sum), so the
 * board can fly copies and the truth checks (divChecks.ts) can follow it back.
 * Client-safe: no server imports.
 */

import type { BaseFrame, SceneBase } from '../scene';
import type { StepAsk } from '../types';
import type { RowToken } from './types';

/** A piece of a written row. `pick`: a number chosen to work with (the 20 in "57 × 20"), which needs no source. */
export interface DivToken extends RowToken {
  pick?: boolean;
}

/**
 * pic: a picture move, nothing written. work: a written row. result: the answer, ringed
 * (one per scene). check: a row that checks the answer, ticked.
 */
export type DivLineKind = 'pic' | 'work' | 'result' | 'check';

/** A rule a sieve move crosses numbers out with. */
export type SieveRule =
  /** 1 is not a prime number. */
  | { kind: 'one' }
  /** The multiples of the prime p, other than p itself. */
  | { kind: 'multiples'; p: number }
  /** Numbers that do not leave remainder r when divided by d ("1 left over in 3s"; r 0: d goes in). */
  | { kind: 'remainder'; d: number; r: number }
  /** Numbers that do not go into n exactly (a divisor test: rows of 7, 11 or 17 for 2023 diyas). */
  | { kind: 'divides'; n: number }
  /** Numbers that do not have exactly three factors (the square numbers up to 50; mixed-round3.md). */
  | { kind: 'three' };

export interface DivFrame extends BaseFrame {
  /** Tokens of this line's row that appear now. */
  show?: string[];
  /**
   * Where a shown number comes from: 'L<line>:<token>' (an earlier row, or this one), 'pt:<point>'
   * (a point's value), 'mult:<point>' (its place in the times table), 'step' (the strip's step),
   * 'track:<track>' (a track's number), 'dots:<track>' (how many dots it has), 'meet' (where the
   * tracks meet), 'cell:<cell>' (a cell's value), 'count:<grid>:<row>' (the ringed cells in one row
   * of a grid), 'kept:<grid>' (all the ringed cells in a grid), 'given' (a number the question gives),
   * 'digit:<i>:L<line>:<token>' (the i-th digit of an earlier number).
   */
  from?: Record<string, string[]>;
  /** Lit while said: 'L<line>:<token>', 'pt:<point>', 'track:<track>', 'cell:<cell>', 'row:<grid>:<row>'. */
  lift?: string[];
  ringRow?: boolean;
  tick?: boolean;
  ask?: StepAsk;

  // ── strip ──
  /** Tracks whose dots appear now. */
  dots?: string[];
  /** The column where every track has a dot lights up. */
  meet?: boolean;
  /** Points of the number line that appear now (the given marks, multiples). */
  points?: string[];
  /** Hops drawn now. */
  hops?: string[];
  /** Points marked as outside what is wanted now (struck): past 999, below 100, the edge of a range. */
  out?: string[];
  /** Points marked now as multiples of the "but not" number (3 but not 6). */
  but?: string[];

  // ── sieve ──
  /** A grid's cells appear now. */
  grid?: number;
  /** Cells crossed out now, with the rule that crosses them. */
  cross?: { rule: SieveRule; cells: string[] };
  /** Cells ringed now: what is left. */
  keep?: string[];
  /** Cells of a later grid that appear now, each made from an earlier cell (its digits reversed). */
  spawn?: string[];
}

export interface DivLine {
  kind: DivLineKind;
  /** A written row's text, its tokens joined by spaces. Absent on picture lines. */
  text?: string;
  tokens?: DivToken[];
  /** Short rows of one group may share a line on the board (the track rows, the checks). */
  group?: string;
  frames: DivFrame[];
}

// ── The multiples strip ─────────────────────────────────────────────────────────

/** One counting track: dots at step × 1, step × 2, … up to step × count (where the tracks meet). */
export interface StripTrack {
  id: string;
  step: number;
  count: number;
}

/** A point on the number line: a multiple of the scene's step, or a number the question gives. */
export interface StripPoint {
  id: string;
  value: number;
  kind: 'mult' | 'bound';
  /** mult: value = step × place. */
  place?: number;
  /** Which window of the line it sits in (0, or 1 after a break). */
  seg: number;
  /** bound: the number itself is not allowed (below 2009, between 40 and 60). */
  strict?: boolean;
}

/** A hop of one step between two neighbouring multiples. */
export interface StripHop {
  id: string;
  from: string;
  to: string;
}

export type StripShape =
  /** The greatest multiple up to a number (999), or below it (400). */
  | 'below'
  /** The smallest multiple from a number (1000). */
  | 'from'
  /** The least number to add to make a multiple. */
  | 'add'
  /** The one multiple strictly between two numbers. */
  | 'between'
  /** One short of a common multiple: each remainder is the same amount less than its divisor. */
  | 'short'
  /** How many multiples in a range (taking away the multiples of `but`). */
  | 'count'
  /**
   * The remainder of a number the lesson made (29 = 13 + 16, each leaving a given remainder):
   * count in steps up to it, then what is left over (design/living-maths/boards/mixed-round3.md).
   */
  | 'remainder';

export interface StripScene extends SceneBase {
  board: 'factors';
  goal: 'strip';
  shape: StripShape;
  /** The numbers that must all go in (one: no tracks). */
  divisors: number[];
  /** What the line counts in: the LCM of the divisors. */
  step: number;
  /** count: multiples of this are not counted (3 but not 6). */
  but?: number;
  /** below, from, add: the number the question gives. remainder: the number divided. */
  bound?: number;
  /** below: the bound itself is not allowed. */
  strict?: boolean;
  /** below: the answer must also be greater than this (between 300 and 400, as large as possible). */
  above?: number;
  /** between, count: the ends of the range as given, each with whether it is allowed itself. */
  range?: { lo: number; loIn: boolean; hi: number; hiIn: boolean };
  /** short: the remainder for each divisor, in order. remainder: the remainders the question gives. */
  remainders?: number[];
  /** remainder: the numbers the lesson picked (one for each given remainder), added to make the bound. */
  sumOf?: number[];
  /** The question wants the digit sum of the multiple found. */
  digitSum?: boolean;
  /** Numbers the question gives (a row may copy them: source 'given'). */
  givens: number[];
  tracks: StripTrack[];
  points: StripPoint[];
  hops: StripHop[];
  /** What the scene ends on. */
  answer: number;
  lines: DivLine[];
}

// ── The sieve ───────────────────────────────────────────────────────────────────

export interface SieveCell {
  id: string;
  value: number;
  /** Which grid (0; 1 for the reversed numbers). */
  grid: number;
  row: number;
  col: number;
  /** A cell of grid 1: the cell of grid 0 it reverses. */
  from?: string;
}

export interface SieveGrid {
  rows: number;
  cols: number;
  /** Digits grid: the tens down the side and the units across the top. */
  rowHeads?: string[];
  colHeads?: string[];
}

/** What grid 0 holds, so the checks can work the cells out again. */
export type SieveSource =
  /** Every whole number from lo to hi, in rows of ten by units digit (1 to 10, 11 to 20, …). */
  | { kind: 'range'; lo: number; hi: number }
  /** These numbers, in one row. */
  | { kind: 'list'; values: number[] }
  /** The multiples of step below a number, in one row (none left over in 5s, fewer than 50). */
  | { kind: 'multiples'; step: number; below: number }
  /** Two-digit numbers made of these digits: tens down the side, units across. */
  | { kind: 'digits'; digits: number[] };

export type SieveShape =
  /** How many primes. */
  | 'count'
  /** How many odd primes (all of them, less the 2). */
  | 'odd'
  /** How many even primes (only the 2s are crossed). */
  | 'even'
  /** The one number that is not prime. */
  | 'outlier'
  /** Primes made of prime digits. */
  | 'digits'
  /** Primes that are still prime with their digits reversed (a second grid). */
  | 'reverse'
  /** The one number left after the clues. */
  | 'clue'
  /** How many of these go into n. */
  | 'divides'
  /** The one that does not go into n. */
  | 'cannot'
  /** How many numbers up to a bound have exactly three factors: the square numbers, sieved. */
  | 'three';

export interface SieveScene extends SceneBase {
  board: 'factors';
  goal: 'sieve';
  shape: SieveShape;
  source: SieveSource;
  /** Clue and divisor rules the question gives, in the order they are used (after any prime moves). */
  clues: SieveRule[];
  /** The sieve for primes runs on grid 0 (count, odd, even, outlier, digits, reverse; a clue after primes). */
  primes: boolean;
  givens: number[];
  grids: SieveGrid[];
  cells: SieveCell[];
  answer: number;
  lines: DivLine[];
}

export type DivScene = StripScene | SieveScene;

export function isStripScene(scene: { goal: string }): scene is StripScene {
  return scene.goal === 'strip';
}

export function isSieveScene(scene: { goal: string }): scene is SieveScene {
  return scene.goal === 'sieve';
}

/** A row token on a line: 'L<n>:<token>'. */
export function rowSource(s: string): { line: number; id: string } | null {
  const m = /^L(\d+):(.+)$/.exec(s);
  return m ? { line: Number(m[1]), id: m[2] } : null;
}

/** The value a sieve rule keeps a number for (true: it stays). */
export function ruleKeeps(rule: SieveRule, n: number): boolean {
  switch (rule.kind) {
    case 'one': return n !== 1;
    case 'multiples': return n === rule.p || n % rule.p !== 0;
    case 'remainder': return n % rule.d === rule.r;
    case 'divides': return rule.n % n === 0;
    case 'three': {
      let c = 0;
      for (let d = 1; d <= n; d++) if (n % d === 0) c++;
      return c === 3;
    }
  }
}
