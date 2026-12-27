# Board 5: the place-value chart and column sums

Status: design only, 27 Dec 2026. Nothing here is built. It follows SPEC.md (version 2: down the page) and
SCALE-UP.md (generators, truth checks, refusals), and plugs into the same player (`TeachPlayer`, `livingPlan`).

**In one paragraph.** One board covers both place value and the written column methods. It is a grid of
labelled columns (Lakhs | Thousands | Ones | point | tenths…), the same chart 152 Grade 5 lessons already show
as a still figure. Every digit is a token with an identity, sitting in a cell. Three kinds of move run on that one
grid: **light and value** (a digit's column gives it its worth: `7 × 10` drops in as `70`, written under it in
the same columns), **slide** (×10 moves every digit one column left; ÷10 moves them right; the point stays
still), and **regroup** (a carry chip flies left; a borrow strikes the lender, writes the smaller digit above it,
and a `10` chip flies right). Column sums are rows stacked in the same grid, so the alignment is free.

---

## 1. Survey (Grade 5 bank, read 27 Dec 2026)

Four chapters, 519 questions, every one with an "Explain it to me" lesson.

| Chapter | Questions | ai_generated | ipm_textbook | Real sources (PYQ, variant, authored, pdf) |
|---|---|---|---|---|
| gr5_placevalue | 246 | 33 | 44 | 169 (103 variant_generator, 38 past papers, 18 authored, 10 pdf) |
| gr5_operations1 | 82 | 34 | 27 | 21 |
| gr5_operations2 | 117 | 46 | 31 | 40 |
| gr5_decimals | 74 | 39 | 2 | 33 |
| **Total** | **519** | **152** | **104** | **263** |

ipm_textbook rows only reach children when `AI_TEXTBOOK_SERVE` is on (default off). Scenes for them are
generated and tested anyway, but they don't count towards real reach.

### 1a. Place value: question shapes (246)

Sorted by keywords in the question text, then checked against the lesson (count / of which ai+ipm):

| Shape | Count | ai+ipm | Generator? | Example |
|---|---|---|---|---|
| Place value of one digit ("the 7 in the tens place") | 68 | 6 | **Yes** | VAR_EXT_G5_WS_01_001_03: 13773, the 7 in tens → 70 |
| "How many times" one place value is another | 35 | 9 | **Yes** (two values, then ÷; same digit = a slide) | VAR_EXT_G5_WS_01_002_04: 300 ÷ 20 = 15 |
| Which number has digit sum N (pick an option) | 25 | 0 | No (option checking, not place value) | VAR_EXT_G5_WS_01_001_02 |
| Greatest / smallest n-digit number, ± another | 18 | 18 | **Yes** (fill with 9s / 1 then 0s, then a column sum) | IPMTB_grade5_ch02_q030: 99,999 + 1 |
| Difference of two place values | 17 | 14 | **Yes**, except 3 clue puzzles | IPMTB_grade5_ch02_q025: 70,000 − 7 = 69,993 |
| Form greatest / smallest (odd, even) number from digits | 13 | 10 | Partly (5): digits sort into columns | EXT_G5_FP_2017_033: 74205 |
| Odd / even "nth number after (x + 37)" | 11 | 2 | No (algebra, not this board) | EXT_G5_FP_2017_028 |
| Face value vs place value | 10 | 9 | **Yes** | AIGEN …24226af4: face 7, place 7,000 |
| Sum of place values | 4 | 4 | **Yes** | IPMTB_grade5_ch02_q037: 90,000 + 900 |
| Swap / insert / reverse digits, how much bigger | 4 | 1 | **Yes** (cells swap or slide, then subtract) | EXT_G5_FP_2018_002: 432541 − 43541 |
| Rounding | 4 | 1 | No (a number line suits it better) | G5A_PLACEVALUE_006 |
| Indian ↔ international, crores and millions | 3 | 1 | Later (only 3 questions) | G5A_PLACEVALUE_003 |
| Roman numerals | 2 | 0 | No | G5A_PLACEVALUE_004 |
| Digit-clue puzzles, counting, primes, divisibility, palindromes | ~32 | ~10 | No (logic, not movement) | G5A_PLACEVALUE_010 |

**What the lessons already hold for a generator:**
- 152 place-value lessons have exactly one `placeChart` figure. 141 of them highlight digits (74 one digit, 65
  two, 2 three), so **the chart's `number` plus `highlight: ['d3']` already says which digit is meant**: no
  parsing of the question text is needed.
- All 152 charts are whole numbers: 119 have 5 digits and 25 have 6 to 8 (Indian periods matter). No Grade 5
  lesson draws a decimal chart, though 43 lessons in other grades do.
- In 146 of the 152 the keyed answer is either the result of a written line `a op b = c` (136: × 69, ÷ 33,
  − 27, + 7) or the chart's number itself (10). 137 lessons write the digit-times-place line (`7 × 10 = 70`),
  which is exactly the "value" move.
- Lessons that borrow across zeros write the column work as labelled lines ("Ones: 11 − 6 = 5", "7 lakhs → 6
  lakhs, 9 ten-thousands, 10 thousands", IPMTB_grade5_ch05_q004). The board shows this as movement instead.

### 1b. Column arithmetic in operations 1, operations 2 and decimals

The lessons write their working as single-operation lines. Counting the lines that need a written column method
(+ or − with a 3-digit operand or a decimal; × of a multi-digit number), by question:

| Line shape | ops1 (82) | ops2 (117) | decimals (74) |
|---|---|---|---|
| Addition with carrying | 57 | 46 | 4 + 36 decimal |
| Addition, no carrying | 33 | 39 | 5 + 16 decimal |
| Subtraction with borrowing | 50 | 42 | 3 + 27 decimal |
| Subtraction, no borrowing | 29 | 22 | 2 + 7 decimal |
| × by 10, 100, 1000 (a slide), not digit × place | 4 | 55 | 14 |
| × multi-digit by 1 or 2 digits (2×2: 54, 2×3: 54 in ops2) | 11 | 100+ | ~60 decimal × |
| Several numbers added in one line (`1234 + 2341 + 3412 + 4123`) | 21 | 7 | 14 |
| Lessons with a ÷ line (long division, not this board in v1) | 10 | 37 | 24 |

The keyed answer is the result of a column-method line in 62 of 82 ops1 lessons, 75 of 117 ops2 and 45 of 74
decimals. Most of these are **the last step of a 2 to 4 step word problem**: the earlier steps are the story.
Decimals also has the purest slide questions (G5A_DECIMALS_013 to 015: `4.6 × 10`, `3.25 × 100`, `57 ÷ 10`)
and "Given 168 × 54 = 9072, find 0.9072 ÷ 16.8" (EXT_G5_FP_2023_030), which is a pair of slides.

---

## 2. Three visual variants

Phone frame: 390 px, about 38 characters across in these sketches. `▓` = lit in the move's colour (indigo
`a`), `░` = faded history, `[ ]` = a choice button.

### Variant A: the place-value chart with sliding digits (symbolic)

The grid is the board. The period gaps in the grid are where the commas go in the written number underneath, so
Indian commas come for free. Rows stack down the grid, line under line, the way SPEC version 2 flows.

**A1. VAR_EXT_G5_WS_01_001_03**: "In 13773, the place value of the 7 in the tens place?" Key `70`.

```
1 "This is thirteen thousand seven hundred seventy three."     digits drop into their cells
 ┌────────────────────────────────────┐
 │  Thousands │      Ones             │
 │  TTh  Th   │  H    T    O          │
 │ ┌───┬───┐ ┌───┬───┬───┐           │
 │ │ 1 │ 3 │ │ 7 │ 7 │ 3 │  13,773   │
 │ └───┴───┘ └───┴───┴───┘           │
2 "Count from the right: ones, tens."  O then T header light; the tens column tints ▓
 │ │ 1 │ 3 │ │ 7 │▓7▓│ 3 │           │   the other 7 (hundreds) stays plain
3 ASK "What is each one in the tens column worth?"  [1] [10] [100]
4 "Each one here is worth ten."         the T header turns into "10"
5 "Seven tens: seven times ten."        copies of the 7 and the 10 fly into a note under the column
 │                 ┌──────┐           │
 │                 │7 × 10│           │
6 "That makes seventy."                 the note drops into a value row, in the same columns
 │ │ 1 │ 3 │ │ 7 │ 7 │ 3 │           │
 │             ·   ▓7▓   0    = 70    │   the 0 fills the ones cell: one place to its right
7 CHECK "Break the number into its parts."   each digit drops its own value row (staggered)
 │ 1   0   0   0   0                  │
 │     3   0   0   0                  │
 │         7   0   0                  │
 │            (7   0)   ← ringed      │
 │                 3                  │
8 "Add the parts back: thirteen thousand seven hundred seventy three."  sum row = top row, ✓
```

**A2. EXT_G5_FP_2023_020**: "What must be subtracted from 3042 + 869 to get 2165?" Key `1746`. The lesson's
own intro beats (the story, 3042 + 869 = 3911, the bar model and its choice) play on the ordinary board; the
scene takes over at the answer line `3911 − 2165 = 1746`, replacing the lesson's chunked working.

```
1 "Three thousand nine hundred eleven on top, two thousand one hundred sixty five under it."
 │      Th   H    T    O              │
 │       3   9    1    1              │
 │  −    2   1    6    5              │
 │     ───────────────────            │
2 ASK "Start with the ones. One take away five?"  ones column ▓
       [Borrow a ten]  [Five take away one]  [Write zero]
3 "Borrow one ten. The tens go from one to zero."  the tens 1 is struck, a small 0 written above
 │                 0   ¹              │   a "10" chip flies on an arc from tens to ones;
 │       3   9   ̶1̶   11              │   the ones 1 becomes 11 (the chip lands as a small 1)
 │  −    2   1    6    5              │   value badge beside the top row pulses: "still 3,911"
4 "Eleven take away five is six."      note "11 − 5" over the answer cell, then 6 drops in
 │     ───────────────────            │
 │                      6             │
5 "Tens: zero take away six. Borrow again, from the hundreds."  9 struck → 8; 10 chip → tens
6 "Ten take away six is four."          4 drops in
7 "Hundreds: eight take away one is seven."   7 drops in
8 "Thousands: three take away two is one."    1 drops in, ring
 │       3  ̶9̶8 ̶1̶0  ̶1̶11             │
 │  −    2   1    6    5              │
 │     ───────────────────            │
 │      (1   7    4    6)             │
9 CHECK "Add it back." the top rows fade to ░; 1746 and 2165 copy down into a new block
10 "Six and five make eleven: one down, one carried."  carry chip flies to the tens
11 "Four, six and the one make eleven: one down, one carried."
12 "Seven, one and one make nine. One and two make three."
 │      ░3   9    1    1░  ← flies down │
 │       3   9    1    1   ✓  green =  │   the sum row matches the top number
```

**A3. G5A_DECIMALS_014**: "What is 3.25 × 100?" Key `325`.

```
1 "Here is three point two five."       H T O · t h chart, digits drop in
 │   H    T    O  ·  t    h           │
 │             3  ·  2    5           │
2 ASK "Times a hundred. Which way will the digits slide?"  [Left, worth more]  [Right, worth less]
3 "Times ten: every digit moves one place to the left."   all three glide together; the point stays
 │        3    2  ·  5                │   value badge: 32.5
4 "Times ten again."                    glide again
 │   3    2    5  ·                   │   value badge: 325
5 "Three point two five times a hundred is three hundred twenty five."   ring
6 CHECK "Share it back by a hundred: two places to the right."  a faded copy slides back onto row 1, ✓
```

The rule a child takes away: **the digits move, the point stays.** The lesson's own line ("the point moves two
places") is said in the caption of beat 5 as "it looks as if the point jumped two places".

### Variant B: place-value disks (concrete and pictorial)

Each column holds small disks labelled with the column's worth (`1`, `10`, `100`, `1,000`, `10,000`, `0.1`). The
number of disks is the digit. Regrouping is physical: ten disks merge into one disk in the next column, or one disk
bursts into ten. It is storyboard C's money tray, but the disks scale past ₹2,000 notes, which don't exist.

```
B1 13773 "What are the seven tens worth?"     B2 3911 − 2165 "One take away five? Break a ten."
 │ TTh  Th   H    T    O     │              │ Th   H    T    O        │
 │ ⑩k  ①k  ⑴⑴⑴ ⑩⑩⑩ ①①①   │              │ ⓚⓚⓚ ⓗx9  ⑩   ①       │
 │      ①k  ⑴⑴⑴ ⑩⑩⑩       │              │            ↘ bursts    │
 │      ①k  ⑴   ▓⑩▓        │              │ ⓚⓚⓚ ⓗx9   ·  ①①①①①① │
 │  seven 10-disks slide    │              │                ①①①①①  │
 │  into one bundle: "70"   │              │  five ones slide off to │
 └──────────────────────────┘              │  the "taken" tray: 6 left│

B3 3.25 × 100 "Every disk becomes worth a hundred times as much."
   ③ ones → 3 hundred-disks, ② tenths → 2 ten-disks, ⑤ hundredths → 5 one-disks: each hops two columns left.
Check (all three): count the disks column by column; in B2 the taken disks slide back and regroup into 3911.
```

Strong for the *why* of regrouping. Weak for this bank: 144 of the 152 charts have 5 or more digits, so a
number such as 69,993 needs 36 disks and the child counts instead of reading. Long multiplication has no disk
picture a phone can hold.

### Variant C: the spike abacus (Indian classroom)

Vertical spikes, one per column, beads stacked on each. Familiar from Indian classrooms and abacus classes.

```
C1 13773: spikes 1-3-7-7-3; the tens spike glows; "seven beads, each worth ten"; label "70" rises off it.
C2 3911 − 2165: one bead lifts off the tens spike and ten beads drop onto the ones spike (it holds 11 for a
   moment, overfull on purpose); five beads slide off; and so on, ending 1-7-4-6.
C3 3.25 × 100: the bead stacks glide two spikes to the left as a group; the point marker stays.
Check: the beads that were taken come back and the spikes read 3-9-1-1 again.
```

Every bead looks the same, so its worth lives only in the spike label. It doesn't map onto the written column
method the IPM papers test, and a 9-digit number is 81 beads.

---

## 3. Recommendation: Variant A, with one disk close-up per scene

Choose **A, the chart with sliding digits**, and borrow from B one thing: at the **first** regroup of a scene,
a small close-up (two columns, at most 11 disks) shows one ten bursting into ten ones while the digit chips do the
same move in the grid. After that, regroups are digit moves only.

Why:
- **It scales.** Lakhs, crores and three decimal places fit at 29 px a column. The bank is mostly 5 to 8 digits.
- **One grid, three move families.** Place value, slides and column sums are the same cells. A child who has
  seen `7 × 10` drop in as `7 0` under the tens column already understands why carrying goes left.
- **It is the exam method.** IPM questions test the written column method and digit reasoning, not counting.
- **It fits the engine.** Digits are tokens with ids, chips are notes, the ring and tick exist, and history stays
  on the board, faded. It needs about 40 animated elements at most, inside the budget.
- **Children have already seen it.** 152 lessons show this chart as a still picture. Living Maths makes it move.

### Where board 1 (expressions) stops and this board starts

| This board (#5) | Board 1 (expressions down the page) |
|---|---|
| Every place-value idea: worth, face vs place, slides, comparing digits, Indian and international periods | Order of operations, brackets, integers, fractions |
| A **single** operation on multi-digit numbers: `+` (up to 4 rows), `−`, `×` (multi-digit by up to 2 digits), `×`/`÷` by 10, 100 or 1000; decimals lined up on the point | Any line with two or more different operations, or brackets: `(66 + 77 + 88 + 99) ÷ (11 + 22 + 33 + 44)` |
| gr5_placevalue, and single-operation lines in ops1, ops2 and decimals | gr5_bodmas, gr5_integers, and multi-operation lines anywhere |

The adapter picks one board per lesson in v1. Later, board 1 can open a column close-up when one of its working
notes is a single operation that needs regrouping (`3042 + 869`): the close-up's result row flies back into board
1's note. The `ColumnScene` contract below already supports being played as a close-up (`inset: true`).

---

## 4. Truth rules (`src/lib/living/column/checks.ts`) and refusals

All arithmetic runs on scaled `BigInt`s (decimals become integers × 10^k). No floats, no model.

1. **Cells match rows.** Each row's cells, read by column, equal the row's `value`. The row's `text` is that
   value written in the scene's system: Indian `6,75,205`, international `675,205`.
2. **Results are exact.** The result row of `a op b` equals the exact result. Every slot note (`11 − 5`,
   `7 × 10`) equals the digit or row it becomes.
3. **Regrouping keeps the value.** After every frame, the top row's held value (digits plus the small written
   digits and chips) equals its original value. This also powers the value badge.
4. **Carries are honest.** A column sum `s` writes `s mod 10` and carries `floor(s / 10)` to the very next
   column. A carry appears only when `s ≥ 10`.
5. **Borrows are honest.** A borrow happens only when the top digit is less than the bottom digit. The lender
   goes down by exactly 1 and the receiver up by exactly 10. A zero that passes a borrow on ends at 9. After
   borrowing, the receiver is at least the bottom digit.
6. **Slides are exact.** A slide of k columns equals × or ÷ 10^k. Zeros are written only as placeholders between
   the digits and the point. No digit leaves the chart.
7. **The value move is exact.** Place value = digit × column worth. Face value = the digit. The lit cell is the
   digit the lesson's `highlight` names.
8. **The answer matches the key.** The ringed row equals the one number in the keyed option (`numbersIn`, with
   commas and ₹ removed). Otherwise the lesson's own `after` beats must take it from there, as in `fromLesson.ts`.
9. **Every scene checks itself.** It ends on a ticked check: the inverse operation rebuilds the top row,
   expanded form adds back to the number, or a slide back lands on row 1.
10. **The usual rules.** Every reference points at something that exists. Every cell is shown exactly once.
    Spoken numbers are on the board or in the question. No forbidden words. Each ask has one answer, and
    `lopsided` is set only for the other choices. At most 2 asks per scene. At most 8 tokens new in one move.
11. **It fits a phone.** At most 12 columns (9 whole and 3 decimal, the `placeChart` limit), at most 7 rows in
    view, and cells at least 28 px wide at 390 px.

**Refuse (the ordinary lesson plays):** a negative result; × where both factors have 3 or more digits and
neither is a power of ten; long division; more than 4 rows in one addition; more than 3 decimal places; a key
that isn't one number ("None of these", "ten lakh tens", "less by 9900"); "which of these" questions that check
every option; a target line written after the lesson's answer (a side story); mixed units or times (2.4 hours
→ a clock time); a digit the chart's highlight doesn't pin down.

---

## 5. Data contract

A new scene kind beside `FlowScene`, with the same ideas: ids on everything, `from` for flights, slot notes that
get used up, and a pure `boardAt` that works out the board after any frame.

```ts
// src/lib/living/column/types.ts
import type { Ink, FlowAsk } from '../flow';

/** Power of ten: 0 = ones, 1 = tens, 5 = lakhs, −1 = tenths. */
export type Place = number;

export interface ColumnCell { id: string; place: Place; digit: number /* 0–9 */ }

export interface ColumnRow {
  id: string;
  role: 'given' | 'operand' | 'partial' | 'result' | 'value' | 'check';
  /** The sign in the operator gutter, for the second operand: '+', '−', '×'. */
  op?: '+' | '−' | '×';
  /** Exact decimal string, no commas: "3911", "3.25". */
  value: string;
  /** As written beside the grid, in the scene's system: "3,911", "6,75,205". */
  text: string;
  cells: ColumnCell[];
  /** Grid block (a fresh block for the check), so rows never shift. */
  block: number;
}

/** A small mark: a carried 1, a borrowed 10, the lender's new digit, or a working note. */
export interface Chip {
  id: string;
  kind: 'carry' | 'borrow' | 'lend' | 'slot';
  text: string;               // "1", "10", "8", "11 − 5", "7 × 10"
  place: Place;
  row: string;                // the row it sits on (slot: the row and cell it becomes)
  at?: string;                // slot: the cell id it becomes
  from?: string[];            // cell ids, chip ids ('chip:<id>') or the column header ('head:<place>')
  ink?: Ink;
}

export interface ColumnFrame {
  say: string;
  show?: string[];                    // cells or rows that appear now
  from?: Record<string, string[]>;    // where a shown cell flies from (cells, 'chip:<id>', 'row:<id>')
  chips?: Chip[];
  strike?: string[];                  // cells struck through (a lender)
  slide?: { row: string; by: number }; // whole row glides by columns: +2 = ×100, −1 = ÷10
  headerValue?: Place[];              // these column headers turn into their worth ("T" → "10")
  light?: { places?: Place[]; cells?: string[]; ink?: Ink };
  zoom?: { places: [Place, Place] };  // the one disk close-up for the first regroup
  ring?: string;                      // row id
  tick?: string;                      // row id
  ask?: ColumnAsk;
}

export interface ColumnAsk extends Omit<FlowAsk, 'lopsided'> {
  /** What a non-answer choice does on the board before it is undone. */
  lopsided?: Record<number, Lopsided>;
}

export type Lopsided =
  | { kind: 'swapDigits'; place: Place; writes: number; addBack: number }  // 5 − 1 = 4; 4 + 5 = 9, not 1
  | { kind: 'overflow'; place: Place; writes: string }                     // "10" squeezed into one cell
  | { kind: 'slideWay'; by: number; value: string }                        // slides right: 0.325
  | { kind: 'otherColumn'; place: Place; value: string };                  // lights hundreds: 700

export interface ColumnScene {
  kind: 'column';
  id: string;
  title: string;
  system: 'indian' | 'international';
  /** Columns shown, highest place first. */
  columns: { high: Place; low: Place };
  rows: ColumnRow[];
  frames: ColumnFrame[];
  answer: { row: string; value: string };
  /** Played as a close-up inside another board (board 1's note), returning `answer.value`. */
  inset?: boolean;
}

/** Before any frame is −1. Same role as FlowScene's Cursor. */
export function columnBoardAt(scene: ColumnScene, at: number): ColumnBoardState;
```

**Generator input** (`src/lib/living/column/build.ts`), filled by the adapter from the lesson:

```ts
export type ColumnJob =
  | { kind: 'placeValue'; number: string; digit: number /* placeChart 'd' index */; ask: 'place' | 'faceVsPlace' }
  | { kind: 'twoValues'; number: string; digits: [number, number]; how: 'times' | 'difference' | 'sum' }
  | { kind: 'arith'; a: string; op: '+' | '−' | '×'; b: string; more?: string[] }   // more: extra addends
  | { kind: 'shift'; number: string; by: number }
  | { kind: 'extreme'; digits: number; which: 'greatest' | 'smallest'; parity?: 'odd' | 'even';
      then?: { op: '+' | '−'; b: string } }
  | { kind: 'arrange'; digits: number[]; which: 'greatest' | 'smallest'; parity?: 'odd' | 'even' };

export interface ColumnInput {
  id: string;
  job: ColumnJob;
  system: 'indian' | 'international';   // international only when the question says million or billion
  keyed: string;                         // exact decimal from the keyed option
  firstSay?: string;                     // the lesson's own sentence, as linear.ts uses it
}
export function buildColumnScene(input: ColumnInput): ColumnScene | null;   // null = refuse
```

Where the inputs come from: `placeValue` and `twoValues` from the lesson's `placeChart` (`number`, `highlight`)
and its `7 × 10 = 70` and `300 ÷ 20 = 15` lines; `arith` from the last single-operation `a op b = c` line at or
before the answer beat whose `c` is the keyed number; `shift` from `× 100` and `÷ 10` lines; `extreme` and
`arrange` from the lesson's first written number plus the question text's digit list (checked against it). The
adapter `columnFromLesson(questionId, beats, keyedText)` returns the same `LivingLessonData` shape (intro,
story, after) plus an optional `outro`: say-only beats after the lesson's check, such as its closing rule.

**Registry: new files plus one registration line.**

```ts
// src/lib/living/registry.ts (server-safe)
export interface LivingKind<S extends { kind: string }> {
  kind: S['kind'];
  nodes: ReadonlySet<string>;
  fromLesson(questionId: string, beats: TeachBeat[], keyedText: string): LivingLessonData<S> | null;
  problems(scene: S): string[];                                  // the truth rules
  frames(scene: S): Array<{ say: string; ask?: { prompt: string; choices: string[]; answer: number; ifNot: string } }>;
}
export const LIVING_KINDS = [linearKind, columnKind /* ← this board's line */];

// src/components/living/boards.ts (client)
export interface BoardProps<S> {
  scene: S;
  at: number;                         // frame index; −1 = empty board
  reducedMotion: boolean;
  lopsided: { choice: number } | null;
  onSettled?: () => void;
}
export const BOARDS = { flow: FlowBoardAdapter, column: ColumnBoard /* ← and this one */ };
export const FRAME_MS = { flow: flowFrameMs, column: columnFrameMs };
```

`FlowScene` gets an optional `kind?: 'flow'` (missing means flow), so stored scenes and tests don't change.
`livingPlan` takes its frames from `LIVING_KINDS[kind].frames`. The teach route loops through `LIVING_KINDS` in
order and uses the first whose `nodes` include the question's chapter and whose `fromLesson` returns a scene.

**Motion:** reuses `FLOW_MOVE_MS` (850) and `NOTE_HOLD_MS` (1400). A carry chip travels a low arc up and
left, about 700 ms. A slide moves the whole row in one 850 ms glide. A borrow is a strike, then the new digit is
written above (350 ms, like a pen), then the 10 chip arcs over. Reduced motion: chips and digits appear in place,
a slide cross-fades (200 ms) with the moved columns outlined, and the close-up is a still before-and-after.

---

## 6. Child turns (at most 2 per scene)

Turn 1 is a **choice at the first regroup or slide**. Its lopsided option plays out, then undoes. Turn 2 is a
**prediction**: a column's digit, what a column is worth, or a slide's result. One rule for every lopsided move:
**the value badge** beside the top row. A legal move keeps its number and pulses green ("still 3,911"). A lopsided
move changes it, and the badge turns into the red, shaking `≠` from version 2.

| Move | Choices (the answer first here) | What the lopsided option visibly does | Sparky says |
|---|---|---|---|
| Subtract a bigger digit (`1 − 5`) | Borrow a ten / Five take away one / Write zero | Writes 4 in the ones. An add-back flash `4 + 5 = 9` lands over the top digit 1: `9 ≠ 1`, shake | "Add it back and we get nine, but we started with one. Let's borrow a ten instead." |
| Carry (`9 + 1`) | Write zero, carry one / Write ten | "10" squeezes into one cell. The 1 spills onto the tens digit, two digits overlap, the cell outline turns red | "One column holds only one digit. The ten moves next door." |
| Slide for × 100 | Left, worth more / Right, worth less | The digits slide one column right. The badge shows 0.325 ≠, getting smaller | "Times a hundred should make it bigger. This got smaller." |
| A column's worth | 10 / 100 / 1 | The hundreds header lights over the *other* 7 (in 13773); the note `7 × 100 = 700` lands under it | "That's the other seven, in the hundreds. Ours is in the tens." |
| "How many times" | 300 ÷ 20 / 3 ÷ 2 / 300 − 20 | `3 ÷ 2 = 1.5`. The check flash `1.5 × 20 = 30` sits beside 300: `30 ≠ 300` | "Dividing the bare digits loses their places. Use what they're worth." |
| Borrow across a zero (prediction) | The zero becomes 9 / it becomes 10 | The badge goes up by 9 tens: ≠ | "It passed one ten along, so it keeps nine." |

Never "wrong". Every ask keeps an `ifNot` for the player's existing flow.

---

## 7. Coverage estimate for Grade 5

"Pattern-eligible" means the lesson has the inputs above and the key is one number reached by an allowed move.
I counted this with a script over the bank and `scripts.json`. No generator has been run. I expect the real
generator to refuse about 1 in 8 more (phone width, ambiguous digits, odd wording), which gives the estimate column.

| Chapter | Questions | Pattern-eligible | Real sources eligible | Estimate after refusals |
|---|---|---|---|---|
| gr5_placevalue | 246 | 150 (61%) | 97 of 169 | ~135 (55%) |
| gr5_operations1 | 82 | 61 (74%) | 13 of 21 | ~52 (63%) |
| gr5_operations2 | 117 | 73 (62%) | 19 of 40 | ~62 (53%) |
| gr5_decimals | 74 | 48 (65%) | 18 of 33 | ~41 (55%) |
| **Total** | **519** | **332 (64%)** | **147 of 263 (56%)** | **~290 (56%)** |

Place value, eligible by shape: single digit 65, "how many times" 35, difference 14, face vs place 8, sum 3,
greatest/smallest 16, form from digits 5, swap/insert 4.

**Left out:** digit-sum option questions (25), odd/even "nth number" (11), counting, primes, palindromes and
clue puzzles (~42), rounding (4, which suits a number-line board), Roman numerals (2), long division (lessons with
÷ lines: 10 ops1, 37 ops2, 24 decimals, except ÷ by 10/100/1000), 3-digit × 3-digit, time-as-decimal
conversions, and keys that are words. In operations, most covered questions animate only the **final** step.
The earlier steps of the word problem play as the lesson's own intro on the ordinary board.

**Build order:** (1) `placeValue` and `twoValues` (about 125 questions, mostly real sources, and the chart already
exists); (2) `arith` + and − with the value badge (most of ops1 and decimals); (3) `shift`; (4) × by up to 2
digits (ops2); (5) `extreme` and `arrange`.

---

## 8. Open questions for the owner

1. **Digits move, or the point moves?** The board slides the digits and keeps the point still, which is the
   correct idea. Some lessons say "the point moves two places". Is it all right for the caption to say "it looks
   as if the point jumped", or should the board move the point?
2. **Multi-step word problems:** animate only the step that gives the answer (recommended, keeps scenes short),
   or every column step (scenes about twice as long)?
3. **Indian first:** the chart uses Indian periods and commas by default, and international only when the
   question says million or billion. Should the period headers (Lakhs | Thousands | Ones) always show?
4. **The disk close-up** at the first regroup of each scene: worth its cost (it's the "why"), or digits only?
5. **Long division and 3-digit × 3-digit** (about 70 lessons have ÷ lines): leave them with the ordinary lesson for now, or
   plan a long-division layout as its own board?
