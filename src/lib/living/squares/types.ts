/**
 * The square and root board ('squares'): Living Maths for Grade 5 squares and roots
 * (design/living-maths/boards/square-root.md).
 *
 * One object, the square, seen a few ways (pictures):
 *   tiles    an n × n square of unit tiles (n up to 12, the lessons' own cap)
 *   strips   a square drawn as a shape, its top edge cut into parts (10 and 4; 100, 20
 *            and 5); a "round up" form draws n × (n + m) and trims the extra columns
 *   fence    a short line with only squares marked on it, and the question's number pinned
 *   digits   the last-digit card: "ends in 4", then 2 × 2 = 4 and 8 × 8 = 64
 *   grow     an old square in a soft fill, and the new pieces (a row, a column and a
 *            corner; a border; k more on two sides; the gap backwards)
 *   layers   a square coloured in L-shaped layers 1, 3, 5, ...
 *   options  the four option numbers as chips, each settled in turn
 *
 * A scene is lines of frames (one move and one spoken phrase per frame). A line may
 * write a row of working ("14 × 14 = 14 × 10 + 14 × 4") built from tokens; every number
 * says where it came from (a picture, an earlier row, a working note, the question's
 * own numbers, or a constant the rule in use declares), so the board can fly copies and
 * the truth checks (checks.ts) can follow every number back. Client-safe.
 */

import type { BaseFrame, SceneBase } from '../scene';
import type { StepAsk } from '../types';

export type SquareGoal = 'square' | 'root' | 'nearest' | 'boundary' | 'grow' | 'which' | 'rootEquation' | 'layers' | 'twoSquares' | 'rootOfSum';

/** A piece of a written row: "22", "×", "=", "or", "x". */
export interface SquareToken {
  id: string;
  text: string;
  /** num: a whole number (it must come from somewhere); op: a sign; label: a word or the letter x. */
  role: 'num' | 'op' | 'label';
}

/** A working note above a row ("22 × 20"), built from copies, that drops in as one number. */
export interface SquareNote {
  id: string;
  text: string;
  /** The sign between the copies. */
  op: '×' | '+' | '−' | '÷';
  /** The token of this row it becomes. */
  at: string;
  /** Where each copy comes from (any source, see SquareFrame.from). */
  from: string[];
}

export interface FenceMark {
  id: string;
  /** The side of the square marked: 20. */
  side: number;
  /** The square itself: 400. */
  square: number;
  /** fence: a tens square; neighbour: a square next to the pin; target: the one we land on; test: a tested root's square. */
  role: 'fence' | 'neighbour' | 'target' | 'test';
}

export type GrowHow = 'rowColumn' | 'border' | 'twoSides' | 'gap';

export type Picture =
  /** `unknown`: the side reads "√x" (and the inside "x") until a 'side' move names it. */
  | { id: string; kind: 'tiles'; side: number; cutAfter?: number; unknown?: boolean }
  | { id: string; kind: 'strips'; side: number; parts: number[]; roundUp?: number; unknown?: boolean }
  | { id: string; kind: 'fence'; pin: number; marks: FenceMark[] }
  | { id: string; kind: 'digits'; lastDigit: number; rows: Array<{ digit: number; square: number }> }
  | { id: string; kind: 'grow'; from: number; to: number; how: GrowHow; tiles: boolean }
  | { id: string; kind: 'layers'; side: number }
  | { id: string; kind: 'options'; values: number[] }
  /**
   * A tens square (20 × 20 up to 90 × 90) cut into blocks of 10 by 10, each worth 100:
   * side ÷ 10 rows of side ÷ 10 blocks. `unknown`: the side reads "?" until a 'side' move
   * names it (a tens root).
   */
  | { id: string; kind: 'blocks'; side: number; unknown?: boolean };

export type GrowPiece = 'row' | 'column' | 'corner' | 'border' | 'sides';
/** lastTwo: ends in 5 but not in 25 (a square ending in 5 always ends in 25). */
export type Verdict = 'lands' | 'gap' | 'lastDigit' | 'lastTwo';

/** What a frame does to the pictures. */
export type StageOp =
  /**
   * The picture becomes the large one; a fence that was large shrinks into the thin strip on
   * top. `from`: where the picture's own number comes from (a square's side, a fence's pin).
   */
  | { op: 'show'; picture: string; from?: string[] }
  /** Tiles (or blocks of 100) fill row by row up to `rows`. */
  | { op: 'fill'; picture: string; rows: number }
  /** The count lands on a card over the tiles (for blocks: how many blocks of 100). */
  | { op: 'count'; picture: string; text: string }
  /** The split lines are drawn. */
  | { op: 'cut'; picture: string }
  /** A strip's product lands in strip `part`. */
  | { op: 'label'; picture: string; part: number; text: string }
  /** Round up: the product of the whole n × (n + m) rectangle lands in it. */
  | { op: 'whole'; picture: string; text: string }
  /** Round up: the extra columns turn the hint colour and slide away. */
  | { op: 'trim'; picture: string }
  /** The whole square's number lands in the middle; the cut lines fade. */
  | { op: 'total'; picture: string; text: string }
  /** A fence mark is born. */
  | { op: 'mark'; picture: string; mark: string }
  /** The question's number drops onto the line. */
  | { op: 'pin'; picture: string }
  /** A hop arc from the pin to a mark, labelled with the gap. */
  | { op: 'hop'; picture: string; to: string; label: string }
  /** The pin glides along the hop and lands on its mark (the check). */
  | { op: 'land'; picture: string }
  /** A new piece of a growing square. */
  | { op: 'grow'; picture: string; piece: GrowPiece }
  /** The gap backwards: the corner tile lifts off, then the two arms lie side by side. */
  | { op: 'lift'; picture: string }
  | { op: 'split'; picture: string }
  /** An option chip gets its verdict. */
  | { op: 'verdict'; picture: string; option: number; as: Verdict }
  /** The side label of a square changes ("√x" becomes "12"). */
  | { op: 'side'; picture: string; text: string }
  /** The last-digit card lights the number's last digit. */
  | { op: 'last'; picture: string }
  /** A row of the last-digit card appears. */
  | { op: 'digit'; picture: string; row: number }
  /** A layer of the odd-number square is coloured. */
  | { op: 'layer'; picture: string; layer: number };

/** What a choice that doesn't work plays out on the board, before the turn is offered again. */
export type SquareMiss =
  /** That candidate's square lands far from the pin: 28 × 28 = 784 past 484. */
  | { kind: 'ghostSquare'; side: number; square: number }
  /** The hop goes the way we may not: up to a square when we may only take away. */
  | { kind: 'wrongWay'; to: number };

export interface SquareAsk extends StepAsk {
  /** What the board shows for a choice that doesn't work, by choice index. */
  shows?: Record<number, SquareMiss>;
}

export interface SquareFrame extends BaseFrame {
  stage?: StageOp[];
  /** Tokens of this line's row that appear now. */
  show?: string[];
  /**
   * Where a shown token comes from:
   *   'g:<key>'                 the question's own number (scene.given), already on the story card
   *   'p:<picture>.<part>'      a label on a picture: side, part<i>, label<i>, total, count, whole,
   *                             wide, extra, pin, hop, new, row<i>.digit, row<i>.square, opt<i>,
   *                             last<i>, two<i>, root<i>, layer<i>; blocks: blocks (along a side),
   *                             unit (10, a block's side), block (100, one block)
   *   'm:<picture>.<mark>.side' / '.square'   a fence mark
   *   'k:<n>'                   a constant the rule in use declares (1 for the corner, 2, 4, 10 ...)
   *   'L<line>:<token>'         a token on an earlier row (or already shown on this one)
   *   'note:<id>'               a working note, used up as it drops in
   * Signs and words need none.
   */
  from?: Record<string, string[]>;
  notes?: SquareNote[];
  /** Lit while said: sources as above, or 'pic:<picture>'. */
  lift?: string[];
  /** Ring this line's row: the answer. */
  ringRow?: boolean;
  /** Tick this line's row: a check that worked. */
  tick?: boolean;
  ask?: SquareAsk;
}

/** stage: moves on a picture only; work: a row of working; result: the answer row; check: the check row. */
export type SquareLineKind = 'stage' | 'work' | 'result' | 'check';

export interface SquareLine {
  kind: SquareLineKind;
  /** A row's text, its tokens joined by spaces. Absent on stage lines. */
  text?: string;
  tokens?: SquareToken[];
  frames: SquareFrame[];
}

/** The question's own numbers the scene starts from (each is on the story card). */
export interface SquareGiven {
  [key: string]: number | boolean | number[] | undefined;
  /** Square of n; grow: the old side. */
  n?: number;
  /** Root, nearest, boundary: the number. */
  N?: number;
  /** Nearest: add (true) or take away / left over (false). Which: "is not a square" (true). */
  add?: boolean;
  not?: boolean;
  /** Boundary: the number of digits, and least (false) or greatest (true). */
  digits?: number;
  greatest?: boolean;
  /** Root equation √x + a = b. */
  a?: number;
  b?: number;
  /** Grow: how much the side grows (twoSides), or the gap g (the gap backwards). */
  k?: number;
  g?: number;
  /** Grow: the old square, when the story gives it. */
  S?: number;
  /** Grow, gap backwards: the answer is the bigger square. */
  bigger?: boolean;
  /**
   * Two squares: the second side (the first is n), and the difference (true) or the sum.
   * A number from its square: n² + m² (or m² − n² with minus), or k + n² when k is given.
   */
  m?: number;
  minus?: boolean;
  /** Two squares, a sum: the side whose square the lesson writes first in its answer. */
  sumFirst?: number;
  /** Boundary: the digits the square must use (a digit puzzle). */
  uses?: number[];
  options?: number[];
}

export interface SquareScene extends SceneBase {
  board: 'squares';
  goal: SquareGoal;
  /** Grow: which kind. */
  how?: GrowHow;
  given: SquareGiven;
  /** Worked out by the generator; the checks work it out again their own way. */
  expect: { value: number; side?: number; square?: number };
  pictures: Picture[];
  lines: SquareLine[];
}

/** A source on a line: 'L<n>:<token>'. */
export function lineSource(s: string): { line: number; id: string } | null {
  const m = /^L(\d+):(.+)$/.exec(s);
  return m ? { line: Number(m[1]), id: m[2] } : null;
}
