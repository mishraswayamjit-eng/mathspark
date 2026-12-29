# Notebook look: build plan

Owner decision (28 Dec 2026): the **Notebook** look becomes the one design theme for MathSpark on every form
factor, every page and every feature. This document is the plan for building it with a team of coding agents and one
lead. It is written so that an agent given one section of it, plus the files it names, can do its part without the
conversation that produced it.

- **The design to build:** `design/looks/notebook/` (`index.html`, `home.html`, `learn.html`, `practice.html`,
  `lesson.html`, `shots/`, `NOTES.md`). Open the HTML in a browser and resize it. `NOTES.md` holds the rules
  (palette, type, radius, shadow, motion, per-device table). Where this plan and `NOTES.md` disagree, this plan wins.
- **The other two looks** (`design/looks/world`, `design/looks/studio`) were not chosen. Do not borrow from them.
- **What "done" means:** no page is a phone column centred on a wide screen; no emoji is used as an icon; every topic
  has a family colour and a drawn sticker; Sparky is the sunflower Sparky everywhere; practice and lessons use a wide
  stage on tablet and laptop; `design/DESIGN.md` describes the look that is in the code.

## 1. What is being built, in one table

| | Phone (under 700px) | Tablet (700 to 1359px) | Laptop (1360px and up) |
|---|---|---|---|
| Navigation | Bottom tabs, 4 items | Ink "notebook spine" rail, 96px | Sidebar, 232px, with Sparky's tip and the child's name |
| Browsing pages | One column | Two columns | Two or three panes |
| Practice, lessons, tests | Stacked, fixed action bar, tabs hidden | Stage with help beside or below | Stage about 800px, side pane 420px |
| Header | Sticky ink bar (`PageHeader`) | Page title on the paper, no ink bar | Same as tablet |

One design language and one set of parts; three layouts. There are no device-specific pages or routes.

## 2. Starting point

The base for all work is `ipm-frontend-port` **after** these have landed (the lead fills in the commit):

1. Wave 1 released (shared parts, rebuilt Home, onboarding, practice, Progress, Profile, Learn).
2. Wave 2 merged: branches `wave2-learn`, `wave2-tests`, `wave2-cards`, `wave2-parent`. After it, every screen
   already uses `src/components/ui/*` and the type tokens, `DuoButton` is deleted, `QuestionCard` has `markedKey`,
   and `TeachPlayer` has `onFinished`.

Base commit: the commit that adds this line (Wave 2 merged; see `git log -1 --format=%h -- design/NOTEBOOK-BUILD-PLAN.md`).
Integration branch: `notebook`, cut from it. Phase 0 does not wait for Wave 3: Wave 3 changes the schema, API
routes, email and the parent sign-in pages, none of which Phase 0 touches. The lead merges Wave 3 into `notebook`
at the next gate.

Wave 2 matters because the Notebook look is applied mostly **through the shared parts**. A page that already uses
`PageHeader`, `Card`, `ListRow`, `Button`, `EmptyState` and the tokens picks up most of the new look when the parts
change. What is left per page is layout (panes), icons and topic colour.

Not part of this plan: Wave 3 (parent link and weekly email, branch `wave3-parent`) and the Wave 4 features
(`design/next-level/*.md`). They can run alongside as long as they do not edit the files in section 6.

## 3. Decisions made by the owner (28 Dec 2026)

| # | Decision | What it means for the build |
|---|---|---|
| 1 | **Handwriting font: bring one in from the web** (BCG IT approval held by the owner). | One open-licence handwriting face is bundled in `src/app/fonts` beside Fredoka and Nunito and exposed as `font-hand`. The lead adds the file after the owner confirms the exact font and source; agents never download anything. Used for margin notes and working-pad scribbles only, never for anything a child must read to answer. |
| 2 | **Five topic families**, as mapped in section 5.3. | No sixth colour. |
| 3 | **Learn path stops are derived in code** from existing data (section 5.8). | No schema change. |
| 4 | **One look now.** Later sprints: a calmer variant for older students, and the Playful world look for Grades 2 and 3. | Not built in this plan. To keep it cheap later, the shell sets `data-look="notebook"` on the app root, and the topic palette, decoration utilities and Sparky colours read CSS variables scoped to it (section 5.2). No second look, no grade switch and no flag is built now. |
| 5 | **One big release.** | Nothing reaches production until every phase is done (section 8). The gates stay, as checks on the `notebook` branch. |
| 6 | **Sparky becomes sunflower everywhere**, including the app icon and share image. | Section 5.5. |

## 4. Rules for every agent (put these in every brief)

**Working set-up**
- Work in your own git worktree. First command: `git checkout -B <your branch> <base commit>`; worktrees are cut
  from a stale branch otherwise. Never work in the main checkout.
- The worktree has **no database** and no `.env.local`. Never read, copy or print any `.env*` file. Signed-in pages
  cannot be run there. You verify with the typecheck, the unit tests and `/dev/ui`-style static galleries; the lead
  plays the real screens after merging.
- If `npx tsc --noEmit` or `npx vitest run` cannot find packages, use the main checkout's binaries:
  `node "../../../node_modules/typescript/bin/tsc" --noEmit` and `node "../../../node_modules/vitest/vitest.mjs" run`.
  Both must pass before you report. ESLint is not installed locally.
- Never run `prisma generate`, `prisma db push` or any script against a database. The generated client is shared
  with the main checkout.
- Never delete a worktree or its `node_modules` link.
- If you open a browser (Playwright with system Edge, `channel: 'msedge'`), launch with `args: ['--mute-audio']`
  **and** `ctx.addInitScript(() => { try { const s = window.speechSynthesis; if (s) { s.cancel(); s.speak = () =>
  {}; } } catch (e) {} })`. The tutor voice falls back to the Windows system voice, which `--mute-audio` does not
  silence.
- No new npm packages, no font or image files from the web, no CDN links. Icons and illustration are inline SVG
  drawn by you.
- Do not push. Commit in small steps, `git add` by file name (never `-A`), messages ending with
  `Co-Authored-By: <model name> <noreply@anthropic.com>`.
- Edit only the files in your brief. If a shared part lacks something, say so in your report; do not fork it.

**What must not change**
- Behaviour: data flow, routes, API calls, grading, XP, mastery, timers, saving. This is a visual and layout build.
- Maths truth: nothing under `src/lib/living/**` (scene builders, `sceneChecks`, registry) changes. Board **views**
  under `src/components/living/**` change size, type and colour only.
- Schema, API routes, `vercel.json`, CI workflows, `next.config.mjs`.
- `data-testid` attributes, `aria-label`s the end-to-end tests use, and (where you can) the visible text of buttons
  and headings. List every visible text you changed.

**What every screen must meet**
- Three layouts at 390, 820 (portrait), 1180 (landscape) and 1440 wide, with no horizontal scroll at any width from
  320 to 1920.
- 48px minimum touch targets; body text 16px or more; 13px only for captions and chips; WCAG AA contrast; visible
  focus ring; `aria-label` on icon-only buttons; decorative SVG `aria-hidden`.
- Colour from tokens only. No hex in `.tsx` (figure-internal SVG drawing colours excepted), no `text-xs`,
  `text-sm`, `text-[Npx]`, `uppercase`, `gray-*`, `duo-*`.
- No emoji as an icon. Emoji stay only inside child-facing praise copy where `CLAUDE.md` specifies them.
- Motion off under `prefers-reduced-motion`. GSAP is already in the project; use it or CSS, nothing else.
- Child-facing copy never says Wrong, Incorrect, Failed or Error. British spelling (practise as the verb, maths).
  Sentence case.
- Decoration is rationed: one taped or `pop` card per pane; doodles on laptop only; never tilt anything a child
  must read to answer.

## 5. Design decisions the foundation fixes for everyone

### 5.1 Breakpoints
Add to `tailwind.config.ts` screens: `tab: 700px`, `lap: 1360px` (keep the Tailwind defaults). Use only these two
for layout changes, so every page switches layout at the same widths.

### 5.2 Tokens (`design/tokens.json` → `python scripts/build_tokens.py` → `src/app/tokens.css`)
Existing colour, radius, border and shadow tokens stay. Add:
- `topic.<family>.{mid,deep,wash}` for five families (values in `NOTES.md`).
- `hl` `#ffe36e`, `hl-mint` `#b5efd2`, `sparky` `#ffc83d`, `margin` `#f2a9b4`, `action-soft` `#e8e7ff`.
- Type steps above `text-display` for wide screens: `text-stage` (30), `text-board` (44), `text-board-lg` (60).
Topic **mid** is a fill only (sticker, card shadow, path node). Text in a topic colour always uses **deep**.
Topic colours never appear on feedback: indigo = do this, green = right, yellow = help, soft red = not quite.
- `font-hand` (decision 1), with Nunito italic as the fallback until the file is in the repo.
- The new colours and the decoration utilities are CSS variables under `[data-look="notebook"]`, set once on the
  app root by the shell, so a later look can swap them without touching pages (decision 4). Core tokens (ink,
  canvas, action, success, retry, hint) stay global.

**Exact names (every agent uses these; F1 defines them):**

| Kind | Names |
|---|---|
| Tailwind screens | `tab` (700px), `lap` (1360px) |
| Family keys | `parts`, `algebra`, `number`, `comparing`, `shape` |
| Topic colours | `topic-<family>` (mid), `topic-<family>-deep`, `topic-<family>-wash`, as Tailwind colours (`bg-`, `text-`, `border-`, `fill-`, `stroke-`) |
| Accent colours | `hl`, `hl-mint`, `sparky`, `margin`, `action-soft` |
| Type sizes | `text-stage`, `text-board`, `text-board-lg` |
| Font | `font-hand` (Patrick Hand, `src/app/fonts/PatrickHand-Regular.ttf`, licence beside it) |
| CSS utilities | `.hl`, `.hlw`, `.tape`, `.stamp`, `.dots`, `.note`; SVG filter id `rough` |
| Code | `topicFamily(topicId): 'parts' \| 'algebra' \| 'number' \| 'comparing' \| 'shape'` in `src/data/topicColors.ts` |

### 5.3 Topic families (approved)
`src/data/topicColors.ts` gains `topicFamily(topicId)`. The agent checks the list against `BANK_TOPICS` in
`scripts/bank/bankRows.mjs` and against every grade's topic ids, and reports any topic it could not place.

| Family | Colour | Topics |
|---|---|---|
| Parts | orange | Fractions; Percentage and money; Profit and loss; Simple interest |
| Algebra | violet | Algebraic expressions; Equations; Sequences and series; BODMAS; Integers; Puzzles and magic squares |
| Number | teal | Numbers and place value; Addition and subtraction; Multiplication and division; Decimal fractions; Decimal units; Square numbers and roots |
| Comparing | berry | Ratio, proportion and variation; Time, distance and speed; HCF and LCM; Divisibility, factors and primes; Ages |
| Shape and data | blue | Angles; Triangles; Quadrilaterals; Circle; Time and calendar; Data handling |

### 5.4 Icons
`src/components/ui/Icon.tsx`: `<Icon name size tone />`, one sprite of inline SVG symbols, 32px grid, 2.3px ink
outline, round caps, flat fill offset by 2px, fill colour from a CSS variable. About 55 icons: navigation (4),
one per topic (24, may share within a family where honest), controls (play, pause, back, next, replay, speed,
sound, close, hint, pad, flag, share), rewards (streak, star, league, badge, trophy), states (lock, check, clock,
calendar), people (child, parent). A unit test lists every name used in `src/` and fails on an unknown one.

### 5.5 Sparky
`src/components/Sparky.tsx` redrawn: same props, sunflower with ink outline, the screen is the face, moods
`hello`, `thinking`, `kind`, `cheering` (map today's `happy`, `encouraging`, `celebrating` and the rest onto them).
No emoji inside the SVG. The app icons (`src/app/icon.tsx`, `apple-icon.tsx`, `src/app/icons/appIconImage.tsx`)
and `opengraph-image.tsx` follow.

### 5.6 The shell
Today `src/app/(app)/layout.tsx` wraps every page in `<main className="bg-paper max-w-lg mx-auto min-h-screen">`
with `BottomNav` and `SparkyWidget`. That one line is why every screen is a phone column.

- New `src/components/shell/AppShell.tsx`, used by `(app)/layout.tsx`: tabs under 700, rail from 700, sidebar from
  1360. `src/lib/navVisibility.ts` keeps deciding where navigation shows and which tab is lit.
- **Focus mode:** on practice sessions, lessons, running tests and flashcard games the tabs hide on phone and the
  sidebar collapses to the rail. One helper decides this from the path; extend `navVisibility.ts` and its tests.
- **Legacy column:** a page that has not been given a wide layout yet renders inside
  `<PageColumn>` (a centred 560px column on the paper, inside the shell). This is the fallback that lets the shell
  ship before every page is rebuilt. `(app)/layout.tsx` no longer sets a width.
- `PageHeader` becomes responsive: the sticky ink bar under 700; from 700 a title block on the paper (title,
  subtitle, back, right slot) with no ink bar. Its props do not change.
- `SparkyWidget`: the floating button on phone; on tablet and laptop it is the "Ask Sparky" item in the rail or
  sidebar, opening the same panel.

### 5.7 Layout parts (new, in `src/components/ui/`)
`PageColumn`, `Panes` (two or three columns with named slots that stack on phone), `Stage` (the big maths area
plus a side pane; side pane goes below on phone and tablet portrait), `ActionBar` (fixed bottom bar on phone,
inline on wide screens).

### 5.8 Notebook parts (new or changed, in `src/components/ui/`)
- Changed: `Card` (optional `tape`, `topic` shadow), `ListRow` (`icon` replaces `emoji`; keep `emoji` working until
  Phase 3 ends), `Button` (unchanged shape; `icon` slot), `StatusPill`, `EmptyState`, `LoadingState`,
  `SectionTitle`.
- New: `TopicSticker`, `MasteryDots` (five pencil-shaded dots plus the word from `masteryBand()`), `Note` (sticky
  note with folded corner), `Stamp`, `Highlight`, `PencilPath` (stops, current stop, draws on once).
- CSS utilities in `globals.css`: `.hl`, `.hlw`, `.tape`, `.stamp`, `.dots`, `.note`, and the `#rough` SVG filter
  (never on animated or large elements).
- **Learn path stops (approved, decision 3):** `src/lib/learn/stops.ts`, a pure function with unit tests. For a topic it
  returns the ordered stops from data that exists: Watch (its Living Maths or concept lessons), Practise easy,
  Practise medium, Practise hard, Skill check, IPM challenge. A stop's state (done, current, not yet) comes from
  the child's `Progress` and attempts already loaded for the topic page. No schema change.

### 5.9 The dev gallery and the guards
- `/dev/ui` shows every part, icon, Sparky mood and layout part at the four widths. It is how agents without a
  database check their work.
- `src/lib/__tests__/designRatchet.test.ts` gains: no emoji-as-icon in `ListRow`/`Card`/nav props (count may only
  fall), no `max-w-lg` outside `PageColumn`, no hex in `.tsx` outside an allow-list of figure files.

## 6. Phases and agents

File ownership is exclusive within a phase. Shared-part files (section 5) are owned only by Phase 0 agents; later
agents report gaps to the lead, who makes the change or assigns it.

### Phase 0: foundation (5 agents; branch `nb0-*`)
Order matters: F1 first; then F2, F3, F4 in parallel; then F5.

| Agent | Builds | Owns |
|---|---|---|
| F1 Tokens and utilities | 5.1, 5.2, 5.3, the CSS utilities in 5.8 | `design/tokens.json`, `scripts/build_tokens.py`, `src/app/tokens.css`, `tailwind.config.ts`, `src/app/globals.css`, `src/data/topicColors.ts` |
| F2 Icons | 5.4 | `src/components/ui/Icon.tsx`, its sprite, its test |
| F3 Sparky and app icons | 5.5 | `src/components/Sparky.tsx`, `src/app/icon.tsx`, `apple-icon.tsx`, `src/app/icons/*`, `opengraph-image.tsx` |
| F4 Shell | 5.6, 5.7 | `src/app/(app)/layout.tsx`, `src/components/shell/*`, `src/components/BottomNav.tsx`, `src/components/SparkyWidget.tsx`, `src/lib/navVisibility.ts` and tests, `src/components/ui/{PageHeader,PageColumn,Panes,Stage,ActionBar}.tsx` |
| F5 Parts, gallery, guards | 5.8 (not `stops.ts`), 5.9, `design/DESIGN.md` rewrite | the rest of `src/components/ui/*`, `src/app/(app)/dev/ui/page.tsx`, `src/lib/__tests__/designRatchet.test.ts`, `design/DESIGN.md` |

**Gate 0 (lead):** merge; typecheck and unit tests; play `/dev/ui` and five real screens (Home, Learn, a practice
question, a lesson, Progress) at the four widths. Every existing page must still work inside the shell in the
legacy column. The owner looks at `/dev/ui` before Phase 1 starts.

### Phase 1: core screens (5 agents in parallel; branch `nb1-*`)
Each builds the layouts in the matching mock-up file.

| Agent | Mock-up | Owns |
|---|---|---|
| C1 Home | `home.html` | `src/app/(app)/home/**`, `src/components/home/**`, `src/lib/student/thenList.ts` (layout data only) |
| C2 Learn and topics | `learn.html` | `src/app/(app)/learn/page.tsx` and its skeleton, `src/app/(app)/topic/**`, `src/app/(app)/chapters/**`, `src/components/topics/**`, new `src/lib/learn/stops.ts` and test |
| C3 Practice | `practice.html` | `src/app/(app)/practice/page.tsx`, `practice/[topicId]/**`, `practice/daily/**`, `src/components/practice/**`, `src/components/{QuestionCard,HintSystem,StepByStep}.tsx`, the working pad docked in the side pane |
| C4 Lesson player | `lesson.html` | `src/app/(app)/learn/living/**`, `src/components/teach/**` (chrome and layout only), `src/components/living/{LivingScene,FlowScene}.tsx` wrappers. Makes the player a `Stage`: board, narration pane, steps, controls. Boards themselves are Phase 2 |
| C5 Front door | none; follow the parts | `src/app/(marketing)/page.tsx`, `src/components/landing/**`, `src/app/(app)/start/**`, `src/app/(app)/auth/**`, `src/app/(app)/student/login/**` |

**Gate 1 (lead):** merge; checks; play each screen signed in, at four widths, including a full practice session
(miss, hint, retry, right, end screen), a full Living lesson, onboarding to sign-up, and the daily challenge.
Update the end-to-end specs for changed text. Nothing is released (decision 5).

### Phase 2: Living Maths boards at stage size (4 agents in parallel; branch `nb2-*`)
Each board view gets a wide layout: larger type (`text-board`, `text-board-lg`), the picture and the working side
by side from 1180, the changed line in mint highlighter, topic-family colour on the board frame. View files only.
The scene data, timings and checks are untouched, and every board's existing unit tests must pass unchanged.

| Agent | Boards | Owns |
|---|---|---|
| B1 | flow (equations), expr | `src/components/living/{FlowBoard,LivingEquation,BalanceScale}.tsx`, `living/expr/**` |
| B2 | bar, journey | `living/bar/**`, `living/journey/**`, `living/tape/**` |
| B3 | fractions, factors | `living/fractions/**`, `living/factors/**` |
| B4 | place, geometry | `living/place/**`, `living/geometry/**` |

`boardViews.tsx` is edited by the lead only. Agents use `/dev/living/boards?q=<question id>` in the lead's
checkout via screenshots the lead supplies, or a static story page they add under `/dev/living/` that needs no
database.

**Gate 2 (lead):** play at least five lessons per board at 390, 820, 1180 and 1440; confirm no clipped maths, no
overlap with the pinned check, and that long lines still wrap. Nothing is released.

### Phase 3: every other screen (5 agents in parallel; branch `nb3-*`)
These pages have no mock-up. They follow the parts, the per-device table and the nearest designed screen.

| Agent | Screens | Nearest design |
|---|---|---|
| R1 Progress and people | `progress/**`, `profile/**`, `leaderboard/**`, `dashboard/**` | Home (panes, plan, week) |
| R2 Tests and drills | `test/**`, `practice/skill-drill/**`, `practice/exam-tips/**`, `exam-prep/**` | Practice (stage, action bar); results follow Home |
| R3 Cards and chat | `flashcards/**`, `components/flashcard/**`, `chat/**`, `components/chat/**`, `components/shell/SparkyPanel.tsx`, `ShareSheet`, `ShareCard`, `WhatsNextSheet`, `MisconceptionPopup`, `AiExplainInline`, `AnimatedWalkthrough` | Practice |
| R4 Learn sub-pages | `learn/{lessons,hands-on,concept-trainer,examples,stories,strategies,mistakes,concept-map}/**`, `components/{lesson,handsOn,concept-trainer}/**` | Learn (three panes), Lesson (stage) |
| R5 Parents and edges | `parent/**`, `(marketing)/pricing/**`, all `loading.tsx`, `error.tsx`, `not-found.tsx`, `global-error.tsx`, skeletons, `components/{figures,visuals,interactive,voice,diagrams}` controls, `AddToHomeScreen`, `public/manifest.json` colours | Home; parents get a calmer page: no tilt, no doodles |

**Gate 3 (lead):** merge; checks; play every route in section 9 at four widths.

### Phase 4: finish (3 agents, then the lead; branch `nb4-*`)
| Agent | Does |
|---|---|
| P1 Sweep | Remove every remaining emoji-as-icon, `max-w-lg`, hex and legacy class; delete `ListRow`'s `emoji` prop, `duo-*` colours and dead parts; lower the guard baselines to the real counts |
| P2 Motion and access | The motion rules in `NOTES.md` (press, Sparky idle, pencil path draw-on, highlighter wipe), all off under reduced motion; keyboard order and focus in the rail, sidebar, stage and dialogs; contrast audit with numbers |
| P3 Tests | End-to-end specs brought up to the new text and navigation (tabs, rail, sidebar at `mobile-chrome` and `desktop-chrome`); visual snapshots for ten key screens at three widths |

Then the lead: real-device pass (an iPad and an Android phone), final `DESIGN.md`, and the one release
(section 8).

## 7. How each agent's work is checked

**The agent, before reporting**
1. Typecheck and unit tests pass.
2. Screenshots at 390x844, 820x1180, 1180x820 and 1440x900 of whatever can run without a database (`/dev/ui`,
   static story pages, signed-out pages), looked at and fixed.
3. Report: branch and commits; what changed per file group; every visible text changed (old → new); gaps found in
   shared parts; what the lead must look at; what was not verified.

**The lead, at each gate**
1. Merge the phase's branches into `notebook`; resolve clashes; delete stale `.next/types` folders for removed
   routes if the typecheck trips on them.
2. `npx tsc --noEmit`, `npx vitest run`.
3. Play the screens in the main checkout's local app (dev database only) at the four widths, signed in as a test
   child with history and as a new child. Do not edit files while a browser run is in progress.
4. Push `notebook`; open or update a draft pull request into `main` so the end-to-end suite runs with its real
   secret and seeded children.
5. Tell the owner what was and was not checked. Nothing goes to `main` before the final gate, and then only on
   the owner's explicit "merge".

## 8. The release

There is one release, after Phase 4 (decision 5). Until then all work stays on the `notebook` branch and
production keeps today's look.

- **Why the gates stay:** each gate still leaves `notebook` as a working app (pages not yet rebuilt sit in the
  legacy column), so problems are found phase by phase and not all at the end.
- **Keeping `notebook` in step with `main`:** anything released to `main` during the build (Wave 3, fixes) is
  merged into `notebook` by the lead at the next gate. Feature work that edits screens should wait or be built on
  `notebook`, because a long-lived restyle branch and screen changes on `main` will clash.
- **Before the release:** the draft pull request's end-to-end run is green; the lead has played every route in
  section 9 at four widths and on a real iPad and Android phone; the owner has looked at the app on the Vercel
  preview deployment of `notebook`.
- **The release itself:** push `notebook` to `main` (Vercel deploys). There is no schema change in this plan, so
  the production build's `prisma db push` has nothing to apply.
- **If something is badly off after release:** revert the merge commit on `main` and push; Vercel redeploys the
  previous look. Existing kill switches (`LIVING_MATHS=off`, the AI switches) are unaffected. There is no flag
  for the look itself.

## 9. Every route, and the phase that owns it

| Route | Phase |
|---|---|
| `/` (marketing), `/start`, `/auth/*`, `/student/login` | 1 (C5) |
| `/home` | 1 (C1) |
| `/learn`, `/topic/[nodeId]`, `/chapters` | 1 (C2) |
| `/practice`, `/practice/[topicId]`, `/practice/daily` | 1 (C3) |
| `/learn/living`, `/learn/living/[questionId]`, "Explain it to me" inside practice | 1 (C4), boards in 2 |
| `/progress`, `/progress/report`, `/profile`, `/profile/[studentId]`, `/leaderboard`, `/dashboard` | 3 (R1) |
| `/test`, `/test/[testId]`, `/test/[testId]/results`, `/test/history`, `/practice/skill-drill/**`, `/practice/exam-tips`, `/exam-prep/predictor` | 3 (R2) |
| `/flashcards`, `/flashcards/session`, `/chat`, the Sparky panel, share sheet and card | 3 (R3) |
| `/learn/lessons/**`, `/learn/hands-on/**`, `/learn/concept-trainer/**`, `/learn/examples/**`, `/learn/stories`, `/learn/strategies`, `/learn/mistakes`, `/learn/concept-map` | 3 (R4) |
| `/parent/**`, `/pricing`, error, loading and not-found screens | 3 (R5) |
| `/dev/**` | `/dev/ui` in 0 (F5); the rest only needs to work inside the shell |

## 10. Risks

| Risk | What guards against it |
|---|---|
| The shell breaks a page that assumed a 448px column (fixed bars, sheets, sticky offsets) | The legacy column keeps old pages at a phone-like width; Gate 0 plays five real screens before any page is rebuilt |
| Two agents edit a shared part | Shared parts belong to Phase 0 only; later gaps go through the lead |
| A board view change alters what a lesson says or checks | `src/lib/living/**` is off limits; each board's unit tests must pass unchanged; Gate 2 plays five lessons per board |
| Topic colour is read as feedback (berry near "not quite" red, teal near success green) | Topic colour only on stickers, shadows and path nodes; never on answer options, hints or results |
| Decoration creep | The ration in section 4, written into `DESIGN.md`, and one `pop` card per pane |
| The `#rough` filter is slow on cheap Android phones | Never on animated or large elements; checked on a real phone in Phase 4 |
| Agents cannot see signed-in screens | `/dev/ui` and static story pages for the agents; the lead plays the real screens at every gate |
| End-to-end tests go stale again | Text changes are listed in every report; P3 updates the specs; the draft pull request runs them before each release |
| Scope: about 55 routes, one release | Gates after every phase on the branch; Phase 3 pages inherit most of the look from the parts; a preview deployment for the owner before release |
| The `notebook` branch drifts from `main` over a long build | The lead merges `main` in at every gate; screen-changing feature work waits or is built on `notebook` |

## 11. Size

| Phase | Agents | Rough share of the work |
|---|---|---|
| 0 Foundation | 5 | 20% |
| 1 Core screens | 5 | 25% |
| 2 Living Maths boards | 4 | 20% |
| 3 Other screens | 5 | 25% |
| 4 Finish | 3 | 10% |

Twenty-two agent runs and five lead gates, then one release. Phases 1, 2 and 3 can overlap once Gate 0 has
passed, because their files do not overlap; the gates stay in order.

## 12. Later sprints (not in this plan)

- A calmer variant of the look for older students (less tilt, fewer doodles), switched by grade.
- The Playful world look (`design/looks/world`) for Grades 2 and 3.
Both build on `data-look` (decision 4) and the shell, parts and icons from this plan.
