# Living Maths board 6: Geometry (area and angles)

Status: design only, 27 Dec 2026. Nothing here is built. Builds on SPEC.md version 2 (down the page, one move per
phrase, working note before the result, history faded, visual check) and SCALE-UP.md (generator, truth checks,
refusal, hand back to the lesson's own beats).

---

## 1. Survey

Source: `data/bank/grade5/gr5_area.json` (187), `gr5_angles.json` (156), `gr5_triangles.json` (41) = **384**
questions. Every one has an "Explain it to me" lesson in `src/data/teach/scripts.json`.

| Chapter | auto_generated_v2 | variant_generator | past papers | g5_authored | ipm_textbook | ai_generated |
|---|---|---|---|---|---|---|
| area (187) | 60 | 20 | 28 | 0 | 43 | 36 |
| angles (156) | 69 | 4 | 17 | 20 | 25 | 21 |
| triangles (41) | 0 | 0 | 0 | 13 | 0 | 28 |
| **all (384)** | **129** | **24** | **45** | **33** | **68** | **85** |

231 are real sources (mostly templated drill: "Find the area of a rectangle with length 12 cm and breadth 7 cm",
"Find the supplementary angle of 156°"), 68 ipm_textbook, 85 ai_generated.

**Area (187)**

| Shape | Count | Notes |
|---|---|---|
| Rectangle area, L and B given | 18 | 1 with mixed units (1.2 m × 50 cm) |
| Square area, side given | 12 | 1 decimal (6.1 cm) |
| Rectangle perimeter / square perimeter, sides given | 19 / 12 | |
| Triangle area, base and height given | 23 | 1 decimal (5.2 × 2.9) |
| Triangle or hexagon perimeter, sides given | 4 | |
| Area, then count or cost (tiles, cans, ₹, seed) | 23 | 18 ai; often "floor minus pillar" first |
| Rectangle minus a piece (window, mat, corner cut) / path or border | 5 / 8 | all ai |
| Reverse or chain (perimeter → side → area, compare two) | 27 | 16 ipm |
| Rectangle from perimeter plus a relation (L = 2B, L = B + 5) | 10 | a bar-model job |
| Triangle area, other (right-angle sides, reverse) | 10 | |
| Triangle or hexagon perimeter, reverse or algebraic sides | 14 | |
| Circle | 2 | |

There are **no L-shapes or parallelograms** asked in Grade 5 area.

**Angles (156)**

| Shape | Count | Notes |
|---|---|---|
| Supplement of a given angle (incl. "x° and 116° on a line") | 42 | 40 templated, 2 ipm with ½ and ¼ |
| Complement of a given angle | 33 | 31 templated, 2 ipm |
| Story: one unknown on a line or in a right angle | 5 | ai (fan 58°, ?, 75°) |
| Crossing lines, round a point (vertically opposite, "the other three") | 5 | |
| Two-step: angle next door then halve, bisectors, complement + supplement | 7 | |
| Relation by parts or algebra (x and 3x, "equal and supplementary") | 15 | |
| Complement of an expression, (38 − x)° | 4 | |
| Clock hands / compass turns | 12 / 9 | |
| Parallel lines / triangle angle sum | 3 / 3 | |
| Naming or "which statement is true" | 14 | no computation |
| Puzzles (multiples of 7 and 11, spokes, counting acute angles) | 4 | authored |

**Triangles (41):** third angle from two given (some then classify) 9; three given, classify 1; isosceles base
angles or cases 5; angles from a relation (3 : 5 : 7, x, 2x, 3x) 7; side rules and counting triangles 10;
right-angle test from sides (6-8-10) 4; exterior angle 2; other 3.

**What the lessons hold for a generator**

- Figure specs (`src/lib/figures/types.ts`) hold **labels, not geometry**: `rectangle` has `length`/`breadth`
  strings ("12 cm"), `square`, `proportion` (drawing only), `grid` (≤ 12); `triangle` has `sides.ab/bc/ca`,
  `angles.a/b/c`, `height` labels; `angles` has a `layout` (`onLine` 180, `inRightAngle` 90, `aroundPoint` 360,
  `crossing`, `single`) and `parts[]` of `{label, size?}` with `size` drawing only and the unknown `"?"`; `polygon`
  corners sit on a 0–12 grid **not to scale** (25 cm × 5 cm is drawn 10 × 5). So a checker trusts **parsed label
  values** and nothing drawn; the generator draws its own coordinates from those values.
- I parsed every lesson's first figure, worked out the answer from its labels and compared it with the key:
  **80** angle questions (45 `onLine`, 35 `inRightAngle`) have one `"?"`, labels that parse (including "100½°",
  "98 1/4°") and total − known = key. One IPM figure draws 98¼° as `size: 98`: sizes are pictures, not data.
  **85** area questions (rectangle area 28, perimeter 31, triangle ½ × b × h 23, triangle perimeter 3) give labels ×
  formula = key. **6** triangle-angle-sum questions have two numeric angles and one `"?"`. 27 area lessons have no
  figure, 21 a rectangle with a `"?"` side, 29 a key that comes later (tiles, cost, border).
- Lessons already **say** the pictures, statically: "let me box it in ... the two corner pieces fit together"
  (V301), "standing where the two angles meet ... a half turn" (V03), "tear the 3 corners off ... they always make a
  straight line" (022_02). And their distractors make good lopsided options: V301 offers 84 (not halved), V317 38
  (the perimeter), V208 208 (the area), 022_02 112 (added, never subtracted).

---

## 2. Three visual variants

Questions used (real bank ids):
**R** `VAR_G5_vary_perimeter_area_V317`, rectangle 12 cm × 7 cm, area 84 sq. cm.
**T** `VAR_G5_vary_perimeter_area_V301`, triangle base 7 cm, height 12 cm, area 42 sq. cm.
**S** `VAR_G5_vary_angles_V03`, supplementary angle of 156° = 24°.

### Variant A: "Twin stage" (shape on top, working flows down below)

A pinned **stage** (about 200 px) on top where the shape moves; below it, the version-2 **working column** (one
numeric line per idea, notes built from flying copies, history faded). Copies fly from the shape's labels into the
note; results fly back up onto the shape. Drawn to scale when the numbers allow (whole numbers ≤ 30), else a sketch.

```
 R1 "Here is our rectangle, twelve   R2 "One row of squares along the
     long and seven wide."               top. Twelve of them."
 +----------------------------+     +----------------------------+
 |         12 cm              |     |         [12] cm            |
 |  +--------------------+    |     |  +--------------------+    |
 |  |     Area = ?       |7cm |     |  |####################|7cm |
 |  +--------------------+    |     |  +--------------------+    |
 +----------------------------+     +----------------------------+
 R3 "There is room for seven rows."  R5-R6 "Seven rows of twelve. Twelve
                                          times seven is eighty four."
 +----------------------------+     +----------------------------+
 |  +--------------------+    |     |  +--------------------+    |
 | 1|####################|[7] |     |  |#### Area = ? ######|7cm |
 | :|####################|    |     |  +--------------------+    |
 | 7|####################|    |     |----------------------------|
 |  +--------------------+    |     |   12 x 7   ->   84         |
 +----------------------------+     +----------------------------+
```
R4 is the child's choice (section 6). R7 "So the area is eighty four square centimetres": 84 flies up into
"Area = ?", the line is ringed. **Check (R8):** "Count it the other way: twelve columns of seven." Rows re-tint as
columns; `7 × 12 = 84` is written and ticked.

```
 T2 "Box it in: a rectangle with     T6 "Each corner turns over and
     the same base and height."          lands on the triangle. Exact fit."
 +----------------------------+     +----------------------------+
 |      +-/\----+             |     |      +-/\----+             |
 |      |/: \   | 12 cm       |     |      |/##\   |             |
 |      / :  \  |             |     |      /####\  |             |
 |     /__:___\_+  7 cm       |     |     /######\-+             |
 |----------------------------|     |----------------------------|
 |                            |     |  7 x 12 = 84               |
 +----------------------------+     +----------------------------+
```
T1 "Here is our triangle. Base seven, height twelve." T3 child's choice. T4 "The box is seven times twelve": note
`7 × 12` from the two labels, drops in as `84`. T5 lights the two corners outside the triangle. T6 turns each corner
180° about the middle of its slanted side; it lands exactly on the half of the triangle beside it. T7 "So the
triangle is half the box": note `84 ÷ 2`, drops in as `42`. T8 "The area is forty two square centimetres", ringed.
**Check (T9):** "Two triangles of forty two make the whole box": `42 + 42 = 84`, ticked, triangle and corners
glowing in two colours.

```
 S3 "A straight line is a half       S5-S6 "One eighty take away one
     turn. Watch the arm turn."          fifty six is twenty four."
 +----------------------------+     +----------------------------+
 |        .--[180]--.         |     |        .--------.          |
 |      /   156°      \       |     | 24°  /   156°    \         |
 |  ---o=================     |     |  ---o-------------         |
 |----------------------------|     |----------------------------|
 |                            |     |  180 - 156 = 24   (24)     |
 +----------------------------+     +----------------------------+
```
S1 "Here is one hundred and fifty six degrees, on a straight line" (156° wedge, "?" for the rest). S2 child's choice
(90, 180, 360). S3 the arm sweeps from one end of the line to the other, drawing a faint half-disc **meter** marked
180°. S4 note `180 − 156` from the meter's 180 and the wedge's 156. S6 "24°" flies up into the "?", ringed.
**Check (S7):** "One fifty six and twenty four make the straight line": both wedges slide into the meter and fill it
with no gap; `156 + 24 = 180`, ticked. A complement uses a quarter-disc meter (90), round a point a full disc (360).

### Variant B: "The shape is the board" (no working column)

Labels lift off the edges and meet inside the shape as a working chip; the chip becomes the result, which replaces
the "?". Finished chips shrink into a receipt strip in the corner, the only history.

```
 R "Twelve and seven meet inside."   T "Fold the corners in: half."     S "The gap is 180 − 156."
 +------------------------+         +------------------------+         +------------------------+
 |  +------------------+  |         |    +-/\----+  [84 / 2] |         |       .--------.       |
 |  |####[12 x 7]######|  |         |    |/##\   |           |         | [180-156] 156°  \      |
 |  +------------------+  |         |    /####\--+           |         |  ---o------------      |
 |          receipt: -    |         |   receipt: 7x12=84     |         |       receipt: -       |
 +------------------------+         +------------------------+         +------------------------+
```
R: squares wash in; chip `12 × 7` becomes 84 and slides into "Area = ?"; check: chip flips to `7 × 12`. T: chip
`7 × 12 → 84` in the box, corners fold in, a sticky `÷ 2` joins, 42 drops into the triangle; check `42 + 42 = 84`. S:
"180" appears at the line's end, chip `180 − 156` sits in the gap and becomes 24°; check: the arm sweeps across both.
Smallest and calmest, but it breaks "history stays visible", and chains (border = outer − inner, then × cost) pile
chips onto the figure.

### Variant C: "Pieces and meters" (manipulative first)

The shape is cut into **pieces** that move to a **meter**: a tray of unit squares, a ruler the border unrolls onto,
a half-disc 180° meter. The working line is written at the end, from what the meter shows.

```
 R "Deal the squares out in rows."   T "Two triangles make a slanted    S "Lay one fifty six in the
                                        shape. Slide a piece across."      meter. The gap is the answer."
 +------------------------+         +------------------------+         +------------------------+
 |  +------------------+ 7|         |    _____________       |         |    .---180 meter--.    |
 |  |##################|  |         |   /\  copy    /  -> [] |         |   /####156####|gap \   |
 |  |######            |  |         |  /__\________/         |         |  o-----------------    |
 |  tray [#][#][#] ...    |         |  then: 7 x 12 box      |         |                        |
 +------------------------+         +------------------------+         +------------------------+
```
R: squares deal into rows with a running count "12, 24 ... 84" (one phrase); check: they regroup as 8 tens and 4
ones. T: a copy turns 180° and joins the triangle as a parallelogram, whose end piece is cut and slid across to make
the 7 × 12 box (the "parallelogram sheared into a rectangle" move). S: the gap is lifted out as a 24° wedge. Most
concrete, but it needs exact scale everywhere (refuses decimals and big sides), the most new art, and it reads like
measuring rather than calculating.

---

## 3. Recommendation

**Variant A (twin stage).** It keeps every settled rule (note before result, history visible, one move per phrase),
reuses the version-2 working column and most of its truth rules, and chains (border = outer − inner, then ÷ 4 tiles)
are just more lines under one stage. The stage carries the "why" in one to three moves per scene. Borrow C's
**meter** as the check for every angle scene, and C's parallelogram move for later grades.

**First slice, in this order:**
1. **One unknown on a straight line or in a right angle** (80): the simplest to check (exact sum of label values),
   the biggest block, and the arm sweep plus meter is the board's signature move.
2. **Triangle angle sum, one unknown** (6): "tear the corners onto the line", reusing the meter.
3. **Rectangle and square area and perimeter, triangle area and perimeter from given sides** (85): rows of
   squares, walking round, box and fold.

171 questions from one stage engine and four small generators.

---

## 4. Truth rules

`shapeProblems(scene)` sits beside `sceneProblems`. Rules about **numbers** are exact (rationals); rules about
**what the picture claims** are exact where the claim is the lesson, tolerant only where it is decoration.

**Numbers**
1. Each given comes from a lesson figure label that parses to one exact number and unit ("12 cm", "100½°"), and
   that number appears in the question text.
2. Each working line is a numeric equality with no letters, true exactly (`7 × 12 = 84`, `180 − 156 = 24`).
3. Each number in a line or note has a source: a stage measure (`stage:<id>`), an earlier line, or a constant the
   rule in use declares (`2` for half and for perimeter, `4` for a square, `90`, `180`, `360`). Nothing else, and
   spoken numbers are only numbers on screen.
4. Each working note equals the term it becomes (as today).
5. A measure revealed on the stage ("?" → "24°", "84 sq cm") equals the line value it flew from, in the right unit
   family (length, square units, degrees).
6. The ringed result equals the keyed option's single number, or the scene hands back to the lesson's own later
   beats at a beat where the lesson writes the scene's result (the equations rule).

**Picture claims**
7. **Sum:** wedges on a line, in a right angle or round a point are drawn from the exact values, so drawn sizes add
   to exactly 180, 90 or 360, and the label values add to the same total.
8. **Fit (cut and turn):** a moved piece's vertices after the move are an exact rigid transform (translate, or turn
   90°, 180° or 270° about a rational point) of those before; afterwards the pieces cover the target exactly (same
   vertex sets, shoelace areas add up, no overlap). For T: box (0,0)–(7,12), apex (3,0); the left corner turns about
   (1.5, 6) onto (0,12),(3,12),(3,0), the right corner about (5, 6) onto (3,12),(7,12),(3,0).
9. **Half:** the drawn triangle's shoelace area is exactly half the drawn box; its base and apex lie on box edges.
10. **Squares:** drawn only to scale: columns = length, rows = breadth, whole numbers ≤ 30, cell ≥ 12 px at 390 px.
11. **Walk:** the walker visits each edge once and ends where it started; each label it picks up is its edge's, and
    opposite sides of a rectangle carry equal values.
12. **Sketch honesty:** a larger value is never drawn shorter than a smaller one, and no move asks the child to read
    a size off the picture.
13. **Triangle drawn from angles:** drawn angles match the labels within 0.5° (trigonometry gives irrational
    corners). Drawing faithfulness only, never a source of the answer.

**As today:** one move per phrase; at most two turns, one working choice each, kind replies; no forbidden words;
every move points at something there; every token shown once; ends on a ticked check.

**Refusals (the ordinary lesson plays):** a label that is not one number (algebra "(2a + 6) cm", "length − 6",
parts "2 parts", words "cut in half", "obtuse", or two "?"); mixed units in one figure; a key that is not one number
in the right unit family ("None of these", "21 and 15", "Right angle", "7 × 12"); the lesson's written result
disagrees, or the lesson answers before the figure work; no first figure, or a kind or layout the generator does not
know (`crossing`, `single`, `clock`, `compass`, `polygon`, `circle`, `barModel`); decimal sides for a squares scene
(allowed as a sketch; refused if the result has more than 2 decimals); a stage that cannot fit 390 px.

---

## 5. Data contract

New files: `src/lib/living/shape/{types,build,stage,checks}.ts`, `src/components/living/ShapeBoard.tsx`. The
working column reuses `FlowLine`, `Frame` and `Note` from `flow.ts`.

```ts
// src/lib/living/shape/types.ts
export type Pt = [number, number];                   // drawing units; generators use whole numbers or halves
export type Unit = 'cm' | 'm' | 'mm' | 'sq cm' | 'sq m' | '°';

export interface Measure {                           // value is the truth; text = format(value, unit) unless unknown
  id: string; value: number; unit: Unit; text: string; unknown?: boolean;
  on: { item: string; edge: number } | { item: string; corner: number } | { item: string; inside: true };
}

export type StageItem =
  | { id: string; kind: 'poly'; points: Pt[]; role: 'figure' | 'box' | 'piece'; ink?: Ink }
  | { id: string; kind: 'wedge'; at: Pt; start: number; sweep: number; radius: number; ink?: Ink }  // degrees
  | { id: string; kind: 'meter'; at: Pt; total: 90 | 180 | 360; radius: number }
  | { id: string; kind: 'rows'; origin: Pt; cols: number; rows: number }                            // to scale only
  | { id: string; kind: 'walker'; on: string };

export type Move = { translate?: Pt; rotate?: { about: Pt; deg: 90 | 180 | 270 } };

export type StageOp =
  | { op: 'show' | 'hide'; ids: string[] }            // every item is declared up front, hidden until shown
  | { op: 'move'; id: string; by: Move }              // rigid, checked exactly
  | { op: 'sweep'; wedge: string; to: number }        // the arm turns until the wedge spans `to` degrees
  | { op: 'rows'; id: string; upTo: number }          // rows 1..upTo slide in
  | { op: 'tint'; id: string; as: 'rows' | 'columns' }
  | { op: 'walk'; walker: string; edges: number[] }
  | { op: 'reveal'; measure: string; from: string }   // "?" becomes the value, flying up from a line token
  | { op: 'light'; ids: string[]; ink?: Ink };

export type Claim =                                   // each checked by rules 7 to 11
  | { kind: 'sum'; wedges: string[]; measures: string[]; total: 90 | 180 | 360 }
  | { kind: 'half'; part: string; whole: string }
  | { kind: 'fits'; pieces: string[]; target: string }
  | { kind: 'squares'; rows: string; length: string; breadth: string }
  | { kind: 'walk'; walker: string; poly: string };

export interface ShapeAsk extends StepAsk { lopsided?: Record<number, StageOp[]> }  // played, then undone
export interface ShapeFrame extends Omit<Frame, 'ask'> { stage?: StageOp[]; ask?: ShapeAsk }
export interface ShapeStep { line?: FlowLine & { kind: 'calc' | 'check' }; frames: ShapeFrame[] }

export interface ShapeScene {
  kind: 'shape'; id: string; title: string; scale: 'exact' | 'sketch';
  stage: { width: number; height: number; items: StageItem[]; measures: Measure[] };
  steps: ShapeStep[];                                 // one idea each: zero or one working line
  claims: Claim[];
  result: { measure: string; value: number; unit: Unit };
}
```

- **Cursor and state.** `Cursor` stays `{ line, frame }` with `line` = step index, so `allCursors` and `livingPlan`
  work unchanged. `stageAt(scene, cursor)` gives the stage after a frame (visible items, transforms, sweeps,
  revealed measures, lights); `flowOf(scene)` gives a `FlowScene`-shaped view of the steps with lines, plus a
  cursor map, for the working column. `Frame.from` and `Note.from` accept `stage:<measureId>`.
- **Line kind `calc`:** both sides evaluated in exact rationals (`build/rational.ts`), no letters. The per-line
  checks in `sceneChecks.ts` (text matches tokens, ids, sources, notes, forbidden words) are shared; the
  solve-specific ones are not. Lines need a `×` token (today a token is a signed term, bracket, equals or fraction).

```ts
// src/lib/living/shape/build.ts
export interface ShapeInput {
  questionId: string; questionText: string;   // "area" vs "perimeter", and the givens check
  figure: FigureSpec;                         // the lesson's first figure op (givens only)
  writes: string[];                           // the lesson's written lines: its own result must agree
  keyedText: string;                          // the correct option's text
}
export function buildShapeScene(input: ShapeInput): ShapeScene | null;   // null = refuse
// → buildAngleScene (angles onLine / inRightAngle), buildAngleSumScene (triangle, two angles),
//   buildRectScene (area or perimeter), buildTriangleAreaScene (bc + height)

// src/components/living/ShapeBoard.tsx: stage SVG and working column in one positioned container,
// so flights share coordinates. GSAP, transform and opacity only.
export interface ShapeBoardProps {
  scene: ShapeScene; cursor: Cursor; cursorKey: number; animate: boolean; reducedMotion: boolean;
  lopsided?: { choice: number } | null; size?: 'compact' | 'full';
}
```

**Registry.** Today `LIVING_NODES` and `livingFromLesson` are wired to equations and `TeachPlayer` renders
`FlowBoard` directly. Proposed, shared by all boards:

```ts
// src/lib/living/registry.ts (server)
export interface LivingBuilder {
  nodes: string[];
  build(q: { id: string; text: string; beats: TeachBeat[]; keyedText: string }): LivingLessonData | null;
}
export const LIVING_BUILDERS: LivingBuilder[] = [equationsBuilder, geometryBuilder /* ← board 6's line */];
// src/components/living/boards.ts (client)
export const LIVING_BOARDS = { flow: FlowBoard, shape: ShapeBoard /* ← board 6's line */ };
```
`LivingLessonData.scene` becomes `FlowScene | ShapeScene` (FlowScene gains `kind?: 'flow'`) and the route selects
the question text. After that one-time engine change, a board is new files plus one line in each registry.

**Motion.** Piece turn 900 ms `power2.inOut`; arm sweep 1,200 ms; rows slide 850 ms, 60 ms stagger; walker 400 ms
per edge; note hold 1.4 s. The stage never pans; only the working column scrolls. **Reduced motion:** pieces appear
in place with a ghost outline where they were; sweeps show the final wedge highlighted; rows and walks appear at once.

---

## 6. Child turns

At most two per scene. A lopsided choice plays out, is undone, and the turn is offered again.

| Scene | Choices (working one first; shuffled on screen) | What the lopsided choice does |
|---|---|---|
| Rectangle area (V317) | `12 × 7` / `12 + 7` / `2 × (12 + 7)` | `12 + 7`: only the top row and left column light, an L of 19; the inside stays empty. "We only counted the edge." `2 × (12 + 7)`: the walker runs round the border. "That's the walk round the edge." |
| Perimeter (V208, 13 × 16) | `13 + 16 + 13 + 16` / `13 + 16` / `13 × 16` | `13 + 16`: the walker stops at the far corner, half the border dark. "We're only halfway round." `13 × 16`: squares flood the inside. "That fills the inside." |
| Triangle area (V301) | `84 ÷ 2` / keep `84` / `84 × 2` | Keep 84: the fill spills over the slanted sides into the corners. "That counts the corners outside the triangle too." |
| Supplement / complement (V03) | `180°` / `90°` / `360°` | 90°: a quarter-disc meter; the 156° wedge sticks out past it. "One fifty six doesn't even fit in a corner." 360°: a full disc, half left empty. |
| Angle sum (022_02: 41°, 71°) | `180 − 112` / `180 − 41` / `180 + 112` | `180 − 41`: only the 41° corner comes off; the 71° corner and the "?" pile up on the meter. "Both corners we know take up room on the line." |
| Any: prediction on the last line | the result and two of the lesson's own distractors (24 / 34 / 336) | none; the result drops in either way, kind reply first |

---

## 7. Coverage estimate (Grade 5)

| Slice | What | Questions | Running total |
|---|---|---|---|
| 1 | One unknown on a line or in a right angle (45 + 35) | 80 | 80 (21%) |
| 2 | Triangle angle sum, one unknown | 6 | 86 (22%) |
| 3 | Rectangle and square area and perimeter, triangle area, triangle perimeter from sides | 85 | **171 (45%)** |
| 4 | Chains handing back to the lesson's ending: area then tiles, cans or cost; big minus small; borders; perimeter back to side; crossing lines and halving; third angle then classify; isosceles base angles | about 65 | about 236 (61%) |
| 5 | Relations by parts or algebra (x and 3x on a line, 3 : 5 : 7): the angle picture sets up the equation, then the equations board solves it | about 20 | about 256 (67%) |

Slices 1–3 are 129 auto_generated_v2, 22 variant_generator, 10 ipm_textbook and 10 ai_generated: mostly drill,
where a moving picture is seen most often.

**Left out (about 128):** clock hands (12) and compass turns (9), which need a turning board; naming and "which is
true" (14); side rules and counting triangles (10); right-angle tests and area from three sides (about 9); parallel
lines (3); complements of expressions (4); circles (2); rectangles from perimeter plus a relation (10, better on a
bar-model board); authored puzzles (about 10); ipm chains with no figure or mixed units.

---

## 8. Open questions for the owner

1. **Triangle area picture:** "box it in and fold the corners" (matches today's lessons) or "two copies make a
   slanted shape, then straighten it" (variant C, also teaches parallelograms)? I recommend the box.
2. **Squares only when exact:** unit squares only for whole-number sides up to 30; decimals and mixed units get a
   plain shape. Acceptable?
3. **75 near-identical supplement and complement drills:** the same scene with 2 or 3 phrasings each time, or play
   Living only the first few times a child meets this template?
4. **Clock and compass (21 questions):** a turning board later, or leave them on the ordinary lesson?
5. **Word problems whose key comes later** (tiles, cans, ₹; 23): animate the area, then hand back to the lesson's
   own ending, as equations do? I recommend yes.
