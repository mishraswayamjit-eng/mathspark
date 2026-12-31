/**
 * The fractions board ('fractions'): Living Maths as a fraction wall that grows down
 * the page (design/living-maths/boards/fractions.md, option B).
 *
 * Each line is a row. A picture row has a symbol on the left (one fraction or one
 * number) and a picture on the right: a bar cut into equal pieces, or a bar of
 * counters shared into equal groups. Every whole is the same width and starts at
 * the same left edge, so lining up IS the comparison. A new row is made from an
 * earlier one by one move (copy down, cut, glue, gather pieces, take away, share
 * into groups, pick groups); earlier rows stay on the board, faded. Symbol rows
 * are written across the whole width ("3/4 of 36 = 27"), for the answer and the check.
 *
 * The maths is checked by src/lib/living/fractions/checks.ts (every picture worth
 * what its symbol says, every move keeping the amount, every written line true,
 * the answer ringed equal to the keyed answer). Client-safe: no server imports.
 * Nothing here grades a child or touches XP or mastery.
 */

import type { BaseFrame, SceneBase } from '../scene';
import type { StepAsk } from '../types';

/** A fraction as written (not reduced). */
export interface Frac {
  n: number;
  d: number;
}

/** One symbol of a written line. */
export type SymToken =
  | { kind: 'frac'; n: number; d: number }
  | { kind: 'num'; v: number }
  /**
   * A mixed number, as written: "3 6/17" (Grade 4). `op` is never set: it only keeps older code
   * that reads `t.op` once the other kinds are ruled out compiling.
   */
  | { kind: 'mixed'; w: number; n: number; d: number; op?: undefined }
  | { kind: 'op'; op: '+' | '−' | '=' | '>' | '<' | '×' | '÷' | 'of' }
  /** The question's own unknown, written as it names it ("n", "C"): its value comes from the question. */
  | { kind: 'name'; name: string };

/** What a run of pieces stands for. Unshaded pieces have no run. */
export type PieceInk =
  | 'a'      // the part we want (action, indigo)
  | 'b'      // the second fraction (strong, teal)
  | 'taken'; // taken or given away (star, yellow)

/** Shaded pieces (or, for counters, whole groups) with one identity, left to right. */
export interface Run {
  id: string;
  count: number;
  ink: PieceInk;
}

/** A bar of equal pieces. Runs fill pieces from the left, flowing into the second whole. */
export interface BarPicture {
  kind: 'bar';
  /** Pieces in one whole, 1 to 48. */
  parts: number;
  /** One whole, or two stacked (a sum over 1). */
  wholes: 1 | 2;
  runs: Run[];
}

/** A bar of counters, as one long bar (groups 1) or shared into equal groups. */
export interface GroupPicture {
  kind: 'groups';
  total: number;
  /** 1 (one long bar) or the bottom number. Divides `total`. */
  groups: number;
  /** Groups shaded, counted in whole groups. */
  runs: Run[];
  /** counters: dots (total up to 60). numbers: each group shows how many it holds (big sets). */
  show: 'counters' | 'numbers';
  /** Under the first bar: "36", "24 marbles". */
  brace?: string;
  /**
   * What the row's symbol counts: every counter ('all'), one group ('group'), the
   * groups given away ('taken') or the shaded groups that are not given away ('shaded');
   * for a whole found from a part, the groups of one colour only ('a' or 'b').
   */
  counts: 'all' | 'group' | 'taken' | 'shaded' | 'a' | 'b';
  /**
   * A whole not worked out yet (a whole found from a part): each group shows "?" until a
   * `count` move shares the known amount out. Only with show 'numbers'.
   */
  hide?: true;
}

export type Picture = BarPicture | GroupPicture;

/** How a row's picture came to be. Checked: every move keeps the amount it should. */
export type Move =
  /** A first row, drawn from the question. */
  | { kind: 'draw' }
  /** A copy of an earlier row's picture comes down unchanged. */
  | { kind: 'down'; from: number }
  /** An earlier row's bar, every piece cut into `by`. */
  | { kind: 'cut'; from: number; by: number }
  /** An earlier row's bar, every `by` pieces glued into one (the shading may become one colour). */
  | { kind: 'join'; from: number; by: number }
  /** Copies of runs on earlier rows fly into this row, after what it holds already. */
  | { kind: 'gather'; from: Array<{ line: number; run: string }> }
  /** On this row: the last `count` shaded pieces are taken away (turn yellow). */
  | { kind: 'take'; count: number }
  /** On this row: the taken pieces go. */
  | { kind: 'drop' }
  /** An earlier row's long bar of counters slides into equal groups. */
  | { kind: 'group'; from: number; groups: number }
  /** Groups are coloured: on this row's picture, or a copy of an earlier row's (`from`). */
  | { kind: 'pick'; from?: number }
  /**
   * A copy of an earlier row's counters, the same groups and colours, counted another way
   * (one group, one colour, all of them); hidden numbers may come out, never go back.
   */
  | { kind: 'count'; from: number };

/**
 * A working note above a row's symbol: what it is worked out from. "2 + 6" over "10"
 * is 8/10; "36 ÷ 4" is 9. Checked equal to the symbol, exactly.
 */
export interface Note {
  top: string;
  bottom?: string;
}

/** What a choice that doesn't work draws for a moment: a ghost bar beside a real row. */
export interface Breakage {
  /** The row it is compared with (the ghost's line up). */
  against: number;
  picture: BarPicture;
  /** The ghost's symbol. */
  sym: SymToken[];
  /** How the ghost compares with `against`: checked. */
  claim: 'shorter' | 'same' | 'longer';
}

export interface FracAsk extends StepAsk {
  /** By choice index: what that choice would draw. */
  breaks?: Record<number, Breakage>;
}

export interface FracFrame extends BaseFrame {
  say: string;
  ask?: FracAsk;
  /** This row's picture after the frame (absent: unchanged). Comes with `move`. */
  picture?: Picture;
  move?: Move;
  /** This row's symbol (or, for a symbol row, the whole line) is written now. */
  showSym?: boolean;
  /** This row's working note is written now (it stays, faded with its row). */
  showNote?: boolean;
  /** A plumb line from the end of the first row's shading down through the second. */
  lineUp?: { rows: [number, number]; claim: 'same' | 'greater' };
  /** Runs that light up while this is said: [line, run id]. */
  glow?: Array<[number, string]>;
  /** Ring the answer (an answer row). */
  ring?: boolean;
  /** Tick the check (a check row). */
  tick?: boolean;
}

export interface FracLine {
  /**
   * picture: a symbol and a picture. statement: a true line written across the row
   * ("6/8 > 2/8"). answer: the answer written out across the row, ringed. check: a
   * line that checks it, ticked.
   */
  kind: 'picture' | 'statement' | 'answer' | 'check';
  /** The symbol cell (picture row) or the whole line (answer, check). */
  tokens: SymToken[];
  /** The line written out, as the tests check it ("3/4 of 36 = 27"). */
  text: string;
  /** Picture row: the working note over the symbol. */
  note?: Note;
  /** Answer row: the token ringed, and whether only its top is ("5/7 = 25/35", key 25). */
  ringAt?: { token: number; top?: boolean; bottom?: boolean };
  frames: FracFrame[];
}

export type FracShape =
  | 'add' | 'subtract' | 'compare' | 'equivalent' | 'ofAmount' | 'setLeft'
  | 'equalTo' | 'lowest' | 'whole' | 'missingBottom' | 'missingTop' | 'repeat' | 'between' | 'midpoint';

/** A part of a whole the question names: "Library 3/7" is { label: 'Library', n: 3 } of 7. */
export interface NamedPart {
  label: string;
  n: number;
}

/** What a whole-from-a-part question asks for, once one part is known. */
export type WholeAsk =
  /** The whole ("What is the total capacity?"). */
  | { kind: 'whole' }
  /** The whole shared by a number ("half of the same number"). */
  | { kind: 'divide'; by: number }
  /** A fraction of the whole ("2/3 full = ?"). */
  | { kind: 'of'; f: Frac }
  /** Some of the named parts together ("Sunflowers + marigolds"): their indexes in `shown`. */
  | { kind: 'parts'; of: number[] }
  /** A fraction of the named parts ("3/8 of the adults"). */
  | { kind: 'ofParts'; of: number[]; f: Frac };

/** The question as the scene states it, so the checks can work the answer out again. */
export type FracQuestion =
  | { shape: 'add' | 'subtract'; x: Frac; y: Frac }
  | { shape: 'compare'; x: Frac; y: Frac }
  | { shape: 'equivalent'; x: Frac; d: number }
  /** `item`: what is counted, when the question names it ("3/5 of 25 sweets"). */
  | { shape: 'ofAmount'; x: Frac; total: number; item?: string }
  | { shape: 'setLeft'; x: Frac; total: number; item: string; who: string }
  /** "Which is equal to 36/54?": the one option worth the same. */
  | { shape: 'equalTo'; x: Frac; options: Frac[] }
  /** "Lowest form of 187/136 = ?". */
  | { shape: 'lowest'; x: Frac }
  /**
   * A whole cut into `d` equal parts, some named (`shown`); `known` parts together are worth
   * `value` (the rest when `rest`, else the named fraction itself). Then `ask`.
   */
  | { shape: 'whole'; d: number; shown: NamedPart[]; known: { n: number; value: number; rest: boolean }; ask: WholeAsk }
  /** "7/n + 2/n = 1": tops over one unknown bottom `n`, adding up to `total` wholes. */
  | { shape: 'missingBottom'; tops: number[]; total: number }
  /** "6 + n/8 = 7 3/8": `whole` and n/`d` make the mixed number `to`. */
  | { shape: 'missingTop'; whole: number; d: number; to: { whole: number; n: number } }
  /** "1/11 + 1/11 + 1/11 = ?/33": `times` lots of x, as a top over `d`. */
  | { shape: 'repeat'; x: Frac; times: number; d: number }
  /** "Greater than 1/3 but less than 7/8?": the one option between. */
  | { shape: 'between'; lo: Frac; hi: Frac; options: Frac[] }
  /** "A = 1/5, B = 1/3, C is halfway. C = ?": the fraction halfway, called `name`. */
  | { shape: 'midpoint'; a: Frac; b: Frac; name: string }
  /** "Equivalent to 3/5. Top + bottom = 72": the equal fraction whose top and bottom make `total`; `ask` names the number wanted. */
  | { shape: 'partsTotal'; x: Frac; total: number; ask: 'top' | 'bottom' }
  /** "Greatest? 19/21, 11/15, 23/32, 9/8": the greatest or smallest of the choices. */
  | { shape: 'extreme'; pick: 'greatest' | 'smallest'; options: Frac[] }
  /** "3/4, 5/6, 4/5. Greatest − smallest = ?". */
  | { shape: 'spread'; options: Frac[] }
  /** "12/52 = y/13 = m/39", then "m − y": two unknown tops in a chain of equal fractions. */
  | { shape: 'chainPair'; x: Frac; slots: Array<{ name: string; d: number }>; ask: { minus: [string, string] } }
  /** "15 7/17 + 10 □/17 + 7 □/17 + □/17 = 34": one number `n` in every box (null tops). */
  | { shape: 'boxes'; d: number; parts: Array<{ whole: number; n: number | null }>; total: number }
  /**
   * "57/17 = ?" as a mixed number (Grade 4). `story`: the slices of a cake the lesson counts
   * ("47 slices, 6 slices in each cake": 47/6 cakes).
   */
  | { shape: 'toMixed'; x: Frac; story?: { item: string; whole: string } }
  /**
   * A mixed number (or a whole number, `n` 0) as one fraction over `d` (Grade 4): "3 2/5 = ?/5"
   * and "4 = ?/3" ask for the fraction; "?/19 = 6 15/19" asks for its top.
   */
  | { shape: 'toImproper'; whole: number; n: number; d: number; ask: 'fraction' | 'top' }
  /** "What fraction is it?" of a part of a whole the question describes, in its lowest form (Grade 4). */
  | { shape: 'partOf'; how: PartHow };

/**
 * How a part and its whole come from the question (worked out again by the checks):
 *   day    `hours` of a day (24 hours): "8 hours = what fraction of a day?";
 *   time   `h` hours `m` minutes out of `of` hours, both in minutes;
 *   left   what is still to come: `all` in all, `done` already ("50 overs in all, 35 bowled");
 *   count  the letters in a row that are `want` ("R R B G R B ...", the blue beads, B).
 */
export type PartHow =
  | { kind: 'day'; hours: number }
  | { kind: 'time'; h: number; m: number; of: number }
  | { kind: 'left'; all: number; done: number; item: string; doneWord: string }
  | { kind: 'count'; letters: string[]; want: string; item: string; colour: string };

export interface FractionsScene extends SceneBase {
  board: 'fractions';
  id: string;
  title: string;
  question: FracQuestion;
  /** The keyed option's text, as the ring must show it, and its value. */
  answer: { keyed: string; value: Frac };
  lines: FracLine[];
}
