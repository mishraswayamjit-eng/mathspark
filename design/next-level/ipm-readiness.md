# IPM readiness: design

Wave 4D of `design/NEXT-LEVEL-PLAN.md`. Design only; nothing here is built yet. Written 28 Dec 2026.

One honest, explainable answer to "How ready am I for the IPM exam, and what should I do next?",
shown the same way to the child, the parent and the weekly email.

## 0. What exists today (read from the code)

| Piece | Where | State |
|---|---|---|
| Readiness shown to the child | `readinessScore()` in `src/lib/student/progressView.ts`, used by `progress/page.tsx` and `progress/report/page.tsx` | 60% all-time right answers + 25% streak days out of 7 + 15% topics started. No exam weights, no mock tests, no minimum data. A child with 3 right answers in one topic and a 7-day streak reads 86 |
| Readiness stored by the Brain Engine | `computeExamReadiness()` in `src/lib/brain/engine.ts`, saved in `StudentAnalytics.examReadiness` | A different formula (35% average mastery, 25% coverage, 25% mocks, 15% active days). Also stores `predictedMin` / `predictedMax` "marks out of 40" as score x 40 plus or minus 4, which nothing supports. No screen renders it; it is passed to Home data and to the 5c narration prompt (`src/lib/llm/surface.ts`) |
| Exam date | `Student.examDate`, `examName`, `targetScore`; set on Profile | Used by the Brain's `mock_exam_soon` rule |
| Mock tests | `MockTest` (type quick / half / full / ipm / pyq, score, totalQuestions, timeLimitMs) and `MockTestResponse` (per question: isCorrect, timeTakenMs) | Enough for paper results and pace. Mock answers do not write `Attempt` rows |
| Topic weights | `examWeight` on each node of `src/data/topicTree.ts`; also drives mock blueprints and Brain priorities | Grade 4 weights are hand-set and sum to 1.28; Grade 5 weights are "share of worksheet pages" and sum to 1.00 |
| Past papers | Bank questions with `source` `previous_year_YYYY`, `g4_mse_final_YYYY` (Grade 4, 374 questions) and `g5_final_YYYY` (Grade 5, 346); `isPastPaperSource()` in `src/lib/mockTest.ts` | Offered as timed papers of type `pyq` |
| Paper format | `data/ipm_previous_years_2016_2019.json` metadata: 40 questions, 100 marks, 60 minutes, 2.5 marks each, no negative marking (Std 4, 2016 to 2019). `TEST_CONFIG.ipm` uses 40 questions and 60 minutes for every grade | Not confirmed for Grade 5 or for the coming exam |
| Next action | `rankNextActions()` in `src/lib/brain/nextAction.ts`, shown as "Next up" on Home | Deterministic, unit-tested |

So today there are two readiness numbers that disagree, neither uses the paper's shape, and one
carries a marks prediction with no basis. This design replaces both with one function.

## 1. What "ready" means

**To a child, in one sentence:** "It shows how much of the exam paper you can already do, worked
out from your own answers and your timed papers."

**To a parent:** a score from 0 to 100 that estimates the share of an IPM-style paper the child can
currently do, built from two things only: how well the child knows each topic (weighted by how much
of the paper that topic is) and how the child did on full timed papers. Every input is a count the
parent can see on the same screen.

It is not a predicted mark, rank or chance of selection (section 2).

### 1.1 The model

Scope: the exam topics of the child's grade, meaning topic-tree nodes that are not `extra` and have
`examWeight > 0`. Grades 4 and 5 only; other grades show no readiness card (their weights are
placeholders and they have few or no past papers).

`w_i` is topic i's `examWeight` divided by the sum over the scope, so the weights add up to 1.

**Component A: topics (how much of the paper the child knows).** For each topic, take the child's
latest 20 answers on it (`Attempt` rows, matched to nodes exactly as `computeTopicMastery` does).

```
acc_i   = right answers / answers                     (over the latest 20; 0 if none)
conf_i  = min(1, answers / 10)                        (a topic counts in full after 10 answers)
level_i = 1.0 if at least 5 of those answers were on Medium or Hard questions, else 0.8
fresh_i = 1.0 if last answered within 30 days; falls in a straight line to 0.6 at 90 days; 0.6 after
k_i     = acc_i x conf_i x level_i x fresh_i          (0 to 1: how far this topic is "in the bag")
A       = 100 x sum of ( w_i x k_i )
```

**Component P: papers (doing it for real, against the clock).** Take the child's latest 3 completed
full timed papers from the last 120 days: `MockTest` rows with status `completed` and type `ipm`,
`pyq` or `full` (40 questions or more). For a past paper, only the first sitting of each year
counts, so sitting the same paper again cannot raise the score.

```
P       = 100 x (sum of score) / (sum of totalQuestions)   over the counted papers
papers  = number of counted papers (0 to 3)
```

Unanswered questions are already not right in `score`, so running out of time lowers P. Pace is
shown as a fact (section 3) and is not a separate component.

**The score.**

```
wP    = 0.15 x papers                                  (0, 0.15, 0.30 or 0.45)
raw   = round( (1 - wP) x A + wP x P )
shown = yesterday's shown score moved towards raw by at most 4 points per India-time day
        (the first reading is raw itself)
```

Each timed paper earns the papers component 15 points of weight, up to 45. With no papers the score
is the topics component alone, and the top band is closed (below).

**Not enough yet.** No score and no band until both are true:

- at least 30 answers counted (after the latest-20 limit per topic), and
- topics with 5 or more answers cover at least 25% of the paper (sum of their `w_i`).

Until then the card shows progress towards the first reading, never a 0.

**Bands** (thresholds match today's `readinessNote`, so nothing moves for a child at a boundary):

| Shown score | Band | Child's line |
|---|---|---|
| no reading | Not enough yet | "Answer a few more questions and I can tell you." |
| 0 to 39 | Getting started | "You have begun. A little practice each day does it." |
| 40 to 59 | Building up | "You are building a good base. Keep going!" |
| 60 to 74 | On track | "You are on track. A few topics will take you further." |
| 75 to 89 | Nearly there | "Nearly there. Polish a few topics and try a timed paper." |
| 90 to 100 | Exam ready | "You are ready. Keep it fresh until the big day!" |

"Exam ready" also needs a solid reading (section 2.2). Without one the child stays at "Nearly
there" and the first next step is a timed paper.

A band changes only when the shown score is 2 or more points past the boundary (59 to 61 stays
"Building up"; 62 becomes "On track"), so a child does not flip between two bands day to day.

### 1.2 Worked examples (Grade 5: 21 exam topics, weights sum to 1.00)

**Aanya, new.** 12 answers so far, in Fractions (8) and Decimal Fractions (4). Answers counted: 12
of 30. Topics with 5 or more answers: Fractions only, 14% of the paper, short of 25%. Result: **Not
enough yet**. The card says "12 of 30 answers done" and offers the Brain's next action.

**Meera, mid.** One timed paper: 22 of 40.

| Topic | w | Latest answers | acc | conf | fresh | k | w x k |
|---|---|---|---|---|---|---|---|
| Fractions | 0.14 | 16 of 20 | 0.80 | 1 | 1 | 0.80 | 0.1120 |
| Decimal Fractions | 0.11 | 12 of 20 | 0.60 | 1 | 1 | 0.60 | 0.0660 |
| Percentage & Money | 0.09 | 6 of 8 | 0.75 | 0.8 | 1 | 0.60 | 0.0540 |
| Numbers & Place Value | 0.06 | 14 of 20, 60 days ago | 0.70 | 1 | 0.8 | 0.56 | 0.0336 |
| Equations | 0.05 | 18 of 20 | 0.90 | 1 | 1 | 0.90 | 0.0450 |
| Square Numbers & Roots | 0.05 | 9 of 12 | 0.75 | 1 | 1 | 0.75 | 0.0375 |
| Area & Perimeter | 0.05 | 3 of 4 | 0.75 | 0.4 | 1 | 0.30 | 0.0150 |
| HCF & LCM | 0.04 | 5 of 10 | 0.50 | 1 | 1 | 0.50 | 0.0200 |
| Algebraic Expressions | 0.04 | 7 of 10 | 0.70 | 1 | 1 | 0.70 | 0.0280 |
| 12 other topics | 0.37 | none | | | | 0 | 0 |

(level is 1.0 throughout.) A = 100 x 0.4111 = 41.1. P = 100 x 22 / 40 = 55. One paper, so wP = 0.15.
raw = 0.85 x 41.1 + 0.15 x 55 = 34.9 + 8.3 = **43, "Building up"**. Topics with 10 or more answers
cover 49% of the paper, so it is an early reading.

**Kabir, strong.** 19 of 21 topics with 10 or more answers (95% of the paper), weighted k averaging
0.86 on them; Simple Interest (0.03) and Ratio, Proportion & Variation (0.02) untouched. Last three
papers 33, 35 and 34 of 40.
A = 100 x 0.86 x 0.95 = 81.7. P = 100 x 102 / 120 = 85. wP = 0.45.
raw = 0.55 x 81.7 + 0.45 x 85 = 44.9 + 38.3 = **83, "Nearly there"**, a solid reading. His two
untouched topics are the top of his list.

**A first paper that goes badly.** A = 70 with no papers reads 70. A first paper of 16 of 40 gives
raw = 0.85 x 70 + 0.15 x 40 = 66. The score moves 4, not 30, and the paper's result is shown beside
it in kind words.

## 2. Honesty rules

### 2.1 What it must never claim

- **No predicted marks, rank, percentile, medal or "chance of selection".** The app holds no data on
  other candidates, on cut-offs, or on how practice here maps to marks in the hall. `predictedMin` /
  `predictedMax` are removed from the stored result.
- **Observed paper results may be shown as what they are:** "Last three timed papers: 33, 35, 34 out
  of 40." Never converted to marks out of 100 until the owner confirms the marking scheme, and
  never called a prediction.
- **No "you will pass" and no guarantee.** The top band says "ready", the footnote says what it is
  based on.
- **A model never produces or adjusts any of these numbers.** The 5c narration and the email
  narrative may be given the band, the facts and the three next steps to put into words. When there
  is no reading they are told so and must not describe readiness at all.
- **Topic weights are the app's estimate** of the paper's make-up, and the parent view says so until
  the owner confirms them (section 7).

Footnote, shown wherever a score appears to a parent: "This is a guide based on practice in
Socratic. It is not a predicted mark or rank."

### 2.2 Confidence wording (parent view and email; the child sees only the gate on the top band)

`covered` = sum of `w_i` over topics with 10 or more answers.

| Reading | Rule | Words |
|---|---|---|
| Early reading | covered under 50%, or no timed paper | "Early reading: it will firm up with more topics and a timed paper." |
| Fair reading | covered 50% or more, and 1 or more papers | "Fair reading." |
| Solid reading | covered 80% or more, and 2 or more papers | "Solid reading." |

### 2.3 Not discouraging a child

- Words and a five-step meter, not a red score. The meter is always `bg-action` (indigo). No band
  uses `retry` red. The lowest band is "Getting started", in `ink-muted` on `soft`.
- "Not enough yet" is a to-do with a progress count, not a zero.
- Every state ends with something to do, and the reasons are about the paper ("This is 14% of the
  paper"), never about the child.
- A lower score is never announced to the child. The child's card has no "down" arrow or change
  line; if the band drops, the line reads "A quick refresh will bring this back up." The parent
  view and the email do state a fall, with its cause.
- In the last 7 days before the exam the list offers refreshers and at most one timed paper, and no
  brand-new topic unless nothing else is left.
- Copy never uses Wrong, Incorrect, Failed or Error.

### 2.4 Stability

- Latest-20 window per topic and latest-3 papers: one session changes a slice, not the whole.
- `conf` grows over 10 answers, so one lucky answer on a new topic counts for a tenth.
- Each paper earns 15 points of weight, so a first paper cannot swing the score far.
- The shown score moves at most 4 points per India-time day; bands have a 2-point margin.
- Forgetting is gentle: nothing fades for 30 days, and never below 60% of what was earned.
- Streaks and days active are not in the score. They are habits, shown elsewhere; today a broken
  streak drops readiness by up to 25 points, which is the largest swing in the current formula.

## 3. What people see

### 3.1 Child: readiness card on Progress (replaces section 5 "How ready am I for the exam?")

```
+------------------------------------------+   390 px wide, 16 px side padding
| How ready am I for the IPM?              |   SectionTitle
|                                          |
|  [ On track ]              42 days to go |   band chip (soft)    countdown (caption)
|  [####][####][####][    ][    ]          |   five-step ui-meter, bg-action
|  You are on track. A few topics will     |   text-label, ink
|  take you further.                       |
|                                          |
|  What moves it most                      |   text-caption, ink-muted
| +--------------------------------------+ |
| | 1  Decimal Fractions                >| |   ListRow, 56 px, whole row is the link
| |    A big part of the paper. A little | |
| |    practice here helps a lot.        | |
| +--------------------------------------+ |
| | 2  Profit & Loss                    >| |
| |    This is on the paper and you have | |
| |    not tried it yet.                 | |
| +--------------------------------------+ |
| | 3  Try a timed paper                >| |
| |    A timed paper shows how it all    | |
| |    fits together.                    | |
| +--------------------------------------+ |
|                                          |
|  How is this worked out?              v  |   disclosure, 48 px
+------------------------------------------+
```

Opened, "How is this worked out?" shows three facts and one sentence:

```
|  Paper covered         14 of 21 topics   |
|  Right answers lately  7 out of 10       |
|  Timed papers          2 done            |
|  Your last paper: 31 of 40 answered in   |
|  time.                                   |
|  It shows how much of the exam paper you |
|  can already do, worked out from your    |
|  own answers and your timed papers.      |
```

"Paper covered" counts topics with 10 or more answers. "Right answers lately" is the plain share
over the answers counted in component A, as "N out of 10".

States:

- **Not enough yet:** chip "Not enough yet", an empty meter, "Answer a few more questions and I can
  tell you. 12 of 30 done.", then the Brain's first action as a single row. No list of three.
- **No exam date:** in place of the countdown, a link "Add your exam date" to the parent section of
  Profile.
- **Exam day:** "Today is the day. You have got this!" **After it (14 days):** "Hope the exam went
  well!", then the countdown is hidden until a new date is set.
- **Top band closed for lack of papers:** "Nearly there. One more timed paper will tell us."

Reason lines for a step, chosen by which factor of `k_i` is holding the topic back (first that applies):

| Case | Line |
|---|---|
| No answers yet | "This is on the paper and you have not tried it yet." |
| fresh under 1 | "You knew this well. A quick refresh keeps it." |
| conf under 1 | "A few more answers and this one counts in full." |
| level 0.8 | "Try some trickier ones here." |
| acc under 0.75 | "A big part of the paper. A little practice here helps a lot." |
| otherwise | "Nearly perfect. A little polish finishes it." |
| Timed paper | "A timed paper shows how it all fits together." |

When the Brain has a specific action for that topic (a lesson after misses, a drill), its own title
and reason are used instead (section 5).

### 3.2 Child: Home

One compact row under "Next up", not a second hero (Home keeps one `ui-card-pop`):

```
+------------------------------------------+
| IPM readiness   [ On track ]   42 days  >|   ListRow to /progress#readiness, 56 px
+------------------------------------------+
```

"Not enough yet" shows "IPM readiness   12 of 30 answers". Hidden when the grade has no readiness.
Home shows no separate list: "Next up" is already the first step (section 5).

### 3.3 Child's shareable report (`progress/report`)

The same band, meter and three facts as the card, no list, plus the footnote from 2.1.

### 3.4 Parent portal (`parent/[studentId]`)

```
+------------------------------------------+
| IPM readiness                            |
|  On track    63 out of 100               |   band + the shown score
|  Up 4 since last week. Fair reading.     |
|  Exam in 42 days (8 Feb 2027)            |
|                                          |
|  What it is based on                     |
|  Topics   58   14 of 21 topics with 10+  |   component A
|                answers, 71% of the paper |
|  Papers   74   2 timed papers: 28, 31    |   component P, observed results
|                of 40                     |
|  Pace          31 of 40 answered in time |   latest paper; median 82 s a question
|                                          |
|  What would move it most                 |
|  1 Decimal Fractions (11% of the paper), |
|    6 in 10 right lately: up to +4        |
|  2 Profit & Loss (5%), not started:      |
|    up to +4                              |
|  3 A third timed paper                   |
|                                          |
|  How this is worked out               v  |   the formula in words, and the topic table
|  This is a guide based on practice in    |
|  Socratic. It is not a predicted mark    |
|  or rank.                                |
+------------------------------------------+
```

"Up to +N" is the step's `gain` (section 5), rounded, shown to parents only. The disclosure lists
every exam topic with its weight, answers counted, share right and last-practised date, so a parent
can check the score by hand. Pace reads `MockTestResponse.timeTakenMs` and is left out when the
latest paper holds no timings.

### 3.5 Weekly email (one line, plus the change)

Placed directly under the greeting, before the topic lists:

- Reading, changed: "IPM readiness: On track (63 out of 100), up 4 since last week. Based on 14 of
  21 topics and 2 timed papers."
- Change under 2 points: "... about the same as last week."
- Lower: "IPM readiness: Building up (55 out of 100), 3 lower than last week, mostly because
  Fractions has not been practised for a month."
  The cause is the topic or component with the largest negative change, picked by code.
- First reading: "IPM readiness: Building up (43 out of 100). This is the first reading."
- No reading: "IPM readiness: not enough practice yet for a fair reading (12 of 30 answers)."
- Exam date within 30 days adds: "The exam is in 18 days."

## 4. Data

### 4.1 What is already stored and suffices

| Need | Source |
|---|---|
| Answers per topic, right or not, when | `Attempt` joined to `Question` (`nodeId`, `topicId`, `subTopic`, `difficulty`) |
| Difficulty of each answer (for `level`) | `Question.difficulty` |
| Full timed papers and results | `MockTest` (type, status, score, totalQuestions, completedAt) |
| Which past paper a `pyq` test was | `source` of its `MockTestResponse` questions (`...YYYY`) |
| Pace | `MockTestResponse.timeTakenMs`, `selectedAnswer`; `MockTest.timeLimitMs` |
| Exam date | `Student.examDate` |
| Topic weights and scope | `src/data/topicTree.ts` (`examWeight`, `extra`) |
| Previous shown score, weekly history | inside the existing `StudentAnalytics.examReadiness` Json |

### 4.2 Schema changes

**None.** `StudentAnalytics.examReadiness` is already an untyped Json column; its content changes shape:

```ts
interface ReadinessResult {
  v: 2;
  state: 'not_enough' | 'reading';
  raw: number | null;            // 0-100
  shown: number | null;          // damped; what every screen displays
  shownDay: string | null;       // India-time YYYY-MM-DD of the last change to `shown`
  band: 'getting_started' | 'building_up' | 'on_track' | 'nearly_there' | 'exam_ready' | null;
  confidence: 'early' | 'fair' | 'solid' | null;
  components: { topics: number; papers: number | null; papersWeight: number };
  facts: { answersCounted: number; answersNeeded: 30; topicsCovered: number; topicsTotal: number;
           coveredWeight: number; rightOutOfTen: number; papers: number[]; paperSize: number;
           lastPaperAnswered: number | null; medianSecondsPerQuestion: number | null };
  topics: Array<{ nodeId: string; w: number; n: number; acc: number; k: number; lastDay: string | null }>;
  moves: ReadinessMove[];        // section 5, up to 3
  daysUntilExam: number | null;
  weekly: Array<{ week: string; shown: number; band: string }>;  // one per India-time week, latest 8
}
```

A stored row without `v: 2` is treated as stale and recomputed. No new data about the child is
collected: everything is derived from answers already held.

### 4.3 Where it is computed

- `src/lib/readiness/model.ts`: pure. `computeReadiness(input, previous, today)` takes plain data
  (per-topic answer lists, counted papers, weights, exam date, the previous stored result) and
  returns `ReadinessResult`. No database, no clock: `today` is passed in.
- `src/lib/readiness/load.ts`: gathers the input for one child. Reuses the attempt rows
  `computeTopicMastery` already reads (add `difficulty` to its select and hand the rows on), plus
  one query for the latest full papers with their responses (at most 3 x 50 rows).
- Called from `recomputeStudentAnalytics` in place of `computeExamReadiness`. `computeExamReadiness`,
  `readinessScore` and `readinessNote` are deleted, so there is one formula.
- Copy (band names, lines, reasons) lives in `src/lib/readiness/copy.ts`, pure, so the unit tests
  can ban the forbidden words.

### 4.4 Caching and cost

- Stored with the rest of the Brain Engine output; read by Home, Progress, the parent route and the
  email from that one row. Home's existing staleness check (`lastComputedAt` against the newest
  answer) covers it.
- The weekly job recomputes each child (narration skipped) before reading, so the fade for a quiet
  week is included and the `weekly` entry exists.
- Cost: one extra small query per recompute, no model call, no new infrastructure.
- Kill switch `IPM_READINESS=off`: the card, the Home row, the parent card and the email line are
  hidden. There is no fallback to the old formula.

## 5. Staying in step with the Brain Engine

Two rules, both enforced by unit tests.

**Rule 1: one list, and the Brain leads it.** The readiness list is not a second recommender.

```
gain_i = 100 x (1 - wP) x w_i x (1 - k_i)        points the score can still gain from topic i
```

1. Take `rankNextActions()` output (the same call Home uses, same input).
2. Step 1 is the Brain's first action, whatever it is, so "Next up" on Home and step 1 on Progress
   are always the same thing.
3. Steps 2 and 3 are the exam topics with the highest `gain`, skipping any topic already listed.
   Ties break on exam weight, then node id, as the Brain's do.
4. For each chosen topic, if the Brain's list holds an action for that node, its `href`, title and
   reason are used (a lesson after three misses stays a lesson). Otherwise the link is the Brain's
   own `practiceHref` for the node and the reason comes from the table in 3.1.
5. A timed paper takes the last slot when the Brain's own conditions hold (it already offers
   `mock_exam_soon` or `mock_coverage`), or when the score is 75 or more and the top band is closed
   for lack of papers. Never while a mock is in progress: then, as in the Brain, nothing is listed.
6. In the last 7 days before the exam, untouched topics are dropped from steps 2 and 3 unless
   nothing else is left.

Each move is `{ nodeId?, title, reason, href, gain | null, fromRuleId }`, so it is clear which came
from a Brain rule.

**Rule 2 (later phase): one ordering.** Today `computeTopicPriorities` ranks by
`0.30 x weight + 0.35 x gap + 0.15 x staleness + 0.20 x focus`, a sum; readiness gain is a product
of weight and gap. They mostly agree but can differ (a small topic with a big gap against a big
topic with a small gap). Phase 5 makes the Brain's priority `gain` plus the focus bonus, so
`continue_top` and `new_start` pick the highest-gain topic too. It changes what children are
offered, so it ships separately, with before-and-after lists for sample children.

Also: both use the same scope (exam topics before extra topics, already the rule in
`orderPriorities`), the same node matching, and the Brain's exported thresholds (`EXAM_SOON_DAYS`,
`COVERAGE_FOR_MOCK`) rather than copies.

Tests for the contract: for a set of fixture children, `moves[0]` equals `rankNextActions()[0]`; no
move links to a different place than the Brain's action for the same node; no moves while a mock is
in progress.

## 6. Build plan

Each phase is one coding agent, on its own branch, with `npx tsc --noEmit` and `npx vitest run`.

| Phase | What | Files | Tests |
|---|---|---|---|
| 1 Model | Pure function, copy, types | new `src/lib/readiness/model.ts`, `copy.ts`, `types.ts` | `src/lib/__tests__/readiness.test.ts`: the three worked examples to the point; not-enough gates; papers weight 0 to 3; first-sitting rule; fade at 30, 60, 90 days; 4-point daily limit; band margin; top band closed without a solid reading; weights normalised for Grade 4 (1.28) and Grade 5; extra topics ignored; copy holds none of the forbidden words |
| 2 Wiring | Loader, recompute, removal of the two old formulas, narration input | new `src/lib/readiness/load.ts`; edit `brain/engine.ts`, `brain/recompute.ts`, `student/homeData.ts`, `student/progressView.ts`, `llm/surface.ts`; update `progressView.test.ts`, `extraTopics.test.ts` | loader unit test over fixture rows; stale `v` recomputes; narration gets no score when `not_enough` |
| 3 Child screens | Readiness card, Home row, report | new `src/components/readiness/ReadinessCard.tsx`, `src/lib/readiness/moves.ts`; edit `progress/page.tsx`, `progress/report/page.tsx`, `home/page.tsx` | contract tests of section 5; lead session plays the four states at 390 px |
| 4 Parent | Portal card, email line, weekly entries | edit `api/parent/report/[studentId]/route.ts`, `parent/[studentId]/page.tsx`, `lib/emailReport.ts`, `api/reports/weekly/route.ts` | email line for each of the five cases; the cause picked for a fall |
| 5 Later | Brain priority from `gain` (Rule 2); weights measured from past papers; the predictor page rebuilt on the same weights | `brain/engine.ts`, a script under `scripts/`, `exam-prep/predictor/page.tsx` | before-and-after next-action lists |

**First release:** phases 1 to 3, Grades 4 and 5, behind `IPM_READINESS`. The child sees a band and
steps; the parent card and email line follow in phase 4, which needs Wave 3B to schedule the email.

Order: 1, then 2, then 3 and 4 side by side (disjoint files). Phase 3 touches `progress/*` and
`home/page.tsx`, so it must not run while another agent owns those files.

**Risks**

| Risk | What to do |
|---|---|
| Topic weights are not measured from real papers (Grade 4 hand-set, Grade 5 from worksheet pages) | Parent view says "our estimate"; owner decision 2; phase 5 measures them from the 720 past-paper questions already filed by node |
| `data/ipm-predictor.json` is weak evidence (a fifth of questions are "Other"; Grade 5 has "years analysed: 0"; the insight lines are unsourced) and the predictor page presents it firmly | Not used by readiness. Flag to owner; rebuild or soften that page in phase 5 |
| Difficulty labels drive `level` and may be uneven across sources | `level` only scales by 0.8; drop it (set to 1) if a bank audit shows the labels are unreliable |
| Old attempts hold `timeTakenMs` 0; pace could mislead | Pace reads mock responses only and is omitted when timings are absent |
| A child who changed grade has papers from the old grade | Count a paper only if most of its questions belong to the current grade's topics |
| Day boundaries: the engine uses server time for "days until exam" | Readiness takes an India-time `today`, as `dailyCaps.ts` does |
| Retries: if a retry is ever stored as its own `Attempt`, it would inflate `acc` | Phase 2 confirms `/api/attempts` stores first answers only (owner decision 2 of the plan) and excludes `isBonusQuestion` rows if needed |
| A child fixes on the label | No number for the child (decision 1), no falls announced, always a next step |
| The stored Json is read by old code during rollout | `v: 2` check; old readers already tolerate a missing shape through `safeJson` |

## 7. Owner decisions

| # | Question | Recommendation |
|---|---|---|
| 1 | Does the child see the number, or only the band? | **Band and five-step meter for the child; the number for the parent** (portal, email, and the report the child shares). A number invites a ten-year-old to read 43 as a mark. Today the child sees "N out of 100", so this is a visible change |
| 2 | Exam facts the repo cannot confirm | Please confirm, per grade: (a) 40 questions, 60 minutes, 100 marks at 2.5 each, no negative marking, held in the repo for Std 4 for 2016 to 2019 only; (b) the same for Grade 5; (c) which stage the child is preparing for (the data names both "M.S.E. Final" and "Mega Final") and its usual date; (d) whether to keep the current topic weights or replace them with shares measured from the past papers in the bank, which would also change mock-test blueprints. Until (a) and (b) are confirmed, results stay "out of 40" and are never turned into marks |
| 3 | May a parent ever see an estimated marks range? | **Not in this release.** Revisit only after there is evidence: children's real exam results set beside their readiness, which needs a new, consented data item. Until then, observed timed-paper results only |
| 4 | Remove streak from readiness | **Yes** (already in this design). It stays on Home and Progress as a habit |
