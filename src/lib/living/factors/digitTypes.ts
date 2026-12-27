/**
 * The digit-test scene of the factor tree board ('factors', goal 'digits'): Living Maths
 * for divisibility questions whose lessons use a digit rule.
 *
 * Two shapes:
 *   which    "Which number is divisible by 12?": each number in turn shows its digit
 *            tiles, then the rule is worked visibly on them (last digit for even, last two
 *            digits for 4, last three for 8, digit sum for 3 and 9, two totals for 11; for
 *            6, 12 and 18 two tests in a row). A number that passes is ringed, the others
 *            fade. The check divides the one that passed, exactly.
 *   missing  "7✻✻5 is divisible by 9, smallest digit?": the digits we can see are added,
 *            then digits are tried in order (from 0 up for the smallest, from 9 down for
 *            the largest) until the digit sum lands in the times table. The digit drops
 *            into the stars, the answer is ringed, and the check divides the whole number.
 *   nudge    "527 × 308 + ? is divisible by 5": only the last digit decides, and the last
 *            digit of the product comes from the last digits alone ("7 × 8 = 56"); count up
 *            (or down) to the next 0 or 5; the check works out the whole product, adds the
 *            number found, and divides exactly.
 *
 * A scene is lines of frames like every Living scene. Rows are written lines of tokens;
 * every number on a row says where it came from (a digit tile, an earlier token), so the
 * board can fly copies and the truth checks (digitChecks.ts) can follow it back.
 * Client-safe: no server imports.
 */

import type { BaseFrame, SceneBase } from '../scene';
import type { StepAsk } from '../types';
import type { FactorScene, RowToken } from './types';

/** A number on the board as digit tiles. */
export interface DigitNum {
  id: string;
  /** Left to right. '✻' is a hidden digit (a missing-digit pattern; every star is the same digit). */
  digits: string[];
}

export type DigitRowKind =
  /** "ends in 6 even": the last digit, even or odd. */
  | 'end'
  /** "96 = 4 × 24", "582 = 8 × 72 + 6": the last two (for 4) or three (for 8) digits, divided. */
  | 'last'
  /** "3 + 5 + 9 + 6 = 23": every digit added (a which number). */
  | 'sum'
  /** "23 = 3 × 7 + 2": a digit sum against the times table. */
  | 'fact'
  /** "5 + 5 = 10": the digits in every other place, for 11. */
  | 'alt'
  /** "10 − 10 = 0": how far apart the two totals are, for 11. */
  | 'diff'
  /** "7 + 5 = 12": the digits we can see in a missing-digit pattern. */
  | 'known'
  /** "12 + 3 + 3 = 18": a digit tried in the stars. */
  | 'try'
  /** "✻ = 3", "add 4": the answer. */
  | 'result'
  /** "7 × 8 = 56": the last digits of two numbers, multiplied (a nudge). */
  | 'unit'
  /** "6 + 4 = 10", "3 − 3 = 0": counting to the next ending the rule wants (a nudge). */
  | 'count'
  /** "527 × 308 = 162316": the whole product (a nudge's check). */
  | 'prod'
  /** "162316 + 4 = 162320": the product with the number found added or taken away (a nudge's check). */
  | 'adj'
  /** "7335 ÷ 9 = 815": the division, done exactly. */
  | 'check';

export interface DigitRow {
  id: string;
  kind: DigitRowKind;
  /** The number it works on. */
  of: string;
  /** What it tests against: 2 (end), 4 or 8 (last), 3 or 9 (sum, fact, known, try), 11 (alt, diff), the question's divisor (check). */
  by: number;
  /** alt: 0 = the 1st, 3rd, … digits; 1 = the 2nd, 4th, … */
  part?: 0 | 1;
  /** try, and the fact row after it: the digit tried. */
  digit?: number;
  tokens: RowToken[];
  /** The tokens' texts joined by spaces. */
  text: string;
}

export interface DigitFrame extends BaseFrame {
  /** Numbers whose tiles appear now. */
  numbers?: string[];
  /** From now on, this number's tiles are coloured by place (the test for 11). */
  places?: string;
  /** Rows written now (all their tokens). */
  rows?: string[];
  /**
   * Where a row token comes from, keyed 'r:<row>:<token>': 'd:<number>:<index>' (a digit
   * tile), 'r:<row>:<token>' (a token already written), 'n:<number>' (a whole number's
   * tiles), 'try:<digit>' (the digit being tried) or 'given' (the question's divisor).
   */
  from?: Record<string, string[]>;
  /** Lit while said: 'd:<number>:<index>' or 'r:<row>:<token>'. */
  lift?: string[];
  /** A number's verdict now: ringed when it passes, faded when it doesn't. */
  verdict?: { of: string; pass: boolean };
  /** The digit found drops into every star of the pattern. */
  fill?: { of: string; digit: number };
  /** Ring this row: the answer. */
  ringRow?: string;
  /** Tick this row: a check that worked. */
  tick?: string;
  ask?: StepAsk;
}

export type DigitLineKind = 'number' | 'try' | 'fill' | 'count' | 'result' | 'check';

export interface DigitLine {
  kind: DigitLineKind;
  /** The number it works on. */
  of?: string;
  frames: DigitFrame[];
}

export interface DigitScene extends SceneBase {
  board: 'factors';
  goal: 'digits';
  mode: 'which' | 'missing' | 'nudge';
  divisor: number;
  /** missing: which digit the question asks for. */
  pick?: 'smallest' | 'largest';
  /** nudge: the number found is added to the product, or taken away from it. */
  direction?: 'add' | 'take';
  numbers: DigitNum[];
  rows: DigitRow[];
  /** The value the scene ends on: the number that passes (which), the digit in the stars (missing), the number to add or take away (nudge). */
  answer: number;
  lines: DigitLine[];
}

/** Any scene the factor tree board draws. */
export type FactorBoardScene = FactorScene | DigitScene;

export function isDigitScene(scene: FactorBoardScene): scene is DigitScene {
  return scene.goal === 'digits';
}

/** The hidden digit in a pattern. */
export const STAR = '✻';

/** A row token's key: 'r:<row>:<token>'. */
export function tokenKey(row: string, token: string): string {
  return `r:${row}:${token}`;
}

export function parseTokenKey(s: string): { row: string; token: string } | null {
  const m = /^r:([^:]+):(.+)$/.exec(s);
  return m ? { row: m[1], token: m[2] } : null;
}

export function parseTileKey(s: string): { num: string; index: number } | null {
  const m = /^d:([^:]+):(\d+)$/.exec(s);
  return m ? { num: m[1], index: Number(m[2]) } : null;
}
