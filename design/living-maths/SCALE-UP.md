# Living Maths: scaling up, Grade 5 first

Status: plan, 27 Dec 2026. Builds on version 2 (down the page, two zones, follow the 4, the visual check).

## 1. What Grade 5 already has

- `data/bank/grade5/gr5_equations.json`: 307 questions. Every one already has an "Explain it to me" lesson.
- 260 of those lessons contain a checked equation line, for example `9x + 25 = 133`. That line is the input a
  Living scene needs.
- Equation shapes among the 260:
  - 137 are `ax + b = c` and 64 are `ax − b = c` (77% together).
  - About 40 have like terms (`12x + 33 − 9 = 120`, `x + 2x + 7 = 43`).
  - About 10 have the variable on both sides (`4x + 18 = 7x − 12`).
  - About 10 have brackets (`3(x + 4) = 30`, `(5x − 12) + (3x − 8) = 60`).
  - A few use decimals.
- The 47 without an equation line are verification, simultaneous-equation and geometry questions. They keep
  their current lesson.

So one generator for "linear equations in one unknown" covers about 260 Grade 5 questions. The same generator
also covers the Grade 4 equations chapter (134 lessons) and later grades.

## 2. The capability, in four layers

| Layer | What it is | Where | Grade-specific? |
|---|---|---|---|
| 1. Engine | The scene format (`flow.ts`), the board (`FlowBoard.tsx`) and the player (`FlowScene.tsx`). It knows nothing about equations: it plays lines, notes, arcs, crossings-out, rings and ticks. | `src/lib/living/`, `src/components/living/` | No |
| 2. Generators | Code that turns one piece of maths into a scene. It does the calculation, plans the moves and writes the narration from fixed templates. One generator per family of maths. | `src/lib/living/build/` | No (per maths family) |
| 3. Truth checks | The existing `livingFlow` tests, run on every generated scene for every bank question. | `src/lib/__tests__/` | No |
| 4. Delivery | Which questions get a scene, where it plays, the feature flag. | API route + practice page | Per grade, by config |

### Generator 1: linear equations (Grade 5 equations first)

Input: the question's checked equation (from its lesson) and its keyed answer. Steps, in a fixed teacher's
order, each producing one line and one move per spoken phrase:

1. **Open brackets** (follow the 4): an arc from the multiplier, a working note `4 × 3x`, the answer drops in.
2. **Collect like terms on each side:** light up the like terms, note `12x − 2x`, then `10x`.
3. **Move the x terms** to the side with the bigger x coefficient, so x stays positive. Sticky notes on both
   sides (`− 3x`), then a crossing-out where they cancel.
4. **Move the numbers** to the other side the same way (`+ 34` on both sides).
5. **Divide** both sides by the coefficient (bar and number under each side).
6. **Ring the answer.**
7. **Check:** copy the first line down with the answer flying into every x, work each side out, then tick.

All the arithmetic is done in code with exact fractions, so decimals and fractions never round. Every working
note is checked to equal the term it becomes.

**Turns for the child,** placed by rule and capped at two per scene:
- one "what do we do to both sides?" choice, with a one-sided option that shows `≠`;
- one arithmetic prediction (for example `4 × (−5)`).

**Narration** comes from fixed sentence templates ("Four times three x is twelve x"). Numbers are read by the
existing `toSpeech`. No model is called when a scene plays or when it is built.

**Refusal:** if an equation doesn't fit (two unknowns, x in a denominator, a non-integer path the templates
can't say), the generator returns nothing and the question keeps its current lesson. It never shows a scene
that might be wrong.

**The answer must match the key:** if a question asks for something other than x, one of two things happens
(built 27 Dec 2026):
- when the lesson writes what is asked as maths (`4x + 1 = ?`), the scene adds **finish lines**: `4x + 1 = 4×3.5 + 1`,
  then `14 + 1`, then `15`, ringed. That number must equal the keyed answer;
- otherwise (word problems: "how much did 3 packets cost?"), the lesson's own beats take over on the ordinary
  board from where the lesson writes `x = <the scene's answer>`. The lesson is checked offline to end on the
  keyed answer, and the scene's answer must match the lesson's.

A lesson that writes its answer before any equation (a trap question: "you never needed x") gets no scene.
Animating the side calculation would teach the opposite of the lesson.

**Coverage (27 Dec 2026):** 284 of the 307 Grade 5 equations questions. The other 23: 21 are not one linear
equation to solve (systems such as `A + M = 400, M + O = 300`, number puzzles, writing the equation from words,
rearranging a formula, an unknown under a fraction bar, fractions such as `m − 1/4 = 1/20`, a fraction answer),
and 2 are trap questions. They keep their ordinary lesson; each kind needs its own generator (step E).

### Where the calculation runs

**Recommended:** generate when the scene is asked for, on the server, from the stored equation. It is pure
deterministic code with no model. The test suite runs the generator over every Grade 5 (and Grade 4) bank
equation, so a scene can't ship unless it passes the truth checks. This needs no extra build step, and a fix
to the generator fixes every scene at once.

The alternative is to build scenes offline into JSON, as teach mode does. That makes each scene reviewable as
a diff, but it adds a build script and a regenerate step after every change.

## 3. Delivery for Grade 5

- **Where:** "Explain it to me" on a Grade 5 equations question plays the Living scene when one exists. When
  none exists, the existing lesson plays. Same button, same tutor voice, same place.
- **Story first:** for word problems, the opening beats of the existing lesson (setting up the equation from
  the story, with any figure) play on the ordinary board, as written. Then the Living board takes over, with
  the story's lines on a card above it.
- **Feature flag `LIVING_MATHS`:**
  - `off`: the default and kill switch.
  - `preview`: only a browser that has the developer unlock cookie sees scenes. This is how the owner tries
    it in production, signed in as a test child so the voice works.
  - `grade5`: all Grade 5 children.
  - `all`: every grade a generator covers.
- **Voice:** say lines are fixed text, so they can be pre-signed and cached like the tutor's reaction lines.
  Each line is fetched once and served from the cache after that.
- Nothing feeds XP, mastery or grading.

## 4. Rollout

| Step | What | Output |
|---|---|---|
| A | Generator 1 for the common shapes: `ax ± b = c`, like terms, numbers on both sides. Tests over all 260 Grade 5 equations. | About 210 Grade 5 questions with a scene |
| B | Delivery: an API route that serves a question's scene, "Explain it to me" plays it, the `LIVING_MATHS` flag, voice pre-signing. Merge with the flag at `preview`. | Owner tries it in production |
| C | Brackets, x on both sides, decimals. The story card for word problems. The "answer must match the key" last line. | About 255 Grade 5 questions |
| D | Turn on `grade5` after the owner's review and the budget-phone test. | Grade 5 children see it |
| E | Next generators, reusing the engine. **Order of operations (BODMAS) and integers:** the same down-the-page board, simplifying one operation per line. **Fraction equations** (`x/3 + 2 = 7`): multiply both sides. **Fractions** (`3/4 + 1/8`): needs a new bar-model board (storyboard 2). | Grade 5 BODMAS, integers, fractions |
| F | Grade 4 equations and Grade 6+: the same generators on those banks. Only config changes. | Other grades |

## 5. Risks

- **Long lines on phones:** a few Grade 5 equations, like the five-bracket one, will be too wide at a
  readable size. Those either refuse, or wait for a two-row layout.
- **Templated narration can sound repetitive across many scenes.** Each step gets 2 or 3 phrasings, chosen by
  the question id so the choice is stable.
- **Voice cost:** about 25 lines per scene × 260 scenes is about 6,500 short lines. Cached after first use.
- **The current lessons stay** as the fallback, so turning the flag off always returns to today's behaviour.
