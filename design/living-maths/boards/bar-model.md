# Living Maths board #2: the bar model (tape diagram)

Status: design only, 27 Dec 2026. Nothing here is built. It follows the settled rules in [SPEC.md](../SPEC.md)
(version 2: one move per phrase, working note before the result, colour carries identity, nothing shifts,
faded history, gentle camera, reduced motion, a visual check, at most two child turns, phone first) and plugs
into the same lesson adapter idea as `src/lib/living/fromLesson.ts`.

Chapters: `gr5_percentage`, `gr5_variation`, `gr5_measurement`, `gr5_interest`, `gr5_profitloss`, `gr5_speed`.
All numbers below come from one-off reads of `data/bank/grade5/*.json` and `src/data/teach/scripts.json`.

---

## 1. Survey

### 1.1 The six chapters

| Chapter | Questions | ai_generated | Real sources | Lessons with a `barModel` (specs) | `table` specs |
|---|---|---|---|---|---|
| percentage | 231 | 21 | 210 (variant generator 135, auto_generated_v2 41, IPM finals 19, authored 15) | 129 (277) | 166 |
| variation | 107 | 29 | 78 (variant 37, finals 21, pdf_extracted 5, authored 15) | 59 (85) | 15 |
| measurement | 79 | 0 | 79 (variant 58, authored 21) | 46 (77) | 12 |
| interest | 128 | 43 | 85 (auto_generated_v2 65, finals 20) | 77 (77) | 79 |
| profitloss | 75 | 47 | 28 (finals 18, authored 10) | 15 (19) | 8 |
| speed | 73 | 40 | 33 (finals 18, authored 10, variant 5) | 2 (2) | 3 (+20 `journey`) |
| **Total** | **693** | **180 (26%)** | **513** | **328 (537)** | **283** |

There are no `ipm_textbook` rows in these chapters. Every question has an "Explain it to me" lesson. No lesson
here carries `check` (that field is for equations), so truth today rests on `scripts/teach/validate.py`
checking each written sum.

### 1.2 Question shapes

**Templated families (real sources, very regular).** Matched by question text; their lessons use only 1 to 10
distinct line patterns per family (numbers replaced by N), so a generator can read them reliably.

| Shape | Count | Example | Lesson line pattern (most common) |
|---|---|---|---|
| Profit or loss % → selling price | 54 | Rs.150, profit 40% → 210 | `N% of N = N ÷ N = N`, `N% of N = N × N = N`, `N + N = N` |
| x% of N (girls, marks, "what is") | 41 | 50% of 500 → 250 | `N% of N = N ÷ N = N`, `N × N = N` |
| Change from a bill (n × each, paid) | 38 | 8 × Rs.12, pays 101 → 5 | `N × N = N`, `N − N = N`, `N + N = N` (table, no bar) |
| SI: amount after T years | 35 | Rs.500, 12%, 5 y → 800 | `N ÷ 100`, `N × N`, `N × N`, `P×R×T÷100`, `N + N` |
| Bags: n × (a kg b g) in grams | 31 | 2 × 10 kg 750 g → 21500 | one pattern for all 31 |
| SI: interest | 30 | Rs.1500, 5%, 5 y → 375 | as above without the last sum |
| Ratio share (a : b, total) | 24 | 104 in 3 : 5, larger → 65 | `N + N = N`, `N ÷ N = N`, `N × N = N` (2 patterns) |
| Total cost (n × each) | 23 | 15 × Rs.12 → 180 | `N × N = N`, `N ÷ N = N` (table, no bar) |
| Unit cost (n cost T, one?) | 20 | 24 pens Rs.216 → 9 | `N ÷ N = N`, `N × N = N` |
| Glasses that fit (L litres, m ml) | 15 | 20 l, 300 ml → 66 | `N × N`, `N ÷ N`, `N = N × N + N` (remainder) |
| Proportion a : b = c : x | 13 | 5 : 3 = 20 : x → 12 | one pattern for all 13 |
| Convert units | 12 | 40 mm → 4 cm | one pattern for all 12 |
| Speed basics (d, s, t) | 3 | 90 km at 45 km/h → 2 | `N ÷ N = N`, `N × N = N` |
| **Subtotal** | **339** | | |

**Hand-shaped real questions a generator can still take (about 53).** Unitary direct (40 g costs Rs.12, 70 g?;
a dozen pencils Rs.18, 18 pencils?): 14 in variation finals and worksheets. Reverse percent (40% passed, 420
did not; 20% deducted, Rs.100 left; 36 is 12% of?): 5. Percent change, discount, complement (Rs.700 sold for
651: discount %; 72% of 25 right, how many not): 6. Profit finals with a percent (sold Rs.407 at 10% profit →
cost): 6. Authored profit and loss with plain differences: 8. SI finals, forward: 5. Authored speed basics
(12 km/h for 3 h): 9.

**AI-generated chains (180).** 16 of the 21 percentage ones are pure "spend P%, then Q% of what is left, then
₹X" chains whose lessons use only `P% of N` and `A − B = C` lines: a before/after bar handles them. The rest
(multi-item stalls in profitloss, two-bank interest, multi-leg journeys in speed, ratio stories with gifts)
are long, irregular and refused at first.

**Not bar-model shaped, or not safe (refused).** Multi-leg journeys and trains passing poles (speed ai 40, finals
about 13: they belong on a journey or number-line board); inverse proportion (men and days, hostel rice: 6);
ratio-change puzzles ("Asha gives 12 stickers, now 7 : 5": about 10 authored); clocks, calendars, candles and
other measurement puzzles (21 authored); percent written as an equation (`Z + 16% of 150 = 13% of 600`: 3, hand
to the equations generator); answers in words ("a profit", "Tina", statement choices); keyed answers "None of
these" (6).

### 1.3 What the lessons already hold for a generator

- **Checked arithmetic lines.** Each lesson writes its working as plain sums (`104 ÷ 8 = 13`, `40% of 150 =
  4 × 15 = 60`). `validate.py` already checks every one. These lines are the generator's main input: they say
  which numbers matter and which route the lesson teaches (the 10% route, the ÷ 4 route, the 1% route).
- **Bar roles and names.** The first `barModel` spec gives the bars' names ("Cost price", "smaller group",
  "All the students"), tones (`a`, `b`, `unknown`), which piece is `?` and how many equal pieces a ratio has.
  The last spec gives the solved labels, a free cross-check.
- **What the specs cannot give.** `units` is drawing width only and is not true to scale: a 10% profit is drawn
  as 1.2 units next to a 10-unit cost price. Specs allow at most 12 segments, so SI lessons write "..." for 15
  hundreds and no lesson draws a 100-part bar. The 61 total-cost and change lessons use a `table`, not a bar.
  So the generator recomputes every size and value itself, in exact rationals (`build/rational.ts`).
- **Ranges seen.** Percents in templated families are all multiples of 5 (5% to 75%); SI rates are 4 to 15%;
  ratio totals 3 to 10 parts; unit-cost counts 6 to 24; SI principals 5 to 50 hundreds; glasses 16 to 100.

---

## 2. Three visual variants

All three use the same bar look as the existing `barModel` figure (38 px tall, 2 px ink outline, tones `a` =
Star yellow, `b` = Action soft, `c` = Success soft, `unknown` = white). The board is 358 px wide on a 390 px phone;
bars get about 300 px.

Example questions used in every variant:
- **Q1** `BOOST_EXT_G5_WS_B3_019_06`: Arjun has 104 marbles in the ratio 3 : 5. Larger group? Key: 65.
- **Q2** `BOOST_EXT_G5_WS_B2_018_07`: toy bought for Rs.150, sold at 40% profit. Selling price? Key: 210.
- **Q3** `EXT_G5_FP_2019_016`: 40% passed; 420 did not. How many took the exam? Key: 700.

### Variant A: "One tape, living parts"

Every bar the scene will ever need is placed at its final size from the start (invisible until shown), on one
shared scale, left-aligned so lengths compare. Moves happen **on** the bars: an outline appears, cut lines are
drawn like a pen stroke, parts are shaded, values are written into parts and braces. A **unit card** in the top
corner holds the one fact of the unitary method ("1 part = 13"). It is built from a working note and then sends
copies of its value flying into every part. A one-line **ledger** under the bars writes each finished sum
(`104 ÷ 8 = 13`), faded as it goes up, so the arithmetic stays readable and checkable.

**Q1 (104 marbles, 3 : 5)**

```
 1 "Arjun has 104 marbles, shared three to five."
   ┌────────────────────────────────────┐
   │ smaller ▕████████▏                  │
   │ larger  ▕██████████████▏   }104     │
   └────────────────────────────────────┘
 2 "Three equal parts for the smaller group."   (cut lines draw)
 3 "Five equal parts for the larger. Every part is the same size."
   │ smaller ▕██▕██▕██▏                  │
   │ larger  ▕██▕██▕██▕██▕██▏   }104     │
 4 "Three and five make eight parts."   note [3 + 5] built from the two part counts,
                                       drops into a chip "8 parts" beside the brace
 5 "One part is 104 shared by 8."       note [104 ÷ 8] built from the brace and the chip
   ┌──────────┐                         holds 1.4 s, then drops into the card
   │1 part= 13│
   └──────────┘
 6 "Every part is 13."                  8 copies of 13 fly from the card (60 ms stagger)
   │ smaller ▕13▕13▕13▏                  │
   │ larger  ▕13▕13▕13▕13▕13▏   }104     │
 7 "The larger group is five thirteens: 65."  note [5 × 13] from the five labels →
                                       brace under the larger bar "65", ringed
 ✓ "Check: the smaller group is 39, and 39 and 65 make 104."  note [3 × 13] → "39";
                                       both braces fly into the total: [39 + 65 = 104], tick
```

**Q2 (Rs.150, 40% profit)**

```
 1 "Aarav pays 150 rupees. That is the cost price."
   │ Cost    ▕█████████████████████▏ ₹150   (100%)
   │ Selling ▕                            ▏  ← outline only, 140 wide, "?" brace
 2 "Per cent means out of every hundred. Ten parts of ten per cent."   (10 cuts)
 3 "Ten per cent is 150 shared by 10."   note [150 ÷ 10] → card "10% = ₹15"
 4 "The selling price starts with the whole cost price."   the 10 cost parts come
                                       straight down into the selling bar
 5 "Forty per cent more goes on the end: four more parts."   4 parts born from
                                       copies of the card, shaded Star yellow
   │ Cost    ▕▏▏▏▏▏▏▏▏▏▏▏ ₹150
   │ Selling ▕▏▏▏▏▏▏▏▏▏▏▏▕15▕15▕15▕15▏ ?
 6 "Four fifteens: the profit is 60."   note [4 × 15] → profit brace "₹60"
 7 "150 and 60 make 210."               note [150 + 60] → selling brace "₹210", ringed
 ✓ "Line them up. The selling price sticks out past the cost price by exactly the profit."
                                       a dashed drop line from the cost bar's end; the overhang
                                       reads 4 parts = ₹60; ledger [210 − 150 = 60], tick
```

**Q3 (40% passed, 420 did not)**

```
 1 "All the students are one hundred per cent."   one bar, 10 parts, brace "?"
 2 "Forty per cent passed: four parts."           4 parts shaded yellow, "passed"
 3 "The other six parts did not pass. That is 420."   brace under the 6: "420"
                                       note [100% − 40%] → chip "60%"
 4 "Six parts are 420. One part is 420 shared by 6."  note [420 ÷ 6] → card "10% = 70"
 5 "Every part is 70."                 10 copies fly (split into 2 moves of 5: ≤ 8 movers)
 6 "Ten seventies make 700."           note [10 × 70] → top brace "700", ringed
 ✓ "Check: the four who passed are 280, and 280 and 420 make 700."   tick
```

### Variant B: "Bars down the page"

The direct sibling of version 2: every move writes a **new bar row** under the last, like a line of working.
Earlier rows stay, faded (85% then 40%). A row's working note sits just above it. The ratio is shown as one
whole bar split by a divider (part-whole), not two bars.

```
 Q1  row 1  ▕──────────── 104 ────────────▏        "Here are all 104 marbles."
     row 2  ▕███ 3 parts ███▕████ 5 parts ████▏      "Split three to five."
     row 3  ▕  ▕  ▕  ▕  ▕  ▕  ▕  ▕  ▏  [3 + 5 = 8]    "Eight equal parts."
     row 4  ▕13▏                [104 ÷ 8]          "One part, on its own, is 13."
     row 5            ▕13▕13▕13▕13▕13▏ = 65          "The larger group: five of them." ringed
     check  ▕39 ▕     65     ▏ = 104 ✓

 Q2  row 1  ▕──── cost ₹150 = 100% ────▏
     row 2  ▕15▕15▕ ... ▕15▏ 10 parts      [150 ÷ 10]
     row 3                 ▕15▕15▕15▕15▏ = 60 profit   [4 × 15]
     row 4  ▕──── 150 ────▕── 60 ──▏ = 210  ringed
     check  210 − 150 = 60 ✓

 Q3  row 1  ▕passed 40%▕──── 60% ────▏
     row 2             ▕──── 420 ────▏   (the 60% part comes down alone)
     row 3             ▕70▕70▕70▕70▕70▕70▏ [420 ÷ 6]
     row 4  ▕70▕70▕70▕70▕70▕70▕70▕70▕70▕70▏ = 700 ringed
     check  4 × 70 + 420 = 700 ✓
```

Check: a last row rebuilds the given whole from the found parts and ticks it.

### Variant C: "Double strip" (bar over a ruler)

One quantity bar sits over an aligned ruler (parts or per cent). The unitary method becomes **hops** on the
ruler, with the matching value written on the bar above each tick. Closest to a double number line.

```
 Q1   ₹/marbles  ▕──────────────────────── 104 ┤
      parts      0   1   2   3   4   5   6   7   8
      "8 parts ↔ 104" → hop back to 1: "1 part ↔ 13" → hops 3 → 8 (5 hops): "65"
 Q2   rupees     ▕──── 150 ────┤···· ? ····┤
      per cent   0%        100%       140%
      "100% ↔ 150" → "10% ↔ 15" → 4 hops past 100%: "140% ↔ 210"
 Q3   students   ▕──── 280? ──┼──── 420 ────┤
      per cent   0%        40%           100%
      "40% to 100% ↔ 420" → "10% ↔ 70" → "100% ↔ 700"
```

Check: read the ruler back at another tick (40% ↔ 280; 280 + 420 = 700) and tick.

---

## 3. Recommendation: Variant A

1. **It is the lessons' own picture.** 328 lessons already draw two-bar comparisons (cost over selling, smaller
   over larger). A keeps those bars, so a lesson's intro beats and figures lead straight into the scene and its
   closing words still fit.
2. **The hero move is literal.** "1 part = ₹15, written once, then copied to all" is one card and one flight of
   copies, the same "show the working, then drop it in" rhythm as version 2.
3. **It fits a phone.** Two or three bars plus a card and a ledger use about 260 px of height and leave room for
   the caption. B needs 5 or 6 rows of bars (about 330 px plus notes) and repeats the same whole, which hides
   the point that it *is* the same whole. C is abstract for Grade 5, and a ruler is the number-line board's
   vocabulary.
4. **Nothing shifts.** All bars are placed at final size from the start, so every animation is a cut, a label,
   a shade or a copy landing.
5. **It shares parts with the fractions board (#3).** Both boards should share one tape primitive and one set of
   geometry rules (below).

Borrow from B: the check as a short recombination (parts fly back into the given total). Borrow from C: a thin
0% to 100% tick strip under a per-cent bar, drawn only on per-cent scenes, never animated.

**What the bar board and the fractions board (#3) should share:** a `TapeBar` primitive (exact-rational part
widths, 2 px ink outline, 6 px radius, part-label typography, brace), the cut animation (a 350 ms pen stroke),
the tones and their meanings, the unit card ("1 part = 13" here; "1 piece = 1/8" there), the 10-part strip
(tenths for fractions, 10% blocks here) and one truth helper for geometry (`tapeGeometryProblems`). The
difference is that fraction bars count pieces of a whole of 1, while bar-model parts carry values (rupees,
marbles, grams) on a named scale.

**Motion (as in version 2):** a move is 850 ms (`FLOW_MOVE_MS`); a working note holds 1.4 s (`NOTE_HOLD_MS`);
copies fly with a 60 ms stagger, at most 8 at once (split into two moves beyond that); faded history is the
ledger and old notes; the camera moves only when a scene has a third bar or a check row below the fold.
**Reduced motion:** cuts, labels and copies appear in place with nothing flying; each working note stays above
what it made.

---

## 4. Truth rules and refusals

`barSceneProblems(scene, keyed)` returns a list of problems; an empty list means the scene may be shown. It runs
in the unit tests over every bank question the generator accepts, and again in the lesson route, like
`sceneProblems` for equations.

**Geometry (true to scale).**
1. Every bar belongs to a scale. Part widths are exactly proportional to their sizes; every bar on one scale is
   drawn at the same pixels per unit; bars that compare start at 0 unless an offset is declared.
2. A bar's part sizes add up to its length. A cut into n gives n equal parts.
3. An elided run (more than 12 equal parts: 24 pens, 50 hundreds, 66 glasses) shows its first 3 parts, a gap,
   and its last part, at the run's true total width, with a count chip equal to the real number of parts.
4. No drawn part is narrower than 14 px at 300 px of bar. Otherwise the run is elided or the scene refused.
5. Nothing that is placed moves or resizes. Only outlines, cuts, shades, labels, braces, notes and rings appear.

**Values.**
6. Each scale has exactly one value per unit (the unit card's fact), held as an exact rational.
7. Every value written in a part equals its size × the scale's value per unit. Every brace equals the sum of the
   parts it spans. Every per-cent label equals size ÷ whole × 100.
8. Every working note evaluates exactly to what it becomes (a card, a label, a brace, a chip).
9. Every ledger line is a true sum and matches the move it records.
10. Every copy points at something on the board at that moment.

**Story and answer.**
11. Givens only before the answer: every number shown before the ring appears in the question text or is worked
    out on the board first. The asked-for piece shows "?" until it is ringed.
12. The ringed value equals the keyed answer (`numbersIn(correct option)`), with the same unit ("₹", "g", "glasses").
13. The scene ends with a ticked check, and the check recombines found parts into a given total exactly.
14. Every said line uses no forbidden word (wrong, incorrect, failed, error) and only numbers on the board.
15. At most two turns; each has one right choice. A lopsided choice must really break something on the board:
    the checker computes its broken state and confirms that a brace disagrees with a given (for example
    `166.4 ≠ 104`) or that a bar ends where it visibly should not.

**Refusals (the question keeps its ordinary lesson).**
- A part value that is not a tidy decimal (at most 2 places: 100 ÷ 3), or a per cent that is not a multiple of 5
  unless the 1% card is turned on (Open question 5).
- More than 3 bars, or more than one unknown whole.
- Inverse proportion, ratio change, mixtures, two-step reverse percent (raised 20% then cut 10%), or anything
  whose lesson line patterns match no recipe.
- The lesson's own numbers disagree with the recomputed ones, or the lesson writes its answer before its first
  maths line.
- The keyed answer is words, a statement, a ratio pair ("41 : 43"), a time of day, or "None of these".
- A part label longer than 8 characters inside a part (it moves above), or two rows of labels colliding at 390 px.

---

## 5. Data contract

New files only, plus one registration line in each registry. Shared types (`Cursor`, `StepAsk`) are reused.

```ts
// src/lib/living/bar/types.ts
/** An exact rational written as text: "13", "1.5", "7/2". Parsed with build/rational.ts. */
export type Rat = string;
export type BarTone = 'a' | 'b' | 'c' | 'unknown';

export interface BarScale {
  id: string;
  unit: string;      // "₹", "marbles", "g", "%"
  perUnit: Rat;      // value of one scale unit: "1.5" rupees per 1% (Q2), "13" marbles per part (Q1)
}
/** A run of equal parts. A single piece is a run of 1. */
export interface BarRun { id: string; count: number; size: Rat; tone?: BarTone; elide?: boolean }
export interface BarDef {
  id: string;
  label: string;     // "Cost price", "larger group": from the lesson's spec when it has one
  scale: string;
  row: number;       // vertical slot, fixed from the start
  start?: Rat;       // offset on its scale (default 0)
  runs: BarRun[];
}
/** What a move touches: a bar, a part ("part:<run>:<i>"), a brace, the card, a note, a chip. */
export type BarRef = string;
export interface BraceDef { id: string; over: BarRef[]; side: 'above' | 'below' | 'right' }
export interface UnitCard { id: string; scale: string }          // shows "1 part = 13" once written

export interface BarNote {
  id: string;
  text: string;            // "104 ÷ 8": checked equal to what it becomes
  becomes: BarRef;         // card, part label, brace or chip
  from?: BarRef[];         // what flies in to build it
}
export interface BarAsk extends StepAsk {
  /** By choice index: the board after that choice (labels and braces it would write), shown, then undone. */
  lopsided?: Record<number, { write: { at: BarRef; text: string }[]; clash: BarRef }>;
}
export interface BarFrame {
  say: string;
  show?: string[];                                   // bar outlines and labels
  cut?: string[];                                    // run ids whose boundaries are drawn now
  shade?: { at: BarRef[]; tone: BarTone }[];
  notes?: BarNote[];
  write?: { at: BarRef; text: string; from?: BarRef[] }[];   // values into parts, braces, card, chips
  ledger?: string;                                   // the finished sum, "104 ÷ 8 = 13"
  lift?: BarRef[];
  ring?: BarRef;
  tick?: boolean;
  ask?: BarAsk;
}
export interface BarStage { kind?: 'solve' | 'check'; frames: BarFrame[] }

export interface BarScene {
  kind: 'bar';
  id: string;
  title: string;
  scales: BarScale[];
  bars: BarDef[];
  braces: BraceDef[];
  cards: UnitCard[];
  answer: { at: BarRef; value: Rat; unit?: string };
  stages: BarStage[];          // Cursor { line: stage, frame } as in flow.ts
}

/** The board after the frame at `cursor`, the bar twin of flow.ts boardAt. */
export function barBoardAt(scene: BarScene, cursor: Cursor): BarBoardState;
```

**Generator input** (`src/lib/living/build/bars/index.ts`), filled by the bar adapter from the lesson:

```ts
export interface BarSceneInput {
  id: string;
  question: string;             // for the givens rule
  correctOptionText: string;    // keyed answer
  lines: string[];              // the lesson's maths lines in order (non-label writes): already checked offline
  labels: string[];             // its label lines ("Cost price Rs.150. Profit 40%.")
  spec?: BarModelFigure;        // the lesson's first barModel: bar names, tones, the "?" piece, ratio pieces
  solvedSpec?: BarModelFigure;  // its last barModel: cross-check of the final labels
  table?: TableFigure;          // for the bill families that use a table
  firstSay?: string;            // the lesson's opening line, reused as frame 1
}
export function buildBarScene(input: BarSceneInput): BarScene | null;
export function whyNotBar(input: BarSceneInput): string | null;   // for coverage reports
```

Inside, one small **recipe** per shape, each with `match(input) → params | null` and `build(params) → BarScene`:
`ratio` (share, proportion), `percent` (x% of N, profit/loss %, discount, reverse percent), `unitary` (unit
cost, direct proportion, speed basics), `groups` (bags, total cost), `fit` (glasses, unit conversion, with
remainder), `bill` (change, plain profit and loss), `interest` (SI amount and interest), `chain` (spend P%, then
Q% of the rest). Each recipe recomputes every number, refuses on any mismatch with the lesson's lines or the
key, and narrates from 2 or 3 fixed phrasings per move, chosen by question id. Numbers are read by `toSpeech`.

**Adapter** (`src/lib/living/bar/fromLesson.ts`): intro = the lesson's beats before its first `barModel` figure
(or before its first maths line for table lessons); the scene replaces the solving beats up to the answer;
the lesson's last beat, when it has no board ops (the "so the method is..." line), plays after the check.

**Registry (one-time refactor, shared with the other boards).** `LivingLessonData.scene` becomes a union keyed
by `kind`; `beats.ts` asks the kind for its cursors and frames instead of reading `scene.lines`.

```ts
// src/lib/living/registry.ts (server and client safe)
export interface LivingKind<S extends { kind: string }> {
  kind: S['kind'];
  nodes: string[];                                              // chapters it covers
  fromLesson(qid: string, beats: TeachBeat[], correct: string): LivingLessonData | null;
  cursors(scene: S): Cursor[];
  frame(scene: S, c: Cursor): { say: string; ask?: StepAsk };
  problems(scene: S): string[];
  frameMs(scene: S, c: Cursor): number;
}
export const LIVING_KINDS = [flowKind, barKind /* ← one line */];

// src/components/living/boards.ts (client)
export interface BarBoardProps { scene: BarScene; cursor: Cursor; reduced: boolean;
  lopsided?: { choice: number; key: number } | null }
export const BOARDS = { flow: FlowBoard, bar: BarBoard /* ← one line */ };
```

New files: `src/lib/living/bar/{types,board,checks,fromLesson}.ts`, `src/lib/living/build/bars/*.ts`,
`src/components/living/BarBoard.tsx`, `src/components/living/tape/TapeBar.tsx` (shared with #3),
`src/lib/__tests__/livingBar.test.ts` (runs the generator over all six chapters and `barSceneProblems` on each).

---

## 6. Child turns

At most two per scene: one **choice** at the turning point, one **prediction** of a number. The lopsided option
plays out on the board, then is undone, with a kind line ("Look what happened to the total. Let's share it over
all the parts.").

| Recipe | Choice (right first) | Lopsided option and what it visibly does | Prediction |
|---|---|---|---|
| ratio | One part is 104 ÷ 8 / 104 ÷ 5 | ÷ 5: copies of 20.8 fill all 8 parts; the running total under the brace reads `166.4 ≠ 104` in Not-quite red | How many parts altogether? (8 / 5 / 15) |
| percent, profit | 150 + 60 / 150 − 60 | − 60: the selling bar ends 4 parts *before* the cost bar ends, with "profit" on a missing piece | How many 10% parts is the profit? |
| reverse percent | 420 is the 6 parts that did not pass / the 4 that passed | the 4: copies of 105 fill all 10 parts, and the 6-part brace reads `630 ≠ 420` | What is one part worth? |
| unitary | Find the cost of 1 gram first / add ₹30 for the 30 extra grams | "add ₹30": the 30-gram piece, shorter than the 40-gram piece, gets a ₹30 brace next to the longer piece's ₹12: a smaller piece costing more | 70 × 0.30 is…? |
| groups (bags) | 10750 × 2 / 10750 + 2 | + 2: the total brace stops just past the first bag; the second bag sits outside it, empty | Grams in one bag? |
| fit (glasses) | 66 glasses / 67 glasses | 67: the 67th glass is drawn past the end of the 20-litre brace, sticking out | What is left over? (200 ml) |
| bill (change) | 101 − 96 / 101 + 96 | + 96: the change bar is drawn longer than the whole amount paid | Cost of the 8 crayons? |
| interest | Amount = 500 + 300 / 300 is the amount | "300": the amount bar is drawn shorter than the principal: "we'd get back less than we put in" | Interest for one year? |

Choices whose wrong options are not lopsided (just a different number) get an ordinary `ifNot` line, as today.

---

## 7. Coverage estimate (Grade 5)

| Chapter | Questions | Templated | Hand-shaped real | AI chains | Estimated scenes |
|---|---|---|---|---|---|
| percentage | 231 | 176 | about 11 | 16 | **about 203 (88%)** |
| variation | 107 | 37 | about 14 | 0 | **about 51 (48%)** |
| measurement | 79 | 58 | 0 | 0 | **58 (73%)** |
| interest | 128 | 65 | about 5 | 0 | **about 70 (55%)** |
| profitloss | 75 | 0 | about 14 | 0 | **about 14 (19%)** |
| speed | 73 | 3 | about 9 | 0 | **about 12 (16%)** |
| **Total** | **693** | **339** | **about 53** | **16** | **about 408 (59%)** |

That is about 392 of the 513 real-source questions (76%) and 16 of the 180 ai_generated ones (9%). The templated
339 are near-certain; the hand-shaped 53 are an estimate (some will refuse on decimals or phone width).

**Left out:** multi-leg journeys and trains (about 53, for a journey or number-line board); ai profit stalls,
two-bank interest and ratio gift stories (about 160, a later `chain` recipe could take some); inverse proportion
(6); ratio-change and mixture puzzles (about 10); measurement time and calendar puzzles (21); reverse SI finals
(about 10, possible later with the 1% card); percent equations (3, for the equations generator); word or
"None of these" answers (about 15).

---

## 8. Open questions for the owner

1. **Variant A (one tape, living parts) or B (bars down the page)?** A is recommended; B matches version 2's
   layout more literally.
2. **Should the 61 total-cost and change questions and the 12 unit conversions get bars?** Their lessons use a
   table today. Bars fit them (equal groups, part and whole), and they add 73 scenes.
3. **AI-generated questions:** real sources first, then the 16 spend-chains, or hold all 180 back until owners
   review the chain recipe?
4. **Per-cent bars:** keep to multiples of 5 (ten 10% parts, halved for 5%), or add a "1% card" (one 10% part cut
   into ten) so 12%, 28% and the SI reverse questions are covered too?
5. **Speed:** keep only the 12 simple speed questions here and leave journeys to another board, or give journeys
   a bar twin (distance bar cut into hours) on this board?
