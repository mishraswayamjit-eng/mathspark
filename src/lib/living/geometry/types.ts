/**
 * The geometry board ('geometry', Living Maths board 6): area, perimeter and angles on a
 * "twin stage". A shape moves on the stage at the top; one line of working per idea flows
 * down underneath. Copies fly from the shape's labels into the working, and the result
 * flies back up onto the shape. Angle scenes end on a protractor check.
 *
 * Design: design/living-maths/boards/geometry.md (option A, with the protractor check
 * from option C) and DECISIONS.md.
 *
 * A scene is lines of frames (src/lib/living/scene.ts). Line 0 sets the stage and has no
 * working; every other line writes one row of working ("12 × 7 = 84"). Every value a child
 * sees is an exact fraction (src/lib/living/build/rational.ts); drawing coordinates may be
 * floats. The truth rules are in ./checks.ts. Client-safe: no server imports.
 */

import type { Q } from '../build/rational';
import type { BaseFrame, SceneBase } from '../scene';
import type { StepAsk } from '../types';

export type { Q };

/** What a value measures. Area values are shown in square units. */
export type Family = 'length' | 'area' | 'angle';
/** The unit of length (areas are its square); 'deg' for angles. */
export type Unit = 'mm' | 'cm' | 'm' | 'km' | 'deg';

/** A point on the stage, in model units (see Stage.map). */
export type Pt = [number, number];

/** The colour a part is drawn in: a, b, c for parts we know, u for the mystery. */
export type Tone = 'a' | 'b' | 'c' | 'u';

/** Where a measure's label sits. */
export type Anchor =
  | { item: string; edge: number }      // beside edge i of a polygon (corner i to corner i + 1)
  | { item: string; corner: number }    // inside corner i of a polygon
  | { item: string; inside: true }      // in the middle of a polygon
  | { item: string; wedge: true }       // in (or beside) a wedge
  | { item: string; seg: true }         // beside a straight segment
  | { item: string; meter: true };      // over a protractor

/** A labelled value on the stage: a side, an angle, an area. `value` is the truth. */
export interface Measure {
  id: string;
  value: Q;
  family: Family;
  unit: Unit;
  /** The question's mystery: shows `ask` ("?", "Area = ?") until a reveal. */
  unknown?: boolean;
  ask?: string;
  /** Not drawn until a step shows it (the other two sides of a rectangle, the box's area). */
  hidden?: boolean;
  /** Written before the value: "Box = ". */
  prefix?: string;
  on: Anchor;
}

export type StageItem =
  /** A polygon. A piece may turn over (180° about a point) and land somewhere else. */
  | { id: string; kind: 'poly'; pts: Pt[]; role: 'figure' | 'box' | 'piece'; turn?: { about: Pt }; rightAngles?: number[]; ticks?: number[] }
  /** A straight segment: a line to stand angles on, the dashed height of a triangle. */
  | { id: string; kind: 'seg'; from: Pt; to: Pt; dashed?: boolean }
  /**
   * An angle at a point: from `start` degrees (anticlockwise from pointing right) for `sweep`
   * degrees, both exact. Its label is `measure`. A corner of a triangle may be torn off and
   * laid at `to` (on a protractor).
   */
  | { id: string; kind: 'wedge'; at: Pt; start: Q; sweep: Q; r: number; tone: Tone; measure: string; arms?: boolean; to?: { at: Pt; start: Q; r: number }; parts?: number }
  /** A protractor: a quarter turn (90), a half turn (180) or a full turn (360), labelled by `measure`. */
  | { id: string; kind: 'meter'; at: Pt; start: Q; total: Q; r: number; measure: string }
  /** Unit squares filling a rectangle: `cols` along, `rows` down. Drawn only to scale. */
  | { id: string; kind: 'grid'; poly: string; cols: number; rows: number }
  /** A dot that walks round a polygon's edges. */
  | { id: string; kind: 'walker'; poly: string };

export type StageOp =
  /** Items or measures appear. */
  | { op: 'show'; ids: string[] }
  /** Items or measures light up while this phrase is said. */
  | { op: 'light'; ids: string[] }
  /** An arm turns and draws the protractor (it appears). */
  | { op: 'sweep'; meter: string }
  /** Rows 1 to upTo of unit squares slide in. */
  | { op: 'rows'; grid: string; upTo: number }
  /** The squares are coloured column by column instead of row by row. */
  | { op: 'columns'; grid: string }
  /** The walker walks along these edges, in order. */
  | { op: 'walk'; walker: string; edges: number[] }
  /** These pieces turn over and land in their new place. */
  | { op: 'turn'; ids: string[] }
  /** These corners are torn off and laid side by side on the protractor. */
  | { op: 'tear'; ids: string[] }
  /** A mystery (or hidden) measure takes its value, flying up from a token of the working ('L<n>:<id>'). */
  | { op: 'reveal'; measure: string; from: string }
  /** The check: these wedges fill the protractor. */
  | { op: 'fill'; meter: string; wedges: string[] };

/** What the stage shows after a choice that misses, until the turn is offered again. */
export type MissDraw =
  | { kind: 'meter'; total: 90 | 180 | 360 }   // the wrong protractor, with the angle that does not fit it
  | { kind: 'light'; ids: string[] }           // only these parts (12 + 7 counts only the edges)
  | { kind: 'spill' };                         // the whole box, corners and all (keeping 84)

export interface GeoAsk extends StepAsk {
  miss?: Record<number, MissDraw>;
}

export interface GeoFrame extends BaseFrame {
  /** What moves on the stage. */
  stage?: StageOp[];
  /** Tokens of this line's working that appear now. */
  show?: string[];
  /**
   * Where a newly shown number comes from: a measure on the stage ('stage:<id>'), a token
   * of the working ('L<n>:<id>'), a constant the scene's rule declares ('rule'), or how many
   * equal parts a wedge on show is cut into ('parts:<wedge>', or 'parts' for all of them). The
   * number after "=" on a working line may be worked out (an empty list).
   */
  from?: Record<string, string[]>;
  /** Ring this line: the answer. */
  ring?: boolean;
  /** Tick this line: the check worked out. */
  tick?: boolean;
  ask?: GeoAsk;
}

export type WTok =
  | { id: string; t: 'num'; v: Q }
  | { id: string; t: 'op'; s: '+' | '−' | '×' | '÷' | '=' }
  | { id: string; t: 'open' }
  | { id: string; t: 'close' };

/** One row of working. calc: works something out. check: confirms it against what we knew. */
export interface WorkRow {
  kind: 'calc' | 'check';
  /** The row written out (the checks compare it with the tokens). */
  text: string;
  tokens: WTok[];
}

export interface GeoLine {
  work?: WorkRow;
  frames: GeoFrame[];
}

/** What the picture claims; each is checked exactly (./checks.ts). */
export type Claim =
  /** These wedges fill the protractor exactly, side by side, with their labelled sizes. */
  | { kind: 'sum'; meter: string; wedges: string[]; torn?: boolean }
  /** The triangle is drawn with the angles its corners are labelled with (to half a degree). */
  | { kind: 'angles'; poly: string; corners: string[] }
  /** The triangle is exactly half the box: same base, same height. */
  | { kind: 'half'; part: string; whole: string }
  /** Turned over, the pieces cover the triangle exactly. */
  | { kind: 'fits'; pieces: string[]; target: string }
  /** The squares are to scale: columns = length, rows = breadth. */
  | { kind: 'squares'; grid: string; length: string; breadth: string }
  /** The walk goes round every edge once and each edge carries its measure. */
  | { kind: 'walk'; walker: string; poly: string; edges: string[] }
  /** The shape's sides are its labels: the drawn sides are exactly the labelled lengths. */
  | { kind: 'sides'; poly: string; edges: Array<string | null> }
  /**
   * Isosceles: the two ticked edges are drawn equal, and the two corners at the ends of the
   * third edge carry equal angles (the corners facing the equal sides).
   */
  | { kind: 'twins'; poly: string; edges: [number, number]; corners: [string, string] }
  /**
   * Equal parts: each wedge is cut into its number of equal parts, every part in every wedge
   * is the same size, and that size is the protractor's total shared by all the parts.
   */
  | { kind: 'parts'; meter: string; wedges: string[] }
  /**
   * Two straight lines crossing at the protractor's centre: four wedges round it, each
   * between the arms of the two lines, opposite wedges equal and next-door wedges making 180.
   */
  | { kind: 'crossing'; meter: string; lines: [string, string]; wedges: [string, string, string, string] }
  /**
   * Every side of the polygon is drawn in proportion to its label (one scale, to within
   * `tol` as a fraction), the labels can make the shape (each side shorter than the rest
   * together), and equal labels are drawn equal.
   */
  | { kind: 'shape'; poly: string; edges: string[]; tol: number }
  /** The labelled sides add up exactly to the perimeter measure. */
  | { kind: 'perimeter'; edges: string[]; total: string }
  /** A rectangle cut by dashed lines into `parts` equal pieces along its length, each piece as wide as the breadth. */
  | { kind: 'blocks'; poly: string; cuts: string[]; length: string; breadth: string; parts: number };

export interface Stage {
  /** Size of the drawing, in pixels. */
  w: number;
  h: number;
  /** Model units to pixels: x px = ox + x × sx, y px = oy + y × sy (y runs down). */
  map: { ox: number; oy: number; sx: number; sy: number };
  items: StageItem[];
  measures: Measure[];
}

export type GeoKind = 'angles' | 'angleSum' | 'rectArea' | 'rectPerimeter' | 'triArea'
  /** The two equal angles of an isosceles triangle, from the third. */
  | 'isoBase'
  /** Angles on a line or in a right angle that are so many equal parts. */
  | 'angleParts'
  /** Two lines crossing: next-door angles make 180, opposite angles are equal. */
  | 'crossing'
  /** The perimeter of a triangle from its sides. */
  | 'triPerimeter'
  /** A side from the perimeter (and the other sides, or how they compare). */
  | 'sideBack';

export interface GeoScene extends SceneBase {
  board: 'geometry';
  kind: GeoKind;
  /** exact: drawn to scale. sketch: the right shape, not to scale (never misleading about which is longer). */
  scale: 'exact' | 'sketch';
  /** Show halves and quarters as ½ ¼ ¾ (the question wrote them so) instead of decimals. */
  fractions: boolean;
  stage: Stage;
  lines: GeoLine[];
  claims: Claim[];
  /** Constants the scene's rule brings in: 180 for a straight line, 2 for a half. */
  rules: number[];
  /** What the scene works out, and the measure that shows it. */
  result: { measure: string; value: Q; family: Family; unit: Unit };
}
