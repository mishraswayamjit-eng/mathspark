# Living Maths for Grade 4: coverage study and build plan

Status: design only, 28 Dec 2026 (Wave 4, item 4C of `design/NEXT-LEVEL-PLAN.md`). Nothing in this
document is built. No code, test or data file was changed to produce it.

## 1. Headline

| Stage | Grade 4 questions with a Living scene | Share of 2,074 | How sure |
|---|---|---|---|
| Today | 0 | 0% | measured (no `gr4_*` node is in any board's `nodes`) |
| 1. Registry lines only | **575** | 28% | **measured** by running the real recognisers |
| 2. Plus recogniser extensions | about 725 | 35% | estimate |
| 3. Plus three new boards | about 890 | 43% | estimate |
| Optional: place board on `gr4_units` | +48 | +2% | measured, needs an owner decision (section 9) |

For comparison, Grade 5 stands at 1,919 of 3,336 (58%). Grade 4 will stay lower because five of its
twenty chapters (puzzles, counting, data, calendar, definitions) are not sums that move.

All 2,074 Grade 4 questions already have an "Explain it to me" lesson in `src/data/teach/scripts.json`,
so every question that gets no scene keeps a full lesson.

## 2. How this was measured

**Method (measured, not mirrored).** A throwaway script, kept outside the repo in the session scratch
folder, was run with the repo's own `tsx` (`npx --no-install tsx <script>` from the repo root, so the
`@/` alias resolves). It imports `BOARDS` from `src/lib/living/registry.ts` and the lessons from
`src/data/teach/scripts.json`, reads every row of `data/bank/grade4/*.json`, and for each question and
each board calls the board's real `fromLesson(id, beats, keyedOptionText, node)` and then its real
`problems(scene)`. A question counts for a board only if a lesson comes back and `problems` is empty.
This is exactly what `livingLessonFor` does, minus the `nodes.has(node)` gate. The script wrote nothing
to the repo.

**Check on the method.** The same script over Grade 5, counting only boards that already serve the
node, gives 1,919. That is the published Grade 5 figure, so the harness agrees with production.

**What is measured:** every number in the "Stage 1" column, the per-board acceptance counts in section
3, the hand-back counts, the figure kinds in lessons, and the Grade 5 comparison.

**What is estimated:** Stages 2 and 3. Question shapes were counted with regular expressions over the
question text and over the lesson's first given line (numbers replaced by `N`). Those counts are real
but the regexes are rough, and the share of each shape a new recogniser would actually accept is a
judgement (roughly 60 to 70% of the shape, the yield the Grade 5 boards got). Treat Stage 2 and 3
numbers as plus or minus 20%.

**One caveat on the expressions board.** `exprFromLesson` only makes the integer number-line strip when
the node is `gr5_integers`. With a `gr4_*` node it makes equals-ladder scenes only, which is what
Grade 4 needs. No Grade 4 question depends on the strip.

## 3. What the existing recognisers accept (measured)

Scenes made per board if every board were allowed on every Grade 4 node. A question can appear under
two boards. "Any" is the union: 791 questions. Stage 1 registers only the boards that teach the
chapter's own idea (bold), which gives 575.

| Node | Questions | flow | expr | place | geometry | fractions | factors | bar | Any |
|---|---|---|---|---|---|---|---|---|---|
| gr4_equations | 134 | **77** | | 4 | | | | | 81 |
| gr4_algebra | 131 | | **50** | 3 | | | | | 52 |
| gr4_operations | 201 | | **70** | **52** | | | | 3 | 118 |
| gr4_numbers | 117 | | | **51** | | | | | 51 |
| gr4_decimals | 112 | | **4** | **51** | | | | | 52 |
| gr4_units | 103 | | | 60 | | | | **12** | 60 |
| gr4_ratio | 69 | | | 20 | | | | **15** | 24 |
| gr4_fractions | 142 | 1 | | 13 | | **48** | | | 56 |
| gr4_factors | 160 | | | 28 | | | **37** | | 57 |
| gr4_angles | 119 | 8 | | | **48** | | | | 50 |
| gr4_quads | 126 | 1 | | 36 | **61** | | | | 74 |
| gr4_triangles | 106 | | | 4 | **8** | | | | 12 |
| gr4_circle | 72 | | | 13 | 2 | | | | 14 |
| gr4_sequences | 86 | | 1 | 37 | | | | | 38 |
| gr4_squares | 70 | | | 20 | | | | | 20 |
| gr4_data | 77 | | | 14 | | | | | 14 |
| gr4_ages | 58 | | | 5 | | | | | 5 |
| gr4_time | 72 | | | 6 | | | | | 6 |
| gr4_puzzles | 61 | 1 | | 5 | | | | | 6 |
| gr4_counting | 58 | | | 1 | | | | | 1 |
| **Total** | **2,074** | | | | | | | | **791** |

The gap between 791 and 575 is almost all the place-value board animating one column sum inside a
chapter about something else (the last step of a perimeter, a sequence, an average). Grade 5 made the
same choice: the place board accepts 96 `gr5_interest` and 105 `gr5_percentage` questions and serves
neither chapter. This plan follows that precedent. A column sum under a sequence question teaches the
wrong thing.

Of the 575, about 47 hand back to the lesson's own ending (numbers 16, operations 9, quads 6,
factors 5, equations 3, ratio 3, decimals 2, triangles 2, angles 1). The rest end on the keyed answer.

### Why Grade 4 misses where Grade 5 hits

These are the findings that drive the plan.

1. **Grade 4 lessons use younger methods.** `Find the HCF of 35 and 28` is refused because the Grade 4
   lesson lists factors and draws a Venn of the lists. The factors board requires a lesson that already
   teaches with primes. The board is right to refuse; the fix is a listing mode, not a looser rule.
2. **Grade 4 numbers are small.** In `gr4_operations` 88% of questions have no number above 99. The
   place board's `columnable` needs a three-digit number or a decimal, so `46 − 41 = ?` is refused. The
   lessons solve these on a number line (12 number-line figures in the chapter). A column sum would be
   the wrong picture.
3. **Grade 4 figures are drawn with different figure kinds.** Triangle lessons draw a `polygon` with
   three corner labels (54 of 106 lessons); the geometry board only reads `angles`, `triangle` and
   `rectangle`. Third-angle questions (45 of them) are therefore almost all refused. Circle lessons
   draw a `circle` (49), which no board reads.
4. **Given lines carry a noun.** `3/4 of 24 sweets = ?` fails the fractions pattern `N/N of N = ?` by
   one word. Twelve lessons have exactly this line.
5. **Whole chapters have no board.** Sequences (86), squares (70), circle (72), time (72), ages (58).

## 4. Coverage table per node

"Stage 1" is measured. "After extension" and "After new board" are estimates and include the stage
before them. Phases are in section 6.

| Node (chapter) | Questions | Now | Stage 1: registry | After extension | After new board | Board(s) | Phase |
|---|---|---|---|---|---|---|---|
| gr4_operations (Operations and BODMAS) | 201 | 0 | 116 | 116 | 136 | place, expr; number line | 1, 3 |
| gr4_equations (Equations) | 134 | 0 | 77 | 82 | 82 | flow | 1, 7 |
| gr4_quads (Quadrilaterals) | 126 | 0 | 61 | 76 | 76 | geometry | 1, 2 |
| gr4_decimals (Decimal fractions) | 112 | 0 | 52 | 58 | 63 | place, expr; number line | 1, 7, 3 |
| gr4_numbers (Number system) | 117 | 0 | 51 | 57 | 62 | place; number line | 1, 7, 3 |
| gr4_algebra (Algebraic expressions) | 131 | 0 | 50 | 60 | 60 | expr | 1, 7 |
| gr4_fractions (Fractions) | 142 | 0 | 48 | 66 | 66 | fractions | 1, 4 |
| gr4_angles (Angles) | 119 | 0 | 48 | 56 | 56 | geometry | 1, 2 |
| gr4_factors (Factors and multiples) | 160 | 0 | 37 | 59 | 59 | factors | 1, 4 |
| gr4_ratio (Ratio) | 69 | 0 | 15 | 30 | 30 | bar | 1, 5 |
| gr4_units (Decimal units) | 103 | 0 | 12 | 12 | 12 | bar (place: +48, decision 2) | 1 |
| gr4_triangles (Triangles) | 106 | 0 | 8 | 38 | 38 | geometry | 1, 2 |
| gr4_ages (Ages) | 58 | 0 | 0 | 14 | 18 | bar; number line | 5, 3 |
| gr4_sequences (Sequence and series) | 86 | 0 | 0 | 0 | 40 | number line | 3 |
| gr4_circle (Circle) | 72 | 0 | 0 | 0 | 40 | geometry, circle stage | 6 |
| gr4_squares (Squares) | 70 | 0 | 0 | 0 | 35 | square array | 8 |
| gr4_time (Time and calendar) | 72 | 0 | 0 | 0 | 15 | number line | 3 |
| gr4_data (Data handling) | 77 | 0 | 0 | 0 | 0 | none | |
| gr4_puzzles (Puzzles, magic squares) | 61 | 0 | 0 | 0 | 0 | none | |
| gr4_counting (Counting) | 58 | 0 | 0 | 0 | 0 | none | |
| **Total** | **2,074** | **0** | **575** | **about 725** | **about 890** | | |

## 5. The four groups

### (a) Existing board, registry line and tests only: 575 questions

Add the node to the board's `*_NODES` set. No recogniser change.

| Board | Add nodes | Scenes |
|---|---|---|
| flow (`FLOW_NODES`) | `gr4_equations` | 77 |
| expr (`EXPR_NODES`) | `gr4_algebra`, `gr4_operations`, `gr4_decimals` | 50 + 70 + 4 |
| place (`PLACE_NODES`) | `gr4_numbers`, `gr4_operations`, `gr4_decimals` | 51 + 52 + 51 |
| geometry (`GEOMETRY_NODES`) | `gr4_angles`, `gr4_quads`, `gr4_triangles` | 48 + 61 + 8 |
| fractions (`FRACTIONS_NODES`) | `gr4_fractions` | 48 |
| factors (`FACTOR_NODES`) | `gr4_factors` | 37 |
| bar (`BAR_NODES`) | `gr4_ratio`, `gr4_units` | 15 + 12 |

Operations and decimals are served by two boards; the union is 116 and 52. `BOARDS` order (place
before expr) already decides who wins, as in Grade 5. The journey board accepts one Grade 4 question
and is not registered.

Shape detail inside the 575 (regex counts): equations given as a plain equation 59 of 61 and
box equations (`8 + ? = 23`) 12 of 13; BODMAS expressions 49 of 55; single × or ÷ 16 of 20;
place and face value 27 of 36; complement and supplement 40 of 56; rectangle area 32 of 46 and
perimeter 28 of 54; LCM 18 of 24; compare two fractions 9 of 11.

### (b) Existing board with a modest recogniser extension: about +150

| Board | Extension | Shapes it unlocks (counted) | Estimated gain |
|---|---|---|---|
| geometry | Read a `polygon` figure with three corner labels as a triangle with two angles, and with four corner labels as a quadrilateral summing to 360°. Read angles round a point and crossing lines (`Lines cross: one angle is 22°`). Read the perimeter given lines `Rectangle: length N cm, width N cm. Perimeter = ?` drawn as `polygon` | third angle 45 (2 covered now); quad angle sum 12 (0 covered); refused quads with a polygon figure 30; refused angles with an `angles` figure 25 | triangles +30, quads +15, angles +8 |
| fractions | Allow an item word in `N/N of N <item> = ?`; mixed numbers in add and subtract (`2 3/4 + 1 5/6 = ?`); "which is smallest of four" as repeated compare | `of N sweets` 12 lessons; mixed 13; order of several 12 | +18 |
| factors | **Listing mode:** when the lesson lists `Factors of 35: 1, 5, 7, 35`, build the scene from factor pairs and a Venn of the two lists, not prime trees. Digit-test forms `Divisible by 6? 2,134 3,471 ...` and `Is 4,518 divisible by 9?` | `HCF of N and N = ?` refused 17; divisibility lists 9; `N★N★` 4 | +22 |
| bar | Recipes exist (`buildRatio`, `buildUnitCost`, `buildProportion`); extend the lesson reader to Grade 4 wording for "simplest form" and "given one part". New recipe **sum and difference / times as many** for ages (`Sunita is 30, Pari is 6 ...`), 14 lessons already draw a `barModel` | ratio: simplify 12 uncovered, share 18 uncovered, unitary 14; ages: 25 sum-difference-times | ratio +15, ages +14 |
| flow | `x/4 = 5`, `y/4 − 8 = 0` (multiply both sides: SCALE-UP step E, not built yet) | 4 refused | +5 |
| expr | Substitution lessons that give values in the question line, not in a label (`If a = 3, find 4a`) | evaluate-at-values 61, 37 covered | +10 |
| place | Place value lines with the place named in brackets; single-operation decimals whose answer line carries a unit | numbers 9, decimals 8 | +12 |

Every extension keeps the board's rule: the scene is built from the lesson's own numbers, recomputed
exactly, and refused if any line disagrees.

### (c) Needs a new board: about +165 (designs in section 7)

| New board | Chapters | Shapes | Grade 4 estimate | Reuse |
|---|---|---|---|---|
| N1 Number line (hops) | sequences, operations, time, numbers, decimals, ages | constant-step and constant-times sequences, two-digit + and − by counting on, durations, rounding, "between" | +90 | Grade 5 sequences (114 questions, none served; 46 are arithmetic or geometric) |
| N2 Circle stage (inside the geometry board) | circle | radius and diameter, circumference and area with π = 22/7 | +40 | later grades |
| N3 Square array | squares | n × n as a dot array, square root as the side | +35 | Grade 5 squares (170 questions, none served) |

Ninety-four Grade 4 lessons that get no scene in Stage 1 already draw a `numberLine` figure
(sequences 21, time 19, operations 12, decimals 8, factors 6, ages 5, numbers 5, others 18), so N1 has
figures to agree with from day one.

### (d) Not worth animating: about 330 questions

- **gr4_puzzles (61), gr4_counting (58):** magic squares, counting triangles in a figure, arrangements.
  One-off reasoning; the lesson's table or figure is already the right teaching.
- **gr4_data (77):** reading a bar chart or table. The figure is the lesson. The 23 averages could one
  day use the bar board (levelling bars) but are not worth a phase now.
- **gr4_time, calendar part (33 of 72):** day-of-the-week and leap-year reasoning.
- **Definitions and "which of these" questions** across geometry (about 45: types of angle, names of
  triangles, properties of quadrilaterals, parts of a circle), Roman numerals (24 in `gr4_numbers`),
  primes (23 in `gr4_factors`).
- **Clock and compass (24 clock + 6 compass in `gr4_angles`, 8 clock in `gr4_time`):** the owner
  already decided these stay on the ordinary lesson (`DECISIONS.md`). A clock board would be the fourth
  new board; it is left out because the brief caps new boards at three and it serves about 30 questions.

## 6. Ranked build list

Each phase is sized for one coding agent. Gains are Grade 4 questions. Every phase runs
`npx tsc --noEmit` and `npx vitest run` before it is handed back.

| # | Phase | Gain | Running total | Kind |
|---|---|---|---|---|
| 1 | Switch on: registry lines, Grade 4 switch, floors, gentle profile | 575 (measured) | 575 | config + tests |
| 2 | Geometry reads Grade 4 figures | about +53 | 628 | extension |
| 3 | Number line board (N1) | about +90 | 718 | new board |
| 4 | Fractions wording and factors listing mode | about +40 | 758 | extension |
| 5 | Bar: ratio wording and the ages recipe | about +29 | 787 | extension |
| 6 | Circle stage (N2) | about +40 | 827 | new stage |
| 7 | Small relaxations: flow `x/n`, expr substitution, place lines | about +27 | 854 | extension |
| 8 | Square array board (N3) | about +35 (and Grade 5 squares) | about 890 | new board |

### Phase 1: switch on Grade 4 (575 questions)

- **Files touched:** `src/lib/living/fromLesson.ts` (`FLOW_NODES`), `expr/fromLesson.ts`,
  `place/fromLesson.ts`, `geometry/fromLesson.ts`, `fractions/fromLesson.ts`, `factors/fromLesson.ts`,
  `bar/fromLesson.ts` (one set each); `src/lib/living/registry.ts` (Grade 4 switch in
  `livingLessonFor`, and Grade 4 ids added to each board's `samples`); the teach route only if the
  switch is read there; a new `src/lib/living/profile.ts` (section 8); `src/lib/living/showcase.ts` if
  the topic page should list Grade 4 lessons.
- **Not touched:** recognisers, generators, truth rules, board views.
- **Tests to add:** new `src/lib/__tests__/livingGrade4.test.ts`, built like `livingPlace.test.ts`:
  - for every Grade 4 bank row in a registered node, call `livingLessonFor`; every lesson returned must
    have `boardOf(scene).problems(scene)` empty and a sound plan (`livingPlan`, one beat per frame);
  - every scene either ends on the keyed option or has a non-empty `after`;
  - per-node floors, pinned from this study: equations 77, algebra 50, operations 116, numbers 51,
    decimals 52, units 12, ratio 15, fractions 48, factors 37, angles 48, quads 61, triangles 8;
    total at least 575;
  - with the Grade 4 switch off, `livingLessonFor` returns null for every `gr4_*` node and Grade 5
    is unchanged (the 1,919 floor tests still pass);
  - `livingRegistry.test.ts` picks up the new Grade 4 samples automatically.
- **Review before release:** the owner plays ten scenes per board in `/dev/living/boards?q=<id>`.

### Phase 2: geometry reads Grade 4 figures (about +53)

- **Files:** `geometry/fromLesson.ts` (accept `polygon` with corner labels; angles round a point),
  `geometry/build.ts` and `geometry/checks.ts` (quadrilateral 360° sum, vertically opposite, full turn),
  `geometry/types.ts` if a new check kind is needed, the geometry view for the four-corner stage.
- **Tests:** `livingGeometry.test.ts`: a third-angle polygon lesson, a quadrilateral angle lesson, a
  lines-cross lesson each make a scene with no problems; a mutated scene (wrong corner, sum not 180 or
  360) is caught. `livingGrade4.test.ts` floors raised to the new measured counts for triangles, quads,
  angles. Grade 5 floors unchanged.

### Phase 3: number line board, N1 (about +90)

- **Files (new):** `src/lib/living/line/{types,build,checks,fromLesson,index}.ts`,
  `src/components/living/line/`, one line in `BOARDS` and one in `BOARD_VIEWS`. Serves
  `gr4_sequences`, `gr4_operations`, `gr4_time`, `gr4_numbers`, `gr4_decimals`, `gr4_ages`, and
  `gr5_sequences`. In `BOARDS` it goes after place and expr, so they keep what they serve today.
- **Tests:** new `livingLine.test.ts` (recipes, truth rules catch each kind of lie, layout fits a
  360 px phone); floors per node pinned from the run; `livingGrade4.test.ts` total raised.

### Phase 4: fractions wording, factors listing mode (about +40)

- **Files:** `fractions/fromLesson.ts` (`parseGiven`), `fractions/build.ts` (mixed numbers),
  `fractions/checks.ts`; `factors/fromLesson.ts`, `factors/build.ts`, `factors/checks.ts`,
  `factors/layout.ts` (lists and Venn of factors), `factors/digitFromLesson.ts` (list forms).
- **Tests:** `livingFractions.test.ts` and `livingFactors.test.ts`: one lesson per new form; a listing
  scene with a missing factor or a wrong "in both" is caught; Grade 4 floors raised; Grade 5 floors
  (220 and 223) unchanged.

### Phase 5: bar, ratio wording and ages (about +29)

- **Files:** `bar/fromLesson.ts`, `bar/recipes.ts` (new `buildSumDifference`), `bar/checks.ts`;
  `BAR_NODES` gains `gr4_ages`.
- **Tests:** `livingBar.test.ts`: recipe test, a mutated ages scene is caught, `CHAPTER_FLOOR` gains
  `gr4_ratio` and `gr4_ages`.

### Phases 6 to 8

- **6 Circle stage:** `geometry/*` plus a circle stage in the geometry view; `GEOMETRY_NODES` gains
  `gr4_circle`. Tests in `livingGeometry.test.ts`; floor for `gr4_circle`.
- **7 Small relaxations:** `build/linear.ts` and `fromLesson.ts` (`x/n`), `expr/fromLesson.ts`,
  `place/fromLesson.ts`. Tests in the three existing test files; floors raised.
- **8 Square array:** new `src/lib/living/squares/`, a view, registry lines, `livingSquares.test.ts`;
  serves `gr4_squares` and `gr5_squares`.

Phases 2, 4, 5 and 7 touch different boards and can run in parallel after Phase 1. Phases 3, 6 and 8
add files and can run beside them. Only `registry.ts`, `boardViews.tsx` and `livingGrade4.test.ts` are
shared; the lead merges those lines.

## 7. New board designs

All three follow the house rules: built by deterministic code with exact arithmetic
(`src/lib/living/build/rational.ts`), at most two turns for the child, a visual check at the end,
refused unless `problems()` is empty and the answer matches the key or the lesson's ending takes over.

### N1. Number line (hops)

**Purpose.** The Grade 4 picture for adding, taking away and patterns: a line, a marker, and hops.
It replaces the column sum where numbers are small, and it is the only honest picture of a sequence.

**Question shapes.** (1) `12, 19, 26, 33, ?` constant step; (2) `2, 6, 18, ?` constant times;
(3) steps that grow by a constant; (4) `46 − 41 = ?` and `81 + 6 = ?` by counting on through a ten;
(5) duration from 9:40 to 11:15 as hops to the next hour; (6) round 4,749 to the nearest hundred;
(7) age now and in 6 years. Recogniser input: the lesson's given line plus its `numberLine` figure
(`min`, `max`, `points`, `hops`), which must agree with the scene.

```
 Find the next number:  12, 19, 26, 33, ?

        +7        +7        +7        +7
      ╭────╮    ╭────╮    ╭────╮    ╭ ─ ─╮
  ────●─────────●─────────●─────────●─────────○────
      12        19        26        33        ?

  19 − 12 = 7      26 − 19 = 7      33 − 26 = 7        (working, one line per hop)
  33 + 7 = (40)                                         (answer, ringed)
```

**Scene steps.**
1. The line draws; the given numbers drop on as dots, in order.
2. One hop arc at a time: the arc draws, its working line appears (`19 − 12 = 7`), the label lands on
   the arc. The first hop is spoken slowly; later hops are quicker.
3. Turn for the child: "What is the jump each time?" (options from the lesson's own numbers).
4. The next hop is drawn dashed, the answer line is worked (`33 + 7 = 40`), the dot fills, the answer
   is ringed.
5. For sums: hop to the next ten first (`46 → 50` is `+4`), then the rest, then add the hops.

**Visual check.** The marker runs back along the line from the answer, undoing each hop
(`40 − 7 = 33`), and lands on the last given number; then a tick. For sums, the opposite sum is shown
(`41 + 5 = 46`).

**`problems()` rules.**
- Dots are in increasing position order and each dot's position matches its value on one linear scale.
- Every hop label equals `to − from` exactly (or `to ÷ from` for a times hop); every working line is a
  true sum.
- The rule stated (`+7`, `×3`, "jump grows by 2") holds for every pair of given terms, not only the
  last. A sequence with any exception is refused.
- The answer equals the last term with the rule applied, and equals the keyed number.
- Layout: no more than 8 dots, labels do not overlap at 360 px, values with more than 5 digits refused.
- Refuse: two interleaved sequences, squares and Fibonacci-type rules, a gap in the middle with two
  possible rules, any lesson that writes its answer before its working.

### N2. Circle stage (inside the geometry board)

**Purpose.** Radius, diameter, circumference and area for Grade 4, where the lesson's given line is
already fixed: `Circle: radius 21 cm. Area = ? (π = 22/7)` (11 lessons), `Circle: diameter 14 cm.
Circumference = ?`, `Circle: radius = 7 cm. Diameter = ?`. It is a new stage and a new check kind in
the geometry board, not a separate board, so the twin stage, `keyedNumber` and the hand-back code are
reused.

```
  Circle: radius 7 cm.  Circumference = ?   (π = 22/7)

        ╭───────╮            2 × 22/7 × 7
      ╱     r=7   ╲          7 ÷ 7 = 1          (the sevens cancel, struck out)
     │      ●──────│         2 × 22 × 1
      ╲           ╱          = (44) cm
        ╰───────╯
     ●━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━●   the rim unrolled: 44 cm, a little over 3 diameters
     |── 14 ──|── 14 ──|── 14 ──|·|
```

**Scene steps.**
1. The circle draws with its radius; the diameter is drawn as two radii (`7 + 7 = 14`).
2. The rule is written as the lesson writes it (`2 × π × radius`, or `π × radius × radius`).
3. Numbers fly from the figure into the rule; the 7 under 22 and the radius cancel (crossing-out, as
   the equations board does).
4. The product is worked one line at a time, splitting as the lesson splits (`88 × 20`, `88 × 8`).
5. Ring the answer with its unit.

**Visual check.** Circumference: the rim unrolls into a straight strip and three diameters are laid
along it, with a small piece left over ("a bit more than three across"). Area: the answer is compared
with the square on the diameter drawn round the circle (`14 × 14 = 196`, and 154 is less). Radius and
diameter: the two radii are folded onto the diameter.

**`problems()` rules.**
- π is exactly 22/7 (or exactly 3.14 when the question says so); a question that names no value for π
  is refused.
- Diameter = 2 × radius exactly; every working line is true in exact fractions.
- Circumference = 2 × π × r and area = π × r × r recomputed and equal to the ringed value.
- The unrolled strip's length equals the circumference on the stage's own scale; three diameters are
  shorter than it and four are longer.
- Unit rule: cm for lengths, cm² (or "sq cm") for area, matching the keyed option's unit family.
- Refuse: questions about rotations of a wheel, circles packed in a rectangle and "circumference = area"
  puzzles unless the lesson itself writes the scene's value and its ending takes over.

### N3. Square array

**Purpose.** A square number is a square. Serves `n × n`, "is it a perfect square?", and the square
root as "how long is the side?". Fifty-six of the 70 Grade 4 squares lessons write an `n × n` line.
The same board is the natural home for Grade 5 squares (170 questions, none served today), where
pairing primes can be added later (`DECISIONS.md` already parks that).

```
  What is the square of 12?          12 × 12 = ?

      10        2
   ┌─────────┬───┐          10 × 10 = 100
   │         │   │          10 × 2  = 20
 10│  100    │20 │          2 × 10  = 20
   │         │   │          2 × 2   = 4
   ├─────────┼───┤          100 + 20 + 20 + 4 = (144)
  2│   20    │ 4 │
   └─────────┴───┘
```

**Scene steps.**
1. For n up to 10: an n by n dot array builds row by row with a running count. For n from 11 to 99:
   the square is drawn and cut into tens and ones (the area model the lessons already use:
   `14 = 10 + 4`).
2. Each piece is worked on its own line and its value lands in the piece.
3. Turn for the child: one piece (`10 × 2`).
4. The pieces are added; the answer is ringed.
5. Square root: start from the number as dots, try a side (`10 × 10 = 100`, too few; `12 × 12 = 144`,
   exact), ring the side.

**Visual check.** The square is turned a quarter turn and still fits its outline (same rows as
columns), and the pieces are counted back to the total. For a root: the side times itself rebuilds
the square, with the total shown.

**`problems()` rules.**
- Rows equal columns; the piece widths add to n on each side.
- Every piece's value is its width times its height; the pieces add to n × n exactly.
- For a root: the ringed side squared equals the given number; a number that is not a perfect square
  is refused unless the question asks "which is a perfect square?" and the scene shows the near misses
  as true lines (`11 × 11 = 121`, `12 × 12 = 144`).
- Dot arrays only up to 10 × 10; the area model only up to two digits.
- Refuse: cubes, square of a fraction or decimal, digit-pattern questions ("units digit of a square").

## 8. A gentler presentation for Grade 4, without forking the boards

The measurements show where Grade 4 differs: 88% of operations questions stay under 100, the bank's
own misconception text says "bottom number" where Grade 5 says "denominator", and the lessons split
sums into smaller steps (`72 + 70 = 142`, then `142 + 8 = 150`).

**One profile, read by every board.** A new pure file `src/lib/living/profile.ts`:

```
profileFor(node) → { level: 'g4' | 'g5', pace: number, maxTurns: 1 | 2, concrete: boolean }
```

`livingLessonFor` already passes `node` to every `fromLesson`. Boards pass the profile to their
generator. Nothing forks; each board reads the fields it understands.

| Need | How, with the existing boards |
|---|---|
| Slower pacing | `pace` travels in the lesson data to the player (`LivingScene.tsx`), which stretches the hold after each frame (suggest 1.3× for Grade 4). No board code changes. |
| Simpler words | Narration is already built from fixed templates with 2 or 3 phrasings. Add a Grade 4 phrase set keyed by `level`: "bottom number", "top number", "take away", "lots of", "share equally". Same template slots, so the truth rules do not change. |
| More concrete pictures | Use what the boards already own, switched on by `concrete`: the place board's counters close-up at the first regroup (always shown for Grade 4); the fractions board shows counters, not numbers, for sets up to 30; the geometry board keeps unit squares on for sides up to 30; the equations check uses `BalanceScale.tsx` (51 of the 54 Grade 4 equation lessons that draw a balance already get a flow scene). |
| Smaller steps | Follow the lesson's own splits. Where the lesson writes `72 + 70 = 142` and `142 + 8 = 150`, the scene shows both lines, not one. Rule for generators at `level: 'g4'`: never do in one line what the lesson did in two. |
| The lesson's method | The board must teach the method the lesson teaches: listing factors, not prime trees; counting on, not columns, under 100. This is why listing mode (Phase 4) and the number line (Phase 3) exist, and why the place board is not loosened to take two-digit sums. |
| Fewer interruptions | `maxTurns: 1` for Grade 4 scenes of five lines or fewer. |
| Smaller scenes | No change needed: Grade 4 numbers make shorter lines. Long-line refusals (SCALE-UP risk 1) are rarer than in Grade 5. |

Tests for the profile (Phase 1): a Grade 4 scene and a Grade 5 scene of the same sum have the same
maths lines and the same `problems()` result; only spoken text and pace differ. The phrase sets are
checked to contain none of the banned words ("wrong", "incorrect", "failed", "error").

## 9. Risks, and how the hand-back rule protects the child

| Risk | What was seen in Grade 4 | Protection |
|---|---|---|
| Answer-format mismatch | Keys such as `8kg 50gm`, `Rs. 85.50`, `1089 cm.sq`, `168cm sq`, `None`, `None of these`, `30,90`, `8th day`, `2 & 1`, `3 : 4 : 5`. Options that are expressions (`2n − 1`, `(100x − y) cm`) | Each board's keyed-answer reader (`keyedNumber`, `keyedIs`, `keyedPlainly`) returns null for anything that is not one plain value in the right unit. No scene is made; the ordinary lesson plays. New unit spellings (`cm.sq`) are added only with a test |
| "None of these" is the key | Seen in operations, decimals, units, quads | The scene's value can never equal the key, so the board refuses. Do not special-case it |
| Questions with figures | 1,088 of 2,074 lessons draw a figure. Geometry scenes are built from the figure's labels | The geometry rule stays: every number on the stage must also be in the question as the lesson states it, or no scene. Fractions keep `figureAgrees`. New boards get the same rule (N1 against the `numberLine` figure, N2 against `circle`) |
| Scene answers something other than what is asked | Word problems: the board animates one step (a column sum, an HCF) and the question asks for more. About 47 of the 575 | Hand-back: the lesson's own beats, checked offline by `scripts/teach/validate.py` to end on the keyed answer, play from the line where the lesson writes the scene's value. If the lesson never writes that value, no scene |
| Trap lessons (answer first) | Present in every chapter | Every recogniser refuses a lesson that writes its answer before its working |
| The method is right but too old for the child | Prime trees for a child taught to list factors; columns for `15 + 2` | Recognisers require the lesson to use the board's method. Do not loosen this to raise coverage |
| Regex-based estimates are high | Stages 2 and 3 | Floors are pinned from the real run in each phase, not from this document. A phase that lands below its estimate still ships; the floor records the truth |
| A Grade 4 change breaks Grade 5 | Shared recognisers | Grade 5 floors (1,919 across the existing tests) run in the same suite and must not drop |
| Sources | Grade 4 has no `ai_generated` or `ipm_textbook` rows today; 669 are `g4_authored`, 374 are past papers | Nothing new to gate. If AI-written Grade 4 questions arrive, the existing serve switches apply before a lesson is ever asked for |

**The rule in one place.** A Grade 4 child sees a Living scene only when all of these hold:
`LIVING_MATHS` is not `off`; the Grade 4 switch is on; a board serves the chapter; the board's
recogniser made a scene from the lesson's own checked numbers; the board's `problems()` found nothing,
both in the unit tests and again at runtime in `livingLessonFor`; and the scene's answer is the keyed
answer or the lesson's own checked ending follows it. In every other case the normal lesson plays, as
it does today. No model is called, and nothing here touches grading, XP or mastery.

## 10. Owner decisions

| # | Question | Recommendation |
|---|---|---|
| 1 | **A separate Grade 4 switch?** Today `LIVING_MATHS` is only on or off for everything | Yes. Add `LIVING_MATHS_G4` with `off` (default), `preview` (developer cookie only) and `on`, checked in `livingLessonFor` for `gr4_*` nodes. Phase 1 merges at `off`, the owner plays the gallery and a test child at `preview`, then turns it on. `LIVING_MATHS=off` still switches off everything |
| 2 | **Should the place-value board serve `gr4_units`?** It makes 60 scenes there (the bar board makes 12, all among those 60), mostly the slide for × or ÷ 1000 in a conversion. `DECISIONS.md` says unit conversions keep their table lessons, but that was written for the bar board | Yes, after a look. The chapter is "Decimal units of measurement" and the slide is its idea, unlike a column sum under a sequence. Review 15 scenes in the gallery first; if the word-problem ones feel off-topic, register it only for single conversions. Adds 48 questions, which would lift Stage 1 to 623 |
| 3 | **Which new board first?** | The number line. It is the most "Grade 4" picture, it fixes the two-digit sums the place board rightly refuses, it gives sequences their first scene in both grades, and 94 lessons already draw one. Then the circle stage (clean, fixed given lines), then the square array (smaller for Grade 4 but opens 170 Grade 5 questions) |

Not asked, because already decided: clock and compass stay on the ordinary lesson; the place board is
not registered for chapters where the column sum is not the idea (Grade 5 precedent).
