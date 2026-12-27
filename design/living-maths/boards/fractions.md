# Living Maths board 3: fraction bars and sets (Grade 5)

Status: design only, 27 Dec 2026. Nothing here is built. Follows SPEC.md section 13 (version 2: down the page)
and SCALE-UP.md step E. Storyboard B (3/4 + 1/8, the chocolate bar) is the reference for the look.

---

## 1. Survey of `gr5_fractions` (296 questions, every one has a lesson)

Counted with one-off Python reads of `data/bank/grade5/gr5_fractions.json` and `src/data/teach/scripts.json`.

**Sources.** 217 `variant_generator` (phase 1: 81, phase 2: 136), 14 `auto_generated_v2`, 31 `pdf_extracted`,
22 `g5_final_20xx` (past papers), 9 `g5_authored`, **3 `ai_generated`**, **0 `ipm_textbook`**. All 3
`ai_generated` questions are multi-step word problems that fall in "other" below, so phase 1 serves none.

**Question shapes.** The 231 template questions match a fixed question sentence exactly; their lessons are
also templated, so the given line and answer line have a fixed form.

| Shape | n | Example (id) | Lesson figure | Lesson answer line |
|---|---|---|---|---|
| Fraction of a set, "how many left?" | 58 | Dev has 24 marbles, gives 1/6 (`BOOST_EXT_G5_WS_B7_001_07`) | `set` 37 (N ≤ 60), `barModel` 21 (N = 72, 80, 90) | `24 − 4 = 20` |
| Fraction of an amount | 32 | What is 3/4 of 36? (`BOOST_EXT_G5_WS_B7_001_05`) | `set` 21, `barModel` 11 (N > 60) | `3/4 of 36 = 27` |
| Compare, different tops and bottoms | 42 | 2/8 or 3/7 (`BOOST_EXT_G5_WS_B7_004_06`) | `fractionBars` | `3/7 > 2/8` |
| Compare, same top | 10 | 1/5 or 1/4 (`BOOST_EXT_G5_WS_B7_015_07`) | `fractionBars` | `1/4 > 1/5` |
| Equivalent, missing top | 30 | 5/7 = ?/35 (`BOOST_EXT_G5_WS_B7_010_07`) | `fractionBars` | `5/7 = 25/35` |
| Add, same bottom, answer < 1 | 17 | 2/10 + 6/10, simplest form (`BOOST_EXT_G5_WS_B7_002_05`) | `fractionBars` | `2/10 + 6/10 = 4/5` |
| Add, same bottom, answer = 1 | 8 | 7/9 + 2/9 (`BOOST_EXT_G5_WS_B7_005_07`) | `fractionBars` | `… = 1` |
| Add, same bottom, answer > 1 | 23 | 5/9 + 6/9 = 11/9 (`BOOST_EXT_G5_WS_B7_004_07`) | `fractionBars` (two wholes) | `… = 11/9` |
| Subtract, same bottom | 9 | 11/12 − 7/12 (`VAR_G5_vary_fraction_arithmetic_V379`) | `fractionBars` | `… = 1/3` |
| Subtract, different bottoms | 2 | 13/15 − 2/3 (`VAR_G5_vary_fraction_arithmetic_V128`) | `fractionBars` | `… = 1/5` |
| **Other** | **65** | see below | mixed; 25 have no figure | free form |

Facts the design depends on:
- **Sizes.** Compare, common bottom (the lessons always use the lowest common multiple): ≤ 12 in 11, 13 to 24
  in 21, 25 to 36 in 9, over 36 in 11 (40 ×4, 42 ×3, 56 ×4). Equivalent targets: ≤ 24 in 17, 25 to 36 in 9,
  40/42/48 in 4. Like add/sub bottoms ≤ 17. Biggest sum 22/12, so never more than two wholes. Sets: N from 24
  to 96, 2 to 9 groups.
- **Simplifying.** 14 of the 57 like add/sub answers need simplifying (8/10 → 4/5), 8 come to exactly 1, and 1
  comes to 0. Improper answers are keyed as improper fractions (`11/9`, `4/3`), never mixed numbers.
- **Compare keys are as written:** the key is `4/6` or `2/6`, not simplified. In 33 compares the bigger top
  also wins, in 9 it loses, and in 10 the tops are the same.
- **Turns already authored:** 238 lessons have 2 `ask`s, 57 have 1. They are the same templated turns this board
  needs ("what happens to the bottom number?", "biggest number that goes into both", "what do we do to the 36
  first?").

**What a generator can start from (all 231 template questions).** Three sources that must agree:
1. the question sentence, parsed by one of 7 fixed patterns (fractions, N, item noun, "left");
2. the lesson's `given` line (`3/4 of 36 = ?`, `Dev: 24 marbles, gives away 1/6`, `5/7 = ?/35`) and its last
   `answer` line (`3/4 of 36 = 27`, `3/7 > 2/8`), which gives the lesson's value;
3. the lesson's figure specs: `fractionBars.bars[].parts/shaded` (the fractions as drawn), `set.total/groups/
   item` (counters), or `barModel` with equal segments and a brace (numbers in the pieces, N > 60).
The generator works the answer out again in exact rationals (`build/rational.ts`) and refuses unless all three
agree with the keyed option text.

**The 65 "other" questions:** 16 bar-model word problems with a fraction of a whole (`4/7 full, 120 litres
needed`, `3/7 library, 2/7 lab, 14 left`; these overlap board #2); 19 with three or more terms, mixed numbers or
a missing denominator (`1/2 − 1/4 − 1/3 + 1/6`, `6 + □/8 = 7 3/8`); 8 equivalences with big numbers
(`259/333`, `52/68 = □/153`); 11 "which of these" orderings and number lines; 11 one-offs (hour hand, work and
rate, Venn, reading a figure, counting squares).

---

## 2. Three visual variants

The same three real questions are shown in every variant:
- **Q1** `BOOST_EXT_G5_WS_B7_002_05`: add, give the simplest form: 2/10 + 6/10. Key 4/5.
- **Q2** `BOOST_EXT_G5_WS_B7_020_05`: which is greater, 3/4 or 2/8? Key 3/4.
- **Q3** `BOOST_EXT_G5_WS_B7_001_05`: what is 3/4 of 36? Key 27.

Sketch key: `█` first fraction (indigo, ink `a`), `▒` second fraction (teal, ink `b`), `·` unshaded piece,
`|` a cut, `░` faded history, `┊` the plumb line, `[9●]` a group of 9 counters. One whole is always the same width.

### Variant A: symbols down the page, a chocolate bar twin below

The version 2 `FlowBoard` unchanged on top (fraction tokens down the page, working notes, rings). A fixed twin
strip (bottom 35% of the board) holds the bars, which change in place in step with each symbol move.

```
Q1  "Two pieces and six pieces make eight pieces."      Q2  "Cut every quarter in half."
┌──────────────────────────────────────┐              ┌──────────────────────────────────────┐
│ ░2/10 + 6/10░                        │              │ ░3/4  ?  2/8░                        │
│        2 + 6                         │              │   3×2                                │
│   2/10 + 6/10 = ── → 8/10            │              │   ───  = 6/8                         │
│         10                           │              │   4×2                                │
│╌╌╌╌╌╌╌╌╌╌╌ twin ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌│              │╌╌╌╌╌╌╌╌╌╌╌ twin ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌│
│  |█|█|▒|▒|▒|▒|▒|▒|·|·|   ← teal pieces│              │  |██|██|██|██|██|██|··|··|  quarters │
│   slide into the first bar           │              │  |▒▒|▒▒|··|··|··|··|··|··|  split    │
└──────────────────────────────────────┘              └──────────────────────────────────────┘
Q3  "Share the 36 into 4 equal groups. 36 divided by 4 is 9."
┌──────────────────────────────────────┐
│ ░3/4 of 36░                          │
│   36 ÷ 4 = 9                         │
│╌╌╌╌╌╌╌╌╌╌╌ twin ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌│
│  [9●] [9●] [9●] [9●]                 │
└──────────────────────────────────────┘
```
Check: Q1 the twin glues tenths in twos and the symbol line `8/10 = 4/5` gets a tick; Q2 the twin's two bars line
up and the `>` turns green; Q3 the 4 groups slide back together and `4 × 9 = 36` is ticked.

*For:* reuses `FlowBoard` as is, and the symbols read exactly like the equations board. *Against:* two places to
look on a small screen; the bars change in place, so the picture has no history (it breaks "history stays
visible"); the twin takes height the down-the-page lines need.

### Variant B: the fraction wall flows down the page (recommended)

Each line is a **row**: a symbol cell on the left (64 px) and the picture on the right (one whole = 280 px; one
bar is 36 px tall). The bars are the actors. Rows stack like a fraction wall, every whole the same width and
left-aligned, so **lining up is the comparison**: the left edge plays the role of the equals column. A new row is
built from copies of pieces flying down from the rows above; earlier rows stay, faded (85%, then 40%). A working
note sits above the symbol cell, built from flying copies of numbers, then drops in. A row may also be symbols
only (`36 ÷ 4 = 9`), when the picture does not change.

**Q1 `BOOST_EXT_G5_WS_B7_002_05`, 2/10 + 6/10 (simplest form)**
```
 1 "Two tenths, and six tenths. Every piece is the same size: tenths."
   2/10 │|█|█|·|·|·|·|·|·|·|·|
   6/10 │|▒|▒|▒|▒|▒|▒|·|·|·|·|
   ── turn 1 (choice): "When we add, what happens to the bottom number?"  [it stays 10] [it becomes 20]
 2 "Two pieces fly down first."                 (copies of the 2 indigo pieces fly into row 3)
 3 "Then the six pieces join them."             (copies of the 6 teal pieces fly in after them)
        2 + 6
   ░2/10 + 6/10░  ─→  8/10 │|█|█|▒|▒|▒|▒|▒|▒|·|·|
 4 "Two pieces and six pieces make eight pieces. Eight tenths."     (note "2 + 6" drops in as 8)
   ── turn 2 (choice): "Can we use bigger pieces? Which number goes into both eight and ten?"  [2] [4] [5]
 5 "Glue the pieces together in twos."           (every second cut fades: 10 pieces become 5)
        8 ÷ 2
        ──────  ─→  4/5 │|███|███|███|███|···|     ringed
        10 ÷ 2
 6 "Eight tenths is four fifths."                 (ring drawn)
 7 Check: "Does four fifths reach as far as eight tenths?"   (plumb line drops from the end of row 5's shading)
   8/10 │|█|█|▒|▒|▒|▒|▒|▒┊·|·|
   4/5  │|███|███|███|███┊···|   ✓  "Exactly as far. Same amount of chocolate."
```

**Q2 `BOOST_EXT_G5_WS_B7_020_05`, 3/4 or 2/8**
```
 1 "Three quarters, and two eighths. Two bars, the same length."
   3/4 │|█████|█████|█████|·····|
   2/8 │|▒▒|▒▒|··|··|··|··|··|··|
   ── turn 1 (choice): "Is it fair to compare the tops, three and two, straight away?"
      [No, the pieces are different sizes] [Yes, the bigger top always wins]
 2 "Quarters are bigger pieces than eighths."     (the 4 and the 8 light up)
 3 "Copy three quarters down, and cut every quarter in half."   (dashed middle lines draw, then become cuts)
        3 × 2
        ─────  ─→  6/8 │|██|██|██|██|██|██|··|··|
        4 × 2
 4 "Three quarters is six eighths."
 5 "Two eighths comes straight down."             2/8 │|▒▒|▒▒|··|··|··|··|··|··|
   ── turn 2 (prediction): "Now the pieces match. Which is greater, six eighths or two eighths?"
      [6/8] [2/8] [they are equal]
 6 "Line them up."   6/8 │|██|██|██|██|██|██┊··|··|
                     2/8 │|▒▒|▒▒|··|··|··|··┊··|··|    the gap glows green; "6/8 > 2/8" is written
 7 "So three quarters is greater than two eighths."   answer row: 3/4 > 2/8, 3/4 ringed
 8 Check: plumb line from the end of 3/4 (row 1) drops through row 3: it lands exactly on 6/8.  ✓
   "Three quarters reaches as far as six eighths, and further than two eighths."
```

**Q3 `BOOST_EXT_G5_WS_B7_001_05`, 3/4 of 36** (the lesson drew a `set`, so counters; a `barModel` lesson gets
the same board with a number in each piece instead of counters)
```
 1 "Here are 36 counters, in one long bar."
   3/4 of 36 │[●●●●●●●●●●●●●●●●●●●●●●●●●●●●●●●●●●●●]   brace: 36
   ── turn 1 (choice): "What do we do to the 36 first?"  [divide by 4] [divide by 3] [multiply by 4]
 2 "The bottom number, 4, means four equal groups."   (the bar's four quarter marks appear as ticks)
 3 "The counters slide into four groups."
        36 ÷ 4
        ──────  ─→ 9    │[9●] [9●] [9●] [9●]
 4 "36 divided by 4 is 9. Each group holds 9."      (a 9 is born on each group)
   ── turn 2 (prediction): "The top number is 3. So what is three quarters of 36?"  [27] [9] [39]
 5 "Take three of the groups."     (3 groups turn indigo and come down)  │[9●] [9●] [9●]
        3 × 9  ─→ 27
 6 "Three nines are 27."           answer row: 3/4 of 36 = 27, ringed
 7 Check: "Put the groups back. 4 nines make 36."   the 4 groups close up under the brace 36  ✓
```

### Variant C: one number-line track

A single ruler from 0 to 1 (0 to 2 for sums over 1) across the screen. Each fraction is a coloured hop from 0.
Cutting adds ticks, adding puts hops end to end, comparing is which hop ends further right. Sets become a row of
counters along the track, with group marks as ticks.

```
Q1 "Six tenths hops on from where two tenths ends."    Q2 "Which hop ends further along?"
 0                                      1              0                                      1
 |──█──█──▒──▒──▒──▒──▒──▒──┬──┬──|                 |─────█─────█─────█─────┬─────|  3/4
 0  .1  .2  ...       8/10                           |──▒──▒──┬──┬──┬──┬──┬──┬──|      2/8
Q3 "Ticks cut the 36 counters into quarters."
 ●●●●●●●●●┃●●●●●●●●●┃●●●●●●●●●┃●●●●●●●●●
```
Check: the answer hop is drawn under the start hops and its end matches (tick), or for Q3 the four quarter
stretches add back to 36.

*For:* a smooth path to decimals, mixed numbers and the 11 number-line/ordering questions later. *Against:* the
lessons draw bars (267 `fractionBars` figures against 7 `numberLine`); sets (90 questions) are awkward on a line;
56 ticks on 340 px are unreadable; "pieces of chocolate" (the storyboard) is lost.

---

## 3. Recommendation: variant B, the fraction wall

- **The picture is the maths.** For fractions, "the same whole, cut into equal pieces" is the idea itself. In B
  every move happens to the bars, and the symbols label what the bars did. In A the child has to translate
  between two places.
- **It keeps the settled rules:** one move per phrase, working notes built from flying copies, history stays
  (faded rows), nothing already on the board shifts (every row has its place from the start), a gentle camera
  down the page, a visual check at the end (the plumb line).
- **A lopsided choice can show its effect** on the same wall: a shorter bar, pieces that don't fit when glued, or
  groups that miss the quarter marks.
- **One mental model covers 231 questions.** A set is a bar whose pieces hold counters, so "3/4 of 36" and
  "3/4 of a bar" look the same, and a bar-model lesson (N > 60) is the same bar with numbers in the pieces.
- **It fits the engine.** Rows are lines, the symbol cell is the left zone, the picture is the right zone, and
  `boardAt`/cursors carry over (section 5).

**What to share with board #2 (general bar model).** One `Strip` primitive in `src/components/living/parts/`:
the same geometry (left-aligned, 36 px tall, radius 10 px, 2 px `line` cuts, whole width set once per scene),
the same brace, the same piece-label type (`typography.label`), and the same inks: `a` = `action` (indigo), `b`
= `strong` (teal), "taken / given away" = `star`, unknown = dashed outline, check = `success`. Board #2 adds
unequal piece widths (`units`) and "?" pieces; this board uses equal pieces and counters. If board #2 picks
other inks, this board follows theirs: the two should look like one family.

---

## 4. Truth rules (`bars/sceneChecks.ts`; run in the unit tests over every bank question, and again before serving)

Picture rules:
1. **One whole.** Every bar in a scene is drawn at the same whole width; a row over 1 is two whole bars stacked
   (never more than 2).
2. **Equal pieces.** `parts` is a whole number, 1 to 48 (pieces at least 5.8 px wide). Counters: `total =
   groups × perGroup`, the same number in every group, `groups` 2 to 10, counters shown only when `total ≤ 60`.
3. **Shading matches the symbols.** For every row with a picture, shaded pieces ÷ parts (across its wholes) equals
   the row's fraction exactly (rationals, not floats). A sum row's runs equal each addend's numerator in order.
4. **Moves keep the amount.** `cut by k`: parts × k and shaded × k, same value. `join by k`: k divides `parts`
   and every run boundary (no glued piece is part shaded, part plain); same value. `gather`: pieces only fly
   between rows with the same `parts` (same piece size), and the count is kept.
5. **The plumb line tells the truth.** A `lineUp` marked "same" is drawn only between rows of equal value; one
   marked "greater" only when the first row really is greater.

Symbol and answer rules:
6. Every row's text matches its tokens; every working note equals what it becomes (`3 × 2 / 4 × 2` is 6/8, `36 ÷
   4` is 9), checked exactly.
7. Every token is shown once; every `from`, `strike`, `lift` and `focus` points at something real (the same
   structural rules as `sceneChecks.ts` today, reused).
8. **The ringed row equals the key.** The value and the written form must match the keyed option text after
   normalising spaces: compare keys stay unsimplified (`4/6`); "simplest form" and "Simplify" answers have
   `gcd(top, bottom) = 1`; `n/n` is written `1`; improper keys stay improper (`11/9`); a whole-number key
   (`27`) rings a whole number.
9. **Three-way agreement.** The generator's answer, the keyed option and the lesson's last `answer` line agree,
   and the lesson's first figure (bars' parts/shaded or set total/groups) matches the parsed question.
10. The scene ends with a check row that is ticked, and the check's value equals what it checks.
11. Speech: no forbidden words (wrong / incorrect / failed / error); only numbers that are on screen or in the
    question; fraction names come from a fixed table (halves to forty-eighths), never made up.
12. Turns: at most 2; one choice that works; every choice that doesn't work has a reply; a drawn breakage is
    always undone and never counts as a row.

**Refusals (the question keeps its ordinary lesson):** more than two fractions or a mixed number in the
question; a missing denominator; a piece count over 48 (the four compares with a common bottom of 56); a sum over
two wholes; a negative result; equal fractions in a compare; counters with `total > 60` when the lesson drew a
`set`; more than 10 groups; any disagreement in rule 9; a lesson whose given or answer line does not parse; a
question the 7 patterns don't match.

---

## 5. Data contract

New files only, plus one registration line per board (after a one-time change that makes `fromLesson.ts`,
`beats.ts` and `TeachPlayer.tsx` look boards up in the registry instead of naming `FlowScene`).

```ts
// src/lib/living/bars/types.ts
import type { Token } from '../types';
import type { Cursor, FlowAsk, Ink, Note } from '../flow';

export interface Frac { n: number; d: number }               // as written, not reduced
export type PieceInk = 'a' | 'b' | 'taken';                   // unshaded pieces have no run

/** Shaded pieces with one identity, left to right (for counters: whole groups). */
export interface Run { id: string; count: number; ink: PieceInk }

export interface BarPicture {
  kind: 'bar';
  parts: number;                 // pieces per whole, 1–48
  wholes: 1 | 2;
  runs: Run[];
  brace?: string;                // "36", "80 marbles"
}
export interface CounterPicture {
  kind: 'counters';
  total: number;                 // counters shown only when ≤ 60
  groups: number;                // 1 (one long bar) or the bottom number; divides total
  runs: Run[];                   // counted in groups
  show: 'counters' | 'numbers';  // numbers: each group shows its count (the barModel look, N > 60)
  item: string;                  // "marbles", "counters"
  marks?: number;                // quarter marks etc. drawn as ticks over the bar
  brace?: string;
}
export type Picture = BarPicture | CounterPicture;

export type PictureMove =
  | { move: 'draw' }                                           // first rows only
  | { move: 'down'; from: string }                             // copy of an earlier row comes down unchanged
  | { move: 'cut'; from: string; by: number }                  // every piece split into `by`
  | { move: 'join'; from: string; by: number }                 // every `by` pieces glued into one
  | { move: 'gather'; from: Array<{ row: string; run: string }> } // copies of runs fly into this row, in order
  | { move: 'group'; from: string }                            // counters slide into this row's groups
  | { move: 'take'; runs: string[] }                           // runs lift out and turn `taken`
  | { move: 'lineUp'; rows: [string, string]; claim: 'same' | 'greater' }; // plumb line

/** What a choice that doesn't work draws for a moment (then it is undone). */
export type Breakage =
  | { show: 'reslice'; row: string; parts: number }        // same count, smaller pieces: the bar comes up short
  | { show: 'raggedJoin'; row: string; by: number }        // glue in 4s: a group straddles the edge or runs out
  | { show: 'wrongGroups'; row: string; groups: number }    // 3 groups under 4 quarter marks: walls miss the marks
  | { show: 'pieceOver'; row: string; onto: string }        // one quarter laid over the eighths covers 2
  | { show: 'shorter'; rows: [string, string] };           // plumb line misses: "≠"

export interface BarAsk extends FlowAsk { breaks?: Record<number, Breakage> }

export interface BarFrame {
  say: string;
  show?: string[];                       // symbol tokens appearing (same meaning as Frame.show)
  from?: Record<string, string[]>;
  notes?: Note[];                        // 'slot' notes above the symbol cell, exactly as in flow.ts
  picture?: PictureMove;
  lift?: string[]; liftInk?: Ink;
  focus?: string[]; focusInk?: Ink;
  ring?: boolean;
  tick?: boolean;
  ask?: BarAsk;
}

export interface BarRow {
  id: string;
  kind: 'solve' | 'answer' | 'check';
  text: string;                          // "2/10 + 6/10", "8/10", "3/4 of 36 = 27"
  tokens: Token[];                       // FracToken, TermToken, plus 'op' tokens for + − > < of ×
  value?: Frac;                          // what the picture is worth (rule 3)
  picture?: Picture;                     // absent: a symbols-only row
  frames: BarFrame[];
}

export interface BarScene {
  kind: 'bars';
  id: string;
  title: string;
  shape: 'add' | 'subtract' | 'compare' | 'equivalent' | 'ofAmount' | 'setLeft';
  answer: { keyed: string; value: Frac };
  rows: BarRow[];
}
// boardAt-style helper, same cursor idea as flow.ts:
export declare function barBoardAt(scene: BarScene, cursor: Cursor): BarBoardState;
```

```ts
// src/lib/living/bars/build.ts: the generator. Pure, exact rationals, fixed sentence templates.
export interface BarSceneInput {
  id: string;
  questionText: string;
  keyed: string;                 // the correct option's text
  given?: string;                // the lesson's first `given` line
  answerLine?: string;           // the lesson's last `answer` line
  figures: FigureSpec[];         // the lesson's figure specs, in order
  firstSay: string;              // the lesson's opening line, kept as the first frame's say
}
export declare function buildBarScene(input: BarSceneInput): BarScene | null;
export declare function whyNotBars(input: BarSceneInput): string | null;   // for the coverage test
```

```ts
// src/lib/living/registry.ts: one entry per board
export interface LivingKind<S extends { kind: string; id: string }> {
  kind: S['kind'];
  nodes: ReadonlySet<string>;                                   // chapters it serves
  fromLesson(qid: string, beats: TeachBeat[], keyed: string, questionText: string):
    { scene: S; intro: TeachBeat[]; story: string[]; after: TeachBeat[] } | null;
  problems(scene: S): string[];                                  // the truth rules
  cursors(scene: S): Cursor[];
  frameAt(scene: S, c: Cursor): { say: string; ask?: FlowAsk };
}
export const LIVING_KINDS = [flowKind, barsKind];               // ← the one registration line

// src/components/living/boards.tsx
export interface LivingBoardProps<S> {
  scene: S;
  cursor: Cursor;
  reduced: boolean;                                // prefers-reduced-motion: nothing flies, cross-fades only
  broken?: { choice: number; key: number } | null; // a turn's drawn breakage, shown then undone
}
export const BOARDS = { flow: FlowBoard, bars: BarBoard };       // ← and its component
```

The scene is built on the server when the lesson is asked for, like `buildLinearScene`; nothing is called at
play time. `livingPlan` keeps its job: one beat per frame, a turn moves to the end of the beat before it.

**Performance.** Only the current row animates. Faded rows draw as one static SVG group, and counters as one path
per group. Pieces fly as group copies (at most 8 flying at once; the 6 teal pieces of Q1 fly as one run).
`transform` and `opacity` only. Reduced motion: each move appears in place, and cuts and glue lines cross-fade in
200 ms.

---

## 6. Child turns

Two per scene at most: turn 1 is a choice with a lopsided option, turn 2 a prediction. The generator writes them
from templates (the lessons' own wording is the model), so the drawn breakage always matches the choice.

| Shape | Turn 1: choice, and what the lopsided option does | Turn 2: prediction |
|---|---|---|
| Add, same bottom (48) | "When we add, what happens to the bottom number?" **It becomes 20:** row 3 is redrawn cut into 20 with 8 shaded. The bar comes up visibly shorter than 6/10 alone (plumb line, "≠"). "We added chocolate and ended up with less. The pieces stay tenths." | Simplest form needed (14): "Which number goes into both 8 and 10?" **4:** gluing in fours leaves 2 tenths over, a ragged end. **5:** the second big piece is half coloured, half plain. Otherwise: "How many pieces altogether?" |
| Subtract, same bottom (9) | Prediction first: "11 pieces, take away 7. How many are left?" | Simplify choice, as above |
| Subtract, different bottoms (2) | "Can we take two thirds from 13 fifteenths straight away?" **Subtract tops and bottoms:** an 11/12 bar appears, longer than the 13/15 we started from. "We took some away and got more." | "Two thirds is how many fifteenths?" |
| Compare (52) | "Is it fair to compare the tops?" When the bigger top loses or the tops are the same (19), choosing "yes" lines the bars up and the plumb line shows the other way round. When the bigger top also wins (33), choosing "yes" lays one big piece over the small ones: a quarter covers two eighths, so "counting tops isn't fair yet". | "Now the pieces match. Which is greater?" |
| Equivalent (30) | "7 became 35. What happens to the top?" **Leave it as 5:** the bar is cut into 35 with only 5 tiny pieces shaded, much shorter than 5/7 (plumb line, "≠"). | "7 times what makes 35?" |
| Fraction of an amount / a set (90) | "What do we do to the 36 first?" **Divide by 3:** the counters slide into 3 groups, and the walls miss the 4 quarter marks over the bar. "Quarters means four equal groups." (Multiply by 4 has no picture, only a reply: "That's more than we started with.") | "So what is three quarters of 36?"; for "left": "What do we do with the 4 given away?" (reply only: the 4 lift out and the 20 left glow) |

Each breakage plays out, Sparky says the gentle line, the breakage is undone and the turn is asked again (SPEC
section 6). No sound plays for a miss.

---

## 7. Coverage estimate for Grade 5

| Phase | What | Questions |
|---|---|---|
| 1 | The 7 template shapes (set left, fraction of an amount, compare, equivalent, add/subtract like, subtract unlike) | 231 − 4 compares over 48 pieces = **227 of 296 (77%)** |
| 1b | Allow 56 pieces (4.8 px) if the phone test reads well | +4 → 231 (78%) |
| 2 | With board #2's bar model: fraction-of-a-whole word problems (`4/7 full, 120 litres needed`, `3/7 + 2/7 + 14 left`) | about +12 of the 16 → about 243 (82%) |
| 2 | Three- and four-term sums with unlike bottoms, `□/8` boxes, `5/4 × 3` (a chain of the same moves) | about +8 of the 19 → about 251 (85%) |

Left out: big-number equivalence (`259/333`, pieces far beyond 48), "which of these" orderings and number lines (a
number-line board later), the hour hand, work and rate, Venn, counting, and the 3 `ai_generated` multi-step
stories. They keep their ordinary lessons. The same generator also fits Grade 4 fractions (the fractions in
`fractionBars` / `set` lessons there) with only a config change, not counted here.

---

## 8. Open questions for the owner

1. **Thin pieces:** four compares need a common bottom of 56 (4.8 px pieces on a 390 px phone). Allow them after
   the phone test, or keep the 48-piece limit and let those four keep their ordinary lesson?
2. **Improper answers** (23 questions, such as 11/9): the bar fills one whole and pours into a second. May
   Sparky say "one whole and two ninths" while the ring shows the keyed 11/9?
3. **How to say fractions:** names ("two tenths", "three quarters") everywhere, or "2 over 10" as many current
   lessons say? Names read better, but they get long past twelfths ("thirty-fifths").
4. **Big sets** (N = 72, 80, 90): numbers in the pieces, as the lessons draw them today, or up to 90 small
   counters?
5. **Ink agreement with board #2:** in today's figures a shaded fraction bar is indigo but a bar model's "taken"
   piece is yellow. Should both Living boards use indigo for "the part we want" and yellow for "taken away"?
