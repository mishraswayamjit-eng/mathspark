# Tap the next move (Wave 4B design)

Status: design only, 28 Dec 2026. Nothing here is built. Branch read: `ipm-frontend-port`.

## 0. What exists today (read this first)

Living Maths lessons are not purely watched today. Every board already has **turns**: Sparky asks a
question before a move, two or three buttons appear under the board, the child gets one go, Sparky
replies, and the lesson carries on (`StepAsk` in `src/lib/living/types.ts`, played by
`useLessonPlayer.choose`). Seven of the eight boards can also draw what a choice that misses would do
(`lopsided`, `breaks`, `traps`, `shows`, `miss`).

So this feature is an upgrade of the turn, not a new mechanism. What is missing today:

| Today | With "Tap the next move" |
|---|---|
| A quiz question under the board ("What is one part worth?") | A move the child makes ("Your move") |
| Buttons only; nothing on any board can be tapped | Buttons, plus tapping the thing itself where there is one |
| One go. A miss gets one spoken line; the lesson moves on | The pick is carried out, shown, undone, and the child gets one more go |
| Only slips have a picture (`≠`). A legal move that does not help gets words only | Legal-but-unhelpful moves are carried out by the engine and shown as true but no closer |
| A right pick gets "That's it!", then Sparky narrates the move as his own | The board carries out the child's pick at once: "Yes! Take 18 from both sides." |
| Choice labels are free text; the checks only see that they differ | Each choice carries the move as data; the label is generated from it and checked |
| Nothing at the end | "You chose 2 of the moves yourself!" |

Three small faults found while reading, which Phase 0 fixes:
- Per-choice `replies` are in the scenes (geometry, expressions) but `livingPlan` passes only `ifNot`
  to the player, so `TeachPlayer` never says them. Only the old dev players (`LivingScene.tsx`,
  `FlowScene.tsx`) do.
- Comments on `FactorMiss` and `MissDraw` say "before the turn is offered again", but the player never
  offers a turn again.
- `LivingLesson.tsx` learns that a lesson ended by watching the page for a "Watch again" button
  (a `MutationObserver`). It needs a real callback before it can show a moves line.

## 1. The idea

1. At one or two chosen moments the board goes still and Sparky says "Your move".
2. The child picks the next move from two or three choices, or taps the part of the board to act on.
3. The right pick is carried out at once, as the child's own move.
4. Any other pick is carried out too, briefly, so the child sees what it does; then it is undone
   with one kind line and the child has one more go. After that, or on "Show me", Sparky does it.
5. No score, no hearts, no XP. Every choice and every preview is computed by the board's exact engine
   and checked before a child sees it. No model is involved.

### Walk-through A: equations (`flow`), `BOOST_EXT_G5_WS_B6_013_06`, 7x + 18 = 95

Times are estimates at normal speed with the voice on.

| Time | What happens |
|---|---|
| 0:00 | Line 1 is written. Sparky tells the story of the secret number. |
| 0:09 | **Pause 1.** The board is still. `+ 18` gets a dashed outline. "We want 7 x on its own. What should we do?" |
| 0:13 | Child picks. See the three outcomes below. |
| 0:16 | (Right pick) `− 18` lands over both sides, 18 cancels, `95 − 18` drops in as 77. Line 2: `7x = 77`. |
| 0:27 | **Pause 2.** `7x` is outlined. "7 x means 7 lots of x. How do we get to just one x?" |
| 0:31 | (Right pick) A bar and a 7 go under both sides. Line 3: `x = 11`, ringed. |
| 0:40 | The check plays as today (no pauses in a check). `95 = 95`, ticked. |
| 1:05 | End card: "You chose 2 of the moves yourself!" |

```
 Pause 1                                  Detour: "Add 18 to both sides"
 ┌──────────────────────────────┐         ┌──────────────────────────────┐
 │  7x ┌╌╌╌╌╌┐                  │         │  7x + 18  =  95              │
 │     ╎+ 18 ╎  =  95           │         │  7x + 36  =  113   (try-out) │  grey, true line
 │     └╌╌╌╌╌┘                  │         └──────────────────────────────┘
 └──────────────────────────────┘         "Both sides are still equal, but now there is
  Your move                                36 to clear. Let's rub that out."
 [ Add 18 to both sides          ]        → grey line fades, that button dims, "Have another go."
 [ Take 18 from both sides       ]
 [ Take 18 from the left side only ]      Slip: "Take 18 from the left side only" (drawn today)
            Show me                       ┌──────────────────────────────┐
                                          │  − 18                        │
 Right: "Take 18 from both sides"         │  7x + 18  ≠  95              │  "=" turns into "≠"
  − 18              − 18                  └──────────────────────────────┘
  7x + 18     =     95                    "Now the two sides are not equal. What we do to
  7x          =     77                     one side, we do to the other."  → undone, one more go.
 "Yes! Take 18 from both sides."
```

Pause 2 detours, both computed: "Take 7 from both sides" gives `7x − 7 = 70`; "Multiply both sides
by 7" gives `49x = 539`. Both are true at x = 11 and neither is closer to `x = …`.

### Walk-through B: fractions, `BOOST_EXT_G5_WS_B7_020_05`, which is greater, 3/4 or 2/8?

| Time | What happens |
|---|---|
| 0:00 | Row 1: a bar in 4 pieces, 3 coloured. Row 2: a bar in 8 pieces, 2 coloured. |
| 0:11 | **Pause 1.** "The pieces are different sizes, so we cannot just count them. What is your move?" |
| 0:16 | (Right pick) Every quarter splits in two. Row 3: 6/8. "Yes! Cut every quarter into 2. Now they are eighths." |
| 0:24 | 2/8 comes straight down. Today's second turn ("Which is greater, six eighths or two eighths?") stays as it is: it asks for a fact, not a move. |
| 0:35 | Line up, answer ringed, check ticked. End card: "You chose a move yourself!" |

```
 Pause 1                                   Detour: "Cut every quarter into 3"
 3/4  [███|███|███|   ]                    3/4   [███|███|███|   ]
 2/8  [█|█| | | | | | ]                    9/12  [█|█|█|█|█|█|█|█|█| | | ]   ghost row, grey
  Your move                                2/8   [█|█| | | | | | ]
 [ Cut every quarter into 2 ]              "Still three quarters, but twelfths do not match
 [ Cut every quarter into 3 ]               eighths either. Let's put it back."
 [ Cut every eighth into 2  ]              Detour: "Cut every eighth into 2" → ghost row 4/16:
            Show me                        "Still two eighths, but sixteenths do not match quarters."
```

The tempting slip "just compare the tops" is **not offered here**: in this question it would land on the
right answer (3 is more than 2, and 3/4 is greater), so the board could not truthfully show it going
astray. It is offered only where it misleads (2/3 against 3/8). Section 4, rule 6.

### Walk-through C: bar pictures, `BOOST_EXT_G5_WS_B3_019_06`, 104 marbles in the ratio 3 : 5

| Time | What happens |
|---|---|
| 0:00 | The lesson's two story beats, then two bars: 3 parts and 5 parts. "Together they make 104." |
| 0:14 | Today's first turn ("How many equal parts are there altogether?") stays: a fact, not a move. The card shows `8 parts = 104`. |
| 0:24 | **Pause 1.** "Your move: find what one part is worth." |
| 0:28 | (Right pick) The note `104 ÷ 8` builds from the card and drops in as `1 part = 13`; 13 is written in every part. "Yes! Share 104 by 8." |
| 0:40 | 5 parts of 13 make 65, ringed. Check: 39 and 65 make 104. End card: "You chose a move yourself!" |

```
 Pause 1                                   Slip: "Share 104 by 5" (drawn today)
 Top     [   |   |   ]            ?        Top     [20.8|20.8|20.8]
 Bottom  [   |   |   |   |   ]    ?        Bottom  [20.8|20.8|20.8|20.8|20.8]
 └────────── 104 ───────────┘              └───── 166.4 ≠ 104 ─────┘
  Your move                                "The 104 fills all 8 parts, not just one bar.
 [ Share 104 by 8 ]                         Let's put that back."  → undone, one more go
 [ Share 104 by 5 ]                         (with two choices, the second go is the right one:
            Show me                          the child makes the move knowing why)
```

The bar board has slips but no natural legal-but-unhelpful moves (section 2).

### Tapping the board itself: expressions, `EXT_G5_FP_2019_026`, {(4 + 2 × 6) ÷ 4} − 4

```
 Pause 1: "Which part do we work out first? Tap its sign."
        {( 4  (+)  2  (×)  6 )  ÷  4 }  −  4          (+) (×) = 48px tap targets on the signs
 Tap ×  → 2 × 6 lifts, 12 drops in: {(4 + 12) ÷ 4} − 4.   "Yes! Times goes before plus."
 Tap +  → "4 + 2" is written over them and its line "{(6 × 6) ÷ 4} − 4  =  5  ≠  0" shows (drawn
          today from ExprTrap), then goes. "Times and divide come before plus and minus."
 The two buttons [ 2 × 6 ] [ 4 + 2 ] stay under the board as the other way in.
```

## 2. Where the choices come from

A scene is already a list of frames, and the frame after a pause **is** the right move: it holds
exactly what the board will do. The right choice is read off that frame, never written separately.

The other choices come from a fixed **catalogue per board**: a short list of move templates, each
filled in with this question's numbers and carried out by the board's own exact engine
(`src/lib/living/build/rational.ts` and each board's builder). Two kinds:

- **Detour**: a legal move. The result is true, but no closer to the answer. Shown as a grey try-out.
- **Slip**: a common mistake. The result is untrue, and the board shows that (`≠`, a ghost bar that
  is the wrong length, a total that does not fit).

A template is dropped for a question when its result cannot be shown truthfully (section 4). The
catalogue never offers a second move that also makes progress, so there is always exactly one right pick.

### Catalogue, board by board

| Board | Good pause points (step kinds) | Detours (legal, no closer) | Slips (untrue, shown) | Tap on the board |
|---|---|---|---|---|
| `flow` equations | A frame with two `op` notes ("− 18" on both sides); the divide frame (two `under` notes) | Same operation instead of the inverse (`7x + 36 = 113`); multiply instead of divide (`49x = 539`); take the coefficient away (`7x − 7 = 70`) | One side only (`≠`, exists as `lopsided`) | Later: tap the term to clear, then choose |
| `expr` order of operations, integers | First solving line ("which part first"); a frame with a `hop` | None: any other order changes the value | Left-to-right, or plus before times (exists as `traps`, with the value it would give); hop the other way (`wrongWay`) | Yes, release 1: tap the sign of the part |
| `fractions` | `move.kind` of `cut`, `join`, `group`, `pick`; the add frame (`gather`) | Cut by a number that still does not match the other row; cut the other row | Add tops and bottoms (ghost bar too short, exists as `breaks`); compare the tops (only where it misleads) | Later: tap the row to cut |
| `bar` percentages, ratio, interest | The frame with a `note` that makes the unit `card` ("104 ÷ 8"); the last sum (cost plus profit) | None | Share by one bar's parts, not all (exists as `lopsided`: `166.4 ≠ 104`); times for share; add for take away | Later: tap parts to shade ("20 per cent is 2 parts") |
| `place` columns, decimals | A frame with a `borrow` or `carry` mark; a `slide` | None | Take away upside down, forget the carry, slide the other way (all exist as `miss`) | Later: tap the column to borrow from |
| `factors` trees, Venn, digits | A Venn `place` frame; "which primes make the LCM" | None | One prime too many in the middle, middle only for an LCM (exist as `shows`) | Later: tap the Venn region |
| `geometry` | The frame that writes the sum from the shape's labels | None | Perimeter sum for area and the reverse; all of the box for a triangle (exist as `miss`) | Later: tap the sides walked |
| `journey` speed | The frame that writes the sum for a leg | None | Times for divide and the reverse. **No miss drawing exists**; would need one | No |

Not suitable as pause points anywhere: check lines, the first line, a fact with one answer and no
decision ("What is 2 times 2 times 2?"), and factor-tree splits (56 = 2 × 28 and 56 = 7 × 8 are both
right, so there is no single right move).

### Honest counts (Grade 5 bank, 28 Dec 2026)

Counted by running every Grade 5 question in a Living chapter through `livingLessonFor` (2,898
questions, all with a lesson). A turn is counted as a **move turn** unless it asks for a bare fact
("What is…", "How many…", "How much…", "Which is greater…" with plain numbers as choices). The
classifier was a throwaway script, not committed; Phase 0 turns it into a test with floors.

| Board | Scenes | With any turn today | With a move turn | Move turns | Of those, a miss is already drawn |
|---|---|---|---|---|---|
| `flow` | 284 | 284 | **284** | 552 | 274 |
| `bar` | 327 | 327 | **327** | 418 | 170 |
| `expr` | 237 | 220 | **220** | 231 | 231 |
| `fractions` | 220 | 220 | **213** | 227 | 48 |
| `geometry` | 202 | 202 | **202** | 229 | 110 |
| `place` | 354 | 268 | **169** | 169 | 169 |
| `factors` | 245 | 235 | **133** | 142 | 111 |
| `journey` | 50 | 50 | **50** | 66 | 0 |
| **All** | **1,919** | **1,806** | **1,598** | **2,034** | **1,113** |

- 1,598 of 1,919 scenes (83%) already hold at least one decision that becomes a pause with no new
  maths content. The other 321 keep playing exactly as today.
- Of the 1,919 scenes, 496 come from `ai_generated` or `ipm_textbook` questions, which reach children
  only when their own switches are on. Without them: **1,185 of 1,423 scenes** get a pause.
- 670 fact turns stay as ordinary turns.
- New in this design and not yet in any scene: detour previews (flow, fractions) and board taps.

## 3. Interaction rules

**How many.** At most two move pauses in a lesson, and at most two turns of any kind (today's cap in
`SCALE-UP.md` and the boards' checks stays). A move pause replaces a turn; it never adds one. Never
on the first line, never in a check or finish line, never two frames running.

**The sequence at a pause.**

1. The frame before ends. Nothing on the board moves (SPEC rule). The thing the move acts on gets a
   dashed outline. A chip above the choices reads "Your move".
2. Sparky says the prompt once. The choices are large buttons (as `LessonAsk` today, 56px); on a
   board with tap targets, those are live too.
3. **Right pick:** the button turns green with a tick, and the board starts the move within 150 ms
   while Sparky says the turn's `sayDone` line. No separate praise sentence.
4. **Detour or slip (first go):** buttons lock. The board plays the preview (about 0.6 s in), holds it
   while Sparky says that choice's nudge, then undoes it (about 0.3 s). The button dims and
   keeps its label. Caption: "Have another go." The prompt is not said again.
5. **Second go that also misses, or "Show me" at any time:** Sparky says the turn's `ifNot` line and
   does the move with the frame's ordinary `say`. The right button is ticked, as today.
6. No timer, no countdown. After 20 seconds with no tap, Sparky says once: "Take your time. If you
   would like to see it, tap Show me."

Showing the consequence and undoing it is recommended over a bare nudge and re-ask: seeing `≠`, or
a true line that is no nearer, is the lesson. The cost is about 6 seconds a miss, bounded at one per pause.

**Skipping.** "Show me" under every pause (exists). A new "Just watch" switch in the lesson controls,
remembered on the device (`mathspark_living_watch`, the same way the hands-on sound setting is kept):
when on, lessons play straight through with no pauses. "Skip to the end" works as today.
Back one step during a pause goes back, as today.

**Reduced motion.** Previews and their undo appear and go with a short fade only; no wobble, no
flying parts. `≠` and ghost rows are held still for the length of the nudge. Target outlines do not pulse.

**Voice.** Every new line (prompt, each nudge, `sayDone`, the 20-second line, "Have another go") is
added to `livingSpokenLines` so the teach route signs it with the rest. The nudges for a pause are
fetched ahead when the pause begins (`prepare`). With the voice off, captions are timed as today.

**Touch targets.** Buttons stay at least 56px tall. A board tap target is a box at least 48 by 48 CSS
pixels, with centres at least 56px apart. A scene whose targets cannot meet that at 320px wide is
served with buttons only (decided by a pure layout function, tested per scene).

**Screen readers and keyboard.** The buttons are the accessible path: `role="group"` with
`aria-label="Your move: choose one"`; each button's name is its label; a dimmed button gets
`aria-disabled` and "tried" in its name. Board tap targets are a pointer shortcut only
(`aria-hidden`, not in the tab order), so nothing is announced twice. The caption area is
`aria-live="polite"` so nudges are read out. A preview has a text equivalent in the nudge itself
("now there is 36 to clear"). Keys: Tab and Enter as usual; 1, 2, 3 pick a choice; Space does not
pause during a turn (as today).

## 4. Data shape, checks, tests, kill switch

### Types (additive)

`StepAsk` gains one optional field. A turn without it plays exactly as today, and a turn with it
still carries `choices`, `answer` and `ifNot`, so with the feature off it plays as today's turn.

```ts
// src/lib/living/moves.ts (new, client-safe)

export type MoveVerdict = 'right' | 'detour' | 'slip';

/** A move in a board's own words. The button label is generated from this, never typed. */
export type BoardMove =
  | { board: 'flow'; op: 'add' | 'take' | 'times' | 'divide'; by: string; sides: 'both' | 'left' | 'right' }
  | { board: 'expr'; takes: [string, string, string] }            // operand, sign, operand token ids
  | { board: 'expr'; hop: 'left' | 'right' }
  | { board: 'fractions'; op: 'cut' | 'join'; row: number; by: number }
  | { board: 'fractions'; op: 'group' | 'pick' | 'addTops' | 'addBoth' | 'compareTops'; n?: number }
  | { board: 'bar' | 'geometry' | 'journey'; sum: string }         // "104 ÷ 8", as evalExpr reads it
  | { board: 'place'; op: 'borrow' | 'straight' | 'carry' | 'noCarry' | 'slide'; place: number; way?: 'left' | 'right' }
  | { board: 'factors'; op: 'share' | 'lcmFrom'; prime?: number; count?: number; region?: 'both' | 'all' };

/** What the board plays for a pick that is not the right one, then undoes. */
export type MovePreview =
  | { kind: 'line'; text: string }      // flow detour: a true line, drawn grey under the current one
  | { kind: 'row'; n: number; d: number; against: number }   // fractions detour: a ghost row worth the same
  | { kind: 'own' };                    // the board's existing miss drawing for this choice index
                                        // (lopsided, breaks, traps, shows, miss): unchanged data

export interface MoveOption {
  move: BoardMove;
  verdict: MoveVerdict;
  preview?: MovePreview;                // required unless verdict is 'right'
  nudge?: string;                       // required unless verdict is 'right'; spoken, no symbols
  targets?: string[];                   // ids on the board that pick this option when tapped
}

export interface MoveTurn {
  /** Same length and order as StepAsk.choices. */
  options: MoveOption[];
  /** Said as the child's right pick plays, in place of the frame's `say`. */
  sayDone: string;
  /** 'board': the options have tap targets; the buttons stay as the other way in. */
  input: 'buttons' | 'board';
}

// src/lib/living/types.ts
export interface StepAsk { /* …unchanged… */ move?: MoveTurn }
```

Player-side additions, all optional:

```ts
// src/lib/teach/types.ts: BeatAsk 'choose' gains
{ kind: 'choose'; choices: string[]; answer: number; ifNot: string;
  replies?: Record<number, string>;   // said for that choice instead of ifNot (fixes the unspoken replies)
  tries?: 1 | 2 }                     // absent or 1: today's behaviour
// TeachBeat gains
sayChosen?: string;                   // said instead of `say` when the turn before it was picked right
// LessonView gains
tried: number[];                      // choices already tried on this beat
// LivingBoardProps gains
turn?: { ask: BaseAsk; tried: number[]; onPick: (choice: number) => void } | null;  // while asking
// TeachPlayer gains
onDone?: (summary: { movePauses: number; movesChosen: number }) => void;
```

`livingPlan` (`src/lib/living/beats.ts`) fills these from `ask.move` when the feature is on: `tries: 2`,
`replies` from the nudges, and `sayChosen` on the beat after the pause. Boards that ignore `turn`
and the new preview kinds keep working: a `miss` they do not understand draws nothing, as today.

### Verification (`moveProblems`, beside `sceneChecks`)

A new pure function in `src/lib/living/moveChecks.ts`, called from every board's `problems()`, so it
runs in the unit tests and again in `livingLessonFor` before a scene is served. For each turn with `move`:

1. `options` has the same length as `choices`: two or three.
2. **Exactly one right move**: one option has verdict `right`, and it is at index `answer`.
3. **Labels are true**: `choices[i]` equals `labelOf(options[i].move)`, the one function per board
   that turns a move into words. A label cannot say one thing while the board does another.
4. **The right move is the frame's move**: applying it to the board as it stands before the pause
   gives exactly the board after the pause's line. Flow: the line it produces is the next line's
   `text`. Expressions: `takes` are the ids the next frame lifts. Fractions: it equals `frame.move`.
   Bar, geometry, journey: the sum's value is the value the frame writes.
5. **A detour is legal and no closer**: its result is recomputed and must equal the stored preview;
   it must be true (flow: true at the answer and the answer is its only solution, using
   `evaluate` and `solveLinear` from `equation.ts`, which is separate code from the builder;
   fractions: worth the same amount exactly); and the number of moves the generator still needs from
   there is not smaller than from the line before the pause.
6. **A slip is really untrue, and shown so**: flow: the two sides differ at the answer. Expressions:
   the trap's value is not the scene's value (existing rule). Bar: the broken total differs from the
   true one and can be written (existing rule). Fractions: the ghost is worth a different amount
   (existing rule). A slip that happens to land on the right result for this question is not offered.
7. No option other than the right one produces the right result; no two options produce the same result.
8. Words: prompt, nudges and `sayDone` contain none of wrong, incorrect, failed, error; every number
   said is on the board or in the preview; every option that is not right has a nudge.
9. Targets: each id is on the board before the pause; no id belongs to two options; with `input:
   'board'` every option has at least one target.
10. At most two move pauses in a scene; none on the first line or on a check or finish line.

A generator attaches `move` to a turn only when that turn passes rules 1 to 9; otherwise the turn
stays a plain turn. `problems()` is the last guard: a scene that still fails plays its ordinary lesson.

### Unit-test plan

| Test | What it proves |
|---|---|
| `livingMoves.test.ts`, sweep | For every bank scene on a board in scope: `moveProblems` is empty; counts per board are logged and held by floors (flow at least 280 scenes with a move pause, expr at least 215) |
| Same file, tampering | Flip a verdict, edit a label, change a preview's number, give two options the same result, add a forbidden word: each makes `moveProblems` non-empty |
| Same file, fixed cases | The six `LIVING_SHOWCASE` equations: exact detour lines (`7x + 36 = 113`, `49x = 539`, `7x − 7 = 70`, …) |
| `livingBeats` plan test | With the feature off, `livingPlan` gives beats deep-equal to today's for every showcase lesson (existing scenes play unchanged). With it on: `tries`, `replies`, `sayChosen` present, and `livingSpokenLines` lists every nudge and `sayDone` |
| Player reducer test | The turn logic as a pure function (`nextTurnState`): right → play; miss → preview → ask again with the choice dimmed; second miss → `ifNot` then play; Show me; Just watch; ordinary lessons (no `tries`) behave as before |
| Target layout test | For every `input: 'board'` scene at 320, 360 and 390px: boxes at least 48px, centres at least 56px apart, inside the board; otherwise the scene reports `buttons` |
| `livingRegistry.test.ts` (existing) | Still green: samples make sound lessons |

### Kill switch

`LIVING_MOVES` (server env, read next to `livingMathsOn()` in the teach route). Off: the route removes
`move` from every turn before sending, so the client plays today's turns and none of the new lines are
signed. Until the owner has played it, the default is off and `LIVING_MOVES=on` tries it in the local
app; at release the default flips to on and `LIVING_MOVES=off` is the kill switch, matching
`LIVING_MATHS=off`. Independent of that, "Just watch" on the device.

## 5. Does it count for anything?

Recommendation for the first release: **no**. No XP, no mastery, no hearts, no database write, nothing
in the parent report. Living Maths feeds none of these today and a pause is teaching, not a test; a
child who is nervous of a pick will stop picking. The one thing shown is a line on the end card,
counted on the device only: a move counts when the child picked the right one on the first or second go.

### Child-facing copy (exact)

| Where | Words |
|---|---|
| Chip above the choices | Your move |
| Equations, clear a number | We want 7 x on its own. What should we do? (unchanged) |
| Equations, down to one x | 7 x means 7 lots of x. How do we get to just one x? (unchanged) |
| Expressions, with taps | Which part do we work out first? Tap its sign. |
| Right pick (`sayDone`), examples | Yes! Take 18 from both sides. · Yes! Divide both sides by 7. · Yes! Times goes before plus. |
| Detour, same operation | Both sides are still equal, but now there is 36 to clear. Let's rub that out. |
| Detour, multiply | Still equal, but now we have 49 x. We want fewer, not more. Let's rub that out. |
| Detour, take the coefficient | Still equal, but 7 x take away 7 is not x. Let's rub that out. |
| Slip, one side only | Now the two sides are not equal. What we do to one side, we do to the other. |
| Slip, order of operations | Times and divide come before plus and minus. (existing reply) |
| After a first miss | Have another go. |
| After a second miss | Good try! Let me show you this one. (then the turn's existing `ifNot` line) |
| Skip link under the choices | Show me (unchanged) |
| After 20 seconds, once | Take your time. If you would like to see it, tap Show me. |
| Controls switch, off / on | Just watch · I'll make the moves |
| Switch, screen-reader names | Play lessons without stopping for my moves · Stop for my moves again |
| End card, two or more moves | You chose 2 of the moves yourself! ⭐ |
| End card, one move | You chose a move yourself! ⭐ |
| End card, none, or Just watch | You watched it all the way! ⭐ (unchanged) |

Numbers in these lines are filled in by the generator from the board. None of the lines says wrong,
incorrect, failed or error, and the checks enforce that.

## 6. Build plan

### First release: equations and expressions

- **Equations (`flow`)**: all 284 scenes already have two move turns each, the moves are the cleanest
  ("take 18 from both sides"), the engine is exact, and it is the one board where legal-but-unhelpful
  moves exist and teach something. It is also the showcase board.
- **Expressions (`expr`)**: 220 scenes already carry, for every choice, the three token ids it would
  take (`ExprTrap.takes`) and the value it would give. Tapping the board needs no new maths here, only
  the tap layer. It proves the tap mechanism for the other boards.
- Together: **504 scenes get at least one pause (362 without AI-written and textbook questions)**.

### Phases, one coding agent each

| Phase | Delivers | Files |
|---|---|---|
| 0. Foundation (no change a child sees with the flag off) | The types; `moveChecks.ts` with rules 1 to 3, 7 to 10; `livingPlan` and `livingSpokenLines` extended; the player's second go, `replies`, `sayChosen`, `tried`, `onDone`; `LessonAsk` chip, dimmed button, keys 1 to 3; "Just watch"; `LIVING_MOVES` in the route; the end-card line through `onDone` (replacing the `MutationObserver`); the coverage count as a test; the plan and reducer tests | New: `src/lib/living/moves.ts`, `src/lib/living/moveChecks.ts`, `src/lib/__tests__/livingMoves.test.ts`. Changed: `src/lib/living/types.ts`, `src/lib/living/beats.ts`, `src/lib/teach/types.ts`, `src/components/teach/player/useLessonPlayer.ts`, `LessonAsk.tsx`, `LessonControls.tsx`, `src/components/teach/TeachPlayer.tsx`, `src/components/living/boardViews.tsx`, `src/app/api/teach/[questionId]/route.ts`, `src/app/(app)/learn/living/[questionId]/LivingLesson.tsx` |
| 1. Equations | `applyToBoth` and `movesLeft` exported from the linear builder; the flow catalogue; `move` on both turns with detour lines, nudges and `sayDone`; rules 4 to 6 for flow; the grey try-out line on the board | `src/lib/living/build/linear.ts`, `src/lib/living/sceneChecks.ts`, `src/lib/living/flow.ts` (preview type only), `src/components/living/FlowBoard.tsx`, `boardViews.tsx` (FlowView) |
| 2. Expressions with taps | `move` built from the existing traps and hops; rules 4 and 6 for expr; a shared overlay of tap targets; the target layout function and its test | `src/lib/living/expr/build.ts`, `expr/checks.ts`, new `src/components/living/MoveTargets.tsx`, `src/components/living/expr/ExprBoard.tsx`, `NumberStrip.tsx` |
| 3. Play and release | Owner plays the six showcase equations and four expression lessons in the local app, normal and reduced motion, voice on and off, on a small phone; fixes; flip the default | No new files |

Phases 1 and 2 can run side by side after Phase 0 (they share only `boardViews.tsx`, a few lines each).

Later, one agent per board, in this order: fractions (cut and join as moves with ghost rows; 213
scenes), bar (which sum, then tap parts to shade; 327), place (tap the column; 169), factors (tap the
Venn region; 133), geometry (202), journey (50, needs a miss drawing first). Last: the Wave 4B "twin"
mode as the plan words it, a second question of the same kind where every line is the child's.

### Risks

| Risk | Guard |
|---|---|
| A helpful move is offered as unhelpful | Rule 5 (never closer), rule 7 (no second right result), a fixed catalogue; the prompt names the goal ("all the x terms on one side") |
| A preview says something untrue | Recomputed by `moveChecks` with separate code (`equation.ts`), in tests and at runtime |
| Lessons get long | Two pauses at most, one extra go at most, about 6 seconds a miss; "Just watch" |
| Tap targets too small on a 320px phone | Layout test; the scene falls back to buttons |
| More voice lines to sign and fetch | About four extra lines per pause; fetched ahead when the pause begins; captions if the voice is late (existing behaviour) |
| The player is shared with every "Explain it to me" lesson | All player changes are behind optional fields; the reducer test covers ordinary lessons; the plan test proves today's beats are unchanged with the flag off |
| Guessing | No penalty by design. The preview is what teaches; with three choices, the second go is still a real choice |
| My move-turn counts use a rough classifier | Phase 0 replaces it with a test and floors; counts may move by a few per board |

## 7. Owner decisions

| # | Question | Recommendation |
|---|---|---|
| 1 | Pauses inside the lesson (this document), or the Wave 4B wording: a twin question after the scene where the child makes every move? | Inside the lesson first. It reuses the 1,598 scenes that already hold a decision and needs no new content. The twin mode comes last, built on the same parts |
| 2 | After a pick that does not help: play it, undo it, and give one more go (about 6 seconds), or keep today's one go and a spoken line? | Play it, undo it, one more go. Seeing `≠`, or a true line that is no nearer, is the point of the feature |
| 3 | Should it count, and is it on for everyone? | No XP, no mastery, nothing saved; only "You chose N of the moves yourself!" on the end card. On by default once released, with "Just watch" on the device and `LIVING_MOVES=off` as the kill switch |
