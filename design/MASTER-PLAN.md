# Master plan: a two-look app with Living Maths across all of Grade 5

Written 29 Dec 2026. This is the one plan the lead session works from. It sits above three detailed
plans: `NOTEBOOK-BUILD-PLAN.md`, `PLAYFUL-WORLD-BUILD-PLAN.md` and `living-maths/SCALE-UP.md`.

## 1. The goal, stated so it can be checked

| # | Outcome | Done means |
|---|---------|------------|
| 1 | The whole app in the Notebook look | Every route in three real layouts (phone, tablet, laptop); full end-to-end tests green; live |
| 2 | Finer choice of what to practise | "Pick a chapter" on every Grade 5 topic page; practice can be limited to a chapter |
| 3 | Living Maths for all of Grade 5 | All 24 Grade 5 topics have Living lessons. At least 85% of the 3,336 Grade 5 questions play one, and no topic is under 70%. The rest fall back to the ordinary lesson, as today. Every scene passes its truth checks and ends on the keyed answer |
| 4 | A second look the child chooses | "Notebook" or "Adventure", chosen at sign-up and changeable any time; every screen and every Living Maths board correct in both |

Where we start: Notebook Phases 0-2 are merged and Phase 3 is running. Living Maths has 8 boards and
serves about 1,920 of 3,336 Grade 5 questions (58%). The Adventure look exists as five mock-up screens.

**Grade 5 only (owner, 29 Dec 2026).** No work goes into Grade 4 or any other grade until Grade 5 is
right. Other grades keep working as they do today and get the new look for free, but nothing is built,
tuned or tested for them: Pick a chapter, Living Maths, lesson reading passes and play-throughs are all
Grade 5. The Grade 4 chapter map already written stays in the code, switched off.

## 2. Three tracks and how they fit together

```
Track A  Notebook      [Phase 3]─Gate 3─[Chapter UI + Phase 4]─Final gate─● RELEASE 1
Track B  Living Maths  [B0 census]─[B1 designs]─[B2 logic .............]──[B3 views]─[B4 quality]─● RELEASE 2
Track C  Adventure                                    [C0 make ready]─────[C1 parts]─[C2 screens]─[C3 polish]─● RELEASE 3
```

Why this order gives the best odds:

- **Track B's logic can start now.** Board logic lives in `src/lib/living/**`, which the Notebook build
  is forbidden to touch. So census, designs and logic run beside Track A with no file clashes.
- **Board views wait for C0.** C0 makes every style a token that each look can set. New board views are
  built after it, so each is written once and is right in both looks from birth. Building them earlier
  would mean restyling every new board twice.
- **Release 1 goes out first and alone.** It is the largest change and is already 70% built. Nothing
  from Tracks B or C rides on it, so nothing new can delay or break it.
- **Releases 2 and 3 go out behind switches** (`LIVING_MATHS` already exists; `LOOK_CHOOSER` is new).
  Work can reach production in small pieces with the switch off, and be turned on when checked.

## 3. Track A: Notebook (in flight)

| Step | Work | Agents |
|------|------|--------|
| A3 | Phase 3: remaining screens, running now, plus the chapter map | 6 (running) |
| Gate 3 | Merge, typecheck, unit tests, play every route at four widths | lead |
| A4 | Phase 4: Sweep, Motion and access, Tests; plus the "Pick a chapter" section and practice filter (chapters resolved in code, no database change) | 4 |
| Final gate | Full end-to-end run on the pull request; real-size pass; `DESIGN.md` and `CLAUDE.md` updated | lead |
| Release 1 | Production snapshot at least 15 minutes before the push; push; check the live site | lead |

## 4. Track B: Living Maths for all of Grade 5

Grade 5 has 24 topics. Questions per topic: equations 307, fractions 296, HCF and LCM 263, place value
246, percentage 231, BODMAS 226, area 187, squares 170, angles 156, interest 128, operations (2) 117,
sequences 114, variation 107, algebra 105, counting 89, operations (1) 82, measurement 79, profit and
loss 75, decimals 74, speed 73, mixed 65, divisibility 59, integers 46, triangles 41.

| Step | Work | Agents | Output |
|------|------|--------|--------|
| B0 Census | A tested script that reports, per topic: questions, questions with a lesson, questions a Living board serves, and for the rest the kinds of maths involved (grouped by how the answer is worked out) | 1, starts now | `design/living-maths/G5-CENSUS.md`; a unit test that pins today's coverage so it can only grow |
| B1 Designs | From the census, the lead groups unserved questions into board families. One design agent per family writes the board's design: what is drawn, the moves, the narration templates, the truth rules, which question shapes it serves and which it must refuse | 5-7 | One design file per board in `design/living-maths/boards/`; lead approves each against the census |
| B2 Logic | One agent per board builds the generator and truth checks (exact arithmetic, no model), with tests over every bank question of its topics. No screen work | 5-7, in two waves | New folders under `src/lib/living/`; coverage test floors per topic |
| B3 Views | One agent per board draws it (after C0, so it is right in both looks), sized for the lesson stage at phone, tablet and laptop | 5-7 | One line each in `BOARDS` and `BOARD_VIEWS`; story page shots |
| B4 Second pass and quality | Extend existing boards to the shapes they refuse today. Then a reading pass: for each topic an agent plays 40 lessons picked by rule and reports any that are confusing, cramped or mis-narrated; fixes go back to the board's owner | 6 | Coverage at target; a signed-off reading log per topic |
| B5 Delivery | Living Maths hub and topic pages list what is available per chapter; "Explain it to me" coverage shown in the developer gallery; budget-phone timing check | 1 | Release 2 |

Likely new board families (the census confirms or changes this list): percent bar or grid (percentage,
profit and loss, interest); ratio and variation table; sequences and patterns; squares and square roots;
angles; measurement and unit ladders; counting and arrangements; decimals on the place-value board;
symbolic algebra on the equations board.

Rules that do not bend: scenes are built by deterministic code; a scene is served only if its truth
checks find nothing and it ends on the keyed answer; otherwise the ordinary lesson plays. Coverage is
never raised by loosening a check. A board that cannot teach a question truthfully refuses it.

## 5. Track C: the Adventure look

Detail is in `PLAYFUL-WORLD-BUILD-PLAN.md` (phases W0-W3 there are C0-C3 here). In short:

| Step | Work | Agents |
|------|------|--------|
| C0 Make ready | Move every Notebook-only style out of screens into tokens and look parts; add the `world` tokens; the look switch and `LOOK_CHOOSER`; gold Sparky; guard tests (every token in every look, contrast by calculation). Notebook must be unchanged pixel for pixel | 5 |
| C1 Parts and look layouts | Parts in the Adventure dress; five place scenes; night rail; Home hero; the chooser; the Learn route of island stops | 5 |
| C2 Working screens | Practice; lesson player and every board, old and new, on warm paper; tests and flashcards; chat and sheets | 4 |
| C3 Sweep, access, tests | Everything else; motion and access; end-to-end smoke run and snapshots in both looks | 4 |

Owner decisions already taken: light boards; choice stored on the device; every child chooses, nothing
pre-selected; names "Notebook" and "Adventure"; no likeness check yet.

## 6. How the work is run

- **Lead session** writes every brief, owns every merge and gate, and plays the app itself. An agent's
  report is a claim, not a result: the lead re-runs typecheck and tests after each merge and looks at
  the screens.
- **Agents** are Opus, each in its own worktree and branch, each with a list of files it owns. Two
  agents never own the same file. Up to seven run at once (the laptop's practical limit).
- **Integration branches:** `notebook` until Release 1. After it, `ipm-frontend-port` is the working
  line again; Track B logic collects on `living-g5` and joins it after Release 1.
- **Every gate:** typecheck clean; all unit tests pass; guard-test baselines only go down; screens
  played at 390, 820, 1180 and 1440 wide with no page errors and no sideways scroll.
- **Every release:** full end-to-end run green on the pull request; snapshot of production taken well
  before the push; after the push, the build status, the live pages and the tests on `main` are checked.
- **If a gate fails:** fix and re-run. Never release on red. Never weaken a test to pass.

## 7. What can stop the work, and what happens then

| Situation | What the lead does |
|-----------|--------------------|
| The laptop sleeps, shuts its lid or loses power | Everything pauses. Keep it plugged in and awake. Work resumes from the branches, which are pushed after each merge |
| A database change turns out to be needed | Not expected in this plan. If it arises, that item waits for the owner; the rest carries on |
| End-to-end tests fail because the test database lacks something | The lead works out whether it is the code or the test set-up; a code fault is fixed, a set-up fault is reported and the release waits |
| A board cannot reach its coverage target truthfully | It ships at the coverage it can defend; the shortfall is listed for the owner |
| Parent emails | Stay off until `CRON_SECRET` and `RESEND_API_KEY` are set in Vercel by the owner |

## 8. Order of play from here

1. Now: Phase 3 agents finish; B0 census runs beside them.
2. Gate 3. Launch A4 (four agents) and B1 designs (five to seven) together.
3. Final gate and Release 1. B2 logic wave 1 runs meanwhile.
4. C0 and B2 wave 2.
5. B3 views and C1.
6. B4 quality and C2. Release 2 (Living Maths, Notebook look) when B4 passes.
7. C3. Release 3 with `LOOK_CHOOSER` off, then on.

Rough size: about 50 agent runs and ten lead gates.
