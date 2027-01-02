/**
 * Scene data for the unit ladder (`board: 'ladder'`), Grade 5 measurement
 * (design/living-maths/boards/ratio-table-unit-ladder.md, part B).
 *
 * A ladder of units for one family, big units at the top. A quantity is a token (a pill with
 * its number) standing on its rung. Going down a step it slides down and its number is
 * multiplied by the step's factor; going up it slides up and is divided. Under the ladder, a
 * strip is the concrete twin: the amount in the small unit cut into lots of one big unit
 * (a conversion), or poured into glasses (containers).
 *
 * Refs: 'token:<id>', 'card', 'count', 'fact', 'chip', 'strip'.
 *
 * Client-safe: types only.
 */

import type { Q } from '../build/rational';
import type { BaseFrame, SceneBase } from '../scene';
import type { StepAsk } from '../types';
import type { Family, UnitId } from '../units';

export type LadderRef = string;

/** A quantity on the ladder: `value` of `rung` (1400 cm). `col` is the column it stands in. */
export interface LadderToken {
  id: string;
  rung: UnitId;
  value: Q;
  col: number;
}

/** The grouping strip: `whole` (in the small unit) cut into `count` blocks of `block`. */
export interface GroupStrip {
  whole: Q;
  /** The small unit the strip is measured in. */
  unit: UnitId;
  /** One big unit, in the small unit (100). */
  block: Q;
  /** How many blocks (the converted value). */
  count: number;
  /** The big unit one block makes. */
  big: UnitId;
}

/** Containers: `whole` millilitres poured into glasses of `glass` millilitres. */
export interface FillStrip {
  whole: Q;
  glass: Q;
  /** "glass". */
  glassName: string;
  route: 'perLitre' | 'share' | 'leftover';
  /** Glasses that fill. */
  glasses: number;
  /** Millilitres left over (0 unless the route is 'leftover'). */
  left: Q;
  /** Per litre: how many glasses one litre fills, and the litres. */
  perLitre?: number;
  litres?: number;
}

/** One move of a token, exactly one rung: down multiplies by the step's factor, up divides. */
export interface LadderMove {
  token: string;
  to: UnitId;
  op: '×' | '÷';
  factor: Q;
  value: Q;
}

/** The check: a copy of a token goes back the other way, one rung, to where it started. */
export interface LadderBack extends LadderMove {
  /** The copy's id. */
  id: string;
}

/** What a missed turn draws: the token's number the wrong way, or the next glass past the end. */
export interface LadderLop {
  token?: { rung: UnitId; col: number; value: Q; text: string };
  ghost?: boolean;
}

export interface LadderAsk extends StepAsk {
  lopsided?: Record<number, LadderLop>;
}

export interface LadderFrame extends BaseFrame {
  /** 'ladder' (rails, rungs, step labels) and 'strip' appear now. */
  show?: Array<'ladder' | 'strip'>;
  /** A given chip: "1 glass = 300 ml". */
  chip?: string;
  /** A unit fact card, lighting one step: "1 m = 100 cm". `step` is the index of the bigger rung. */
  fact?: { text: string; step: number };
  place?: LadderToken[];
  move?: LadderMove;
  back?: LadderBack;
  /** Tokens on one rung merge: their exact sum. */
  join?: { tokens: string[]; into: LadderToken };
  /**
   * Grade 4: a token splits on its rung into its whole units and the part left over (2.5 kg into
   * 2 kg and 0.5 kg), the join the other way round. The parts' exact sum is the token.
   */
  split?: { token: string; into: [LadderToken, LadderToken] };
  /** The grouping strip is cut into blocks; its count label appears. */
  group?: boolean;
  /** Containers: glasses shade (how many so far), a litre opens, the leftover, the ghost glass. */
  fill?: { glasses?: number; open?: boolean; perLitre?: boolean; left?: boolean; ghost?: boolean };
  /** A working note: "1400 ÷ 100". */
  note?: string;
  /** A card: "1 litre fills 4 glasses", or the answer "1400 cm = 14 m". */
  card?: { text: string; value: Q };
  /** The count under the containers strip: "66 glasses". */
  count?: { text: string; value: Q };
  /** A finished sum for the ledger: "1400 ÷ 100 = 14". */
  ledger?: string;
  ring?: LadderRef[];
  tick?: boolean;
  ask?: LadderAsk;
}

export interface LadderStage {
  kind?: 'solve' | 'check';
  frames: LadderFrame[];
}

export interface LadderScene extends SceneBase {
  board: 'ladder';
  family: Family;
  /** The rungs drawn: the whole family, big to small. */
  rungs: UnitId[];
  /** Containers: what the container is called ("drum"). */
  container?: string;
  group?: GroupStrip;
  fill?: FillStrip;
  /** Numbers the lesson told the child before the scene: the only values written without working. */
  givens: number[];
  /** What is ringed and its value: a token, the answer card or the glasses count. */
  answer: { at: LadderRef; value: Q; unit: UnitId | 'glasses' };
  /**
   * 'convert' and 'containers' end on the key; 'prelude' hands back to the lesson. Grade 4 adds
   * 'mixed' (a mixed amount written in one unit, or a decimal amount written as a mixed one),
   * which ends on the key.
   */
  shape: 'convert' | 'containers' | 'prelude' | 'mixed';
  lines: LadderStage[];
}
