# Living Maths board 9: square and root

Status: design only, 29 Dec 2026. Nothing here is built. It follows [SPEC.md](../SPEC.md) version 2 (one move per
spoken phrase, working note before result, colour carries identity, nothing on the board shifts, history stays
faded, every scene ends in a visual check, at most two child turns) and the generator pattern in
[SCALE-UP.md](../SCALE-UP.md). Requirements come from [G5-CENSUS.md](../G5-CENSUS.md) section 4.

Chapter: `gr5_squares` (170 questions, all with a lesson, none served today). Board name: `squares`.

---

## 0. What the lessons really teach (read this first)

I read every one of the 170 lessons (all 12 census groups), not a sample. Four findings shape the whole design.

1. **Roots are found by bracketing, not by pairing primes.** 33 lessons find a root. Every one of them traps the
   number between two "tens squares" (`20 × 20 = 400`, `30 × 30 = 900`), reads the last digit (`2 × 2 = 4`,
   `8 × 8 = 64`, so "22 or 28"), then tests one candidate by splitting it (`22 × 22 = 22 × 20 + 22 × 2`). Small roots
   (up to 10) walk up one square at a time (`8 × 8 = 64` too small, then `9 × 9 = 81`). Only **2 lessons** pair
   primes (588 ÷ ?, 3 × 4 × 5 × 6 × ?), and one more pairs factors across four options. So the prime-pair picture is a
   side mode, not the heart of this board.
2. **Squares are worked as "split the second number".** `14 × 14 = 14 × 10 + 14 × 4`, `125 × 125 = 125 × 100 +
   125 × 20 + 125 × 5`. Some use "round up and take one back": `29 × 30 = 870`, `870 − 29 = 841`. Lessons draw a
   `grid` figure of tiles up to 12 × 12 and switch to "a baby 3 by 3" for anything bigger. That is the tile cap.
3. **The between-two-squares number line is already in the lessons.** 9 of the "least number to add or subtract"
   lessons draw a `numberLine` figure with exactly three points: the square below, the number, the square above.
4. **Growing a square is always "a row, a column and 1 for the corner".** Lessons for the next square, borders and
   "45 more diyas make the next square" all say it and check with `15 + 15 + 1 = 31`.

So the board has one object, **the square**, seen four ways: as tiles, as strips (a square too big to tile), on a
**fence line** between two squares, and **growing** by an L or a border. A small **last-digit card** helps find a
root.

---

## 1. What the child sees

### 1.1 The pictures

Only one picture is active at a time. The stage shows it large; the working column writes one line per idea.
Earlier pictures fade to 40% or shrink into a thin strip; nothing already drawn moves to make room.

| Picture | What it is | When it is used | Large | Quiet |
|---|---|---|---|---|
| **Tiles** | An n × n square of unit tiles. Rows fill one by one. A cut line can split it after column 10. | Square of n, root walk, grow, root equations, for n ≤ 12 (the cap) | The side labels (n, n), and the count inside once it is known | Tile edges in the `line` role |
| **Strip square** | A square drawn as a shape (no tiles), its top edge cut into parts (10 and 4; 100, 20 and 5). Each strip gets its product. A "round up" form draws n × (n + m) and cuts the extra m columns away. | Square of n for n > 12, testing a root candidate, every square inside a longer scene | The side labels and each strip's product | The cut lines |
| **Fence line** | A short line with only squares marked on it (never every whole number). Each mark shows the square above (big) and its side below (`20 × 20`, small). The question's number is a pin. A hop arc shows a gap. | Root (tens fences), nearest square, boundary squares, "which is a square" | The squares and the pinned number | The line itself, the `k × k` captions |
| **Last-digit card** | A small card: "ends in 4", then the one or two digits whose squares end that way, written `2 × 2 = 4`, `8 × 8 = 64`, last digits ringed. | Root, when the lesson uses it | The last digit and the candidates ("22 or 28") | The rest of each square |
| **Grow** | The old square (tiles or a strip square) in a soft fill. New pieces in the highlight colour: a row, a column and a corner; a border all round; or k more on two sides. | Next square, borders, "k more rows and columns", difference of two squares, the gap backwards | The new pieces and their counts (15, 15, 1) | The old square |
| **Layers** | The square coloured in L-shaped layers 1, 3, 5, … | Sum of the first n odd numbers (1 question) | The layer counts | |
| **Options row** | The four option numbers as chips. One at a time drops onto the fence line or the last-digit card and gets a verdict. | "Which of these is (not) a square" | The chip being tested | The other chips |

**Caps and honesty.** Tiles only up to 12 × 12 (the lessons' own cap). Above that, the strip square. A strip square
is a sketch: a wider part is never drawn narrower than a smaller part, and the smallest part is at least 16 px on a
phone, with its label above the edge, not inside. On the fence line, marks are in order and spaced out at least
64 px on a phone; distances are not to scale, and no move asks the child to read a size off the picture.

**Text sizes.** Every number a child must read is at least 20 px on a phone, 24 px on a tablet, 28 px on a laptop.
Captions under fence marks (`20 × 20`) may be 15 px. On a phone a 12 × 12 tile square is about 130 px, so tiles are
small; that is fine because nobody counts them, and the side labels and the count are 20 px.

### 1.2 Phone stage (about 340 × 300): stacked

Story card on top (the lesson's own lines from before the scene), picture in the middle, working column under it.

`√484` after the fences, frame 3 (see section 6.2):

```
+----------------------------------+
| √484 = ?        ? × ? = 484      |  story card (lesson's lines, 16px)
+----------------------------------+
|                                  |
|   400          484          900  |  fence marks, 22px
|    |------------▼-----------|    |  pin in the action colour
|  20 × 20                 30 × 30 |  captions, 15px
|        side: between 20 and 30   |  (quiet note, hint colour)
+----------------------------------+
|  20 × 20 = 400                   |  working column, 20px
|  30 × 30 = 900                   |
+----------------------------------+
```

Testing 22, frame 10: the fence line has shrunk into a thin strip (40%); the strip square is the picture.

```
+----------------------------------+
| 400 ......... 484 ......... 900  |  thin strip, faded
+----------------------------------+
|        20          2             |  top edge cut 20 | 2
|    +-------------+---+           |
| 22 |     440     |44 |           |  products land in the strips
|    |             |   |           |
|    +-------------+---+           |
+----------------------------------+
|  2 × 2 = 4   8 × 8 = 64  {faded} |
|  22 × 22 = 22 × 20 + 22 × 2      |
|  22 × 22 = 440 + 44              |
+----------------------------------+
```

Square of 9, tiles (frame 2):

```
+----------------------------------+
|              9                   |
|        # # # # # # # # #         |
|        # # # # # # # # #         |  rows have filled one by one
|     9  # # # # # # # # #         |
|        # # # # # # # # #         |
|        # # #  81 # # # #         |  the count lands on a card over the tiles
|        ...                       |
+----------------------------------+
|  9² = 9 × 9                      |
|  9 × 9 = 81                      |
+----------------------------------+
```

Least number to take from 386, after the hop (frame 6):

```
+----------------------------------+
|       361       386        400   |
|        |<--25----▼----------|    |  hop arc from 386 down to 361
|     19 × 19              20 × 20 |
+----------------------------------+
|  19 × 20 = 380                   |
|  380 − 19 = 361   {faded}        |
|  386 − 361 = 25                  |
+----------------------------------+
```

Grow, "add one row and one column" to a 15 × 15 square (strip square, since 15 > 12):

```
+----------------------------------+
|        15                        |
|    +-----------+ .               |
| 15 |    225    |15|   new column |
|    |           |  |              |
|    +-----------+--+              |
|    |    15     |1 |   new row, corner
|    +-----------+--+              |
+----------------------------------+
|  16 × 16 = 256                   |
|  256 − 225 = 31                  |
+----------------------------------+
```

The gap backwards ("39 more tiles make the next square"): the L of 39 is drawn; the corner tile lifts off; the two
arms slide apart and lie side by side, equal.

```
 39 tiles in an L          the corner lifts off (1)      two equal arms
   ##################.        ##################            ################## 19
                     #                          #
                     #   ->                     #    ->     ################## 19
                     #                          #
                     #                       [1]
```

### 1.3 Tablet stage (about 600 × 400): side by side

Picture on the left (about 330 wide), working column on the right, like the two pages of a notebook. The story card
runs across the top. The fence strip, once drawn, stays as a thin band above the picture.

```
+------------------------------------------------------------------+
| √484 = ?          ? × ? = 484                                    |
+---------------------------------+--------------------------------+
| 400 ......... 484 ......... 900 |  20 × 20 = 400                 |
+---------------------------------+  30 × 30 = 900                 |
|          20            2        |  2 × 2 = 4                     |
|     +-------------+-----+       |  8 × 8 = 64                    |
|  22 |     440     | 44  |       |  22 or 28                      |
|     |             |     |       |  22 × 22 = 22 × 20 + 22 × 2    |
|     +-------------+-----+       |  22 × 22 = 440 + 44            |
|                                 |  440 + 44 = 484                |
+---------------------------------+--------------------------------+
```

### 1.4 Laptop stage (about 830 × 530): side by side, larger

Same layout. Picture about 470 wide, working column about 330 wide, numbers 28 px. With more height, the fence
strip stays readable (24 px) above the picture, so the child can see the test land on 484 while the strips are
still on screen.

```
+--------------------------------------------------------------------------------+
| √484 = ?            ? × ? = 484                                                |
+----------------------------------------------+---------------------------------+
|  400 ............. 484 ............. 900     |   20 × 20 = 400                 |
|   |-----------------▼------------------|     |   30 × 30 = 900                 |
+----------------------------------------------+   2 × 2 = 4     8 × 8 = 64      |
|                20                  2         |   22 or 28                      |
|       +--------------------+------+         |   22 × 22 = 22 × 20 + 22 × 2    |
|       |                    |      |         |   22 × 22 = 440 + 44            |
|   22  |        440         |  44  |         |   440 + 44 = 484                |
|       |                    |      |         |  ( √484 = 22 )   ringed         |
|       +--------------------+------+         |   22 × 22 = 484  ✓              |
+----------------------------------------------+---------------------------------+
```

The board opts into the stage contract with `data-board-fit="stage"` on its root and sizes itself from `--board-w`
and `--board-h` (as `BoardBox.tsx` describes). Phone: stacked below 480 px of board width (the factor board's
`STAGE_FROM_W`); side by side from there up.

---

## 2. The shapes it serves

Counts are from my reading rules applied to the real lessons (section 10 says how). "Ends" means the scene ends on
the keyed answer; "hands back" means the lesson's own checked ending takes over after the scene's value.

| # | Shape | Census group(s) | Count | Example (real id, text) | Moves, line by line | Final line |
|---|---|---|---:|---|---|---|
| 1 | **Square of n** | square-of 16, square-story 1, nearest 2, next-square 1, square-expression 7, other 1 | 28 (26 ends, 2 hand back) | `VAR2_EXT_G5_WS_B5_007_04` Find the square of 14. | tiles or strip square appears with side n; `14² = 14 × 14`; cut into 10 and 4; `14 × 14 = 14 × 10 + 14 × 4`; notes `14 × 10` → 140, `14 × 4` → 56 land in the strips; `14 × 14 = 140 + 56`; `14² = 196` ringed | check `√196 = 14` (side and count light), ticked |
| 2 | **Square root** (bare, side from area, rows = students) | find-root 18, square-story 7, next-square 1, square-expression 1 | 27 (25 ends, 2 hand back) | `VAR2_EXT_G5_WS_B5_001_01` Find the square root of 484. | fence line: `20 × 20 = 400`, `30 × 30 = 900`, 484 pinned between; last-digit card: `2 × 2 = 4`, `8 × 8 = 64`, `22 or 28`; strip square tests 22: `22 × 22 = 22 × 20 + 22 × 2`, `22 × 22 = 440 + 44`, `440 + 44 = 484`, the test mark lands on the pin; `√484 = 22` ringed | check `22 × 22 = 484`, ticked |
| 2w | Root by walking up (N ≤ 100) | inside shape 2 | (4 of the 27) | `VAR2_EXT_G5_WS_B5_007_01` Find the square root of 81. | tiles 8 × 8: `8 × 8 = 64`, too small; grow one row, one column and a corner: `9 × 9 = 81` | `√81 = 9`, ticked |
| 3 | **Least number to add or take away** to reach a square; how many are left over | nearest-square 9 | 9 | `EXT_G5_WS_B5_014` What least number should be subtracted from 386 to make it a perfect square? | pin 386; `20 × 20 = 400` above; strip square: `19 × 20 = 380`, `380 − 19 = 361`, `19 × 19 = 361`; 361 marked below; hop down `386 − 361 = 25` ringed | check `386 − 25 = 361`, marker lands on 361, ticked |
| 4 | **Boundary square** (least or greatest m-digit square) | nearest 1, is-square 1 | 2 | `IPMTB_grade5_ch04_q011` Find the least number of 4 digits which is a perfect square. | pin 1000; `30 × 30 = 900`, `31 × 31 = 961` below; `32 × 32 = 960 + 64` above; 1000 sits in the gap | `32 × 32 = 1024` ringed; check `961 < 1000 < 1024`, ticked |
| 5 | **Grow a square**: a row and a column, a border all round, k more on each side, the gap backwards, difference of two squares | next-square 12, nearest 2 | 14 | `AIGEN_grade5_3a6979fe-4e4c-43ab-9fa8-0c3727ec7112` 225 balloons in a square; one more row and column: how many more? | side found first (`15 × 15 = 225`); grow: a row of 15, a column of 15, 1 corner; `16 × 16 = 256`; `256 − 225 = 31` ringed | check `15 + 15 + 1 = 31` (the three pieces), ticked |
| 6 | **Which option is (not) a square** | is-square 4 | 4 | `IPMTB_grade5_ch04_q002` Which of the following is a square number? 554, 289, 111, 69 | each option in the lesson's order: 69 between `8 × 8 = 64` and `9 × 9 = 81` (in the gap); 111 between 100 and 121; 289: `17 × 17 = 170 + 119`, lands; 554 between 529 and 576 | `17 × 17 = 289` ringed, every other chip marked "in a gap" |
| 7 | **Root equation** √x + a = b | root-equation 36 | 36 (if the lead gives them to this board: open question 1) | `BOOST_EXT_G5_WS_B5_001_05` If √x + 10 = 22, find x. | story card `√x + 10 = 22`; note `22 − 10` → `√x = 12`; a square appears with side "√x" and inside "x"; 12 flies onto the side; tiles fill; `x = 12 × 12`; `12 × 12 = 120 + 24` (strips for 13 to 15) | `x = 144` ringed; check `√144 + 10 = 22`, ticked |
| 8 | **Sum of the first n odd numbers** | sum-odds 1 | 1 | `AIGEN_grade5_532b6f1c-e072-4b9e-aa0c-e32d18bfb233` first 15 odd numbers, then the root | 3 × 3 tiles coloured as layers 1, 3, 5: `1 + 3 + 5 = 9`, `1 + 3 + 5 = 3 × 3`; "15 layers make 15 × 15"; `15 × 15 = 225` | `√225 = 15` ringed, ticked |
| — | Prime pairs (smallest number to divide or multiply by) | nearest-square 2 | 2 | `EXT_G5_WS_B5_017` 588 ÷ ? = a perfect square | Not on this board in v1. Recommended as a later factor-board goal (open question 3). | |

**Expressions with several squares** (`x² + y²`, `(6² + 8²)²`, `3 × 5² + 2 × 8²`, sums of squares of primes, 19
questions) stay with the expressions board extension. This board takes an expression only when it has exactly one
square to work out (`(3 + 2)² = 5²`, `54²` after a fraction intro): 8 questions in the square-expression group. If
the lead prefers the expressions board for those too, put `expr` before `squares` for them (open question 2).

### 2.1 How the generator reads the lesson

Every value is a whole number. All arithmetic is exact integer arithmetic (the largest number in a served scene is
15625). Lines are read after removing thousands commas (`1,024` → `1024`). Lines with `label: true` are read too
(several lessons write `side × side = 169` and `Side = 13 cm` as labels).

| Shape | Regular? | Where the numbers come from |
|---|---|---|
| Square of n | Yes. 16 of 16 in the census group follow one plan. | n from the first of: `n² = n × n`, `Area = n × n`, `n × n = n × A + n × B (+ n × C)`, `n × 10 = …`. The split parts are read from the lesson's split line and must add to n; with none, tables for n ≤ 10, tens and units above. Round-up when the lesson writes `n × (n + m) = X` then `X − n × m` (or `X − n`). The value must be written as `n² = v`, `n × n = v`, `P + Q = v` or `Area = v sq.cm`. |
| Square root | Yes. 18 of 19 in the census group. | N from `√N = ?`, `? × ? = N`, `□ × □ = N`, `side × side = N` (or N in the question, or the last line of the intro, as in `1300 − 75 = 1225`). Fences from `a × a = A` with a a multiple of 10 and a² < N < (a + 10)². Last digit from `d × d = e` lines. Candidates from `c1 or c2`, `Try c1 or c2`, `ends in 5, so try c`. The value from `√N = r` or `Side = r cm`, or a test line `r × r = N`. Walk when the lesson writes `(r − 1) × (r − 1)` first. |
| Nearest square | Yes for 9; partly for the rest. | N and the direction from `N + ? = a perfect square` / `N − ? = …`, or "left out" with "as many in each row as rows". The neighbours from `k × k = s` lines and, when present, the lesson's `numberLine` figure points (square below, N, square above). The value from the answer line `X − Y = d`, where one of X, Y is N and the other is the neighbour square. |
| Boundary square | Yes (2). | The question says "least (greatest) number of m digits which is a perfect square". 10^(m − 1) (or 10^m − 1) is the pin; the two squares either side are the lesson's lines. |
| Grow | Partly (14 of 18 next-square questions fit one of five sub-shapes; all are AI-written stories). | Story words (row, column, side, border, tiles, square tray, garden, rangoli). Two squares written by the lesson and an answer line `S2 − S1 = d`; or `n ± k = m` then `m × m = K`; or the gap backwards `g − 1 = 2h`, `2h ÷ 2 = h`. The side of a given square comes from the lesson's own test line (`15 × 10 = 150`, `15 × 5 = 75`, `150 + 75 = 225`). |
| Which option | Partly (4 of 15). | The question says "Which of the following is (not) a (perfect) square (number)" and all four options are whole numbers. For each option the lesson must settle it: a root line (`o = r × r` or `r × r = o`), both neighbour squares around it, or a last-digit knock-out (ends in 2, 3, 7, 8, or in exactly one zero). The order of testing is the order the lesson settles them. |
| Root equation | Yes. 36 of 36 identical line for line. | `√x + a = b`, `√x = b − a`, `√x = r`, `x = r × r`, optional `r × r = P + Q`, `x = v`, check `√v + a = b`. |
| Layers | Yes (1). | `1 + 3 = 4`, `1 + 3 + 5 = 9`, `n × n = v`, `√v = n`. |

**Where the scene starts.** The scene animates the lesson's **last square or root idea** before its answer.
Everything before that plays as the lesson wrote it (the intro: a story, a first turn, `1300 − 75 = 1225`), and
its lines go on the story card. If the key is more than the scene's value (`2 × 14 = 28`, `196 − 28 = 168`), the
lesson's own beats from where it writes the value take over, as on the factor board (`assembleLesson` with
`reached`). A hand-back is allowed only when the lesson does at most two more lines of working before its answer
and none of them is another square or root.

---

## 3. The shapes it refuses

| Reason | Count | Examples | Why |
|---|---:|---|---|
| Several squares in one sum (sums of squares, `m² + n²`, `(x + y)²` with letters, counting squares in a range, digits of all two-digit squares) | 19 | `EXT_G5_WS_B5_008` sum of the squares of the one-digit primes; `EXT_G5_WS_B5_020` how many three-digit squares | One picture per scene. These are an equals ladder with powers: the expressions board extension. |
| Key is not one number (pairs of numbers, a true statement, "None of these") | 6 | `EXT_G5_FP_2018_017` "8 and 15"; `IPMTB_grade5_ch04_q025` "None of these" | A scene must end on the keyed answer. |
| An option the lesson does not settle exactly | 6 | `EXT_G5_WS_B5_002` (5665 knocked out by "ends in 65", 6241 tested as `6320 − 79`); `EXT_G5_FP_2017_016` ("All are perfect squares" option) | The verdict for every option must come from a line the checks can verify. Two of these could be added later (section 10). |
| The intro already holds the value (the lesson lists squares and reads the answer off the list) | 4 | `AIGEN_grade5_a5b0faf0-…` two neighbouring squares add to 85; `AIGEN_grade5_99d886e8-…` 81 is already a square, key 0 | The scene would only repeat a fact the child has just seen. |
| No square picture fits (an algebra story, two clues, letters only) | 4 | `AIGEN_grade5_433beb48-…` 6n + 9 = 105; `IPMTB_grade5_ch04_q026` add to itself and multiply by itself | Not a square idea on the board. |
| A root with no method (the lesson just states √144 = 12 inside a longer story) | 2 | `AIGEN_grade5_95408d7a-…` two frames, perimeters | Nothing to animate for the root; the rest is perimeter work. |
| A square, then too much other work | 2 | `EXT_G5_FP_2016_003` between 4² and 4³; `AIGEN_grade5_4795774d-…` red and blue tiles | The scene would be a small part of the question. |
| Digit puzzles (form the smallest square from the digits 2, 4, 0, 1) | 2 | `IPMTB_grade5_ch04_q030`, `q031` | Option elimination by digits, not a square idea. |
| Prime pairing (v1) | 2 | `EXT_G5_WS_B5_017`, `EXT_G5_WS_B5_019` | Factor-board goal later (open question 3). |
| Decimal key | 1 | `EXT_G5_FP_2021_036` 0.000326 − ? | Decimal squares are not in this board; nothing is rounded. |
| Options of another kind | 1 | `EXT_G5_WS_B5_024` which can be the number of pencils | Its options are settled in a mixed way; could join shape 6 later. |
| **Total refused** | **49** (47 if pairs move to the factor board) | | |

Also refused at build time, whatever the shape: any number that is not a whole number; a root of a number that is
not a perfect square; a side above 999 or a square above 99999; a split into more than three parts; more than two
last-digit candidates; a lesson line about these numbers that disagrees with ours; a lesson that writes its answer
before the scene's first move.

---

## 4. Truth rules (`squareProblems`, written apart from the generator)

The unit tests run these over every bank question the board serves, and the registry runs them again before a child
sees a scene. Each rule is one check in code.

**Numbers**
1. Every square fact on the board is exact: `a × a = v` and `a² = v` have v = a·a.
2. A split's parts add up to the side (10 + 4 = 14), each strip product is side × part, and the strip products add up
   to the square.
3. A round-up is n × (n + m) − n × m with m from 1 to 3, the cut piece is exactly n × m, and the result is n².
4. A tile picture has side n ≤ 12 and n × n tiles: rows = columns = n. A side above 12 is never drawn as tiles.
5. A root r is a whole number and r × r = N exactly.
6. Fences are (10a)² and (10a + 10)², with (10a)² < N < (10a + 10)², and 10a < r < 10a + 10.
7. The last-digit candidates are exactly 10a + d for every digit d from 0 to 9 with d·d ending in N's last digit;
   each `d × d = e` line is true; r is one of them; every other candidate's square is not N, and if it is shown it is
   computed exactly.
8. A walk is two consecutive squares (r − 1)² < N = r².
9. Nearest: the neighbours are consecutive squares k² < N < (k + 1)²; to add, the target is (k + 1)²; to take away
   or count what is left over, it is k²; the gap d = |target − N| is above 0.
10. Boundary: the target is the first square at or above 10^(m − 1) (or the last at or below 10^m − 1), and the square
    on its other side has the wrong number of digits.
11. Grow: the new side is the old side plus k (k ≥ 1, or minus k for a shrink); the new pieces add up exactly to
    new² − old² (a row and a column: n + n + 1; a border: 4n + 4; k on two sides: 2nk + k²).
12. The gap backwards: g is odd, (g − 1) ÷ 2 = n is a whole number, and n² + g = (n + 1)².
13. Which option: every option gets exactly one verdict; "last digit" only for an option ending in 2, 3, 7, 8 or in
    exactly one zero; "in a gap" shows consecutive squares k² < o < (k + 1)²; "lands" shows r × r = o; exactly one
    option fits the question (is, or is not, a square) and it is the keyed one.
14. Root equation: r = b − a ≥ 1, x = r × r, and the check √(r²) + a = b is true.
15. Layers: the layer sizes are 1, 3, 5, … (2i − 1), and they add up to the square of their count.

**Answer and lesson**
16. The ringed value equals the keyed option's one number; or the lesson writes that value before its own ending takes
    over, and does at most two more lines of working (none a square or a root) before its answer.
17. Every square fact, fence, candidate and gap the lesson writes for these numbers agrees with ours. One
    disagreement refuses the scene.
18. Every number on the board comes from somewhere really there: the story card, a picture label, an earlier line, a
    working note, or a constant the rule in use declares (1 for the corner, 2 for halving and for the two sides of a
    border, 4 for corners, 10 and its powers for tens).

**Picture claims**
19. Fence marks are in increasing order left to right, the pin sits between its neighbours, and a hop starts at the
    pin and ends on a mark.
20. In a strip square, a wider part is never drawn narrower than a smaller one; a grown piece is drawn on the side the
    narration names.
21. Nothing is rounded anywhere; any value that is not a whole number refuses the scene.

**Shared engine rules (as `sceneChecks.ts` and `factorProblems`)**: every id referred to exists; every token is shown
exactly once; every working note is used; at most two asks, each with one answer, distinct choices, and miss-plays
only for the other choices, with every number in a miss-play computed exactly (`28 × 28 = 784`); spoken lines use
words for operations and none of the words a child must never hear from us; the scene ends on a ticked check.

---

## 5. Scene data

Same pattern as the factor board: lines of frames, a pure `squareBoardAt(scene, cursor)`, tokens that say where they
came from. Field sketch only.

```ts
// src/lib/living/squares/types.ts
import type { BaseFrame, SceneBase } from '../scene';
import type { StepAsk } from '../types';

export type SquareGoal =
  | 'square' | 'root' | 'nearest' | 'boundary' | 'grow' | 'which' | 'rootEquation' | 'layers';

/** A piece of a written row: "22", "×", "=", "or". As the factor board's RowToken. */
export interface SquareToken { id: string; text: string; role: 'num' | 'op' | 'label' }

/** A working note above a row ("22 × 20"), built from copies, that drops in as one number. */
export interface SquareNote { id: string; text: string; at: string; from: string[] }

export interface FenceMark {
  id: string;
  side: number;            // 20
  square: number;          // 400
  role: 'fence' | 'neighbour' | 'test' | 'boundary';
}

export type Picture =
  | { id: string; kind: 'tiles'; side: number; cutAfter?: number }                 // side ≤ 12
  | { id: string; kind: 'strips'; side: number; parts: number[]; roundUp?: number } // parts add to side
  | { id: string; kind: 'fence'; pin: number; marks: FenceMark[] }
  | { id: string; kind: 'digits'; lastDigit: number; rows: Array<{ digit: number; square: number }> }
  | { id: string; kind: 'grow'; from: number; to: number;
      how: 'rowColumn' | 'border' | 'twoSides' | 'difference' | 'gap'; tiles: boolean }
  | { id: string; kind: 'layers'; side: number }
  | { id: string; kind: 'options'; values: number[] };

export type StageOp =
  | { op: 'show'; picture: string; as: 'main' | 'strip' }   // 'strip': the faded thin band
  | { op: 'fill'; picture: string; rows: number }          // tiles fill row by row up to `rows`
  | { op: 'cut'; picture: string }                         // the split lines are drawn
  | { op: 'label'; picture: string; part: string; text: string }   // a product lands in a strip
  | { op: 'trim'; picture: string }                        // round-up: the extra columns slide away
  | { op: 'mark'; picture: string; mark: string }
  | { op: 'pin'; picture: string }                         // the question's number drops onto the line
  | { op: 'hop'; picture: string; to: string; label: string }
  | { op: 'grow'; picture: string; piece: 'row' | 'column' | 'corner' | 'border' | 'side' }
  | { op: 'liftCorner' | 'splitArms'; picture: string }    // the gap backwards
  | { op: 'verdict'; picture: string; option: number; as: 'lands' | 'gap' | 'lastDigit' }
  | { op: 'side'; picture: string; text: string };         // "√x" becomes "12"

export type SquareMiss =
  | { kind: 'ghostSquare'; side: number; square: number }  // 28 × 28 = 784 lands far past 484
  | { kind: 'wrongWay'; to: number }                       // the hop goes up when we may only take away
  | { kind: 'twoRows'; side: number }                      // n × 2: only two rows light
  | { kind: 'noCorner' }                                   // the corner stays empty: a hole
  | { kind: 'skipsSquare'; side: number; square: number }; // 18 × 18 = 324: a square still sits between

export interface SquareAsk extends StepAsk { shows?: Record<number, SquareMiss> }

export interface SquareFrame extends BaseFrame {
  stage?: StageOp[];
  show?: string[];                          // tokens of this line's row that appear now
  /** 'p:<picture>.<part>', 'm:<mark>', 'story:<i>', 'L<line>:<token>', 'note:<id>'. */
  from?: Record<string, string[]>;
  notes?: SquareNote[];
  lift?: string[];                          // lit while said
  ringRow?: boolean;
  tick?: boolean;
  ask?: SquareAsk;
}

export type SquareLineKind = 'picture' | 'work' | 'result' | 'check';

export interface SquareLine {
  kind: SquareLineKind;
  picture?: string;                         // the picture this line plays on
  text?: string;                            // a row's text, tokens joined by spaces
  tokens?: SquareToken[];
  frames: SquareFrame[];
}

export interface SquareScene extends SceneBase {
  board: 'squares';
  goal: SquareGoal;
  given: { n?: number; N?: number; add?: boolean; options?: number[]; a?: number; b?: number };
  /** Worked out by the generator; the checks work it out again their own way. */
  expect: { value: number; side?: number; square?: number };
  pictures: Picture[];
  lines: SquareLine[];
}
```

Generator and adapter, as the factor board's:

```ts
// src/lib/living/squares/build.ts
export interface SquareSceneInput {
  id: string;                                // names the scene, picks the phrasing (stable)
  goal: SquareGoal;
  numbers: { n?: number; N?: number; options?: number[]; a?: number; b?: number; k?: number };
  method?: 'tiles' | 'split' | 'roundUp' | 'tens' | 'fence' | 'walk' | 'table';
  split?: number[];                          // the lesson's split parts, if it writes one
  lessonSquares: Record<number, number>;     // every k × k = v the lesson writes, for rule 17
  turns?: TeachAskLike[];                    // the lesson's own asks that match a scene move
}
export function whySquareNot(input: SquareSceneInput): string | null;
export function buildSquareScene(input: SquareSceneInput): SquareScene | null;   // null = refuse

// src/lib/living/squares/fromLesson.ts
export function squaresFromLesson(questionId: string, beats: TeachBeat[], correctOptionText: string)
  : LivingLesson<SquareScene> | null;
```

---

## 6. Narration

Fixed sentences with slots, two or three phrasings per move chosen by the question id. Numbers are spoken as
digits (the voice reads them), operations in words. One or two short sentences per frame. British spelling. None of
the words Wrong, Incorrect, Failed or Error, ever.

### 6.1 Templates

| Move | Templates (slots in braces) |
|---|---|
| Tiles appear | "Here is a square of tiles: {n} rows, with {n} in each row." / "{n} rows of {n}. That is the square of {n}." |
| Strip square appears | "A square {n} on each side. Too many tiles to draw, so here is its shape." |
| Meaning | "{n} squared means {n} times {n}: every tile in the square." |
| Cut | "Cut it into a strip {A} wide and a strip {B} wide." / "Split the top into {A} and {B}." |
| Strip product | "The big strip is {n} rows of {A}. {n} times {A} is {P}." / "{n} times {B} is {Q}." |
| Round up | "{n} times {n+m} is {X}. That is {m} column(s) of {n} too many. Take them away." |
| Strips together | "Put the strips back together: {P} plus {Q} is {v}." |
| Square result | "So {n} squared is {v}." |
| Fences | "Two squares we know. {a} times {a} is {A}." / "And {b} times {b} is {B}. {N} sits between them." |
| Between | "So the side is between {a} and {b}." |
| Last digit | "{N} ends in {e}." / "{d1} times {d1} is {s1}. {d2} times {d2} is {s2}. Both end in {e}." |
| Candidates | "So it is {c1} or {c2}." / "Only a number ending in 5 makes a square ending in 5. So we try {c}." |
| Choose | "{N} is nearer to {A}, so we try {c1} first." |
| Test lands | "{v}: right on {N}." |
| Walk | "{k} times {k} is {s}. Too small." / "Add a row, a column and a corner: {k+1} times {k+1} is {N}." |
| Root result | "So the square root of {N} is {r}." |
| Direction | "We may only take away, so we slide down to the square just below {N}." / "We add, so we go up to the first square above {N}." |
| Gap | "From {N} down to {s} is {d}." / "From {N} up to {S} is {d}." |
| Grow | "A new row of {n}. A new column of {n}. And 1 to fill the corner." / "A border all round: the side grows by 2, to {n+2}." |
| Gap backwards | "One of the {g} is the corner. Lift it off: {g−1} are left." / "The row and the column are the same length. Half of {g−1} is {h}." |
| Which: gap | "{o} sits between {s} and {S}. No whole number fits in between, so {o} is not a square." |
| Which: last digit | "{o} ends in {e}. No square ends in {e}." |
| Which: lands | "{r} times {r} is {o}. A square." |
| Root equation | "Take the {a} away from both sides: {b} take away {a} is {r}." / "The root is the side of the square. x is all the tiles inside." |
| Check | "Check. {N} take away {d} lands on {s}, and that is {k} times {k}." / "The side is {r}, and {r} rows of {r} make {N}." |

### 6.2 Full narration: three real questions

**A. `VAR2_EXT_G5_WS_B5_007_04`: Find the square of 14 (key 196).** The lesson's first three beats play as written
(`14² = ?`, its baby 3 × 3 square, the turn "which sum gives the square of 14?"). Story card: `14² = ?`,
`3² = 3 × 3 = 9`. Picture: strip square, side 14.

| # | Board | Sparky says |
|---|---|---|
| 1 | Strip square appears; 14 flies from the story card onto the top and the side. Row `14² = 14 × 14`. | "Here is our square: 14 along the top and 14 down the side. Too many tiles to draw, so here is its shape." |
| 2 | The row completes. | "14 squared means 14 times 14: every tile in the square." |
| 3 | A cut line is drawn; the top label splits into 10 and 4. Row `14 × 14 = 14 × 10 + 14 × 4`. | "Cut it into a strip 10 wide and a strip 4 wide." |
| 4 | Note `14 × 10` forms, drops into the big strip as 140. | "The big strip is 14 rows of 10. 14 times 10 is 140." |
| 5 | Note `14 × 4` forms, drops into the thin strip as 56. Row `14 × 14 = 140 + 56`. | "The thin strip is 14 rows of 4. 14 times 4 is 56." |
| T | Turn (the lesson's own): "What do they make together?" 196 / 186 / 206. A reply only for the others ("Add the ones first: 0 and 6 make 6. Then the tens."). | |
| 6 | Both strip labels fly into the note `140 + 56`; it drops in as 196, written once inside the whole square as the cut line fades. | "140 plus 56 is 196." |
| 7 | Row `14² = 196`, ringed. | "So the square of 14 is 196." |
| 8 | Row `√196 = 14`: 196 from inside the square, 14 from the side label. Ticked. | "Going back: a square of 196 has 14 on each side." |

**B. `VAR2_EXT_G5_WS_B5_001_01`: Find the square root of 484 (key 22).** The lesson's first three beats play as
written (`√484 = ?`, the turn "what is a square root asking?", `? × ? = 484`). Story card: `√484 = ?`, `? × ? = 484`.

| # | Board | Sparky says |
|---|---|---|
| 1 | Fence line appears with the pin 484. Mark 400 (`20 × 20`). Row `20 × 20 = 400`. | "Two squares we know. 20 times 20 is 400." |
| 2 | Mark 900 (`30 × 30`). Row `30 × 30 = 900`. | "And 30 times 30 is 900. 484 sits between them." |
| T1 | Turn (the lesson's own): "So where is our number?" between 10 and 20 / between 20 and 30 / between 30 and 40. Miss-play for "between 10 and 20": a ghost mark 100 appears left of 400, and the pin is outside the gap. "484 is past 400, so it is not in that gap." Undo, ask again. | |
| 3 | A quiet note under the line: "side between 20 and 30". | "So the side is between 20 and 30." |
| 4 | The fence line shrinks into the thin strip. The last-digit card appears; the 4 of 484 lights. | "484 ends in 4." |
| 5 | Rows `2 × 2 = 4` and `8 × 8 = 64`, last digits ringed. | "2 times 2 is 4. 8 times 8 is 64. Both end in 4." |
| 6 | Row `22 or 28`, each built from the 2 of "20" and a ringed digit. | "So it is 22 or 28." |
| T2 | Turn (the lesson's own): "484 is closer to 400 than to 900. Which shall we try?" 22 / 28. Miss-play for 28: a ghost mark `28 × 28` = 784 lands on the strip far to the right of 484. "784 is far past 484." Undo, ask again. | |
| 7 | Strip square appears, side 22, top cut into 20 and 2. Row `22 × 22 = 22 × 20 + 22 × 2`. | "Test 22. A square 22 on each side, cut into 20 and 2." |
| 8 | Note `22 × 20` → 440 in the big strip. | "22 times 20 is 440." |
| 9 | Note `22 × 2` → 44 in the thin strip. Row `22 × 22 = 440 + 44`. | "22 times 2 is 44." |
| 10 | Row `440 + 44 = 484`. On the thin strip, a test mark 484 lands exactly on the pin. | "440 plus 44 is 484: right on 484." |
| 11 | Row `√484 = 22`, ringed. | "So the square root of 484 is 22." |
| 12 | Row `22 × 22 = 484`: both 22s from the ring, 484 from the pin. The pin gets a success ring. Ticked. | "Check. 22 rows of 22 make 484, so the side is 22." |

**C. `EXT_G5_WS_B5_014`: What least number should be subtracted from 386 to make it a perfect square? (key 25).**
The lesson's first beat plays as written (`386 − ? = a perfect square`). Story card: that line.

| # | Board | Sparky says |
|---|---|---|
| 1 | Fence line with the pin 386; a small arrow points left. | "We may only take away, so we slide down to the square just below 386." |
| 2 | Mark 400 to the right of the pin. Row `20 × 20 = 400`. | "20 times 20 is 400. That is just above 386." |
| T1 | Turn (the lesson's own): "Which square comes just before 400?" 18 × 18 / 19 × 19 / 10 × 10. Miss-play for 18 × 18: a ghost mark 324 lands left of the pin with an empty dashed slot between it and 400. "324 is a square, but another square still sits between 324 and 400." For 10 × 10, the ghost 100 lands far left, same words. Undo, ask again. | |
| 3 | Strip square in round-up form: 19 down the side, 20 along the top. Note `19 × 20` → 380 inside. Row `19 × 20 = 380`. | "19 times 20 is 380." |
| 4 | The last column (1 wide) turns the hint colour and slides out. Row `380 − 19 = 361`. | "That is one column of 19 too many. Take it away: 361." |
| 5 | Row `19 × 19 = 361`. The shape is now a square with 361 inside. | "So 19 times 19 is 361." |
| 6 | The fence line returns as the picture. 361 flies from the row onto a mark left of the pin. | "361 is below 386, and 400 is above. 386 sits in the gap." |
| T2 | Turn (the lesson's own): "How do we find the amount to take away?" 400 − 386 / 386 − 19 / 386 − 361. Miss-play for 400 − 386: the hop goes up to 400 and shakes. "That goes up. We may only take away." For 386 − 19: reply only, "19 is the side of the square, not a square on the line." Undo, ask again. | |
| 7 | A hop arc from 386 down to 361, labelled 25. Note `386 − 361` → row `386 − 361 = 25`, ringed. | "From 386 down to 361 is 25. So we take away 25." |
| 8 | Row `386 − 25 = 361`. The pin glides along the arc and lands on 361, which shows `19 × 19`. Ticked. | "Check. 386 take away 25 lands on 361, and 361 is 19 times 19." |

---

## 7. Motion

House timings (SPEC §4.1 and the version 2 values: a move about 850 ms, a working note held 1.4 s). At most 8 things
move in one frame.

| Step | Motion | Reduced motion |
|---|---|---|
| Tiles appear | Rows slide in from the top, one row each 70 ms, the whole fill under 900 ms. Side labels fly in from the story card. | The full square appears; side labels appear in place. |
| Cut | A pen line draws down the square (350 ms); the top label splits into its parts (glide). | The cut line and the part labels appear. |
| Strip product | Note born from the side label and the part label (550 ms), held, then drops into the strip (450 ms). | The note stays shown above its strip; the product appears. |
| Round up | The extra column turns the hint colour, then slides out to the right and fades (600 ms). | The extra column stays in place, greyed, with a thin outline. |
| Strips together | Both products fly into one note; the cut line fades as the sum lands in the middle. | The sum appears in the middle; the cut line stays faint. |
| Fence mark | The mark is born at its place on the line (550 ms); the caption fades in. | The mark appears. |
| Pin | The number drops from the story card onto the line (450 ms glide). | It appears on the line. |
| Hop | The arc is drawn like a pen stroke (350 ms), then the label appears. In the check, the pin glides along the arc (600 ms). | The arc and label appear; the end mark gets a 400 ms highlight. |
| Picture change | The old picture shrinks into the thin strip at the top (600 ms) before the new one is born. Never during a flight. | The thin strip and the new picture appear. |
| Grow | The new row slides in from below, the column from the right (450 ms each, in that order, one phrase); the corner pops in (300 ms, `back.out`). A border grows on all four sides at once. | The new pieces appear, outlined in the highlight colour. |
| Gap backwards | The corner tile lifts and floats aside (450 ms); the arms slide apart and lie side by side (600 ms). | The corner shows set aside and the arms side by side. |
| Which | A chip drops from the options row onto the fence line or the last-digit card; its verdict mark is drawn; it returns to its place, marked. | Verdict marks appear on the chips. |
| Answer and check | The answer ring (600 ms), then a 300 ms pulse; the tick draws (350 ms). | Ring and tick appear. |

Camera: on a phone, the stage never pans; only the working column scrolls to its newest line. Nothing moves while the
child chooses.

---

## 8. Two looks

Colours are named only as design roles. The board stays on a light surface in both looks (as every board does).

| Part | Notebook look (now) | Adventure look (later) |
|---|---|---|
| Board surface | `card` on the notebook page; faint `line` grid behind the picture, like squared paper | warm paper inside the night-blue frame, as the Playful world plan sets for all boards; still light |
| Tiles of the old square | `soft` fill with a thin `line` edge | `soft` fill, rounder corners from the look's radius token, like paving stones |
| New pieces (row, column, border, corner) | `highlight` fill, `ink` edge | `highlight` fill, a small `star` sparkle when the corner lands |
| Strip square edges and cut lines | `ink` edges, `line` cut lines | same roles, thicker hand-drawn stroke |
| Fence line and marks | `ink` line and squares; captions in `ink` at 60% | same, with marks as little posts |
| The question's pin | `action` | `action` |
| Last-digit candidates, the trimmed column, "side between" note | `hint` | `hint` |
| The keyed topic colour | `topic` colour for the square's side labels | same |
| Answer ring, ticks, a test that lands | `success` | `success` (with the look's celebration) |
| A choice that misses (ghost square, wrong-way hop) | `retry`, dashed | `retry`, dashed |
| Working rows | `ink` on `card`, faded rows at 40% | same |

No hex values; the view reads `design/tokens.json` through the `ui-*` classes and `tokens.css`.

---

## 9. Reuse, new work, files

**Recommendation: a new board, `squares`, not a mode of the factor board.** Its pictures (tiles, strips, fence line,
grow) are not trees, and only 2 of 170 lessons pair primes. Prime pairing fits the factor board better, as its own
goal (factor-tree.md, rule 8, already sketches it), with `gr5_squares` added to that board's nodes only for that goal.

**Reused as is**
- `src/lib/living/lessonParts.ts`: `assembleLesson`, `writesOf`, `answeredAt`, `beatWriting`, `keyedIs`, `numbersIn`.
- `src/lib/living/scene.ts`, the registry contract (`BoardLogic`), `boardView` in `boardViews.tsx`.
- The factor board's row vocabulary (`RowToken`, `RowNote`, `from` sources, `lineSource`) and its pure-state pattern
  (`factorBoardAt`); copy the shapes into `squares/types.ts` rather than import factor types.
- `src/components/living/factors/stage.ts` (`boxRoomOf`, `onStage`) for the stage contract.

**Reused by copying a small piece**
- The hop arc and marker motion from `src/components/living/expr/NumberStrip.tsx` (it is typed to expression scenes).
- Unit-square drawing from `src/components/living/geometry/draw.ts` for tiles.

**New**
- The reader of square lessons (patterns in section 2.1), seven small generators, the truth rules, layout (fence
  spacing, strip widths, tile size), and the view with its pictures.

| File | What | Size |
|---|---|---|
| `src/lib/living/squares/types.ts` | scene types (section 5) | S |
| `src/lib/living/squares/read.ts` | reading the lesson: n, N, splits, fences, candidates, answer lines | M |
| `src/lib/living/squares/build.ts` | the seven generators and `buildSquareScene` | L |
| `src/lib/living/squares/words.ts` | narration templates | S |
| `src/lib/living/squares/checks.ts` | `squareProblems`, written apart from `build.ts` | L |
| `src/lib/living/squares/state.ts` | `squareBoardAt` | S |
| `src/lib/living/squares/layout.ts` | positions for every picture; tests check nothing overlaps | M |
| `src/lib/living/squares/fromLesson.ts` | `squaresFromLesson` | M |
| `src/lib/living/squares/logic.ts` | `squaresLogic: BoardLogic<SquareScene>`, nodes `gr5_squares`, gallery samples | S |
| `src/components/living/squares/SquareBoard.tsx` | stage contract, picture area, working column, flights | L |
| `src/components/living/squares/{Tiles,StripSquare,FenceLine,DigitsCard,GrowSquare,OptionsRow}.tsx` | one picture each | M each |
| `src/lib/__tests__/livingSquares.test.ts` | every served bank question passes `squareProblems`; refusal reasons for the rest | M |

Plus one line in `BOARDS` (`squaresLogic`) and one in `BOARD_VIEWS`. Overall: logic L, view L.

---

## 10. Expected coverage

**How I counted.** I dumped all 170 questions with their lessons and census groups using a throwaway vitest run of
`censusQuestions(5)` and `classify` (`scripts/living/census.ts`, `scripts/living/classify.ts`), then applied the
reading rules of section 2.1 in a throwaway Python script, in the order of section 2: root equation, prime pairs,
layers, grow, nearest, boundary, which option, root, square of n. Every rule checks its arithmetic exactly (a square
line must be true, a neighbour must be the consecutive square, the answer line must equal the key). It also applies
the start and hand-back rules (the last square idea; at most two more lines; no other square). It is not the real
generator. Built boards have come in a few per cent under their design counts, so read these as upper estimates.

| Census group | Questions | Served | How |
|---|---:|---:|---|
| Root equations `√x + a = b` | 36 | 36 | root equation (if this board takes them: open question 1) |
| Least to add or subtract | 23 | 14 | nearest 9, grow 2, square of n 2, boundary 1 (+2 prime pairs later) |
| Expressions with squares | 21 | 8 | square of n 7, root 1 (overlap with the expressions board) |
| Square root | 19 | 18 | root (fences 13, walk 4, table 1) |
| Next square | 18 | 14 | grow 12, root 1, square of n 1 |
| Square of a number | 16 | 16 | square of n (tiles 7, strips 9) |
| Which is a square | 15 | 5 | which option 4, boundary 1 |
| Square stories | 12 | 8 | root 7 (2 hand back), square of n 1 |
| Other | 7 | 1 | square of n (`39 × 40 − 39`) |
| Sum of odd numbers | 1 | 1 | layers |
| Words only, "None of these" key | 2 | 0 | |
| **Total** | **170** | **121 (71%)** | 117 end on the key, 4 hand back |
| Without root equations | 134 | **85 (50%)** | |

Against the census's own family ("square and root": the six groups of 92 questions), the board serves 68 (74%);
the census expected about 67.

**Getting past 70% truthfully.** The board alone reaches about 71% only if it also takes the 36 root equations. Without
them it is about 50%, and the topic needs the equations board's √x shape (about 31 of 36 on the census's yield) to
reach about 68%. The honest ways past 70%, in order of value:
1. Serve the root equations (on this board, recommended, or the equations board): +36.
2. The expressions board extension serves the 19 several-squares questions (sums of squares, `m² + n²`,
   `(6² + 8²)²`): +10 to 15, taking the topic to about 77%.
3. Two small additions to "which option": the "ends in 5 but not in 25" knock-out and a round-up root test
   (`EXT_G5_WS_B5_002`, and `EXT_G5_FP_2017_016` if its "All are squares" option is handled): +1 to 2.
4. Prime pairs on the factor board: +2 (+1 more with options).

**Developer gallery** (`/dev/living/boards?q=<id>`):

| Id | Shows |
|---|---|
| `VAR2_EXT_G5_WS_B5_024_04` | 12 × 12 tiles, cut after column 10 |
| `VAR2_EXT_G5_WS_B5_007_04` | strip square 14 = 10 + 4 (narration A) |
| `EXT_G5_FP_2018_034` | 125 × 125 in three strips (100, 20, 5) |
| `VAR2_EXT_G5_WS_B5_001_01` | √484: fences, last digit, test (narration B) |
| `VAR2_EXT_G5_WS_B5_007_01` | √81 by walking up: 8 × 8 grows to 9 × 9 |
| `EXT_G5_WS_B5_014` | least to take from 386, round-up 19 × 20 − 19 (narration C) |
| `EXT_G5_WS_B5_015` | least to add to 1400: 37² is below, so 38² |
| `AIGEN_grade5_6bbe6abc-c0c0-42b4-926a-2a31c04afbf5` | the gap backwards: 39 → corner 1 → 19 and 19 |
| `AIGEN_grade5_f1fe077a-4169-4b2d-8add-83014e721e8e` | a border all round: 14 → 16, 256 − 196 = 60 |
| `IPMTB_grade5_ch04_q002` | which is a square: three chips in a gap, 289 lands |

If open question 1 is yes, add `BOOST_EXT_G5_WS_B5_001_05` (√x + 10 = 22: the side becomes 12, tiles fill).

---

## 11. Open questions for the lead

1. **Who serves the 36 root equations?** The census gave them to the equations board ("√x as the unknown"). I
   recommend **this board**: the lessons are identical line for line, every one says "the side of the square is the
   root, all the tiles are x", and 27 of them draw a 12-or-smaller grid. The undo step is one working note
   (`22 − 10`), which needs no balance. It is also the only way this board passes 70% on its own. If the lead wants
   the balance for the undo, the equations board can do it, but it would end on `√x = 12` and lose the picture.
2. **Single-square expressions (8 questions: `(3 + 2)²`, `54²` after a fraction intro).** Serve them here (tiles or
   strips), with `squares` before `expr` in `BOARDS` for `gr5_squares`. Recommended: yes. The 19 several-squares
   questions stay with the expressions board.
3. **Prime pairs (588 ÷ ?, 3 × 4 × 5 × 6 × ?).** Only 2 lessons. Recommend a later factor-board goal (tree, then pair
   the leaves, the lonely primes multiply to the answer), not part of this board's v1.
4. **Roots by bracketing, not pairing.** The factor-tree design's open question 3 asked whether to teach bare roots by
   pairing primes. The lessons never do. Recommend: follow the lessons (fences, last digit, test), and confirm that
   default stands.
5. **Tile cap at 12, strips above.** Matches the lessons' own grid figures. Recommend: keep.
6. **AI-written stories.** All 14 grow scenes and 7 of the story roots are `ai_generated`; they reach children only
   when the AI-questions switch is on, as for every board. Recommend: no change.
7. **The "which option" scene tests up to four numbers, about 12 to 16 frames.** Recommend: allow it, but cap at 16
   frames and refuse longer ones; the alternative is to test only the keyed option and one other, which loses the
   point of the question.
