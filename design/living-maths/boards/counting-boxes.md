# Living Maths board: counting boxes (and a study of mixed problems)

Status: design only, 29 Dec 2026. Nothing here is built. Branch `lm-design-counting`, cut from `living-g5` at 793eb6f.
It follows SPEC.md (version 2, down the page: one move per spoken phrase, working note before result, nothing
already on the board shifts, history stays faded, every scene ends on a visual check, at most two child turns),
the registry contract in `src/lib/living/registry.ts` (`BoardLogic`), and the census in `../G5-CENSUS.md`.

- **Part 1** is a new board, `counting`, for `gr5_counting` (89 questions, none served today).
- **Part 2** decides, group by group, what serves `gr5_mixed` (65 questions, none served today).

Every count below comes from throwaway Python scripts run over `data/bank/grade5/gr5_counting.json`,
`gr5_mixed.json` and their lessons in `src/data/teach/scripts.json` (no database, no model). I read all 89 counting
questions and all 65 mixed questions with their lesson beats.

**In one paragraph.** The counting board has four pictures, and a scene uses one at a time. A **range strip** counts
numbers between two bounds: posts at the bounds, the first and last term marked, jumps drawn between them, and the
count found as jumps + 1 after a tiny fence-post example. **Digit slots** count numbers with a property: one box per
place, the digits each box may hold dropped under it, the number of choices written in the box, then the choices
multiplied. **Page bands** count the digits used to number a book: the pages sorted into 1-, 2- and 3-digit bands,
pages × digits for each band, then added. A **listing grid** shows every case when there are 12 or fewer, either as
the scene itself (digits of primes, pairs) or as its check. Behind every picture, the generator enumerates every case
in code and refuses the scene unless the enumeration, the formula on the board and the keyed answer agree.

---

## 1. What the child sees

The board is a light card (graph paper in the Notebook look). Rows of working are written under the picture, down
the page, as on every other board. Older rows fade; the newest row gets the highlighter. Numbers a child must read are
at least 20px on a phone (this board uses 22px for picture numbers and working,
20px for choice chips and listing chips). Words that are only labels ("first", "last", "Th H T O") may be 15 to 16px.

### 1a. The range strip (odd or even numbers, or multiples of k, between two bounds)

A horizontal line with two **posts** at the question's bounds. A solid post means the bound is counted if it fits; a
hollow, faded post means "between": the bound is never counted. The **first** and **last** terms get markers. Jumps
are arcs of one step (2 for odd or even, k for multiples). Up to 12 jumps are drawn one by one; a longer run is drawn
short, as the bar board draws long runs (`run` in `bar/recipes.ts`): three jumps, a break mark, the last jump. Only the
bounds, the first and the last are labelled, so every label is a readable 22px.

The **fence-post idea** comes on its own, after the jumps are counted: a small card (a sticky note in the Notebook
look) shows a tiny strip, `1 · 3 · 5`, two jumps and three dots, while the main strip dims. Then the card goes, and
`19 + 1 = 20` is written.

Phone (about 340 × 300), "How many odd numbers are there from 100 to 140?":

```
┌────────────────────────────────────┐
│ first                        last  │  labels 15px
│  101                          139  │  22px
│ ┃ ●⌒●⌒●⌒● ╱╱ ●⌒●            ┃     │  posts at 100 and 140
│100                            140  │  22px under the posts
│                                    │
│ 139 − 101 = 38                     │  working rows, 22px
│ 38 ÷ 2 = 19                        │
│ 19 + 1 = (20)                      │  ring on the count
│ ┌──────────┐                       │
│ │ 1 · 3 · 5│ 2 jumps, 3 numbers    │  fence-post card (shown, then gone)
│ └──────────┘                       │
└────────────────────────────────────┘
```

Tablet (about 600 × 400): the strip runs the full width with up to 12 jumps drawn; the working is on the left and the
card (fence post, or the check) on the right.

```
┌──────────────────────────────────────────────────────────────┐
│  first                                                last   │
│   101                                                  139   │
│ ┃  ●⌒●⌒●⌒●⌒●⌒●⌒●  ╱╱  ●⌒●⌒●                              ┃  │
│ 100                                                      140 │
│                                                              │
│  139 − 101 = 38                 ┌───────────────────────┐    │
│  38 ÷ 2 = 19                    │ 1 · 3 · 5             │    │
│  19 + 1 = (20)                  │ 2 jumps, 3 numbers    │    │
│                                 └───────────────────────┘    │
│  4 × 5 = 20 ✓   (the check: four runs of ten, 5 odd in each) │
└──────────────────────────────────────────────────────────────┘
```

Laptop (about 830 × 530): the same layout drawn larger (the strip's lengths × 1.55, as `NumberStrip` does with
`BIG_K`); on the check line the runs of ten are shaded on the strip in turn.

```
┌──────────────────────────────────────────────────────────────────────────────────┐
│   first                                                                  last    │
│    101                                                                    139    │
│  ┃   ●⌒●⌒●⌒●⌒●⌒●⌒●⌒●⌒●  ╱╱  ●⌒●⌒●⌒●                                       ┃   │
│  100 [ 100–109 ][ 110–119 ][ 120–129 ][ 130–139 ]                          140   │
│                                                                                  │
│   139 − 101 = 38                              ┌──────────────────────────────┐   │
│   38 ÷ 2 = 19                                 │  1 · 3 · 5                   │   │
│   19 + 1 = (20)                               │  2 jumps join 3 numbers      │   │
│   4 × 5 = 20 ✓                                └──────────────────────────────┘   │
└──────────────────────────────────────────────────────────────────────────────────┘
```

When the count is 12 or fewer ("from 50 to 100, divisible by 6": 8 numbers), every jump is drawn and the check is the
listing: each term drops as a chip under its dot and the chips are counted 1 to 8.

### 1b. Digit slots (how many n-digit numbers with a property; numbers formed from given digits)

One box per place, headed `Th H T O`. Under each box, the digits it may hold drop in as small chips (up to five chips,
in a 3 + 2 grid), or as a range label `1 to 9` or `0 to 9` when there are nine or ten. The **number of choices** is
then written large in the box. Boxes with a rule go first (the leading box can never hold 0; the units box decides odd
or even; a box fixed by "below 5000"). Then the counts fly down into one multiplication row.

For numbers formed from **given digits, each used once**, the given digits sit as tiles in a **pool** above the boxes.
The first box lights the tiles it may take (0 dims, with "not first"). For the next box the scene follows one example
("say 7 goes first"): the 7 moves faintly into the first box, and the tiles left light under the second box. A truth
rule (section 5) checks that the count would be the same whichever digit went first, so the example is honest.

Phone, "How many 4-digit odd numbers are there?":

```
┌────────────────────────────────────┐
│   Th      H       T       O        │  headers 15px
│ ┌────┐  ┌────┐  ┌────┐  ┌────┐     │
│ │ 9  │  │ 10 │  │ 10 │  │ 5  │     │  counts 28px
│ └────┘  └────┘  └────┘  └────┘     │
│ 1 to 9  0 to 9  0 to 9  1 3 5      │  choices 20px
│                         7 9        │
│                                    │
│ 9 × 10 × 10 × 5 = (4500)           │  22px
│ 9999 − 999 = 9000                  │  check rows
│ 9000 ÷ 2 = 4500 ✓                  │
└────────────────────────────────────┘
```

Tablet, "Using 7, 0, 3 and 9 each once, how many 4-digit numbers?":

```
┌──────────────────────────────────────────────────────────────┐
│   pool:   [7]  [0]  [3]  [9]                                 │
│                                                              │
│      Th          H           T           O                   │
│   ┌──────┐    ┌──────┐    ┌──────┐    ┌──────┐               │
│   │  3   │    │  3   │    │  2   │    │  1   │               │
│   └──────┘    └──────┘    └──────┘    └──────┘               │
│   7  3  9     0  3  9     (2 left)    (1 left)               │
│   0 not first  "say 7 went first"                            │
│                                                              │
│   3 × 3 × 2 × 1 = (18)        ┌──────────────────────────┐   │
│   6 × 3 = 18 ✓                │ 7039 7093 7309           │   │
│                               │ 7390 7903 7930           │   │
│                               └──────────────────────────┘   │
└──────────────────────────────────────────────────────────────┘
```

Laptop: the same, larger, with the listing grid beside the boxes instead of under them.

```
┌──────────────────────────────────────────────────────────────────────────────────┐
│   pool:   [7]   [0]   [3]   [9]                                                  │
│        Th            H             T             O          ┌─────────────────┐  │
│    ┌────────┐    ┌────────┐    ┌────────┐    ┌────────┐     │ 7039  7093      │  │
│    │   3    │    │   3    │    │   2    │    │   1    │     │ 7309  7390      │  │
│    └────────┘    └────────┘    └────────┘    └────────┘     │ 7903  7930      │  │
│     7  3  9       0  3  9       2 left        1 left        │  6 start with 7 │  │
│                                                             └─────────────────┘  │
│    3 × 3 × 2 × 1 = (18)                                                          │
│    6 × 3 = 18 ✓                                                                  │
└──────────────────────────────────────────────────────────────────────────────────┘
```

### 1c. Page bands (digits used to number the pages of a book)

A short tower of up to three blocks, the book's pages cut by how many digits they use: `1 to 9`, `10 to 99`,
`100 to P`. The blocks are not to scale (the first would vanish); each shows one **sample page number** with one box per
digit (`7`, `42`, `135`), so a child sees one, two and three boxes. That ties the bands to the slots picture. Each
band then gets its own row: pages, × digits, = digits. The band totals add up.

Phone, "A book has 150 pages":

```
┌────────────────────────────────────┐
│ ┌──────────┐                       │
│ │ 1 to 9   │ [7]                   │
│ ├──────────┤                       │
│ │ 10 to 99 │ [4][2]                │
│ ├──────────┤                       │
│ │100 to 150│ [1][3][5]             │
│ └──────────┘                       │
│ 9 × 1 = 9                          │
│ 99 − 9 = 90     90 × 2 = 180       │
│ 150 − 99 = 51   51 × 3 = 153       │
│ 9 + 180 + 153 = (342)              │
│ 9 + 90 + 51 = 150 ✓                │
└────────────────────────────────────┘
```

Tablet and laptop: the tower on the left, a row beside each block, so each band's working sits level with its block;
the sum and the check go under the tower.

```
┌──────────────────────────────────────────────────────────────┐
│ ┌──────────┐                                                 │
│ │ 1 to 9   │ [7]           9 pages × 1 digit   = 9           │
│ ├──────────┤                                                 │
│ │ 10 to 99 │ [4][2]        99 − 9 = 90 pages × 2 = 180       │
│ ├──────────┤                                                 │
│ │100 to 150│ [1][3][5]     150 − 99 = 51 pages × 3 = 153     │
│ └──────────┘                                                 │
│  9 + 180 + 153 = (342)          9 + 90 + 51 = 150 ✓          │
└──────────────────────────────────────────────────────────────┘
```

### 1d. The listing grid (12 cases or fewer)

Chips in rows of four on a phone, six on a tablet or laptop, at most 12. A chip that drops out is struck through and
fades (a number that is not prime). Kept chips are counted 1, 2, 3… with small numbers under them. It is the scene
for the digit hunt and for pairs, and the check for small ranges and small arrangements.

```
Phone, "How many times is 7 written in the primes up to 100?" (units band):
┌────────────────────────────────────┐
│  [ 7] [17] [2̶7̶] [37]               │
│  [47] [5̶7̶] [67] [7̶7̶]               │
│  [8̶7̶] [97]                         │
│   6 kept: one 7 each               │
│  tens band:  [71] [73] [79]        │
│  6 + 3 = (9)                       │
└────────────────────────────────────┘
```

Struck chips carry their reason as a small note when they strike ("27 = 3 × 9").

---

## 2. The shapes it serves (`gr5_counting`)

Every shape is read from the lesson's **question line** (the first `tone: 'given'` write, a label) plus lines the
lesson writes while working, and checked against them. The scene starts at the lesson's **first ask** (every one of
the 89 lessons asks before it answers, with only labels or an empty slot table before that ask), so the intro is the
question line and any teaching label ("divisible by 6 = a multiple of 6", "page 5: 1 digit, page 150: 3 digits").
Every scene ends on the keyed answer except shape E, which hands back to the lesson's own ending.

| # | Shape | Census group | Count | Example | Moves, line by line | Final line |
|---|---|---|---:|---|---|---|
| A | Odd or even numbers from a to b | odd-even-range | 28 | `PH3_EXT_G5_WS_01_014_03_b` "How many odd numbers are there from 100 to 140?" | strip and posts; first (ask) and last; jumps: `139 − 101 = 38`, `38 ÷ 2 = 19`; fence-post card; `19 + 1 = 20` (ask) | check: runs of ten `4 × 5 = 20` (or `3 × 5 + 1 = 16` when the top bound fits), as the lesson's own check |
| B | Multiples of k in a range (from, between, two-digit) | multiples-range | 32 | `PH3_EXT_G5_WS_01_003_01` "How many numbers from 50 to 100 are divisible by 6?" | strip; last multiple (ask: the lesson's "last multiple not past 100"), `6 × 16 = 96`; first `6 × 9 = 54`; jumps `96 − 54 = 42`, `42 ÷ 6 = 7`; fence post; `7 + 1 = 8` | check: the lesson's own main route, the table count `16 − 8 = 8` (54 is the 9th multiple), or the listing when 12 or fewer |
| C | How many n-digit numbers (all, odd, even, a digit condition per place) | n-digit-count | 13 | `PH3_EXT_G5_WS_01_016_03` "How many 4-digit odd numbers are there?"; `EXT_G5_WS_01_014` "two-digit even numbers with an odd tens digit" | slots; leading box (ask) 9; condition boxes 5; free boxes 10; `9 × 10 × 10 × 5 = 4500` | check: the lesson's whole-run route `9999 − 999 = 9000`, `9000 ÷ 2 = 4500` (or the listing of one tens group: `10, 12, 14, 16, 18`, then `5 × 5`) |
| D | Numbers formed from given digits, each once (with a 0, a fixed box, "below 5000", "even") | arrangements + n-digit-count | 4 | `EXT_G5_WS_01_015` "Using 7, 0, 3 and 9 each only once, how many four-digit numbers?" | pool and slots; rule box first (ask: 0 cannot lead) 3; example path, then 3, 2, 1; `3 × 3 × 2 × 1 = 18` | check: listing of one lead group `7039 … 7930`, `6 × 3 = 18`; when the total is 12 or fewer, the whole listing |
| E | Greatest (odd) number from given digits, then the lesson's step | arrangements | 2 | `EXT_G5_WS_01_011` "successor of the greatest four-digit number formed by 1, 5, 0, 8" | pool and slots; for odd, the units box first with the smallest odd digit; then biggest digit to the biggest place: 8510 (87405) | ring 8510; check: the digits fall from left to right (8, 5, 1, 0); for the odd one, the rival `87405 > 85407` as the lesson writes it; then **hand back** to the lesson (`8510 + 1 = 8511`; "middle digit = 4") |
| F | Digits used to number the pages of a book | page-digits | 8 | `PH3_EXT_G5_WS_01_012_02` "A book has 150 pages. How many digits?" | tower; band 1 (ask) `9 × 1 = 9`; band 2 (ask) `99 − 9 = 90`, `90 × 2 = 180`; band 3 `150 − 99 = 51`, `51 × 3 = 153`; `9 + 180 + 153 = 342` | check: every page counted once, `9 + 90 + 51 = 150` |
| G | How many times a digit is written in the primes | other + n-digit-count | 2 | `EXT_G5_WS_B4_018` "In writing all the prime numbers from 1 to 100, how many times is the digit 7 used?" | listing: units band (numbers ending in 7), strike those not prime (ask), 6 kept; tens band 71, 73, 79; `6 + 3 = 9` | check: the primes with a 7, each 7 lit once (77 is not prime, so no number is counted twice here) |

**Inclusive or exclusive, said aloud.** "From a to b" lessons count both ends; the one "between" lesson
(`EXT_G5_WS_B4_003`) says "60 and 100 themselves are not counted". The first frame always says which ("From means both
ends count, if they fit." / "Between means 60 and 100 are not counted."), and the posts show it (solid or hollow).

**The route the scene shows.** The lessons often have two routes, one as the working and one as the check. The scene
uses the board's route as its working and the lesson's other route as its check, so both routes the child heard in
the lesson stay true on the board:

| Shape | Lesson's working | Lesson's check | Scene's working | Scene's check |
|---|---|---|---|---|
| A (28) | jumps + 1 | runs of ten | jumps + 1 | runs of ten |
| B, 24 PH3 "from" with a lower start | table count, `16 − 8` | jumps + 1, or a list | jumps + 1 | table count, or listing when ≤ 12 |
| B, 6 PH3 "from 1" | last multiple's number in the table | jumps + 1, or a list | jumps + 1 | table count `25`, or listing when ≤ 12 |
| B, `EXT_G5_WS_B4_003` and `_004` | table count `33 − 21 + 1` | (`24 − 2` for `_004`) | jumps + 1 | table count |
| C, 9 PH3 | whole run, halve | slots | slots | whole run, halve |
| C, 3 IPMTB and `EXT_G5_WS_01_014` | slots (or whole run) | the other | slots | the other |
| D, F, G | as the scene | as the scene | as the lesson | as in the table above |

### 2a. How the generator reads each shape

All patterns run on trimmed lesson text with `−` normalised, as `bar/fromLesson.ts` does.

| Shape | Question line (pattern) | Lines it must agree with | Parameters |
|---|---|---|---|
| A | `^(Odd\|Even) numbers from (\d+) to (\d+): how many\?$` | `^first (\d+)\s+last (\d+)$`; any of `last − first = gap`, `gap ÷ 2 = jumps`, `jumps + 1 = count` the lesson writes | parity, from, to, inclusive |
| B | `^From (\d+) to (\d+): how many are divisible by (\d+)\?$` (inclusive); `^Multiples of (\d+) between (\d+) and (\d+): how many\?$` (exclusive); `^(Two\|Three)-digit multiples of (\d+): how many\?$` with the line `^Two-digit numbers: 10 to 99$` | the last multiple line `k × m = last` (or `last = k × m`) | k, from, to, inclusive |
| C | `^(?:How many )?(2\|3\|4\|Two\|Three\|Four)-digit (?:(even\|odd) )?numbers(?:: how many)?\?$`; one condition line `^2-digit (even\|odd) numbers with an (odd\|even) (tens\|units) digit$` | the slot table figure (headers; a row like `1 to 9 \| 0 to 9 \| 0, 2, 4, 6, 8`; a row `9 choices …`) when present; place lines `^(tens\|units\|…): ([\d, ]+)$` | digits, parity, per-place lists |
| D | `^(?:digits\|Digits) ([\d, ]+?)(?::\| each used once)(.*)$`, or `^all 1-digit primes, each once: how many even numbers\?$` with `^digits: ([\d, ]+)$` | "each used once" (question or lesson words); `below (\d+)`, `even`, `odd`, `how many N-digit` in the rest | pool, length, conditions |
| E | the D pattern with `greatest( odd)? number` in the rest | the lesson writes the number alone (`^\d+$`): that beat is `reached` | pool, rule |
| F | `^A book has (\d+) pages\. How many digits\?$` | the band lines (`99 − 9 = 90`, `150 − 99 = 51`) where written | pages |
| G | `^(primes from 1 to 100\|2-digit primes): how many (\d)s are written\?$` | the two candidate lists the lesson writes | digit, range |

The condition vocabulary is closed: odd, even, a multiple of k, an odd or even digit in a named place, a fixed digit,
below a number, each used once. Anything else is refused (section 4).

### 2b. How the board proves the count

The generator works out the answer twice, apart from each other, and the truth rules work it out a third way:

1. **Formula on the board**: jumps + 1; the product of slot counts; the sum of band totals; the sum of kept chips.
2. **Enumeration in code**: walk every number in the range (at most 10,000), every n-digit number (at most 9,000),
   every arrangement of the pool (at most 5! = 120), every page (at most 999), every prime under 100, and test the
   condition directly. For "each used once" the enumeration also checks the product rule (section 5, rule S4).
3. **The keyed answer**, exactly one number (`keyedIs`).

All three must agree, or the board returns null and the ordinary lesson plays. The cap on enumeration is 100,000
cases; nothing in this chapter comes near it (largest: 9,000).

---

## 3. Part 2: `gr5_mixed`

Mixed questions are stories borrowed from other chapters. Only four groups repeat. Each is served by the board whose
picture the lesson already draws (the age and average lessons draw bar models), with a new recipe. Counted with the
same kind of script: regexes on the question and on the lesson's written lines.

| Group | Count | Example | Decision | New recipe | Served |
|---|---:|---|---|---|---:|
| Ages after or before n years: sum of two ages given | 7 | `BOOST_EXT_G5_WS_B2_015_06` "Diya is 39 and Nikhil is 20. Sum of their ages after 10 years?" | **Bar board, now** | `ageShift`: one bar per person; each grows (or shrinks) by a piece of n; new ages, then their sum. Reads `a + n = a'`, `b + n = b'`, `a' + b' = S`. Check: today's sum + 2 × n, as the lesson checks | 7 |
| Ages: only the sum is given, one or two jumps in time | 3 | `EXT_G5_WS_B2_017` "In 2020 the sum of three ages was 100. In 2028?" | **Bar board, now** | `ageShift`, sum only: every bar gets a piece of n; `people × n`, then the sum ± it. Reads `k × n = d`, `S ± d = S'` (twice for two jumps) | 3 |
| Ages: the difference n years ago | 4 | `VAR2_EXT_G5_WS_B2_012_01` "Dev 32, Tara 20. Difference 8 years ago?" | **Bar board, now** | `ageShift`, gap: both bars lose a piece of n, and the gap piece slides with them, the same length. Reads `a − b = g`, `a − n`, `b − n`, `a' − b' = g` | 4 |
| Ages in a ratio, one age given | 4 | `VAR2_EXT_G5_WS_B2_012_02` "Meera : Aditya = 3 : 4. Aditya is 28. Meera?" | **Bar board, now** | `ratio` from a known side: the known bar's parts share its age (`28 ÷ 4 = 7`), then `3 × 7 = 21`. Today's ratio recipe needs a total (`a + b = s`), so this is a second reading of the same scene | 4 |
| Averages: find, missing number, a newcomer | 10 | `VAR_EXT_G5_WS_B2_012_01` "Average of 5 numbers is 52; four are 39, 40, 42, 49. Missing number?" | **Bar board, now** | `average` as two tapes of one length: the numbers end to end, and n equal parts of the average. Find: total, then cut into n. Missing: `5 × 52 = 260` above, the four known end to end below, the gap is the missing one. Newcomer: old total, add the part, re-cut into n + 1. Refuses when a part is too thin to label on a phone (expect 7 to 10) | 10 |
| Sum and gap (two shares, one bigger by g) | 2 | `EXT_G5_WS_B3_030` medals: 42 in all, boys 6 fewer | **Bar board, now** | `sumAndGap`: two bars, one with an extra g; snip off g, halve, add g back. Reads `S − g = 2x`, `2x ÷ 2 = x`, `x + g` | 2 |
| Pairs: ways to write n as odd + odd; games between players | 2 | `EXT_G5_WS_B2_007` "In how many ways can 28 be written as a sum of two odd numbers?" | **Counting board** (listing grid), phase 2 | pairs listed in order until they repeat; enumeration checks none is missing | 2 |
| Consecutive numbers from their sum | 3 | `EXT_G5_WS_B2_014` "Five consecutive even numbers add up to 80" | **Later: sequence strip** (census family 2), not this board | middle = sum ÷ count, step out | 0 now |
| nth even number before a number | 1 | `EXT_G5_WS_01_018` | **Later: sequence strip** | n − 1 jumps back | 0 now |
| Two overlapping groups | 2 | `EXT_G5_WS_B2_026` | **Later: factor board Venn** with counts (census family 7) | | 0 now |
| Other age stories (a single person through two times; birth year) | 2 | `EXT_G5_WS_B2_015`, `EXT_G5_WS_B2_019` | Ordinary lesson | each takes its own route | 0 |
| Queues and positions | 2 | `EXT_G5_WS_01_017`, `EXT_G5_WS_B3_035` | Ordinary lesson | small and varied; front + back − 1 then a middle | 0 |
| One-off stories and reasoning | 18 | `EXT_G5_WS_B2_024` (account entered the wrong way), `EXT_G5_WS_B3_004` (amoeba), `EXT_G5_WS_B2_030` (13 handshakes) | Ordinary lesson | each story is its own chain | 0 |
| Averages with decimals and several stages (AI-written) | 2 | `AIGEN_grade5_11110146-…` | Refuse | decimals, hidden scores, corrections | 0 |
| Key is not one number | 3 | `EXT_G5_WS_01_020` (K − 23), `EXT_G5_WS_B3_034` ("fourteenth"), `EXT_G5_WS_B5_023` (15²) | Refuse | a scene cannot end on it | 0 |
| **Total** | **65** | | | | **32** |

The bar board must add `gr5_mixed` to `BAR_NODES` for the first six groups. The counting board lists `gr5_mixed` in
its nodes only for the pairs shape.

---

## 4. Shapes the board must refuse

The reading rules above accept all 89 counting questions in today's bank. The board must still refuse, and the ordinary
lesson plays, when any of these holds:

| Refuse when | Why | In today's bank |
|---|---|---|
| The key is not exactly one number ("None of these", a word, `K − 23`, `15²`) | a scene ends on one number | counting 0; mixed 3 |
| The condition is outside the closed vocabulary (digit product is 12, exactly one zero, palindromes, digit sum more than 10) | it cannot be parsed with certainty, and a wrong reading would draw a wrong list | counting 0 (such questions sit in `gr5_placevalue`, e.g. `G5A_PLACEVALUE_009`, `_015`, `_018`) |
| "Each used once" and the number of choices for a box depends on what went before (even numbers from 0, 1, 2, 3: ends in 0 or in 2 change the first box) | the product rule needs cases; one box count would be untrue for some paths | 0 |
| Whether digits may repeat is not said (in the question or the lesson) | "how many numbers from 3, 4, 5" is 6 or 27 | 0 |
| Inclusive or exclusive is not said and a bound fits the rule | the count would differ by one | 0 |
| More than 100,000 cases to enumerate, or more than 4 slots, or pages past 999 | no checked enumeration | 0 |
| The lesson writes its answer before the first ask, or its numbers disagree with the scene (a `first … last` line, a table figure, a band line) | the scene would contradict the lesson the child just heard | 0 |
| Arrangement puzzles told in words (seating, "in how many numbers will 2 and 3 be next to each other", `EXT_G5_FP_2019_020`) | words, not a box picture | 0 here (in `gr5_placevalue`) |
| The picture does not fit a phone (a choice list over 5 chips that is not a range; a listing over 12; a band label over 3 digits) | readability rule | 0 expected |

---

## 5. Truth rules (`problems()`)

Each rule is one check in `src/lib/living/counting/checks.ts`. All numbers are integers.

**Every scene**
- G1. The scene's `answer` equals the count from enumerating every case of the stated condition in code.
- G2. The formula on the board (jumps + 1, the slot product, the band sum, the kept-chip sum) equals G1.
- G3. The ringed value equals the keyed answer, one number; or the scene ends on a number the lesson writes and hands back (shape E only).
- G4. Every written row is true arithmetic, and every number in a row comes from the picture or an earlier row (`from`).
- G5. Every spoken number is on the board or in the question; no "wrong", "incorrect", "failed" or "error".
- G6. At most two asks; each has one right choice, distinct choices, a kind `ifNot`; a `lopsided` entry only on other choices.
- G7. At most 8 things new in one frame; every id referred to exists; every row is shown exactly once.

**Range strip**
- R1. First and last satisfy the condition and lie inside the bounds (strictly inside for "between").
- R2. No number between the lower bound and the first, or between the last and the upper bound, satisfies the condition.
- R3. The step is 2 for odd or even and k for multiples; (last − first) is a whole number of steps; jumps = (last − first) ÷ step.
- R4. Count = jumps + 1.
- R5. The words of the first frame ("both ends count" / "not counted") match `inclusive`, and the posts are drawn solid or hollow to match.
- R6. Drawn jumps are all of them when there are 12 or fewer, else three, a break, the last.
- R7. The fence-post card's tiny strip is true: its dots are its jumps + 1.
- R8. The check is true: runs of ten × 5 (+ 1 when the top bound fits) = count; or first = k × n, last = k × m and m − n + 1 = count; or the listed terms are exactly the terms.

**Digit slots**
- S1. Each slot's count equals the size of its drawn choice list (a range label `a to b` has b − a + 1).
- S2. A leading slot never offers 0.
- S3. With repetition: each slot's list is exactly the digits that place's rule allows (all digits, parity digits, the condition's digits).
- S4. Each used once: for every valid partial filling, in the scene's slot order, the number of digits that can go next equals that slot's count (the product rule holds); the example path is a valid filling.
- S5. Slots with a rule come before free slots in the order they are filled.
- S6. The product of slot counts equals G1.
- S7. A listed group (`7039 … 7930`) is every arrangement with that lead digit, and every lead digit has a group the same size.

**Page bands**
- P1. The bands are 1–9, 10–99, 100–P cut at P; they cover pages 1 to P with no gap or overlap (their pages add to P).
- P2. Every page in a band has the band's number of digits (checked at both ends).
- P3. Each band total = pages × digits; the band totals add to the scene's total, which equals the sum of the digits of every page.

**Listing grid**
- L1. A candidate list is every number in the range with the digit in that place.
- L2. Every struck number is not prime, and its note's two factors (neither 1) multiply to it; every kept number is prime.
- L3. The kept occurrences add to the brute-force count of the digit across all primes in the range.
- L4. Listed pairs are distinct, unordered, valid, and no valid pair is missing.

**Greatest number (E)**
- E1. The number uses each pool digit once, has no leading 0, and satisfies its rule.
- E2. It is the greatest (or smallest) of all such arrangements, by enumeration; a rival, if shown, is a valid arrangement on the right side of it.

---

## 6. Scene data (type sketch)

Fields only. Client-safe, beside `src/lib/living/factors/digitTypes.ts` in style: rows are tokens with ids, and every
number token says where it came from.

```ts
// src/lib/living/counting/types.ts
import type { BaseFrame, SceneBase } from '../scene';
import type { StepAsk } from '../types';

export type CountShape = 'range' | 'slots' | 'pages' | 'hunt' | 'pairs' | 'greatest';

export interface RangeDef {
  from: number; to: number;
  inclusive: boolean;                       // "from … to" true; "between" false
  rule: { kind: 'odd' | 'even' } | { kind: 'multiple'; k: number };
  step: number;                             // 2, or k
  first: number; last: number; jumps: number; count: number;
  drawn: 'all' | 'short';                   // short: three jumps, a break, the last
  check: { kind: 'runs'; runs: number; extra: 0 | 1 }
       | { kind: 'table'; n: number; m: number }     // first = k × n, last = k × m
       | { kind: 'list'; terms: number[] };          // 12 or fewer
  fence: { dots: number[] };                // the tiny example, e.g. [1, 3, 5]
}

export type ChoiceList =
  | { kind: 'digits'; digits: number[] }    // at most 5 drawn as chips
  | { kind: 'range'; lo: number; hi: number } // "1 to 9", "0 to 9"
  | { kind: 'left'; digits: number[] };     // each used once: what is left on the example path

export interface SlotDef {
  id: string;
  place: 0 | 1 | 2 | 3;                     // units … thousands
  rule?: 'lead' | 'parity' | 'condition' | 'fixed' | 'left';
  choices: ChoiceList;
  count: number;
  order: number;                            // when it is filled
}

export interface SlotsDef {
  slots: SlotDef[];                         // highest place first
  repeat: boolean;
  pool?: number[];                          // given digits, each used once
  example?: Record<string, number>;         // slot id → the example digit ("say 7 goes first")
  product: number;
  check: { kind: 'halve'; smallest: number; largest: number; all: number }
       | { kind: 'group'; lead: number; group: number[]; groups: number }
       | { kind: 'list'; numbers: number[] };
}

export interface PageBand { lo: number; hi: number; digits: 1 | 2 | 3; pages: number; total: number; sample: number }
export interface PagesDef { pages: number; bands: PageBand[]; total: number }

export interface HuntBand { place: 'units' | 'tens'; candidates: number[]; kept: number[]; struck: Array<{ n: number; factors: [number, number] }> }
export interface HuntDef { digit: number; lo: number; hi: number; bands: HuntBand[]; total: number }

export type PairsDef =
  | { kind: 'sum'; target: number; parity: 'odd' | 'even'; pairs: Array<[number, number]> }
  | { kind: 'games'; players: string[]; pairs: Array<[string, string]> };

export interface GreatestDef {
  pool: number[]; which: 'greatest' | 'smallest'; rule?: 'odd' | 'even';
  fixed?: { place: number; digit: number }; number: number; rival?: number;
}

export interface CountToken { id: string; text: string; role: 'num' | 'op' | 'label' }
export interface CountRow { id: string; kind: 'gap' | 'jumps' | 'count' | 'product' | 'band' | 'sum' | 'check'; tokens: CountToken[]; text: string }

/** What a miss draws, by choice index (section 7). */
export type CountMiss =
  | { kind: 'noFirstChip' }                          // counted jumps only: the first dot has no chip
  | { kind: 'boundCounted'; at: number }             // a bound that does not fit was counted
  | { kind: 'zeroLeads'; shown: string }             // "0739" shrinks to "739"
  | { kind: 'bandEdge'; page: number }               // page 10 lit in the 1-digit band, or left out of band 2
  | { kind: 'added'; sum: number };                  // the counts added, not multiplied

export interface CountAsk extends StepAsk { lopsided?: Record<number, CountMiss> }

export interface CountFrame extends BaseFrame {
  show?: string[];                          // parts of the picture that appear: 'post:from', 'mark:first', 'slot:th', 'band:2', 'chip:27'
  rows?: string[];                          // rows written now
  from?: Record<string, string[]>;          // 'r:<row>:<token>' ← 'mark:last', 'slot:th', 'band:2', 'r:<row>:<token>'
  hops?: 'all' | 'short' | number[];        // jumps drawn now
  drop?: { slot: string };                  // a slot's choices drop in
  count?: { slot: string };                 // a slot's count is written
  example?: { slot: string; digit: number };
  strike?: string[];                        // chips struck now
  tally?: string[];                         // chips counted now (1, 2, 3 … under each)
  shade?: { lo: number; hi: number };       // a run of ten, on the check
  card?: 'fence' | null;                    // the fence-post card shows, or goes
  light?: string[];
  ringRow?: string;
  tick?: string;
  ask?: CountAsk;
}

export type CountLineKind = 'setup' | 'ends' | 'jumps' | 'fence' | 'slot' | 'multiply' | 'band' | 'add' | 'list' | 'answer' | 'check';
export interface CountLine { kind: CountLineKind; frames: CountFrame[] }

export interface CountScene extends SceneBase {
  board: 'counting';
  shape: CountShape;
  range?: RangeDef; slots?: SlotsDef; pages?: PagesDef; hunt?: HuntDef; pairs?: PairsDef; greatest?: GreatestDef;
  rows: CountRow[];
  answer: number;                           // the ringed value (shape E: the number formed)
  lines: CountLine[];
}
```

Generator input, filled by `fromLesson.ts`:

```ts
export type CountInput =
  | { id: string; shape: 'range'; from: number; to: number; inclusive: boolean; rule: RangeDef['rule'] }
  | { id: string; shape: 'slots'; digits: 2 | 3 | 4; parity?: 'odd' | 'even'; perPlace?: Record<number, number[]> }
  | { id: string; shape: 'slots'; pool: number[]; length: number; below?: number; parity?: 'odd' | 'even' }
  | { id: string; shape: 'pages'; pages: number }
  | { id: string; shape: 'hunt'; digit: number; lo: number; hi: number }
  | { id: string; shape: 'pairs'; def: Omit<PairsDef, 'pairs'> }
  | { id: string; shape: 'greatest'; pool: number[]; which: 'greatest' | 'smallest'; rule?: 'odd' | 'even' };
export function buildCountScene(input: CountInput): CountScene | null;   // null = refuse
```

---

## 7. Narration

Fixed sentences with slots, warm and plain, British spelling, one or two short sentences a frame. Numbers are said
as written. `{kind}` is odd, even or "in the {k} times table".

### 7a. Templates

**Range strip**
- setup, from: "Here are the numbers from {from} to {to}. From means both ends count, if they fit."
- setup, between: "Here are the numbers between {from} and {to}. Between means {from} and {to} are not counted."
- first (ask): "Which is the first {kind} number in the range?" · after: "{first} is the first one." / "{from} fits, so the list starts right there."
- last: "And the last one is {last}{, because {to} doesn't fit}."
- last first (multiples, ask): "Which is the last multiple of {k} that doesn't go past {to}?" · after: "{k} times {m} is {last}. One more step is past {to}."
- jumps: "They go up in jumps of {step}." · "From {first} to {last} is {gap}." · "{gap} in jumps of {step} is {jumps} jumps."
- fence (ask): "{jumps} jumps. So how many numbers are on our list?" · card: "Look at a tiny one: 1, 3, 5. Two jumps, but three numbers." · "{jumps} jumps join {count} numbers. The extra one is where we started."
- answer: "So there are {count} {kind} numbers {from|between} {from} {to|and} {to}."
- check, runs: "Check another way. Every ten numbers in a row hold five {kind} ones. {runs} runs of ten give {runs × 5}{, and {to} adds one more}."
- check, table: "Check with the times table. {first} is {k} times {n}, and {last} is {k} times {m}. From the {n}th to the {m}th is {count}."
- check, list: "Let's count them all: {terms}. {count} numbers."
- miss `noFirstChip`: "Each jump lands on a number, but we never landed on {first}. We started there, so it counts too."
- miss `boundCounted`: "{to} is {other}, so it isn't on our list."

**Digit slots**
- setup: "A {d}-digit number has {d} boxes to fill." / "{d} boxes, and the digits {pool}, each used once."
- lead (ask): "How many digits can go in the first box?" · after: "Any digit from 1 to 9. Zero can't go first." / "{lead list} can go first: {c} choices."
- parity: "The number must be {odd}, so the last box needs an {odd} digit: {list}. That's {c} choices."
- condition: "The {place} digit must be {odd}: {list}. {c} choices."
- free: "The other boxes can hold any digit, 0 to 9: 10 choices each."
- fixed: "Only {digit} keeps it below {limit}, so the first box has 1 choice."
- left: "Say {x} goes first. One digit is used up, so {c} are left{, and zero is welcome now}." · "Then {c2} are left, then {c3}."
- multiply: "Every choice in one box goes with every choice in the next, so we multiply. {chain} is {product}."
- answer: "So {product} numbers {can be formed|are there}."
- check, halve: "Check another way. The {d}-digit numbers run from {small} to {large}. {large} take away {small − 1} is {all}. Odd and even take turns, so half are {kind}: {count}."
- check, group: "Check one group. Starting with {lead}: {group}. That's {g}. The same for each first digit: {g} times {groups} is {count}."
- miss `zeroLeads`: "With a zero in front, {shown} is really a {d − 1}-digit number."
- miss `added`: "Adding counts each choice once. But each first digit goes with every second digit."

**Page bands**
- setup: "We count the digits printed, not the pages. Let's sort the {P} pages by how many digits they use."
- band 1 (ask "Which pages use just one digit?"): "Pages 1 to 9: 9 pages, one digit each. 9 digits."
- band 2 (ask "How many pages from 10 to {hi}?"): "{hi} take away 9 is {n} pages. Two digits each: {t} digits."
- band 3: "Pages 100 to {P} use three digits. {P} take away 99 is {n} pages." · "{n} times 3 is {t} digits."
- add: "Add the bands: {a} plus {b}{ plus {c}} is {T}." · "So {T} digits number all {P} pages."
- check: "Check that every page was counted once: {p1} plus {p2}{ plus {p3}} is {P}."
- miss `bandEdge`: "Page 10 already needs two digits, a 1 and a 0." / "Take away the 9 pages before page 10, not 10."

**Listing grid**
- hunt: "Here are the numbers that end in {d}." · strike (ask "Which of these is not prime?"): "{n} is {a} times {b}, so it goes." · "{k} primes are left, one {d} each." · "Now {d} in the tens place: {list}. {j} more." · "{k} and {j} make {total}."

### 7b. Full narration: three counting questions

**1. `PH3_EXT_G5_WS_01_014_03_b`** "How many odd numbers are there from 100 to 140?" Key 20. Intro: the lesson's beat 0
(the question line). The scene starts at beat 1.

| Line | Frame | Sparky says | Board |
|---|---|---|---|
| setup | 1 | "Here are the numbers from 100 to 140. From means both ends count, if they fit." | strip and solid posts 100, 140 |
| ends | 2 | ASK "Which is the first odd number in the range?" [101] [100] [103] · ifNot: "100 is even, so the list starts one step on, at 101." | |
| | 3 | "101 is the first one." | `first` marker on 101 |
| | 4 | "And the last one is 139, because 140 is even." | `last` marker on 139 |
| jumps | 5 | "Odd numbers go up in jumps of 2." | three jumps, a break, the last jump |
| | 6 | "From 101 to 139 is 38." | `139 − 101 = 38` (139 and 101 fly from the markers) |
| | 7 | "38 in jumps of 2 is 19 jumps." | `38 ÷ 2 = 19` |
| fence | 8 | ASK "19 jumps. So how many numbers are on our list?" [20] [19] [38] · on 19: a chip lands on every landing dot and 101 is left bare, pulsing (`noFirstChip`); "Each jump lands on a number, but we never landed on 101. We started there, so it counts too." | |
| | 9 | "Look at a tiny one: 1, 3, 5. Two jumps, but three numbers." | fence card; main strip dims |
| | 10 | "19 jumps join 20 numbers. The extra one is where we started." | card goes; `19 + 1 = 20`, ringed |
| answer | 11 | "So there are 20 odd numbers from 100 to 140." | |
| check | 12 | "Check another way. Every ten numbers in a row hold five odd ones." | runs 100–109 … 130–139 shade in turn |
| | 13 | "Four runs of ten give 20. 140 is even, so it adds nothing. 20 again." | `4 × 5 = 20`, tick |

**2. `EXT_G5_WS_01_015`** "Using the digits 7, 0, 3 and 9 each only once, how many distinct four-digit numbers can be
formed?" Key 18. Intro: beat 0 (question line and the empty table). The scene starts at beat 1.

| Line | Frame | Sparky says | Board |
|---|---|---|---|
| setup | 1 | "Four boxes, and the digits 7, 0, 3 and 9, each used once." | pool tiles; four empty boxes `Th H T O` |
| slot | 2 | ASK "How many of our digits can go in the thousands box?" [3] [4] [1] · on 4: the 0 drops into the first box, `0739` shrinks to `739` with a shake (`zeroLeads`); "With a zero in front, 0739 is really a 3-digit number." | |
| | 3 | "7, 3 or 9 can go first. 3 choices." | 7, 3, 9 light under Th; 0 dims, "not first"; `3` in the box |
| | 4 | "Say 7 goes first. One digit is used up, so 3 are left, and zero is welcome now." | faint 7 in Th; 0, 3, 9 light under H; `3` |
| | 5 | "Then 2 are left for the tens, and 1 for the units." | `2`, `1` |
| multiply | 6 | "Every choice in one box goes with every choice in the next, so we multiply." | the four counts fly down |
| | 7 | "3 times 3 is 9, times 2 is 18, times 1 is still 18." | `3 × 3 × 2 × 1 = 18`, ringed |
| answer | 8 | "So 18 numbers can be formed." | |
| check | 9 | "Check one group. Starting with 7: 7039, 7093, 7309, 7390, 7903, 7930. That's 6." | six chips drop into the grid, counted 1 to 6 |
| | 10 | "The same for 3 and for 9. 6 times 3 is 18." | `6 × 3 = 18`, tick |

**3. `PH3_EXT_G5_WS_01_012_02`** "A book has 150 pages. How many digits are used to number all the pages?" Key 342.
Intro: beats 0 and 1 (question line; "page 5: 1 digit, page 150: 3 digits"). The scene starts at beat 2.

| Line | Frame | Sparky says | Board |
|---|---|---|---|
| setup | 1 | "Let's sort the 150 pages by how many digits they use." | tower of three blocks, labels `1 to 9`, `10 to 99`, `100 to 150` |
| band | 2 | ASK "Which pages use just one digit?" [1 to 9] [1 to 10] [0 to 9] · on "1 to 10": page 10's two boxes light inside band 1 and shake (`bandEdge`); "Page 10 already needs two digits, a 1 and a 0." | |
| | 3 | "Pages 1 to 9: 9 pages, one digit each. 9 digits." | sample `[7]`; `9 × 1 = 9` |
| | 4 | "Pages 10 to 99 come next. 99 take away 9 is 90 pages." | sample `[4][2]`; `99 − 9 = 90` |
| | 5 | "Two digits each: 180 digits." | `90 × 2 = 180` |
| | 6 | "Pages 100 to 150 use three digits. 150 take away 99 is 51 pages." | sample `[1][3][5]`; `150 − 99 = 51` |
| | 7 | "51 times 3 is 153 digits." | `51 × 3 = 153` |
| add | 8 | "Add the bands: 9 plus 180 plus 153 is 342." | band totals fly into `9 + 180 + 153 = 342`, ringed |
| answer | 9 | "So 342 digits number all 150 pages." | |
| check | 10 | "Check that every page was counted once: 9 plus 90 plus 51 is 150." | page counts fly into `9 + 90 + 51 = 150`, tick |

Two asks only: frame 2 here is the lesson's own ask; the lesson's second ask ("how many pages from 10 to 99?") is said
as a statement in frame 4, to stay within two turns.

### 7c. Full narration: one mixed question (bar board, `average` recipe)

**`VAR_EXT_G5_WS_B2_012_01`** "The average of 5 numbers is 52. If 4 of the numbers are 39, 40, 42, 49, find the
missing number." Key 90. Intro: beat 0. The scene starts at beat 1.

| Frame | Sparky says | Board (bar tapes) |
|---|---|---|
| 1 | "Five numbers with an average of 52. Levelled out, each one would be 52." | a tape of five equal parts, each `52` |
| 2 | ASK "So what do all five add up to?" [260] [52] [57] · ifNot: "Five parts of 52 make 5 times 52, which is 260." | |
| 3 | "5 times 52 is 260." | brace `260` over the tape; `5 × 52 = 260` |
| 4 | "Now lay the four we know end to end, under it: 39, 40, 42 and 49." | a second tape, same start, four parts |
| 5 | "39 and 40 make 79. 42 and 49 make 91. Together, 170." | `79 + 91 = 170`; brace `170` under the known parts |
| 6 | ASK "All five make 260, and these four make 170. What fills the gap?" [90] [52] [430] · on 52: a 52 part slides into the gap and stops short of the end of the top tape | |
| 7 | "260 take away 170 is 90. The missing number is 90." | gap part `90`; `260 − 170 = 90`, ringed |
| 8 | "Check: 170 and 90 make 260, and 260 shared by 5 is 52." | `260 ÷ 5 = 52`, tick |

---

## 8. Motion

Defaults from SPEC 4.1 and the other boards (`MOVE_MS` 850 for a flight, 350 ms pen strokes, 600 ms ring). Only
transform, opacity and stroke offsets animate.

| Step | Motion | Reduced motion |
|---|---|---|
| Strip and posts | the line draws left to right (350 ms); posts drop in | all appear at once |
| First, last | each marker drops onto its dot and its number writes on (pen, 350 ms) | marker and number appear; a 400 ms highlight |
| Jumps | arcs draw in turn, 150 ms apart; the break mark fades in; the last arc draws | all arcs appear drawn |
| Row written | numbers fly from the picture (marker, slot, band) into the row, 850 ms; highlighter wipe under the new row | numbers appear in the row; the source outlines for 400 ms |
| Fence card | slides in over the right of the strip (450 ms); its three dots and two arcs draw; the strip dims to 35% | card appears still, with dots and arcs drawn |
| Runs of ten (check) | a soft band shades each run in turn, 250 ms apart | all runs shaded at once |
| Choices drop | chips fall from the pool (or appear from the header) under the slot, 60 ms stagger | appear in place |
| Count written | the count writes on in the box; a small settle (scale 0.92 to 1, 200 ms) | appears |
| Example digit | the example tile glides from the pool into the box at 50% opacity | appears faint |
| Multiply | the counts copy down into the row with signs between, 850 ms | appear in the row |
| Band | the block lifts slightly; the sample page's digit boxes light one by one, 120 ms apart | all boxes lit |
| Listing chips | drop into the grid row by row; a struck chip gets a pen line, then fades to 40% | chips appear; struck chips appear struck |
| Tally | small numbers write under kept chips, 100 ms apart | all appear |
| Ring, tick | ring draws (600 ms) then one gentle pulse; tick draws | drawn at once |
| Miss | the drawn miss plays (chip left bare, 0 in the box with the shrink and a shake, page 10 lit), holds 1.2 s, undoes | the miss appears still with the retry outline; no shake |

Camera: the picture stays pinned at the top; rows grow underneath. On a phone, when the rows would pass the stage, the
picture compresses to its labels row (as the digit board pins its number) rather than scrolling away.

---

## 9. Two looks

Colours by role only: `ink`, `card`, `soft`, `line`, `action`, `success`, `retry`, `hint`, `star`, the topic colour
(`gr5_counting` and `gr5_mixed` are the `number` family: `topic-number`, `-deep`, `-wash`), and the highlighters `hl`
and `hl-mint`. Light surface in both looks.

| Part | Notebook (now) | Adventure (later) |
|---|---|---|
| Board surface | `card` with graph-paper lines in `line`; frame in `topic-number-deep` | warm paper card inside the night-blue frame (the Playful-world plan: boards stay light) |
| Strip | a ruled pencil line in `ink`; posts in `ink`, hollow posts in `line` | a path of stepping stones in `soft` with `line` edges; posts are signposts |
| Jumps | arcs in `action`; break mark in `line` | hops as dotted arcs in `action` |
| First and last markers | small tabs in `topic-number-wash` with `topic-number-deep` text | flags in `topic-number-wash` |
| Fence card | sticky note in `hint` wash, `ink` text | a scroll in `hint` wash |
| Slots | boxes drawn in `ink` on `card`; count in `action` | crates (chests) in `soft` with `line` bands; count in `action` |
| Choice chips | `soft` chips with `ink` digits; a dimmed 0 in `line` | gems in `soft` |
| Pool tiles | `card` tiles with `ink` border | stones in `soft` |
| Page bands | three stacked blocks in `topic-number-wash`, lines in `line` | a book on a shelf, three coloured page edges in `topic-number-wash` |
| Listing chips | `card` with `line` border; struck in `line` with a `retry` pen stroke | the same shapes as cards |
| New row | `hl-mint` highlighter wipe | `hl` glow under the row |
| Ring and tick | ring in `action`, tick in `success` | the same |
| Miss | outline in `retry` | the same |

The scene data is the same in both looks; only the view's dress changes. No hex values in the board's code.

---

## 10. Reuse, what is new, sizes, files

**Reused as is**
- `lessonParts.ts`: `answeredAt`, `writesOf`, `keyedIs`, `assembleLesson` (with `reached` for shape E).
- `factors/primes.ts`: `isPrime`, `factorise` (the digit hunt's struck notes).
- `factors/digitWords.ts`: `hash` (choice order), `listOf`, `refuse`, `WORD`.
- The stage contract: `data-board-fit="stage"`, `--board-w`, `--board-h`, and `boxRoomOf` / `onStage` from
  `components/living/factors/stage.ts` (or lift that file to `components/living/stage.ts` now it has a third user).
- The board-unit layout and camera approach of `DigitBoard.tsx` (everything placed from the start, nothing shifts).
- `topicFamilyClasses('number')` for the frame.

**Borrowed patterns (copy or lift, the builder decides)**
- Arc geometry from `components/living/expr/NumberStrip.tsx` (`arcOf`, `hopShape`, `BIG_K`): not exported today.
  Recommend lifting them into a small shared module used by both strips.
- The short-run drawing of `bar/recipes.ts` (`run`: three, a gap, the last).

**New**
- The `counting` scene kind and its generator, truth rules and lesson reader.
- Four view parts: range strip, slot row, page bands, listing grid, plus the fence card.
- Bar board recipes for mixed: `ageShift`, ratio from a known side, `average`, `sumAndGap` (in `bar/recipes.ts` and
  `bar/fromLesson.ts`, with `gr5_mixed` in `BAR_NODES`).

**Sizes**

| Piece | Size |
|---|---|
| Logic: reader, five generators, enumeration, checks, words | L |
| View: strip, slots, bands, grid, card, both looks | L |
| Bar recipes for mixed (four recipes) | M |
| Tests (every gr5_counting question builds and passes its checks; enumeration agrees) | M |

**Files**

```
src/lib/living/counting/
  types.ts         scene, input, frames (section 6)
  logic.ts         countingLogic: BoardLogic<CountScene> (nodes gr5_counting, gr5_mixed; samples)
  fromLesson.ts    the readers of section 2a, start beat, assembleLesson
  enumerate.ts     brute-force counts for every shape (G1, S4, L3)
  build/range.ts   build/slots.ts   build/pages.ts   build/list.ts (hunt, pairs)   build/greatest.ts
  checks.ts        countProblems (section 5)
  state.ts         countBoardAt(scene, cursor): what is on the board after any frame
  layout.ts        board-unit positions for phone and stage
  words.ts         narration templates (section 7a)
src/components/living/counting/
  CountingBoard.tsx   root: picks the part by shape, stage sizing, rows, camera
  RangeStrip.tsx  SlotRow.tsx  PageBands.tsx  ListGrid.tsx  FenceCard.tsx
src/lib/__tests__/livingCounting.test.ts
```

Registration: one line in `BOARDS` (`countingLogic`, after `exprLogic`) and one in `BOARD_VIEWS`
(`counting: boardView(dynamic(() => import('./counting/CountingBoard'), { ssr: false }))`).

---

## 11. Expected coverage

**How I counted.** A throwaway Python script applied the readers of section 2a to every `gr5_counting` lesson: it
matched the question line, pulled the bounds, digits and conditions, checked them against the lesson's own lines
(`first … last`, the last multiple, the slot table, the place lines, the `digits:` line, the number written for E),
enumerated every case in code, and compared enumeration, formula and keyed answer. For `gr5_mixed`, a second script
sorted the 65 questions with regexes on the question text and the lesson's written lines (age wording, `a + n`,
`k × n`, `÷ 2`, "average", "consecutive"). Neither script built a scene or measured a phone, so the build may refuse a
few more (phone fit, odd wording).

**Counting (89).**

| Census group | Questions | My shapes | Read and agreed | Expected served |
|---|---:|---|---:|---:|
| How many odd or even numbers in a range | 28 | A | 28 | 28 |
| How many numbers in a range are divisible by k | 32 | B (30 PH3 "from", 3 of them checked by a list; 1 "between"; 1 two-digit) | 32 | 32 |
| How many n-digit numbers (all, odd, even) | 17 | C 13; D 2 (`EXT_G5_WS_01_015`, `_016`); G 1 (`EXT_G5_WS_B4_019`); D 1 (`IPMTB_grade5_ch02_q045`) | 17 | 17 |
| Arrangements of given digits | 3 | D 1 (`EXT_G5_WS_B4_020`); E 2 | 3 | 3 |
| Digits used to number the pages | 8 | F | 8 | 8 |
| Other | 1 | G 1 (`EXT_G5_WS_B4_018`) | 1 | 1 |
| **Total** | **89** | | **89** | **89 (100%)** |

Phase 1 (shapes A, B, C, D, F) serves 85; phase 2 (E with hand-back, G digit hunt) adds 4. Four of the 89 are
`ipm_textbook` rows (`IPMTB_grade5_ch02_q018`, `_q041`, `_q042`, `_q045`), reaching children only when
`AI_TEXTBOOK_SERVE` is on. Real reach: 85 of 85 non-textbook questions. The census's likely figure was 74 (83%); the
lessons here are unusually regular (75 of 89 come from one variant generator), which is why the reading rules
accept all of them. I would still plan for 85 or more after build and treat 89 as the target.

**Mixed (65).**

| Board | Groups | Questions |
|---|---|---:|
| Bar board, new recipes (now) | ages 14, age ratio 4, averages 10, sum and gap 2 | 30 |
| Counting board, listing (phase 2) | pairs 2 | 2 |
| **This design** | | **32 (49%)** |
| Later: sequence strip | consecutive 3, nth even 1 | +4 |
| Later: factor board Venn | 2 | +2 |
| **Every planned family** | | **38 (58%)** |

Expect about 30 (46%) at first, since the average tapes may refuse up to 3 on phone width. **The truthful ceiling is
about 58 to 62%.** 25 of the 65 cannot or should not be served: 18 are one-off stories or reasoning with their own
chain (account entries entered the wrong way, an amoeba doubling, 13 handshakes, natural against whole numbers), 2
are age stories with their own route, 2 are queues, 3 have keys that are not one number, and 2 are AI-written
averages with decimals and corrections. Adding queues to a later board would reach 40 (62%). Mixed will stay under
70%, as the census expected.

**Developer gallery** (`/dev/living/boards?q=…`), ten for `samples`:

| Id | Why |
|---|---|
| `PH3_EXT_G5_WS_01_014_03_b` | odd 100 to 140: jumps, fence post, runs of ten |
| `PH3_EXT_G5_WS_B4_019_02_b` | even 1 to 31: both bounds drop (first 2, last 30) |
| `EXT_G5_WS_B4_003` | multiples of 3 between 60 and 100: hollow posts |
| `PH3_EXT_G5_WS_01_003_01` | 50 to 100 by 6: 8 terms, all drawn, listing check |
| `PH3_EXT_G5_WS_B2_025_01` | 10 to 210 by 3: 67 terms, drawn short |
| `PH3_EXT_G5_WS_01_016_03` | 4-digit odd: slots 9 × 10 × 10 × 5, halving check |
| `EXT_G5_WS_01_014` | 2-digit even with an odd tens digit: a condition per box |
| `EXT_G5_WS_01_015` | 7, 0, 3, 9 each once: pool, zero cannot lead, example path |
| `EXT_G5_WS_01_016` | below 5000: a fixed box, full listing of 6 |
| `PH3_EXT_G5_WS_01_012_02` | 150 pages: three bands |

Phase 2 additions: `EXT_G5_WS_B4_018` (digit hunt), `EXT_G5_WS_01_012` (greatest odd, hand-back), `EXT_G5_WS_B2_007`
(mixed pairs).

---

## 12. Open questions for the lead

1. **Which route is the scene's working?** The board's route (jumps + 1, slots) is the working and the lesson's
   other route is the check, even where the lesson worked the other way first (all 32 multiples lessons, 9 n-digit
   lessons). **Recommend yes:** both routes are in the lesson, the board's picture stays one idea across 60 questions,
   and the check still plays the lesson's own working.
2. **The fence-post card on every range scene?** It adds two frames to 60 scenes. **Recommend yes**, keep it: the
   "+ 1" is the slip every one of these lessons warns about. Revisit if the scenes feel long on the test phone.
3. **Who builds the mixed bar recipes?** They live in the bar board, not here. **Recommend** the bar board's engineer
   builds `ageShift`, ratio from a known side, `average` and `sumAndGap` as one task, with `gr5_mixed` added to
   `BAR_NODES`, after the counting board, since they also serve similar shapes in operations 1 (ages) and later
   chapters.
4. **Open the counting board to `gr5_mixed` for two pairs questions?** **Recommend** phase 2 only, with the digit hunt.
   It is cheap once the listing grid exists.
5. **Greatest-number questions (2): here or in the place board's digits extension?** The census put form-greatest in
   "Place board, digits". **Recommend here** for these two, because the slot row and the pool already exist; leave the
   13 place-value form-number questions to the place board.
6. **Counting questions in other chapters.** The range strip could serve "how many numbers are divisible by both"
   in `gr5_hcflcm` (5, after the factor board finds the LCM), and the slots could serve a few `gr5_placevalue` counting
   puzzles (`G5A_PLACEVALUE_008`, `_015`, `_018`), whose conditions are outside the closed vocabulary today.
   **Recommend later**, after this board is live; do not widen the condition vocabulary in v1.
7. **Slot order when two boxes have rules** (a fixed first digit and an even units digit). **Recommend** fill the most
   restricted box first (fewest choices), then left to right; refuse if the product rule (S4) fails in that order.
8. **Adventure dress.** **Recommend** the same geometry with a different dress (stepping stones, crates, a bookshelf),
   no new layout and no dark surface, as the Playful-world plan already decides for every board.
