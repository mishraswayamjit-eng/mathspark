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
  | { kind: 'close'; id: string; glyph: CloseGlyph }
  /** "Squared", written ² after a number, a bare letter or a closing bracket: "5²", "x²", "(3 + 2)²". */
  | { kind: 'sq'; id: string };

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
  /**
   * Integer scenes: a "which way do we hop?" turn, asked before a frame with a hop.
   * The choices are WAYS (left, then right); this is where the marker would land
   * hopping the other way, exactly ("19"). Never the ladder's value.
   */
  wrongWay?: { to: string };
}

/** The two choices of a "which way do we hop?" turn, in this order. */
export const WAYS = ['To the left', 'To the right'] as const;

/**
 * Integer scenes (V3): one hop on the number-line strip, made as the result drops into
 * the ladder. Values exact, as the board writes them: from "−6" to "3", by "+9".
 */
export interface ExprHop {
  from: string;
  to: string;
  /** The signed number of steps: "+9" (right), "−11" (left). */
  by: string;
}

export type ExprFrame = Omit<Frame, 'ask'> & {
  ask?: ExprAsk;
  /** Integer scenes: the marker hops along the strip. */
  hop?: ExprHop;
  /** Integer scenes, start line only: the marker is put on the strip at this value. */
  marker?: string;
};

/** Integer scenes (V3): the number-line strip under the ladder, ticks from min to max every `step`. */
export interface ExprNumberLine {
  min: number;
  max: number;
  step: number;
}

/** At most this many ticks on the strip (as the numberLine figure). */
export const MAX_TICKS = 40;

export interface ExprLine {
  /**
   * start: the expression as the lesson writes it (letters still in, for a substitution).
   * subst: the start line with the given values put in for the letters.
   * solve (the default): one job done on the line above.
   * regroup: like terms: the same terms, letter terms brought together in front.
   * split: integer scenes ("make zero"): the start's one number split in two so the first
   *        part takes the running value exactly to 0: "(−6) + 9" → "(−6) + 6 + 3".
   * check: undo: undoing the last step, landing back on the line before the answer;
   *        testNumber: the start line and the answer with a test value put in, worked out.
   */
  kind?: 'start' | 'subst' | 'regroup' | 'split' | 'solve' | 'check';
  text: string;
  tokens: ExprToken[];
  frames: ExprFrame[];
}

/**
 * What the keyed answer says the scene's start line is (checked by ./checks.ts, rule 14):
 *   option     the keyed option is this expression ("9 − 3 × 3", "(a + c) × b"); the
 *              lesson says which option that makes (least, greatest, equals 100);
 *   statement  the keyed option is "expression = number" and the scene shows it true;
 *   signs      the keyed signs ("+ × −") go into the boxes of `template`, in order
 *              ("10 □ 6 □ 4 □ 6 = 28"); a sign "=" takes the place of the template's "=";
 *   brackets   one pair of round brackets goes round `inner` (the keyed "(25 − 13)")
 *              in `plain` ("3 × 25 − 13 + 4");
 *   values     the keyed values (the scene's `given`) go into `equation` ("2x − 2y = 2")
 *              and make it true;
 *   side       the keyed option is an equation with letters ("5Z + 6 = 7Z − 8"); the start
 *              line is its left side, and the lesson's own ending does the right side.
 * `target`, when there is one, is the number the start line must come to.
 */
export type ExprClaim =
  | { kind: 'option'; text: string }
  | { kind: 'statement'; text: string }
  | { kind: 'signs'; template: string; signs: string[]; target?: string }
  | { kind: 'brackets'; plain: string; inner: string; target?: string }
  | { kind: 'values'; equation: string }
  | { kind: 'side'; text: string };

export interface ExprScene {
  board: 'expr';
  id: string;
  title: string;
  /** The keyed answer names the start line (rule 14). */
  claim?: ExprClaim;
  /**
   * The lesson wrote a run of single steps ("8 × 2 = 16", "16 + 9 = 25") that the scene
   * writes as one line and works out: these are the lesson's lines, in order, and each
   * solving line does exactly one of them (rule 15).
   */
  run?: string[];
  /** Letters whose values come from the others: { letter: 'c', expr: 'b − a' } (rule 16). */
  derived?: { letter: string; expr: string }[];
  /** What the expression comes to, exactly, as written on the answer line: "7.42", "13". */
  value: string;
  /** May results be negative? Only when the question itself has negative numbers. */
  negatives?: boolean;
  /**
   * Integer scenes only (V3): plus and minus of whole numbers, shown as hops on a
   * number-line strip pinned under the ladder. Negative results are allowed anywhere.
   */
  numberLine?: ExprNumberLine;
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
