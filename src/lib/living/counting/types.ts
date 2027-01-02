/**
 * The counting boxes board ('counting'): Living Maths for counting questions (Grade 5
 * `gr5_counting`). Design: design/living-maths/boards/counting-boxes.md.
 *
 * Five shapes share the board, and a scene uses one picture at a time:
 *
 *   range     how many odd, even or multiples of k between two bounds: a strip with two posts,
 *             the first and last term marked, the jumps drawn, the count found as jumps + 1
 *             after a tiny fence-post example; checked by runs of ten, the times table, or a list
 *   slots     how many n-digit numbers with a property, or formed from given digits each used
 *             once: one box per place, the digits each may hold dropped under it, the number of
 *             choices written in it, then multiplied; checked by the whole run halved, one group
 *             listed, or every number listed
 *   pages     how many digits number the pages of a book: the pages cut into 1-, 2- and 3-digit
 *             bands, pages × digits per band, then added; checked by adding the pages
 *   hunt      how many times a digit is written in the primes: the numbers with the digit in
 *             the units place, those that are not prime struck out, then the tens place; added
 *   greatest  the greatest (odd) number from given digits: the pool and the boxes, the biggest
 *             digit to the biggest place; then the lesson's own ending (hand-back)
 *   pairs     how many pairs (handshakes, matches, chords) a group makes (Grade 4): the group as
 *             dots on a ring, each dot in turn joined to the ones after it (n − 1 new lines, then
 *             n − 2, … down to 1), the new lines added; checked as n × (n − 1), halved
 *
 * A scene is lines of frames like every Living scene. Rows are written lines of tokens; every
 * number on a row says where it came from (a part of the picture, or a token already
 * written), so the board can fly copies and the truth checks (checks.ts) can follow it back.
 * Client-safe: no server imports.
 */

import type { BaseFrame, SceneBase } from '../scene';
import type { StepAsk } from '../types';

export type CountShape = 'range' | 'slots' | 'pages' | 'hunt' | 'greatest' | 'pairs';

export type RangeRule = { kind: 'odd' } | { kind: 'even' } | { kind: 'multiple'; k: number };

export type RangeCheck =
  /** Runs of ten from the lower bound, five of each parity in a run, plus the top bound when it fits. */
  | { kind: 'runs'; runs: number; extra: 0 | 1 }
  /** The times table: m multiples up to the top, t of them too small ("16 − 8 = 8"). */
  | { kind: 'less'; m: number; t: number }
  /** The times table: from the nth multiple to the mth ("33 − 21 + 1 = 13"). */
  | { kind: 'span'; n: number; m: number }
  /** Every term listed (12 or fewer), counted one by one. */
  | { kind: 'list'; terms: number[] };

export interface RangeDef {
  from: number;
  to: number;
  /** "from … to" (and "two-digit numbers: 10 to 99"): both ends count if they fit. "between": they never count. */
  inclusive: boolean;
  /** How the question names the range, for the words of the first frame. */
  wording: 'from' | 'between' | 'digits';
  rule: RangeRule;
  /** 2 for odd or even, k for multiples. */
  step: number;
  first: number;
  last: number;
  gap: number;
  jumps: number;
  count: number;
  /** Multiples: first = k × n, last = k × m. */
  n?: number;
  m?: number;
  /** Every jump drawn (12 or fewer), or three jumps, a break, and the last. */
  drawn: 'all' | 'short';
  check: RangeCheck;
  /** The fence-post card's tiny strip: three dots, two jumps. */
  fence: number[];
}

/** What a box may hold: a few digits (drawn as chips), or a run of them ("1 to 9"). */
export type ChoiceList =
  | { kind: 'digits'; digits: number[] }
  | { kind: 'range'; lo: number; hi: number }
  /** Each used once, further along the example path: only how many are left ("2 left"). */
  | { kind: 'left'; n: number };

/**
 * Why a box holds what it holds.
 *   lead       the first box: never 0
 *   parity     the units box of an odd or even number
 *   condition  a named place must hold an odd or even digit
 *   fixed      only one digit keeps the number below a limit
 *   free       any digit, 0 to 9
 *   left       given digits, each used once: what is left after the boxes before it
 */
export type SlotRule = 'lead' | 'parity' | 'condition' | 'fixed' | 'free' | 'left';

export interface SlotDef {
  id: string;
  /** 0 = units, 1 = tens, … */
  place: number;
  rule: SlotRule;
  /** What is drawn under the box (for 'left': what is left on the example path). */
  choices: ChoiceList;
  count: number;
  /** When it is filled: 0 first. */
  order: number;
}

export type SlotsCheck =
  /** The whole run of n-digit numbers ("9999 − 999 = 9000"), halved when odd or even ("9000 ÷ 2 = 4500"). */
  | { kind: 'halve'; smallest: number; largest: number; all: number; half: boolean }
  /** One group listed (every number starting with `lead`), times the number of groups. */
  | { kind: 'group'; lead: number; group: number[]; groups: number }
  /** Every number listed (12 or fewer). */
  | { kind: 'list'; numbers: number[] };

export interface SlotsDef {
  /** How many digits each number has. */
  length: number;
  /** Digits may repeat (n-digit numbers) or each given digit is used once (a pool). */
  repeat: boolean;
  pool?: number[];
  parity?: 'odd' | 'even';
  /** "below 5000". */
  below?: number;
  /** A named place must hold an odd or even digit (place → parity). */
  perPlace?: Record<number, 'odd' | 'even'>;
  /** Highest place first. */
  slots: SlotDef[];
  /** Each used once: the example path ("say 7 goes first"), slot id → digit, for the boxes before the 'left' ones. */
  example?: Record<string, number>;
  product: number;
  check: SlotsCheck;
}

export interface PageBand {
  id: string;
  lo: number;
  hi: number;
  digits: 1 | 2 | 3;
  pages: number;
  total: number;
  /** One page number drawn with one box per digit (7, 42, 150). */
  sample: number;
}

export interface PagesDef {
  pages: number;
  bands: PageBand[];
  total: number;
}

export interface HuntBand {
  id: 'units' | 'tens';
  /** The numbers drawn as chips: every number in the range with the digit in this place (units), or the primes with it (tens). */
  chips: number[];
  /** The primes kept. */
  kept: number[];
  /** Not prime: struck, with two factors (neither 1) as the note. */
  struck: Array<{ n: number; factors: [number, number] }>;
}

export interface HuntDef {
  digit: number;
  lo: number;
  hi: number;
  bands: HuntBand[];
  total: number;
}

export interface GreatestDef {
  pool: number[];
  rule?: 'odd' | 'even';
  /** The number formed, digit by digit from the left. */
  digits: number[];
  number: number;
  /** Which box is filled when: box index (0 = leftmost) in fill order. */
  fillOrder: number[];
  /** A rival arrangement the lesson compares it with ("87405 > 85407"). */
  rival?: number;
}

/**
 * How many pairs a group makes (Grade 4 counting): handshakes, matches, lines joining points.
 * The group is drawn as dots on a ring; the first dot joins each of the others, the second each
 * after it (its line to the first is drawn already), and so on: n − 1 new lines, then n − 2, …,
 * down to 1. Those are added. Each pair may play more than one game ("2 games with every other").
 */
export interface PairsDef {
  /** How many in the group: 4 to 10 dots. */
  n: number;
  /** The dots' names when the lesson names them ("A" … "H", "M", "C", "V", "S"), one letter each. */
  names?: string[];
  /** New lines from each dot in turn, the first dot first: n − 1, n − 2, …, 1. */
  fans: number[];
  /** Every pair once: the fans added. */
  pairs: number;
  /** Games each pair plays: 1, or 2 ("2 games with every other"). */
  times: number;
  /** The ringed count: pairs × times. */
  total: number;
  /** What a dot stands for, as the lesson says it: "friends", "points", "players". */
  dot: { one: string; many: string };
  /** What a line stands for: "handshakes", "lines", "chords", "pairs". */
  line: { one: string; many: string };
  /** What the total counts when each pair plays more than once ("games"). */
  game?: { one: string; many: string };
  /** The check: the lesson's "8 × 7 = 56", "56 ÷ 2 = 28" (two rows) or "8 × 7 ÷ 2 = 28" (one row). */
  check: 'two' | 'one';
  /** The times row as the lesson writes it: "6 × 2 = 12" (pairs first) or "2 × 45 = 90". */
  timesOrder?: 'pairs-first' | 'times-first';
  /**
   * The other way round (round 43): the lines are told and the dots are asked. Dots arrive one at
   * a time ('dot:<j>', numbered 1, 2, 3 …), each joining every dot before it, so `fans` is then
   * 1, 2, …, n − 1 (fan i: dot i + 1's lines to the dots before it). 'run': the lesson keeps a
   * running total ("3 points: 1 + 2 = 3"); 'sum': it adds them in one row ("1 + 2 + … + 8 = 36")
   * and the last dot is one more than the last new lines ("8 + 1 = 9"). The answer is n.
   */
  grow?: 'run' | 'sum';
}

/** A piece of a written row: "139", "−", "first". */
export interface CountToken {
  id: string;
  text: string;
  role: 'num' | 'op' | 'label';
}

export type CountRowKind =
  | 'last' | 'first' | 'gap' | 'jumps' | 'count'   // range working
  | 'runs' | 'small' | 'less' | 'span'             // range checks
  | 'product' | 'whole' | 'half' | 'groups'        // slots
  | 'pages' | 'band' | 'sum' | 'pagecheck'         // pages
  | 'hunt'                                         // hunt
  | 'number' | 'order' | 'rival'                   // greatest
  | 'pairsum' | 'games' | 'both' | 'halve'         // pairs
  | 'grow' | 'plus1' | 'dotcount';                // pairs, the other way round

export interface CountRow {
  id: string;
  kind: CountRowKind;
  tokens: CountToken[];
  /** The tokens' texts joined by spaces. */
  text: string;
  /** Drawn on the same line as the row before it, when there is room. */
  pair?: boolean;
}

/** What a choice that misses draws on the board, by choice index. */
export type CountMiss =
  /** Counted the jumps only: the first dot has no chip. */
  | { kind: 'noFirstChip' }
  /** A bound that does not fit was counted. */
  | { kind: 'boundCounted'; at: number }
  /** A 0 in the first box: "0739" is really "739". */
  | { kind: 'zeroLeads'; shown: string }
  /** Page 10 put in the one-digit band (band 'b1'), or left out of the two-digit band ('b2'). */
  | { kind: 'bandEdge'; page: number; band: string }
  /** The counts added, not multiplied. */
  | { kind: 'added'; sum: number };

export interface CountAsk extends StepAsk {
  lopsided?: Record<number, CountMiss>;
}

export interface CountFrame extends BaseFrame {
  /**
   * Parts of the picture that appear now: 'strip', 'post:from', 'post:to', 'mark:first',
   * 'mark:last', 'runs', 'pool', 'slot:<id>', 'band:<id>', 'list:<id>', 'tower', 'dots', 'dot:<j>', 'fan:<i>'.
   */
  show?: string[];
  /** Rows written now. */
  rows?: string[];
  /**
   * Where a row token comes from, keyed 'r:<row>:<token>': a picture key ('mark:first',
   * 'post:to', 'step', 'fence', 'run', 'runs', 'extra', 'k', 'slot:<id>', 'run:hi',
   * 'run:short', 'turns', 'list:<id>', 'band:<id>:<field>', 'kept:<band>', 'box:<i>', 'dots',
   * 'dot:<j>', 'fan:<i>', 'games', 'ends') or a
   * token already written ('r:<row>:<token>').
   */
  from?: Record<string, string[]>;
  /** The jumps are drawn now. */
  hops?: boolean;
  /** Boxes whose choices drop in under them now. */
  drop?: string[];
  /** Boxes whose number of choices is written in them now. */
  count?: string[];
  /** The example path: a digit goes faintly into a box ("say 7 goes first"). */
  example?: { slot: string; digit: number };
  /** Greatest: digits go into boxes for good (box 0 = leftmost). */
  place?: Array<{ box: number; digit: number }>;
  /** Chips struck out now: 'chip:<band>:<n>'. */
  strike?: string[];
  /** Chips counted now (1, 2, 3 … under each). */
  tally?: string[];
  /** The runs of ten are shaded (range check). */
  shade?: boolean;
  /** The fence-post card shows (true) or goes (false). */
  card?: boolean;
  /** Lit while the phrase is said: picture keys or 'r:<row>:<token>'. */
  light?: string[];
  /** Ring this row: the answer. */
  ringRow?: string;
  /** Tick this row or list: a check that worked. */
  tick?: string;
  ask?: CountAsk;
}

export type CountLineKind = 'setup' | 'ends' | 'jumps' | 'fence' | 'slot' | 'multiply' | 'band' | 'add' | 'list' | 'fill' | 'answer' | 'check' | 'fan';

export interface CountLine {
  kind: CountLineKind;
  frames: CountFrame[];
}

export interface CountScene extends SceneBase {
  board: 'counting';
  shape: CountShape;
  range?: RangeDef;
  slots?: SlotsDef;
  pages?: PagesDef;
  hunt?: HuntDef;
  greatest?: GreatestDef;
  pairs?: PairsDef;
  rows: CountRow[];
  /** The ringed value: the count (greatest: the number formed). */
  answer: number;
  /** Greatest: the scene ends on a number the lesson writes, and the lesson carries on from there. */
  handBack?: boolean;
  lines: CountLine[];
}

/** A row token's key: 'r:<row>:<token>'. */
export function tokenKey(row: string, token: string): string {
  return `r:${row}:${token}`;
}

export function parseTokenKey(s: string): { row: string; token: string } | null {
  const m = /^r:([^:]+):(.+)$/.exec(s);
  return m ? { row: m[1], token: m[2] } : null;
}

/** A listing chip's key: 'chip:<list>:<value>'. */
export function chipKey(list: string, n: number): string {
  return `chip:${list}:${n}`;
}

/** Place names, units first. */
export const PLACE_NAMES = ['units', 'tens', 'hundreds', 'thousands', 'ten thousands'];
/** Column headers, units first. */
export const PLACE_HEADS = ['O', 'T', 'H', 'Th', 'TTh'];
