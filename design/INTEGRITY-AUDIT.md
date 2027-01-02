# Content and code integrity audit (1 Jan 2027, branch `r41-integrity-audit` from `rel-4-1`)

The goal was to find the defects a child would hit before the owner hits them. The method was to read the routes, then check every file a child can be served from.

- **Scripts:** `scripts/audit/content_integrity.py` is the full report (about 15 s). The numbers it produced are in `scripts/audit/data/integrity_summary.json`.
- **CI guard:** `src/lib/__tests__/contentIntegrity.test.ts` holds ratchets that run in CI (17 tests, under 1 s).
- **Also read by hand:** the code of the answer screens (help after a miss) and of every API route (code risk).

**Scope limits.** No database, no running app, no production environment variables.

- The bank sync never deletes rows, and since 2 Jan 2027 it retires database-only rows by default (`BANK_RETIRE_MISSING=off` stops that). When this audit was written it retired them only with `BANK_RETIRE_MISSING=on`, so production could still serve **older database-only rows** that these files do not show.
- Questions created by the app in code are never retired.
- Each count below is of what the repo files would serve.

**How the counts were made**

- **Fixes applied first.** Rows are checked with the fix overlay (`src/data/questionFixes/fixes.json`) already laid on top, because that is what a child sees.
- **Per-option notes.** A note counts only when the `src/lib/kindNote.ts` gate would show it.
- **Grade 5 rows behind flags.** 960 Grade 5 rows are behind flags: 658 `ai_generated` rows (`AI_QUESTIONS_SERVE`) and 302 `ipm_textbook` rows (`AI_TEXTBOOK_SERVE`). Both flags default to off, and I could not see their production values. Counts include these rows unless a column says otherwise.

## 1. Content stores

| Store (files) | Route | Screen | Items per grade G2 / G3 / G4 / G5 / G6 / G7 / G8 / G9 |
|---|---|---|---|
| Question bank `data/bank/grade*/*.json` + fixes + figures (`src/data/questionFigures`, `src/data/questionDiagrams.ts`) | `/api/questions/next`, `/similar`, `/explain`, `/api/mock-tests*`, `/api/diagnostic`, daily (Grades 3–5) | Practice, "Try one like it", mock tests and past papers, results review, daily challenge, diagnostic | 1,490 / 1,606 / 2,074 / 3,591 (960 behind flags) / 3,508 / 2,272 / 1,094 / 1,101 |
| Skill drills `data/skill-drills.json` (2,100 unique questions in 2,900 slots), band from `src/lib/drillBand.ts` | `/api/skill-drills` | Practice → Skill drills, topic page | Unique questions served, band applied: 123 / 277 / 347 / 675 / 851 / 737 / 504 / 225 |
| Daily plan `src/data/dailyChallenge/plan.json` (ids of bank rows) | `/api/daily-challenge-data` | Practice → Daily | Grades 3, 4, 5: 1,294 / 1,565 / 1,341 unique ids (366 days × 8) |
| Daily stored copies `data/daily-challenges.json` | same | same | Grade 2: 1,485 slots; Grade 6: 1,825; Grade 7: 1,825; Grade 8: 1,555; Grade 9: 985 |
| Flashcards `data/concept_flashcards_all_grades.json` | `/api/flashcards*` | Flashcards, topic page | 153 / 131 / 166 / 143 / 129 / 122 / 121 / 121 |
| Concept lessons `data/lessons/*.json` (21 topics × 5 levels × 8 quiz questions = 840), ranges in `src/data/lessonTopics.ts` | `/api/lessons/[slug]` | Learn → Lessons, level quiz | Lessons offered: 3 / 6 / 15 / 21 / 20 / 16 / 11 / 5 |
| "Explain it to me" `src/data/teach/scripts.json` (5,665) | `/api/teach/[questionId]` | Practice | 0 / 0 / 2,074 (100%) / 3,591 (100%) / 0 / 0 / 0 / 0; no scripts without a bank row |
| Living Maths `src/data/livingAvailability*.json` | `/api/teach` + `/learn/living` | Practice lesson, Learn | Grade 4: 977 (only when `LIVING_GRADES` includes 4; default off). Grade 5: 2,135 real + 568 AI + 240 textbook |
| Worked examples `data/worked-examples.json` (212) | `/api/worked-examples` | Learn → Solved examples (Grade 5 topic pages) | 5 / 2 / **0** / 87 / 65 / 1 / 37 / 15 |
| Stories `data/math-stories.json` (30) | `/api/stories` | Learn → Stories | 2 / 5 / 10 / 23 / 25 / 27 / 20 / 11 |
| Strategy bank `data/strategy-bank.json` (35) | `/api/strategies` | Exam tips → Tricks | 3 / 17 / 24 / 34 / 34 / 35 / 35 / 30 |
| Mistake patterns `data/mistake-patterns.json` (50) | `/api/mistake-patterns` | Exam tips → Mistakes | 1 / 18 / 29 / 38 / 41 / 39 / 28 / 14 |
| Hands-on `src/data/handsOn/fractions.json` (3 lessons) | page only | Learn → Hands-on | Grade 4: 3, Grade 5: 3 |
| Concept trainers `data/concept-trainers/*.json` (4) | `/api/concept-trainers/[slug]` | Learn → Concept trainer | Grade 4: fractions-g4 (64 items). Grade 5: fractions-g5 (80) + percent (80). Grade 6: fractions-g6 (79) + percent. Grades 7–9: percent |
| IPM predictor `data/ipm-predictor.json` | `/api/ipm-predictor` | Exam tips → Predictor | Grades 2, 5 and 7 have **no data** (0 years, no focus topics) |
| Concept map `data/concept-map.json`, `dependency-graph.json` | `/api/concept-map` | Learn → Concept map | not content-checked |

## 2. Ranked findings

### Blocker for a child: stuck, misled or given the wrong grade

| # | Finding | Count | Three examples | Fix (maths truth stays deterministic) | Script-safe today? |
|---|---|---|---|---|---|
| B1 | **No worked solution.** The question has 0 real steps once "The answer is C."-only steps are discounted. Served in practice, daily and mock review. | Grade 5: **444**. Of these, 443 are `VAR_G5_vary_*` (`auto_generated_v2`) and 1 is `IPM2020_G5_Q01`; another agent is fixing them. Grade 4: 0. G2: 772, G3: 667, G6: 478, G7: 471, G8: 459, G9: 461 | `VAR_G5_vary_angles_V03`, `VAR_G6_vary_angles_V02`, `EXT_G2_PP_01_001` | Generated variants (`*_vary_*`): emit steps from the same generator template that computed the answer, and check them with `scripts/fixes/check.py`. Past-paper rows: write the steps offline and run them through the same validator | Variants: yes, if the generator template is in the repo (check `scripts/generate-variants.ts`). Past papers: no |
| B2 | **The lesson quiz never explains.** After a miss, Learn → Lessons → level quiz shows only "The answer is {answer}" (`LessonQuiz.tsx:204-213`). The quiz format has no solution field (`types/lesson.ts:43-51`). | **840 of 840** quiz questions, every grade | `fractions:fr-l1-q1`, any `data/lessons/*.json` quiz | Add a `solution` (steps) field written by a script for computed items and checked by a validator. Until then, link a miss to the level's own lesson slide | Partly (computed items only) |
| B3 | **Notes and steps contradict the key.** A wrong option's note says "Well done! Correct!", and the only step says "The correct answer is B" when the key is D. Which is right is **not known**. | Grade 3 bank: **25** (`EXT_G3_MF_2014_004`…). The same questions sit in the stored **Grade 2** daily (25 slots) and in drills (Grade 4: 2, Grade 5: 1) | `EXT_G3_MF_2014_004`, `EXT_G3_MF_2014_005`, `EXT_G3_MF_2016_013` (Grade 4 and 5 drills) | Re-derive the key by script where the maths can be computed, otherwise check by hand. Meanwhile exclude these 25 ids from the daily and the drills with an exclusion list, as `src/data/drillUnverified.ts` does. On results pages (revealed mode) kindNote shows "Well done! Correct!" under a wrong option | Exclusion list: yes. Key: no |
| B4 | **Two options are identical**, so a child can pick the "right" text and be marked as missing | Bank: G2 4, G3 1, G6 1. Stored Grade 2 daily: 1 | `EXT_G2_PP_01_032` (B and D are both "Rs.100×5"; key B), `EXT_G6_FP_2016_007` ('♣' twice), `EXT_G3_MF_2012_008` | Rewrite the option in `fixes.json` (wording only; the key is unchanged), re-run check | Yes for numeric options (pick an unused computed distractor). The symbol ones need a hand edit |
| B5 | **Questions from the grade above in the stored daily challenge** | Grade 2: **500 of 1,485** slots are Grade 3 questions. Grade 8: 500 of 1,555 are Grade 9 (plus 337 Grade 7 and 83 Grade 6). Grade 7: 296 Grade 8 and 318 Grade 6. Grade 9: 345 from below | `EXT_G3_MF_2015_006` in Grade 2, `VAR2_EXT_G9_MF_2024_012_02` in Grade 8, `VAR_EXT_G8_MF_2024_006_02` in Grade 7 | Move Grades 2 and 6–9 onto the bank-built plan (`scripts/daily/build.py`, as Grades 3–5 already are) | Yes |
| B6 | **A practice topic with no question at all**, so the child gets "no more questions" at once | gr3_geometry, gr6_percentages, gr8_quads, gr9_surface, gr9_coordinate (0 each). Near empty: gr3_multiply 3, gr6_integers 5, gr7_triangles 6, gr9_polynomials 7, gr9_number 9, gr8_polynomials 10, gr8_mensuration 10. **No Grade 4 or 5 topic is empty.** | e.g. Grade 6 has 3,146 unsorted rows and none carries a "percentage" label | Relabel `_unsorted` rows to nodes from a reviewed subTopic map (a node label only, never the maths). Hide a node below a floor | Relabel: yes, with a reviewed map |
| B7 | **Picking "Easy" gives nothing.** The Level picker always offers Easy, Medium and Hard (`LevelPicker.tsx`), but some topics have no Easy question served by default | gr5_operations1 Easy (0) and gr5_triangles Easy (0). Thin: gr5_triangles Medium 2, gr5_integers Medium 2, gr5_mixed Easy 2, gr5_divisibility Easy 3. Whole topic with the flags off: gr5_triangles 13, gr5_integers 20, gr5_operations1 21, gr5_decimals 33 | `gr5_operations1`, `gr5_triangles` | Pass per-level counts to the picker (like `src/lib/chapters/counts.ts`) and hide empty levels | Yes (code) |
| B8 | **Mock and past-paper results review has the thinnest help.** No hints, no lesson, no chat (`ResultsView.tsx:219-267`; chat is hidden on `/test/*`). Rows with no steps and no note can be drawn into generated papers (`mockTest.ts:437-443` excludes only ai_generated and ipm_textbook) | Grade 5: 443 eligible rows with no steps and no note. G2: 772, G3: 642, G6: 478, G7: 471, G8: 459, G9: 461 | `VAR_G5_vary_angles_V03`, `VAR_G5_vary_angles_V05`, `VAR_G5_vary_angles_V103` | Exclude rows with no steps from mock pools (one filter), and add hints and "Explain it to me" to the review | Yes (filter) |
| B9 | **Daily challenge, Grade 5: thin help.** It shows no mistake note, no lesson, no Sparky hint and no in-page Sparky button. Some planned questions have no steps | 331 of 1,341 unique Grade 5 ids have no steps (374 of 1,294 in Grade 3). Grade 4: 0 | `VAR_G5_vary_angles_V117`, `VAR_G5_vary_simple_interest_V205`, `VAR_G3_vary_perimeter_area_V369` | Rebuild the plan excluding rows with no steps (`scripts/daily/build.py`). Add the lesson link | Yes (plan rebuild) |

### Should fix

| # | Finding | Count | Examples | Fix | Script-safe? |
|---|---|---|---|---|---|
| S1 | **Only filler hints.** Lines found by frequency analysis, each repeated about 2,800 times: "Check your answer by substituting back." / "Read the question carefully and identify what's being asked." / "Try working step by step." and others | No real hint: G5 1 (`IPM2020_G5_Q01`), G4 0, G2 764, G3 667, G6 478, G7 471, G8 459, G9 461. Drills as served: Grade 4 68, Grade 5 62 (being fixed) | `EXT_G4_FP_2023_035` (drill), `EXT_G3_MF_2014_004` | Hints from the verified steps (first step = hint 2) by script once steps exist | After B1 |
| S2 | **No mistake note a child can read** for any wrong option. Empty, filler ("Not quite!", "Incorrect.") or hidden by kindNote | Grade 5: **806**. That is 444 `VAR_G5_vary_*`, **all 346 Grade 5 past-paper rows** (all four notes empty) and 16 others. Grade 4: 1 (`Q_DH_016`). G2: 800, G3: 747, G6: 969, G7: 749, G8: 478, G9: 490. Drills: Grade 4 97, Grade 5 160 | `EXT_G5_FP_2016_022`, `EXT_G5_FP_2017_037`, `Q_DH_016` | Generated variants: the generator knows how each distractor was made, so it can emit the note. Past papers: write offline, gate through kindNote | Variants: yes. Past papers: no |
| S3 | **Stories can never be checked.** Every "Sparky's challenge" has no answer in the data. "Think about it..." shows a generic line | **30 of 30** stories | `MS_001`, `MS_002`, `MS_003` | Add an `answer` field, computed by a script and validated | Yes (the challenges are short computations) |
| S4 | **The predictor page cites past-paper counts and years.** It says "1,980 questions analysed · 10+ years of data" and "We analysed 10+ years of IPM Mega Finals", and shows year chips such as "2016–2025". This conflicts with the owner's past-paper rule. It is not gated by `PAST_PAPERS_ENABLED`. Grades 2, 5 and 7 show an empty analysis | 1 page (`src/app/(app)/exam-prep/predictor/page.tsx`, reached from Practice → Exam tips) | — | Gate behind `PAST_PAPERS_ENABLED`, or remove the counts and years. Hide grades with no data | Yes (code) |
| S5 | **Telegraphic question text** ("Mother+daughter ages 5yr ago sum=5x. Sum 5yr hence?") | Grade 4: 34 (mostly `g4_mse_final_*`). Grade 5: 1. G2: 69, G3: 104, G6: 101. Drills: Grade 4 13, Grade 5 24 | `EXT_G4_FP_2021_010`, `EXT_G4_FP_2020_037`, `EXT_G5_WS_B6_022` | Rewrite the wording in `fixes.json` (wording only; `check.py`) | No (wording needs writing) |
| S6 | **Drill band lets in much lower grades.** The band rule is "own grade or below, or one above". The owner's "Grade 4 question in a Grade 5 drill" is therefore allowed by design | Grade 5 drills: 97 of 675 from Grade 3 or lower, 386 from Grade 6. Grade 4 drills: 65 of 347 from Grade 2 | `EXT_G2_PP_03_002` in Grade 4/5 drills | **Owner decision:** a floor (e.g. not below G−1) in `inDrillBand` | Yes once decided |
| S7 | **Sparky chat reach and context** (the owner's question) | Reachable from practice (in-page "Ask Sparky"), drills, daily, lessons, concept trainer, topic and Learn pages. **Not reachable** from Living Maths on a phone (`SparkyWidget.tsx:105` hides the button; the lesson has none), mock results, flashcard sessions or `/start`. The question goes to the chat only from practice (with its id), drills, daily and hands-on (text only). The server reloads the question **without** its verified answer or steps (`api/chat/route.ts:75`, `withSolution:false`). Lessons, Learn, Living Maths and topic pages send no context | — | Publish screen context from lessons, Living Maths and topic pages. Send the verified steps after the child has answered. Add an in-lesson "Ask Sparky" | Code |
| S8 | **A failed fetch looks like "no content"** (17 screens). The mock test and results pages silently bounce to `/test` | Stories, strategies, examples, skill-drill list, test history, predictor, concept map, four flashcard modes, warm-up, flashcard session, mock test and results, profile, concept trainer, lesson-completion save, flashcard XP saves | `learn/stories/page.tsx:83-87`, `test/[testId]/page.tsx:96-98`, `practice/skill-drill/page.tsx:155-161` | Use the shared `ErrorScreen`/retry state on each | Code |
| S9 | **Malformed steps silently become `[]`**, so the child sees "no steps" and nothing is logged | 2 helpers used by next, similar, explain, stuck-coach, board coach and the mock review | `src/lib/jsonFields.ts:49-57`, `api/mock-tests/[testId]/route.ts:9-11` | Log on parse failure | Code |

### Minor

| # | Finding | Count | Examples | Note |
|---|---|---|---|---|
| M1 | The last two real steps do not show the keyed answer's value (heuristic) | G4 1, G5 15 (10 behind flags), G3 14, G6 4, G7 137, G8 2. Drills as served: Grade 4 13, Grade 5 11 | `Q_CH09_015`, `EXT_G5_WS_B2_005`, `EXT_G5_FP_2022_021` | Many are expression or symbol answers stated in words: review, do not count as wrong |
| M2 | "Fail/error/wrong" in hints or steps | G5 5, G9 1. Flashcards: 3 | `EXT_G5_WS_B2_020` ("how many failed"), `FC_G5_PCT_007_V2` | Story context, not a verdict on the child. Notes with these words are already hidden by kindNote |
| M3 | Flashcard decks where two cards share a back (Quiz Blitz distractors can repeat) | G2 3, G3 1, G4 6, G5 3, G6 1, G7 2, G9 9 | — | Dedupe or exclude equal backs from distractors |
| M4 | A figure is referred to but none is stored | Bank Grades 4 and 5: 0 under the audit rule. Stored daily: G2 10, G6 5, G7 2, G8 9, G9 5. Drills: 6 | — | `data/question-figures/missing-figure-audit.json` already lists 44 reviewed cases |
| M5 | Worked-example `practiceQuestionIds` point to other grades (Grade 5: 154) or missing ids (60) | 212 examples | `WE_0001->VAR_EXT_G9_MF_2023_001_03` | The field is not rendered today; fix before it is |
| M6 | Server loose ends (all low risk, by design) | 2 unauthenticated read routes. Admin secrets are sent in query strings. 3 secret-gated LLM routes have no rate limit. Several GET routes write to the database. Client IP is read inconsistently | `api/profile/[studentId]/route.ts:9-86` (public profile), `api/student/lookup/route.ts:14-78` (email → children's first names; rate-limited) | See section 5 |

## 3. Dead ends: links that can land on an empty page

- **Grade 4 and 5 topic pages: none.** The existing guard `src/lib/__tests__/topicContentLinks.test.ts` checks that every lesson, drill, story, trick, flashcard, example, hands-on, trainer and Living link opens content for the grade. It passes. The "0 stories" defect for Grade 4 is covered by it: Grade 4 has 10 stories.
- **The Level picker's "Easy"** on gr5_operations1 and gr5_triangles serves nothing (B7).
- **Practice topics with 0 questions** in Grades 3, 6, 8 and 9 (B6). The adaptive picker's fallbacks stay inside the topic pool, so these return "no more questions".
- **The IPM predictor** for Grades 2, 5 and 7 has an empty analysis (S4).
- **Learn → Solved examples for Grade 4** would be empty (0 examples), but no Grade 4 screen links there (guarded).
- **The Learn hub Living Maths card** shows only for `LIVING_GRADES` (default 5): fine.
- **Any content list** whose fetch fails shows "none found" (S8). This is a dead end by failure, not by data.

## 4. Help after a miss, screen by screen (read from the components)

| Screen | What a miss shows | When it is thin or empty | Sparky chat |
|---|---|---|---|
| Practice `/practice/[topicId]` | Kind line, hint 1 and one more go. Then the answer box, the solved solution, "See it move" / "Explain it to me" (lesson) and, under "More help", the note, Sparky's hint, hints 1–3, "Try one like it" and "Ask Sparky" | Steps hidden when empty. On a phone, the help in "More help" is collapsed. Grades 2, 3 and 6–9 have no lessons | In-page buttons. The question id goes to the chat |
| "Try one like it" | Note, hints, steps, lesson | No Sparky hint | Side-panel button |
| Skill drill | Kind line, note popup (only when a note exists), hints, solved solution, right option ticked | No lesson, no Sparky hint. Filler and letter-only items are being fixed | Floating button or rail; question text only |
| Daily challenge | Kind line, hints, steps if any, right option ticked | **No note, no lesson, no Sparky hint, no in-page chat button**. Grade 5: 331 planned questions have no steps | Floating button or rail; text only |
| Lesson quiz | Miss line and "The answer is X" | **Never a solution** (B2) | Floating button; **no context** |
| Hands-on | A worked line, "Why?", "I don't know" (shows the answer), "Ask Sparky" | Complete (built by script) | In-page; text context |
| Concept trainer | Feedback for each choice, retry, hint for each step, solution, "Why it works" | Complete: every step has a hint and every choice has feedback | Floating button; no context |
| Living Maths lesson | Each "choose" ask has an `ifNot` reply | — | **Phone: none**. Tablet and laptop: rail only |
| Mock test (running) | Nothing, by design | — | Hidden |
| Mock and past-paper results | Pick and key marked, note if any, steps if any, "Practise similar" | **No hints, no lesson, no chat** (B8) | Hidden |
| Flashcards | The card back | — | Hidden |
| Diagnostic `/start` | Right option ticked, by design | — | Hidden |

No screen invents a step. When data is empty the placeholders are:
- "There are no written steps for this one yet. Ask Sparky…" (`StepPlayer.tsx:103-114`)
- "Sparky has not made a lesson for this one yet…" (`TeachPlayer.tsx:343-358`)
- the Sparky-hint fallback "Try the hints below, or look at the first step…" (`api/ai/stuck-coach/route.ts:19-20`), which misleads on a question with no steps.

## 5. Code risk scan (evidence only; nothing fixed)

**Auth and validation** (106 routes, every handler classified)

- Every child route uses `getAuthenticatedStudentId()`. Every child POST or PATCH is rate-limited and uses `validateBody` when it reads a body.
- Parent routes check that the parent owns the child.
- No route trusts a studentId supplied by the client. No paid route (LLM, voice, email) lacks auth.
- Low-risk leftovers:
  - the public profile `api/profile/[studentId]` and the email lookup `api/student/lookup` (both by design, both IP-limited);
  - the `AI_GEN_SECRET` LLM routes `admin/generate-grade`, `generate-questions` and `import-textbook`, which have no rate limit and take the secret in the query string;
  - GET routes that write: `admin/audit-difficulty?apply=1`, `admin/redistribute-grade4?apply=1`, `seed`, `fix-subtopics`;
  - IP read straight from `x-forwarded-for` in `profile/[studentId]:15`, `student/lookup:21`, `student/session:16`, `questions/preview/check:11`, `dev/unlock:48`.

**Silent catches.** About 412 catches in API, components, `(app)` and hooks.
- About 300 of them log an error, set a visible state or return an HTTP error.
- About 95 are commented best-effort (storage, audio, analytics).
- About 9 are real swallows on content paths:
  - `test/[testId]/page.tsx:96-98` and `results/page.tsx:45-47`: silent bounce;
  - `api/mock-tests/[testId]/route.ts:9-11` and `lib/jsonFields.ts:49-57`: steps become `[]` with no log;
  - `api/concept-map/route.ts:83-94`;
  - `questions/preview` and `preview/check`: 500 with no log;
  - `api/health`;
  - admin `topic-audit` and `fix-subtopics`.

**Client failure states.** The 17 sites are listed in S8. Handled well: practice, daily, home, Learn index, progress, flashcards index, leaderboard, teach player, chat send.

## 6. Guard tests added (`src/lib/__tests__/contentIntegrity.test.ts`)

Ratchets: a count may go down, never up. Lower the ceiling in the same commit as the fix; `INTEGRITY_PRINT=1` prints today's counts.

- **Bank, per grade 2–9.** Ceilings for questions with no real step, no real hint, no readable mistake note, misleading teaching (a wrong option praised, or a step or hint naming a non-key letter), bad options (key missing, empty or duplicate) and telegraphic text.
- **Skill drills as served** (the real `drillSessionsForGrade`), Grades 4 and 5. Ceilings for no steps, no hint, no note and misleading. No question may come from more than one grade above.
- **Daily plan**, Grades 3–5. Every id exists in the bank and belongs to the grade. Ceilings for ids with no steps.
- **Dead ends.** Topic nodes with no question: at most 5, and none in Grade 4 or 5. Grade 4/5 (topic, level) pairs with no default-served question: at most 2. Lesson quiz questions with no solution: at most 840. Stories with no answer: at most 30.
- The rules match `content_integrity.py`. The bank counts agree exactly between the Python and TypeScript copies.
- No existing test was changed. The full suite: 204 files, 6,139 tests passed; `tsc --noEmit` is clean.

## 7. What this audit could not check

- **Database-only rows** in production, and which rows are retired.
- **The production values** of `AI_QUESTIONS_SERVE`, `AI_TEXTBOOK_SERVE`, `LIVING_GRADES`, `PAST_PAPERS_ENABLED` and `EQUAL_SURFACING`.
- **The real make-up of generated mock papers.**
- **Whether figures, KaTeX and step pictures actually render**, and what the model-backed helpers say at runtime (Sparky's hint, chat).
- **Heuristic checks.** "Last step states the answer", telegraphic text and figure references are heuristics: treat their counts as review lists, not defect counts. The structural counts are exact over the files: no steps, no hint, no note, duplicate or missing options, out-of-grade, empty topics and levels.

## 8. Overall view

1. Grade 4 content is in good shape: every row has steps, a real hint, a readable note and a lesson. Grade 5 is good apart from the 444 generated variants and the 346 past-paper rows with no notes. Grades 2, 3 and 6–9 are thin: 30–50% of rows have no steps, and no lessons exist for them.
2. The defects the owner keeps meeting come from **copy-made side stores** that never received the bank's later fixes: drills, the stored daily copies, lesson quizzes, stories and the predictor. They do not come from the core practice path.
3. Help after a miss is strong in practice and weak everywhere else: the daily challenge, the lesson quiz and the results review. Sparky is blind to every screen but practice, and does not see verified steps even there.
4. Server code is disciplined: auth, rate limits, validation and logging are consistent. The weak layer is client failure states, where a network blip looks like "no content".
5. The fastest wins, all script-safe or small code: exclude rows with no steps from the daily plan and mock pools; move the Grade 2 and 6–9 daily onto the bank; hide empty levels; gate the predictor; put the 25 contradictory Grade 3 rows on an exclusion list. The ratchets now stop any of these classes from growing.
