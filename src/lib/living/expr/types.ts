/**
 * The expressions board ('expr'): an expression simplified down the page, one
 * operation per line, the way a teacher writes it ("the equals ladder").
 *
 *   72 ÷ 6 × 3 − [15 − {9 − (7 − 2 × 2)}]
 * = 72 ÷ 6 × 3 − [15 − {9 − (7 − 4)}]
 * = …
 * = 27
 *
 * Each new line starts with "=" in a margin column. The job the order of
 * operations picks lights up; copies of its two numbers and its sign make a
 * working note above the place its result will take; the note drops in as the
 * result; everything else comes straight down. When a bracket holds a single
 * number, the bracket is crossed out on the line above. The last result is
 * ringed, then checked by undoing the last step.
 *
 * Moves reuse the equations board's frame vocabulary (src/lib/living/flow.ts:
 * show, from, notes, strike, lift, focus, ring, tick). The truth rules are in
 * ./checks.ts. Nothing here grades a child or touches XP or mastery.
 * Client-safe: no server imports.
 */

import type { Frame } from '../flow';
import type { StepAsk } from '../types';

export type ExprOp = '+' | '−' | '×' | '÷';
export type OpenGlyph = '(' | '[' | '{';
export type CloseGlyph = ')' | ']' | '}';

export type ExprToken =
  /** A number as written: "4.2", "12", "−6" at the start of a line, "(−6)" after a sign. */
  | { kind: 'num'; id: string; text: string }
  /** A number times a letter, as written: "2x" (coef "2"), "1y" (coef "1"), "x" (coef ""). */
  | { kind: 'var'; id: string; coef: string; letter: string }
  | { kind: 'op'; id: string; op: ExprOp }
  | { kind: 'open'; id: string; glyph: OpenGlyph }
  | { kind: 'close'; id: string; glyph: CloseGlyph };

/** What a choice that doesn't work would do on the board. */
export interface ExprTrap {
  /** The operand, sign and operand on the line above that this choice would take. */
  takes: [string, string, string];
  /** The line that move would make. */
  text: string;
  /** What the whole expression would come to that way, exactly; never the scene's value. */
  value: string;
}

export interface ExprAsk extends StepAsk {
  /** By choice index: what each choice that doesn't work would take. */
  traps?: Record<number, ExprTrap>;
}

export type ExprFrame = Omit<Frame, 'ask'> & { ask?: ExprAsk };

export interface ExprLine {
  /**
   * start: the expression as the lesson writes it (letters still in, for a substitution).
   * subst: the start line with the given values put in for the letters.
   * solve (the default): one job done on the line above.
   * regroup: like terms: the same terms, letter terms brought together in front.
   * check: undo: undoing the last step, landing back on the line before the answer;
   *        testNumber: the start line and the answer with a test value put in, worked out.
   */
  kind?: 'start' | 'subst' | 'regroup' | 'solve' | 'check';
  text: string;
  tokens: ExprToken[];
  frames: ExprFrame[];
}

export interface ExprScene {
  board: 'expr';
  id: string;
  title: string;
  /** What the expression comes to, exactly, as written on the answer line: "7.42", "13". */
  value: string;
  /** May results be negative? Only when the question itself has negative numbers. */
  negatives?: boolean;
  /** The values put in for the letters (the "x = 7" card). */
  given?: { letter: string; value: string }[];
  /**
   * undo: a number, checked by undoing the last step.
   * testNumber: like terms collected ("14x + 4"), checked by putting a test value in for
   * the letter in the start line and in the answer: both come to the same number.
   */
  check: 'undo' | 'testNumber';
  /** testNumber: the letter and the value tried. */
  test?: { letter: string; value: string };
  lines: ExprLine[];
}
