/**
 * The bar-model board ('bar'), option A "one tape with living parts"
 * (design/living-maths/boards/bar-model.md).
 *
 * Every bar the scene will need is placed at its final size from the start, on one
 * shared scale, left-aligned, invisible until shown. Moves happen on the bars: a bar
 * appears, its cuts are drawn, parts are shaded, values are written into parts and
 * braces. A unit card in the top corner holds the one fact of the unitary method
 * ("1 part = 13"). A working note ("104 ÷ 8") is built, held, then drops into what it
 * makes; a ledger under the bars keeps each finished sum ("104 ÷ 8 = 13").
 *
 * Every value is exact (src/lib/living/build/rational.ts) and checked by
 * src/lib/living/bar/checks.ts. Client-safe: no server imports.
 */

import type { Q } from '../build/rational';
import type { BaseFrame, SceneBase } from '../scene';
import type { StepAsk } from '../types';
import type { TapeTone } from '../tape/layout';

export interface BarPart {
  id: string;
  /** Its size on the scene's scale, exactly. */
  units: Q;
  /**
   * A long run of equal parts is drawn short: three parts, a gap, and the last one. The gap
   * stands for this many hidden parts (its size is that many parts), shows "…", and is never labelled.
   */
  gap?: number;
  /**
   * Drawing only: the part is drawn this long (on the scene's scale) instead of `units`, with a
   * break mark across it. For a part far bigger than the others on a bar drawn alone (the
   * principal next to a few years of interest, a gap of 20 parts), so the small parts stay
   * readable. Never changes a value: every value still comes from `units`. Checked: shorter
   * than `units`, still at least as long as the rest of its bar together.
   */
  drawn?: Q;
  /**
   * A quiet name drawn in the part while no value is written in it: "yr 1", "12%", "free".
   * Never a value of the scene's scale (a per cent name is checked against the part's size).
   */
  name?: string;
}

/**
 * An earn tag over each drawn part of a bar ("+₹4" over each hundred of a deposit): what
 * every one of those parts earns in a year. Shown from the frame that lists the bar in `tags`.
 */
export interface BarTags {
  /** The tag's value (the rate: rupees a year on each hundred). */
  value: Q;
  /** As written: "+₹4". */
  text: string;
}

export interface BarDef {
  id: string;
  /** Written to the left of the bar: "Cost", "Amount". Short. */
  name: string;
  parts: BarPart[];
  /** The scale group the bar is drawn on (BarScene.scales). Absent: the scene's one scale. */
  scale?: string;
  tags?: BarTags;
}

/**
 * A scale group: bars drawn to one scale, apart from bars on another (the deposit and its
 * interest are never drawn to one scale). A rule is drawn between groups, and nothing joins
 * bars in different groups. Groups are listed in the order they are drawn, top to bottom.
 */
export interface BarScale {
  id: string;
  /** The value of one unit of size on this scale. */
  perUnit: Q;
  /** How values on this scale are written, when not the scene's unit. */
  unit?: BarUnit;
}

/**
 * A count chip ("5 years", "40 hundreds", "5%"): a number in a pill under the bars. Its value is
 * written by a frame (`chip`); `count` there names the parts it counts, which must be drawn.
 */
export interface BarChip {
  id: string;
  /** Written before the value: "₹", "". */
  prefix: string;
  /** Written after the value: " years", "%", " hundreds". */
  suffix: string;
}

/** Where a brace sits: over the bar, just under it, or one level further down. */
export type BracePlace = 'above' | 'below' | 'below2';

export interface BraceDef {
  id: string;
  bar: string;
  /** Neighbouring part ids of that bar, in order. */
  parts: string[];
  place: BracePlace;
}

/** How a value is written: "₹15", "10750 g", "13". */
export interface BarUnit {
  prefix: string;
  suffix: string;
}

/**
 * A value written onto the board. `at` is 'part:<id>' or 'brace:<id>'.
 * A part shows only the number; a brace shows it with the unit. A brace may show "?"
 * (no value) until it is worked out. `from`: what flies in to write it ('card',
 * 'brace:<id>', 'part:<id>'); a frame with a note writes everything from the note.
 */
export interface BarWrite {
  at: string;
  value?: Q;
  text: string;
  from?: string[];
}

/** The unit card: "1 part = 13", "10% = ₹15", "1 year = ₹60". Its value is `units` × the scale's value per unit. */
export interface BarCard {
  label: string;
  units: Q;
  value: Q;
  text: string;
  from?: string[];
  /** The scale group whose units it counts (scenes with `scales`). */
  scale?: string;
}

/** A working note ("104 ÷ 8"), built from copies of `from`, held, then dropped into the frame's writes and card. */
export interface BarNote {
  text: string;
  from?: string[];
}

export interface BarAsk extends StepAsk {
  /**
   * For a choice that is one-sided: the value one part would have if the child's choice were
   * used. The board writes what that does to a brace ("166.4 ≠ 104"); checked to really disagree.
   */
  lopsided?: Record<number, { brace: string; perUnit: Q }>;
}

export interface BarFrame extends BaseFrame {
  /** Bars whose outline and name appear now. */
  show?: string[];
  /** Bars whose cuts are drawn now, like a pen stroke. */
  cut?: string[];
  shade?: Array<{ parts: string[]; tone: TapeTone }>;
  note?: BarNote;
  card?: BarCard;
  write?: BarWrite[];
  /** The finished sum, written in the ledger: "104 ÷ 8 = 13". */
  ledger?: string;
  /** Bars whose earn tags appear now. */
  tags?: string[];
  /**
   * A count chip's value written now. `count`: the parts of one bar it counts one by one (a
   * one-year block slides along them), so the value is how many there are.
   */
  chip?: { id: string; value: Q; text: string; from?: string[]; count?: string[] };
  /** Ring this brace (its id), or a chip ('chip:<id>'): what the scene worked out. */
  ring?: string;
  /** Tick the ledger line this frame writes: the check came out. */
  tick?: boolean;
  ask?: BarAsk;
}

export interface BarStage {
  kind?: 'solve' | 'check';
  frames: BarFrame[];
}

export interface BarScene extends SceneBase {
  board: 'bar';
  unit: BarUnit;
  /** The value of one unit of size, exactly: every part and brace value is its size times this. */
  perUnit: Q;
  bars: BarDef[];
  braces: BraceDef[];
  /** Numbers the lesson told the child before the scene: the only values a scene may write without working. */
  givens: number[];
  /** The ringed brace (or 'chip:<id>') and its value. */
  answer: { brace: string; value: Q };
  lines: BarStage[];
  /**
   * Large type on a phone: every number a child reads at least 20px (the money and mixed
   * recipes, design/living-maths/boards/money.md). Absent: the board's first type, as before.
   */
  large?: true;
  /** Scale groups (absent: one scale, `perUnit`, exactly as before). */
  scales?: BarScale[];
  chips?: BarChip[];
  /** What the picture claims, for the truth rules of the money and mixed recipes (./facts.ts). */
  facts?: BarFacts;
}

/** One account of simple interest as a scene draws it. */
export interface InterestFact {
  deposit: Q;
  /** Rupees a year on each ₹100. */
  rate: Q;
  years?: number;
  interest?: Q;
  amount?: Q;
  /** The deposit drawn as hundreds (each part one hundred, tagged with the rate). */
  hundreds?: string;
  /** The interest drawn as equal year blocks. */
  strip?: string;
  /**
   * Number round three: the interest is two parts the story gives (spent and left), put
   * together as the first working ("4200 + 1800 = 6000").
   */
  parts?: [Q, Q];
}

/** Bars drawn as per cents of a stated base ("cost price", "all the students"). */
export interface PercentFact {
  /** The per cent one unit of size stands for, on the per-cent scale. */
  per: Q;
  /** The scale group (absent: the scene's one scale). */
  scale?: string;
  /** Every bar on that scale: what it is a per cent of, and how many per cent it is. */
  bars: Array<{ bar: string; base: string; pct: Q }>;
  /** A chip saying a per cent: its value must be the per cent of these parts of the base. */
  chip?: { id: string; parts: string[]; bar: string };
  /** Interest as a per cent of the deposit: rate × years per cent. */
  interest?: { rate: Q; years: number; pct: Q };
}

export interface AgesFact {
  /** Each person's bar: their age now (the first part) and the years added or taken. */
  people: Array<{ bar: string; now: Q }>;
  /** Years later (positive) or earlier (negative). */
  shift: Q;
}

export interface AverageFact {
  /** The tape of equal parts, each the average. */
  level: string;
  /** The tape of the numbers end to end (the same length). */
  items: string;
  count: number;
  mean: Q;
}

export interface SumGapFact {
  /** The bigger share (its last part is the gap) and the smaller one. */
  big: string;
  small: string;
  gap: Q;
  total: Q;
}

/** One share given and how many more (or fewer) the other has; the chip says both together. */
export interface MoreTotalFact {
  /** The bigger share (its last part is the gap) and the smaller one. */
  big: string;
  small: string;
  gap: Q;
  /** Which share the story gives, and its size. */
  known: 'big' | 'small';
  value: Q;
  /** The chip that rings both together. */
  chip: string;
}

/**
 * A queue or a staircase on one tape: a place counted from the front (or bottom) and one from
 * the back (or top). 'between': [front count | people between | back count]. 'overlap': one
 * person counted from both ends, [below | the person | above], so the whole is front + back - 1.
 */
export interface LineFact {
  bar: string;
  kind: 'between' | 'overlap';
  front: number;
  back: number;
  /** People between the two ('between' only). */
  between?: number;
  /** The braces that say the two counts, and the whole. */
  frontBrace: string;
  backBrace: string;
  allBrace: string;
}

/**
 * Two groups that overlap, on one tape of everyone: [only the first | both | only the second |
 * neither]; a missing stretch is left off. The first group's brace covers its only-part and both,
 * the second's (when drawn) both and its only-part; the chip says everyone.
 */
export interface SetsFact {
  bar: string;
  total: Q;
  first: Q;
  second?: Q;
  both: Q;
  /** The parts in order: only the first, both, then only the second and neither when drawn. */
  parts: { onlyFirst: string; both: string; onlySecond?: string; neither?: string };
  firstBrace: string;
  secondBrace?: string;
  chip: string;
}

/** Two neighbouring odd numbers, even numbers or multiples: the bigger is one step more. */
export interface ConsecutiveFact {
  /** 2 for odd or even numbers, the number itself for its multiples. */
  step: number;
  kind: 'odd' | 'even' | 'multiple';
}

/**
 * One tape that moves in equal steps (design/living-maths/boards/mixed-speed-round2.md): ages given
 * only as a sum, so every one of `per` people moves by the same years; or a balance put right by
 * the same amount twice. The tape is drawn at the larger total; its first part is the smaller
 * total, then `per` equal pieces for each step.
 */
export interface StepsFact {
  bar: string;
  /** How many pieces each step adds or takes: the number of people (1 for a balance). */
  per: number;
  /** Who moves: one name per person (empty for a balance). */
  names: string[];
  /** Each step's size (years, rupees), in the order the story takes them from the known total. */
  steps: Q[];
  /** Later or more (+1), earlier or less (−1). */
  dir: 1 | -1;
  /** The total the story gives, and the one it asks for. */
  known: Q;
  asked: Q;
}

/** An average before and after a newcomer joins: two tapes of one length. */
export interface AverageJoinFact {
  /** The old level (count parts of the old average) with the newcomer on the end. */
  before: string;
  /** The new level: count + 1 equal parts of the new average. */
  after: string;
  count: number;
  mean: Q;
  added: Q;
  newMean: Q;
}

/** Two accounts' interest put together: the chip says the first's interest plus (or less) the second's. */
export interface CombineFact {
  chip: string;
  sym: '+' | '−';
  /**
   * Round three (number-round3.md): both deposits together (written in the ledger as the sum of
   * the two accounts' deposits), and the chip with everything that comes back (the deposits and
   * the interest). Only with '+'.
   */
  deposits?: Q;
  amount?: string;
}

/**
 * Two accounts read together (number round three, number-round3.md).
 *   same: both accounts earn the same interest in the same years. `bar` holds one year of each,
 *         two equal parts, the first account's then the second's; the savings (`whole`) are the
 *         two deposits, the second worked as "whole − first = second"; the second account's rate
 *         is its one year shared over its hundreds, and that is what is ringed.
 *   rest: `whole` is the interest from both together. `bar` is the first account's years (one
 *         block a year) and then the second account's interest in one part; the second account's
 *         hundreds are that interest ÷ (rate × years), and its deposit is what is ringed.
 */
export interface PairFact {
  kind: 'same' | 'rest';
  whole: Q;
  bar: string;
}

/**
 * One deposit seen at two times (number round three): each amount is the deposit and that many
 * years of one year's interest, each drawn as a bar of the deposit then its year blocks. The
 * years between are the late amount take away the early one; the deposit is the early amount
 * with its interest taken off. The account is BarFacts.interest[0] (its years the late ones).
 */
export interface TwoTimesFact {
  early: { bar: string; years: number; amount: Q };
  late: { bar: string; years: number; amount: Q };
}

/**
 * The lesson's own bar (round three): one bar, a whole and its parts. The known parts are all
 * one value the story gives; the unknown parts are equal, and the ring is on one of them:
 * (whole − the known parts) ÷ how many unknown parts.
 */
export interface PartWholeFact {
  bar: string;
  total: Q;
  /** The parts the story gives (all one value), and the equal parts worked out. */
  known: string[];
  unknown: string[];
  /** Over every part: the whole. */
  wholeBrace: string;
  /** Over exactly one unknown part: what the scene rings. */
  ansBrace: string;
  /** With more than one unknown part: a brace over the known parts and one over the unknown. */
  knownBrace?: string;
  restBrace?: string;
}

/**
 * Equal numbers of notes or stamps (round three): one of each kind makes a set, on its own
 * scale; the whole amount is a bar of equal sets. The chip says how many sets.
 */
export interface BundlesFact {
  /** The set bar: one part for each value, in order. */
  set: string;
  /** The bar of the whole amount: equal parts, each one set. */
  all: string;
  items: Q[];
  setBrace: string;
  allBrace: string;
  chip: string;
}

/**
 * Deposit and interest taken out, then some spent (number round three). The amount bar is the
 * deposit and then the interest (both given); the spending bar is the same money, what is spent
 * and then what is left. The money taken out is worked out first, the spending comes off it, and
 * what is left is ringed. The rate is only a check that the story holds: the interest is a whole
 * number of years of deposit × rate ÷ 100.
 */
export interface SpendFact {
  deposit: Q;
  interest: Q;
  rate: Q;
  spend: Q;
  amountBar: string;
  spendBar: string;
  /** Under the whole amount bar, and under the left part of the spending bar. */
  amountBrace: string;
  leftBrace: string;
}

export interface BarFacts {
  interest?: InterestFact[];
  combine?: CombineFact;
  pair?: PairFact;
  twoTimes?: TwoTimesFact;
  spend?: SpendFact;
  percent?: PercentFact;
  ages?: AgesFact;
  average?: AverageFact;
  sumGap?: SumGapFact;
  steps?: StepsFact;
  averageJoin?: AverageJoinFact;
  moreTotal?: MoreTotalFact;
  line?: LineFact;
  sets?: SetsFact;
  consecutive?: ConsecutiveFact;
  partWhole?: PartWholeFact;
  bundles?: BundlesFact;
}
