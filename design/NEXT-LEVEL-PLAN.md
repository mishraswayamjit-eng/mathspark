# Next-level plan: five phases, built by parallel agents

Written 28 Dec 2026 after a four-part review of the app (student journey, UI consistency, feature
inventory, competitor scan). Positioning: **"the maths that moves, for the IPM exam"**.

## How the work is run

- **Waves, not a free-for-all.** Agents in one wave own disjoint files, so their branches merge without
  conflicts. A wave starts only when the one before it is merged on `ipm-frontend-port`.
- **Each agent** works in its own worktree, starts with `git checkout -B <branch> <sha>`, commits in small
  steps, and reports with phone-width before/after screenshots. It runs `npx tsc --noEmit` and
  `npx vitest run` before reporting.
- **The lead session** (not an agent) writes the foundation for each wave, reviews every report and
  screenshot, merges, re-runs the checks on the merged branch, and plays the changed flows in the local app.
- **Production** is released one wave at a time, only on the owner's "merge".
- **Standing rules for every agent:** never read `.env*`; dev database only; no schema, CI or deployment
  change without the owner's approval; child-facing copy never says Wrong / Incorrect / Failed / Error;
  grading stays deterministic and server-side; browser runs are silent (mute audio and stub
  `speechSynthesis`); `git add` by file name.

## Wave 0: foundation (lead session, no agents)

Shared parts every later agent builds on, so they do not each invent their own.

| Part | What |
|---|---|
| `PageHeader` | Title, optional subtitle, back, right slot; one height, one z-index, one arrow |
| `Card`, `ListRow` | `ui-card` with a padding prop; `TopicLinkRow` generalised (tile, title, sub, trailing status) |
| `Button`, `IconButton` | One button over `ui-btn`; `DuoButton` becomes a thin alias until Wave 2 removes it |
| `EmptyState`, `LoadingState` | Sparky, one line, one action |
| `masteryBand()` | One helper for the four mastery colours and labels |
| Lint rule | Bans `text-xs`, `text-sm`, `text-[Npx]`, `uppercase` in new code (warn first, error after Wave 2) |

Done when: the parts exist with a gallery page under `/dev`, Home is rebuilt on them as the reference
screen, and checks pass.

## Wave 1: the child's path (five agents in parallel)

Covers Phase 1 (core loop) and the screen rebuilds of Phases 2 and 3.

| Agent | Owns (files) | Delivers |
|---|---|---|
| 1A Practice loop | `practice/[topicId]/page.tsx`, `components/practice/*` | One help ladder: hint, one retry, then "See it move"; the rest under "More". Hearts removed from practice. "See it move" also offered after a correct answer (no 2-second auto-advance while it is on offer). One session-end screen with the next action, returning to Home. Correct labels on the back buttons |
| 1B First impression | `start/page.tsx`, `(marketing)/*`, `auth/*`, `student/login` | Onboarding cut to grade, quiz, sign-up, in the new visual style. "I already have an account" on `/start`. Child and parent sign-in split on the marketing page. Friendly error copy. Real Privacy and Terms pages (text supplied by the owner) |
| 1C Learn and topics | `learn/page.tsx`, `topic/[nodeId]`, `learn/living/*`, `chapters/page.tsx`, `practice/page.tsx` | Topic rows show progress and a next step. Topic page becomes the home of everything for that topic, as "Watch" (Living Maths, lessons, examples) and "Do" (practise, hands-on, drill). `/learn/living` rebuilt as a home for all eight boards with real routes, a watched state and "now try one". `/chapters` reduced to the shared topic list. Practise hub reduced to Smart Practice, By topic, Tests |
| 1D Home, Progress, Profile | `home/page.tsx`, `progress/*`, `profile/*` | Today's Plan merged into "Next up"; activity and topic bars moved to Progress. Progress gets one hero and child-friendly labels. Profile split into the child's settings and a parent section; WhatsApp field removed |
| 1E Loop plumbing | `lib/streak.ts`, `practice/daily/*`, `api/*` for daily challenge, `solve/*`, redirect shells, `lib/llm` caps | One streak on the server; daily challenge pays XP and writes to it. Daily cap on chat and board coach independent of payments. `/solve`, the four redirect shells and `/api/reports/send` removed; `/seed` moved under `/dev` |

Decisions needed before Wave 1 starts are listed at the end.

Done when: a new child can sign up, practise, miss a question, retry, watch it move, finish a session and
land on Home with a next step, all played by the lead session at 390 px in the local app.

## Wave 2: one visual language everywhere (four agents in parallel)

Mechanical migration of every remaining screen onto the Wave 0 parts: header, type scale, cards, rows,
buttons, empty and loading states, colours, 48 px targets, focus rings, labels on icon buttons.

| Agent | Owns |
|---|---|
| 2A | `learn/*` sub-pages (lessons, hands-on, concept-trainer, examples, stories, strategies, mistakes, concept-map) |
| 2B | `test/*`, `practice/skill-drill/*`, `practice/exam-tips`, `exam-prep/*` (and softer copy on test results) |
| 2C | `flashcards/*`, `leaderboard`, `chat`, shared components outside `components/practice` and `components/living` |
| 2D | `parent/*`, remaining `auth/*`, skeletons and `loading.tsx` files, app icons and the share card |

Done when: the lint rule is switched to error and passes, `DuoButton` is deleted, and a screenshot of every
screen has been looked at by the lead session.

## Wave 3: reach the parent (two agents; needs owner approval first)

This wave changes the schema and the deployment config, so it starts only after the owner approves and a
Neon snapshot of production exists.

| Agent | Delivers |
|---|---|
| 3A Parent account | A child who signs up through `/start` gets a linked parent account by a magic link sent to the collected email; email verification; parent can set the exam date and goal |
| 3B Weekly report | The weekly email scheduled in `vercel.json`; one before/after "proof of learning" pair in it; an unsubscribe link; a readiness change line |

Done when: on the dev database, a test child's parent receives the link, signs in, and gets a report.

## Wave 4: deepen the moat (design round, then four coding agents)

As with the Living Maths boards: one design agent per item first, the owner picks, then coding agents.

| Agent | Delivers |
|---|---|
| 4A Your mistake, replayed | For linear equations, the child's own slip (sign, one-sided operation, bracket) animated beside the right path, built by the existing generator with a deliberate fault and the same truth checks |
| 4B Now you make the move | After a scene, a twin question where the child taps the next move for each line; checked deterministically; no XP at first |
| 4C Living Maths for Grade 4 | The eight boards mapped to Grade 4 chapters, with the same floors, tests and kill switch |
| 4D IPM readiness | Past-paper questions tagged by pattern; coverage and a score band computed from the child's real attempts on the predictor page |

Done when: each item is behind its own flag, passes its truth checks in the unit tests, and has been
played in the local app.

## Order and size

| Wave | Agents | Depends on | Production release |
|---|---|---|---|
| 0 | lead only | nothing | with Wave 1 |
| 1 | 5 | Wave 0 | after owner's "merge" |
| 2 | 4 | Wave 1 merged | after owner's "merge" |
| 3 | 2 | owner approval, snapshot | after owner's "merge" |
| 4 | 4 design + 4 coding | Wave 1 (practice loop) | per item, after owner's "merge" |

Waves 3 and 4 do not depend on Wave 2 and can run beside it.

## Decisions for the owner

| # | Question | Recommendation |
|---|---|---|
| 1 | Remove hearts from practice? | Yes. Keep them only in timed tests, if at all |
| 2 | What does a retry count for? | The first answer alone feeds mastery and XP, as today; the retry is for learning only |
| 3 | WhatsApp number field | Remove until a reminder feature uses it |
| 4 | "Grades 2-9" claim | Say Grades 4-5 now; sort Grades 6 and 7 into chapters as a later content task |
| 5 | Daily AI cap | 30 chat messages and 20 board-coach looks per child per day, adjustable by env |
| 6 | Privacy and Terms text | Owner supplies or approves the text; agents only build the pages |
| 7 | Wave 3 schema and cron changes | Approve when ready; nothing is touched before that |

## Not in this plan

More game mechanics or leagues, live tutoring, scan-and-solve as a headline, full offline mode, Living
Maths beyond Grades 4-5, free-drag manipulatives.
