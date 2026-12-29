# Living Maths geometry, round 2: triangles and angles

Status: built 30 Dec 2026 on branch `lm-triangles2`. Builds on `geometry.md` (board 6) and the first extension
(`buildMore.ts`, `claimsMore.ts`). Round 2 adds eight new scene kinds and a set of lesson readers. Where a lesson draws
no figure, the figure is built from the question's or the lesson's own numbers, and only when those numbers fully fix
it.

| Topic | Served before | Served after | Lessons |
|---|---|---|---|
| gr5_triangles | 13 | 29 | 41 |
| gr5_angles | 101 (98 geometry, 3 flow) | 111 (108 geometry, 3 flow) | 156 |

Nothing served before changed: the census dump before and after was compared id by id, and
`livingGeometryGuard.test.ts` still passes unchanged.

Code:

- Scenes: `src/lib/living/geometry/buildRound2Triangles.ts` and `buildRound2Angles.ts`.
- Truth rules: `claimsRound2.ts`, called from `checks.ts`.
- Lesson readers: `fromLessonRound2.ts`, tried after `firstKinds` and `moreFromLesson` in `fromLesson.ts`.
- Tests: `src/lib/__tests__/livingGeometryRound2.test.ts`.

---

## 1. Groups (26 newly served lessons)

Question ids are shortened: `AIGEN_grade5_<x>` is written `<x>` (first 8 characters), and the textbook and past-paper
ids are written in full.

### Triangles (16)

| Group | Scene kind | Ids | What the child sees |
|---|---|---|---|
| T1 Angles in a ratio, or as parts plus a bit | `triParts` | 3a216919, c139ad61, df22c72e, b0d31ddd | A triangle whose corners are torn off and laid on a straight line. Each corner is cut into its equal parts (dashed spokes). If one angle is "parts plus 20°", that 20° is a separate slice inside the corner. The working shares the 180° out. |
| T2 Can these sticks make a triangle? | `reach` | 6cb0fd51, 8b6664e9, 7f314a77, G5A_TRIANGLES_002, G5A_TRIANGLES_004, G5A_TRIANGLES_008 | Three sticks drawn to scale on the longest side. Below it, a dashed tally as long as the two shorter sticks together. The two short sticks swing down from upright. They meet above the base if the sum is longer, lie flat with a gap if it is shorter, or lie flat and just touch if it is equal. |
| T3 Exterior angle and a difference | `exterior` | G5A_TRIANGLES_009 | The exterior angle at C on the extended base. Corners A and B are torn and laid into it, with the difference as a slice. |
| T4 Isosceles, perimeter, "third side is N more" | `isoPlus` | 87ad8698 | An isosceles triangle with tick marks on the equal sides. A dashed extra piece sits beside the base, flush to its end. |
| T5 Third angle (rule label, then a + b, then 180 − s) | `angleSum` (existing) | 5c40eab7 | The existing angle-sum triangle, built from the lesson's two numbers. |
| T6 Isosceles: two cases | `isoBase` (existing) | G5A_TRIANGLES_007 | The first case is drawn; hands back to the lesson for the rest. |
| T7 Example angle | `angles` (existing) | G5A_TRIANGLES_011 | The lesson's own "say it is 50°" example on a straight line; hands back. |
| T8 Triangle area | `triArea` (existing) | G5A_TRIANGLES_012 | The existing base-and-height scene. |

### Angles (10)

| Group | Scene kind | Ids | What the child sees |
|---|---|---|---|
| A1 Halve the neighbour | `halfNext` | 00efe1c8, 8f3d128d | A straight line with a known angle. The angle next to it is worked out as 180 − k, then a cut line halves it into two equal parts. |
| A2 The rest of the full turn | `turnRest` | bd76f893 | Two crossing lines. The rest of the turn is worked out as 360 − k. |
| A3 Three of the four at a crossing | `crossingThree` | G5A_ANGLES_006 | Two crossing lines. A big arc covers three of the four angles. The fourth is 360 − three, its opposite angle is the same, and the other pair is 180 minus it. |
| A4 A later figure in the lesson | `angles` (existing) | 8a008d60, EXT_G5_FP_2025_029 | The lesson's own later figure, used when every earlier figure is refused. |
| A5 Words-sum label | `angles` (existing) | G5A_ANGLES_013 | A label such as "35° + angle = 90°" drawn as a right angle; hands back. |
| A6 Example angle | `angles` (existing) | IPMTB_grade5_ch18_q007, IPMTB_grade5_ch18_q029, EXT_G5_FP_2019_012 | The lesson's "pick 50°" example as a supplement or complement; hands back. |

Developer gallery samples: `/dev/living/geometry-stage?q=<id>` for 3a216919, 6cb0fd51, 8b6664e9, G5A_TRIANGLES_009,
87ad8698, 00efe1c8, bd76f893, G5A_ANGLES_006.

---

## 2. Scenes

Every scene follows the board's twin stage. Line 0 is stage only. The working comes down the page with at most two asks.
The ring sits on the last working row, and the scene ends on a ticked visual check. Every number the tutor says is on
the board.

- **triParts.** The largest angle is at the top. Rows:
  1. 180 − extra (only when there is an extra).
  2. The parts added up (read from the drawn parts).
  3. The rest ÷ number of parts = one part (asks).
  4. Each angle.
  5. The asked angle (ring).

  The check is "a + b + c = 180" with the torn corners filling the straight line.
- **reach.** Drawn to the question's own unit, at one scale for every length. Rows:
  1. a + b = s (asks which two sides).
  2. The tally appears.
  3. The ring.

  The check row is "s − b = a". It is ticked while the arms swing down, and its verdict says whether the sticks meet,
  just touch, or fall short. The scene always hands back to the lesson at the comparison beat. It never states the
  keyed answer itself.
- **exterior.** Rows:
  1. ext − diff.
  2. ÷ 2 = the small angle (asks).
  3. small + diff = the big angle.
  4. 180 − ext = the third angle (ring).

  The check is "small + big + third = 180".
- **isoPlus.** Rows:
  1. perimeter − extra.
  2. ÷ 3 = the equal side (asks; ring).

  The check is "side + side + side + extra = perimeter".
- **halfNext.** Rows:
  1. 180 − k (the neighbour appears).
  2. ÷ 2 (asks).
  3. Both halves revealed (ring).

  The check is "half + half + k = 180".
- **turnRest.** Asks how much a full turn is (90°, 180° or 360°). Row: 360 − k (ring). The check is "rest + k = 360".
- **crossingThree.** Rows:
  1. 360 − three = the fourth angle, and its opposite angle.
  2. 180 − fourth (asks).
  3. The other pair revealed (ring).

  The check is "all four = 360".

---

## 3. Truth rules (`claimsRound2.ts`) and their mutation tests

Every new kind lists the claims it must carry (`NEEDS_ROUND2`). A scene of that kind without them is refused. Each rule
below has a test in `livingGeometryRound2.test.ts` that breaks the scene and expects the rule's message.

| Claim | What it checks | Mutations that must be caught |
|---|---|---|
| `tornParts` | **Corners.** At least two torn corners, each cut into whole parts (at most 20), laid at the target's centre. **One part.** One part = (target − extras) ÷ total parts. **Sweeps.** Each corner's sweep = its parts × one part + its slice. Labels equal sweeps. **Layout.** The torn corners lie side by side and cover the target exactly. **Slices.** A slice is its own wedge with a known measure equal to its sweep, smaller than its corner, and flush with the corner's far end, both at the corner and on the torn copy. | wrong parts count; a gap between torn corners; slice not at the far end; wrong label; a corner laid away from the line; the claim removed (also on the exterior scene) |
| `together` | The target's label equals its sweep. The parts sit at the target's point, side by side, covering it exactly. Their labels add up. `equal` means all parts are the same size. | parts not covering or labels not adding; "equal parts are not equal"; "is not at the point of" |
| `between` | The wedge's start and end headings lie along the two named lines, and both lines pass through the wedge's point. | "does not lie between the two lines" |
| `reach` | **Scale.** All lengths share one unit, and the scale is exact and equal in x and y. **Base.** Flat, left to right, exactly its label long, and the longest side. **Arms.** Hinged at the base ends, each as long as its label. **Tally.** Starts under the left end, exactly a + b long, labelled a + b. **Swing.** The arms start apart. When a + b > c the tips meet (within 0.001) above the base. Otherwise both arms lie flat (0° and 180°): they just touch when equal, with an exact gap of c − (a + b) when shorter. Exactly one swing, of both arms. | base length; "must lie flat"; "drawn apart"; "end to end"; "left side is not drawn as long"; "swing exactly once"; "base is not the longest" |
| `extraSide` | The dashed extra piece runs parallel just beside the edge (2 to 14 px off). Its far end reaches the edge's end corner. Its length is exactly extra ÷ whole of the edge. The whole measure labels the edge and the extra labels the piece. | "share of the edge"; "end corner"; "just beside"; the claim removed |
| `swing` op | Only an arm may swing. It must already be shown and may swing only once. | "cannot swing" |

The triangle-inequality scene is the one figure allowed to be "impossible": the sides fail to meet, and the rule
checks that the gap is exactly the shortfall.

The existing rules (shape, angle sum, perimeter, crossing, labels on the board, ring on the last calc row, numbers said
are on the board) apply unchanged to every round-2 scene.

### Reader rules (`fromLessonRound2.ts`)

- A figure built from the question uses only numbers stated in the given lines or the lesson. Every reader checks that
  each number it uses was stated before it is used.
- Any lesson whose given lines or spoken lines mention a clock, a clock hand, a compass point (north, south, east, west)
  or bearings is refused before any reader runs, so none of the held-back questions can be served.
- A scene ends on the keyed answer only when the question asks for that single number and it matches. Otherwise it hands
  back at the beat its working reaches. That beat must be at or before the beat where the lesson answers.
- `examplePlan` accepts an example angle only when the lesson introduces it with "say", "try", "suppose" or "pick". The
  number must not be in the given lines, and the topic words must match (straight line or supplement for 180, right
  angle or complement for 90). This keeps out the "(38 − x)°" questions.

### Independent check

The test file has a separate parser that reads each newly served question's text with its own regular expressions and
works the answer out with its own arithmetic. It shares no code with the board. For every newly served scene it must
agree with the scene's numbers and with the keyed answer. For reach scenes, it checks that "the sticks close" matches
the swing result. The test fails if any of the 26 is unread or disagrees.

---

## 4. What stays refused, and why

### Triangles (12 left)

| Ids | Reason |
|---|---|
| G5A_TRIANGLES_001 | Five sets of sticks, and the lesson states no unit, so the scale would rest on a guess. |
| G5A_TRIANGLES_003, 005, 006, 013 | Counting or range questions (how many whole-number triangles). There is no single figure to draw. 013 also has other working inside its test beat. |
| G5A_TRIANGLES_010 | The lesson's "5x" angle is never stated as a number before it is used. |
| 0cefe8e7, 60493d60, f2300d21 | Rest on Pythagoras or a right angle the board cannot verify from the numbers given. |
| 4e7b0c83 | Naming only (acute-angled); there is no working to animate. |
| cd2d25aa | 3x + 40 = 180 gives x = 46⅔°. The angles are not exact halves, so the figure is refused. |
| 8b35f7a2 | Midpoint triangle: needs a second, scaled triangle. Not built. |

### Angles (45 left)

| Kind | Examples | Reason |
|---|---|---|
| Clock, compass and turning | G5A_ANGLES_001 to 004, 014 to 016; EXT_G5_FP_2017_005, 2023_010, 2024_005, 2025_011, 2017_023, 2022_020, 2024_034; IPMTB ch18 q001, q017, q018, q021, q022, q035; 877bb03a | Part of the owner's held-back clock and compass set (21 in this topic). Never served. |
| Angles written as expressions | EXT_G5_FP_2018_014, 2019_018, 2020_007, 2021_006 | The answer is an expression in x, so no figure is true to it. |
| Choose the pair, or a statement | EXT_G5_FP_2018_007, 2023_040; IPMTB ch18 q010, q011, q015, q016, q027, q036; G5A_ANGLES_018 | Picking from options or naming. There is no working to animate. |
| Supplement and complement word problems | G5A_ANGLES_007, 008, 009, 010 | Need a bar model or algebra, not a figure. |
| Several rays, parallel lines, every case | G5A_ANGLES_005, 011, 012, 017, 019, 020 | Need figures that are not built yet (bisected rays, parallel lines and transversal, spoked wheel). 019 asks for every case. |
| Sum of two, then a supplement | IPMTB ch18 q037 | A two-job question. The first job (140 − 85 = 55) has no figure, and no reader serves a figure that comes after earlier working. |

---

## 5. Weak spots

- **Arm labels.** The layout test checks arm labels where the arms start (upright), not after the swing. The swing
  frames were checked by eye in the browser only.
- **Reach check row.** "s − b = a" is true, but it only restates the sum. The visual verdict (meet, touch or gap) carries
  the real point.
- **Regex readers.** The readers depend on regular expressions over the lesson text. A reworded lesson is refused rather
  than mis-served, because each reader cross-checks its numbers against the lesson's own working. Still, coverage can
  drop if lessons are rewritten.
- **Round-1 test edited.** `livingGeometryMore.test.ts` (round 1) now skips scenes that round 2 builds, because round 2
  has its own independent check.
