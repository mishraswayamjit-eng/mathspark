# Living Maths board 4: factor tree and Venn

Status: design only, 27 Dec 2026. Nothing here is built. It follows the settled rules in
[SPEC.md](../SPEC.md) (version 2: one move per spoken phrase, working note before result, colour carries
identity, nothing already on the board shifts, history stays faded, every scene ends in a visual check, at most
two child turns) and the generator pattern in [SCALE-UP.md](../SCALE-UP.md).

Chapters: `gr5_hcflcm` (263), `gr5_divisibility` (59), `gr5_squares` (170). All 492 have a lesson in
`src/data/teach/scripts.json`. Counts below come from one-off Python reads of the bank and the lessons.

---

## 1. Survey

### 1.1 Sources

| Chapter | Real sources | ai_generated | ipm_textbook |
|---|---|---|---|
| gr5_hcflcm (263) | 236 (variant_generator_phase1 143, auto_generated_v2 62, past papers g5_final_2016–2025 19, pdf_extracted 12) | 27 | 0 |
| gr5_divisibility (59) | 40 (pdf_extracted 17, g5_authored 16, variant_generator_phase1 7) | 13 | 6 |
| gr5_squares (170) | 104 (variant_generator_phase2 48, pdf_extracted 24, past papers 20, variant_generator_phase1 12) | 37 | 29 |

### 1.2 What the lessons already hold

- **HCF/LCM lessons are already tree-and-Venn lessons.** They draw 368 `factorTree` and 174 `venn` figures, write
  1,997 lines and put 1,154 marks (rings and boxes on shared primes). Almost every one writes the prime line
  `56 = 2 × 2 × 2 × 7`, a `venn` spec (`left: "7", both: "2 × 2 × 2", right: "2 × 3"`), the product
  `2 × 2 × 2 = 8`, `HCF = 8` (tone `answer`) and a check `56 ÷ 8 = 7`.
- The static `FactorTreeKind` renderer (`src/components/figures/kinds/number.tsx`) always splits off the
  **smallest prime first** (a "caterpillar" tree). The lessons say the same ("56 is even, so 2 comes out first").
  The Living tree must split the same way so it matches every figure a child has already seen.
- The question line is written early and is easy to parse: `HCF of 56 and 48 = ?`, `LCM of 18 and 8 = ?`,
  `Find the HCF of 84 and 60`. The figure specs give the numbers again (`factorTree.number`).
- Divisibility lessons are digit-rule lessons (`7 + 8 + 3 + 0 = 18`, alternating sums for 11): one figure in 59.
- Squares lessons find square roots by **estimating** between tens (`20 × 20 = 400`, `30 × 30 = 900`,
  `22 or 28`), not by pairing primes. Only 2 squares lessons write a prime line. 65 `grid` figures draw square
  arrays.

### 1.3 Question shapes

**gr5_hcflcm (263)**

| Shape | Count | Lesson method | Generator? |
|---|---|---|---|
| Bare HCF of two numbers ("Find the HCF of 56 and 48") | 133 | trees + Venn (131), subtraction or digit puzzle (2) | Yes (131) |
| Bare LCM of two numbers | 76 | trees + Venn (40, incl. 7 where one number is prime: `7 = 7 (prime)`), listing multiples (36) | Yes (all 76; see open question 1) |
| Bare HCF/LCM of three numbers | 3 | trees | Later (v2) |
| HCF word problem (ribbons, gift bags, square tiles) | 25 | trees | 14 two-number yes; 9 three-number later; 2 no |
| LCM word problem (bells, barking dogs, packets) | 4 | trees or multiples | 1 yes (hand-off); 3 are three-number |
| Remainder: HCF after taking r off (39, 51, remainder 3) | 2 | subtract, then trees | Yes |
| Remainder: least number leaving r (LCM + r) | 2 | trees, 3–4 numbers | Later |
| Sum or difference of HCF and LCM | 4 | trees + Venn | 3 yes; 1 is three-number |
| HCF × LCM = product of the numbers ("find the other number") | 9 | arithmetic | No (an equation, not a tree) |
| How many multiples of the LCM in a range | 5 | multiples, then count | No (v1) |

Edge cases among the 209 bare two-number questions: 16 have an **empty overlap** (all LCM of co-prime numbers,
e.g. 20 and 7); no HCF question has answer 1. 7 have one number dividing the other. Region sizes on the phone
are small: overlap holds at most 4 primes, a one-side region at most 4, and both trees together at most 10
leaves. Largest prime: 13 (10 questions), then one 53.

**gr5_divisibility (59):** primes, listing and properties 12; which number passes a digit test 9; missing digit
by a digit test 9; other puzzles 9; HCF/sharing 5 (ai_generated); least number to add or subtract 5; LCM in a
range (coins in groups of 3 and 5) 4; counting factors by factor pairs 4; greatest or smallest multiple 2.
**Tree board fits about 7:** the LCM-in-range ones, one three-number HCF, and "prime factors of 720".

**gr5_squares (170):** square-root questions 53 (35 of them are `√x + 10 = 22`, an equation; 14 are "find the
square root of N"); squares of numbers and expressions 35; which or how many are squares 32; square arrays
("square tray, add a row and a column") 12; other 34; make a perfect square by the least multiplier or divisor
4. **Tree board fits 3 for sure** (588 ÷ 3, products that are or are not squares, 3 × 4 × 5 × 6 × ?), plus 10 bare
square roots if the owner accepts pairing primes in place of the lessons' estimate (open question 3).

---

## 2. Three visual variants

The three bank questions used for every variant:

- **Q1** `BOOST_EXT_G5_WS_B4_007_07` (variant_generator_phase1): Find the HCF of 56 and 48. Key: 8.
- **Q2** `BOOST_EXT_G5_WS_B4_013_05` (variant_generator_phase1): Find the LCM of 18 and 8. Key: 72.
- **Q3** `EXT_G5_WS_B6_007` (pdf_extracted): Find the largest number which divides 39 and 51 leaving
  remainder 3 in each case. Key: 12. The lesson's own intro writes `39 − 3 = 36` and `51 − 3 = 48`, so the
  scene starts from 36 and 48.

Sketches are a 390 px phone board. `(2)` is a ringed prime chip. Indigo = first number, teal = second (the
same two colours as the equation board's two zones). `[ ]` is a working note. Faded history is in lower case
brackets `{…}`.

### Variant A: grow the trees, then sort the primes into a Venn

**Q1, HCF of 56 and 48 (16 frames, 2 turns).** The story card above the board shows `HCF of 56 and 48 = ?`.

```
#1 "56 is even, so 2 comes out. Fifty six is two times twenty eight."
      56                    48
     /  \
   (2)   28
#3 "Fourteen is two times seven. Seven is prime, so we ring it."
      56
     /  \
   (2)   28
        /  \
      (2)   14
           /  \
         (2)  (7)
#4 "So fifty six is two times two times two times seven."      ← leaves fly down in order
   56 = 2 × 2 × 2 × 7  ✓
#5–#9  the same for 48 in teal: 2 × 24, 2 × 12, 2 × 6, 2 × 3, then
   48 = 2 × 2 × 2 × 2 × 3  ✓
```

```
#10 "Two circles: everything in fifty six on the left, everything in forty eight on the right."
   {56 = 2 × 2 × 2 × 7}   {48 = 2 × 2 × 2 × 2 × 3}
      .-----56-----.------48------.
     (   (7)      (|)  (2)(2)(2)  )      ← copies of the leaves fly from the two lines
     ( (2)(2)(2)  (|)  (2)(3)     )
      '------------'--------------'
    TURN 1 (choice) "How many twos can both numbers share?"  three twos | four twos
#11 "A two from fifty six meets a two from forty eight. One pair, two pairs, three pairs."
      .-----56-----.------48------.
     (   (7)     (2)(2)       (2)  )     ← each indigo 2 and teal 2 slide into the middle
     (           ( (2) )      (3)  )        and merge into one chip (blended ring)
      '------------'--------------'
#12 "Seven is only in fifty six. The last two and the three are only in forty eight."
#13 "The middle is what both share. Two times two times two."
                     [2 × 2 × 2]              ← built from copies of the three middle chips
    TURN 2 (prediction) "What is two times two times two?"  8 | 6 | 16
#14 "That makes eight. So the H C F is eight."
                     HCF = 8   ◯ (ringed)
#15 "Check. The fifty six circle is seven and the middle: seven times eight is fifty six."
                     8 × 7 = 56  ✓            ← 8 flies from the answer, 7 from the left region
#16 "The forty eight circle is the middle and two times three: eight times six is forty eight."
                     8 × 6 = 48  ✓            ← 6 is a working note [2 × 3] from the right region
```

**Q2, LCM of 18 and 8.** Trees: 18 → 2 × 9 → 3 × 3; 8 → 2 × 4 → 2 × 2. Venn: middle `(2)`, left `(3)(3)`,
right `(2)(2)`. Then:

```
#11 "The L C M must hold all of eighteen and all of eight. So we take everything in the picture, once."
      .----18----.----8-----.
     ( (3)(3)   (2)   (2)(2) )
      '----------'----------'
    ╭────────── LCM ring ──────────╮          ← a ring is drawn round both circles
#12 "Two times two times two times three times three."   [2 × 2 × 2 × 3 × 3]
#13 "That is seventy two. So the L C M is seventy two."  LCM = 72 ◯
#14 "Check. Eighteen times the two twos only in eight, eighteen times four, is seventy two."
                     18 × 4 = 72  ✓
#15 "Eight times the two threes only in eighteen, eight times nine, is seventy two."
                     8 × 9 = 72  ✓
```
Empty overlap (16 co-prime LCMs, e.g. 20 and 7): the circles still overlap; the middle stays empty and Sparky
says "They share no primes, so the middle stays empty." The LCM is everything.

**Q3, the remainder question.** The lesson's intro plays as written on the ordinary board (the child's choice
"39 − 3 = 36", then `51 − 3 = 48`); the story card shows those two lines. The scene grows trees for 36 and 48,
the Venn has middle `(2)(2)(3)`, left `(3)`, right `(2)(2)`, the HCF is 12, and the check reads the story back:

```
#15 "Thirty six is twelve times three, and forty eight is twelve times four."   12 × 3 = 36 ✓  12 × 4 = 48 ✓
#16 "Put the three back: thirty nine is twelve times three, plus three."        12 × 3 + 3 = 39 ✓
```
(The last line is the lesson's own check `39 = 12 × 3 + 3`, so it comes from the lesson, not from the generator.)

### Variant B: the ladder (common division)

The method many Indian textbooks use. Each rung divides both numbers by a prime that goes into both. It is
already "down the page", so it maps almost one to one onto the version 2 flow board.

**Q1:**
```
#1 "Both are even. Divide both by two."        2 │ 56   48
                                                  ├──────────
                                                  │[56 ÷ 2][48 ÷ 2]   ← working notes from copies
#2 "Fifty six divided by two is twenty eight. Forty eight divided by two is twenty four."
                                                2 │ 28   24
#3–#4  again by 2 → 14, 12; again by 2 → 7, 6
#5 "Seven and six share nothing more. Stop."      │  7    6
    TURN 1 (choice) "Divide by two again?"  no, stop | yes, divide both by two
        lopsided: 7 ÷ 2 plays out: the 7 cracks into 3 and a half, which wobbles and falls back.
#6 "The H C F is the left column multiplied: two times two times two is eight."   [2 × 2 × 2] → HCF = 8 ◯
#7 "Check: eight times seven is fifty six, and eight times six is forty eight." ✓ ✓
```
**Q2** (short "L" form): `2 │ 18 8` → `9 4`, which share nothing. "The L C M is the left column times the
bottom row: two times nine times four is seventy two." Check: 72 ÷ 18 = 4 and 72 ÷ 8 = 9, the bottom row read
crossways. **Q3:** `2 │ 36 48` → `2 │ 18 24` → `3 │ 9 12` → `3 4`; HCF = 2 × 2 × 3 = 12.

Strengths: compact, three numbers fit in one row, reuses the flow board. Weaknesses: it hides *why* (what
"shared" means); the child must spot a prime that divides both at once, which is harder than splitting one
number; **none** of the 263 lessons uses it, and the practice figures are trees.

### Variant C: prime tiles in rows

Each number becomes a row of tiles, one tile per prime, snapped off one at a time (`56` → `[2] 28` →
`[2][2] 14` → `[2][2][2][7]`). Tiles are coloured by **prime value** (all 2s alike), and rows line up by
column so equal primes stack.

**Q1:**
```
#5 "Line the rows up so equal primes sit in the same column."
   56  [2][2][2]   ·   [7]
   48  [2][2][2][2][3]  ·
#6 "Where both rows have a tile, both numbers share it."    a band slides over three columns of 2s
   HCF [2][2][2]            → [2 × 2 × 2] → 8 ◯
#8 "Check: put the band back with fifty six's leftover seven, and it makes fifty six." ✓
```
**Q2:** `18 [2] · [3][3]`, `8 [2][2][2] · ·`. "The L C M takes the tallest stack in every column":
`LCM [2][2][2][3][3]` = 72. **Q3:** `36 [2][2] · [3][3]`, `48 [2][2][2][2][3]` → band over `[2][2][3]` = 12.

Strengths: three numbers are just three rows; multiplicity ("three 2s, not four") is visible as column
length; square pairing is natural (tiles pair into dominoes). Weaknesses: abstract, no picture of "both"; the
lessons and figures never draw it; colour by value competes with the two-zone colours of the equation board.

---

## 3. Recommendation: Variant A, with C's aligned rows for three numbers and squares later

- **It is what the lessons already teach.** 368 tree and 174 Venn figures, the same caterpillar split, the same
  `56 = 2 × 2 × 2 × 7` line. The scene makes those pictures move instead of swapping in a new method, so a child
  who sees the static figure in practice recognises it.
- **The Venn makes "common" concrete.** A pair of 2s merging into the middle is the definition of a shared
  prime, and the check is visual: each circle multiplies back to its number.
- **The prime line under each tree is the bridge.** It is the multiply-back check of the tree, it is exactly the
  line the lesson writes, and it is the row that Variant C would align. So v2 (three numbers, squares pairing)
  reuses the same stages: tree → prime line → aligned rows or pairs, with no new tree code.
- Not B for now: no lesson uses it and it hides the reason. If the owner wants the textbook ladder, it is a
  second generator on the existing flow board (open question 5).

**Motion specifics** (on top of SPEC §4.1 and the version 2 timings `FLOW_MOVE_MS = 850`, `NOTE_HOLD_MS = 1400`):
a split is a birth (two children grow out of the parent on short branches); a ring is the answer-ring stroke at
small size; a leaf "falls" into its prime line as a glide with a copy left behind faded; Venn chips are copies
from the prime lines (the lines stay); a pair merge is the version 1 merge (slide together, blended ring, settle).
At most 8 movers per frame: Venn placement is split by prime value when needed. Camera: trees row, then prime
lines, then Venn, then result and check, stacked down the board; earlier stages fade to 40%.

**Reduced motion:** nodes and chips appear in place; the working note stays shown above the result it made;
the merge shows as the two chips replaced by one with a 400 ms highlight.

**Word problems and the story.** The lesson's own intro (story, "factor or multiple?" turn, `39 − 3 = 36`) plays
on the ordinary board, its lines go on the story card, then the board takes over from the first tree. Circles
are labelled with the numbers only ("84", "60"), never with invented story words. When the key is more than
the HCF or LCM ("18 bags, 4 chocolates each", "1:30 a.m."), the lesson's own beats after it writes the value
take over, exactly as in `fromLesson.ts`. Later polish: the check for sharing stories can cut two bars into
HCF-length pieces (the piece counts are the one-side products), and for "together" stories two hop rows can
meet at the LCM.

---

## 4. Truth rules (`primeChecks.ts`, run in tests over every bank question and again in the route)

1. **Splits.** Every split is `parent = prime × rest`, `prime` is the smallest prime factor of `parent` (same rule
   as `FactorTreeKind`), `rest ≥ 2`. A node is ringed only if it is prime; a composite node is never a leaf.
2. **Trees multiply back.** The leaves of each tree, as a multiset, are the prime factorisation of its number, and
   their product is the number. The prime line's text is `N = p1 × … × pk` with the leaves in tree order, each leaf
   used exactly once as a source.
3. **Venn.** Middle = multiset intersection of the two factorisations; left = first minus middle; right = second
   minus middle. Every leaf copy is placed exactly once. A merge takes two chips of equal value, one from each
   number.
4. **Two independent routes agree.** HCF and LCM are computed by Euclid (`gcd`, `a × b ÷ gcd`) with no use of the
   trees, and must equal the product of the middle (HCF) and of everything (LCM). An empty middle means HCF 1.
5. **Lesson agreement.** If the lesson writes its own prime lines, they must equal ours (sorted). Any
   disagreement refuses the scene.
6. **Answer.** The ringed value equals the keyed answer; for sum or difference it is `HCF + LCM` or `LCM − HCF`;
   otherwise the lesson must write `= value` (or `HCF = value`) before its answer, and its remaining beats (checked
   offline to end on the key) take over.
7. **Check.** Every check line evaluates exactly; each factor in it is built from chips whose product is that
   factor (`6` from `[2 × 3]`); HCF checks give back both numbers, LCM checks show it is a multiple of both. The last
   check is ticked.
8. **Squares mode.** A pair is two equal primes from the same line; a lonely prime is one with an odd count; the
   divisor or multiplier is the product of the lonely primes; the new number's square root is an integer and
   equals the product of one prime from each pair.
9. **Engine rules shared with `sceneChecks.ts`:** every id referred to exists; every token is shown exactly once;
   every working note is used; at most two asks, each with one answer, distinct choices, replies and miss-plays only
   for the other choices, and every number in a miss-play computed exactly (`112 ≠ 56`); spoken lines use words,
   only numbers on the board, and never the forbidden words.

**Refuse (the ordinary lesson plays) when:** more than two numbers (v1); a number outside 2–1000 (the
`FactorTreeFigure` range); more than 6 leaves in one tree, or more than 11 chips in all (8 for a single-tree
"prime factors of N" scene); a split prime above 13 that is not the last rest (961 = 31 × 31, 361 = 19 × 19:
a child cannot find the split); the question is the HCF × LCM product rule, a count of multiples, or a digit
puzzle (`1✻9`); the lesson writes its answer before any factorisation; the value never reaches the key and the
lesson never writes it.

---

## 5. Data contract

### 5.1 Scene

The board keeps the engine's idea: stages in order, each a list of frames, a `Cursor { line, frame }`, and a pure
`boardAt`. The field is still called `lines` so `allCursors`, `livingPlan` and `EMPTY_BOARD` work unchanged (they
only read `lines[i].frames[j].say` and `.ask`).

```ts
// src/lib/living/prime/types.ts
export type Side = 0 | 1;                     // which number (v2 adds 2)
export type PrimeGoal = 'hcf' | 'lcm' | 'hcf+lcm' | 'factorise' | 'square-divide' | 'square-multiply';

export interface TreeNode { id: string; value: number; of: Side; parent?: string; prime: boolean }
export interface PlainToken { id: string; text: string }        // "56", "=", "2", "×"

export interface PrimeScene {
  board: 'prime';
  id: string;
  title: string;
  goal: PrimeGoal;
  numbers: number[];                          // [56, 48]
  combine?: 'sum' | 'difference';            // hcf+lcm only
  /** By Euclid, never from the trees. The checker compares the two. */
  expect: { hcf?: number; lcm?: number; value: number };
  nodes: TreeNode[];                          // every node of every tree; the board lays them out
  lines: PrimeStage[];
}

export type PrimeStage =
  | { kind: 'tree'; of: Side; frames: PrimeFrame[] }
  | { kind: 'primeLine'; of: Side; text: string; tokens: PlainToken[]; frames: PrimeFrame[] }
  | { kind: 'venn'; frames: PrimeFrame[] }
  | { kind: 'pairs'; of: Side; frames: PrimeFrame[] }           // squares mode
  | { kind: 'result'; text: string; tokens: PlainToken[]; frames: PrimeFrame[] }
  | { kind: 'check'; text: string; tokens: PlainToken[]; frames: PrimeFrame[] };

export interface PrimeFrame {
  say: string;
  grow?: string[];                            // tree nodes born now (the two children of one split)
  ring?: string[];                            // nodes ringed as prime
  show?: string[];                            // tokens of this stage that appear now
  /** Where a shown token comes from: 'n:<node>', 'c:<chip>', 'note:<id>', 'L<n>:<token>'. */
  from?: Record<string, string[]>;
  place?: Array<{ chip: string; region: 'left' | 'right' }>;  // copies of leaves into the Venn
  merge?: Array<{ chips: [string, string]; as: string }>;     // a pair into the middle (venn) or a bracket (pairs)
  notes?: Array<{ id: string; text: string; from: string[]; at: string }>;  // working note, used by `at`
  lift?: string[];
  liftInk?: 'a' | 'b' | 'both';
  ringAnswer?: boolean;
  tick?: boolean;
  ask?: PrimeAsk;
}

export interface PrimeAsk extends StepAsk {
  /** What the board plays for a choice that doesn't work, then undoes. */
  shows?: Record<number, PrimeMiss>;
}
export type PrimeMiss =
  | { kind: 'overlapExtra'; chip: string; circle: Side; makes: number }  // the label shows "112 ≠ 56" and shakes
  | { kind: 'ringTooSmall'; leftOut: string[] }                        // the LCM ring shrinks, both circles poke out
  | { kind: 'breaksPair'; chip: string };                              // squares: a pair splits, two primes glow alone

export function primeBoardAt(scene: PrimeScene, cursor: Cursor): PrimeBoardState;  // pure, like boardAt
```

### 5.2 Generator input

```ts
// src/lib/living/build/prime.ts
export interface PrimeSceneInput {
  id: string;                                 // question id; also seeds the phrasing choice (stable)
  goal: PrimeGoal;
  numbers: number[];                          // from "HCF of 56 and 48", else ≥2 prime lines, else factorTree specs
  combine?: 'sum' | 'difference';
  /** The lesson's own prime lines, keyed by number. Must agree with ours or we refuse. */
  lessonPrimes?: Record<number, number[]>;
}
export function whyNotPrime(input: PrimeSceneInput): string | null;
export function buildPrimeScene(input: PrimeSceneInput): PrimeScene | null;   // null = refuse

// src/lib/living/prime/fromLesson.ts : same contract as livingFromLesson
export function primeFromLesson(questionId: string, beats: TeachBeat[], correctOptionText: string): LivingLessonData | null;
```
`primeFromLesson`: intro = beats before the first `factorTree` figure or prime line; story = the lines written
before it; goal from the question line (`HCF`, `LCM`, "sum of the HCF and the LCM") or, for word problems, from
the lesson's own `Find the HCF of …` line; after = beats from the one that writes the value, skipping the lesson's
own `N ÷ value = q` check beats (the scene shows them); `solvedOps` as today. Narration is fixed templates with
2–3 phrasings per move, numbers through `toSpeech`: "{n} is even, so 2 comes out", "{n} ends in {d}, so 5 comes
out", and for 3 a working note of the digit sum (`4 + 8 = 12`) above the node, so the divisibility test is on the
board when it is said.

### 5.3 Registry and board props

The server must not import React, so there is one line on each side.

```ts
// src/lib/living/registry.ts            (new; pure, server- and client-safe)
export type LivingScene = FlowScene | PrimeScene;     // FlowScene gains `board?: 'flow'` (absent = flow)
export interface BoardLogic<S extends LivingScene> {
  board: NonNullable<S['board']>;
  nodes: ReadonlySet<string>;                         // chapters it serves; LIVING_NODES becomes their union
  fromLesson(questionId: string, beats: TeachBeat[], correctOptionText: string): LivingLessonData | null;
  problems(scene: S): string[];
  frameMs(scene: S, cursor: Cursor): number;
}
export const BOARDS = [flowLogic, primeLogic] as const;               // ← the one line to add

// src/components/living/registry.tsx     (new; client)
export interface LivingBoardProps<S extends LivingScene> {
  scene: S;
  cursor: Cursor;
  cursorKey: number;
  animate: boolean;
  reducedMotion: boolean;
  /** Generalises FlowBoard's `lopsided`: what the last choice plays out, or null. */
  miss: { ask: FlowAsk | PrimeAsk; choice: number; key: number } | null;
  size?: 'tall' | 'compact';
}
export const BOARD_VIEWS = { flow: FlowBoard, prime: PrimeBoard };     // ← the one line to add
```
`LivingLessonData.scene` widens to `LivingScene`; `TeachPlayer` renders `BOARD_VIEWS[scene.board ?? 'flow']`
in place of `FlowBoard`. New files: `prime/types.ts`, `prime/boardAt.ts`, `prime/fromLesson.ts`,
`build/prime.ts`, `primeChecks.ts`, `components/living/PrimeBoard.tsx`, tests `livingPrime.test.ts`.

---

## 6. Child turns

At most two per scene, placed by rule.

| Scene | Turn 1: choice with a lopsided option | What the lopsided option visibly does | Turn 2: prediction |
|---|---|---|---|
| HCF, unequal counts (56 has three 2s, 48 has four) | "How many twos can both numbers share?" three / **four** | The fourth teal 2 slides into the middle with no indigo partner. The 56 circle's label works out what it now holds, `2 × 2 × 2 × 2 × 7 = 112`, turns into `112 ≠ 56` and shakes. "The middle belongs to both circles. Fifty six only has three twos." Undo, ask again. | "What is two times two times two?" 8 / 6 / 16 (6 = adding, 16 = one 2 too many) |
| HCF, equal counts (35 and 21) | "Does the five go in the middle?" no / **yes** | The 5 sits in the middle alone; the 21 circle now makes `105 ≠ 21`. | the product of the middle |
| LCM (18 and 8) | "Which primes make the L C M?" everything in the picture / **only the middle** / everything from both trees | Only the middle: the LCM ring shrinks to the middle chip and both circles stick out of it, each labelled "doesn't fit". Both trees: no miss-play, a reply: "That counts the shared two twice. A hundred and forty four works, but seventy two comes first." | "What is eight times nine?" 72 / 17 / 98 |
| Squares (588 ÷ ?) | "Which prime has no partner?" 3 / **7** | The 7–7 bracket breaks; both 7s glow alone next to the 3. "Now three primes are alone." | "Five hundred eighty eight divided by three is?" |

Turns never interrupt a split or a merge; nothing moves while the child chooses (SPEC §4.2).

---

## 7. Coverage estimate (Grade 5)

Simulated by applying the refusal rules above to every question and its lesson.

| Chapter | v1 (two numbers, tree + Venn) | v2 additions |
|---|---|---|
| gr5_hcflcm (263) | **228 (87%)**: 214 where the HCF or LCM is the key, 11 where the lesson takes over after the value (pieces, bags, cost), 3 sum or difference | +15 three-number questions with aligned rows → about 243 (92%) |
| gr5_divisibility (59) | **4 (7%)**: LCM in a range (3, the lesson takes over to pick the multiple), prime factors of 720 | +3 three-number; a digit-test companion scene could add about 15 (open question 5) |
| gr5_squares (170) | **3 (2%)**: make a perfect square, products that are squares | +10 bare square roots by pairing (open question 3) |
| **Total (492)** | **235 (48%)** | about 263 (53%), or about 278 with the digit-test scene |

If the 36 small-number LCM lessons that list multiples keep their own lesson (open question 1), v1 HCF/LCM drops to
192 (73%). Of the 235 covered in v1, 218 are real sources and 17 ai_generated; none is ipm_textbook.

**Left out, and where it should go:** the 9 HCF × LCM product-rule questions and the 35 `√x + b = c` questions
are equations (board 1's linear generator, if it accepts `√x` or `?` as the unknown); square arrays (12) and the
65 `grid` lessons belong to an array/area board; prime listing, factor-pair counting, remainder arithmetic and
digit puzzles keep their ordinary lessons.

---

## 8. Open questions for the owner

1. **Small-number LCMs taught by listing multiples (36 lessons):** play the tree scene anyway, so every HCF/LCM
   question uses one method (recommended), or keep the lesson's listing (coverage 192 instead of 228)?
2. **Colour:** colour primes by which number they came from (indigo and teal, matching the equation board's two
   zones, recommended), or by prime value (all 2s alike, clearer for matching)?
3. **Square roots:** teach the 10 bare "square root of N" questions by pairing primes, which their lessons do not
   do (they estimate between tens), or leave them to their lessons?
4. **Three or more numbers (20 questions, 12 of them ai_generated gift-bag stories; about 15 fit a phone):**
   worth building the aligned-rows layout in v2, or leave them?
5. **The textbook ladder and digit tests:** do you want the common-division ladder as a second method (it fits the
   existing flow board), and a small digit-test scene for the about 15 divisibility questions? Neither is in v1.

---

## Second pass: divisibility (built, 27 Dec 2026)

Answers open question 5 for the digit test (the ladder is still not built). The factor tree board now draws a
second kind of scene, the **digit test** (`goal: 'digits'`, files `src/lib/living/factors/digit*.ts` and
`src/components/living/factors/DigitBoard.tsx`). Trees are tried first; if they don't fit, the digit test is
tried. Same visual language as the trees: numbers as tiles, every written number flies in from where it came from,
indigo and teal as the two colours, success ring for the answer, a ticked check at the end.

**Coverage: 13 of 59** `gr5_divisibility` questions with a lesson (HCF/LCM unchanged at 223 of 263).

| Shape | Questions | What plays |
|---|---|---|
| Which number is divisible by D (D = 3, 4, 6, 8, 9, 11, 12, 18) | 8 | Each number's tiles, then its rule worked on them, stopping at the first test it doesn't pass |
| Missing digit by digit sum (3, 9), smallest or largest | 2 | Digits we can see added; digits tried in order until the sum lands in the times table |
| Least number to add or take away for 5 or 10 (`527 × 308 + ?`) | 3 | Last digits multiplied, count to the nearest 0 or 5, check with the whole product |

Rules as tests: even (last digit), 4 (last two digits divided, or "odd" as a shortcut), 8 (last three, or
odd), 3 and 9 (digit sum, then "23 = 3 × 7 + 2"), 11 (two totals of every other digit in the place colours,
then "10 − 10 = 0"), 6 and 18 (even, then the digit sum), 12 (the test for 4, then the digit sum).

**Truth (`digitChecks.ts`, written apart from the generator):** every digit is the number's digit in that
place, copied from its tile; the tests are the rule for the divisor, in order; every sum, remainder and
difference is right; each verdict follows from its rows and agrees with exact division; exactly one number
passes and it is the keyed answer; tried digits run from the right end in order, each verdict right by exact
division, and the one found is the smallest or largest of all ten digits that work; a nudge's count reaches the
nearest ending and adding (or taking away) it makes the whole product divide while nothing smaller does; the
scene ends on a ticked `N ÷ D = Q`.

**Key frames (in words):**
1. *Which number does 12 divide?* Four rows of tiles down the left. `3596`: the 9 and 6 light up and fly into
   `96 = 4 × 24`; then every digit flies into `3 + 5 + 9 + 6 = 23`; the 23 drops into `23 = 3 × 7 + 2`, the
   `+ 2` in the retry colour, and 3596 fades back. `1452` passes both and gets a green ring; the check
   `1452 ÷ 12 = 121 ✓` is written right under it, so the end shows the ringed number and its division together.
2. *7✻✻5 by 9, smallest digit.* Dashed star tiles. `7 + 5 = 12`, then one line per try, sum on the left and
   times table on the right: `12 + 0 + 0 = 12 | 12 = 9 × 1 + 3` (fades as the next try starts) … `12 + 3 + 3 = 18
   | 18 = 9 × 2`. The 3 flies up into both stars (green), `✻ = 3` is ringed, `7335 ÷ 9 = 815 ✓`.
3. *527 × 308 + ?, by 5.* `527 × 308` as tiles; the 7 and 8 light up into `7 × 8 = 56`; the 6 drops into
   `6 + 4 = 10`; `add 4` ringed; then `527 × 308 = 162316`, `162316 + 4 = 162320`, `162320 ÷ 5 = 32464 ✓`.

Turns (at most two): a digit-sum prediction on the first sum, and "Is 18 in the 9 times table?" (or "Do the two
totals pass the test for 11?") on the number that passes; for a missing digit, "Which digit do we try first?";
for a nudge, "What must we add to 6 to reach an ending of 0 or 5?". None of them has a board miss-play yet.

**Refused, on purpose:** 11 with stars (56✻8, ✻5✻0: a "solve for the digit" scene, not a try-in-order one),
two-rule counting (4P27Q, 4P8, 3P46Q), "all of these" keys, the rule for 7, the remainder trick (555 + ? by 12),
multiples in a range and the three-number LCM stories (the tree needs an LCM line the lessons don't write), and
everything about primes and counting factors. Squares stay deferred.

## Third pass: divisibility (built, 27 Dec 2026)

Two more digit-test shapes on the same board: **solve** (hidden digits worked out with the rules, not tried in
order; `digitSolve.ts`) and **pairs** (factors found in pairs until they meet; `digitPairs.ts`). Their truth rules
are in `digitSolveChecks.ts`, written apart from both generators: a plain search over every way of filling the
hidden digits (and a plain divisor list) decides what is true, and every written row must agree with it.

**Coverage: 22 of 59** `gr5_divisibility` questions with a lesson (was 13; all 13 still served; HCF/LCM unchanged
at 223). By shape: which 8, digits tried in order 2, least to add 3, **solve 5**, **pairs 4**.

| Shape | Questions | What plays |
|---|---|---|
| 11 with stars (56✻8, ✻5✻0) | 2 | The two totals in place colours; the known one is added, the other written with the star (`5 + ✻`); the digit that makes them equal, or 11 apart, is found; why the other way can't happen; the digit flies into the stars |
| Two rules, count or P + Q (4P27Q, 4P8, 3P46Q) | 3 | Composite split into co-prime rules (`6 = 2 × 3`, `5 × 9 = 45`); the end-of-number rule first fixes Q (one case per digit); the digit sum or the totals for 11 fix P in each case; a digit that is certain flies into its tile; the numbers that fit are written, NOT crosses one off with its division, the count or `5 + 4 = 9` is ringed, each number is divided exactly |
| Factor pairs (factors of 72, of 60; factors of 180 between 10 and 25; even factors of 120) | 4 | `1 × 72 = 72`, … two pairs to a line; numbers that don't divide are said; the pairs meet; `6 × 2 = 12`; the list of factors (each copied from its pair) is the check, or the factors in range are picked and one is divided, or the odd ones are taken from the total |

**Key frames (in words):**
1. *✻5✻0 by 11.* `5 + 0 = 5` in teal; `✻ + ✻` in indigo. "Can a digit doubled be 5? No: a double is always even."
   `5 + 11 = 16`, then (after the turn "Which digit doubled makes 16?") `8 + 8 = 16`; `✻ = 8` is ringed as the 8
   flies up into both stars; `8580 ÷ 11 = 780 ✓`.
2. *4P8 divisible by 6, not by 9.* `6 = 2 × 3`; "ends in 8 even"; `4 + 8 = 12`; four tries two to a line, `P = 0, 3,
   6 or 9`; `408, 438, 468, 498`; `468 ÷ 9 = 52` and 468 is struck through; `3 digits` ringed; three ticked
   divisions by 6.

**Truth (in short):** each `Q = 0 or 5` lists exactly the digits, of all ten, that pass that rule given what is
fixed, and its case was allowed by an earlier row; rules are co-prime, multiply to the divisor and run end rules
first; every sum, product and division written is exactly true; digits come from their tiles or the row that
fixed them; the numbers written as fitting are exactly what the search finds; the answer is ringed and every
number that fits ends divided and ticked. Pairs: exactly the factor pairs from 1 up, every number skipped really
doesn't divide, the lists hold exactly the factors (or the even, odd or in-range ones), squares refused.

**Still refused:** "all of these" keys (7✻14: four digits fit, the key is not a number), the rule for 7 (✻96),
remainder puzzles (555 + ?, remainders 4 and 7, 59 from three remainders), multiples in a range (between 100 and
200, 1 to 100, largest below 400), prime listing and testing (primes between 90 and 100, 1 to 50, reversed primes,
is 97 prime, p, p + 2, p + 4), "always divisible" puzzles, and factor stories that ask something else (the most
friends with more than 5 each, the smallest number with 6 factors, three squares with 3 factors). Square numbers
in pairs scenes (one factor pairs with itself) are refused until a lesson counts them that way.
