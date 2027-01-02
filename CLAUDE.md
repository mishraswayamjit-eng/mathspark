# CLAUDE.md — MathSpark / Socratic Configuration

## Local development (since Dec 2026)

Node.js now runs locally (portable Node 26, no admin rights; `npm install` done, `package-lock.json` committed).

**Before every push, run both and fix anything they report:**
- `npx tsc --noEmit` (typecheck, about 40s)
- `npx vitest run` (unit tests, about 5s)

**Running the app:** `npm run dev` serves http://localhost:3000 and reads `.env.local`.
- `.env.local` must point `DATABASE_URL` at the Neon **`dev`** branch (schema-only: no children's data), never at
  `production`. Only the owner edits `.env.local`. Agents never read it and never write a database password into
  any file.
- Load or refresh the question bank in dev: `node --env-file=.env.local scripts/bank/sync.mjs --force` (`--force`
  because the sync skips non-production builds). It fails if the `Topic` table is empty; the 24 topics are
  `BANK_TOPICS` in `scripts/bank/bankRows.mjs`.
- Never run the local app, scripts or SQL against the `production` branch.

**Production still deploys only through Vercel:** pushing to `main` triggers the build in `vercel.json`. That runs
`prisma generate`, then `prisma db push` on production builds only (no `--accept-data-loss`), then the bank sync
(`scripts/bank/sync.mjs`), then `next build`. CI (`.github/workflows/`) installs with `npm ci`.

**The development loop is: edit → typecheck + unit tests locally → (check in the local app) → push → CI + Vercel.**

## Project Overview
MathSpark (Socratic) is a child-safe, kid-friendly math learning and IPM exam prep app for Indian students (Grades 2-9). The app must NEVER hallucinate, use age-appropriate language, and feel warm and encouraging at all times.

## Tech Stack
- **Framework:** Next.js 14+ (App Router)
- **Language:** TypeScript
- **Database:** PostgreSQL (Neon) via Prisma ORM
- **Math Rendering:** KaTeX (lazy-loaded in `KatexRenderer` component)
- **Styling:** Tailwind CSS with the Socratic design tokens (`design/tokens.json`; see `design/DESIGN.md`)
- **Auth:** JWT cookies via `jose` (`src/lib/studentAuth.ts`)
- **Deployment:** Vercel (auto-deploy on push to `main`)

## Deployment & Database Workflow

### Schema Changes (Prisma)
1. Edit `prisma/schema.prisma` (ask the owner first: schema changes need approval and a Neon snapshot of production)
2. Try it on the `dev` branch only. The Prisma CLI reads `.env`, not `.env.local`, so give it the dev
   `DATABASE_URL` explicitly. Never run `prisma db push` against production.
3. Commit and push to `main`; the Vercel production build runs `prisma db push` (no `--accept-data-loss`)

### Seeding Data
- Questions: the bank in `data/bank/gradeN/*.json` is synced by `scripts/bank/sync.mjs` (automatically on
  production builds; locally with `--force`, see above)
- Retiring (owner decision, 2 Jan 2027): a question that is in the database and not in the bank files is marked
  `retired` by the sync, by default, with no Vercel setting. `BANK_RETIRE_MISSING=off` stops that; the sync refuses
  to retire more than a fifth of the database. Nothing is deleted, and a question put back in the bank is
  un-retired. A question written straight into the database (AI-authored or textbook import) must be exported
  into the bank files, or the next production build retires it
- Legacy seed route: `GET /api/seed?secret=xxx&page=0` (also creates topics and plans)
- Test data: `GET /api/seed-test?secret=xxx` (refused in production)
- Static JSON data (lessons, skill-drills, etc.) is bundled via `outputFileTracingIncludes` in `next.config.mjs`

### Adding New Data Files
When adding JSON files to `data/`:
1. Create the file
2. Add the API route that reads it with `fs.readFileSync` + in-memory cache
3. Add to `next.config.mjs` `outputFileTracingIncludes` so Vercel bundles it
4. Commit and push — Vercel handles the rest

## Key Architecture

| Component | Location | Purpose |
|-----------|----------|---------|
| Student auth | `src/lib/studentAuth.ts` | JWT cookie, `getAuthenticatedStudentId()` |
| Rate limiting | `src/lib/rateLimit.ts` | In-memory `checkRateLimit()` |
| Body validation | `src/lib/validateBody.ts` | `validateBody()` + `ValidationError` |
| XP / Leaderboard | `src/lib/leaderboard.ts` | `addWeeklyXP()` in `$transaction` |
| Shared utils | `src/lib/sharedUtils.ts` | `TOPIC_ORDER`, `computeStreak` |
| Topic colors | `src/data/topicColors.ts` | The five topic families: `topicFamily(topicId)`, `topicClasses()`, `FAMILY_TITLE` (see `design/DESIGN.md` section 4). Build class names with these helpers, never by joining strings |
| Hands-on lessons | `src/lib/handsOn/`, `src/components/handsOn/`, `/learn/hands-on` | Learn-by-doing lessons (tap a figure, Check, skill check). Content is authored and verified by `python scripts/build_hands_on_fractions.py`, which writes `src/data/handsOn/fractions.json`; edit the script, never the JSON. No XP or mastery. Sits alongside practice and concept lessons |
| Flashcard hook | `src/hooks/useFlashcardDeck.ts` | Shared deck fetch pattern |
| Design system | `design/tokens.json`, `design/DESIGN.md` | Source of truth for colours, type, radii, shadows (the Notebook look). Role names: `ink`, `canvas`, `card`, `soft`, `line`, `action`, `success`, `retry`, `hint`, `star`; topic families `topic-<family>`; `ui-*` classes and the notebook utilities in `globals.css`. Regenerate `src/app/tokens.css` with `python scripts/build_tokens.py`. Shared parts in `src/components/ui/`, all shown at `/dev/ui`. `duo-*` is legacy — not for new code |
| App shell and layouts | `src/app/(app)/layout.tsx`, `src/components/shell/AppShell.tsx`, `src/components/BottomNav.tsx`, `src/lib/navVisibility.ts`, `src/components/ui/{PageColumn,Panes,Stage,ActionBar,PageHeader}.tsx` | One responsive shell for every page under `(app)`, chosen by CSS only: bottom tabs under 700px, ink rail from 700px (`tab`), sidebar from 1360px (`lap`). `navVisibility.ts` decides focus mode (`isFocusPath`) and the pages with no navigation (`isAppChromeHidden`). Pages sit in the 560px `PageColumn` unless they render `<WidePage>` |
| Error screens | `src/components/ui/ErrorScreen.tsx` | The one error and not-found screen for every `error.tsx` and `not-found.tsx` (not `global-error.tsx`, which stays self-contained). Logs the error under `logAs`, never shows it to the child; "Try again" when given `reset`. A screen whose data fetch fails shows `LoadFailed` (`src/components/ui/LoadFailed.tsx`: "That didn't load. Let's try again." with Try again, logged with `logError`), never "not available yet" |
| Pick a chapter | `src/lib/chapters/offer.ts`, `src/lib/chapters/counts.ts`, `src/components/topics/ChapterPicker.tsx` | On a topic page, practice kept to one chapter. Offered only in the grades in `CHAPTER_GRADES` (`[5]`: Grade 5 only). The chapter travels in the practice link (`chapter=<id>`) and is resolved server-side by `chapterForPractice()` (practice page and `/api/questions/next`); anything it does not accept is ignored. `counts.ts` (server only) gives the per-chapter question counts. No schema change: the chapter is never stored |
| Past papers switch | `src/lib/pastPapers.ts`, `src/components/pastPapers/PastPapersSetting.tsx` | `PAST_PAPERS_ENABLED` (server setting, default ON; off for `off`/`false`/`0`/`no`). Off hides the Tests screen's "Past papers" section and every label that names past papers ("Past paper", the practice screen's Tests line, the ladder's "Real exam" step, which reads "Exam-style"), and `POST /api/mock-tests` refuses `pyq` with a kind line (403). The IPM predictor is behind it too: off, `/exam-prep/predictor` is not found, `/api/ipm-predictor` answers 403 (`reason: 'past-papers-off'`) and the exam-tips link is hidden. What practice and the mock tests serve does not change. Owner decision 1 Jan 2027: rights to IPM past papers are not cleared |
| Pick a level | `src/lib/practice/level.ts`, `src/components/topics/LevelPicker.tsx`, `src/components/topics/TopicRouteView.tsx` | On a topic page (every grade, both looks), "Mixed" (the adaptive mix, default), Easy, Medium or Hard beside Practise. The level travels in the practice link (`level=easy\|medium\|hard`, combined with `chapter=`) and is resolved server-side by `levelForPractice()` (practice page, `/api/questions/next`, `/api/questions/similar`); anything else is Mixed. A pinned level serves only that difficulty (no ladder, mastery mix or streak rules) and never repeats: when it runs out the screen offers the next level up or Mixed. Remembered per child in localStorage; never stored in the database. Grading, XP and mastery unchanged. The level can also be changed inside a session: a select beside the progress in the practice top bar (`SessionTopBar` in `src/components/practice/SessionChrome.tsx`, `data-testid="practice-level-pick"`). Level availability: a level with no question to serve is shown disabled with a kind line, never offered as if it had some. The counts are server-side (`src/lib/practice/levelCounts.ts`: `levelPoolRows` in `adaptive.ts`, the exact pool a pinned level draws from, with `AI_QUESTIONS_SERVE`/`AI_TEXTBOOK_SERVE` applied; per topic and per chapter; cached an hour; a failed read offers every level), passed to the topic page and read by the practice screen from `GET /api/practice/level-counts`. A remembered empty level is Mixed; a chapter row with none of the picked level opens Mixed there; the level offers skip empty levels |
| Timed set | `src/lib/timedSet.ts` (rules, pure), `src/lib/timedSetPaper.ts` (server), `src/components/topics/TimedSetEntry.tsx`, `POST /api/mock-tests` (`type: 'timed'`, `topic`) | A short exam-style set on one topic, beside Practise on the topic page (both looks, after "Pick a level"). A kind of mock test (`MockTest.type` = `timed`; no schema change: the topic is the one every question belongs to, `timedSetTopic`), so it reuses the mock tables, server-side grading, clock, submit and review. 10 questions (`TIMED_SET_SIZE`) of the topic for the child's own grade, Medium and Hard only (the full mock's Hard share, `examHardShare`), never repeating, fresh first, from the sources a generated mock may use (`mockSourceWhere`: no past-paper rows; `ai_generated`/`ipm_textbook` only under their flags), usable rows only, and, as for a generated mock, only questions with a worked solution (`hasServedWorkedSolution`). Time: `EXAM_PACE_MS_PER_QUESTION` (90 s, the mocks' pace): 15 minutes. Offered only in `TIMED_SET_GRADES` (`[5]`), never for an extra-practice topic, and only where the topic has 10 eligible questions (cached an hour per topic). Feeds what a mock feeds: 15 XP per right answer, no mastery; it does not count as a whole mock for exam readiness or "a mock is due". The running set is calm (no hints, no Sparky); the review opens on every question, with real steps or `NoSolutionNote` + Ask Sparky (the Sparky widget runs on `/test/<id>/results`, `isTestResultsPath`, with no floating button). Called "Timed set" and "exam-style", never "past paper" |
| Never stuck | `src/lib/drillHelp.ts`, `scripts/fixes/drill_teaching.py`, `src/components/shell/AskSparkyButton.tsx`, `src/lib/screenNotes.ts`, `src/lib/sparkyContext.ts`, `src/lib/kindNote.ts`, `src/lib/chatReturn.ts` | A stuck child always has somewhere to go. Drill copies take the bank row's reviewed hints, steps and notes (`python -X utf8 scripts/fixes/drill_teaching.py --write`; `--check` fails when a write would change anything; only rows whose text, options and key match the bank), and a drill question with no real hint or no worked solution is never served (`drillQuestionHasHelp`, the script's `no_help`; keep the two in step; templated topic-only hints, a "Follow BODMAS: ..." recital and a bare "The answer is 48" are not help). Drills serve the child's grade, one below (`DRILL_GRADES_BELOW`) or one above (`src/lib/drillBand.ts`). Held-back questions: the Grade 3 rows whose notes contradict their key and the rows with duplicate or missing options are listed in `src/data/heldBackQuestions.json` (written by `python scripts/audit/held_back.py`; `--check`), read by `src/lib/heldBack.ts` and left out of practice (`USABLE_QUESTION_FILTER`), drills, stored daily copies and mock pools. The daily plan (`scripts/daily/build.py`) and generated mock papers (`hasServedWorkedSolution` in `src/lib/mockTest.ts`) never take a question with no worked solution (`src/lib/workedSolution.ts`, the audit's real-step rule); the daily screen shows a real mistake note and Ask Sparky. A lesson quiz miss offers "See it again" (the lesson the question maps to, `src/lib/lessonQuizMap.ts`, else the level's lessons from the start) and Ask Sparky. Story challenges show only with an answer (`src/lib/storyChallenge.ts`). After a miss only real steps are shown (`shownSteps`: no "The answer is C."); with none, a kind line and Ask Sparky (`NoSolutionNote`; it points to the lesson when the question has one). `kindNote` hides a mistake note that is only a placeholder ("Not quite!", "Correct!"). Ask Sparky sits in the practice (after the level select), drill, lesson (and lesson quiz), Living Maths, hands-on and daily screens, the "Explain it to me" sheet and each question of a test's results review (never during a running test), only where the Sparky widget runs. Each screen publishes a screen note (what is on screen, never the answer to an open question, nothing about the child) that the chat route sanitises into the tutor prompt. The full-screen chat's Back returns to the screen it was opened from (`from=<path>`, in-app paths only, else Home) |
| Topic ladder (Mixed) | `src/lib/practice/ladder.ts`, `src/lib/adaptive.ts` (`pickOnLadder`), `src/components/practice/TopicLadder.tsx` | What "Mixed" serves on one topic of a keyed grade (every Grade 5 topic; in Grade 4 only the keyed topics: squares, ratio, ages, counting; Grade 4's chapter topics use the mastery mix). Warm-up (Easy), Build (Medium), Challenge (Hard), then Real exam / Exam-style. Only the first answer to a question counts. Warm-up is finished after 2 right answers, every later step after 3 (`ladderStepNeeded`; owner decision Jan 2027, "a faster Mixed ladder"). Three misses in a row at a step go back one step for a 2-right refresher, never further. A child starts on Build, never higher, when their last 10 counted first tries in the grade from before the topic began are at least 3 with 80% right, or that topic's own earlier first tries give the mastery word Practicing or better (`startsAboveWarmup`). The screen's words ("1 of 2 right") come from the ladder's `needed`, never a fixed number. `TOPIC_LADDER=off` switches it off. Pinned levels bypass it |
| Practice help ladder | `src/components/practice/helpLadder.ts`, `src/lib/mastery.ts` | No hearts: a session always runs its questions. After a first miss the child gets a kind line, the first hint and one more go. That second go is never sent to the server (no XP, no mastery): only the first answer is graded. Mastery counts only the first attempt at a question on an India-time day |
| Exam readiness | `src/lib/examReady/` (`model.ts` pure, `copy.ts` words, `index.ts` view, `load.ts` server only), `src/components/examReady/` | How ready a child is for the exam and the next three topics. Grade 5 only (`EXAM_READY_GRADES`); `EXAM_READY=off` hides it. Weights: Home's `examWeightTable` (`src/lib/brain/examWeight.ts`), one table for both. Figure = floor(100 x sum of share x known), known = accuracy x min(1, answers/10); next three = biggest share x gap among topics with questions (`loadNodesWithQuestions`, cached an hour). Computed inside GET /api/dashboard and the parent report (field `examReady`; no route, no schema change, no model). Child card on Progress shows the band on a five-step meter, never the number; the parent report shows the number with "our estimate" wording. A failed read gives `status: 'unavailable'` and a kind line. Never names past papers |
| E2E local sign-in | `e2e/fixtures/auth.ts` | Dev only. With `E2E_LOCAL_SIGNUP=1` and no `NEXTAUTH_SECRET` in the shell, the end-to-end fixture signs up test children through the real API against the dev database (needs `E2E_LOCAL_PIN` and `E2E_LOCAL_STUDENTS`, a file outside the repo). Tokens stay in memory. CI sets `NEXTAUTH_SECRET` and never takes this path |
| Two looks (Notebook and Adventure) | `src/lib/look/`, `src/components/look/`, `src/app/api/look/route.ts`, `design/tokens.json`, `design/DESIGN.md` section 10 | The child can choose how the app looks: Notebook or Adventure (in code the second look is `world`). The chooser is on unless `LOOK_CHOOSER=off` (a kill switch; no Vercel variable is needed, owner decision 31 Dec 2026). `LOOK_CHOOSER=off`: the app is Notebook only, no chooser, `POST /api/look` answers 503. The choice lives on the device in the `ms_look` cookie; nothing is stored in the database. Every child chooses, nothing is pre-selected, and a child who has not chosen stays on Notebook. A look is mostly a set of token values: per-look values in `design/tokens.json` become CSS variables on `[data-look]`. Screens never name a look; the few files that may (look parts and the look layouts for Home, Learn and the topic page) are listed in `src/lib/__tests__/lookPaths.ts`. The one exception is an experience screen (`DRESS_SCREENS` there; today the practice session), which changes shape per look through the dress registry (see "Adventure quests"). Guard tests: `twoLooks`, `designTokens`, `designRatchet`, `shellLook`, `preLoginLook`. A chosen look applies only to a signed-in child (`appLook()` in `src/lib/look/switch.ts`, owner rule 1 Jan 2027): every page before sign-in (marketing, `/start`, `/student/login`, `/auth/*`) and the grown-up pages stay in Notebook (developer pages excepted); a running mock test is calm in both looks (no scene, no Sparky) |
| Adventure quests | `src/lib/look/dress.ts`, `src/components/adventure/`, `src/lib/adventure/`, `src/components/practice/{dressSlots.ts,NotebookDress.tsx}`, story `/dev/adventure-quest`, `design/DESIGN.md` section 10 | Owner decisions 1 to 6, 1 Jan 2027 (`design/adventure/ADVENTURE-2-PLAN.md`). For a child in Adventure the practice session is a quest: a trail of stones (one per question, coloured by the real first answers), story chips ("Steady path · Medium", "Challenge stone · Hard": a story word always with the plain term), answer stones, Sparky's lantern on a first miss (the same help ladder), sparks into the XP satchel (only XP the server credited) and camp at the end (trail recap, XP, and the topic's lighthouse, whose new window lights only when the mastery band from `GET /api/dashboard` moved up since this device last showed camp; a `localStorage` note, nothing stored on the server). The practice page keeps all state, fetching, grading and the help ladder and renders its slots through `useDress()` (its one look import, `DRESS_SCREENS` in `lookPaths.ts`); Notebook draws exactly as before. Kill switch `ADVENTURE_QUESTS` (server setting, default on; `off`/`false`/`0`/`no`: Adventure is colours only again, read in `AppLook`). Grading, XP, mastery and every API route are unchanged. Guard tests: `adventureDress`, `notebookUnchanged`, `twoLooks`, `preLoginLook`; E2E `e2e/look/adventure-quest.spec.ts` (e2e-adventure job) |
| Place scenes | `src/components/places/` (`PlaceScene`, `PlaceEmblem`, `SeaMap`), story `/dev/places` | Adventure's pictures: one place per topic family, drawn in code (no image files), in the variants `hero`, `card`, `band` and the Learn sea map. Decorative: always `aria-hidden` |
| Look tests in CI | `e2e/look/`, `.github/workflows/e2e.yml` (`e2e-adventure`) | The main E2E job pins `LOOK_CHOOSER: 'off'`, so the suite tests the Notebook-only app and the Adventure tests skip themselves. A second job builds with `LOOK_CHOOSER` unset (the production default: chooser on) and runs `e2e/look/` after the main job |

## UI/UX Rules — CRITICAL

### Kid-Friendly Tone (NON-NEGOTIABLE)
- **NEVER say:** "Wrong!", "Incorrect!", "Failed", "Error"
- **ALWAYS say:** "Not quite — let's think about this together!", "Almost! Here's a hint."
- **On correct:** "Great job! ⭐", "You got it! 🎯", "Excellent thinking! 🧠"

### Mobile-First Design
`design/DESIGN.md` is the source of truth for the look (the Notebook look), its tokens and its shared parts. In short:
- Minimum touch target: 48px height for all buttons
- Layout: the app shell wraps every page in `PageColumn` (a centred 560px column). A page with its own wide layout
  renders `<WidePage>` with `Panes` (browsing) or `Stage` + `ActionBar` (practice, lessons, tests). Only `tab:`
  (700px) and `lap:` (1360px) for layout changes. No `max-w-lg` (the old phone column)
- Header: `PageHeader` (sticky ink bar on a phone, a title on the paper from `tab`)
- Cards: `Card` (white, 2px `line` outline, `rounded-card`); `pop` for the one main card in a pane
- Buttons: `Button` and `IconButton`; a press moves 2px and shrinks the hard shadow
- Pictures: `Icon` and `TopicSticker`, never emoji as icons; topic colours from `topicClasses(id)`
- Colour and type from tokens only: no hex in `.tsx`, no `text-xs`, `text-sm`, `text-[Npx]` or `uppercase`
- Loading: `LoadingState` (`motion-safe:animate-pulse` skeletons)
- Page entry: `animate-fade-in`
- Fixed bars and bottom padding use the shell variables (`--shell-bottom`, `--shell-left`; `design/DESIGN.md` section 2)
- `duo-*` and `gray-*` are legacy aliases: not for new code

### Accessibility
- `aria-hidden="true"` on decorative icons, SVG and emojis
- `aria-label` on icon-only buttons and inputs
- WCAG contrast: avoid `text-white/30`, use `/60` or `/70` minimum
- `@media (prefers-reduced-motion: reduce)` in `globals.css`
- Focus ring, dialogs (`useDialogFocus`) and live regions: see `design/DESIGN.md` section 8

## Safety & Content Rules (NON-NEGOTIABLE)

1. No math answer reaches a child without verification — all content is pre-verified
2. No LLM-generated answers at runtime for **graded practice**. Grading is always 100% deterministic and server-side; the LLM is NEVER the arbiter of correctness.
3. No user-generated content visible to other students
4. Server-side grading only (never trust client answers)
5. All student API routes use `getAuthenticatedStudentId()` cookie auth
6. Rate limiting on all POST endpoints
7. `validateBody()` on all POST request bodies
8. Data collected about a child is kept to the minimum: first name, grade, a 4-digit PIN, answers, and **a parent's email address, which is required at sign-up** (owner decision, Nov 2026). The parent email is the only way a child signs in again (new device, after logging out, or when the 30-day session ends) and is where the weekly report would go. This replaces the older MVP rule "no email" in the parent folder's `CLAUDE.md`. Still not collected: the child's own email, phone number, location.

### Truth vs Delivery — permitted LLM usage (amendment)

The LLM may expand the *teaching delivery* (explaining, rephrasing, coaching,
narrating), but math **truth** (correct answers, grading, valid steps, mastery)
stays deterministic. Specifically:

- **Grounded re-expression of already-verified content is permitted.** Re-wording
  a verified answer/steps/misconception for clarity does not change the truth, so
  it is allowed (Features 1–4: misconception nudge, session/report narrative,
  lesson re-explain, stuck-coach). These are always grounded in verified data and
  must never contradict it.
- **Fresh/homework solving (5a) is permitted only behind self-consistency
  verification** (N-sample majority agreement) **and an explicit "double-check
  this yourself" disclaimer.** It is never fed into graded practice. Gated by
  `AI_SOLVE_ENABLED`. (Not built at present: the unlinked `/solve` page, `/api/solve` and
  `src/lib/llm/solve.ts` were removed in Dec 2026. If it is built again, this rule applies.)
- **AI-authored questions (5b) are permitted only when tagged
  `source='ai_generated'`**, kill-switchable (`AI_QUESTIONS_SERVE`), excluded
  from mock tests entirely, and ranked last in adaptive selection. An optional
  sanity self-check (`AI_QUESTIONS_SANITY`) runs before persist.
- **Surfacing/narration (5c) decides presentation only.** The numbers come from
  the deterministic Brain Engine; the LLM only orders/explains them. Gated by
  `AI_SURFACE_ENABLED`.
- **Imported IPM-textbook questions (`source='ipm_textbook'`) are permitted only
  when every answer is LLM-verified before it can reach a child:** a printed
  answer must pass `sanityCheck`; an answerless (or sanity-failing) question's
  answer must win N=3 self-consistency (majority ≥2) — anything that fails is
  rejected, never persisted. The teaching layer (hints/steps/misconceptions) is
  LLM-generated but strictly grounded on the verified answer (never changes the
  math). These rows are tagged `source='ipm_textbook'`, kill-switchable via
  `AI_TEXTBOOK_SERVE` (default OFF), ranked below real sources in adaptive
  selection, and — per product decision — allowed in mock tests only when the
  flag is on.
- **Equal surfacing (`EQUAL_SURFACING`, default OFF) removes source-quality
  *ranking* only, never a safety gate.** When ON, adaptive practice draws
  uniformly across all *eligible* sources (no hand_crafted > … > ai_generated
  tiering) and `ai_generated` becomes mock-eligible (both `EQUAL_SURFACING` and
  `AI_QUESTIONS_SERVE` must be on). Verification (printed→sanityCheck,
  answerless→self-consistency, 5b sanity self-check) and the per-source serve
  kill-switches (`AI_QUESTIONS_SERVE` / `AI_TEXTBOOK_SERVE`) still fully apply —
  a source is surfaced only when its own flag already allows it. PYQ pools stay
  reserved for dedicated PYQ papers regardless.

- **Sparky chat (`/api/chat`) is a tutor, not graded practice (owner decision,
  Nov 2026).** The chat model (`MODELS.chat`: Claude Sonnet 5.6 since Dec 2026, for cost;
  `AI_CHAT_MODEL` switches it, e.g. back to `claude-opus-5-5`, within the allow-list
  `CHAT_MODEL_IDS` in `src/lib/llm/models.ts`) teaches freely: it
  explains, checks the child's working — including photos of it — judges whether
  an answer is right, and may give full worked answers. It is deliberately NOT
  gated by deterministic checks and has no "never give the answer" rule. Nothing
  it says feeds XP, mastery or grading, which stay deterministic and server-side.
  Its prompt lives in `src/lib/llm/tutorPrompt.ts`; child-safety boundaries there
  (age-appropriate, no personal details, trusted-adult handoff) are not optional.

- **Teach mode and the tutor's voice (owner decision, Nov 2026).** "Explain it to me"
  lessons (`src/lib/teach/`, `data/teach/`) are written offline and checked by
  `scripts/teach/validate.py`: every line of maths on the board must be true and the
  lesson must end on the keyed answer. No model is called when a lesson plays. The
  tutor's spoken reactions (`src/lib/tutor/reactions.ts`) are deterministic.
- **Live board coach (`/api/coach/board`) (owner decision, Nov 2026).** When a child
  pauses while working on the pencil pad, a vision model may look at the pad and
  return one or two spoken sentences on what to do next. It is coaching only: it is
  grounded on the question's verified steps, never states the final answer on an
  open question, never decides whether an answer is right, and feeds nothing into
  XP, mastery or grading. Kill switch: `AI_BOARD_COACH=off`. Not available during
  mock tests.
- **Daily caps on chat and the board coach (owner decision, Dec 2026).** Independent of payments, per child
  per India-time day: 30 Sparky chat messages (`AI_CHAT_DAILY_CAP`) and 20 board-coach looks
  (`AI_BOARD_COACH_DAILY_CAP`). Both are Vercel env settings (a whole number; unset means the default) read
  in `src/lib/llm/dailyCaps.ts`. Chat is counted in the database; board-coach looks are counted in server
  memory only (no column for them yet). At the cap the child gets a kind line, never an error.
  The smaller AI helpers have their own daily cap, default 40 each, in server memory
  (`src/lib/llm/aiHelpCap.ts`): `AI_STUCK_COACH_DAILY_CAP` (Sparky's hint), `AI_LESSON_REEXPLAIN_DAILY_CAP`
  ("I'm confused"), `AI_SESSION_NARRATIVE_DAILY_CAP`, `AI_MISCONCEPTION_DAILY_CAP` (the nudge; cached nudges
  are not counted) and `AI_HOME_NARRATION_DAILY_CAP` (5c). At the cap each gives its usual static fallback.
- **Voice limits (owner decision, Dec 2026).** Per child per India-time day, in server memory
  (`src/lib/speech/voiceBudget.ts`): 72,000 characters of Sarvam speech (`AI_VOICE_DAILY_CHARS`, shared by
  `POST /api/voice/tts` and the not-yet-stored lines of `GET /api/voice/say`), at most 1,200 characters a
  request (`AI_VOICE_MAX_CHARS`; longer text is spoken up to the last sentence end), 300 speaking requests
  (`AI_VOICE_DAILY_CALLS`) and 120 spoken turns listened to (`AI_VOICE_STT_DAILY_CAP`). Past a limit the
  app falls back to the device's own voice or the browser's own listening, without an error.
- **Living Maths (owner decision, Dec 2026).** On "Explain it to me" for questions whose
  `nodeId` is served by a board in `BOARDS` (`src/lib/living/registry.ts`; Grade 5
  `gr5_equations` first), the working is animated line by line, ending with a visual check.
  Scenes are built by deterministic code (`src/lib/living/build/`, exact fractions), never
  by a model. A scene is served only if its board's `problems()` (for equations,
  `sceneProblems()` in `src/lib/living/sceneChecks.ts`) finds nothing wrong, checked in the
  unit tests and again at runtime, and only if its answer matches the keyed answer (or it
  hands back to the lesson's own ending); otherwise the normal lesson plays. A new board is
  new files plus one line in `BOARDS` and one in `BOARD_VIEWS`
  (`src/components/living/boardViews.tsx`); designs in `design/living-maths/boards/`.
  Developer gallery: `/dev/living/boards?q=<question id>` (`&grade=4` for Grade 4's map).
  Kill switch: `LIVING_MATHS=off` (every grade). Per grade: `LIVING_GRADES`, a comma-separated
  list read only by `livingGrades()` in `src/lib/living/fromLesson.ts` (unset means `5`;
  unknown grades and garbage are ignored). Grade 4 topics borrow the boards of the Grade 5
  chapters in `src/lib/living/borrowed.ts`, only while `LIVING_GRADES` includes 4: borrowing
  changes which boards are tried, never a truth check or the keyed-answer match. Grade 4 is
  off by default. Plans: `design/living-maths/SCALE-UP.md`, `design/living-maths/G4-PLAN.md`.

All LLM usage goes through the single `src/lib/llm/` seam and degrades gracefully
(static fallback) when `ANTHROPIC_API_KEY` is unset.

---

# Codebase Cleanup Protocol — 7-Track Low-Risk Pass

## MISSION

Clean up the codebase and improve code quality through a careful, low-risk cleanup pass. Work in **7 focused tracks**, executed sequentially. This is not a rewrite — it is a surgical cleanup.

## OPERATING PRINCIPLES (apply to every track)

1. **Inspect before you touch.** Read the code thoroughly before proposing any change.
2. **Write a critical assessment first.** For each track, produce a written analysis of what was found, the risks, and the trade-offs — before editing anything.
3. **Rank every proposed change by confidence (High / Medium / Low) and risk (Low / Medium / High).**
4. **Implement ONLY High-confidence, Low-risk changes.** Everything else goes in a "Deferred" list with reasoning, for manual review.
5. **Small, atomic commits per track.** One logical change per commit, with a clear message. Never bundle tracks.
6. **Run all checks after every track**: typecheck, lint, tests, build. If anything breaks, stop and report — do not "fix forward" without approval.
7. **Preserve behavior.** This is cleanup, not refactoring-for-its-own-sake. If a change alters observable behavior, it is out of scope.
8. **No new abstractions** unless removing one. No new dependencies. No framework changes.
9. **When in doubt, leave it alone** and add it to the Deferred list.

## TRACK 1 — DEDUPLICATION
Scan the codebase for repeated logic, copy-pasted functions, and redundant abstractions. Consolidate only where DRY genuinely simplifies. Do not merge code that merely LOOKS similar but serves different purposes. Defer cases requiring new parameters/flags/branches inside the shared function.

## TRACK 2 — TYPE CONSOLIDATION
Find duplicated type/interface/schema definitions. Merge into a single source of truth using the existing repo convention. Defer types that belong to different bounded contexts.

## TRACK 3 — DEAD CODE REMOVAL
Use static analysis (`knip`, `ts-prune`, `depcheck`) to find unused exports. Manually verify before removing (dynamic imports, string-based references, framework conventions, codegen, tests, public API). Remove only what is CONFIRMED dead.

## TRACK 4 — CIRCULAR DEPENDENCIES
Use `madge` / `dpdm` to map the dependency graph. Untangle by extracting shared logic into neutral modules. Do NOT introduce new abstractions/indirection layers just to break a cycle.

## TRACK 5 — TYPE STRENGTHENING
Find every `any`, weak `unknown`, `object`, `Function`, `@ts-ignore`, `@ts-expect-error`. Replace with strong types. Run typecheck after every batch. PRESERVE legitimate `unknown` at trust boundaries and well-justified `any` escape hatches.

## TRACK 6 — ERROR HANDLING CLEANUP
Classify every `try/catch` as: real boundary (keep), silent swallow (remove/surface), or over-defensive (remove). No error hiding. No silent fallbacks. Where fallback is genuinely needed, add explicit logging.

## TRACK 7 — FINAL VERIFICATION
Typecheck, lint, tests, build, dependency audit, bundle size diff, and a grouped-by-track diff summary.

## DELIVERABLES (per track)
1. Assessment document (findings ranked by confidence + risk)
2. Change list (file paths + one-line reason)
3. Deferred list (what was intentionally NOT done, and why)
4. Verification output

## CONSTRAINTS
- Do not proceed to the next track until the current one is complete, committed, and all checks pass.
- If any check fails mid-track, stop and report before fixing.
- If a track produces zero high-confidence low-risk changes, say so explicitly — do not manufacture changes.
- Ask before touching: public APIs, database schemas, migration files, CI config, or deployment code.
- **Verification:** run typecheck and unit tests locally (`npx tsc --noEmit`, `npx vitest run`) after every track; the full build and E2E run in CI after push.
