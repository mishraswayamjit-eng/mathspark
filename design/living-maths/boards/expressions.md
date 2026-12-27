# Living Maths board 1: expressions down the page

Status: design, 27 Dec 2026. Read-only survey of the Grade 5 bank, so no code has changed. It builds on
[SPEC.md](../SPEC.md) (Version 2: down the page) and [SCALE-UP.md](../SCALE-UP.md) (step E: BODMAS, integers,
fraction equations).

Scope: simplifying an expression one operation per line (BODMAS, operations, integers, decimals, algebraic
expressions), plus the equation types the linear generator leaves out because the unknown is divided or sits in
a denominator (`169 ÷ x = 13`).

---

## 1. Survey

How I counted: I read the six bank files and every lesson in `src/data/teach/scripts.json` (all 650 questions have
a lesson). Python simulated a one-operation-per-line generator using exact fractions. A question counts as
covered only when all of these hold: the lesson's **first maths line** is the expression; the generator can
simplify it; and the result **equals the keyed option**. Scratch scripts are not in the repo.

### 1.1 Sources

| Chapter | Qs | ai_generated | ipm_textbook | generated variants¹ | authored / past paper / pdf |
|---|---|---|---|---|---|
| gr5_bodmas | 226 | 36 | 13 | 138 | 39 |
| gr5_operations1 | 82 | 34 | 27 | 0 | 21 |
| gr5_operations2 | 117 | 46 | 31 | 0 | 40 |
| gr5_integers | 46 | 26 | 0 | 0 | 20 |
| gr5_decimals | 74 | 39 | 2 | 0 | 33 |
| gr5_algebra | 105 | 3 | 19 | 48 | 35 |
| **Total** | **650** | **184** | **92** | **186** | **188** |

¹ `variant_generator_phase1/2` and `auto_generated_v2`: the answers are computed by Python, so they count as real
sources under the safety rules.

### 1.2 What the lessons actually hold

Each lesson's written lines fall into one of these families. The counts come from separate passes over the
bank, so a few questions may be counted twice.

| Family | Count | What the lesson writes | Example |
|---|---|---|---|
| **A. One expression, simplified** | 179 strict (282 loose²) | The given expression first, then partial lines (`30 − 12 + 12`), then the answer | `EXT_G5_FP_2016_023`: `8 − 4.2 ÷ 6 + 0.3 × 0.4` → 7.42 |
| **B. Substitute, then simplify** | 26 | A label line `x = 7`, the letter expression, then `2 × 7 + 2 − 3` | `VAR2_EXT_G5_WS_01_010_04` |
| **C. Collect like terms** | 15 | `12x + 9 + 2x − 7`, then `12x + 2x = 14x`, `9 − 7 = 2`, answer `14x + 2`, then a test with x = 2 | `VAR2_EXT_G5_WS_B2_005_01` |
| **D. Story chain of single sums** | 181 (80 clean³) | `0 − 6 = −6`, `−6 + 2 = −4` …: each result feeds the next | `G5A_BODMAS_005`: `20 − 6 = 14`, `14 × 2 = 28`, `28 ÷ 4 = 7`, `7 + 3 = 10` |
| **E. One sum or a mental method** | 72 | `3 × 223 = 600 + 60 + 9`, `48 × 375 = 48 × 400 − 48 × 25` | `IPMTB_grade5_ch05_q032` |
| **F. Puzzles and comparisons** | ~73 | "insert brackets", "fill the signs", "which has the least value", true/false statements, place value | `EXT_G5_WS_B4_025`, `G5A_BODMAS_006` |

² "Loose" counts any written line whose value is the key, including lines from the middle of a lesson (`35 × 50 −
35 × 2` for 35 × 48). The generator must start from the first maths line, so only the strict number is used
below.
³ "Clean" means every operand is a number from the question or an earlier result, the chain is 2 to 5 sums long,
and its last result is the key. 67 of the 80 are ai_generated or ipm_textbook.

### 1.3 Shapes in family A (the 179 strict)

| Shape | Count | | Shape | Count |
|---|---|---|---|---|
| `a + b × c − d` | 65 | | `a × b − c` | 6 |
| `a + b × c` | 22 | | `a − b × c + d × e` | 3 |
| `a − b × c + d` | 18 | | `a + b × (c − d) ÷ e − f` | 2 |
| `a ÷ b + c × d` | 12 | | `a − b ÷ (c + d) × e + f` | 2 |
| `a × b + c` | 11 | | nested `[ { ( ) } ]` | 3 |

- Operations per expression: 2 ops 40, 3 ops 103, 4 ops 13, 5 ops 13, 6 to 8 ops 9.
- Features: 38 divide, 21 brackets (3 square or curly), 3 decimals. Median length 14 characters; 10 are over 30
  characters (the longest real one is `72 ÷ 6 × 3 − [15 − {9 − (7 − 2 × 2)}]`, 37).
- Covered by source: 133 generated variants, 33 ai_generated, 8 authored or past paper, 5 ipm_textbook.

### 1.4 What a generator can start from

- **Start line:** the lesson's first write that is maths only (digits, letters, `+ − × ÷ ( ) [ ] { }`). In 181 of
  the loose cases it is exactly the expression. The lesson's later partial lines (`8 − 0.7 + 0.12`) are a free
  cross-check: when the generator's line matches a lesson line, that is extra evidence.
- **Given values:** label lines such as `x = 7` or `x = 3, y = 6`, or `If x = 7` in the question text.
- **Story:** the beats before the start line (often one sentence) become `intro`, as `fromLesson.ts` does today.
- **Turns already there:** almost every BODMAS lesson asks "what do we do first?" with a left-to-right trap. Our
  turn replaces it.
- **Figures:** almost none (1 numberLine in bodmas, 4 in integers, bar models and tables in word problems). Only
  the integer number line is worth bringing into the scene.

### 1.5 Leftover equations (gr5_equations)

None is written literally as `x/3 + 2 = 7`. The real ones are: `IPMTB_grade5_ch09_q034` (`169 ÷ x = 13`, then
`3x`), `q035` (`625/x = 25/1`, then `4x`), `q031` (`3 = 18/c`, then `a + c`), `q032` (`24 = b × 1/2`, then
`b − a`), `EXT_G5_FP_2019_021` (`(m + 6)/11 = m/9`) and perhaps `EXT_G5_WS_B7_021`. `IPMTB_grade5_ch08_q002`'s key
is the equation `x / 7 = 25` itself, so it gets no scene. `q033` (`78 = 13 × N`) is probably covered already
(`tidyEquation` turns it into `13N`). That leaves about **5 questions** for a "multiply both sides" move.

---

## 2. Visual variants

Each sketch is the 390 px phone board (about 38 characters wide). `·` marks a faded earlier line. `[ ]` is a slot
waiting for its result, `┌─┐` a working note, and `⌣` the soft "glue" drawn under a × or ÷ pair (see V1).

### V1. The equals ladder (one operation per line)

The teacher's board: the expression on top, then each new line begins `=` in a left margin column. The margin
`=` is the ladder's spine and the expression version of the equals gate. The next job **lights up** in the ink
for its rank: teal for a bracket, indigo for × and ÷, and the hint ink for + and −. Copies of its two numbers and
its sign fly into a working note above the slot. The note holds for 1.4 s, then drops in as the result. Every
other token comes straight down. When a bracket's contents become one number, the brackets are crossed out on
the line above, and the number drops in without them. Before the first move, each × or ÷ pair gets a soft
underline (the glue): it shows which numbers are spoken for.

Two frames per line: (1) the job lights up and the rest comes down; (2) the working note forms and drops.

**Q1 `EXT_G5_FP_2016_023` (2016 past paper), key 7.42**
```
┌──────────────────────────────────────┐   F0 (lesson's line) "A line with decimals in it, and four
│   8 − 4.2 ÷ 6 + 0.3 × 0.4            │      different signs."
│       ⌣⌣⌣⌣⌣⌣    ⌣⌣⌣⌣⌣⌣⌣              │   F1 lift 4.2 ÷ 6: "Times and divide go first. Start
│                                      │      on the left: four point two divided by six."
│          ┌───────┐                   │      8 −  and  + 0.3 × 0.4 drop straight down.
│          │4.2 ÷ 6│                   │   F2 note → 0.7: "Four point two divided by six is
│ = 8 −    [ 0.7 ]   + 0.3 × 0.4       │      zero point seven."
└──────────────────────────────────────┘
┌──────────────────────────────────────┐   F3/F4 "Now the times. Zero point three times zero
│ · 8 − 4.2 ÷ 6 + 0.3 × 0.4            │      point four is zero point one two."
│ · = 8 − 0.7 + 0.3 × 0.4              │   F5/F6 "Only plus and minus are left, so we go
│   = 8 − 0.7 + 0.12                   │      left to right. Eight minus zero point seven
│   = 7.3 + 0.12                       │      is seven point three."
│   = 7.42  ◯                          │   F7/F8 "Seven point three plus zero point one two
└──────────────────────────────────────┘      is seven point four two." Ring.
```
Check, using piles because a plus follows a minus. The line `8 − 0.7 + 0.12` is copied down. Its plus terms fly
into an indigo zone and its minus terms into a teal zone (the two zones of version 2):
```
│   ✓  [ 8 + 0.12 ]  [ − 0.7 ]           "Put the adds together and the take-aways together.
│        8.12        − 0.7               Eight plus zero point one two is eight point one two.
│      = 7.42   ✓  (green =)             Take away zero point seven: seven point four two. Same answer!"
```

**Q2 `G5A_BODMAS_003` (authored), key 27.** This is the length stress test: 37 characters, so the font is about
16 px.
```
│   72 ÷ 6 × 3 − [15 − {9 − (7 − 2 × 2)}]   "Brackets inside brackets. We start in the middle."
│ = 72 ÷ 6 × 3 − [15 − {9 − (7 − 4)}]       lift 2 × 2 (teal round bracket lit): "Inside the round
│ = 72 ÷ 6 × 3 − [15 − {9 − 3}]               bracket, times first. Two times two is four."
│ = 72 ÷ 6 × 3 − [15 − 6]                   "Seven minus four is three." ( ) crossed out above.
│ = 72 ÷ 6 × 3 − 9                          "Nine minus three is six." { } crossed out.
│ = 12 × 3 − 9                              "Fifteen minus six is nine." [ ] crossed out.
│ = 36 − 9                                  "Divide and times, left to right: seventy two ÷ six is
│ = 27  ◯                                     twelve." … "twelve times three is thirty six." …
```
7 lines, 16 moves plus the check, about 3 minutes. The camera keeps the line being built just above the middle.
Check (undo, because no plus follows a minus): `27 + 9` is written beside the ring, its result `36` flies up and
lands on the `36` two lines above, and a tick goes on that line. Said: "Undo the last step: twenty seven plus nine
is thirty six. That is where we were."

**Q3 `VAR2_EXT_G5_WS_01_010_04` (generated variant), "If x = 7, find 2x + 2 − 3", key 13**
```
│ ┌ x = 7 ┐  (given card, top right)        F0 "x is seven. Let us work out two x plus two minus three."
│   2x + 2 − 3                              F1 lift 2x: "Two x means two times x."
│ = 2 × 7 + 2 − 3                           F2 the 7 flies from the card into x's place; a × appears
│ = 14 + 2 − 3                                between 2 and 7, lit: "Put seven in for x."
│ = 16 − 3                                  then the ladder: "Two times seven is fourteen." "Fourteen
│ = 13  ◯                                     plus two is sixteen." "Sixteen minus three is thirteen."
```
Check: undo, `13 + 3` gives 16 and lands on 16, with a tick.

### V2. The underbrace tree (plan first, then collapse in place)

The expression is written once and never rewritten. A narrow strip on the left lists the order `( )  × ÷  + −`
and lights the rank in use. First a plan pass: one numbered badge per phrase is placed on each operator in the
order it will be done. Then the doing: an underbrace is drawn under each job, and its result is written beneath
it. Later braces reach down to earlier results. The tree grows downward and the answer lands at the bottom.

**Q1 `EXT_G5_FP_2016_023`**
```
│ ( )    8 − 4.2 ÷ 6 + 0.3 × 0.4          plan: ① on ÷ "Job one: the divide." ② on × "Job two: the
│ × ÷ ●    ③    ①    ④     ②             times." ③ on − ④ on + "Then left to right."
│ + −        └──┬──┘     └──┬──┘          brace ① → 0.7, brace ② → 0.12 (strip lights × ÷)
│              0.7        0.12
│      └───┬───────┘                      brace ③ joins 8 with 0.7 → 7.3 (strip lights + −)
│         7.3
│          └─────────┬──────────┘         brace ④ joins 7.3 with 0.12 → 7.42, ringed
│                  7.42 ◯
```
**Q2 `G5A_BODMAS_003`**: the braces nest five deep under `[15 − {9 − (7 − 2 × 2)}]`, and the results 4, 3, 6, 9
stack in a column about 3 characters wide. At 16 px the badges ① to ⑦ overlap the bracket glyphs. Readable only
in landscape. **Q3 `VAR2_EXT_G5_WS_01_010_04`**: a brace under `2x` with the note `2 × 7` gives 14, then 16, then
13: neat and short.
Check: replay the badges in order on a copy, or use the piles check from V1.

### V3. Ladder with a number-line strip (integers and plus/minus runs)

This is V1's ladder with a concrete twin pinned under the working: a number-line strip (the existing
`numberLine` figure: at most 40 ticks, with an automatic step). A marker sits on the current running value. Each
+ or − move is a hop, drawn as one arc labelled `+7`, that starts with the working note and lands as the result
drops into the ladder. The camera never pans the strip. The strip is used only when every value in the plus and
minus part is an integer and the range fits in 40 ticks.

**`G5A_INTEGERS_016` (authored), "−2 °C, rises by 7", key 5 °C**
```
│   −2 + 7                                "It starts at minus two."  marker drops on −2
│ = 5  ◯                                  "Plus seven: seven steps up the line." arc +7, note −2 + 7
│                                         "Minus two plus seven is five."
│  ─┼──┼──●──┼──┼──┼──┼──┼──┼──▲──┼──┼─   (strip from −3 to 8, marker ● at −2, then ▲ at 5)
│  −3    −2  −1  0   1   2   3   4   5    check: hop back −7 lands on −2, tick
```
**`G5A_INTEGERS_014` (authored), `(−6) + 9`, key 3.** It follows the lesson's own "make zero" method:
`= (−6) + 6 + 3` (note `9 = 6 + 3`), then the hop of +6 lands on 0 (`= 0 + 3`), then +3 lands on 3. Said: "Six
steps take us to zero. Three more take us to three."
**`VAR2_EXT_G5_WS_01_010_04`**: the strip appears only for the plus and minus part, `14 + 2 − 3` (range 12 to
17): hop +2 to 16, then hop −3 to 13.

---

## 3. Recommendation: V1, the equals ladder, with V3's strip for integer scenes only

- **It is version 2 as the owner already approved it.** It flows down the page, keeps faded history, shows a
  working note before the result, and nothing on the board shifts. The engine already does notes, crossings-out,
  rings and ticks, and `boardAt` needs no new logic.
- **V2 is the in-place morph the owner found hard to follow in version 1.** All the action happens under one
  long line, there is no line-by-line history, and the long nested lines that most need help are the ones that
  crowd worst at 390 px.
- **V3 is not a board, it is a twin.** It shines on integers (39 of 46 integer lessons already write
  negative-number running sums) and means little for `0.3 × 0.4`. Ship the ladder first, then add the strip as an
  optional `numberLine` on the scene.
- **Two borrowed details:** V2's rank ink (bracket, × ÷, + −) colours the lift in V1, and the glue underlines
  make the child's turn visible (section 6).

---

## 4. Truth rules and refusals

`src/lib/living/expr/checks.ts` returns a list of problems. An empty list means the scene may be served. It runs
in the unit tests over every bank question, and again in the lesson route, as `sceneProblems` does today. Every
calculation uses exact rationals (`build/rational.ts`) and never floating point.

**A scene is untrue, and is refused, when any of these happens:**
1. A line's text does not match its tokens (each bracket keeps its glyph: `( [ {`).
2. A solving line's value differs from the start line's value. For like terms: a different polynomial, compared
   coefficient by coefficient. For substitution: the line with the given values put in.
3. A line does more or less than **one job**. The new line must equal the line above with exactly one adjacent
   `number op number` inside one group replaced by its result. The only extra allowed is removing the brackets
   around a group that has become a single number.
4. The job breaks **the order** being taught. It must sit in an innermost group (no bracket inside it). It may
   not be + or − while a × or ÷ remains in that group. It must be the leftmost job of its rank in that group.
   The checker tests this from the tokens on its own; it does not reuse the generator's tree walk.
5. A working note does not exactly equal the token it becomes, or a source points at nothing (the existing
   rules).
6. A token is not shown exactly once, or something lights up before it is shown (the existing rules).
7. The last solving line is not a single number, or the simplest form for like terms, or it does not equal the
   **keyed option** (one number in the option text; `15 2/3` and expression keys are compared exactly).
8. A middle result is a non-terminating decimal, has more than 3 decimal places, is a division by zero, or is
   negative outside the integers chapter.
9. A narration value is not on the board at that moment. Templates carry their values, so this is checked on
   the values, not by parsing words. A narration or reply also fails if it uses a forbidden word.
10. A turn has more than one choice that works, or a trap choice whose line is worth **the same** as the start
    (`10 + 8 × 1` vs `(10 + 8) × 1`, both 18). The turn is then dropped, not the scene.
11. The check does not end equal to the ring with a tick, or the piles do not add up exactly.
12. The phone budget is broken: a line over 38 characters, more than 8 jobs, or more than 8 tokens doing
    something new in one frame.

**Refused at the input (the question keeps its ordinary lesson):** `of` (`3/5 of 25`); fractions written `a/b`
inside the expression; a vinculum (`bar(5 − 1)`); implicit multiplication of numbers (`8[2 + …]`, `2(5 + 7)`); a
start line that is not the lesson's first maths line or comes after its answer; a key that is not one number
(statements, signs, "none of these"); missing signs (`□`); comparisons between options; more than one letter
without given values; and mental-method rewrites (family E).

---

## 5. Data contract

### 5.1 Scene types: new file `src/lib/living/expr/types.ts`

Expressions need operator tokens (`×`, `÷`) and bracket glyphs, which the signed-term `Token` cannot hold, so the
scene gets its own token type. It reuses `Frame`, `Note` and `Ink` from `flow.ts`, and `boardAt` unchanged.

```ts
import type { Frame, Ink } from '../flow';
import type { StepAsk } from '../types';

export type ExprOp = '+' | '−' | '×' | '÷';
export type ExprToken =
  | { kind: 'num'; id: string; text: string }                 // "4.2", "12", "−6" (written "(−6)" after an op)
  | { kind: 'var'; id: string; coef: string; letter: string } // "2x" (coef "2"), "x" (coef "1"), "14x"
  | { kind: 'op'; id: string; op: ExprOp }
  | { kind: 'open'; id: string; glyph: '(' | '[' | '{' }
  | { kind: 'close'; id: string; glyph: ')' | ']' | '}' };

/** What a choice that doesn't work does on the board. */
export interface ExprTrap {
  takes: [string, string, string];    // operand, op, operand on the line above
  heldBy?: string;                    // the × ÷ or bracket holding an operand: its glue stretches and snaps back
  text: string;                       // the line that move would make
  value: string;                      // its exact value; the checker requires value ≠ scene.value
}
export interface ExprAsk extends StepAsk { traps?: Record<number, ExprTrap> }

export type ExprFrame = Omit<Frame, 'ask'> & {
  ask?: ExprAsk;
  hop?: { from: string; to: string; ink?: Ink };   // number-line twin (V3)
  piles?: { plus: string[]; minus: string[] };     // piles check: line-above ids into the two zones
};

export interface ExprLine {
  kind?: 'start' | 'subst' | 'solve' | 'check';    // default 'solve'
  text: string;
  tokens: ExprToken[];
  frames: ExprFrame[];
  /** Check lines only: tokens from this index on sit in the second zone (the minus pile). */
  split?: number;
}

export interface ExprScene {
  board: 'expr';
  id: string;
  title: string;
  value: string;                                   // exact, as written: "7.42", "13", "14x + 2"
  given?: { letter: string; value: string }[];     // the "x = 7" card
  numberLine?: { min: number; max: number; step: number };
  check: 'piles' | 'undo' | 'testNumber';
  lines: ExprLine[];
}
```

### 5.2 Generator input: `src/lib/living/build/expression.ts`

```ts
export interface ExprSceneInput {
  id: string;              // question id: scene id and stable choice order
  node: string;            // chapter: allows negatives (gr5_integers) and the number line
  start: string;           // the lesson's first maths line, as written: "72 ÷ 6 × 3 − [15 − {9 − (7 − 2 × 2)}]"
  given?: Record<string, string>;  // from "x = 7" lines or "If x = 7" in the question
  firstSay?: string;       // the lesson's sentence on the beat that writes `start`
  keyed: string;           // the correct option's text
}
export function buildExpressionScene(input: ExprSceneInput): ExprScene | null;  // null = refuse
export function whyNotExpression(input: ExprSceneInput): string | null;          // for coverage reports
```
The adapter `src/lib/living/expr/fromLesson.ts` finds `start`, `given` and `intro` exactly as
`livingFromLesson` does for equations, and returns the same `LivingLesson` shape (`intro`, `story`, `after`,
`solvedOps`). Leftover equations go in `src/lib/living/build/reciprocal.ts`. It emits an ordinary `FlowScene`
with a new "multiply both sides" step (a sticky `× 7` in both zones; the `7` under `x` is crossed out; the note
`25 × 7` drops as `175`). For `169 ÷ x = 13` it multiplies both sides by `x` and then divides. Its extra check: the
line before the multiply is true at the answer, x ≠ 0, and the line after passes `solveLinear`.

### 5.3 Board props and the registry

```ts
// shared by every board: what TeachPlayer passes
export interface LivingBoardProps<S> {
  scene: S; cursor: Cursor; cursorKey: number; animate: boolean; reducedMotion: boolean;
  picked: { line: number; frame: number; choice: number } | null;  // the board draws its own lopsided/trap
  size?: 'tall' | 'compact';
}
// src/components/living/ExprBoard.tsx: default export (p: LivingBoardProps<ExprScene>) => JSX
```
**Registry (created once, shared by all six boards):** `src/lib/living/registry.ts` (server) maps `board` to `{
nodes, fromLesson, problems }`. `src/components/living/boards.tsx` (client) maps `board` to a `next/dynamic`
component. Adding this board is **one line in each**.

**Small edits to shared files (listed in full):**
1. `flow.ts`: add `board?: 'flow'` to `FlowScene`, and widen `boardAt` and `allCursors` to a structural
   `SceneLike` (`lines[].tokens[].id`, `lines[].frames`). Types only.
2. `beats.ts`: `LivingLessonData.scene` becomes the registry's union, and turns are read as `StepAsk`.
3. `fromLesson.ts`: `LIVING_NODES` and `buildLinearScene` are replaced by a lookup of the builder by node.
4. `sceneChecks.ts`: `sceneProblems` sends each scene to its board's `problems`.
5. `TeachPlayer.tsx`: renders the registry's board, and passes `picked` instead of computing `lopsidedFor`.

Tests: `src/lib/__tests__/livingExpr.test.ts` runs the generator over all six chapters and the leftover equation
questions. Every served scene must pass the checks, and coverage must not fall below a floor.

---

## 6. Child turns (at most two per scene)

1. **"Which job first?"** (an order choice, asked before the first job, or before the first job inside the
   innermost bracket). The choices are the job the rules pick, the leftmost job (the left-to-right trap), and,
   when there is one, a job with a glued operand (`6 + 0.3`). It is offered only when every trap changes the
   value (rule 10).
   - **The lopsided option plays out.** The copies set off toward a note `8 − 4.2`, but the 4.2 is glued to
     `÷ 6`. The glue underline stretches like a rubber band and the copy snaps back, and the margin `=` of the
     line being built turns into a red, shaking `≠`. Sparky: "See how the divide is holding on to the four point
     two? Divide holds its numbers tighter than minus, so it goes first." The move is undone and the scene
     carries on with the right job.
   - **In the plus and minus part,** the trap is "plus first" (`20 − 5 + 3` taken as `5 + 3`). The `−` is drawn
     as stuck to the 5. When the 5 leaves, the `−` stays behind in front of the 8, giving `20 − 8`, and the
     margin shows `≠`. Said: "The minus belongs to the five only. Left to right keeps each sign with its own
     number."
2. **Prediction** (one result, before its note drops): "What is zero point three times zero point four?" The
   choices are the value, ×10 and ÷10 (`0.12 / 1.2 / 0.012`) for decimals; for integers, the value with the
   other sign. In substitution scenes: "What does two x mean when x is seven?" with `2 × 7 / 27 / 2 + 7`. Picking
   `27` drops the 7 beside the 2 as `27 + 2 − 3`, and the margin shows `≠`.
3. **Number line (V3), in place of turn 2:** "Which way do we hop for minus three?" (left or right). If right,
   the marker lands on 19 while the ladder says 13, and the margin `≠` appears between the two.

The kind replies use the tone rules: never wrong, incorrect, failed or error.

---

## 7. Coverage estimate (Grade 5)

| Chapter | Qs | Ladder (A+B+C) | + story chains (D) | + number line | Best case |
|---|---|---|---|---|---|
| gr5_bodmas | 226 | **175** | +2 | | 177 (78%) |
| gr5_algebra | 105 | **41** (26 B, 15 C) | | | 41 (39%) |
| gr5_operations1 | 82 | 2 | +31 | | 33 (40%) |
| gr5_operations2 | 117 | 0 | +23 | | 23 (20%) |
| gr5_decimals | 74 | 2 | +19 | | 21 (28%) |
| gr5_integers | 46 | 0 | (5) | +26 | 26 (57%) |
| **Six chapters** | **650** | **220 (34%)** | **+75** | **+26** | **~321 (49%)** |
| gr5_equations leftovers | 23 | ~5 (`reciprocal.ts`) | | | ~5 |

- **The ladder alone** covers 220. By source: 170 generated variants, 33 ai_generated, 9 ipm_textbook and only 8
  authored or past paper.
- **Left out:** puzzles and comparisons (about 30 in bodmas: insert brackets, fill the signs, which is greatest,
  statements, and most real IPM past-paper BODMAS items); single sums and mental methods (72, better on a column
  or area board); `of` and fraction expressions (about 8); negative middle results in nested brackets (about
  10); non-terminating division (3); answers given in words.
- **Refusals inside family A** (strict run): 30 where the value is not the keyed option, 10 implicit
  multiplication or unreadable, 10 negative middle result, 3 non-terminating, 1 too long.

---

## 8. Open questions for the owner

1. **Story chains:** 80 word problems solved as a chain of single sums (67 of them ai_generated or
   ipm_textbook). Do they belong on this board, as a carry-down chain, or with a word-problem board?
2. **Negative middle results** in nested brackets (`2 − (3 + 2) = −3`, about 10 real past-paper questions):
   allow them with integer wording, or keep refusing outside the integers chapter?
3. **Scene length:** one operation per line makes `G5A_BODMAS_003` 7 lines and about 3 minutes. Is that OK, or
   should two independent jobs at the same level share a line (two notes at once, as the lesson writes
   `30 − 12 + 12`)?
4. **Number-line strip:** build it with this board (+26 integer questions), or in a second pass?
5. **Puzzles next?** Most real IPM BODMAS items are "insert brackets / fill the signs / which is greatest". A
   "try each option" mode (a mini-ladder per option, ending in `=` or `≠` against the target) would reach them.
   Is that worth doing next?
