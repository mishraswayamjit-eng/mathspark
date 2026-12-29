# Mistake replay: design (Wave 4A)

Status: design only, 28 Dec 2026. Nothing here is built. Internal name "mistake replay"; the child never sees the
word "mistake" (the button reads "See where it turned").

## 1. The idea

1. After a miss, the board plays **one way to reach the answer the child chose**, line by line, in the same
   wash-and-dashes look as the option they tapped.
2. It then **tests that answer** in the question, so the child sees for themselves that it does not fit.
3. It goes back to **the one line where the path turned**, shows the move that was needed there, and
4. plays **the right path from that line on**, which is the question's existing Living Maths scene.
5. Every line is worked out by code in exact fractions and checked before it is served. No model is called, and a
   replay is shown only when a named slip reproduces the chosen option exactly. Otherwise today's help ladder runs.

The honest limit, stated up front: a multiple-choice tap does not record the child's working. The replay shows
*a* path to their answer, not provably *their* path. The copy says "One way to get 11 is this", never "You did
this" (section 2 and decision 1).

### 1a. Equation: `VAR_EXT_G5_WS_B6_022_05_b2`

"Solve: 6x + 15 = 51". Options A 36, **B 6 (keyed)**, C 11, D 8. The child picked **C, 11**.
Slip that reproduces 11 exactly: *sign slip moving a number* (`(51 + 15) ÷ 6 = 11`). (A, 36, is also replayable:
*stopped before dividing*. D, 8, matches no rule, so it gets the normal ladder.)

| Time | Board | Sparky says |
|---|---|---|
| 0-3 s | Line 1 comes down in ordinary ink | "One way to get 11 is this. Let's watch." |
| 3-8 s | Line 2 in the detour look: the `+ 15` glides across the equals sign and keeps its plus | "The 15 moves across. 6x equals 51 plus 15." |
| 8-12 s | `6x = 66`, then `x = 11`. No ring. A small chip "your answer" sits by the 11 | "That makes 66. Shared by 6, that is 11." |
| 12-18 s | Test lines: 11 flies into the x of line 1; `6 × 11 + 15`, `66 + 15`, `81`; a `≠` between 81 and 51; the balance tips | "Let's test 11 in the first line. 6 times 11 is 66, and 15 more is 81. 81 is not 51, so the two sides are not level." |
| 18-25 s | Detour lines 3-4 and the test fade to ghosts. Line 2 pulses. On line 1, `− 15` notes drop under **both** sides | "Here is the turn. To take 15 off this side, we take 15 off the other side too." |
| 25-36 s | The right path from the fork, in ordinary ink: `6x = 51 − 15`, `6x = 36`, `x = 6` ringed, then the check `6 × 6 + 15 = 51` ticked | (the existing scene's narration) |
| 36-40 s | Both paths visible from the fork | "Same start, one different move. Now you know where to look." |

```
 start                       after the detour (12 s)        after the test (18 s)
┌───────────────────────┐   ┌───────────────────────┐      ┌───────────────────────┐
│  6x + 15 = 51         │   │  6x + 15 = 51         │      │  6x + 15 = 51         │
│                       │   │ ┆ 6x = 51 + 15  ┆     │      │ ┆ 6x = 51 + 15  ┆     │
│                       │   │ ┆ 6x = 66       ┆     │      │ ┆ 6x = 66       ┆     │
│                       │   │ ┆  x = 11 ‹yours›┆    │      │ ┆  x = 11       ┆     │
│                       │   │                       │      │  test: 6×11 + 15      │
│                       │   │                       │      │        81  ≠  51      │
└───────────────────────┘   └───────────────────────┘      └───────────────────────┘

 the turn (22 s)                      the right path (36 s)
┌───────────────────────────┐        ┌────────────────────────────────┐
│  6x + 15 = 51             │        │  6x + 15 = 51                  │
│      −15     −15          │        │ ┆ 6x = 51 + 15 ┆  →  x = 11 ≠  │  (detour folded to one ghost row)
│ ┆ 6x = 51 + 15 ┆ ← here   │        │  6x = 51 − 15                  │
│   (rest ghosted)          │        │  6x = 36                       │
│                           │        │  (x = 6)   ← ringed            │
│                           │        │  6×6 + 15 = 51  ✓              │
└───────────────────────────┘        └────────────────────────────────┘
 ┆ … ┆ = detour look: Not-Quite Wash fill, dashed Not-Quite Red outline (same as the first-pick mark on the option)
```

On wide screens the fork is drawn as two columns from line 1 (detour left, right path right), which is the
"beside the right path" picture in the plan. On phones it is one column, as above: the detour folds into one
ghost row when the right path starts, so the board never needs more than about eight rows.

### 1b. Fraction: `BOOST_EXT_G5_WS_B7_010_05`

"Add, and give the answer in its simplest form: 4/10 + 4/10". Options A 8/20, B 8/5, **C 4/5 (keyed)**, D 8/10.
The child picked **A, 8/20**. Slip: *added the tops and the bottoms* (`(4 + 4)/(10 + 10)`).
(D, 8/10, is replayable as *right amount, not yet simplest*: a short, warm replay. B, 8/5, matches no rule.)

| Time | Board | Sparky says |
|---|---|---|
| 0-4 s | Rows 1 and 2: two bars cut into 10, 4 shaded each | "One way to get 8 over 20 is this. Let's watch." |
| 4-10 s | Detour row: tops `4 + 4 = 8`, bottoms `10 + 10 = 20`; a bar cut into 20 with 8 shaded draws under the others | "Add the tops, 8. Add the bottoms, 20. Eight twentieths." |
| 10-16 s | Test: a guide line drops from the end of row 1's shading through the detour row. They end at the same place | "Let's test it. We added two amounts, so the answer should be longer than either. But 8 twentieths is exactly as long as one of them." |
| 16-22 s | The `20` pulses; rows 1 and 2 show their pieces are the same size | "Here is the turn. The bottom number is the name of the pieces, tenths. Adding more tenths does not change their size." |
| 22-34 s | Right path (existing fractions scene): gather 4 tenths and 4 tenths into 8/10, glue in twos, 4/5 ringed, check | (existing narration) |
| 34-38 s | | "Same start, one different move. Now you know where to look." |

```
 detour and test (16 s)                         right path (34 s)
 4/10  [■■■■□□□□□□]                             4/10  [■■■■□□□□□□]
 4/10  [■■■■□□□□□□]                             4/10  [■■■■□□□□□□]
┆8/20  [■■■■■■■■□□□□□□□□□□□□]┆  (20 thin pieces) ┆8/20 … same length as one bar┆ (ghost)
           ↑ same length as row 1                8/10  [■■■■■■■■□□]
                                                 4/5   [■■■■□]        ← ringed
```

The test is a true statement for every use of this rule: `(a + c)/(b + d)` always lies between the two fractions,
so it is never longer than the bigger one. The checker confirms it per scene.

## 2. Where the wrong path comes from

### The options

| Option | What it is | Verdict |
|---|---|---|
| (a) Slip catalogue, run through the exact engine | A fixed list of named slips per board. Each is code that takes the question's verified given line and returns the line where the path turns and where it ends. Shown only if the end equals the chosen option exactly | **Recommended.** Deterministic, testable over the whole bank, no per-question work |
| (b) Authored per question | A person (or offline model) tags each wrong option with a rule id and parameters; the same checker must still reproduce the option | Use later, only to lift coverage on past-paper questions. Free-text authored paths are refused: nothing could check them |
| (c1) Read the pencil pad with a vision model | The model says where the working went off | **No.** A model would be deciding maths truth about the child's work. Against CLAUDE.md |
| (c2) Record real moves | Wave 4B ("Now you make the move") records the child's tap for each line. A miss there is their real path | The honest end state. Replay engine is the same; only the source of the slip changes |
| (c3) Build distractors from the catalogue | New generated questions take their wrong options from the slip rules, so every option is replayable by construction | Recommended content follow-up; biggest lever on coverage |

The stored `misconceptionA..D` texts cannot drive a replay. For generated questions they are generic ("Check your
fraction calculation step by step"), for AI-written ones they are prose that often hedges ("or a similar error"),
and none is machine-checkable. They stay as the "common mistake" note under "More help".

### Measurement of (a)

Method: a throwaway read-only Node script (kept outside the repo, in the session scratch folder) read every
Grade 5 question in four chapters, took the given line from its checked lesson in `src/data/teach/scripts.json`,
re-implemented the slips below with exact arithmetic, and compared each result with each wrong option's text.
It is my own small re-implementation, not the repo's generators, so "readable" differs slightly from real board
coverage (for example 293 readable equations against 284 real scenes). Treat figures as within a few points.

| Board (chapters) | Questions in bank | With a readable given line | Wrong options | Reproduced by a named slip | By exactly one slip | Questions with 1+ replayable option |
|---|---|---|---|---|---|---|
| Equations (`gr5_equations`) | 307 | 293 | 879 | **215 (24%)** | 208 | 153 (52%) |
| Fractions (`gr5_fractions`) | 296 | 233 | 699 | **305 (44%)** | 271 | 199 (85%) |
| Expressions (`gr5_bodmas`, `gr5_integers`) | 272 | 195 | 585 | **238 (41%)**; 168 (29%) on core rules | 210 | 141 (72%) |
| **All** | 875 | 721 | 2,163 | **758 (35%)**; 700 (32%) without the weak rule | 689 | 493 (68%) |

So: **about one wrong option in three is replayable; about two questions in three have at least one replayable
option; almost none have all three** (16 equations, 2 fractions, 5 expressions).

Which slips do the work:

| Board | Slip (hits) |
|---|---|
| Equations | stopped before dividing, `x = c − b` (128); sign slip moving a number (47); left the number where it was, `x = c ÷ a` (33); took the coefficient away instead of dividing (6); a handful from four other rules. **Bracket slips: 0 hits** |
| Fractions | added instead of taking away, set (58); stopped at the part given away (55); added tops and bottoms (48); bigger bottom number looked bigger (27); turned the fraction over (27); found the other part (24); right amount, not simplest (21); stopped at the multiplier (18); six others. Weak, not counted: "gave the starting number" (58) |
| Expressions | worked left to right (112); added where it says take away (96); stopped one step early (32); addition before subtraction (22); bracket and negative-sign slips (5 together) |

What the numbers hide:

- **Source matters a lot.** Equations by source: template-generated questions 182 of 531 options (34%), past
  papers and textbook 16 of 129 (12%), AI-written 17 of 219 (8%). Expressions: 46%, 19%, 35%. The questions a
  child most needs (real IPM papers) are the least replayable. Their wrong options are often an arithmetic
  near-miss or have no stored reason at all.
- **About half the generated wrong options are plain offsets** (the answer plus or minus a few), not slips. No
  rule should claim these and none does.
- **A match is not proof.** In about 45 hits I read against the bank's own note, two (both AI-written:
  `AIGEN_grade5_0234cf63…`, `AIGEN_grade5_70ac2e6a…`) described a different route to the same number. This is
  why the copy says "one way".
- **Wave 4A's own list is partly off.** The plan names "sign, one-sided operation, bracket". Measured: sign 47,
  one-sided (left the number, or changed one side only) 35, bracket 0. The biggest equation slip by far is
  stopping before the division, which the plan does not list.
- **Unknown: the share of real misses.** Children do not pick wrong options evenly. Slip-shaped options probably
  draw more taps than random offsets, so the share of *real misses* that get a replay is likely above 35%. The
  `Attempt` table already stores `questionId` and `selected`, so the owner can measure this on existing data
  with a read-only query once the catalogue exists. No schema change.

## 3. When a replay is shown

A replay is offered only when **all** of these hold. Anything else: the normal help ladder, unchanged.

1. `MISTAKE_REPLAY` allows it for this child (section 4), and `LIVING_MATHS` is not `off`.
2. The question has a Living scene from `livingLessonFor`, and that scene's own answer is the keyed answer
   (the unknown, or the finish value). Lessons that hand back to their own ending are out for now.
3. The chosen option holds exactly one number or one fraction (as `numbersIn` reads it), and it is not the key.
4. **Exactly one** enabled slip rule for that board, run on the scene's given line, ends on exactly that value
   (exact rational equality; for fractions, the written form or its lowest terms). Two rules that turn at
   different lines: no replay. No "nearest" rule, no rounding, no fallback rule.
5. The built replay passes `replayProblems()` with nothing found (section 4), at request time.
6. The question is not in a mock test in progress (the lesson route already refuses), not a timed-out speed
   drill answer, not a tap/drag/build question, and not a bonus question.
7. The answer has been revealed (`retry !== 'open'`), so a replay can never give the answer away before the
   second go (section 5).

No model takes part in choosing, building or wording a replay.

## 4. Verification

### The key reuse

After the turn, the detour is **correct working from a line that should not have been written**. So the detour
is built as: the right scene's lines up to the turn, then the slip line, then the *existing generator run on the
slip line* (`buildLinearScene({ equation: '6x = 51 + 15' })` gives `6x = 66`, `x = 11`). Those lines pass today's
`sceneProblems` unchanged, with 11 as their answer. The fault is one line, placed by a named rule; nothing else
is new maths. The right path is the question's existing scene, untouched.

### `replayProblems(replay)`: what is checked before serving

Returns a list; empty means it may be shown. Parallel to `sceneChecks.ts`, in `src/lib/living/replay/checks.ts`.

1. **Right path:** `boardOf(right).problems(right)` is empty and its answer equals the keyed option.
2. **Trunk:** lines before the turn are the right scene's own lines (same text, same tokens).
3. **The turn is real and single:** the line before the slip line and the right scene's next line have the same
   solution (or value); the slip line does **not**. Exactly one line of the replay is flagged `slip`.
4. **After the turn, only honest working:** the slip line plus everything after it is a scene that passes the
   board's own `problems()` with the detour's end value as its answer.
5. **It lands on the tap:** the detour's end value equals the chosen option's value exactly, differs from the
   key, and the option letter is one of the question's.
6. **The rule is the only one:** re-running every enabled rule finds this one alone (rule 3.4, re-checked here).
7. **The test is true:** each side of the test lines is worth what that side of the first line is at the
   detour's value; the two ends differ; the last test line carries `≠` and no tick. (Fractions: the comparison
   the test states, such as "not longer than row 1", is evaluated and holds.)
8. **Nothing untrue is drawn as true:** every detour and test line carries the `detour` mark; none has a ring
   or a tick; the chip text is the option's own text.
9. **Words:** nothing said or shown matches `/\b(wrong|incorrect|failed|error|mistake|careless|silly)\b/i`; the
   first line said starts "One way to get"; no line says "you did", "you forgot" or "your mistake".
10. **Size:** at most 6 detour lines, 4 test lines, and `MAX_LINE_CHARS` per line; otherwise refuse.

A throw inside the checker counts as a problem, as in `sceneProblems`.

### Unit tests (`src/lib/__tests__/livingReplay*.test.ts`)

- **Whole bank:** for every Grade 5 question in a served chapter and each of its four options, build the replay.
  Keyed option: always null. Others: null, or a replay with `replayProblems` empty.
- **Floors:** counts per board must not fall below the measured figures less a margin (for example equations
  `>= 180` replayable options), the same pattern as `toBeGreaterThanOrEqual(280)` in `livingGenerate.test.ts`.
- **Named cases:** the two questions in section 1 produce the scenes sketched there (line texts asserted).
- **Refusals:** ambiguous option (two rules), offset distractor, option with two numbers, hand-back lesson,
  slip that happens to give the right answer. All null.
- **Mutation:** take a good replay and break it eight ways (make the slip line true, add a second slip, ring a
  detour line, tick the test, change the chip, drop the `detour` mark, swap in a forbidden word, end on another
  value). Each must produce a problem.
- **Each rule alone:** table tests of `apply()` on small inputs, including when it must not fire
  (`forgot to divide` on `x + 5 = 9`).
- **Determinism:** building twice gives deeply equal output.
- **Ladder:** `resultView` with `has.replay` has exactly one primary button and never offers the replay while
  `retry === 'open'`.
- **Flag:** `off` serves none; `preview` only with the developer cookie.

### Kill switch

`MISTAKE_REPLAY` (Vercel env): `off` (default until the owner has reviewed it) | `preview` (developer unlock
cookie only, as Living Maths was introduced) | `on`. Read in `src/lib/living/replay/flag.ts`. `LIVING_MATHS=off`
also turns replays off, since the right path is a Living scene. Per-rule switch-off is a code constant
(`ENABLED_SLIPS`), not an env setting.

## 5. Where it sits in the practice flow

Today (`helpLadder.ts`): first miss → kind line, hint 1, one more go (answer hidden) → second go or "Show me"
→ answer revealed, "See it move" as the one primary button, steps open.

**Recommended: at the reveal, as the one primary button, in place of "See it move" when a replay exists.**

```
first answer (graded, sent to the server)  →  miss
   └─ RetryNudge: kind line + hint 1 + "Try again"            (unchanged; no replay here)
        └─ second go right / second go missed / "Show me"     (answer now on screen)
             └─ result sheet:  [ See where it turned ]  primary     ← new, only when a replay exists
                               [ Next ]                 secondary
                               More help ▸ "See it move", steps, common mistake, Ask Sparky   (unchanged)
```

- **Which tap is replayed:** the first answer, the one that was graded. If that has no replay but the second go
  was a different miss that has one, replay the second. Never both.
- **XP and mastery:** the first answer is graded and sent before any of this. The replay route is a GET that
  writes nothing. Nothing in a replay earns XP, changes mastery, or is sent as an attempt. The owner's rule
  (first answer only) holds without any new code path.
- **Why not on the first miss:** the replay ends on the right answer, so it would end the second go. A cut-down
  version (detour and test only, no right path) is decision 2.
- **Second go right:** the replay is still offered, as a secondary button under the praise line ("You got it
  this time! ⭐"), because the child may still want to see where the first path turned.
- **After the replay:** "Try one like it" (the existing bonus question, `onTrySimilar`) is the primary button,
  then "Next". A fresh twin straight after seeing the turn is the proof-of-learning moment.
- **Wide screens:** the replay plays in the working pane, as the lesson does. Phones: the lesson sheet.
- **Reduced motion:** lines appear whole in order; no glides. The player already handles this for scenes.
- **Voice:** every line is a fixed template, pre-signed with `addSpeechSigs` like scene narration.

### Child-facing copy (exact)

| Where | Copy |
|---|---|
| Button | See where it turned |
| Sheet title | Where it turned |
| Opening | One way to get {picked} is this. Let's watch. |
| Chip on the detour's last line | your answer |
| Before the test | Let's test {picked} in the first line. |
| Test result (equations) | {left} is not {right}, so the two sides are not level. |
| Test result (expressions) | The steps were fine, but they came in a different order. Let's see which comes first. |
| The turn, lead-in | Here is the turn. |
| Turn: sign slip moving a number | To take {n} off this side, we take {n} off the other side too. |
| Turn: stopped before dividing | This line says {a} lots of {x} make {v}. We want just one {x}. |
| Turn: left the number where it was | The {n} is still on this side. It comes off first, then we share. |
| Turn: added tops and bottoms | The bottom number is the name of the pieces. Adding more {name} does not change their size. |
| Turn: stopped at the part given away | {v} is how many were given away. The question asks how many are left. |
| Turn: worked left to right | Multiplying and dividing come before adding and taking away. |
| Right amount, not simplest (short replay) | Your {picked} is the right amount. One more step makes it simplest. |
| Closing | Same start, one different move. Now you know where to look. |
| Link under the board | I did it another way |
| After that link | No problem. Let's look at the whole thing together. (opens the ordinary lesson) |
| Buttons at the end | Try one like it · Next |

Never used: wrong, incorrect, failed, error, mistake, careless, "you forgot", "you did". Sparky says "we" for
the right path and "one way" for the detour.

## 6. Build plan

### Data shape (`src/lib/living/replay/types.ts`)

```ts
import type { SceneBase } from '../scene';

export type AnswerKey = 'A' | 'B' | 'C' | 'D';

/** Catalogue ids. One per named slip; stable, used in tests and logs. */
export type SlipId =
  | 'eq.signNumber' | 'eq.stoppedBeforeDividing' | 'eq.leftNumber'
  | 'frac.addedTopsAndBottoms' | 'frac.stoppedAtPartGiven' | 'frac.addedInsteadOfTaking'
  | 'frac.notSimplest' | 'frac.biggerBottom' | 'frac.otherPart'
  | 'expr.leftToRight' | 'expr.additionFirst';

/** What a rule returns for one question: where the path turns and where it ends. */
export interface SlipPath {
  slip: SlipId;
  /** Index of the last line of the right scene that the detour shares. */
  after: number;
  /** The line that should not have been written, as the board writes lines ("6x = 51 + 15"). */
  slipLine: string;
  /** Where the detour ends, exact. */
  end: { n: number; d: number };
  /** Template values for the turn line ({ n: '15' }). */
  words: Record<string, string>;
}

/** One rule of the catalogue. `Given` is the board's own parsed question. */
export interface SlipRule<Given> {
  id: SlipId;
  board: string;
  /** Null when the slip cannot happen on this question, or would give the right answer. */
  apply(given: Given): SlipPath | null;
}

/** A line of the detour or the test, in the board's own line type, plus its role. */
export type DetourRole = 'shared' | 'slip' | 'follows' | 'test';

export interface MistakeReplay<S extends SceneBase = SceneBase> {
  questionId: string;
  picked: { key: AnswerKey; text: string };
  slip: SlipId;
  /** Shared lines, the slip line, what follows from it, then the test. Same scene type as the board. */
  detour: S;
  /** One role per line of `detour`. Exactly one 'slip'. */
  roles: DetourRole[];
  /** Said and drawn at the turn, on the last shared line. */
  turn: { say: string[]; bothSides?: string; pulse?: string };
  /** The question's ordinary Living scene. Played from line `resumeAt`. */
  right: S;
  resumeAt: number;
  closing: string;
}

/** A board that can replay adds this beside its BoardLogic. */
export interface ReplayLogic<S extends SceneBase = SceneBase> {
  board: string;
  build(right: S, picked: { key: AnswerKey; text: string }, questionId: string): MistakeReplay<S> | null;
  problems(replay: MistakeReplay<S>): string[];
}
```

### Files

| Add | Purpose |
|---|---|
| `src/lib/living/replay/types.ts` | Above |
| `src/lib/living/replay/flag.ts` | `MISTAKE_REPLAY` |
| `src/lib/living/replay/flowSlips.ts` | The equation rules and `flowReplay: ReplayLogic<FlowScene>` |
| `src/lib/living/replay/checks.ts` | `replayProblems` (shared rules 1-10; board-specific truth delegated to the board's `problems`) |
| `src/lib/living/replay/registry.ts` | `REPLAYS: ReplayLogic[]`, `replayFor(node, questionId, beats, options, correctKey, pickedKey)` |
| `src/lib/living/replay/words.ts` | The fixed copy templates |
| `src/components/living/ReplayScene.tsx` | Player: detour → test → turn → right path. Wraps the existing board views |
| `src/lib/__tests__/livingReplay.test.ts`, `livingReplayBank.test.ts` | Section 4 |

| Change | What |
|---|---|
| `src/app/api/teach/[questionId]/route.ts` | `?picked=A` (validated to A-D): adds `replay` to the response when one exists. `?check=1&picked=A` adds `replay: true/false`. Same auth, rate limit and open-test refusal |
| `src/lib/living/build/linear.ts` | Export what `flowSlips` needs to read a line and to build from a slip line (no behaviour change) |
| `src/components/living/FlowBoard.tsx` (+ later `FractionsBoard.tsx`) | A `detour` look per line (wash, dashed outline, no ring or tick), a ghost state, a folded ghost row, the `≠` test end. The `≠` and lopsided note drawing already exist |
| `src/components/practice/helpLadder.ts` | `has.replay`; `ResultView.replay: ButtonRank`; one-primary rule kept |
| `src/components/practice/ResultPanels.tsx`, `practice/[topicId]/page.tsx` | The button, opening the replay sheet/pane, "I did it another way" |
| `CLAUDE.md` | One paragraph under "Truth vs Delivery" (owner approves the wording) |

**Schema: nothing.** Replays are built on request from the stored question and its lesson. No new table, column
or migration. (If the owner later wants "was this it?" answers kept, that would need one; it is cut.)

### Phases (one coding agent each)

| Phase | Delivers | Done when |
|---|---|---|
| R1 Engine and equations | Types, flag, `flowSlips` (three rules), `checks.ts`, registry, both test files | Bank test green; `>= 180` equation options replayable; no UI |
| R2 Player and practice wiring | `ReplayScene`, `FlowBoard` detour look, route param, `helpLadder`, result panel, copy, voice signing; a row in `/dev/living/boards` to play a replay by question id and option | Owner plays the section 1a replay in the local app with `MISTAKE_REPLAY=preview`; tsc and vitest green |
| R3 Fractions | `fractionsSlips` (six rules), board-specific tests, `FractionsBoard` detour row and length guide | Section 1b plays; `>= 200` fraction options replayable |
| R4 Expressions | `exprSlips` (left to right, addition first), ladder detour look | `>= 100` expression options replayable |
| R5 Coverage (content, not code) | New generated questions draw wrong options from the catalogue; optional rule tags for past-paper options, checked by `replayProblems` | Separate decision; changes the bank |

R1 and R2 must be in order. R3 and R4 can run side by side after R2.

### Risks

| Risk | Handling |
|---|---|
| The path shown is not what the child did | "One way to get…" framing; "I did it another way" link; exactly-one-rule requirement; decision 1 |
| A false line of maths is on screen (and in a screenshot) | Detour look on every such line, never ringed or ticked, always followed by the `≠` test; checker rules 7-8 |
| Showing the slip could teach the slip | Detour is short (6 lines at most), tested at once, and the right path is longer and ends the scene |
| Coincidence: a rule reproduces a random offset | Each rule's `apply` has preconditions; ambiguous options refused; per-rule `ENABLED_SLIPS` |
| Low coverage on past-paper and AI-written questions (8-19%) | Say so; R5; the ladder is unchanged where there is no replay |
| Phone width with two paths | One column, detour folds to one ghost row; refuse over `MAX_LINE_CHARS` |
| A weak replay feels like a telling-off | Rules that only restate ("gave the starting number") and "added where it says take away" are left out until reviewed |
| Result panel gets a third main action | Replay replaces "See it move" as primary; the lesson moves under "More help" |
| Length (about 40 s) | Cap of 45 s by line limits; "Skip to the right path" is the existing step-forward control |

### Cut for the first release

Fractions and expressions boards; the wide-screen two-column fork; any replay before the reveal; bonus
questions; hand-back lessons (word problems that finish on the ordinary board); Grade 4; "was this it?"
logging; authored tags; bracket slips (0 measured hits); the Attempt-table measurement (do it once, by hand).

## 7. Decisions for the owner

| # | Question | Recommendation |
|---|---|---|
| 1 | **How is the replay framed?** "This is what you did" is the stronger promise, but a tap does not prove the path, and in a sample two of about 45 matches had a different stored reason | **"One way to get 11 is this"**, with the "I did it another way" link. The button can still feel personal ("See where it turned") and the chip says "your answer". Call it the child's own path only once Wave 4B records real moves |
| 2 | **When does it appear?** At the reveal only, or also a cut-down version (detour and test, no right path) on the first miss, before the second go | **At the reveal only for the first release.** It keeps the second go honest and needs no new ladder stage. Try the first-miss version in preview afterwards: it may be the better teaching moment, but for two-step equations it nearly gives the answer away |
| 3 | **What ships first, given a 35% hit rate?** Equations alone reach 24% of wrong options on 52% of questions, mostly through "stopped before dividing". Fractions reach 44% on 85% and are the most visual | **Ship equations first (R1-R2) behind `preview`, because that board and its checks are the most mature; follow at once with fractions (R3), and approve R5 (wrong options drawn from the catalogue) as a content task.** Without R5 the feature stays rare on the questions that matter most |
