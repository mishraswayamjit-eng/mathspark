# Living Maths board 9: the sequence strip

Status: design only, 29 Dec 2026. Nothing here is built. Branch `lm-design-sequence` (from 793eb6f).

It follows the settled rules in [SPEC.md](../SPEC.md) (version 2: one move per spoken phrase, working note before
result, colour carries identity, nothing already on the board shifts, history stays faded, every scene ends in a
visual check, at most two child turns), the house style of [bar-model.md](bar-model.md) and
[factor-tree.md](factor-tree.md), and the board contract in `src/lib/living/registry.ts` (`BoardLogic`).

Chapter: `gr5_sequences` (114 questions, all with a lesson, none served today). The requirements come from
[G5-CENSUS.md](../G5-CENSUS.md) section 4. Every count below comes from a throwaway script that applies this
document's reading rules to the real lessons in `src/data/teach/scripts.json` (section 10 says how).

---

## 0. The board in one paragraph

The terms sit in boxes on one strip, left to right. Between two neighbours an arc is drawn, and the rule is
written on the arc (`+4`, `−42`, `×2`, `÷10`). A term we do not know is a dashed `?` box. When the arcs agree, the
`?` boxes fill one by one, each number flying in along its arc. For a far-away term the strip is squeezed: the
boxes we can see, a dotted run, and the target box, with one long arc over the run labelled `11 jumps of +4`. For
a sum, rainbow arcs join the first and last boxes, then the second and second last, and each rainbow carries the
same pair total. Under the strip the working is written down the page, and every number in it flies in from the
box, arc or tag it came from.

---

## 1. What the child sees

### 1.1 The picture in words

- **Large:** the numbers in the boxes, the labels on the arcs, the working rows and the ringed answer. On a phone
  none of these is under 20px; the boxes' numbers are 22px.
- **Quiet:** the dotted run of a squeezed strip, the faint rainbows that stand for "and so on", faded earlier rows,
  and position tags (`1st`, `12th`). Tags appear only on the boxes the narration names (the first term, the term we
  count from, the target), and those are 20px when lit, so a tag a child must read is never small.
- **Dashed** means "not known yet" (DESIGN.md: a dashed 2px outline means "not yet"). A `?` box is dashed; it turns
  solid when its number lands.
- **One idea per board:** the strip and its arcs. There is no second picture. The working rows are the words of the
  strip, written down.

### 1.2 Sketches

`[15]` is a box, `[ ? ]` a dashed box, `╭+4╮` an arc with its label, `· · ·` the dotted run of a squeezed strip,
`◯` the answer ring, `✓` a ticked check. Faded history is in braces `{…}`.

**Phone stage, about 340 × 300** (EXT_G5_FP_2021_005, 12th term of 15, 19, 23, 27, …; end of the scene):

```
┌──────────────────────── 340 ────────────────────────┐
│          ╭──────── 11 jumps of +4 = +44 ───────╮     │  long arc, quiet until its turn
│   ╭+4╮  ╭+4╮  ╭+4╮                              │     │
│ [15]  [19]  [23]  [27]   · · · · · · ·    ( 59 )◯   │  boxes 22px, ringed answer box
│  1st                                        12th     │  only the named tags
│ ──────────────────────────────────────────────────── │
│ {12 − 1 = 11}                                        │  faded history
│ {11 × 4 = 44}                                        │
│  15 + 44 = 59                                        │
│  15 + 3 × 4 = 27  ✓                                  │  the check, ticked
└──────────────────────────────────────────────────────┘
```

**Tablet stage, about 600 × 400** (same scene, mid-way: the child has just chosen "11 jumps"):

```
┌─────────────────────────────────── 600 ───────────────────────────────────┐
│                   ╭──────────────── 11 jumps of +4 ────────────────╮      │
│     ╭─+4─╮   ╭─+4─╮   ╭─+4─╮                                        │      │
│   [ 15 ]   [ 19 ]   [ 23 ]   [ 27 ]    · · · · · · · · · ·    [  ?  ]    │  boxes 30px
│    1st                                                          12th     │
│ ───────────────────────────────────────────────────────────────────────── │
│   12 − 1 = 11        ← the 12 flies from the 12th tag, the 1 from the 1st  │  rows 26px
│                                                                           │
└───────────────────────────────────────────────────────────────────────────┘
```

**Laptop stage, about 830 × 530** (AIGEN_grade5_a58b48cf…, the sum of 15 rows; the pairs step):

```
┌──────────────────────────────────────────── 830 ─────────────────────────────────────────────┐
│                  ╭──────────────────────────── 52 ─────────────────────────────╮             │
│                  │        ╭──────────────────── 52 ────────────────────╮        │             │
│                  │        │       ╭ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─╮      │        │  faint      │
│   ╭─+3─╮ ╭─+3─╮  │        │       │                              │      │        │  rainbows   │
│ [  5 ] [  8 ] [ 11 ]   · · ·   [ 26 ]   · · ·   [ 41 ] [ 44 ] [ 47 ]                           │  boxes 34px
│   1st                            8th                          15th                             │
│ ─────────────────────────────────────────────────────────────────────────────────────────────  │
│ {8 − 5 = 3}   {15 − 1 = 14}   {14 × 3 = 42}   {5 + 42 = 47}                                   │  history, one faded line
│  5 + 47 = 52                                                                                   │
│  8 + 44 = 52                                                                                   │  rows 30px
│  (15 − 1) ÷ 2 = 7                                                                              │
└──────────────────────────────────────────────────────────────────────────────────────────────┘
```

**Phone sketches of the other shapes** (start or middle of each scene):

```
Missing terms, add rule (IPMTB_grade5_ch03_q028)        Multiply rule (IPMTB_grade5_ch03_q023)
   ╭+17╮ ╭+17╮ ╭+17╮ ╭+17╮                                 ╭×3╮ ╭×3╮ ╭×3╮ ╭×3╮ ╭×3╮
 [17]  [34]  [51]  [68]  [ ? ]                           [1]  [3]  [9]  [27] [81] [ ? ]
  ↑ filled by undoing +17                                 81 × 3 = 243

Growing jumps (IPMTB_grade5_ch03_q025)                  Odd one out (IPMTB_grade5_ch03_q006)
  ╭+3╮ ╭+5╮ ╭+7╮ ╭+9╮ ╭+11╮ ╭+13╮                          ╭+16╮╭+16╮╭+17╮╭+15╮╭+16╮
 [2]  [5]  [10] [17] [26] [ ? ] [ ? ]                    [16][32][48][-65-][80][96]
   (3)  (5)  (7)  (9)  (11) (13)   ← the jumps row                64 drops in above the struck 65
     ╰+2╯ ╰+2╯ ╰+2╯ ╰+2╯ ╰+2╯      ← jumps of the jumps   +17 and +15 in the retry tone

Middle out (EXT_G5_WS_B2_013, 7 odd numbers, average 31)
                      ╭+2╮ ╭+2╮ ╭+2╮
 [ ? ] [ ? ] [ ? ] [ 31 ] [33]  [35]  [ 37 ]◯
                     4th              7th
```

**Wrapping (fill and growing only).** A row holds as many boxes as fit at the stage's box size (a phone holds 5 or 6
two- or three-digit boxes, 3 of the 7-digit decimals; a tablet about 9; a laptop about 12). A longer strip carries on
in a second row. The jump across the break is drawn as a half-arc leaving the right end of row 1 and a half-arc
entering the first box of row 2, both with the same label. A strip never needs a third row (see the limits in 3.2).
Sums and far terms never wrap: they squeeze instead (1.3).

### 1.3 How the strip squeezes

- **Far term:** always squeezed, on every screen, because "you do not need every box" is the idea. Shown: the given
  terms (on a phone at most three before the term we count from, always keeping that term), the dotted run, the
  target box. One long arc rises from the term we count from to the target.
- **Sum:** drawn in full when all the terms fit one row on that screen; otherwise the first three and last three,
  with the dotted run between, and for an odd count the middle box sits in the run. The working rows are the same
  either way; only the picture changes with the screen.

---

## 2. The shapes it serves

### 2.1 Table

"Count" is served questions (scene ends on the key, or reaches a value the lesson writes and the lesson's own checked
ending finishes it, marked "hand back"). Rows marked v2 are not built in the first pass.

| # | Shape | Census group(s) | Count | Example (id: text) | Moves, line by line | Final line |
|---|---|---|---:|---|---|---|
| S1 | Next or missing terms, add rule (up or down; fractions; steps like +111) | next-ap 13, other 2, growing 1 | 16 (2 hand back) | `IPMTB_grade5_ch03_q028`: \*, 34, 51, 68, \* | strip with `?` boxes; turn "what takes 34 to 51?"; `51 − 34 = 17` and the 17 flies onto the arc `+17`; second pair `68 − 51 = 17`; every arc labelled; each `?` filled from the box before it (`68 + 17 = 85`) or, at the front, by undoing (`34 − 17 = 17`); answer boxes ringed | check with the next given term (`22 + 5 = 27 ✓`) or by walking back (`85 − 17 = 68 ✓`) |
| S2 | Multiply rule (×2, ×3, ÷2, ×10, ÷10; tiny decimals; quarters) | geometric 10, story 3 | 13 (2 hand back) | `IPMTB_grade5_ch03_q023`: 1, 3, 9, 27, 81, … next | strip; the lesson's own difference rows if it writes them (`3 − 1 = 2`, `9 − 3 = 6`: "not the same, so it does not add"); turn "what turns 1 into 3, then 3 into 9?"; `1 × 3 = 3`, arcs `×3`; `81 × 3 = 243`, box fills | `243 ÷ 3 = 81 ✓` (undo). Totals of a multiply sequence: the boxes fill to the last day, then hand back to the lesson's own adding |
| S3 | Growing jumps (second difference constant: up, down, slowing) | growing 4, nth-term 1 | 5 | `IPMTB_grade5_ch03_q025`: 2, 5, 10, 17, 26, …, … | strip; arcs one by one `+3 +5 +7 +9`; the jump labels drop into a jumps row under the strip; little arcs between them `+2`; turn "what will the next jump be?"; next jump chip `11`, then `26 + 11 = 37` fills; `13`, `37 + 13 = 50` | the jumps row read back with every little arc `+2` ticked |
| S4 | Far-away term, add rule ("start + (n − 1) × jump"; stories: row 8, day 8) | nth-term 11, story 1 | 12 | `EXT_G5_FP_2021_005`: 12th term of 15, 19, 23, 27, … | squeezed strip; turn "how much does it go up?"; arcs `+4`; long arc `? jumps`; turn "how many jumps from the 1st to the 12th?"; `12 − 1 = 11`; `11 × 4 = 44` (long arc becomes `+44`); `15 + 44 = 59`, target box fills, ringed | `15 + 3 × 4 = 27 ✓`, the 27 flying from the 4th box |
| S5 | Sum of an add sequence (given terms, last term or count; stories: rows, matches, layers) | sum 6, story 10 | 16 (4 hand back) | `AIGEN_grade5_a58b48cf…`: rows of 5, 8, 11, … for 15 rows, total | rule arcs; last term first if not given (S4 moves: `15 − 1 = 14`, `14 × 3 = 42`, `5 + 42 = 47`), or count first if the last is given (`50 − 5 = 45`, `45 ÷ 3 = 15`, `15 + 1 = 16`); rainbow first–last `5 + 47 = 52`; turn "what will 8 and 44 make?"; `8 + 44 = 52`; pairs `(15 − 1) ÷ 2 = 7` (or `16 ÷ 2 = 8`); `7 × 52 = 364`; middle `52 ÷ 2 = 26`; `364 + 26 = 390` ringed | `15 × 52 ÷ 2 = 390 ✓` (write it twice, halve). Stories with a bonus, a leftover or "half" hand back at the total |
| S6 | Sum of the first n natural, even or odd numbers | sum 15 | 15 | `PH3_EXT_G5_WS_B3_026_03_b`: sum of first 20 natural numbers | the strip is made from the words: `1, 2, 3 … 19, 20` (last even number `2 × 25 = 50`; last odd number `2 × 23 − 1 = 45`); then S5's pairs | naturals and evens: `20 × 21 ÷ 2 = 210 ✓`; odd numbers: the lesson's own rule `8 × 8 = 64 ✓` (open question 1) |
| S7 | Odd one out | odd-one-out 4 | 4 | `IPMTB_grade5_ch03_q006`: 16, 32, 48, 65, 80, 96 | arcs one by one, each from a difference row (`32 − 16 = 16` …); the two arcs that break (`+17`, `+15`) draw in the retry tone; turn "which number is spoiling the pattern?"; 65 is struck; `48 + 16 = 64` drops in above it; the two arcs redraw `+16` | `64 + 16 = 80 ✓`, and the struck 65 ringed: "65 does not belong" |
| S8 | Middle out: consecutive numbers from their average (odd count) | other 2 | 2 | `EXT_G5_WS_B2_013`: largest of 7 consecutive odd numbers, average 31 | 7 dashed boxes; turn "where does the average sit?"; 31 drops into the middle box; `3 × 2 = 6` (3 jumps of 2 to the end); `31 + 6 = 37`, last box fills, ringed | `25 + 37 = 62`, `62 ÷ 2 = 31 ✓` (the ends balance) |
| v2 | Two strands woven together (every other term) | growing 1, sum 1 | 0 (refused) | `G5A_SEQUENCES_002`: 5, 40, 8, 35, … 15th + 16th | (v2) the strip splits: odd places rise to an upper row, even places drop to a lower row; each row gets its own arcs; then S4 on each row and an addition | refused in v1: two rules plus a far term in each, two questions only |
| | **Total served** | | **83** | | | |

### 2.2 Are the lessons regular enough, and how the generator reads them

The lessons in this chapter are unusually regular. Two house styles cover almost all of them:

- **Past papers, AI-written and phase-3 lessons** write the sequence as their first line, with the goal after
  it: `15, 19, 23, 27, …   12th term = ?`, `Rows: 5, 9, 13, …   Row 8 = ?`, `5, 8, 11, … 50.   Total = ?`. They mark
  each jump with a note **below** a comma of that line (`{text: ","}`, `nth` 2, 3 …; note text `+4`, `−42`, `×2`).
- **Textbook lessons** (`ipm_textbook`) write it as line `s` or `q` with the gaps as `__`, `*`, `?` or `□`:
  `__, 34, 51, 68, __`. They mark a jump with a note **above** the term it lands on (`{text: "51"}`, note `+17`), and
  write difference rows `d1: 51 − 34 = 17`, fill rows `f0: 68 + 17 = 85`, check rows `k1`, and an answer row `a`.

The generator reads only these things, and then **works everything out again itself**:

| What | Where it is read | Pattern |
|---|---|---|
| The terms | the first written line before the answer beat that is a run of 3 or more comma-separated items | item: a whole number, a decimal, or `a/b`; or a gap marker `?`, `*`, `__`/`___`, `□`, or one capital letter (`K`, `T`). An optional leading label `Rows:`, `Days:`, `Layers:`, `Rings:`. An optional `…`/`...`, then an optional end term (`… 50.`, `…, 29`) that is not followed by another digit, by `.` or `/` and a digit, or by a word (so `… 12 rows` is not an end term). Each term's printed text is kept for its box |
| The question's own run | `questionText`, longest comma run | must agree with the lesson's line where both exist |
| The goal | the rest of that line, else the question | far: `Nth term = ?`, `Nth number`, `Row N = ?`, `Day N = ?`, "tenth term". Sum: `Total`, `sum`, `First N rows = ?`. Fill: gap markers. Next: "next", "next two", "next three" (as many boxes as the keyed option has terms). Odd: "does not belong", "odd one", "odd man". Middle: "average of N consecutive … numbers is A" with "smallest" or "largest". First n: "sum of (the) first N natural/even/odd numbers" builds the list |
| How many terms in a sum | end term, else words | end term: `(l − a) ÷ d + 1` must be a whole number; else "first N", "for N", `(N rows)`, "N rows/days/matches/overs/rings/terms" |
| A stated jump | the question | "increasing by d", "d more than", "+ d each" (lets a two-term run, or a story that gives only `Match 1: 120. + 15 each match.`, through) |
| Where a far term counts from | the lesson's rows | if the lesson multiplies `k × d` with `k = n − p` for a shown position `p` (EXT_G5_FP_2024_029 counts 4 drops from the 5th term, 237), the long arc starts at box `p`; otherwise at the 1st |
| The lesson's own jump notes | `note` ops on the sequence line | each must be **true of the gap it sits on** (difference or ratio of those two neighbours); a lesson that notes `+5, +10, +20` and then decides "×2" is fine, both are true |
| The lesson's jumps row | a row starting `Jumps:` or `Drops:` | for S3 it must equal our first differences; S3 is used only when the lesson's own method is the jumps row (it writes that row, or 3 or more jump notes, before its answer) |
| The answer | the keyed option | `keyedTerms`: strip `₹`; `1,395` (no space) is one number; otherwise split on `, `; each part must be a whole number, decimal or `a/b`, else the key has words (hand back only) |
| The hand-back point | the lesson's rows | the first beat, at or before the answer beat, that writes `… = V` with V the scene's last value (same guard as `factors/fromLesson.ts`) |

All arithmetic is exact (`src/lib/living/build/rational.ts`). Decimals are printed with `decimalText(q, 6)` (the
default of 3 places is too few for 0.000001). Fractions are printed in lowest terms, except that a given box keeps
the question's own print (`2/4` stays `2/4`).

**Finding the rule.** The board tries three rules, each only when the shown terms are enough to establish it:

| Rule | Needs | Fits when |
|---|---|---|
| add (`+d`, `−d`, `+1/2`) | 3 given terms, or 2 and a jump stated in the question | every given term is `first + (position − 1) × d` |
| multiply (`×r`, `÷r`) | 3 given terms including two neighbours, none zero | every given term is `first × r^(position − 1)`, `r ≠ 1` |
| growing | 4 given terms in a row, and the lesson's own jumps row | the jumps between them go up (or down) by the same step, not 0 |

If none fits, or two fit with different answers, the board refuses. The rule spoken in the narration is the rule
found here, so it reproduces every given term, not just the last two.

---

## 3. The shapes it must refuse

### 3.1 Refused in this chapter (31 questions)

| Why it is refused | Count | Ids (examples) |
|---|---:|---|
| Jumps are prime numbers, or the terms are primes (including Roman numerals of primes) | 5 | `EXT_G5_FP_2019_040`, `EXT_G5_FP_2021_025`, `EXT_G5_FP_2023_026`, `EXT_G5_FP_2023_038`, `EXT_G5_WS_B4_017` |
| Repeating blocks, cycles, units digits, "n written n times" | 4 | `G5A_SEQUENCES_003`, `G5A_SEQUENCES_006`, `G5A_SEQUENCES_007`, `EXT_G5_FP_2017_036` |
| Digit or letter patterns (55555, 4444; 1111111; shuffled digits) | 4 | `IPMTB_grade5_ch03_q002`, `q022`, `q030`, `q026` |
| Reasoning, not a strip: which number can appear, how many terms are above 0, an alternating sum, evens minus odds | 4 | `EXT_G5_FP_2020_028`, `G5A_SEQUENCES_004`, `G5A_SEQUENCES_005`, `EXT_G5_WS_B2_006` |
| Squares and cubes (the lesson teaches "what is being squared") | 3 | `IPMTB_grade5_ch03_q024`, `q029`, `q039` |
| Fractions whose tops and bottoms follow two rules, or a key printed in a form the rule cannot make (`8/4`) | 3 | `IPMTB_grade5_ch03_q016`, `q037`, `q045` |
| Key is "None of these" | 3 | `EXT_G5_FP_2022_002`, `EXT_G5_FP_2024_016`, `IPMTB_grade5_ch03_q012` |
| Two strands woven together (v2) | 2 | `EXT_G5_FP_2016_030`, `G5A_SEQUENCES_002` |
| Each term the sum of the two before it | 1 | `G5A_SEQUENCES_001` |
| Stories the strip cannot hold: a running total stopped at a limit; two sequences compared | 2 | `AIGEN_grade5_325bc4eb-3bda-417d-9f07-fd3ffd99600e` (7 rings, 2 left over), `AIGEN_grade5_42597968-a471-4599-a528-9b9cf50653bb` (Rohit and Virat) |

### 3.2 Refusal rules (each checkable by code)

- No rule from 2.2 fits every given term, or two rules fit with different answers.
- Any rule outside add, multiply and growing (primes, squares, cubes, Fibonacci, cycles, digit or letter patterns).
- The key is "None of these", "All of these" or has words that the lesson does not reach after the scene's value.
- Fill or growing: more than 12 boxes in the strip, or more than 2 rows at the phone's box size.
- Far term: target position above 200; a multiply rule more than 4 boxes past the last given term; a growing rule past
  the 12th term.
- Sum: more than 100 terms; an end term that is not on the sequence; a multiply sequence (the boxes may fill, then the
  lesson adds: hand back), more than one sequence in the lesson.
- Odd one out: fewer than 5 terms, or not exactly one term whose replacement makes every jump equal.
- Middle out: an even count, or the question asks for something other than the smallest or largest.
- Size: a term over 6 digits, a decimal with more than 6 places, a denominator over 12.
- Printing: an answer box whose printed form differs from the keyed option's term (`8/4` against our `2`).
- The lesson's notes on the sequence line say something untrue of the gap, or its jumps row disagrees.
- A lesson that writes its answer before any working gets no scene (as on every board).

---

## 4. Truth rules (`sequenceProblems`)

Written apart from the generator, in `checks.ts`. Run in the unit tests over every bank question the board serves,
and again by the registry before a child sees a scene. Each rule is one line.

1. The scene's board is `sequence`, its mode is one of fill, growing, far, sum, odd, middle.
2. Box ids are unique; positions start at 1 and rise; each given box's text is the question's printed term at that
   position, and its value is that text read exactly.
3. The rule reproduces **every** given box, not just the last two (add: `first + (p − 1) × d`; multiply:
   `first × r^(p − 1)`; growing: the given jumps change by the same step).
4. No other rule the board knows fits every given box with a different answer; growing needs 4 given terms in a row,
   add and multiply 3 (add may use 2 with a jump stated in the question).
5. Every arc joins two neighbouring positions, and `to = from op by` exactly; its label prints that op and amount.
6. In odd mode, exactly the arcs touching the odd box break the rule, they are the only arcs drawn in the retry tone,
   and replacing that one box with the rule's value makes every jump equal; no other single box does.
7. Every jumps-row chip equals its arc's amount; every little arc in that row states the exact difference of its two
   chips, and all of them equal the rule's step.
8. Every filled box equals the rule's value at its position, by the closed form (`first + (p − 1) × d`,
   `first × r^(p − 1)`, or summing the jumps), and also equals the box before it combined with its arc.
9. A squeezed run says `k jumps` with `k` = target position − start position; its total is `k × d`; the target box is
   the start box plus that total; the tags printed are those positions.
10. Sums: each rainbow joins positions `i` and `n + 1 − i`; every pair total is `first + last`; the pair count is
    `⌊n ÷ 2⌋`; for odd `n` the middle box is at `(n + 1) ÷ 2` and equals `(first + last) ÷ 2`; the total equals the sum
    of all `n` terms added one by one (exactly), and equals pairs × pair total (+ the middle).
11. If the count was worked out, `(last − first) ÷ d` is a whole number and `n` is that plus 1.
12. Middle out: the count is odd, the middle box is the average, each end is `(n − 1) ÷ 2` jumps away, and the asked
    end is the keyed answer.
13. Every row is exactly true (each `a op b = c`, and `a + b × c = d` in the usual order), with exact fractions.
14. Every number in a row comes from something on the board at that moment: a box, an arc label, a shown tag, the
    run's jump count, an earlier row's token or a working note; every token is shown once; every note is used.
15. Nothing is rounded: values are exact; a decimal is printed only if it is exact in 6 places or fewer.
16. The answer boxes, in order, print exactly the keyed option's terms; or the scene's last value is written by the
    lesson (`= value`) before its answer, and the lesson's own checked ending takes over (`after`).
17. The scene ends on a ticked check or a ringed answer, and there is at least one check.
18. Engine rules shared with every board: at most two asks, each with one answer and distinct choices; replies and
    miss-plays only for the other choices, with every number in a miss-play computed exactly (`49 ≠ 51`); at most 8
    things move at once; spoken lines use no maths symbols and never the words Wrong, Incorrect, Failed or Error.
19. Lesson agreement: every jump note the lesson writes on its sequence line is true of its gap; its jumps row (if any)
    equals our first differences; any value the lesson writes for the target term or the total equals ours.

---

## 5. Scene data

### 5.1 Types (fields only)

```ts
// src/lib/living/sequence/types.ts
import type { BaseFrame, Cursor, SceneBase } from '../scene';
import type { StepAsk } from '../types';
import type { Q } from '../build/rational';

export type SeqMode = 'fill' | 'growing' | 'far' | 'sum' | 'odd' | 'middle';
export type SeqOp = '+' | '−' | '×' | '÷';

export interface SeqRule {
  kind: 'add' | 'multiply' | 'growing';
  /** add: d (signed); multiply: r; growing: the first jump. */
  step: Q;
  /** growing only: how much each jump changes by. */
  second?: Q;
}

/** One box on the strip. */
export interface SeqBox {
  id: string;                 // 'b1' …, stable across frames
  pos: number;                // position in the sequence (12 for "the 12th term")
  value: Q;
  /** As printed: a given box keeps the question's print ("2/4", "0.001"); a filled box is printed by the board. */
  text: string;
  given: boolean;             // false: a dashed "?" box the scene fills
  role?: 'answer' | 'odd' | 'middle' | 'start';
  /** The tag under it ("1st", "12th"), only when the narration names it. */
  tag?: string;
}

/** An arc between two neighbouring boxes (tier 1), or between two jumps-row chips (tier 2). */
export interface SeqArc {
  id: string;
  from: string;               // box id (tier 1) or chip id (tier 2)
  to: string;
  op: SeqOp;
  by: Q;
  text: string;               // "+4", "−42", "×2", "÷10", "+1/2"
  tier: 1 | 2;
  /** Odd mode: false for an arc that breaks the rule (drawn in the retry tone). */
  fits: boolean;
  /** Wrapping: the arc crosses a row break (drawn as two half-arcs). */
  wraps?: boolean;
}

/** A jumps-row chip under the strip (growing): a copy of a tier-1 arc's amount. */
export interface SeqChip { id: string; arc: string; value: Q; text: string }

/** The squeezed part of a strip: one long arc over the run. */
export interface SeqRun {
  id: string;
  from: string;               // the box we count from
  to: string;                 // the target box
  jumps: number;
  each: string;               // "+4"
  /** The long arc's label once the jumps are multiplied out ("+44"). */
  total?: string;
}

/** A rainbow joining two boxes for a sum. Faint pairs stand for "and so on". */
export interface SeqPair { id: string; a: string; b: string; sum: Q; text: string; faint?: boolean }

/** Row tokens and working notes: the same shapes as the factor board's (factors/types.ts). */
export interface RowToken { id: string; text: string; role: 'num' | 'op' | 'label' }
export interface RowNote { id: string; text: string; at: string; from: string[] }

export interface SeqAsk extends StepAsk {
  shows?: Record<number, SeqMiss>;
}
/** What a choice that doesn't work plays out, before the turn is offered again. */
export type SeqMiss =
  | { kind: 'ghostJump'; from: string; text: string; lands: string; misses: string }  // "+15" lands on 49: "49 ≠ 51"
  | { kind: 'overshoot'; jumps: number; tag: string; value: string }                 // 12 jumps lands on the 13th: 63
  | { kind: 'pairOff'; a: string; b: string; makes: string };                        // a pair that is not first-with-last

export interface SeqFrame extends BaseFrame {
  /** Boxes that appear now (the strip's first frame shows the given ones and the dashed "?" boxes). */
  boxes?: string[];
  /** Arcs drawn now (a pen stroke), with their labels. */
  arcs?: string[];
  /** Jumps-row chips that drop now from their arcs. */
  chips?: string[];
  /** The squeezed run opens (dotted run and the long arc, label "? jumps"). */
  run?: boolean;
  /** The long arc's label becomes "k jumps of +d", or its total "+44". */
  runLabel?: 'count' | 'total';
  /** A "?" box gets its number, flying from these sources ('L<line>:<token>', 'a:<arc>'). */
  fill?: Array<{ box: string; from: string[] }>;
  pairs?: string[];
  /** Odd mode: the box struck, and the rule's value written above it. */
  strike?: string;
  fix?: { box: string; text: string; from: string[] };
  /** Tokens of this line's row that appear now, and where each number comes from. */
  show?: string[];
  from?: Record<string, string[]>;
  notes?: RowNote[];
  /** Lit while said: 'b:<box>', 'a:<arc>', 'c:<chip>', 'run', 'tag:<box>', 'L<line>:<token>'. */
  lift?: string[];
  ringBoxes?: string[];
  ringRow?: boolean;
  tick?: boolean;
  ask?: SeqAsk;
}

export type SeqLineKind =
  | 'strip'     // the strip appears; the rule's arcs, one or two per frame
  | 'jumps'     // growing: chips drop, tier-2 arcs draw
  | 'diff'      // a difference or ratio row: "51 − 34 = 17", "1 × 3 = 3"
  | 'count'     // "12 − 1 = 11", "50 − 5 = 45", "45 ÷ 3 = 15", "15 + 1 = 16", "(15 − 1) ÷ 2 = 7"
  | 'multiply'  // "11 × 4 = 44", "7 × 52 = 364"
  | 'fill'      // a row that fills a box: "68 + 17 = 85", "15 + 44 = 59"
  | 'pair'      // "5 + 47 = 52", with its rainbow
  | 'middle'    // "52 ÷ 2 = 26"
  | 'result'    // "364 + 26 = 390", ringed
  | 'check';    // ticked

export interface SeqLine {
  kind: SeqLineKind;
  /** A row's text, its tokens joined by spaces. Absent on strip and jumps lines. */
  text?: string;
  tokens?: RowToken[];
  frames: SeqFrame[];
}

export interface SequenceScene extends SceneBase {
  board: 'sequence';
  mode: SeqMode;
  rule: SeqRule;
  boxes: SeqBox[];
  arcs: SeqArc[];
  chips?: SeqChip[];
  run?: SeqRun;
  pairs?: SeqPair[];
  /** By the independent route (closed form, or adding every term), never from the frames. */
  expect: { values: Q[]; printed: string[] };
  /** What the question asks: the boxes in order (fill, next), one term, a total, the odd box, an end. */
  goal: { kind: 'terms' | 'term' | 'sum' | 'odd' | 'end'; boxes?: string[]; count?: number };
  lines: SeqLine[];
}

export function sequenceBoardAt(scene: SequenceScene, cursor: Cursor): SequenceBoardState; // pure, like factorBoardAt
```

Generator input and the lesson adapter follow the factor board:

```ts
// src/lib/living/sequence/build.ts
export interface SequenceInput {
  id: string;                          // also seeds the phrasing choice (stable)
  mode: SeqMode;
  terms: Array<{ pos: number; text: string } | { pos: number; gap: true }>;
  goal: SequenceScene['goal'] & { target?: number; count?: number; end?: string };
  statedJump?: string;                 // "+15", from the question
  startPos?: number;                   // far term: the box the lesson counts from
  lessonNotes?: string[];              // the lesson's jump notes, checked true
  lessonJumps?: string[];              // the lesson's "Jumps:" row
}
export function buildSequenceScene(input: SequenceInput): SequenceScene | null; // null = refuse

// src/lib/living/sequence/fromLesson.ts
export const SEQUENCE_NODES: ReadonlySet<string> = new Set(['gr5_sequences']);
export function sequenceFromLesson(questionId: string, beats: TeachBeat[], correctOptionText: string): LivingLesson<SequenceScene> | null;
```

`sequenceFromLesson`: intro = beats before the beat that writes the sequence line (usually none, so the strip is the
first thing); story = lines written before it; start = the sequence line's beat and op; after = beats after the
hand-back point (`assembleLesson(beats, scene, start, reached)`), skipping nothing else. The lesson's own trap beats
("making 8 jumps gives 37") come after its answer and are not played; the board's miss-play shows the same trap.

### 5.2 Step kinds (what changes on each step)

| Step | What changes |
|---|---|
| strip | the given boxes and dashed `?` boxes appear; nothing else |
| arc | one arc draws as a pen stroke, then its label pops (two arcs per step at most) |
| diff row | a row is written from copies of two boxes; its result flies up onto an arc's label |
| chip | a jump's amount drops from its arc into the jumps row (growing) |
| tier-2 arc | a little arc joins two chips, with its label |
| run | the strip squeezes: boxes glide apart, the dotted run fades in, the long arc draws with `? jumps` |
| count row | a row built from tags or boxes (`12 − 1 = 11`); the long arc's label becomes `11 jumps of +4` |
| multiply row | `11 × 4 = 44`; the long arc's label becomes `+44` |
| fill | a row's result flies into a `?` box, which turns solid |
| pair | a rainbow draws between two boxes, both lift, the pair total pops on the rainbow; the row is written |
| middle | the middle box lights (star tone) and fills |
| strike / fix | a pen line strikes the odd box; the rule's value drops in above it; its two arcs redraw |
| ring | the answer box (or row) gets the answer ring |
| tick | the check row is ticked |

---

## 6. Narration

### 6.1 Templates

Numbers are said as digits (as the other boards do); signs are said as words ("plus", "take away", "times",
"divided by"); fractions are said as names ("seven halves", "one quarter"); decimals by the place board's `spoken`.
Each template has two or three phrasings, picked by a hash of the question id (as `digitWords.ts` does).

| Move | Template |
|---|---|
| strip, next | "Here is the pattern. We want the next {one / two} numbers." |
| strip, gaps | "{Some} boxes are hiding a number. The others will tell us the rule." |
| strip, far | "Here are the first {k} terms. We want the {N}th." |
| strip, sum | "{Story line, e.g. Row 1 has 5 dots, row 2 has 8.} We want all {n} {rows} together." |
| strip, odd | "One of these numbers does not fit. Let's find the rule first." |
| diff row | "{b} take away {a} is {d}. The jump is plus {d}." |
| second pair | "One pair is not enough. {c} take away {b} is {d} as well." |
| rule, add | "So every jump is plus {d}." / "So it goes down by {d} each time." |
| rule, multiply | "Each number is the one before, times {r}." / "Each number is half the one before." |
| not adding | "The jumps are not the same, so this pattern does not add." |
| growing | "Look at the jumps on their own: {list}. Each jump is {s} bigger than the last." |
| fill forward | "{a} plus {d} is {v}. It drops into the box." |
| fill back | "This box comes before {b}. To go back, we undo the jump: {b} take away {d} is {v}." |
| run opens | "We will not write every term. Let's count the jumps instead." |
| count jumps | "From the {p}th term to the {N}th is {N} take away {p}: {k} jumps." (p = 1: "the jumps are one fewer than the place: {k}") |
| multiply | "{k} jumps of {d} is {k} times {d}, which is {J}." |
| far result | "Start at {a} and add {J}. That makes {v}, so the {N}th term is {v}." |
| count terms | "From {a} up to {l} is a climb of {c}. In jumps of {d}, that is {k} jumps, so {k} plus 1 is {n} terms." |
| pair | "Pair the first with the last: {a} plus {l} is {S}." |
| pair again | "{b} plus {m} is {S} as well. Every pair, working inwards, makes {S}." |
| pairs, even | "{n} terms make {p} pairs. {p} pairs of {S} is {T}." |
| pairs, odd | "{n} terms make {p} pairs, with one left in the middle." / "The middle one is half of {S}: {m}." |
| odd break | "{b} take away {a} is {x}, not {d}. Something is off here." |
| odd fix | "What should stand there? {a} plus {d} is {v}. So {o} does not belong." |
| middle | "With consecutive numbers the average sits right in the middle, so the middle box is {A}." |
| result | "So the answer is {v}." (story: "So {who} uses {v} {things}.") |
| check, next | "Check with the number after it: {v} plus {d} is {w}. It fits." |
| check, back | "Check by walking back: {v} take away {d} is {u}, right where we came from." |
| check, far | "Test the idea on the {p}th term: {a} plus {p − 1} jumps of {d} is {t}. And {t} is in our list." |
| check, sum | "Check another way: write the list twice and halve. {n} times {S}, halved, is {T} too." |
| miss, ghost jump | "{a} plus {x} is {y}, not {b}." |
| miss, overshoot | "{N} jumps lands on the {N + 1}th term. The jumps are one fewer than the place." |
| hand back | (none: the lesson's own next beat speaks) |

### 6.2 Three real questions, start to finish

**A. `IPMTB_grade5_ch03_q028`: \*, 34, 51, 68, \* (key 17, 85).** Two turns.

1. "Five boxes, and the ones at each end are hiding." *(strip: `[?] [34] [51] [68] [?]`)*
2. "Look at 34 and 51, side by side." *(34 and 51 lift)* **Turn 1:** "What takes 34 to 51?" add 17 | add 15 | add 34.
   *(add 15: a dashed arc from 34 lands on a ghost 49; "49 ≠ 51" shakes; "34 plus 15 is 49, not 51.")*
3. "51 take away 34 is 17. The jump is plus 17." *(row `51 − 34 = 17`; the 17 flies up; arc `+17` draws)*
4. "One pair is not enough. 68 take away 51 is 17 as well." *(row `68 − 51 = 17`; arc `+17`)*
5. "So every jump is plus 17." *(both arcs pulse)*
6. "The first box comes before 34. To go back, we undo the jump: 34 take away 17." *(row `34 − 17`, arc `+17`
   draws into the first box)*
7. "That is 17. It drops into the first box." *(`= 17`; the 17 flies into the box, which turns solid)*
8. "The last box comes after 68." **Turn 2:** "What is 68 plus 17?" 85 | 75 | 95.
9. "68 plus 17 is 85." *(row `68 + 17 = 85`; arc `+17`; the box fills)*
10. "So the hidden numbers are 17 and 85." *(both end boxes ringed)*
11. "Check by walking back from 85: 85 take away 17 is 68, right where we came from." *(row `85 − 17 = 68 ✓`)*

**B. `EXT_G5_FP_2021_005`: the 12th term of 15, 19, 23, 27, … (key 59).** Two turns.

1. "Here are the first four terms. We want the 12th." *(strip: four boxes, then a dashed box tagged 12th)*
2. **Turn 1:** "How much does it go up each time?" plus 4 | plus 3 | plus 5. *(plus 3: ghost arc from 15 to 18;
   "18 ≠ 19"; "15 plus 3 is 18, not 19.")*
3. "Plus 4, every time." *(three arcs `+4` draw, one after another)*
4. "We will not write every term. Let's count the jumps instead." *(the strip squeezes; long arc `? jumps`)*
5. **Turn 2:** "How many jumps from the 1st term to the 12th?" 11 | 12 | 13. *(12: the long arc overshoots to a ghost
   box tagged 13th showing 63; "12 jumps lands on the 13th term. The jumps are one fewer than the place.")*
6. "12 take away 1 is 11 jumps." *(row `12 − 1 = 11`, the 12 from the 12th tag and the 1 from the 1st; long arc
   label `11 jumps of +4`)*
7. "11 jumps of 4 is 11 times 4, which is 44." *(row `11 × 4 = 44`; label becomes `+44`)*
8. "Start at 15 and add 44. That makes 59, so the 12th term is 59." *(row `15 + 44 = 59`; 59 flies into the target
   box; ringed)*
9. "Test the idea on the 4th term: 15 plus 3 jumps of 4 is 27. And 27 is in our list." *(row `15 + 3 × 4 = 27 ✓`,
   the 27 flying from the 4th box)*

**C. `AIGEN_grade5_a58b48cf-6b71-4d3b-904e-a16f27fc528c`: rows of 5, 8, 11, … for 15 rows; total (key 390).** Two
turns.

1. "Row 1 has 5 dots, row 2 has 8 and row 3 has 11. We want all 15 rows together." *(strip: `[5] [8] [11]`,
   dotted run, dashed box tagged 15th)*
2. "8 take away 5 is 3, and 11 take away 8 is 3. Each row has 3 more dots." *(rows `8 − 5 = 3`, `11 − 8 = 3`; two
   arcs `+3`)*
3. "For the shortcut we need the last row first." **Turn 1:** "How many jumps of 3 from row 1 to row 15?" 14 | 15 | 16.
   *(15: overshoot to a ghost box tagged 16th showing 50.)*
4. "15 take away 1 is 14 jumps." *(row `15 − 1 = 14`; long arc `14 jumps of +3`)*
5. "14 jumps of 3 is 42." *(row `14 × 3 = 42`; label `+42`)*
6. "5 plus 42 is 47, so row 15 has 47 dots." *(row `5 + 42 = 47`; the last box fills)*
7. "Step back from 47 to see the last few rows: 44, then 41." *(two boxes fill from the end along `+3` arcs)*
8. "Pair the first row with the last: 5 plus 47 is 52." *(rainbow from 5 to 47, label 52; row `5 + 47 = 52`)*
9. **Turn 2:** "What will 8 and 44 make?" 52 again | more than 52 | less than 52.
10. "8 plus 44 is 52 as well. Every pair, working inwards, makes 52." *(second rainbow; faint rainbows for the rest;
    row `8 + 44 = 52`)*
11. "15 rows make 7 pairs, with one row left in the middle." *(row `(15 − 1) ÷ 2 = 7`; the middle box appears in the
    run, tagged 8th)*
12. "7 pairs of 52 is 364." *(row `7 × 52 = 364`)*
13. "The middle row sits halfway between 5 and 47, so it is half of 52: 26." *(row `52 ÷ 2 = 26`; the middle box
    fills, star tone)*
14. "364 plus 26 is 390. Priya uses 390 dots." *(row `364 + 26 = 390`, ringed)*
15. "Check another way: write the list twice and halve. 15 times 52, halved, is 390 too." *(row
    `15 × 52 ÷ 2 = 390 ✓`)*

---

## 7. Motion

The board uses the version 2 timings the other boards share (`MOVE_MS = 850`, `NOTE_HOLD_MS = 1400`) and SPEC 4.1's
easings. Only transform, opacity and stroke offsets animate.

| What | How | Duration |
|---|---|---|
| Strip appears | boxes fade and rise 6px, left to right, 60 ms apart | 450 ms |
| An arc draws | pen stroke from the left box to the right box (stroke offset), arrowhead last; label pops (`back.out(1.4)`) | 600 ms + 200 ms |
| A number into a row | a copy flies from its box, arc label or tag to its place in the row | 850 ms (`power3.out`) |
| A row's result onto an arc | the result flies up and becomes the arc's label | 850 ms |
| A box fills | the number flies in along the arc; the dashed outline turns solid as it lands | 850 ms, outline 200 ms |
| The strip squeezes | given boxes glide left, the target box glides right, the dotted run fades in, the long arc draws | 450 + 250 + 700 ms |
| The long arc's label changes | cross-fade (`11 jumps of +4` → `+44`) | 300 ms |
| Jumps row | each chip drops from its arc; little arcs draw between chips | 600 ms each |
| A rainbow | drawn from the outer box up and over; both boxes lift; total pops at the top | 600 ms + 200 ms |
| Strike and fix | pen line across the odd box; the fix drops in above it | 350 ms + 850 ms |
| Ring and tick | the answer ring draws, then one 300 ms pulse; the tick draws | 600 ms + 300 ms |
| Miss-play | a dashed ghost arc draws, a ghost box lands, `≠` shakes, then all of it fades | 600 + 400 + 300 ms |
| Camera | the strip stays pinned at the top; the rows step down under it; earlier rows fade to 40% | 600 ms between steps |

At most 8 things move at once (rule 18): filling more than one box, or more than two arcs, is split over frames.
Nothing moves while the child chooses.

**Reduced motion:** everything appears in place, nothing moves. Arcs and rings appear drawn; a filled number simply
appears in its box; a working note stays on show above the number it made; the squeezed strip is drawn squeezed from
the start; a miss-play shows the ghost arc, ghost box and `≠` still for 1.2 s, then they are removed.

---

## 8. Two looks

Colours are named only by role. The board is always on a light surface, in both looks.

| Part | Role | Notebook | Adventure |
|---|---|---|---|
| Board surface | `canvas` | graph paper | warm paper, no grid |
| Given box | `card` fill, `ink` outline | 2px ink outline, hard shadow (`shadow-hard-xs`), tile radius | `line` outline, the look's soft shadow and larger tile radius |
| `?` box | `card`, dashed outline in the topic colour (deep) | dashed 2px | dashed 2px (dashed means "not yet" in both looks) |
| Tier-1 arcs and their labels | topic colour, `algebra` family (deep for stroke and label; wash behind the label) | pen stroke | same, slightly rounder caps |
| Jumps row chips and tier-2 arcs | `action` | | |
| Rainbows and pair totals | `action`; faint rainbows at 35% | | |
| Middle box (sum, middle out) | `star` tint | | |
| Breaking arcs (odd one out) | `retry` | | |
| Filled answer box, ring, tick | `success` | | |
| Row being written | `highlight` (the mint highlighter) | highlighter wipe | soft mint band |
| Faded history, quiet tags, dotted run | `ink-muted` / `soft` | | |

`topicFamilyClasses('algebra')` (`src/data/topicColors.ts`: `gr5_sequences` is `algebra`) gives the family classes;
nothing builds class names by joining strings.

---

## 9. Reuse, size and files

**Reused as is:**
- `src/lib/living/build/rational.ts`: `Q`, `add`/`sub`/`mul`/`div`, `parseDecimal`, `decimalText(q, 6)`. One small
  addition: a `parseTerm` that also reads `a/b` (or keep it inside `sequence/read.ts`).
- `src/lib/living/lessonParts.ts`: `writesOf`, `answeredAt`, `beatWriting`, `assembleLesson`, `close`.
- `src/lib/living/factors/digitWords.ts`: `Refuse`/`refuse`, `hash`, `listOf`, `ordinal` (generic helpers).
- The factor board's row pattern: `RowToken`, `RowNote`, rows built from copies with `from` sources, the camera that
  steps down, faded history.
- The arc geometry of `src/components/living/expr/NumberStrip.tsx` (`arcOf`, `hopShape`: a quadratic arc that rises
  with its span and an arrowhead that stops short of the landing point). Recommended: move those two helpers into a
  small shared file so both boards use one copy.
- The stage contract: `data-board-fit="stage"` on the board's root, room from `useStageRoom`
  (`src/components/living/tape/room.ts`), sizes from `--board-w` and `--board-h`.
- The place board's `spoken` for decimals; the fractions board's fraction names.
- Registry: one line in `BOARDS`, one in `BOARD_VIEWS`. `LIVING_MATHS=off` already covers it.

**Not reused: the tape.** A tape's lengths stand for sizes (`partBoxes` lays parts out by value). A sequence box must
not: 405 is not drawn four times as long as 98. The strip needs equal boxes that wrap or squeeze, so its layout is
new (`sequence/layout.ts`).

**New:**

| File | What | Size |
|---|---|---|
| `src/lib/living/sequence/types.ts` | scene, frames, lines (5.1) | S |
| `src/lib/living/sequence/read.ts` | the lesson reader (2.2): sequence line, gaps, goal, count, stated jump, notes, keyed terms | M |
| `src/lib/living/sequence/rule.ts` | find the rule (add, multiply, growing), ambiguity | S |
| `src/lib/living/sequence/build.ts` (+ `buildSum.ts`, `buildOdd.ts` if long) | one builder per mode, narration from `words.ts` | L |
| `src/lib/living/sequence/words.ts` | templates and phrasings (6.1) | S |
| `src/lib/living/sequence/checks.ts` | `sequenceProblems` (section 4), written apart from the builder | M |
| `src/lib/living/sequence/state.ts` | `sequenceBoardAt` (pure) | S |
| `src/lib/living/sequence/layout.ts` | box widths, rows and wrapping, squeezing, arc tiers, rainbow heights, per stage size | M |
| `src/lib/living/sequence/fromLesson.ts` | `SEQUENCE_NODES`, `sequenceFromLesson` | S |
| `src/lib/living/sequence/logic.ts` | the `BoardLogic` and gallery samples | S |
| `src/components/living/sequence/SequenceBoard.tsx` | stage, camera, rows, turns' miss-plays | L |
| `src/components/living/sequence/Strip.tsx` | boxes, arcs, run, jumps row, rainbows | M |
| `src/lib/__tests__/livingSequence.test.ts` | every bank question: served count floor, `problems()` empty, key match; refusals stay refused | M |

**Estimate:** logic L (about 1,800 to 2,200 lines, like the factor board's digit set); view M to L (about 900 to
1,100 lines). Build order: S1 and S2 (one fill builder), S4, S5 and S6 (one sum builder), S7, S3, S8.

---

## 10. Expected coverage

**How I counted.** A throwaway Python script (not committed) does two things over `data/bank/grade5/gr5_sequences.json`
and the lessons in `src/data/teach/scripts.json`:
1. It ports the census rules for this topic (`scripts/living/classify.ts`: the common rules, then the sequence rules
   in order). Its group counts match the census exactly (sum 23, nth-term 21, story 16, next-ap 15, growing 11,
   geometric 10, other 6, odd-one-out 4, special 4, none-key 3, words 1).
2. It applies this document's reading rules (2.2) and refusals (3.2) to each lesson: it finds the sequence line, reads
   the gaps, goal and count, finds the rule with exact fractions (refusing when none or two fit), checks the lesson's
   jump notes are true, works out the answer, and compares its printed form with the keyed option. Where the answer is
   not the key, it looks for the lesson writing the value (`= V`) at or before its answer beat (hand back).

It does not run the real generator, the layout or the turn rules, so the real board can only lose questions from
this count, not gain them.

| Census group | Questions | Served | of which hand back | Not served (why) |
|---|---:|---:|---:|---|
| nth-term | 21 | 12 | 0 | 9: primes 4 (incl. Roman), cycles, blocks and units digits 4, each term the sum of the two before 1 |
| story | 16 | 14 | 6 | 2: a running total stopped at a limit, two sequences compared |
| sum | 23 | 21 | 0 | 2: two strands, evens minus odds |
| next-ap | 15 | 13 | 2 | 2: which number can appear, how many terms are above 0 |
| growing | 11 | 5 | 0 | 6: digit patterns 3, squares 2, two strands 1 |
| geometric | 10 | 10 | 0 | — |
| odd-one-out | 4 | 4 | 0 | — |
| other | 6 | 4 | 0 | 2: cubes, an alternating sum |
| special | 4 | 0 | 0 | 4: primes, fraction tops and bottoms 2, printed form `8/4` |
| none-key | 3 | 0 | 0 | 3: "None of these" |
| words | 1 | 0 | 0 | 1: shuffled digits |
| **Total** | **114** | **83 (73%)** | **8** | **31** |

**The number I would plan on: about 75 (66%).** The script says 83. I take off about 10% for what it cannot see
(layout limits on a phone, turn rules, generator edge cases). Two decisions move it further: keeping the 7
"first n odd numbers" lessons on their own square method (open question 1) gives 76 by the script; refusing the
`00` key (open question 3) takes off 1. The census estimated 70 (61%).

Outside this chapter (not counted): the same board would fit the census's "consecutive numbers from their sum" (3)
and "nth odd or even number" (2) in `gr5_mixed`, and "nth odd or even number before or after" (11) in
`gr5_placevalue`, if those chapters are opened to it later.

**Developer gallery (10):**

| Id | What it shows |
|---|---|
| `IPMTB_grade5_ch03_q028` | gaps at both ends: one filled by undoing the jump (+17) |
| `IPMTB_grade5_ch03_q018` | two gaps in eight boxes: the strip wraps on a phone |
| `IPMTB_grade5_ch03_q023` | multiply by 3 |
| `IPMTB_grade5_ch03_q017` | divide by 10 with tiny decimals: wide boxes |
| `IPMTB_grade5_ch03_q025` | growing jumps: the jumps row and the `+2` arcs |
| `EXT_G5_FP_2021_005` | the 12th term: squeezed strip, the overshoot miss-play |
| `EXT_G5_FP_2024_029` | the 9th term counted from the 5th term, going down (−42) |
| `AIGEN_grade5_a58b48cf-6b71-4d3b-904e-a16f27fc528c` | the total of 15 rows: last row first, odd count, middle box |
| `PH3_EXT_G5_WS_B3_026_03_b` | the sum of the first 20 natural numbers: squeezed pairs |
| `IPMTB_grade5_ch03_q006` | odd one out: two breaking arcs, strike and fix |

Also worth a look: `EXT_G5_WS_B2_013` (middle out) and `AIGEN_grade5_8d0b5363-745a-41f0-a7ba-0665631dedcc` (a total,
then the lesson adds the bonus: hand back).

---

## 11. Open questions for the lead

1. **"Sum of the first n odd numbers" (7 questions).** Their lessons teach the square picture (each odd number wraps
   an L round a square, so the sum is n × n); their own check pairs the ends. *Recommendation:* serve them with the
   pairing strip, like every other sum, and make `n × n` the check line (it is the lesson's rule, and a second route).
   The square picture belongs to the square-and-root board later.
2. **Three-term multiply patterns (`2, 4, 8, ?` and 2 others).** "Plus 2, plus 4, then plus 6" also fits three terms,
   giving 14, not 16. *Recommendation:* serve them as the lesson does (doubling): the board counts a rule only when
   the shown terms establish it (growing needs four), the key and the lesson agree, and the narration says only what
   is true of every shown term ("each number is double the one before"). If you want zero doubt, refuse multiply
   rules with exactly three given terms (minus 3).
3. **Hand-backs.** Eight scenes end on a value the lesson writes, and its own ending finishes: totals followed by a
   bonus, a leftover, a centre dot and a half, or a two-part answer (4), doubling patterns where the boxes fill to the
   last day and the lesson adds them (2, one then multiplies by a price), a next term that the lesson then squares
   (1), and `88, 66, 44, 22, *` keyed `00` (1). *Recommendation:* keep the
   first seven (the house rule for word problems). Refuse the `00` one: the strip would ring 0 while the key says
   `00`, and the lesson's point is the notation, not the jump.
4. **One sum picture.** Four lessons add by "write the list twice, then halve"; the rest pair the ends.
   *Recommendation:* one picture for all sums (pair the ends; the odd count's middle box sits in the run), with
   "write it twice and halve" as the check. That shows both ideas and needs one builder.
5. **Far terms always squeezed, even on a laptop where all 12 boxes would fit.** *Recommendation:* yes. The idea is
   "count the jumps, not the terms", and the same picture on every screen keeps tests and narration identical.
6. **Two strands woven together (2 questions) and the middle-out shape in other chapters.** *Recommendation:* leave
   two strands for v2. Build middle out in v1 (it is small and reuses the strip), and open `gr5_mixed` and
   `gr5_placevalue` to this board in a later pass (up to 16 more questions), each behind the same checks.
7. **Squares written as a growing pattern (`49, 36, 25, 16`).** The jumps fit, but the lesson teaches "what is being
   squared". *Recommendation:* refuse (the rule in 2.2 that growing needs the lesson's own jumps row already does).
