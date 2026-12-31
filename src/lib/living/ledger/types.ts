/**
 * The money ledger board ('ledger'), design/living-maths/boards/money.md Part A.
 *
 * Two money bars start at one left edge on one scale: the money that went out on top
 * (Spent, Cost price, Marked price) and the money that came in below (Earned, Selling
 * price, Sale price). Each bar is cut into one part per item. A drop line falls from the
 * end of the shorter bar; the piece of the longer bar past it is the gap: the profit, the
 * loss or the discount. An account book under the bars (beside them on a laptop) keeps
 * the lesson's own lines, one column for each bar. A profit or loss per cent measures
 * the gap against its base bar: cut into k equal parts (fraction route), against a ruler
 * with a "1% of" card (1% route), or as a written fraction chain (chain route).
 *
 * Every value is exact (src/lib/living/build/rational.ts) and checked by checks.ts.
 * Client-safe: no server imports.
 */

import type { Q } from '../build/rational';
import type { BaseFrame, SceneBase } from '../scene';

/** One thing bought or sold: a part of its bar. */
export interface LedgerItem {
  id: string;
  /** Exact rupees. */
  value: Q;
  /** A word from the story summary ("diyas", "paint"), when the lesson names it. */
  label?: string;
  /** n × each = value: a count chip and a price. */
  count?: { n: number; each: Q };
  /**
   * Drawing only: small given amounts added together by one line of the lesson, drawn as
   * one part ("extras") because each alone is thinner than a phone can show. The part's
   * value is exactly their sum; the account book still lists each one.
   */
  merged?: Q[];
}

export type LedgerRole = 'spent' | 'earned' | 'cost' | 'selling' | 'marked' | 'sale' | 'list' | 'paid' | 'sold';

export interface LedgerBar {
  id: string;
  /** Written over the bar: "Spent", "Cost price". */
  name: string;
  role: LedgerRole;
  /** 'out': money that went out (top); 'in': money that came in; 'list': the list price (three bars). */
  side: 'out' | 'in' | 'list';
  /** Its parts. Empty for a bar the scene works out: drawn dashed, its length true, until its total is written. */
  items: LedgerItem[];
  /** Exact rupees: the sum of its items (or worked out, for a bar with none). */
  total: Q;
}

/**
 * A count the lesson works out ("200 − 20 = 180"), shown as a pill in its bar's name row, over
 * the part it counts. Only a count that is the count of one part is a chip ("180 × 9 = 1,620"
 * uses it): a count that feeds other counts stays a line in the book.
 */
export interface LedgerChip {
  id: string;
  bar: string;
  /** The part it counts: the item of `bar` whose line is this count × a price. The chip is drawn only over that part, once it is in its bar. */
  item: string;
  n: number;
  /** "180 sold", "200 groups". */
  text: string;
  /** The book entry (a line the lesson wrote) it comes from; absent when the count is a given. */
  entry?: string;
}

export interface LedgerGap {
  kind: 'profit' | 'loss' | 'discount';
  /** The shorter bar: the drop line falls from its end. */
  short: string;
  /** The longer bar: the gap is the piece of it past the drop line. */
  long: string;
  value: Q;
}

/** A per cent of a base bar, by the route the lesson takes. Values are per cents (25 means 25%). */
export type LedgerPercent =
  | { route: 'fraction'; base: string; k: number; m: number; value: Q }
  | { route: 'onePercent'; base: string; card: Q; value: Q }
  | { route: 'chain'; base: string; chain: Array<[number, number]>; value: Q };

/**
 * A line of the account book. `out` and `in` are the two columns (one per bar; for three
 * bars, `out` is what was paid and `in` what it sold for); `work` lines run under both
 * (the gap, the per cent, the check). Maths text is the lesson's own line, or a check the
 * board writes; every one is a true sum.
 */
export interface BookEntry {
  id: string;
  col: 'out' | 'in' | 'work';
  text: string;
  kind: 'item' | 'total' | 'count' | 'note' | 'gap' | 'percent' | 'check';
  /** The item it writes (kind 'item'). */
  item?: string;
  /** Its value, when it is one amount of money (items, totals). */
  value?: Q;
}

export interface LedgerFrame extends BaseFrame {
  /** The strip at the top: the lesson's rule ("Profit = money earned − money spent"). */
  note?: string;
  /** Bars whose outline and name appear now. */
  show?: string[];
  /** Items that slide into their bars now. */
  add?: string[];
  /** Bars whose totals are written now. */
  total?: string[];
  chip?: string[];
  /** The drop line from the end of the shorter bar. */
  drop?: true;
  /** The gap fills and its brace and value are written. */
  gap?: true;
  /** The base bar is cut into k equal parts (fraction route), or the ruler of tens is drawn (1% route). */
  cut?: true;
  /** A copy of the gap slides under the base bar's parts or ruler. */
  slide?: true;
  /** The card is written: the per cent card, or the count times one item's profit. */
  card?: true;
  /** Book entries written now. */
  book?: string[];
  /** Highlighted for this move: item ids, bar ids, book entry ids. */
  hl?: string[];
  /** Ring the answer. */
  ring?: true;
  /** Tick this book entry: the check came out. */
  tick?: string;
}

export interface LedgerStage {
  kind: 'solve' | 'check';
  frames: LedgerFrame[];
}

export interface LedgerScene extends SceneBase {
  board: 'ledger';
  /** Top to bottom: two bars, or three (list price, paid, sold). */
  bars: LedgerBar[];
  chips: LedgerChip[];
  gap: LedgerGap;
  /** One item's profit times a count: the card reads "25 × 4 = 100" (the count is said and on the card, not a chip). */
  perItem?: { n: number; margin: Q; total: Q };
  percent?: LedgerPercent;
  /** The card's text: "1% of ₹400 = ₹4", "100/400 = 1/4 = 25/100", "25 × 4 = 100". */
  card?: string;
  /** Numbers the lesson told the child before the scene: the only values written without working. */
  givens: number[];
  /** What is ringed. 'gap': the gap's value; 'total': a bar's total; 'percent': the per cent; 'card': the per-item card (its book line, `entry`). */
  answer: { kind: 'gap' | 'total' | 'percent' | 'card'; value: Q; bar?: string; text: string; entry?: string };
  book: BookEntry[];
  lines: LedgerStage[];
}
