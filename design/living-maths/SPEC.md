# Living Maths: experience spec (Phase 0)

Status: Phase 0 draft, December 2026. Section 13 describes version 2 (down the page, two zones), built after the
owner's feedback on version 1. Owner decisions so far: make immersive lessons the star feature;
GSAP is approved (3.15.1, Standard "no charge" licence); no Blender; Rive later, only for a Sparky character
made by a designer.

This document says what a Living Maths lesson looks, sounds and feels like, and how the first prototype is
built. The three storyboards are in [STORYBOARDS.md](STORYBOARDS.md).

---

## 1. What we are building

Today an "Explain it to me" lesson is a teacher's whiteboard. Lines are written one under another, with arcs,
strike-throughs and a ringed answer. It is clear, but each step is a fresh line. The child watches.

Living Maths turns the same lesson into one living scene:

- The maths objects themselves move. When 4(3x − 5) expands, the 4 travels into the bracket and 12x and −20
  form where the child is looking. Nothing is wiped and rewritten.
- Beside the symbols sits a concrete twin (a balance scale, a fraction strip, a tray of notes and coins) that
  moves with every step.
- At the turning points the lesson stops and the child does the move.
- Sparky's voice leads, and a pointer shows exactly what the voice is talking about.

## 2. The bar we anchor to

We learn from the best and build something of our own. We copy no one's look, characters or lessons.

| Reference | What we take from it | What we do differently |
|---|---|---|
| 3Blue1Brown | Continuity: objects transform; the eye never loses track of a term | Interactive and child-paced, not a film |
| Brilliant, DragonBox | Learning by handling things, not by watching | Tied to the IPM and school syllabus, with spoken teaching |
| Mathigon Polypad, Desmos | Manipulatives that are precise and linked to the symbols | Simple, few, and built for a phone |
| Indian classroom practice | Concrete, then pictorial, then abstract; familiar contexts | Contexts a child in India knows: a kirana shop, rotis, cricket scores, a train timetable |

## 3. Seven principles

1. **Living objects, never redrawn.** Every token on screen has an identity. A step changes, moves, joins or
   removes tokens. It never clears the board and writes a new line.
2. **Two linked views.** Each abstract step has a concrete twin that moves at the same moment. The equation sits
   beside a balance; a fraction beside a strip; place value beside notes and coins; an angle beside a turning
   ray.
3. **The child's hands drive it.** Each scene has at least one turn where the child predicts, taps, drags or
   chooses. The scene answers with what their move does.
4. **One canvas, a camera, a pointer.** There is one stage. The camera glides to where the maths is happening and
   dims the rest. Sparky's pointer moves to the term the voice names.
5. **Calm polish.** Soft sound, light haptics, a small celebration. Nothing flashes or shouts.
6. **Explore spaces.** Each manipulative also exists as a free-play lab (balance lab, fraction wall, place-value
   bank, angle maker) a child can open alone. (Phase 4.)
7. **Truth guaranteed.** Every step of every scene is checked offline before it ships. No model invents maths
   at play time.

## 4. Motion language

These numbers are the defaults. A scene may slow a step for emphasis, never speed it up past these.

### 4.1 Timing and easing

| Movement | Duration | Easing (GSAP) | Notes |
|---|---|---|---|
| Glide (a token keeps its identity and moves to a new place) | 450 ms | `power2.inOut` | The most common move |
| Birth (a new token flies out of its sources) | 550 ms | `power3.out` | Stagger 60 ms between siblings |
| Merge (like terms slide together and become one) | 400 ms slide + 200 ms settle | `power2.in`, then `back.out(1.4)` | The merged value appears as the two meet |
| Cross the equals sign | 700 ms along a low arc | `power2.inOut` | The sign flips at the top of the arc (below) |
| Sign flip | 220 ms | `power1.inOut` | The sign turns over (rotate on X 180°) as the term passes over the "=" |
| Dissolve (a cancelled token goes) | 300 ms | `power1.in` | Fade to 0 and scale to 0.85 |
| Ghost-fly (a removed token flies into the token it becomes part of) | 500 ms | `power2.in` | Fades as it lands |
| Arc or underline drawn | 350 ms | `none` (constant pen speed) | Drawn like a pen stroke |
| Answer ring | 600 ms | `power1.inOut` | Drawn once, then a 300 ms gentle pulse |
| Focus dim / undim | 250 ms | `power1.out` | |
| Camera pan or zoom | 600 ms | `power2.inOut` | Never during a term flight |
| Twin response (scale wobble, strip split) | 400 to 900 ms | `elastic.out(1, 0.5)` for wobble | Starts with the symbol move, ends after it |

After each step the scene holds for 300 ms before the next words start, so the eye can land.

**The prototype runs slower than this table, on purpose.** In `LivingEquation.tsx` (`MORPH_MS = 1300`):

| Movement | Prototype |
|---|---|
| Glide | about 975 ms |
| Birth | about 910 ms, starting about 290 ms in, `back.out(1.5)` |
| Ghost-fly | about 780 ms |
| Crossing the equals sign | about 1,235 ms |
| Sign turning over | starts about 585 ms in |
| Dim level | 30% |

Children watch rather than read, so calmer motion may suit them better. Watching both speeds on the test phone decides which set becomes the default.

### 4.2 What may move when

- One idea per step. A step moves only the tokens that idea needs.
- At most **8 tokens doing something new at once** (born, flying into another, crossing, flipping). More than that,
  and the step is split into two. Tokens that only slide aside to make room do not count.
- The concrete twin moves in the same step as the symbols it mirrors, never later.
- The camera moves between steps, never while terms fly.
- Nothing moves while the child is taking a turn, except what their own finger moves.

### 4.3 How each kind of change looks

| Change | Example | What the child sees |
|---|---|---|
| Expand a bracket | 4(3x − 5) | An arc is drawn from the 4 over each term. The 4 splits into two ghost copies that fly onto 3x and −5. Where each lands, 12x and −20 are born. The brackets and the original 4 dissolve. |
| Regroup | 12x − 20 − 2x − 14 | −2x glides left past −20 to sit beside 12x. Nothing else changes. |
| Merge like terms | 12x − 2x | The two slide together. As they meet, 10x appears and settles. |
| Do the same to both sides | − 3x | "− 3x" is written under each side; on the right, 3x and −3x meet and dissolve; on the left, 10x and −3x merge into 7x. |
| Move a term across | 7x − 34 = 15 → 7x = 15 + 34 | −34 lifts, travels over the "=" on a low arc, its sign turns over at the top, and it lands as +34. |
| Divide both sides | 7x = 49 | A bar is drawn under each side with 7 beneath. Then 7 and 7 dissolve on the left; 49 ÷ 7 becomes 7 on the right. |
| Answer | x = 7 | The answer settles in the larger answer pen and the ring is drawn. |

### 4.4 Focus and camera

- Tokens not involved in the current step dim to **35% opacity**. The concrete twin never dims below 60%.
- The camera frames the working at a scale between 1.0 and 1.6. It zooms in for a fine move (a sign flip) and out
  again for the whole equation.
- The camera never cuts. Every move is a glide.
- **How the prototype does it.** The line is refitted to the screen width at each step: the font shrinks for a long
  line and grows back for a short one, up to 46 px. Every token then glides from its old size and place to its new
  ones, so the zoom is part of the move rather than a separate camera step. Phase 1 decides whether a separate
  camera (pan and zoom between steps) is worth its cost.

### 4.5 Sparky's pointer

- A small soft pointer (Sparky's hand or a glowing dot until the character is designed) moves to a token when the
  voice says it.
- Cue timing comes from the spoken text: each beat lists which token it points at for each phrase. In Phase 1 the
  cues are timed to the words; in the prototype they are timed to the start of each sentence.
- The pointer never covers the token it points at. It sits just below and to the left.

## 5. Sound and haptics

- **Few sounds, all soft.** A light tick when a token lands; a soft "whoosh" when a term crosses the "="; a short
  chime when the answer is ringed; a gentle wood "clack" when the balance levels.
- **No sound for a miss.** A move that does not work makes no buzzer or error sound.
- **Optional.** Sound follows the app's existing voice and sound settings. Off means off.
- **Licences.** Only royalty-free effects whose licence is checked and recorded (for example CC0), listed with
  their source in the repo.
- **Haptics.** On Android, a 10 to 15 ms vibration when a dragged term snaps into place and when the answer is
  ringed. Nothing else vibrates. No haptics when sound is off.

## 6. When a move does not work

The rule: **a move that does not work plays out visually, and Sparky never says "wrong".**

The canonical example is the balance scale. The child chooses "take 3x from the left side only". The scene does
exactly that: 3x leaves the left pan, and the scale tips. Sparky says: "See how the scale tipped? Whatever we do
to one side, we do to the other." The scene then gently undoes the move and offers the turn again.

Other examples:
- Adding fractions top-and-bottom: 3/4 + 1/8 becomes 4/12, and the strip shows 4/12 is shorter than the 3/4 we
  started with. "We added chocolate and ended up with less. Let's make the pieces the same size first."
- Subtracting the smaller digit from the larger: the tray tries to take 7 coins from 2 and runs out. "We only have
  2 coins here. Can we change a note?"

Tone rules from CLAUDE.md apply everywhere: never "Wrong", "Incorrect", "Failed" or "Error". Lines like "Not
quite. Let's look at what happened" and "Almost! Here's a hint" are the model.

## 7. Reduced motion

When the device asks for reduced motion (`prefers-reduced-motion: reduce`), or the child turns motion down:

- No flying, arcs of travel, camera zoom or wobble.
- Each step cross-fades (200 ms) from the old arrangement to the new one.
- The information is the same: born tokens are briefly highlighted where they appear; the sign flip shows as the
  sign colour-highlighting for 400 ms; the balance moves straight to level or tipped.
- Arcs and rings are drawn instantly.

## 8. Budget-phone limits

Smoothness on a cheap Android phone is the hard constraint.

- **Target:** 60 frames a second on a phone around ₹10,000 (for example a recent Redmi or Samsung Galaxy A0x/M-series), Chrome, battery saver off. 30 fps is the floor.
- **Animate `transform` and `opacity` only.** No animated width, height, top, left, font size or filters.
- **Measure once.** Positions are read once before a step and once after (the FLIP method). Nothing is measured
  during the animation.
- **Small DOM.** At most about 20 animated elements on screen; SVG for the twins, kept simple.
- **No heavy assets.** No video, no 3D, no large images in a scene.
- **Test protocol (Phase 0 go/no-go):** play the reference scene three times on the test phone with Chrome DevTools
  remote performance recording; record dropped frames per step, longest frame, and time to first step. Note
  anything that looks janky by eye.

## 9. Truth

A Living Maths scene is lesson content, so it follows the same truth rules as teach mode today
(`scripts/teach/validate.py`):

- Every equation step must be true at the keyed answer. In the reference scene, every line must hold at x = 7.
- Every step must have the same solution set as the one before (for linear equations: still exactly one solution,
  the same one).
- A sum with no unknown must be exactly right.
- The scene ends on the question's keyed answer.
- Spoken lines use words, not symbols, and only numbers that are on screen.
- Child turns have one right choice and a kind reply for the others.

In the prototype this check is a unit test over the scene (`src/lib/living/equation.ts` evaluates and solves each
step). In Phase 3 it becomes part of the content checker that runs before anything is served.

The board coach and chat stay separate. Nothing in a scene comes from a model at play time.

## 10. How scenes relate to today's lessons

Today's lessons are `TeachScript`s (`src/lib/teach/types.ts`): beats of `say` plus board ops such as `write`,
`arc`, `strike`, `both` and `divide`. There are 5,410 of them.

- A scene **step** is close to a teach **beat**: words plus what changes.
- A `write` of a new line becomes a morph from the previous line's tokens to the new line's tokens.
- An `arc` becomes the expand move (the arc, then the multiplier flying in).
- A `strike` with a note becomes a dissolve or a crossing.
- A `both` becomes "do the same to both sides" with its merges and cancellations.
- A `divide` becomes the divide move.

**Phase 3 auto-choreographer.** For most algebra and arithmetic lessons, two consecutive written lines are enough
to work out the morph: match tokens that are unchanged (glide), find products (born from multiplier and term),
sums (merge), terms that changed side with a flipped sign (cross), and terms that vanished in pairs (cancel). Where
the match is ambiguous, the lesson falls back to today's write-a-new-line board, so nothing breaks. Hand-made
scenes are kept for the core concepts.

## 11. Prototype architecture (Phase 0)

| File | What it does |
|---|---|
| `src/lib/living/types.ts` | The scene format. A scene is a list of **steps**. Each step is a list of **tokens** with stable ids: signed terms `{ id, sign, body }`, brackets `(` `)`, `=`, and fraction tokens. Links say where tokens come from: `from` (a new token is born from source tokens, e.g. 12x from [4, 3x]) and `into` (a removed token flies into a new one). |
| `src/lib/living/equation.ts` | Turns tokens into text, evaluates an expression, and solves a linear equation. Used by the truth test. |
| `src/lib/living/scenes/referenceEquation.ts` | The owner's reference equation, 4(3x − 5) − 2(x + 7) = 3x + 15, as a scene. |
| `src/components/living/LivingEquation.tsx` | Draws a step's tokens and morphs between steps with GSAP using FLIP: measure before and after; tokens that persist glide; born tokens fly from their sources; removed tokens ghost-fly into their targets or dissolve; sign flips rotate. |
| `src/components/living/BalanceScale.tsx` | The concrete twin, in SVG. Wobbles then levels on a legal move; tips on a one-sided move. |
| `src/components/living/LivingScene.tsx` | The player: voice through the existing `useTutorVoice`, captions, focus dimming, Sparky's pointer, child turns (choose), and play, pause, back and replay. |
| `/dev/living` | A private developer page that plays the scene. Gated by `src/app/(app)/dev/layout.tsx`: open locally, closed in production unless the developer unlock cookie is set. |

Nothing here feeds XP, mastery or grading.

## 12. Roadmap

| Phase | What | Output |
|---|---|---|
| 0. Design and proof | This spec, three storyboards, the morphing-equation prototype on the reference equation, a budget-phone test | A watchable prototype and go/no-go decisions |
| 1. Engine | Scene graph, general equation morphing, camera and focus, Sparky's pointer, word-timed cues | 5 showcase lessons |
| 2. Manipulatives | About 12 linked interactive models covering the 19 figure types, plus "your turn" steps | Interactive lessons |
| 3. Scale-up | The auto-choreographer over the 5,410 lessons; hand-made scenes for the 60 core Grade 4–5 concepts; truth checker extended to scenes | All Grade 4–5 lessons upgraded |
| 4. Practice link | A missed practice question replays the scene for that misconception; explore spaces open | Practice and lessons joined up |
| 5. Measure and extend | Completion, accuracy on the next question, time spent; then Grades 2, 3 and 6–9 | Evidence it works |

## 13. Phase 0 go/no-go

Go to Phase 1 when all of these hold:

1. **It reads.** The owner can follow every step of the reference scene without the captions, and the morph
   makes each step clearer than the current whiteboard.
2. **It is smooth.** On the test phone, no step drops below 30 fps and most run near 60.
3. **It is true.** The scene's truth test passes: every step holds at x = 7.
4. **The turns work.** Both child turns play out correctly, including the tipped scale on a one-sided move.
5. **It is affordable.** A hand-made scene takes a day or less to author, and the reference lines can be matched
   by a simple choreographer sketch (Phase 3 looks feasible).

If smoothness fails, the fallback is fewer simultaneous movers and simpler twins before any change of tools.

### Phase 0 findings so far (26 Dec 2026)

| Criterion | Status |
|---|---|
| 3. It is true | **Met.** All 39 tests in `livingEquation.test.ts` pass. Each line matches its tokens, holds at x = 7, and has no other solution; every link points at a real token; no reply uses the forbidden words. |
| 4. The turns work | **Met in a headless browser** (Edge, phone size, normal and reduced motion). Both turns play out, the one-sided move tips the balance, and each choice gets its own reply. |
| 1. It reads | **Waiting for the owner** to watch it. |
| 2. It is smooth | **Waiting for the owner** to test on a budget phone. |
| 5. It is affordable | **Waiting.** The reference scene took about two hours to author by hand with the truth test as a guard. The choreographer sketch is still to do. |

Other findings:

- **Long first lines get small on phones.** `4(3x − 5) − 2(x + 7) = 3x + 15` fits a 390 px screen at about 28 px, which is readable but small. Longer lines would need a two-row layout or a panning camera (Phase 1).
- **Local development was broken for every page,** not just this one. The site's content security policy blocked the `eval` that `next dev` needs, so no client code ran locally. `next.config.mjs` now allows `eval` only in development; production is unchanged.

### Version 2: down the page (27 Dec 2026)

The owner watched version 1 and found it hard to follow when the brackets opened, and was unsure the balance was
the right picture for the two sides. Version 2 was built from the three options the owner chose. Version 1 stays on
`/dev/living` behind a toggle so the two can be compared.

**Why version 1 was hard to follow:** too much moved at once (a whole line morphed in one go); the
multiplication `4 × 3x` was never shown, only its result; terms faded out and new ones faded in, which reads as
a swap rather than a change; the motion ran ahead of the voice; and each line replaced the last, so there was
no history to look back at.

**What version 2 does instead:**

| Choice | What it looks like |
|---|---|
| **Follow the 4** (opening brackets) | The 4 lights up and arcs reach over each term in its bracket. Copies of the 4 and the 3x fly into a small working note, `4 × 3x`, written just above where the answer will go. After a pause, the note drops into place as `12x`. One term per spoken phrase. |
| **Two zones** (the two sides) | The left side sits in a light indigo zone and the right side in a light teal zone, labelled, with the equals sign between them. "Do the same to both sides" puts the same yellow sticky note (`− 3x`) into both zones. A choice that changes one side only puts the note on that side alone, and the equals sign turns into a red, shaking `≠`. This replaces the balance. |
| **Flow down the page** (layout) | The solution is written line under line, like a teacher's board. Earlier lines stay, faded (the line just above at 85%, older ones at 40%), with their notes and crossings-out. The equals signs line up in one column. A gentle camera keeps the line being worked on just above the middle of the screen. |

**Motion rules for version 2:**

- One move per spoken phrase. A move is one of: a part comes straight down unchanged; a working note is built
  from copies of the terms it uses and then becomes the new term; a sticky note is put on; a term is crossed
  out; the answer is ringed.
- Show the working, then the result: a working note stays up for 1.4 s before it drops in (`NOTE_HOLD_MS`); a
  move takes 0.85 s (`FLOW_MOVE_MS`).
- Colour carries identity: indigo for the first bracket's multiplier, teal for the second, yellow sticky notes
  for "both sides". Terms that are about to be used light up in the same colour.
- Nothing on the board shifts. Every line has its place from the start (lines not reached yet are invisible),
  so each animation is a single journey from where something was to where it belongs.
- Arcs belong to the line being built and go once it is done.
- Reduced motion: each move appears in place with nothing flying, and the working note for that move stays on
  show above the term it made.

**Files:** `src/lib/living/flow.ts` (the scene format and `boardAt`, which works out the board after any move),
`src/lib/living/scenes/referenceFlow.ts` (the reference equation as 6 lines and 22 moves),
`src/components/living/FlowBoard.tsx` (drawing and motion), `src/components/living/FlowScene.tsx` (the player).
`src/lib/__tests__/livingFlow.test.ts` (25 tests) checks that every line is true at x = 7 with no other
solution, that every working note equals the term it becomes (checked at x = 0, 1, 2 and 7), that every
reference points at something real, and that no line uses the forbidden words.

**Status:** plays end to end in headless Edge at phone size, in normal and reduced motion, including the
one-sided choice (`≠`). It still needs the owner to watch it and the budget-phone test.

**The check (27 Dec 2026):** after the answer is ringed, the first line is written again with the answer in
place of every x (the value flies down from the ringed answer), each side is worked out, and the last line
ends with both sides equal, a tick and a green equals sign.

### Grade 5 rollout (27 Dec 2026)

Scenes are no longer written by hand. A generator (`src/lib/living/build/linear.ts`) turns a Grade 5 equations
lesson's equation into a full scene, and `sceneChecks.ts` refuses anything untrue. 284 of the 307
`gr5_equations` questions get a scene (227 at first; brackets with nothing in front, finish lines such as
`4x + 1`, and handing back to the lesson's own ending were added the same day). It plays inside "Explain it to me", with the voice, and from a
"Living Maths" tile on the Learn page for Grade 5 children (`/learn/living`, six chosen equations). How this
grows to other chapters and grades is in `SCALE-UP.md`.

## 14. Open questions for the owner

- Sparky's pointer: a glowing dot for now, or Sparky's hand from the existing artwork?
- How long should a scene be? The reference scene is about 12 steps, roughly 2 to 3 minutes with turns.
- Which budget phone is the reference device?
- Version 1 (morph in place, with the balance) or version 2 (down the page, two zones)? Or version 2 with a
  small balance kept for the "both sides" moments only?
