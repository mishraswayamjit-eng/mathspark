# Living Maths boards 9 and 10: the ratio table and the unit ladder

Status: design only, 29 Dec 2026, branch `lm-design-ratio` (from `793eb6f`). Nothing here is built. It follows
[SPEC.md](../SPEC.md) (one move per phrase, working note before the result, colour carries identity, nothing
shifts, faded history, gentle camera, reduced motion, a visual check, at most two child turns, phone first) and
the board contract in `src/lib/living/registry.ts` (`BoardLogic`), `scene.ts` and `lessonParts.ts`.

Topics: `gr5_variation` (107 questions, 61 served by the bar board, 46 not) and `gr5_measurement` (79 questions,
31 served by the bar board, 48 not). Requirements: [G5-CENSUS.md](../G5-CENSUS.md) sections 3, 4, 5 to 7.

Two new boards, each with its own `board` name:

| Part | Board | Chapter | Serves (of the unserved) | Topic after |
|---|---|---|---:|---|
| A | `ratio`, the ratio (unitary) table | `gr5_variation` | 32 of 46 | 93 of 107 (87%) |
| B | `ladder`, the unit ladder | `gr5_measurement` | 33 of 48 (27 of them need the lead's sign-off) | 64 of 79 (81%); 37 (47%) without the 27 |

Both are tried **after** the bar board in `BOARDS`, so no question served today changes board.

---

## The earlier decision this design reverses (needs the lead's sign-off)

`DECISIONS.md` (27 Dec 2026), defaults for the bar model:

> **Bar model:** total-cost, change and unit-conversion questions keep their table lessons for now; per-cent
> bars in multiples of 5, a 1% card later; multi-leg speed journeys stay on the ordinary lesson for now.

The bar board's adapter (`src/lib/living/bar/fromLesson.ts`) repeats it: "Total-cost, change and unit-conversion
questions keep their table lessons (owner decision)". The census counts 27 measurement questions held by it: 12
plain conversions ("Convert 40 mm to cm") and 15 "how many glasses" questions (convert litres to millilitres,
then share).

**Part B designs the ladder for those 27.** Serving them reverses that decision, so they must stay switched off
until the lead signs off. What reversing it adds: 27 questions, measurement from 47% to 81% (with part B's other
6). The owner has since asked for Grade 5 end to end, which is why I recommend signing off.

The 61 total-cost and change questions in `gr5_percentage` are held by the same line. They are out of scope here;
my count and recommendation are in section A10.

---

# Part A: the ratio (unitary) table (`board: 'ratio'`)

## A1. What the child sees

**The idea.** Two labelled rows, one quantity on each: "pencils" over "rupees", "men" over "hours". Columns are
moments of the working: **what we know**, **one**, **what we want**. Curved arrows join the columns: over the top
row for the top row, under the bottom row for the bottom row. Each arrow carries its factor ("÷ 12", "× 18").

- **Direct** (more pencils, more rupees): the two arrows between two columns are twins, the same sign and the
  same number. The child sees "do the same to both rows".
- **Inverse** (more men, fewer hours): the twins have the same number but **opposite signs**: men ÷ 72 over the
  top, hours × 72 under the bottom. The middle column is "1 man alone", as every lesson says it. A strip under
  the table holds what never changes: "men × hours = 2880 hours of work". The words say why it is "the other
  way round".
- **Units live in the row labels** ("rupees (₹)", "ml"), so the cells hold bare numbers and stay big.
- A **unit chip** ("1 dozen = 12", "1 gross = 144", "1 minute = 60 s") flies into a cell when the story counts
  in dozens, grosses or minutes. The cell keeps its old words as a small caption ("1 dozen").
- A **working note** ("18 ÷ 12") is built above the table, held, then drops into the cell it makes. A short
  **ledger** under the table keeps each finished sum ("18 ÷ 12 = 1.50").
- The asked-for cell shows **?** until it is ringed.
- **The check** writes one small badge under every column. Direct: the price (or amount) of one, the same in
  every column. Inverse: the product, the same in every column. Then a tick.

**Type sizes.** Numbers a child must read (cells, arrow factors, ledger, badges) are never under 20px on a phone:
cells 22px bold, factors 20px, ledger 20px. Words (row labels, column heads) may be 15 to 16px. A table whose
widest number does not fit its cell at 20px moves its row labels into a legend above the table (columns grow by a
third). If it still does not fit, the scene is refused.

### Phone stage (about 340 × 300): `EXT_G5_FP_2017_031`, a dozen pencils cost ₹18, find 18 pencils

```
┌────────────────────────────────────────────┐ 340
│ ┌──────────────┐   18 ÷ 12                 │  chip (hint)    working note
│ │1 dozen = 12  │                           │
│ └──────────────┘                           │
│              we know    one     we want    │  column heads 15px
│              ╭─ ÷ 12 ─╮ ╭─ × 18 ─╮         │  top-row arrows, factors 20px
│           ┌─────────┬────────┬─────────┐   │
│  pencils  │   12    │   1    │   18    │   │  cells 22px bold
│           │1 dozen  │        │         │   │  caption 12px
│           ├─────────┼────────┼─────────┤   │
│  rupees   │   18    │  1.50  │  (27)   │   │  ringed answer
│   (₹)     └─────────┴────────┴─────────┘   │
│              ╰─ ÷ 12 ─╯ ╰─ × 18 ─╯         │  bottom-row twins
│  18 ÷ 12 = 1.50                            │  ledger 20px, older lines fade
│  18 × 1.50 = 27                            │
└────────────────────────────────────────────┘ 300
```

Heights: chip and note row 34, heads 18, arrows 2 × 28, rows 2 × 50, ledger 3 × 26. Total about 286.
Widths: row labels 76, three columns of 82. The widest Grade 5 cell in the served set is "32,400" (72px at 22px).

### Phone stage: inverse, `EXT_G5_FP_2017_008`, 72 men in 40 hours, 9 men?

```
┌────────────────────────────────────────────┐
│  fewer men → more hours                    │  hint line (hint role)
│              we know  1 man alone  we want │
│              ╭─ ÷ 72 ─╮ ╭─ × 9 ─╮          │  ÷ arrows in the topic colour
│           ┌─────────┬────────┬─────────┐   │
│  men      │   72    │   1    │    9    │   │
│           ├─────────┼────────┼─────────┤   │
│  hours    │   40    │  2880  │  (320)  │   │
│           └─────────┴────────┴─────────┘   │
│              ╰─ × 72 ─╯ ╰─ ÷ 9 ─╯          │  × arrows in the action colour
│  ┌──────────────────────────────────────┐  │
│  │ men × hours = 2880 in every column   │  │  product strip (line role)
│  └──────────────────────────────────────┘  │
│  72 × 40 = 2880     2880 ÷ 9 = 320         │  ledger in two columns
└────────────────────────────────────────────┘
```

Because × is always the action colour and ÷ always the topic colour, direct twins share a colour and inverse
twins do not. The child sees "the other way round" before hearing it.

### Phone stage: three rows (two things change), `EXT_G5_FP_2019_009`, rice for 20 people for a week

```
              we know      more people     more days
           ┌─────────┬───────────────┬───────────────┐
  people   │    5    ├ ×4 ┤   20     ├ = ┤    20    │
           ├─────────┼───────────────┼───────────────┤
  days     │    1    ├ = ┤    1      ├ ×7 ┤    7     │   "=" marks a row that does not change
           ├─────────┼───────────────┼───────────────┤
  kg rice  │    1    ├ ×4 ┤    4     ├ ×7 ┤   (28)   │
           └─────────┴───────────────┴───────────────┘
  20 ÷ 5 = 4    4 × 7 = 28
```

With three rows the arrows cannot all sit above and below the table, so each becomes a small factor tag in the
gap between its two cells, on its own row ("×4", "×7", or "=" for a row that stays the same). Each step changes
one row of what we know and the answer row, never both inputs at once. Heights fit 300 with rows of 44; the
columns lose about 12px each to the tags, still enough for the three-row questions served (largest number 224).

### Phone stage: two ratios with one bridge, `AIGEN_grade5_29c81b6d-…`

Two small tables, stacked. On a phone the second sits below the fold. After Sameer's 30 is found, a copy flies
down and the camera glides (600 ms, between steps) to table 2. Table 1 stays above, dimmed to 35%.

```
  Sameer : Tina = 2 : 3                       Riya : Sameer = 3 : 5
           Tina   1 part  Sameer                       Sameer  1 part  Riya
  parts  │  3   │   1   │   2   │             parts  │   5   │   1   │   3   │
  packets│  45  │  15   │  30 ──┼──────┐      packets│  30 ◄─┼  6    │ (18)  │
                                       └─ carried ─┘
```

### Tablet stage (about 600 × 400)

Same picture, laid out with the bar board's stage rules (`src/components/living/bar/stageLayout.ts`): the table
grows to fill the width (cells about 130 × 64, numbers 30px, factors 26px). The chip and note sit in a band
above, the ledger in a band below, in two columns. The bridge's two tables fit one above the other without the
camera.

```
┌──────────────────────────────────────────────────────────────────┐ 600
│  ┌───────────────┐          18 ÷ 12                               │
│  │ 1 dozen = 12  │                                                │
│  └───────────────┘                                                │
│                   we know         one          we want            │
│                  ╭──── ÷ 12 ────╮╭──── × 18 ────╮                 │
│             ┌──────────────┬──────────────┬──────────────┐        │
│   pencils   │      12      │      1       │      18      │        │
│             ├──────────────┼──────────────┼──────────────┤        │
│   rupees ₹  │      18      │     1.50     │     (27)     │        │
│             └──────────────┴──────────────┴──────────────┘        │
│                  ╰──── ÷ 12 ────╯╰──── × 18 ────╯                 │
│   18 ÷ 12 = 1.50                    18 × 1.50 = 27                │
└──────────────────────────────────────────────────────────────────┘ 400
```

### Laptop stage (about 830 × 530)

From 820px wide with a capped height, the working moves to a column on the right (as the bar board does), and
the table is enlarged to the left. The bridge's two tables sit side by side, with the carry arrow between them.

```
┌──────────────────────────────────────────────────────────┬───────────────────┐ 830
│                  we know      one       we want          │ ┌───────────────┐ │
│                 ╭── ÷ 12 ──╮╭── × 18 ──╮                  │ │ 1 dozen = 12  │ │
│           ┌───────────┬───────────┬───────────┐          │ └───────────────┘ │
│  pencils  │    12     │     1     │    18     │          │   18 × 1.50       │
│           ├───────────┼───────────┼───────────┤          │                   │
│  rupees ₹ │    18     │   1.50    │   (27)    │          │ 18 ÷ 12 = 1.50    │
│           └───────────┴───────────┴───────────┘          │ 18 × 1.50 = 27    │
│                 ╰── ÷ 12 ──╯╰── × 18 ──╯                  │                   │
│        1.50 each     1.50 each     1.50 each   ✓          │                   │
└──────────────────────────────────────────────────────────┴───────────────────┘ 530
```

The root element carries `data-board-fit="stage"` and sizes itself from `--board-w` and `--board-h`
(`src/components/teach/player/BoardBox.tsx`), like the bar board.

## A2. The shapes it serves

Counts are of the 46 unserved `gr5_variation` questions, from the throwaway script described in A10.
"Hand back" means the table rings its value and the lesson's own checked beats finish the question
(`assembleLesson(…, reached)`), as the bar board already does.

| Shape | Census group(s) | Count | Example (id, text) | Moves, line by line | Final line |
|---|---|---:|---|---|---|
| Price or amount of one, then of many | Unitary method | 10 | `EXT_G5_FP_2016_017` "If 40 gm of talc powder costs Rs.12, what is the cost of 70 gm?" | know 40 g ↔ 12; ÷ 40 both rows: 1 g ↔ 0.30 (note `12 ÷ 40`); × 70 both rows: 70 g ↔ 21 (note `70 × 0.30`); ring; badges 0.30 each ✓ | `70 × 0.30 = 21`, ring ₹21 |
| Same, with a unit chip first (dozen, gross, minute) | Unitary method | (5 of the 10) | `EXT_G5_FP_2024_018` "Three dozen mangoes cost Rs.1800. How much would 26 mangoes cost?" | chip "1 dozen = 12" into the cell: 3 dozen → 36 (note `3 × 12`); ÷ 36: 1 ↔ 50; × 26: 26 ↔ 1300 | `26 × 50 = 1300` |
| Direct with non-unit steps, split by the lesson | Unitary method | (1 of the 10) | `EXT_G5_FP_2025_003` "1 gross of cricket balls costs Rs.32,400. Cost of 85?" | chip 144; ÷ 144: 1 ↔ 225; × 85 written as the lesson splits it: `80 × 225 = 18000`, `5 × 225 = 1125`, `18000 + 1125 = 19125` | ring 19,125 |
| How many ones fit (the unknown is in the top row) | Unitary method | 4 | `EXT_G5_FP_2016_034` "If 12 buckets can hold 108 litres, how many buckets for 162 litres?" | ÷ 12: 1 bucket ↔ 9 l; note `162 ÷ 9` finds the factor 18; × 18 on the litres row, then its twin on the buckets row: 1 → 18 | `162 ÷ 9 = 18`, ring 18 |
| Part of one (want column smaller than one) | Unitary method | 1 | `EXT_G5_WS_B3_021` "Anay can type 126 words in 3 minutes. How many in half a minute?" | ÷ 3: 1 min ↔ 42; ÷ 2: ½ min ↔ 21 | `42 ÷ 2 = 21` |
| Known share (a ratio, and one person's amount) | Unitary method | 3 | `AIGEN_grade5_c8f3a7cb-…` "red and yellow paint 3 : 5 … 24 litres of yellow, how much red?" | rows "parts", "litres"; columns Yellow, 1 part, Red; ÷ 5: 1 part ↔ 4.8; × 3: 3 parts ↔ 14.4 | `3 × 4.8 = 14.4` |
| Known share, parts from the whole first | Unitary method | (1 of the 3) | `G5A_VARIATION_004` "walkers to ALL children 3 : 8 … 40 do not walk" | cell note `8 − 3 = 5` writes "do not walk: 5 parts"; ÷ 5: 1 part ↔ 8; × 3: walkers 24 | `3 × 8 = 24` |
| Known share, then hand back | Unitary method | (1 of the 3) | `EXT_G5_WS_B3_040` "4 girls for every 7 boys … 455 boys … teachers?" | ÷ 7: 1 part ↔ 65; × 4: girls 260; ring 260; the lesson adds 455 + 260 and divides by 55 | hand back at `4 × 65 = 260` |
| Sharing three ways (beyond the bar board's two bars) | Three people in a ratio | 2 | `AIGEN_grade5_5ac74bab-…` "invest 2 : 3 : 5 … profit ₹450 … Kabir donates half" | note `2 + 3 + 5 = 10` writes the All column; ÷ 10: 1 part ↔ 45; × 2: Kabir 90 (a 4th column for a second share when the lesson works two) | hand back at `2 × 45 = 90` (lesson halves it) |
| Two ratios with one bridge | Three people in a ratio | 3 | `AIGEN_grade5_29c81b6d-…` "Riya : Sameer 3 : 5, Sameer : Tina 2 : 3, Tina 45. Riya?" | table 1: ÷ 3, × 2: Sameer 30; carry 30 into table 2; ÷ 5, × 3: Riya 18 | `3 × 6 = 18` |
| Inverse variation (keep the product) | Inverse variation; Unitary method | 6 | `EXT_G5_FP_2017_008` "72 men in 40 hours. 9 men?" | men ÷ 72 with hours × 72: 1 man ↔ 2880 (note `72 × 40`); product strip; men × 9 with hours ÷ 9: 9 men ↔ 320 | `2880 ÷ 9 = 320` |
| Inverse, find the men | (in the 6) | | `EXT_G5_FP_2023_014` "12 men in 54 days. Men for 24 days?" | 1 man ↔ 648 days (the lesson's partials `12 × 50`, `12 × 4` become one note); note `648 ÷ 24 = 27` finds the factor; days ÷ 27, men × 27 | ring 27 |
| Inverse, then hand back | (in the 6) | | `EXT_G5_FP_2025_025` "15 men in 28 days … in 20 days, how many more men?" | as above: 21 men; ring 21; the lesson takes 21 − 15 | hand back at `420 ÷ 20 = 21` |
| Inverse, starting mid-lesson | (in the 6) | | `G5A_VARIATION_014` "3 men or 6 boys … 2 men and 4 boys" | the lesson's own beats turn the team into 8 boys (intro); the table starts at `6 × 20 = 120`: 6 boys 20 days, 1 boy 120 days, 8 boys 15 days | `120 ÷ 8 = 15` |
| Inverse with one cell note | (in the 6) | | `G5A_VARIATION_008` "rice for 40 students for 30 days … after 10 days 10 more join" | intro writes `30 − 10 = 20`; table 40 students ↔ 20 days, 1 student ↔ 800; cell note `40 + 10 = 50`; 50 ↔ 16 | `800 ÷ 50 = 16` |
| Two things change, one at a time (three rows) | Unitary method; Inverse variation | 3 | `EXT_G5_FP_2019_009` "5 persons eat 1 kg a day. 20 people in a week?" | people × 4 with rice × 4 (days "="); chip "1 week = 7 days"; days × 7 with rice × 7 | `4 × 7 = 28` |
| | | | `EXT_G5_WS_B3_036` "1 worker: 36 toys in 9 hours; 56 workers; toys every hour?" | hours ÷ 9 with toys ÷ 9 (workers "="); workers × 56 with toys × 56 | `56 × 4 = 224` |
| **Total** | | **32** | 28 end on the keyed answer, 4 hand back | | |

AI-written questions (`AIGEN_…`, 8 of the 32) reach children only when the AI-questions switch is on, as for every
board.

### How the generator reads a lesson

Input is what the bar adapter already reads: the question text, the lesson's maths lines (non-label `write` ops,
tidied: no thousands commas, one space round signs, `−` for minus), its label lines, its says, and the keyed
option. Every number is an exact rational (`src/lib/living/build/rational.ts`). The scene recomputes every cell
itself and refuses if any lesson line disagrees.

| Shape | Lines it needs, in order (N a number) | Where the cells come from | Guards |
|---|---|---|---|
| One, then many | `A ÷ B = U`; then within five lines `n × U = V` (or `U × n = V`); partial products in between are skipped; a line that multiplies back to A (`144 × 225 = 32400`) is the lesson's check and is skipped; or a split `a × U = p`, `b × U = q`, `p + q = V` with a + b = n | Know column: B (top), A (bottom). Both must be in the question (digits, or number words: "five litre can"), or made by a unit pre-step line (`3 × 12 = 36`, `12 × 12 = 144`, `10 × 1000 = 10000`) or a unit label (`1 dozen = 12 pencils`, `1 minute = 60 seconds`). Want column: n from the question. Row names: the nouns after B and A in the lesson's first label line ("12 buckets hold 108 litres"), else in the question; money rows are "rupees (₹)" | A ÷ B = V ÷ n exactly. U a finite decimal (2 places for money, 3 otherwise). Every factor a whole number. Refuse if the question says "fixed", "plus", "overtime", "up to N hours", "first N" (not proportional), or the beat says "lots" or "groups of" (the factor route, see A3) |
| How many ones fit | `A ÷ B = U`; then `C ÷ U = n`, C in the question | as above; want column bottom C, top "?" | n a whole number |
| Part of one | `A ÷ B = U`; then `U ÷ 2 = V`, and "half" in the question | want column top "½" | |
| Known share | ratio "a : b" (or "a X for every b Y") in the question; `X ÷ p = U` with p in {a, b}, or p from a line `w − a = p` just before (the ratio's two numbers); then `k × U = V`, k the other ratio number (partials skipped) | rows "parts" and the thing counted; columns named from the story ("Yellow", "1 part", "Red") | X given in the question |
| Three ways | "a : b : c" in the question; `a + b + c = s`; `T ÷ s = U`; one or two lines `k × U = V`, k in {a, b, c} | All column (s, T); 1 part; one or two named share columns (four columns at most) | hand back unless V is the key |
| Bridge | two ratios in the question; four lines `X ÷ p = U1`, `k1 × U1 = Y`, `Y ÷ p2 = U2`, `k2 × U2 = Z`; {p, k1} is one ratio, {p2, k2} the other | two tables; Y is the carried cell | the two "1 part" values differ (the lesson's point); Z the key |
| Inverse | question names workers (men, workers, boys, students, people) and time (days, hours), and "same work", "complete", "finish", "last"; a line `x × y = P` (after its partials) with x and y heard before it; at most one cell note `a ± b` of question numbers; then `P ÷ c = d` | know column (x, y); "1 man alone" column (1, P); want column (c, d) or (d, c) | x · y = 1 · P = c · d exactly. Hand back if d is not the key |
| Two things change | "a week", "a day", "every hour" in the question; a factor line `n2 ÷ n1 = f` (or `v ÷ h = f`); then `f × k = w` steps, k from the question or a unit fact (week = 7 days) | three rows; each step's column changes one input row and the answer row | answer ÷ (input 1 × input 2) is the same in every column |

## A3. The shapes it refuses (14 of the 46)

| Refused | Count | Ids | Why |
|---|---:|---|---|
| Pay in two parts (overtime) | 2 | `EXT_G5_FP_2016_007`, `EXT_G5_WS_B3_038` | Not proportional: the first 40 hours pay one rate, the rest another. A money-ledger family |
| A fixed charge plus a rate | 1 | `G5A_VARIATION_009` (taxi) | Not proportional: 5 km ↔ ₹110 and 8 km ↔ ₹155 do not keep one ratio. The table's first truth rule would fail, so the reader refuses it up front |
| A gift or spend that keeps the gap ("gives 12", "both spend ₹40"), ages | 4 | `G5A_VARIATION_001`, `015`, `013`, `AIGEN_grade5_1259a4d7-…` | The parts are found from a gap or an equation in parts, not a table. Census family "per-cent bar, more recipes" |
| A ratio that changes when more join | 2 | `G5A_VARIATION_002`, `003` | Two ratios rescaled to a common total: a different picture (bar) |
| Fractions of two amounts equal ("half of Kavi's = a third of Lata's") | 1 | `G5A_VARIATION_006` | Blocks, not a table |
| Joining two ratios by rescaling (9 : 12 : 10) | 1 | `G5A_VARIATION_005` | One-off; the table could show 3 : 4 = 9 : 12, but the joining move has no twin here |
| Coins of different values in a ratio | 1 | `G5A_VARIATION_012` | The value of one group first: a one-off |
| Work done, then workers leave | 1 | `G5A_VARIATION_007` | Worker-days taken off in the middle: a chain, not one table |
| Key "None of these" | 1 | `EXT_G5_FP_2021_038` | Census default: a scene must end on the keyed answer. See open question 5 |
| **Total** | **14** | | |

Also refused by rule, wherever they appear: compound variation done in one jump (men, days and hours together);
the factor route ("lots of", "groups of": the lesson never goes through one); a cell value with a recurring
decimal; a factor that is not a whole number; more than four columns or three rows; a number that does not fit
its cell at 20px on a phone.

## A4. Truth rules (`ratioProblems(scene)`, empty list = may be shown)

Run in the unit tests over every bank question the generator accepts, and again in `livingLessonFor`.

1. One or two tables; each has 2 or 3 rows and 2 to 4 columns; every cell value is a positive exact rational.
2. A row marked `count` (pencils, men, buckets) holds whole numbers, except a column marked `part` ("½ minute").
3. Direct table: bottom ÷ top is the same exact rational in every filled column.
4. Inverse table: top × bottom is the same exact rational in every filled column.
5. Three-row table: answer row ÷ (row 1 × row 2) is the same in every filled column, and each step column
   differs from the one before in exactly one input row (the other carries "=" and an equal cell).
6. Every arrow's factor is a whole number from 2 to 100000, and `from` cell × or ÷ factor = `to` cell exactly.
7. Every arrow has a twin on the other row between the same columns: same sign (direct) or opposite sign
   (inverse), same factor. In a three-row table the twin is on the answer row, with the same sign.
8. A unit chip's fact is one of the fixed facts in `src/lib/living/units/facts.ts` (dozen 12, gross 144, minute
   60 s, week 7 days, day 24 h, decalitre 10 l, litre 1000 ml), and the cell it rewrites equals the old amount ×
   the fact.
9. Every working note evaluates exactly to what it becomes (a cell, an arrow's factor, a badge).
10. Every ledger line is a true sum and records a note or an arrow on the board.
11. Before any working, only givens are written: numbers in the question, in the lesson before the scene, or a
    unit fact.
12. In a bridge, the carried cell in table 2 equals its source in table 1, and the two tables' "1 part" values are
    both on the board.
13. The ringed cell equals the keyed answer (`numbersIn(keyed)`, in the row's unit), or the scene hands back:
    the lesson writes that value at `reached` and its later beats reach the key.
14. The check is last: one badge per filled column, each equal to the same rate (direct) or product (inverse),
    then a tick.
15. Every number said is on the board, a given, or a unit fact; no forbidden word (wrong, incorrect, failed,
    fail, error).
16. At most two turns. The right choice evaluates to that frame's result. A one-sided choice must really break
    the table: the checker writes the broken cell and confirms that the rate (or product) badge of that column
    then differs from the others.
17. Every cell number fits its cell at 20px or more on the phone layout; arrows on one row never overlap.

## A5. Scene data

A **new board** with its own name, `ratio`, and its own scene type. Nothing is added to the bar board.

```ts
// src/lib/living/ratio/types.ts (fields only)
import type { Q } from '../build/rational';
import type { BaseFrame, SceneBase } from '../scene';
import type { StepAsk } from '../types';
import type { UnitFactId } from '../units/facts';

export type RatioKind = 'direct' | 'inverse' | 'three';      // three = two things change

export interface RatioRow {
  id: string;
  name: string;          // "pencils", "men", "kg rice"
  unit?: string;         // "₹", "ml": shown in the label, never in a cell
  count: boolean;        // whole numbers only
  said: string;          // "pencils", "rupees": for the voice
}
export interface RatioCol {
  id: string;
  head: string;          // "we know", "one", "1 man alone", "Yellow", "we want"
  role: 'know' | 'one' | 'step' | 'want';
  part?: boolean;        // a column below one ("½ minute")
}
export interface RatioCell { row: string; col: string; value: Q; caption?: string }   // caption: "1 dozen"
export interface RatioArrow {
  id: string;
  row: string;
  from: string;          // col id
  to: string;
  op: '×' | '÷';
  factor: Q;
  twin: string;          // the arrow on the other row
}
export interface RatioTable {
  id: string;
  title?: string;        // "Sameer : Tina = 2 : 3"
  kind: RatioKind;
  rows: RatioRow[];
  cols: RatioCol[];
  cells: RatioCell[];    // final values; the frames reveal them
  arrows: RatioArrow[];
  same?: Array<{ row: string; col: string }>;   // "=" marks (three-row tables)
}

/** Board refs: 'cell:<table>:<row>:<col>', 'arrow:<id>', 'badge:<table>:<col>', 'strip:<table>', 'chip', 'note'. */
export type RatioRef = string;

export interface RatioChip { fact: UnitFactId; text: string; into: RatioRef }     // "1 dozen = 12"
export interface RatioNote { text: string; from?: RatioRef[] }                    // "18 ÷ 12"
export interface RatioWrite { at: RatioRef; value?: Q; text: string; from?: RatioRef[] }

export interface RatioAsk extends StepAsk {
  /** By choice index: the arrow the child's choice would draw instead; the board shows its broken badge. */
  lopsided?: Record<number, { arrow: string; op: '×' | '÷' }>;
}

export interface RatioFrame extends BaseFrame {
  show?: RatioRef[];                 // tables, rows, columns appearing
  chip?: RatioChip;
  note?: RatioNote;
  write?: RatioWrite[];              // cells, "?" in the want cell, the product strip
  arrows?: string[];                 // drawn now (twins drawn together, the twin 120 ms later)
  carry?: { from: RatioRef; to: RatioRef };   // a bridge copy flies to table 2
  focus?: string;                    // table id the camera frames (phone bridge)
  badges?: Array<{ at: RatioRef; value: Q; text: string }>;   // rate or product under a column
  ledger?: string;
  ring?: RatioRef;
  tick?: boolean;
  ask?: RatioAsk;
}

export interface RatioScene extends SceneBase {
  board: 'ratio';
  tables: RatioTable[];              // one, or two for a bridge
  givens: number[];
  answer: { at: RatioRef; value: Q };
  lines: Array<{ kind?: 'solve' | 'check'; frames: RatioFrame[] }>;
}
```

Step kinds (one per frame, as the voice says it): `show` (outline, rows, known column), `chip` (unit fact into a
cell), `want` (want column with "?"), `note` + `arrows` (to one, or onward), `factor` (a note that finds an
arrow's factor, then the arrows), `cellNote` (a ± b writes a cell), `product` (inverse strip), `carry` (bridge),
`ring`, `check` (badges, tick).

Builders, one small recipe each (`src/lib/living/ratio/build.ts`): `oneThenMany`, `howManyFit`, `partOfOne`,
`knownShare`, `threeWays`, `bridge`, `inverse`, `twoChanges`. Each returns null on anything untidy, as the bar
recipes do.

## A6. Narration

Warm, plain, British spelling, one or two short sentences per step. Two phrasings per move, chosen by a hash of
the question id (as the bar board does). Numbers spoken by `toSpeech`. Money: "27 rupees", "1 rupee 50 paise",
"30 paise". Decimals elsewhere: "4.8 litres" said "four point eight litres".

| Step | Template A | Template B |
|---|---|---|
| show (direct) | "Here is what we know: {B} {top} {verb} {A} {bottom}." | "Let's put it in a table. {B} {top}, {A} {bottom}." |
| show (inverse) | "{x} {top} finish the work in {y} {bottom}. We want the {bottom} for {c} {top}." | |
| chip | "A {fact} is {n}, so {old} is {B} {top}." | "First the same units: {old} is {B} {top}." |
| want | "We want {n} {top}." (when a number appears twice: "Careful: this {n} is {top}, not {bottom}.") | |
| to one (direct) | "Let's find one first. Divide both rows by {B}." / "One {top-one} {verb} {A} ÷ {B}: {U} {bottom}." | "Share {A} {bottom} over {B} {top}. That is {U} for one." |
| to one (inverse) | "One {top-one} alone must do the work of all {x}, so it takes {x} times as long: {x} × {y} is {P} {bottom}." | |
| other way round | "Fewer {top}, more {bottom}. These two go the other way round." | "More {top} share the work, so it takes fewer {bottom}." |
| product strip | "That is the whole job: {P} {bottom} of work. It never changes." | |
| onward (direct) | "Now multiply both rows by {n}." / "{n} {top} {verb} {n} × {U}: {V} {bottom}." | "{n} lots of {U} make {V}." |
| factor found | "How many {U}s are in {C}? {C} ÷ {U} is {k}. So we need {k} times as many." | |
| onward (inverse) | "Now {c} {top} share those {P} {bottom}: {P} ÷ {c} is {d}." | |
| ring | "So {n} {top} {verb} {V} {bottom}." | "That's our answer: {V} {bottom}." |
| carry (bridge) | "{Name} has {Y} in both ratios. Let's carry {Y} across." | |
| check (direct) | "Check: in every column one {top-one} {verb} {U}." | "Check: {V} shared by {n} is {U} too. Every column agrees." |
| check (inverse) | "Check: {top} times {bottom} is {P} in every column. The work did not change." | |
| hand back | "So {V}. Now let's finish the question." | |

Kind lines after a missed turn: "Let's look at what that does to one {top-one}." / "Look: the price of one is not the
same any more. Let's divide instead."

### Full narration 1: `EXT_G5_FP_2017_031` (direct, with a chip; key Rs.27)

Intro (the lesson's own beats 0 to 1): the story, and "how many pencils are in a dozen?". The scene starts at the
beat that writes "1 dozen = 12 pencils" and replaces the lesson's beats up to its answer.

| # | Board | Says |
|---|---|---|
| 1 | table outline; know column: "1 dozen" over "18" | "A dozen pencils cost 18 rupees. Let's put it in a table." |
| 2 | chip "1 dozen = 12" flies into the top cell; "12" with the caption "1 dozen" | "A dozen is 12, so 12 pencils cost 18 rupees." |
| 3 | want column: "18" over "?" | "We want 18 pencils. Careful: this 18 is pencils, not rupees." |
| 4 | **turn**: "How do we get from 12 pencils to 1 pencil?" (÷ 12 / × 12 / − 11); then arrows ÷ 12 on both rows; note `18 ÷ 12` drops in: "1.50"; ledger `18 ÷ 12 = 1.50` | "Let's find one first. Divide both rows by 12. One pencil costs 18 ÷ 12: 1 rupee 50 paise." |
| 5 | **turn**: "Which sum gives 18 pencils?" (18 × 1.50 / 18 ÷ 1.50 / 18 + 1.50); arrows × 18; note `18 × 1.50` → "27"; ledger | "Now multiply both rows by 18. 18 pencils cost 18 × 1.50: 27 rupees." |
| 6 | ring 27 | "So 18 pencils cost 27 rupees." |
| ✓ | badges "1.50 each" under all three columns; ledger `27 ÷ 18 = 1.50`, tick | "Check: in every column one pencil costs 1 rupee 50 paise. 27 shared by 18 is 1.50 too." |

If the child picks × 12 at frame 4: the bottom cell of "one" shows 216 and its badge "216 each" sits beside "1.50
each" under the know column. "Look: one pencil can't cost more than 12 pencils. Let's divide instead."

### Full narration 2: `EXT_G5_FP_2017_008` (inverse; key 320 hours)

Intro: the lesson's beats 0 to 2 (the story; "more time or less?"; "our answer must be bigger than 40").

| # | Board | Says |
|---|---|---|
| 1 | rows "men", "hours"; know 72 over 40; want 9 over "?" | "72 men finish the work in 40 hours. We want the hours for 9 men." |
| 2 | hint line "fewer men → more hours" between the columns | "Fewer men, more hours. These two go the other way round." |
| 3 | **turn**: "How long would 1 man alone take?" (40 × 72 / 40 ÷ 72); middle column "1 man alone"; arrows men ÷ 72 (topic colour), hours × 72 (action colour); note `72 × 40` → "2880"; ledger | "One man alone must do the work of all 72, so he takes 72 times as long: 72 × 40 is 2880 hours." |
| 4 | product strip: "men × hours = 2880" | "That is the whole job: 2880 hours of work. It never changes." |
| 5 | **turn**: "What do we do with the 2880?" (2880 ÷ 9 / 2880 × 9); arrows men × 9, hours ÷ 9; note `2880 ÷ 9` → "320"; ledger | "Now 9 men share those 2880 hours: 2880 ÷ 9 is 320." |
| 6 | ring 320 | "So 9 men take 320 hours. That is more than 40, just as we thought." |
| ✓ | badges "2880" under each column; ledger `9 × 320 = 2880`, tick | "Check: men times hours is 2880 in every column. The work did not change." |

The lesson's closing beats (the shortcut 72 ÷ 9 = 8, the trap) are not played: the scene ends on the key. Missed
turn at 3: "One man has far more to do than 72 men, so he needs more time, not less."

### Full narration 3: `AIGEN_grade5_29c81b6d-a4f6-47b3-930f-76d2073ba15e` (bridge; key 18)

Intro: the lesson's beats 0 to 2 (the story; "Sameer is in both ratios"; "which ratio do we start with?").

| # | Board | Says |
|---|---|---|
| 1 | table 1 "Sameer : Tina = 2 : 3"; rows "parts", "packets"; column Tina: 3 over 45 | "Start where we know a real number. Tina has 3 parts, and they are 45 packets." |
| 2 | arrows ÷ 3 on both rows; note `45 ÷ 3` → "15" in "1 part"; ledger | "Divide both rows by 3. One part is 45 ÷ 3: 15 packets." |
| 3 | column Sameer: 2 over ?; arrows × 2; note `2 × 15` → "30"; ledger | "Sameer has 2 of these parts. 2 × 15 is 30." |
| 4 | table 2 "Riya : Sameer = 3 : 5" appears; a copy of 30 flies into its Sameer column (5 parts); camera glides down on a phone | "Sameer has 30 in both ratios. Let's carry 30 across." |
| 5 | **turn**: "What is one part in this ratio?" (30 ÷ 5 / 30 ÷ 2); arrows ÷ 5; note `30 ÷ 5` → "6"; ledger | "Here Sameer is 5 parts. One part is 30 ÷ 5: 6. A different size from before!" |
| 6 | column Riya: 3 over ?; arrows × 3; note `3 × 6` → "18"; ledger; ring | "Riya has 3 parts. 3 × 6 is 18. Riya collected 18 packets." |
| ✓ | badges: table 1 "15 a part" × 3, table 2 "6 a part" × 3; tick | "Check: each table keeps its own part size. 15 in the first, 6 in the second." |

Missed turn at 5 (30 ÷ 2): the ÷ 2 arrow is drawn in the retry colour and table 2's "1 part" shows 15; the parts
row under Sameer still reads 5, so 5 parts of 15 would be 75, not 30, and the rate badges disagree. "Sameer is 5
parts in this ratio, not 2."

## A7. Motion

Timings from SPEC 4.1 (and the prototype's slower set if that becomes the default).

| Step | What moves | Reduced motion |
|---|---|---|
| show | table outline draws as a pen stroke (350 ms), row labels and known cells fade in (250 ms) | everything appears at once |
| chip | chip is born (550 ms), glides into its cell (450 ms); the old words shrink into the caption | chip appears beside the cell; the cell shows the new number and caption |
| want | want column outline draws; "?" fades in | appears |
| note | note built from copies of its sources (ghost-fly 500 ms), held 1.4 s, then drops into the cell (birth 550 ms) | note appears above the cell and stays there; the cell shows its number |
| arrows | top arrow drawn like a pen (350 ms), its factor fades in at the top; the twin 120 ms later | both arrows drawn complete |
| product strip | slides up from under the table (450 ms) | appears |
| carry | a copy flies from table 1 to table 2 (ghost-fly 500 ms); on a phone the camera then glides (600 ms) | the copy appears in table 2; the camera jumps |
| ring | answer ring (600 ms, then a 300 ms pulse) | ring drawn, no pulse |
| check | badges are born one per column, 120 ms apart; tick | all badges and the tick at once |
| lopsided | the wrong arrow is drawn, the broken cell and badge appear in the retry colour, held 1.2 s, then undone (dissolve 300 ms) | shown and removed without motion |

At most 8 things new at once (SPEC 4.2): a four-column check splits its badges into two moves only if a bridge
has more than 8.

## A8. Two looks

Colours are roles only; the surface is light (`canvas` behind, `card` for the table).

| Element | Notebook look (now) | Adventure look (later) |
|---|---|---|
| Table | ruled grid in `line` on `card`, like a page of squared notebook; row labels in `ink`, handwritten-style heads | the same grid drawn as a market-stall price board: `card` panel, `line` frame, a soft `soft` header strip |
| Known cells | `ink` | `ink` |
| "one" column | a `highlight` band behind it | a `highlight` band, with a small star badge in `star` |
| × arrows | `action` | `action` |
| ÷ arrows | topic colour | topic colour |
| "?" and the ring | "?" in `action`, ring in `success` | same |
| Chip, hint line | `hint` on `soft` | `hint` on `soft`, chip shaped as a ticket |
| Product strip and badges | `line` frame, badges in `success` after the tick | same |
| Lopsided cell | `retry` | `retry` |

The look changes frames and textures only, never geometry, so every "fits" the checks proved still holds.

## A9. Reuse, size and files

| Reused | From |
|---|---|
| Exact arithmetic | `src/lib/living/build/rational.ts` |
| `num`, `withUnit`, `evalExpr`, `ledgerValue`, `numbersOf`, `ratOf` | `src/lib/living/bar/arith.ts` |
| `assembleLesson`, `numbersIn`, `keyedIs`, `answeredAt`, `writesOf` | `src/lib/living/lessonParts.ts` |
| Lesson reading (`mathsLines`, `storyText`, `givensBefore`, `startFor`) | private in `src/lib/living/bar/fromLesson.ts`: copy now, lift into a shared module in the next cleanup (open question 8) |
| Stage room, type steps, ledger columns | `src/components/living/tape/room.ts` (`useStageRoom`, `WORK_TYPE`, `fitType`, `ledgerBlock`, `workWidth`) |
| Stage layout pattern (band or side column) | `src/components/living/bar/stageLayout.ts` |
| Turn placement and one-sided choices | the bar recipes' `turn` and `lop` pattern |

New:

| File | What | Size |
|---|---|---|
| `src/lib/living/units/facts.ts` | the fixed unit table (shared with part B): ladders, count facts, spoken names | S |
| `src/lib/living/ratio/types.ts` | scene types above | S |
| `src/lib/living/ratio/fromLesson.ts` | the eight readers, splicing, `whyNotRatio` | M to L |
| `src/lib/living/ratio/build.ts` | the eight recipes | L |
| `src/lib/living/ratio/checks.ts` | `ratioProblems` | M |
| `src/lib/living/ratio/board.ts` | phone geometry (cells, arrows, fits) and `ratioBoardAt` | M |
| `src/lib/living/ratio/index.ts` | `ratioLogic` for `BOARDS` | S |
| `src/components/living/ratio/RatioBoard.tsx` | the view | M to L |
| `src/components/living/ratio/stageLayout.ts` | stage sizes | M |
| `src/lib/__tests__/livingRatio.test.ts` | runs every Grade 5 question, `ratioProblems` on each, floor 32 | M |
| one line in `BOARDS` (after `barLogic`), one in `BOARD_VIEWS` | | S |

`nodes`: `gr5_variation` (add `gr5_percentage` only if the lead approves A10).

## A10. Expected coverage

**How I counted.** A throwaway script (not committed) loaded every Grade 5 question and its lesson through the
census loader (`scripts/living/census.ts`, the same `teachFor` and `livingLessonFor` calls), kept the questions no
board serves, and applied the reading rules of A2 to the real lesson lines with exact fractions, including the
guards and the hand-back test (the lesson must not answer before the scene's last line and must have beats
after it). It does not lay out the table, so a few may still be refused for width (none of the served numbers is
wider than "32,400", so I expect none).

| Census group | Unserved | Served | How |
|---|---:|---:|---|
| Unitary method (direct) | 28 | 21 | one then many 10, how many fit 4, part of one 1, known share 3, two things change 2, inverse 1 |
| Three people in a ratio, or two ratios joined | 7 | 5 | bridge 3, three ways 2 (hand back) |
| Inverse variation | 7 | 6 | inverse 5, two things change 1 |
| Key "None of these" | 1 | 0 | |
| A ratio that changes after more is added | 2 | 0 | |
| Other ratio questions | 1 | 0 | |
| **Total** | **46** | **32** | 28 on the key, 4 hand back |

`gr5_variation` goes from 61 to **93 of 107 (87%)**. The census's likely figure was 96 (90%); the difference is
the census's assumption that the bar board takes the ratio-change and "other" questions (3). The ceiling for the
topic with every family built is about 96 to 99: the rest are one-off puzzles.

**Gallery** (`/dev/living/boards?q=…`):
`EXT_G5_FP_2017_031`, `EXT_G5_FP_2016_017`, `EXT_G5_FP_2016_034`, `EXT_G5_FP_2025_003`, `EXT_G5_WS_B3_021`,
`AIGEN_grade5_c8f3a7cb-530e-4e77-9630-f3e546143d59`, `AIGEN_grade5_29c81b6d-a4f6-47b3-930f-76d2073ba15e`,
`EXT_G5_FP_2017_008`, `EXT_G5_FP_2023_014`, `EXT_G5_FP_2019_009`.

### The percentage total-cost questions (61, held by the same decision): not designed here

"Siya buys 6 pencils at Rs.3 each. What is the total cost?" and "… pays Rs.65. How much change?" The table serves
them truthfully as **price of one, price of many**: a two-column table (one ↔ ₹3, six ↔ ?) with one × 6 arrow
pair, the check badge "₹3 each" in both columns. The price of one is given, so there is no "÷ to one" step.

Counted with the same script: **61 of 61** read cleanly. 24 end on the total (`6 × 3 = 18`, or the lesson's split
`10 × 7 = 70`, `5 × 7 = 35`, `70 + 35 = 105`); 37 ring the total and hand back to the lesson's own `65 − 40 = 25`
for the change.

**Recommendation:** serve them, after the lead signs off on reversing the decision, as a small ninth recipe
(`oneToMany`) once the table is live. It is cheap (S) and lifts `gr5_percentage` from 149 to 210 of 231 (91%). The
scene is short (four frames), so its value is a clear picture of "× n on both rows", not a long lesson.

---

# Part B: the unit ladder (`board: 'ladder'`)

## B1. What the child sees

**The idea.** A ladder of units for one family, big at the top and small at the bottom: km, m, cm, mm; kg, g;
litre, ml; hours, minutes, seconds. On each step, written once: "↓ × 1000" on the right and "↑ ÷ 1000" on the
left (× 100, × 10; × 60 for time). The quantity is a **token** (a rounded pill with its number) standing on its
rung. Going **down** a step it slides down and its number is multiplied; going **up** it slides up and is
divided. The voice says the one idea: "smaller units, more of them".

- **The grouping strip** (the concrete twin, SPEC principle 2) under the ladder: the amount in the small unit
  drawn as a tape, cut into blocks of one big unit. "1400 cm" becomes 14 blocks of "100 cm". This is exactly what
  the lessons say ("we count how many lots of 100 are in 1400"). Long runs are drawn short like the bar board (3
  blocks, a gap with "10 more", the last block) with a count chip "14 lots of 100 cm". For 40 mm the blocks show
  their 10 tiny ruler ticks.
- **Mixed units** (3 m 60 cm) are two tokens on two rungs. The big one steps down, then the two **join** into
  one token (360 cm). Splitting (1895 mm → 189 cm 5 mm) is the reverse: designed, not needed by the questions
  served now.
- **Containers** ("how many glasses of 300 ml in 20 litres"): after the step down, the strip becomes the drum's
  millilitres cut into glasses. Glasses that fit are shaded; what is left over is a hatched sliver labelled
  "200 ml left"; the next glass is a dashed ghost sticking out past the end, "needs 20100 ml". When the lesson
  works per litre ("250 × 4 = 1000"), the strip is cut into litres, the first litre opens into 4 glasses, and a
  unit card "1 litre fills 4 glasses" copies its 4 into every litre.
- **The check** sends the token back the other way to where it started (the lessons all check this way).

Numbers on the token, step labels, strip labels and ledger are 20px or more on a phone.

### Phone stage (about 340 × 300): `VAR2_EXT_G5_WS_B3_006_04`, convert 1400 cm to m

```
┌────────────────────────────────────────────┐ 340
│  km ━━┓                ┌────────────────┐  │
│       ┃ ↑÷1000 ↓×1000  │ 1 m = 100 cm   │  │ fact card (hint)
│  m  ━━╋━━ ( 14 )       └────────────────┘  │ token arrives
│       ┃ ↑÷100  ↓×100    1400 ÷ 100         │ working note
│  cm ━━╋━━ (1400)◌                          │ start ghost
│       ┃ ↑÷10   ↓×10                        │
│  mm ━━┛                                    │
│ ▕100▕100▕100▕··· 10 more ···▕100▏  1400 cm │ grouping strip
│            14 lots of 100 cm               │
│  1400 ÷ 100 = 14      ┌──────────────┐     │ ledger, answer card
│                       │1400 cm = 14 m│     │
│                       └──────────────┘     │
└────────────────────────────────────────────┘ 300
```

Heights: ladder 4 rungs at 44 = 176 (rung names 18px, tokens 22px), strip 34 + chip 20, ledger and card 44. About
280. Widths: rung names 40, rail 16, step labels 120, token 70. The rungs not used by the question are drawn in
`line` at 60% so the child still sees the whole family.

### Phone stage: containers, `VAR2_EXT_G5_WS_B2_026_02`, 20 litres into 300 ml glasses

```
┌────────────────────────────────────────────┐
│  litre ━━┓ ( 20 )◌        1 glass = 300 ml │ chip
│          ┃ ↑÷1000 ↓×1000                   │
│  ml    ━━┛ (20000)                         │
│  ┌─────────────────────────────────────┐   │
│  │▕▓▓▕▓▓▕▓▓▕·· 62 more ··▕▓▓▕░▏ ┆ ┆      │   │ glasses, leftover, ghost
│  └─────────────────────────────────────┘   │
│    66 glasses              200 ml left     │
│                  ghost: needs 20100 ml     │
│  20 × 1000 = 20000                         │
│  300 × 66 = 19800                          │
│  300 × 66 + 200 = 20000 ✓                  │
└────────────────────────────────────────────┘
```

The leftover is drawn short with a break mark (its true width is 1% of the strip, too thin to read) and labelled;
the checks allow a declared short part, as the bar board's `drawn` does.

### Tablet stage (about 600 × 400)

```
┌──────────────────────────────────────────────────────────────────┐ 600
│   km ━━━┓                                ┌─────────────────┐      │
│         ┃  ↑ ÷ 1000   ↓ × 1000           │  1 m = 100 cm   │      │
│   m  ━━━╋━━━  ( 14 )                     └─────────────────┘      │
│         ┃  ↑ ÷ 100    ↓ × 100              1400 ÷ 100             │
│   cm ━━━╋━━━  (1400) ◌                                            │
│         ┃  ↑ ÷ 10     ↓ × 10                                      │
│   mm ━━━┛                                                         │
│   ▕ 100 ▕ 100 ▕ 100 ▕ 100 ▕ 100 ▕ ··· 8 more ··· ▕ 100 ▏ 1400 cm  │
│                       14 lots of 100 cm                           │
│   1400 ÷ 100 = 14                 14 × 100 = 1400 ✓               │
└──────────────────────────────────────────────────────────────────┘ 400
```

Rung names 26px, tokens 30px, step labels 24px; the strip shows up to 12 blocks before it is drawn short.

### Laptop stage (about 830 × 530)

Ladder on the left, the strip (or the containers' glasses) to its right at full width, the working in a side
column from 820px, as the bar board does.

```
┌───────────────────────────────────────────────────────────┬──────────────────┐ 830
│  litre ━━━┓ ( 20 ) ◌                                      │ 1 glass = 300 ml │
│           ┃  ↑ ÷ 1000   ↓ × 1000                          │                  │
│  ml    ━━━┛ (20000)                                       │ 20 × 1000 = 20000│
│                                                           │ 300 × 66 = 19800 │
│  ▕▓▓▓▕▓▓▓▕▓▓▓▕▓▓▓▕▓▓▓▕··· 60 more ···▕▓▓▓▕░░▏ ┆   ┆        │ 20000 =          │
│   66 full glasses                    200 ml left  ghost    │  300 × 66 + 200 ✓│
└───────────────────────────────────────────────────────────┴──────────────────┘ 530
```

Root element `data-board-fit="stage"`, sized from `--board-w` and `--board-h`.

## B2. The shapes it serves

Counts are of the 48 unserved `gr5_measurement` questions.

| Shape | Census group | Count | Example (id, text) | Moves | Final line |
|---|---|---:|---|---|---|
| One step up the ladder (÷) | Convert between units | 12 | `VAR2_EXT_G5_WS_B2_026_04` "Convert 40 mm to cm." | token on mm; fact card "1 cm = 10 mm"; turn (bigger or smaller?); strip cut into lots of 10; up one step: `40 ÷ 10 = 4`; card "40 mm = 4 cm"; check down: `4 × 10 = 40` | ring 4 (cm) |
| One step down the ladder (×) | (none unserved now) | 0 | (`a × 1000` in the containers and preludes) | the same, down | |
| Two steps (km to cm, hours to seconds) | (none unserved now) | 0 | | two frames, one rung each; never one jump | |
| Containers, glasses per litre (exact) | How many containers | 9 | `VAR2_EXT_G5_WS_B6_006_04_p2b` "A bucket holds 20 litres. How many glasses of 250 ml?" | down: `20 × 1000 = 20000`; strip of 20 litres (drawn short); the first litre opens: `250 × 4 = 1000`, card "1 litre fills 4 glasses"; copies; `20 × 4 = 80`; check `80 × 250 = 20000` | ring 80 glasses |
| Containers, share the millilitres (exact) | How many containers | 1 | `VAR2_EXT_G5_WS_B6_005_02` "15 litres … glasses of 300 ml" | down: 15000 ml; note `15000 ÷ 300 = 150 ÷ 3` (two zeros struck from both, as the lesson does); `150 ÷ 3 = 50`; strip of 50 glasses; check `50 × 300 = 15000` | ring 50 |
| Containers, with some left over | How many containers | 5 | `VAR2_EXT_G5_WS_B2_026_02` "A drum holds 20 litres. How many glasses of 300 ml?" | down: 20000; note `20000 ÷ 300 = 200 ÷ 3`; `3 × 66 = 198`; glasses fill: `300 × 66 = 19800`; leftover 200; turn (66 or 67?); ghost `300 × 67 = 20100`, more than 20000 | ring 66; check `300 × 66 + 200 = 20000` |
| Prelude: one change of unit, then the lesson | Measurement puzzles | 4 | `G5A_MEASUREMENT_010` "6 planks, each 2 m … pieces 35 cm" | token 2 on m; down one step: `2 × 100 = 200` cm; ring 200 cm; the lesson's beats carry on (35 × 5, waste, 6 × 5) | hand back at `2 × 100 = 200` |
| Prelude: mixed units joined, then the lesson | Measurement puzzles; Clock times | 2 | `G5A_MEASUREMENT_005` "A bottle full of juice weighs 1 kg 350 g …" | tokens 1 (kg) and 350 (g); 1 steps down to 1000 g; join: `1000 + 350 = 1350`; ring; the lesson carries on | hand back at `1000 + 350 = 1350` |
| Stories whose only difficulty is a unit change before an ordinary sum | (served by the bar board's "bags" recipe today, 31) | 0 new | | | |
| **Total** | | **33** | 27 on the key (the held 27), 6 hand back | | |

The four one-change preludes: `G5A_MEASUREMENT_002` (`25 × 10 = 250` mm), `010` (`2 × 100 = 200` cm), `011` (two
tokens on one ladder: `80 ÷ 10 = 8` and `50 ÷ 10 = 5`), `014` (`36 × 100 = 3600` cm). The two joins: `001`
(`300 + 60 = 360` cm, in the census's clock group but a log-cutting story) and `005`.

There are no mixed-unit addition or subtraction questions left unserved in measurement: the 31 "n bags of a kg b
g" questions are already the bar board's. The join and split moves are designed so the ladder can take such
questions in other chapters later.

### How the generator reads a lesson

| Shape | Lines it needs | Where the values come from | Guards |
|---|---|---|---|
| Convert | question `Convert N u1 to u2.`; first maths line `N ÷ f = M` (up) or `N × f = M` (down); usually a check line `M × f = N` | u1, u2 from the question (`mm`, `cm`, `m`, `km`, `g`, `kg`, `ml`, `litre`, and spelled-out names); f from the fixed table, product of the rung steps between them | f in the table; M = N ÷ f (or × f) exactly; keyed M (the key has no unit, "4": the unit comes from the question) |
| Containers | question "holds L litres … glasses of g ml each"; first line `L × 1000 = X`; then one route: per litre `g × k = 1000` and `L × k = n`; or cancel `X ÷ g = a ÷ b`, `a ÷ b = n`; or left over `X = g × q + r` (with `300 × q = …` and `300 × (q + 1) = Y`, `Y > X` lines) | L, g from the question; the route from the lesson's own lines, so the scene teaches the lesson's way | n (or q) = ⌊X ÷ g⌋; 0 ≤ r < g; keyed n |
| Prelude, one change | the lesson's **first** maths line is `a × f = b` or `a ÷ f = b`, f in {10, 100, 1000}, and the story names two units whose rung factor is f | a and its unit from the story ("2 m") | the lesson does not answer at that beat and has beats after it |
| Prelude, join | the first maths line is `a·f + c = b` (written `300 + 60 = 360`, `1000 + 350 = 1350`) and the question has the mixed amount "a u1 c u2" | both parts from the question | c < f; same |

## B3. The shapes it refuses (15 of the 48)

| Refused | Count | Ids | Why |
|---|---:|---|---|
| Clock arithmetic, a.m. and p.m., time zones, watches that gain | 5 | `G5A_MEASUREMENT_006`, `007`, `017`, `021`, `008` | The board never does clock arithmetic (the journey board's rule too). The hour/minute steps inside them come after reasoning about the clock |
| Calendars, doses, strikes of a clock | 3 | `019`, `022`, `016` | Counting days or gaps, not a change of unit |
| A candle that burns by lots | 1 | `013` | The ratio table could draw its "3 mm every 5 minutes" by a factor (× 60), but the answer is a clock time and the route is "lots of", the factor route (A3). Later |
| Posts round a boundary, a leaking drum, two weighings, working backwards, a scale model, a book's thickness | 6 | `003`, `004`, `009`, `012`, `015`, `020` | One-off puzzles. Where a unit change happens it is not the lesson's first line, so a ladder scene would interrupt the reasoning |
| **Total** | **15** | | |

Also refused by rule: a unit the fixed table does not know (tonnes, quintals, miles, feet, inches); a step that
gives a recurring decimal; more than two tokens on a ladder; a conversion that is not the lesson's first maths
line (for preludes); a key that is a clock time or "None of these".

## B4. Truth rules (`ladderProblems(scene)`)

1. The ladder's family and rungs come from `src/lib/living/units/facts.ts`; rungs run big to small; every step's
   written factor equals the table's factor between those two rungs.
2. A token on rung u with value v is the quantity v u. One move takes a token exactly one rung: down multiplies by
   that step's factor, up divides, exactly.
3. The quantity never changes: v × (rung size in the family's smallest unit) is the same before and after every
   move (exact).
4. The check moves the result back to the start rung and gets the starting value.
5. Join: the tokens are on rungs of the same family; each is moved to the smaller rung first; the joined value is
   their exact sum. Split: whole = big × f + small, with 0 ≤ small < f.
6. Grouping strip: block size × block count = the amount in the small unit; the count equals the converted value;
   a run drawn short stands for exactly its hidden blocks.
7. Fill strip: glasses × glass size + leftover = the whole, exactly; 0 ≤ leftover < glass size; the ghost glass
   would need glass size × (glasses + 1), which is more than the whole; per litre: glasses per litre × glass size
   = 1000 and total = litres × glasses per litre.
8. Every value is exact with at most 3 decimal places. Nothing is rounded (no served lesson rounds; a lesson that
   did would be refused, not bent).
9. Every working note evaluates exactly to what it becomes; every ledger line is a true sum that records a move.
10. The ringed token or card equals the keyed answer in the question's unit, or the scene hands back to the lesson
    at the line that writes the same value.
11. Before any working, only givens and unit facts are written; every number said is on the board, a given or a
    unit fact; no forbidden word.
12. At most two turns; a one-sided choice really breaks the picture (the 67th glass sticks out past the strip;
    "bigger" sends the token's number the wrong way and the strip's block count disagrees).
13. Numbers fit at 20px or more on the phone layout; the strip's parts are at least as wide as the tape primitive
    allows (`MIN_PART_PX`), except declared short parts with a break mark.

## B5. Scene data

A **new board** with its own name, `ladder`.

```ts
// src/lib/living/units/facts.ts (shared with part A; fields only)
export type Family = 'length' | 'mass' | 'capacity' | 'time';
export type UnitId = 'km' | 'm' | 'cm' | 'mm' | 'kg' | 'g' | 'l' | 'ml' | 'h' | 'min' | 's';
export interface Rung { unit: UnitId; short: string; said: string; saidOne: string }   // "cm", "centimetres", "centimetre"
export interface Ladder { family: Family; rungs: Rung[]; steps: number[] }            // steps[i]: rungs[i] = steps[i] × rungs[i+1]
export const LADDERS: Record<Family, Ladder>;   // length 1000,100,10; mass 1000; capacity 1000; time 60,60
export type UnitFactId = 'dozen' | 'gross' | 'week' | 'day' | 'minute' | 'hour' | 'decalitre' | 'litre' | 'kilogram' | 'kilometre' | 'metre' | 'centimetre';
export const UNIT_FACTS: Record<UnitFactId, { text: string; factor: number; said: string }>;  // "1 dozen = 12"

// src/lib/living/ladder/types.ts (fields only)
import type { Q } from '../build/rational';
import type { BaseFrame, SceneBase } from '../scene';
import type { StepAsk } from '../types';
import type { Family, UnitId } from '../units/facts';

export interface LadderToken { id: string; rung: UnitId; value: Q }
export interface GroupStrip {             // the concrete twin of a conversion
  whole: Q;                               // in the small unit
  unit: UnitId;
  block: Q;                               // one big unit, in the small unit (100)
  count: number;                          // blocks
  short?: boolean;                        // drawn as three, a gap, the last
}
export interface FillStrip {              // containers
  whole: Q;                               // ml
  glass: Q;                               // ml
  glassName: string;                      // "glass"
  route: 'perLitre' | 'share' | 'leftover';
  glasses: number;
  left: Q;
  perLitre?: number;                      // glasses in one litre
}
export type LadderRef = string;           // 'token:<id>', 'step:<i>', 'strip', 'glass:<i>', 'left', 'ghost', 'card', 'fact'
export interface LadderWrite { at: LadderRef; value?: Q; text: string; from?: LadderRef[] }
export interface LadderAsk extends StepAsk { lopsided?: Record<number, { ghost?: boolean; token?: { id: string; value: Q } }> }

export interface LadderFrame extends BaseFrame {
  show?: LadderRef[];                     // the ladder, the fact card, the strip
  fact?: { text: string; step: number };  // "1 m = 100 cm", lights that step
  place?: LadderToken[];
  move?: { token: string; to: UnitId; op: '×' | '÷'; factor: Q; value: Q };   // one rung only
  join?: { tokens: string[]; into: LadderToken };
  split?: { token: string; into: LadderToken[] };
  group?: boolean;                        // grouping strip: cut into blocks
  fill?: { glasses?: number; open?: boolean; left?: boolean; ghost?: boolean };
  note?: { text: string; from?: LadderRef[] };
  card?: { text: string; value: Q };      // "1 litre fills 4 glasses", "1400 cm = 14 m"
  write?: LadderWrite[];
  ledger?: string;
  ring?: LadderRef;
  tick?: boolean;
  ask?: LadderAsk;
}

export interface LadderScene extends SceneBase {
  board: 'ladder';
  family: Family;
  rungs: UnitId[];                        // the rungs drawn (the whole family)
  group?: GroupStrip;
  fill?: FillStrip;
  givens: number[];
  answer: { at: LadderRef; value: Q; unit: UnitId | 'glasses' };
  lines: Array<{ kind?: 'solve' | 'check'; frames: LadderFrame[] }>;
}
```

Step kinds: `show`, `fact`, `place`, `move` (down or up one rung), `group` (strip cut into blocks), `join`, `split`,
`fill` (glasses, open a litre, leftover, ghost), `note`, `card`, `ring`, `check` (token back, tick).

Recipes (`src/lib/living/ladder/build.ts`): `convert`, `containers` (three routes), `prelude` (one change or join).

## B6. Narration

| Step | Template A | Template B |
|---|---|---|
| show | "Here is the {family} ladder. Big units at the top, small ones at the bottom." | "Each step down, the units get smaller, and we need more of them." |
| place | "Our {v} is on the {said} step." | "We start with {v} {said}." |
| fact | "1 {big} is {f} {small}. Going down a step we multiply by {f}; going up we divide by {f}." | |
| turn (direction) | "{Big} are bigger. Will the number of {big} be bigger or smaller than {v}?" | |
| group | "Every {f} {small} make 1 {big-one}, so we count the lots of {f} in {v}." | |
| move up | "Up one step: {v} ÷ {f} is {w}." | "{v} {small} make {w} lots of {f}: {w} {big}." |
| move down | "Down one step: {v} × {f} is {w}." | "1 {big-one} is {f} {small}, so {v} {big} is {w} {small}." |
| join | "Now both parts are {small}. {a} and {c} make {b} {small}." | |
| fill | "Now pour the {X} millilitres into glasses of {g}." | |
| per litre | "1 litre is 1000 millilitres, and {g} × {k} is 1000. So 1 litre fills {k} glasses." | |
| count glasses | "{L} litres, {k} glasses in each: {L} × {k} is {n} glasses." | |
| share | "{X} ÷ {g} is the same as {a} ÷ {b}, which is {n}." | |
| leftover | "{q} glasses use {g} × {q} = {used} millilitres. That leaves {r}." | |
| ghost | "Another glass would need {Y} millilitres, more than the {X} we have." | |
| ring | "So {v} {small} is the same {measure} as {w} {big}." | "So we can fill {n} glasses." |
| check | "Check: back the other way, {w} × {f} is {v}, just where we started." | "Check: {q} glasses and {r} millilitres make the whole {X}." |
| hand back | "So it is {b} {small}. Now the rest of the story." | |

{measure} is "length", "weight", "amount". Spoken units are words ("centimetres"), never letters.

### Full narration 1: `VAR2_EXT_G5_WS_B3_006_04` (convert 1400 cm to m; key 14)

Intro: the lesson's beat 0 ("1400 centimetres. Same length, new unit…"). The scene starts at the beat that writes
"1 m = 100 cm" and replaces the lesson's ask and working.

| # | Board | Says |
|---|---|---|
| 1 | ladder km, m, cm, mm with step labels; token 1400 on cm | "Here is the length ladder. Big units at the top, small ones at the bottom. Our 1400 is on the centimetre step." |
| 2 | fact card "1 m = 100 cm"; the m–cm step lights | "1 metre is 100 centimetres. Going down a step we multiply by 100; going up we divide by 100." |
| 3 | **turn**: "Metres are bigger. Will the number of metres be bigger or smaller than 1400?" (smaller / bigger) | (after the choice) "Bigger units, so fewer of them." |
| 4 | grouping strip: 1400 cm cut into lots of 100 (three, "10 more", the last); chip "14 lots of 100 cm" | "Every 100 centimetres make 1 metre, so we count the lots of 100 in 1400." |
| 5 | note `1400 ÷ 100`; the token slides up to m and becomes 14; ledger | "Up one step: 1400 ÷ 100 is 14." |
| 6 | answer card "1400 cm = 14 m", ringed | "So 1400 centimetres is the same length as 14 metres." |
| ✓ | a copy of 14 slides back down to cm, becomes 1400 and lands on the start ghost; ledger `14 × 100 = 1400`, tick | "Check: back down the step, 14 × 100 is 1400, just where we started." |

Missed turn ("bigger"): the token's number on the m rung shows 140000 in the retry colour and the strip's chip reads
"14 lots", which disagrees. "A metre is a big unit. We need fewer of them, not more."

### Full narration 2: `VAR2_EXT_G5_WS_B2_026_02` (20 litres into 300 ml glasses; key 66)

Intro: the lesson's beat 0 (the story and its labels).

| # | Board | Says |
|---|---|---|
| 1 | capacity ladder litre, ml; token 20 on litre; chip "1 glass = 300 ml" | "The drum holds 20 litres. Each glass holds 300 millilitres. Two different units." |
| 2 | fact "1 litre = 1000 ml"; note `20 × 1000`; token slides down to ml: 20000; ledger | "1 litre is 1000 millilitres. Down one step: 20 × 1000 is 20000 millilitres." |
| 3 | fill strip of 20000 ml appears | "Now pour the 20000 millilitres into glasses of 300." |
| 4 | note `20000 ÷ 300 = 200 ÷ 3` (two zeros struck from each); ledger `3 × 66 = 198` | "20000 ÷ 300 is the same as 200 ÷ 3. 3 goes into 200 sixty-six times, with some left over." |
| 5 | 66 glasses shade (three, "62 more", the last); ledger `300 × 66 = 19800` | "66 glasses use 300 × 66: 19800 millilitres." |
| 6 | leftover sliver "200 ml left" | "That leaves 200 millilitres. Not enough for another glass." |
| 7 | **turn**: "How many glasses can be filled?" (66 / 67); ghost glass "needs 20100 ml" sticks out past the end; ring 66 | "Another glass would need 300 × 67, that is 20100 millilitres: more than we have. So we can fill 66 glasses." |
| ✓ | ledger `300 × 66 + 200 = 20000`, tick | "Check: 66 glasses and 200 millilitres make the whole 20000." |

Missed turn (67): the 67th glass fills in the retry colour, past the end of the strip. "Look: that glass is outside
the drum. We only have 200 millilitres for it."

### Full narration 3: `G5A_MEASUREMENT_005` (prelude: 1 kg 350 g, then hand back; key 250 g)

Intro: the lesson's beat 0 (the story). The scene replaces beat 1 ("put both weights in grams first … 1000 + 350 =
1350") and hands back to beat 2 on ("between the two weighings, what went away?").

| # | Board | Says |
|---|---|---|
| 1 | mass ladder kg, g; tokens 1 on kg and 350 on g | "The full bottle weighs 1 kilogram and 350 grams: one part on each step." |
| 2 | **turn**: "1 kilogram is how many grams?" (1000 / 100 / 10); fact "1 kg = 1000 g"; token 1 slides down: 1000; ledger `1 × 1000 = 1000` | "1 kilogram is 1000 grams. Down one step: 1 × 1000 is 1000." |
| 3 | the two tokens slide together and merge: 1350; note `1000 + 350`; ledger; ring | "Now both parts are grams. 1000 and 350 make 1350 grams." |
| ✓ | a copy of 1350 shows its split: "1350 = 1 × 1000 + 350", tick | "Check: 1350 grams is 1 kilogram, with 350 grams over. Just what the bottle weighed." |

Then the lesson's own beats: 1350 − 800 = 550, 550 × 2 = 1100, 1350 − 1100 = 250.

## B7. Motion

| Step | What moves | Reduced motion |
|---|---|---|
| show | rails and rungs draw top to bottom (pen, 350 ms); step labels fade in | all at once |
| fact | the step's two labels glow (250 ms) and the fact card is born from them (550 ms) | card appears; step labels drawn bold |
| move | the token glides one rung (450 ms; prototype 975 ms). Its number cross-fades at the halfway point, as it passes the step label, which pulses | the token appears on the new rung; a faint outline stays on the old one with a static arrow and the factor |
| group | strip cuts drawn like a pen (350 ms), blocks shade with a 60 ms stagger (at most 8 at once, then a second move) | cuts and shading at once |
| join | the tokens slide together (400 ms), the new value appears as they meet, settles (200 ms) | the joined token appears with its note above |
| fill | glasses shade left to right (stagger 60 ms, at most 8 per move); the leftover sliver is born last; the ghost glass grows out past the end as a dashed outline (550 ms) | all shown at once, ghost as a dashed outline |
| open a litre | the first litre block is cut into k glasses (pen strokes), the card is born from them, copies of k fly into the other litres (ghost-fly 500 ms) | the card and all labels appear |
| ring | ring on the token or card (600 ms + pulse) | ring, no pulse |
| check | a copy of the token glides back to the start rung and lands on the start ghost; tick | the copy appears on the start rung; tick |

The camera never moves on this board: everything fits the stage.

## B8. Two looks

| Element | Notebook look (now) | Adventure look (later) |
|---|---|---|
| Ladder | two rails in `line`, rungs in `line`, rung names in `ink`, like a ruled margin | a wooden climbing ladder: rails and rungs in `line` with a `soft` fill; the token is a small climber's badge |
| Token | `card` pill with an `action` outline, number in `ink` | same, with a `star` edge when ringed |
| ↓ × labels | `action` | `action` |
| ↑ ÷ labels | topic colour | topic colour |
| Fact card, glass chip | `hint` on `soft` | `hint` on `soft`, as a luggage tag |
| Grouping blocks | `soft` with `line` borders; the counted block `highlight` | crates in `soft` |
| Glasses | filled `action` soft tint; leftover hatched `hint`; ghost dashed `line` | glasses drawn as cups, same roles |
| Answer card and tick | `success` ring | same |
| Lopsided | `retry` | `retry` |

Light surface only. The look swaps frames and textures, never geometry.

## B9. Reuse, size and files

| Reused | From |
|---|---|
| Exact arithmetic | `src/lib/living/build/rational.ts` (`decimalText` for display) |
| The tape primitive for both strips: part boxes, elided runs, `MIN_PART_PX`, `tapeProblems` | `src/lib/living/tape/layout.ts`, `src/components/living/tape/Tape.tsx` |
| Short-drawn parts with a break mark | the bar board's `drawn` rule (`src/lib/living/bar/types.ts`, `checks.ts`) as the pattern |
| Ledger, notes, cards, stage room | `src/lib/living/bar/arith.ts`; `src/components/living/tape/room.ts` |
| Lesson cutting | `src/lib/living/lessonParts.ts` (`assembleLesson` with `reached` for the preludes) |
| How a change of unit is said and proved | `src/lib/living/journey/convert.ts` (one spoken fact and one turn per step, the check converts back) as the model |

New:

| File | What | Size |
|---|---|---|
| `src/lib/living/units/facts.ts` | shared with part A | S |
| `src/lib/living/ladder/types.ts` | scene types | S |
| `src/lib/living/ladder/fromLesson.ts` | three readers, splicing, `whyNotLadder` | M |
| `src/lib/living/ladder/build.ts` | `convert`, `containers`, `prelude` | M |
| `src/lib/living/ladder/checks.ts` | `ladderProblems` | M |
| `src/lib/living/ladder/board.ts` | phone geometry, strips via the tape layout, `ladderBoardAt` | M |
| `src/lib/living/ladder/index.ts` | `ladderLogic` | S |
| `src/components/living/ladder/LadderBoard.tsx` | the view | M |
| `src/components/living/ladder/stageLayout.ts` | stage sizes | S to M |
| `src/lib/__tests__/livingLadder.test.ts` | every Grade 5 question; floors 6 without the sign-off, 33 with it | M |
| one line in `BOARDS` (after `barLogic`), one in `BOARD_VIEWS` | | S |

`nodes`: `gr5_measurement`. The 27 held questions sit behind a switch in the reader (`convert` and `containers`
recipes off) until the lead signs off; the preludes need no sign-off.

The journey board keeps its own `METRES` and `SECONDS` maps for now. Moving them to `units/facts.ts` is a later
tidy-up, not part of this build.

## B10. Expected coverage

Counted with the same throwaway script as A10 (reading rules of B2 on the real lesson lines, exact fractions,
hand-back test).

| Census group | Unserved | Served | How |
|---|---:|---:|---|
| Convert between units | 12 | 12 | all one step up (÷ 10, 100 or 1000); held by the decision |
| How many containers can be filled | 15 | 15 | per litre 9, share 1, left over 5; held by the decision |
| Measurement puzzles | 11 | 5 | preludes: one change 4, join 1 (`005`) |
| Clock times, durations, calendars | 10 | 1 | prelude join (`001`, the log) |
| **Total** | **48** | **33** | 27 on the key, 6 hand back |

| `gr5_measurement` | Served | % |
|---|---:|---:|
| Today | 31 | 39% |
| With the ladder, **without** the 27 (preludes only) | 37 | **47%** |
| With the ladder and the 27 (lead's sign-off) | 64 | **81%** |

**The truthful ceiling without the 27 is 47%.** Even if every remaining one-off were somehow served, it would be
53 of 79 (67%). Measurement cannot reach 70% without reversing the decision: the rest are clock arithmetic,
calendars and one-trick puzzles, which no board should animate.

**Gallery:** `VAR2_EXT_G5_WS_B2_026_04`, `VAR2_EXT_G5_WS_B3_006_04`, `VAR2_EXT_G5_WS_B6_004_04`,
`VAR2_EXT_G5_WS_B2_026_02`, `VAR2_EXT_G5_WS_B6_003_02`, `VAR2_EXT_G5_WS_B6_006_04_p2b`, `VAR2_EXT_G5_WS_B6_009_02`,
`VAR2_EXT_G5_WS_B6_005_02`, `G5A_MEASUREMENT_005`, `G5A_MEASUREMENT_011`.

---

# Both parts

## Totals

| | Served now | + this design | % after | Needs sign-off |
|---|---:|---:|---:|---|
| `gr5_variation` | 61 | 32 | 87% | no |
| `gr5_measurement` | 31 | 6 | 47% | no |
| `gr5_measurement`, the 27 conversions and containers | | 27 | 81% | **yes** |
| `gr5_percentage`, total cost and change (not designed here) | 149 | 61 | 91% | **yes** |

## Build order

1. `units/facts.ts`, then the ratio table (largest gain without a decision: 32).
2. The ladder with preludes only (6), with `convert` and `containers` behind the switch.
3. On sign-off: turn on the 27; then the `oneToMany` recipe for the 61 percentage questions.
4. Later: the factor route ("lots of": the candle, compound steps in one jump), "None of these" hand-backs if the
   owner wants them, splitting into mixed units for answers like "189 cm 5 mm".

## Open questions for the lead

1. **Reverse the decision for the 27 conversions and containers?** Recommend **yes**. They are the most regular
   questions in the chapter (one lesson pattern each), exact, and the ladder makes "bigger unit, fewer of them"
   visible, which a table lesson does not. Without them measurement stays at 47%.
2. **Serve the 61 percentage total-cost and change questions on the ratio table?** Recommend **yes, after the
   table ships**, as a small separate recipe under the same sign-off. Short scenes, but truthful and cheap.
3. **Two boards or one?** Recommend **two** (`ratio` and `ladder`) sharing `units/facts.ts`. A conversion is a
   ratio in principle, but the ladder is the picture children use for units, and separate checks stay small.
4. **Preludes** (6 measurement puzzles: a short ladder scene, then the lesson carries on). Recommend **yes**: the
   change of unit is each lesson's first step and its classic trap; the puzzle's own trick stays with the lesson.
5. **"None of these"** (`EXT_G5_FP_2021_038`: the table could work out 300 pieces and hand back to the lesson's
   "300 is not listed"). Recommend **keep refusing**, as the census does for all 23 such questions, until the owner
   decides for all boards at once.
6. **Two things change** (3 questions, a three-row table). Recommend **yes**: each lesson changes one thing at a
   time, and the table shows exactly that. Compound variation in one jump stays refused.
7. **Decalitre** (one question). Recommend a **unit chip only** ("1 decalitre = 10 litres"), never a ladder rung:
   it is not on the Grade 5 ladder.
8. **Shared lesson reading.** `mathsLines`, `storyText`, `givensBefore` and `startFor` are private to the bar
   adapter. Recommend copying them for the build and lifting them into one shared module in the next cleanup pass
   (bar tests guard the move).
9. **Inverse wording.** Recommend the lessons' own words, "hours of work for 1 man" and "1 man alone", never
   "man-hours".

## The three hardest design calls

1. **The inverse picture.** A work bar would be more concrete, but every inverse lesson already goes through "1 man
   alone: 2880 hours". The table with opposite-signed twins (and × and ÷ in different colours) plus a constant
   product strip shows "the other way round" with the same board as direct variation, and its truth rule is one
   line: the product is the same in every column.
2. **Where the containers live.** The bar board was once meant to take them (`fit` recipe). I put them on the
   ladder, with the tape primitive for the glasses, because the trap in all 15 is the change of unit (the wrong
   options are 20000 and 6000), and the ladder is the only picture that shows it.
3. **How far to reach.** Hand-backs and mid-lesson starts serve 10 more questions (three-way shares, "how many
   more men", preludes), but make shorter scenes inside longer lessons. I took them only where the scene opens the
   lesson's working or ends on a line the lesson writes, and refused the factor route ("lots of") even where a
   table could draw it, because the scene would teach a different route from the lesson's own words.
