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
  | { item: string; seg: true }         // beside a straight segment (or a hinged side)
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
  /**
   * A straight segment: a line to stand angles on, the dashed height of a triangle. On the circle
   * stage, a radius, a diameter or the rim rolled out flat, which a 'cut' marks into `parts` equal parts.
   */
  | { id: string; kind: 'seg'; from: Pt; to: Pt; dashed?: boolean; parts?: number }
  /** A circle (Grade 4's circle stage, ./buildG4Circle.ts): centre `at`, radius `r`, in model units. */
  | { id: string; kind: 'disc'; at: Pt; r: number }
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
  | { id: string; kind: 'walker'; poly: string }
  /**
   * A side hinged at one end (`at`), `len` long in model units, pointing `from` degrees
   * (anticlockwise from pointing right) until a swing turns it to `to` degrees. Labelled by
   * `measure`. Two of them swing towards each other to show whether three sides close up.
   */
  | { id: string; kind: 'arm'; at: Pt; len: number; from: number; to: number; tone: Tone; measure: string };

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
  | { op: 'fill'; meter: string; wedges: string[] }
  /** These hinged sides swing from where they start to where they end. */
  | { op: 'swing'; ids: string[] }
  /** The circle rolls along the ground for one turn and its rim lies flat: the segment appears. */
  | { op: 'unroll'; disc: string; seg: string }
  /** A segment is marked into its equal parts. */
  | { op: 'cut'; seg: string };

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
   * number after "=" on a working line may be worked out (an empty list). On a 'then' row only, a
   * number the question states ('given') or a constant of `then.rules` ('rule').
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

/**
 * One row of working. calc: works something out. check: confirms it against what we knew.
 * then (Grade 4, ./thenRows.ts): after the check, the question goes on from what the stage found,
 * one of the lesson's own lines at a time ("3 × 202 = 606").
 */
export interface WorkRow {
  kind: 'calc' | 'check' | 'then';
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
  | { kind: 'blocks'; poly: string; cuts: string[]; length: string; breadth: string; parts: number }
  // ── Round 2 (./claimsRound2.ts) ──
  /**
   * Corners torn off and laid side by side fill `onto` (a protractor, or a wedge standing for a
   * whole) exactly. Each corner is its number of equal parts of one unit, plus the extra slice
   * named for it, if any: a known slice lying flush at the far end of its torn copy.
   */
  | { kind: 'tornParts'; onto: string; wedges: string[]; extras: Array<{ slice: string; of: string }> }
  /**
   * These wedges (at their torn place, if torn) lie side by side at the target's point and
   * cover it exactly, and their labels add up to its label. With `equal`, they are all the same.
   */
  | { kind: 'together'; target: string; parts: string[]; equal?: boolean }
  /** The wedge's two arms lie along these straight lines, which cross at its point. */
  | { kind: 'between'; wedge: string; lines: [string, string] }
  /**
   * Can three sides close up? The base is the longest side, drawn as long as its label; the two
   * arms are hinged at its ends, each as long as its label; the tally under the base is the two
   * arms laid end to end (its label is their sum). After the swing the arms meet above the base
   * exactly when the two together are longer than the base; otherwise they lie flat on it, just
   * touching when equal and leaving exactly the difference as a gap when shorter.
   */
  | { kind: 'reach'; base: string; arms: [string, string]; tally: string }
  /**
   * A dashed dimension line beside one edge of the polygon, flush with the edge's end corner,
   * marks the part of that edge that is `part` long: it is drawn as that share of the edge.
   */
  | { kind: 'extraSide'; poly: string; edge: number; seg: string; whole: string; part: string }
  // ── Round 3 (./claimsRound3.ts) ──
  /**
   * A square: drawn with four exactly equal sides and square corners, its four side labels equal,
   * its perimeter (if named) four sides and its area (if named) the side times itself.
   */
  | { kind: 'square'; poly: string; edges: [string, string, string, string]; per?: string; area?: string }
  /**
   * Trying squares near the answer: a dashed square of the near side sits in the square's corner,
   * drawn exactly that share of the side, labelled with the near side times itself, smaller than
   * the area; the side tried is the one whose square is exactly the area.
   */
  | { kind: 'trial'; poly: string; side: string; area: string; near: string; nearArea: string }
  /** A regular polygon: every side labelled the same, drawn equal, every corner the same angle, every side marked equal. */
  | { kind: 'regular'; poly: string; edges: string[] }
  /**
   * One side of a rectangle is the other and a known extra: the labels say so exactly, and the
   * dashed cut across the rectangle stands exactly the shorter side along the longer one.
   */
  | { kind: 'lengthDiff'; long: string; short: string; extra: string; poly: string; cut: string }
  /**
   * A border of one width inside a rectangle: the inner rectangle sits exactly that far in from
   * every side (to scale), its side labels are the outer ones less two widths, and each width mark
   * spans exactly the border.
   */
  | { kind: 'inset'; outer: string; inner: string; width: string; marks: string[]; outerEdges: [string, string]; innerEdges: [string, string]; corners?: string[] }
  /**
   * A triangle's base or height back from its area: drawn with its base and height, its area label
   * exactly half the base times the height, and the half mark exactly half the side it halves.
   */
  | { kind: 'triBack'; poly: string; base: string; height: string; area: string; half: string; halves: 'base' | 'height' }
  // ── Round 3 angles (./claimsRound3.ts) ──
  /** The wedge's two arms are drawn: each segment starts at its point and runs along one of its two sides. */
  | { kind: 'rays'; wedge: string; rays: [string, string] }
  /**
   * Two parallel lines crossed by a third: each wedge sits where the third line crosses one of
   * them, between that line and the third, on the inside of the pair, on opposite sides of the
   * third line (alternate angles); they are drawn equal, as big as the angle the lines make, and
   * the pair's label is the two labels together.
   */
  | { kind: 'alternate'; lines: [string, string]; cross: string; wedges: [string, string]; pair: string }
  /** Equally spaced spokes from the protractor's centre, as many as the equal parts; every part ends on a spoke. */
  | { kind: 'spokes'; meter: string; spokes: string[]; wedges: string[] }
  /** These wedges lie side by side from the protractor's start, each as big as its label (they need not fill it). */
  | { kind: 'sideBySide'; meter: string; wedges: string[] }
  // ── Grade 4 circle stage (./claimsG4.ts) ──
  /**
   * A circle drawn to scale. Its radius segment runs from the centre to the rim and is as long as
   * its label; its diameter runs through the centre from rim to rim and is twice the radius; its rim
   * rolled out flat starts where the circle touches the ground, lies along the ground and is 22/7 of
   * the diameter; a square on the radius has the centre as a corner and the radius as its side; the
   * area label is 22/7 of that square. Segments cut into parts are cut into 2 or 7 (a diameter) or
   * 22 (the rim), each part the same size: a seventh of the diameter on the rim.
   */
  | { kind: 'circle'; disc: string; radius?: string; diameter?: string; rim?: string; square?: string; squareArea?: string; area?: string };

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
  | 'sideBack'
  // ── Round 2 (./buildRound2Triangles.ts, ./buildRound2Angles.ts) ──
  /** The angles of a triangle are so many equal parts (and perhaps an extra) of 180. */
  | 'triParts'
  /** The third angle, when one angle is so many times another. */
  | 'twiceSum'
  /** Can three sides close up? The two shorter swing towards each other. */
  | 'reach'
  /** An exterior angle is the two far corners together. */
  | 'exterior'
  /** An isosceles triangle whose third side is the equal side and a bit more. */
  | 'isoPlus'
  /** The angle next door on a straight line, then cut in half. */
  | 'halfNext'
  /** The rest of a full turn round a point. */
  | 'turnRest'
  /** Two lines crossing, from three of the four angles together. */
  | 'crossingThree'
  // ── Round 3 (./buildRound3Area.ts) ──
  /** A square: the side from the perimeter, then the area. */
  | 'squareBack'
  /** A square: the side from the area by trying squares, then the perimeter. */
  | 'squareTrial'
  /** A regular polygon: one side from the perimeter, or the perimeter from one side. */
  | 'regular'
  /** A rectangle whose length is its breadth and a known extra: the sides from the perimeter, then the area. */
  | 'diffRect'
  /** A border inside a rectangle: the inner sides, then the inner area. */
  | 'inset'
  /** A triangle's base or height from its area. */
  | 'triBack'
  // ── Round 3 angles (./buildRound3Angles.ts) ──
  /** Two angles together, one known: the other, then its supplement. */
  | 'suppPart'
  /** Two parallel lines crossed: alternate angles from their sum, then the obtuse angle beside them. */
  | 'parallel'
  /** Equally spaced spokes: one gap, then the angle each way round. */
  | 'spokes'
  /** The supplement is so many times the complement: the complement, then the angle. */
  | 'suppComp'
  /** Both angles on a straight line halved: the two inner halves make half of it. */
  | 'halves'
  /** Two angles sharing an arm: side by side they add, overlapping they take away. */
  | 'shareArm'
  /** Rays from one point: the angles made by joining neighbours. */
  | 'raysFan'
  /** The same angle taken from a quarter turn and from a half turn: the gap between them. */
  | 'sameTaken'
  /** Pairs of angles laid side by side on a protractor: which pair fills it. */
  | 'pairs'
  // ── Grade 4 circle stage (./buildG4Circle.ts) ──
  /** A circle: the diameter from the radius (two radii). */
  | 'circleDia'
  /** A circle: the radius from the diameter (half of it). */
  | 'circleRad'
  /** A circle: the circumference, 22/7 of the diameter, with the rim rolled out flat. */
  | 'circleRim'
  /** A circle: the area, 22/7 of the square on the radius. */
  | 'circleArea'
  /** A circle: the diameter (and radius) back from the circumference. */
  | 'circleBack'
  // ── Grade 4 (./buildG4RectBack.ts) ──
  /** A rectangle: the side it does not give, back from its area and the side it gives. */
  | 'rectBack';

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
  /** Grade 4 only: the rows that go on past the stage's result (./thenRows.ts). */
  then?: GeoThen;
}

/**
 * Grade 4: the question goes on past what the stage works out (a cost, rounds of a park, a wire bent
 * again). After the stage's check, 'then' rows carry on with the lesson's own lines, each
 * "a op b = c" from what is already worked out, a number the question states or a constant of a
 * fact the question names; then the lesson takes over where it writes `value` (./thenRows.ts, truth
 * rules in ./thenChecks.ts).
 */
export interface GeoThen {
  /** Numbers the question states (its given lines): a row going on may bring one in ('given'). */
  stated: Q[];
  /** Constants of facts the question names (4 sides of a square, 1000 m in a km): a row may bring one in ('rule'). */
  rules: number[];
  /** What the last row works out, where the lesson takes over. */
  value: Q;
}
