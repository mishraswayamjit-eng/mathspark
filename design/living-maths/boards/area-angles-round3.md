# Living Maths geometry, round 3: area and angles

Status: built 30 Dec 2026 on branch `lm-area3` (from `living-g5` at 1a41af1). Builds on `geometry.md` (board 6), the
first extension (`buildMore.ts`, `claimsMore.ts`) and round 2 (`triangles-angles-round2.md`). Round 3 adds fifteen
scene kinds (six for area and perimeter, nine for angles) and their lesson readers. None of these lessons draws a figure
the board can use, so the figure is built from the numbers the question states, and only when the lesson's own working
follows the route the scene teaches, line by line.

| Topic | Served before | Served after | Lessons |
|---|---|---|---|
| gr5_area | 132 | 152 | 187 |
| gr5_angles | 111 | 121 | 156 |
| gr5_triangles | 29 | 29 | 41 |
| Grade 5 total | 2,783 | 2,813 | 3,336 |

Nothing served before changed: every Grade 5 served scene was hashed before and after (2,783 hashes, none lost, none
changed), and `livingGeometryGuard.test.ts` still passes with its fixture unchanged.

Code:

- Scenes: `src/lib/living/geometry/buildRound3Area.ts` and `buildRound3Angles.ts`.
- Truth rules: `claimsRound3.ts`, called from `checks.ts`.
- Lesson readers: `fromLessonRound3.ts`, tried last in `fromLesson.ts` (after `firstKinds`, `moreFromLesson` and
  `round2FromLesson`, all unchanged).
- Tests: `src/lib/__tests__/livingGeometryRound3.test.ts`.

---

## 1. Groups (30 newly served lessons)

`AIGEN_grade5_<x>` is written `<x>` (first 8 characters).

### Area and perimeter (20)

| Group | Scene kind | Ids | What the child sees |
|---|---|---|---|
| R1 A square from its perimeter | `squareBack` | ch19_q006, ch19_q017, ch20_q027 | A square drawn to scale. The perimeter is shared by 4 for the side, then side × side fills the square with unit squares (when they are few enough to draw). Check: 4 × side is the perimeter. |
| R2 A square from its area, by a near square | `squareTrial` | ch19_q008, ch19_q019, ch20_q011 | The lesson's own trial: a dashed square of the near side (20 × 20 = 400) in the corner, then the side whose square is exactly the area (21 × 21 = 441), then 4 sides. Check: perimeter ÷ 4 is the side. |
| R3 A regular polygon | `regular` | ch19_q004, ch19_q016, ch19_q022 (hands back for "5 sides"), ch19_q023 (perimeter from a side) | A regular hexagon with every side marked equal. Perimeter ÷ 6 for a side, or 6 × side for the perimeter. |
| R4 A rectangle whose length is its breadth and a bit | `diffRect` | ch19_q007, ch19_q018, EXT_G5_FP_2022_016 | The rectangle to scale with a dashed cut where the breadth ends along the length, and the extra marked above it. Half the perimeter, take off (or give) the extra, halve, then length × breadth. |
| R5 A path, border or cut corners inside a rectangle | `inset` | 08bfdcbd (path), 75be410e (border, hands back to the cost), fc28c7c1 (tray corners) | Outer and inner rectangles to scale, the border width marked across it on both sides (and the four cut squares for the tray). Inner sides are the outer less two widths, then inner area. |
| R6 Area for a cost | `rectArea` (existing scene) | ch20_q009, ch20_q010 | The existing rows-of-squares rectangle built from the stated sides; hands back to the lesson for the cost. |
| R7 A triangle's base or height from its area | `triBack` | ch20_q012, ch20_q025 (hands back for the change to mm) | The triangle on its base with its dashed height; half the known side is marked, then the area shared by that half. |

### Angles (10)

| Group | Scene kind | Ids | What the child sees |
|---|---|---|---|
| A1 The supplement of the other angle | `suppPart` | IPMTB_grade5_ch18_q037 | A straight line: the two angles (85° and the mystery) inside their 140° together. 140 − 85, then the protractor sweeps the half turn and 180 − 55 finds the partner. |
| A2 Alternate angles at parallel lines | `parallel` | G5A_ANGLES_012 | Two parallel lines and a third crossing them. The two alternate angles are marked "Both = 124°"; halved to 62° each, then the obtuse angle beside each on its straight line, 180 − 62. |
| A3 Spokes of a wheel | `spokes` | G5A_ANGLES_020 | Nine equal spokes; 360 ÷ 9 for one gap, the long way round (6 gaps), then the short way (3 gaps) for the smaller angle. Check: both ways make 360. |
| A4 The supplement is so many complements | `suppComp` | G5A_ANGLES_007 | The angle, its complement up to the square corner, its supplement along to the line, cut into 4 equal lots. 180 − 90 is the extra 3 lots, 90 ÷ 3 one lot, 90 − 30 the angle. |
| A5 Halves of the angles on a line | `halves` | G5A_ANGLES_005 | A ray splits the straight line; dashed rays halve each angle. Half of each is half of 180. (The ray is drawn where the lesson's first try puts it; no size is labelled, as the answer does not depend on it.) |
| A6 Two angles sharing an arm | `shareArm` | G5A_ANGLES_019 | Both places at once: OC on the far side (70 + 50) and tucked inside (70 − 50). Hands back to the lesson, which states "20° or 120°". |
| A7 Rays from one point | `raysFan` | G5A_ANGLES_017 | Four rays with 20°, 30°, 40°; the joined angles 50°, 70° and 90° appear in turn. Hands back to the lesson to count the acute ones. |
| A8 The same angle taken from both turns | `sameTaken` | G5A_ANGLES_009 | Q, P (complementary, the quarter turn) and R (supplementary, the half turn), labelled by letter. The gap between R and P is the gap between the turns, 180 − 90. |
| A9 Which pair fits | `pairs` | IPMTB_grade5_ch18_q011 (complementary), IPMTB_grade5_ch18_q027 (not supplementary) | Each listed pair laid side by side on its own protractor until the one that decides: the pair that fills the square corner, or the first pair, which leaves half the line empty. Hands back. |

Developer gallery: `/dev/living/geometry-stage?q=<id>` for any id above.

---

## 2. Truth rules (`claimsRound3.ts`)

Area and perimeter:

- **square**: an upright square with four exactly equal sides, drawn to scale and exactly as long as its label; all four
  labels equal; the perimeter (if shown) is four sides and the area (if shown) the side times itself, written inside.
- **trial**: the near square is dashed, sits in the square's corner, is a square, is smaller, is labelled with its own
  area; the side tried makes the area exactly; both products are rows of the working.
- **regular**: every side labelled the same and marked equal, drawn equal (to 0.5%), every corner the regular angle (to
  half a degree).
- **lengthDiff**: the longer side is exactly the shorter and the extra; the dashed cut goes right across and stands
  exactly the shorter side along the longer.
- **inset**: to scale; the inner rectangle sits exactly the border width in from every side; its labels are the outer
  ones less two widths; each width mark spans the border; each cut corner is a square of the width in its own corner.
- **triBack**: the triangle stands on a flat base drawn as long as its label; the dashed height runs from the top corner
  straight down and is as long as its label; the area label is exactly half base × height; the half mark is exactly half
  the side it halves, just beside it, from one end.

Angles (they also use the earlier rules sum, parts and together):

- **rays**: the lines drawn as a wedge's arms start at its point and run along its two sides.
- **alternate**: two parallel lines, apart, crossed by a third; each wedge sits at a crossing between its own line and
  the third line, opens inside the pair, the two are on opposite sides of the third line (alternate, not corresponding),
  equal, as big as the angle the lines make; the "Both" label is the two together.
- **spokes**: as many equally long, equally spaced spokes from the full turn's centre as there are equal parts; every part
  of every wedge ends on a spoke.
- **sideBySide**: a pair's wedges lie one after the other from the protractor's start, each as big as its label, whether
  or not they fill it.

Each kind must make the claims it needs (`NEEDS_ROUND3`), so a scene cannot drop a rule. 47 mutation tests break one
thing at a time and check that the matching rule complains.

The readers also hold each scene to the lesson: every number on the stage is stated by the question (its given lines,
or the pairs it lists; a protractor's own 90°, 180° or 360° aside), nothing is worked out before the scene starts, the
lesson's working lines appear in the scene's order, and the scene either ends on the keyed answer of a question that asks
exactly for it or hands back where the lesson itself writes the scene's value.

---

## 3. Refused, and why

| Ids | Why |
|---|---|
| EXT_G5_FP_2018_014, 2019_018, 2020_007, 2021_006 | Complements of expressions such as (38 − x)°: any drawn size would be untrue. |
| EXT_G5_FP_2018_007, G5A_ANGLES_018, IPMTB ch18_q015, q016, q036 | Statements and names, not a size to draw. |
| EXT_G5_FP_2023_040 | The pairs are only in the answer options; the lesson never lists them, so the stage could not show where its numbers come from. |
| IPMTB ch18_q010 | "None of these": no pair decides. |
| G5A_ANGLES_008 | Complement and supplement adding to 194°: the lesson's route (270° less two angles) has no honest single picture without a new rule for an angle counted twice. |
| G5A_ANGLES_010 | A search through multiples of 7 and 11, not a picture. |
| IPMTB ch20_q023 | The lesson splits a decimal side into easier pieces; a square-trial picture would teach another route. |
| IPMTB ch20_q001 | A unit change comes first. |
| All clock and compass questions | Held back by the owner. `round3FromLesson` refuses any lesson that mentions them. |
| gr5_triangles (12 left) | Counting questions (how many triangles), naming by sides and angles, and the right-angle test by squares. G5A_TRIANGLES_010 (largest angle equals the other two, 1 : 4) would need a new scene; left for a later round. |
