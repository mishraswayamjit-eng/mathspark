/**
 * The sequence strip board ('sequence'): Living Maths for number patterns
 * (design/living-maths/boards/sequence-strip.md).
 *
 * The terms sit in boxes on one strip, left to right. Between two neighbours an arc
 * carries the rule ("+4", "−42", "×2", "÷10"). A term we do not know is a dashed "?"
 * box. For a far-away term the strip is squeezed: the boxes we can see, a dotted run,
 * the target box, and one long arc over the run ("11 jumps of +4"). For a sum, rainbows
 * join the first and last boxes, then the second and second last. Under the strip the
 * working is written down the page, and every number in it says where it came from (a
 * box, an arc, a tag, the run, a rainbow, an earlier row), so the board can fly copies
 * and the truth checks (checks.ts) can follow every number back.
 *
 * Six modes:
 *   fill     next or missing terms (add or multiply rule)
 *   growing  the jumps grow (or shrink) by the same step: a jumps row under the strip
 *   far      a far-away term of an add rule: squeezed strip, count the jumps
 *   sum      the total of an add sequence (or the first n natural, even or odd numbers):
 *            pair the ends
 *   odd      the one number that spoils the pattern
 *   middle   consecutive numbers from their average (odd count): the middle box first
 *   built    each term is made from one or two simple rows that sit under its box (number
 *            round three, design/living-maths/boards/number-round3.md): a number times itself
 *            (or times itself twice), a top over a bottom, a digit written so many times
 *
 * Client-safe: no server imports.
 */

import type { BaseFrame, SceneBase } from '../scene';
import type { StepAsk } from '../types';
import type { Q } from '../build/rational';

export type SeqMode = 'fill' | 'growing' | 'far' | 'sum' | 'odd' | 'middle' | 'built';

/** Even or odd numbers counted back (or on) from a number: the 1st is the nearest one. */
export interface SeqCounted {
  from: number;
  kind: 'even' | 'odd';
  dir: 'before' | 'after';
}
export type SeqOp = '+' | '−' | '×' | '÷';

/**
 * Steps from a start the question writes with a letter ("(f − 9) is even: the 25th odd number
 * after it", number round three): the strip holds how far each number is from the start, the
 * 1st of the other kind 1 away and each next one 2 further, so the far term is how far the asked
 * number is. The lesson's own ending puts it back on the start.
 */
export interface SeqOffsets {
  /** As the question writes it: "(f − 9)". */
  start: string;
  /** As it is said: "f minus 9". */
  startSaid: string;
  /** What the start is. */
  startKind: 'even' | 'odd';
  /** What is counted, and which way. */
  kind: 'even' | 'odd';
  dir: 'before' | 'after';
}

export interface SeqRule {
  /**
   * primes (number round three, growing mode only): the jumps are the prime numbers in order,
   * from the first jump; each next jump is the next prime ("2, 3, 5, 7, so 11, 13, 17").
   */
  kind: 'add' | 'multiply' | 'growing' | 'built' | 'primes';
  /** add: the jump d (signed); multiply: the ratio r; growing and primes: the first jump (signed); built: 0 (the rows carry the rule). */
  step: Q;
  /** growing only: how much each jump changes by (signed, never 0). */
  second?: Q;
}

/** One box on the strip. */
export interface SeqBox {
  id: string;
  /** Its place in the sequence (12 for "the 12th term"). */
  pos: number;
  value: Q;
  /** As printed: a given box keeps the question's print ("2/4", "0.001"); a filled box is printed by the board. */
  text: string;
  /** False: a dashed "?" box that the scene fills. */
  given: boolean;
  role?: 'answer' | 'odd' | 'middle';
}

/** An arc between two neighbouring boxes (tier 1), or between two jumps-row chips (tier 2). */
export interface SeqArc {
  id: string;
  from: string;
  to: string;
  op: SeqOp;
  /** The amount, always positive: the op carries the direction. */
  by: Q;
  /** "+4", "−42", "×2", "÷10", "+1/2". */
  text: string;
  tier: 1 | 2;
  /** Odd mode: false for an arc that breaks the rule (drawn in the retry tone). */
  fits: boolean;
  /** Odd mode: the arc joins the fixed value written above the struck box, not the box's own number. */
  fixed?: boolean;
}

/**
 * A jumps-row chip (growing): a copy of a tier-1 arc's amount, or the next jump worked out from
 * the one before. Built mode: a row value sitting under its box (`under`, in row `row`), read off
 * a given box, or worked out from the chip before it in its row.
 */
export interface SeqChip {
  id: string;
  /** Built mode: the box it sits under. */
  under?: string;
  /** Built mode: which row (0 the first, 1 the second). */
  row?: number;
  /** The tier-1 arc it copies. */
  arc?: string;
  /** The chip before it, when it is worked out (its tier-2 arc joins the two). */
  prev?: string;
  value: Q;
  text: string;
}

/** The squeezed part of a strip: a dotted run and one long arc over it. */
export interface SeqRun {
  id: string;
  /** The box we count from. */
  from: string;
  /** The target box. */
  to: string;
  jumps: number;
  /** One jump, as its arc says it: "+4", "−42". */
  each: string;
  /** The long arc's label once the jumps are multiplied out: "+44". */
  total: string;
}

/** A rainbow joining two boxes for a sum. */
export interface SeqPair {
  id: string;
  a: string;
  b: string;
  sum: Q;
  text: string;
}

/**
 * A piece of a written row.
 *   num    a number: it comes from something on the board (or, after "=", from the row itself);
 *   op     a sign or a bracket;
 *   const  a fixed number of the method, 1 or 2 (the 1 in "n − 1", the 2 in "÷ 2"); comes from nothing.
 */
export interface RowToken {
  id: string;
  text: string;
  role: 'num' | 'op' | 'const';
}

/** What a choice that does not work plays out on the board, before the turn is offered again. */
export type SeqMiss =
  /** A jump that misses: from a box, "+15" lands on 49, and 49 is not the next box. */
  | { kind: 'ghostJump'; from: string; next: string; text: string; lands: string }
  /** One jump too many: from the start box, k jumps lands on a further place. */
  | { kind: 'overshoot'; jumps: number; tag: string; value: string };

export interface SeqAsk extends StepAsk {
  shows?: Record<number, SeqMiss>;
}

export interface SeqFrame extends BaseFrame {
  /** Boxes that appear now (the strip's first frame: the given boxes and the dashed "?" boxes). */
  boxes?: string[];
  /** Tags under boxes ("1st", "12th") that appear now. */
  tags?: string[];
  /** Arcs drawn now (a pen stroke), with their labels. */
  arcs?: string[];
  /** Where an arc's label comes from ('L<line>:<token>' or 'q:jump'); without one it is read off its two boxes. */
  arcFrom?: Record<string, string[]>;
  /** Jumps-row chips that drop now. */
  chips?: string[];
  /** The squeezed run opens (dotted run, the long arc labelled "? jumps"). */
  run?: boolean;
  /** The long arc's label becomes "k jumps of +d", or its total "+44". */
  runLabel?: 'count' | 'total';
  /** "?" boxes get their numbers, flying from these sources. */
  fill?: Array<{ box: string; from: string[] }>;
  /** Rainbows drawn now. */
  pairs?: string[];
  /** Faint rainbows for "and so on, working inwards" appear. */
  faint?: boolean;
  /** Odd mode: the box struck through now. */
  strike?: string;
  /** Odd mode: the rule's value written above the struck box. */
  fix?: { box: string; text: string; from: string[] };
  /** Tokens of this line's row that appear now. */
  show?: string[];
  /** Where each shown number comes from (see SOURCES in checks.ts). */
  from?: Record<string, string[]>;
  /** Lit while said: 'b:<box>', 'a:<arc>', 'c:<chip>', 'p:<pair>', 'run', 'tag:<box>', 'L<line>:<token>'. */
  lift?: string[];
  /** Boxes that get the answer ring now. */
  ringBoxes?: string[];
  /** Ring this line's row: the answer. */
  ringRow?: boolean;
  /** Tick this line's row (or, on a growing scene's check, the jumps row). */
  tick?: boolean;
  ask?: SeqAsk;
}

export type SeqLineKind =
  | 'strip'     // the strip appears
  | 'rule'      // arcs (and, growing, chips) drawn, no row
  | 'diff'      // "51 − 34 = 17", "1 × 3 = 3"
  | 'count'     // "12 − 1 = 11", "50 − 5 = 45", "45 ÷ 3 = 15", "15 + 1 = 16", "(15 − 1) ÷ 2 = 7"
  | 'multiply'  // "11 × 4 = 44", "7 × 52 = 364"
  | 'fill'      // a row that fills a box: "68 + 17 = 85", "15 + 44 = 59"
  | 'pair'      // "5 + 47 = 52", with its rainbow
  | 'middle'    // "52 ÷ 2 = 26"
  | 'result'    // the answer, ringed
  | 'mark'      // a move with no row: the odd box struck, the answer boxes ringed
  | 'check';    // ticked

export interface SeqLine {
  kind: SeqLineKind;
  /** A row's text, its tokens joined by spaces. Absent on lines with no row. */
  text?: string;
  tokens?: RowToken[];
  frames: SeqFrame[];
}

/**
 * Built mode: how each term is made from its rows. square: base × base; cube: base × base × base;
 * frac: top / bottom, printed unsimplified ("8/4"); repdigit: a digit written count times.
 * Each row goes up (or down) by the same step, from its value at place 1.
 */
export interface SeqBuilt {
  maker: 'square' | 'cube' | 'frac' | 'repdigit';
  rows: Array<{ first: Q; step: Q }>;
}

export interface SequenceScene extends SceneBase {
  board: 'sequence';
  mode: SeqMode;
  rule: SeqRule;
  /** Every term the question prints, by place, exactly as printed. */
  given: Array<{ pos: number; text: string }>;
  /** A jump, an average or a total stated in words by the question ('q:jump', 'q:average', 'q:sum'). */
  stated?: { jump?: Q; average?: Q; sum?: Q };
  /** Fraction or decimal print for the boxes the board fills. */
  print: 'whole' | 'frac' | 'dec';
  boxes: SeqBox[];
  arcs: SeqArc[];
  chips: SeqChip[];
  run?: SeqRun;
  pairs: SeqPair[];
  /** Box ids for the tags shown at some point ("1st", "12th"). */
  tagged: string[];
  /** sum: how many terms; middle: how many consecutive numbers. */
  count?: number;
  /** sum of the first n natural, even or odd numbers. */
  firstN?: 'natural' | 'even' | 'odd';
  /** middle: which end is asked. */
  pick?: 'smallest' | 'largest';
  /** middle, round three: the place asked for ("the fourth"), when the question asks a place, not an end. */
  place?: number;
  /**
   * far, counted from a number (gr5_mixed, round three): the strip is the even or odd numbers
   * before (or after) `from`, the 1st being the nearest one ("the 23rd even number before 105").
   */
  counted?: SeqCounted;
  /** far, steps from a start written with a letter (number round three). */
  offsets?: SeqOffsets;
  /** built: how each term is made from its rows. */
  built?: SeqBuilt;
  /** By the independent route (closed form, or adding every term), never from the frames. */
  expect: { values: Q[]; printed: string[] };
  /** What the question asks: the boxes in order, a total, the odd box, an end. */
  goal: { kind: 'terms' | 'sum' | 'odd' | 'end'; boxes: string[] };
  lines: SeqLine[];
}

/** A source on a line: 'L<n>:<token>'. */
export function lineSource(s: string): { line: number; id: string } | null {
  const m = /^L(\d+):(.+)$/.exec(s);
  return m ? { line: Number(m[1]), id: m[2] } : null;
}
