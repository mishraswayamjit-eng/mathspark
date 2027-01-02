# Grade 5: how exam-like is the bank? (Jan 2027)

The owner asked for this review. The feedback was: "Easy Grade 5 feels like Grade 3 or 4. Is the bank in sync with what is
served? Make it more exam-like."

**Short answer.** The bank and what practice serves are in sync, with one exception: rows that exist only in the
database (section 1). The real problem is the Easy level. Half of Grade 5 Easy questions take one step. The real
Grade 5 paper has almost no one-step questions, and every child starts on Easy (Warm-up). Medium and Hard are close
to the paper. Some topics have too few of them for daily mocks (section 5).

Everything in this document was measured from files. Nothing was checked against a database. To re-run it:
- `python scripts/audit/g5_level_check.py [--write]`
- `python scripts/audit/g5_serving_sync.py [--db <export.json>]`
- `python scripts/fixes/g5_below_grade.py size`

## 1. What practice serves a Grade 5 child

| Step | Where | What it does |
|---|---|---|
| Bank to database | `scripts/bank/sync.mjs:213-235`, `:332` | Each bank row is written by id. A changed row is rewritten in full, and its `nodeId` is set and `retired` is cleared. Rows are never deleted. |
| Rows only in the database | `sync.mjs:167`, `:294`, `:348` | Retired by default since Release 4.1a (`BANK_RETIRE_MISSING=off` stops it). The build stops if that would retire more than 20% of rows, unless `--force-retire` is given. |
| Difficulty and node | `scripts/bank/bankRows.mjs:148`, `:167` | Both come from the bank, so served labels match the bank after every production deploy. |
| Topic ladder pool | `src/lib/adaptive.ts:456-473` | A row joins the pool when its `nodeId` is the topic's node; or when it has no node and its subTopic label contains the topic key; or by id prefix. Then `USABLE_QUESTION_FILTER` and `aiSourceFilter()` apply. |
| Ladder level | `src/lib/practice/ladder.ts:158`, `:59` | Warm-up = Easy, Build = Medium, Challenge = Hard, Exam = real-paper sources. A child starts at Warm-up. |
| Other paths | `adaptive.ts:212-225` (label match), `:393` (whole grade), `/api/questions/next` route | The route accepts any topicId. It does not check the child's grade. |
| Rows written outside the bank | `src/lib/llm/persistAuthored.ts:27` | Admin generate and import routes write `grade5` rows with no node. They match only by label. |

**Bank rows: in sync.** All 3,336 Grade 5 bank rows are in the `grade5` pool and have a node. No other grade's bank
reaches Grade 5 practice through normal links.

**Rows that exist only in the database: not in sync (cannot be confirmed without a database).** Git history and the
16 Nov export show 544 Grade 5 rows that may still be in production:

| Rows | Source | Served? |
|---|---|---|
| 195 removed from the bank on 17 Nov | `ai_generated` | Only with `AI_QUESTIONS_SERVE` |
| 142 / 94 | `ai_generated` / `ipm_textbook` | Only with their own switches |
| 74 | `mega_final` | No: the options are empty, so the rows are unusable |
| **39** | **`official_ipm_2020` (`IPM2020_G5_Q*`)** | **Yes, always.** |

The 39 `IPM2020_G5_Q*` rows are the serious finding:
- Most are labelled Easy.
- Their labels file them under the wrong topics. For example, "Percentages & Interest" matches Simple Interest.
- About 25 of them have a wrong answer key, judged against the bank's `g5_final_2020` copies. Examples:
  - Q03 is keyed Rs.110; the answer is Rs.125.
  - Q09 is keyed Rs.960; the answer is Rs.300.
  - Q29 is keyed HCF 18; the answer is 27.
  - Q34 is keyed Rs.480; the answer is Rs.500.
  - Q40 is keyed 18; the answer is 36 km/hr.

**Fix (needs the owner).** Set `BANK_RETIRE_MISSING=on` for one deploy. The risk is that the March seed left about
4,100 other rows that exist only in the database, mostly Grade 4 and `ch*` rows. If retiring them passes the 20% guard,
the build fails. Before switching it on, read the last production build log line "only in the database: … already
retired · … live". The narrower alternative is a one-off retire of `id LIKE 'IPM2020_G5_%'`, run by the owner.

## 2. Level against the real paper

Medians over all Grade 5 topics. REAL means the 346 questions from the Grade 5 papers. Each bank question was rated
twice (Nov 2026 rating, rubric `RATER-BRIEF-G5`).

| | Steps | One-step | Trap | Insight | Est. seconds |
|---|---|---|---|---|---|
| Real paper | 3 | 1% | ~35% | 31% | ~135 |
| Bank Easy | 1.5 | 50% | ~2% | 0% | ~60 |
| Bank Medium | 2.5 | 0% | ~35% | 6% | ~115 |
| Bank Hard | 4 | 0% | ~55% | 37% | ~190 |

Three points follow:
- Real Grade 5 questions sit between bank Medium and bank Hard.
- The bank's Easy is a level the paper does not have. That is what the owner saw.
- The topics with the most one-step Easy questions:

  | Topic | One-step share of Easy |
  |---|---|
  | angles | 92% |
  | squares | 76% |
  | fractions | 74% |
  | sequences | 66% |
  | hcflcm | 65% |
  | placevalue | 63% |

The full per-topic table is section 1 of `g5_level_check.py`.

**The three lists** (`design/g5-level/`, written at commit c0c88ca7, before the relabel):

| List | Count | Rule |
|---|---|---|
| `retire.json`: below grade | 526 | A1: a copy of a Grade 3 or 4 question. A2: both raters counted one step, on a Grade 3 or 4 template. A3: one step, all numbers at most 100, at most 12 words. By label: Easy 520, Medium 6. |
| `relabel.json` | 92 | U1, Easy to Medium: both raters counted 3 or more steps, or both saw a trap, or both saw an insight. **12 applied** (commit bd2fe682). U2, Medium to Hard, and D2, Medium to Easy, are proposed only. |
| `ok.json` | 2,372 | No rule fired. |

## 3. Below-grade questions: move to Grade 4 or retire

**Applied on 2 Jan 2027 (Release 4.1b, branch rel-4-1).** Re-planned on the merged bank (with the G5B_ and G5C_
questions): 526 below grade. **169 moved** to Grade 4, **279 retired**, **54 left for a human look**, and **24 kept**
(action `keep`): they were decided retire, but skill-drill copies use them, and withholding them took away whole drill
sessions (Grade 5 factors_multiples and fractions_decimals L2, two Grade 4 sessions), which the topic pages link to. Two moves
(`VAR2_EXT_G5_WS_B6_003_03`, `VAR2_EXT_G5_WS_B6_006_03`) were changed to retirements: each had the same text as another
moved question (`VAR_G5_vary_perimeter_area_V23`, `_V437`), which moved instead. The Living blocker below is fixed:
the moved ids are in `src/data/movedToGrade4.json`, written by the script, and `isGrade4Question` and
`isGrade4Reader` consult it (`src/lib/living/movedToGrade4.ts`); the two invariant tests allow exactly that list.
A move also takes the question's fix entry out (fixes are Grade 5 only; each was already written into the row).
No Grade 5 topic lost a whole level and every timed set kept its pool; Easy is now thin in angles (3), sequences (3),
counting (3) and squares (8). The tables below are the first sizing (Dec 2026), kept for the record.


`scripts/fixes/g5_below_grade.py` holds the decisions in `scripts/fixes/g5_below_grade.json`:
- **Move 185** to a Grade 4 node. The difficulty label is kept: the rubric is the same in both grades.
- **Retire 287.** 279 are near-duplicates of Grade 4 questions, or go over the cap of 10 per Grade 4 template. 8 have
  no Grade 4 home (speed, interest, profit and loss, integers).
- **Needs a human look: 54.** Their ids are named in tests, in Living logic or dev pages, or in authoring scripts.

| Topic | Now E/M/H | Below | Move | Dup | No home | Look | After E/M/H | Moves to |
|---|---|---|---|---|---|---|---|---|
| placevalue | 93/100/15 | 56 | 37 | 17 | 0 | 2 | 39/100/15 | gr4_numbers |
| squares | 45/90/15 | 25 | 17 | 0 | 0 | 8 | 28/90/15 | gr4_squares |
| hcflcm | 156/75/13 | 104 | 0 | 101 | 0 | 3 | 56/74/13 | - |
| fractions | 160/98/16 | 120 | 10 | 93 | 0 | 17 | 58/97/16 | gr4_fractions |
| sequences | 35/46/15 | 20 | 13 | 1 | 0 | 6 | 21/46/15 | gr4_sequences |
| percentage | 147/49/16 | 48 | 40 | 0 | 6 | 2 | 101/49/16 | gr4_operations |
| angles | 89/32/18 | 77 | 15 | 58 | 0 | 4 | 17/31/18 | gr4_angles |
| area | 89/45/25 | 49 | 38 | 8 | 0 | 3 | 46/42/25 | gr4_quads 33, gr4_triangles 5 |
| measurement | 24/37/18 | 6 | 4 | 0 | 0 | 2 | 20/37/18 | gr4_units |
| equations | 183/82/21 | 5 | 3 | 0 | 0 | 2 | 180/82/21 | gr4_equations |
| variation | 15/54/17 | 4 | 3 | 0 | 0 | 1 | **12**/54/17 | gr4_ratio |
| counting | 6/67/16 | 3 | 3 | 0 | 0 | 0 | **3**/67/16 | gr4_counting |
| algebra | 53/28/9 | 2 | 2 | 0 | 0 | 0 | 51/28/9 | gr4_algebra |
| speed | 13/10/32 | 2 | 0 | 0 | 2 | 0 | **11/10**/32 | - |
| bodmas, operations1, divisibility | | 5 | 0 | 1 | 0 | 4 | unchanged | - |
| **Total** | | **526** | **185** | **279** | **8** | **54** | | |

**Floors assumed.** Practice needs at least 15 questions per level for a session without repeats. The Daily Challenge
needs at least 3 Easy questions per topic.
- The moves and retirements create **no new breach** except variation Easy (15 to 12).
- These topics are already below 15 Easy today: operations1, operations2, divisibility, integers, decimals,
  profitloss, speed, triangles, counting and mixed.
- Triangles and operations1 already have 0 Easy questions in the Daily Challenge.

### How a move has to be done, and why it is not applied

| Question | Answer |
|---|---|
| What sets a question's grade | The row's `topicId` pool (`grade5`, or `ch*` and `grade4`) and its `nodeId`. **Living Maths also reads the grade from the id:** `GRADE4_ID` in `src/lib/living/expr/grade4.ts:16` and `NAMES_GRADE_5` in `src/lib/living/geometry/fromLessonG4.ts:220`. |
| Same id, new grade or node | Sync rewrites the row in place (`sync.mjs:234`). Past answers stay attached. Nothing is deleted. |
| Difficulty in Grade 4 terms | The label is kept. The rubric is the same, and a one-step question with no trap is Easy in either grade. |
| Lessons and notes that say "Grade 5" | Checked by the script on text, hints, steps, notes and lessons. Any hit goes to "look". |
| Other things that key off the id | Narration parts move from `data/question-speech/parts/` to `parts-g4/<node>.json`, done by the script. Lessons, figures and fixes are checked. The Daily Challenge plan is rebuilt with `scripts/daily/build.py`. Mocks draw by node, so nothing to do. 15 moved ids are in `data/skill-drills.json`. Living census and availability pins need re-measuring. |

**Blocker.** When the moves were applied on the branch, `livingExprG4.test.ts` and `livingGeometryG4.test.ts`
failed. Both check that "every Grade 5 bank id names Grade 5 and no Grade 4 id does". Every moved id contains `G5`:
- Living would treat a moved row as Grade 5.
- The Grade 4 readers would refuse it.

The fix is in serving code, which is out of scope for this task:
- Add one shared set of ids moved to Grade 4 (data file).
- Have `isGrade4Question` and `isGrade4Reader` consult it.
- Change the two invariant tests to allow exactly that set.

The moves were undone. Re-apply them with `python scripts/fixes/g5_below_grade.py apply move --write`, and reverse
them with `undo move --write`. The round trip was checked byte-identical.

**Retiring: prerequisites.** On the branch, the retirements failed 32 tests in 24 files:
- 21 retired ids are still used by skill-drill copies (`drillBank`).
- `publicBankCounts.json` changes (seo `bankFacts`).
- About 11 Living snapshot and served-set guards, `livingAvailability.json`, and about 9 Living coverage and census
  pins that follow `G5-CENSUS.md`.

Every one of these is a pin that has to be re-measured. None is a real failure.

Retiring also does nothing in production unless `BANK_RETIRE_MISSING=on` (section 1). The retirements were undone. Use
`apply retire --write` and `undo retire --write`.

## 4. Question types the bank under-serves

For each type: how many questions in the real Grade 5 papers are of that type, and how many bank Medium and Hard
questions in the same topic are like them (TF-IDF cosine of at least 0.30). "Mock-eligible" excludes past papers,
AI-written and textbook questions. Only the gaps are listed.

| Topic | Question type | Real | Bank like it | Mock-eligible | Paper examples |
|---|---|---|---|---|---|
| variation | Unitary method | 17 | 3 | 3 | EXT_G5_FP_2016_017, 2016_034, 2017_022 |
| profitloss | Multi-step profit and loss | 13 | 1 | 0 | EXT_G5_FP_2016_014, 2016_021, 2016_028 |
| area | Rectangle area (word problem) | 13 | 20 | 0 | EXT_G5_FP_2016_015, 2017_019, 2017_040 |
| area | Perimeter | 9 | 22 | 0 | EXT_G5_FP_2017_018, 2018_009, 2019_024 |
| speed | Basic speed, distance, time | 12 | 2 | 0 | EXT_G5_FP_2017_007, 2017_029, 2018_020 |
| speed | Two-part journeys | 3 | 0 | 0 | EXT_G5_FP_2016_013, 2023_003, 2024_008 |
| speed | Trains | 4 | 3 | 0 | EXT_G5_FP_2017_038, 2018_036, 2022_012 |
| algebra | Substitute and evaluate | 9 | 2 | 1 | EXT_G5_FP_2019_005, 2020_022, 2021_015 |
| algebra | Simplify / form an expression | 8 | 2 | 0 | EXT_G5_FP_2016_022, 2018_004, 2019_007 |
| percentage | Basic percentage | 9 | 0 | 0 | EXT_G5_FP_2016_005, 2020_032, 2022_037 |
| percentage | Percentage word problems | 9 | 2 | 2 | EXT_G5_FP_2017_021, 2018_012, 2018_035 |
| percentage | Discount | 3 | 1 | 0 | EXT_G5_FP_2016_032, 2017_012, 2018_030 |
| hcflcm | LCM counting ("how many times…") | 7 | 0 | 0 | EXT_G5_FP_2016_016, 2017_013, 2019_017 |
| hcflcm | HCF word problems | 5 | 2 | 2 | EXT_G5_FP_2017_027, 2018_040, 2020_017 |
| equations | Simultaneous equations | 6 | 0 | 0 | EXT_G5_FP_2016_002, 2016_027, 2016_035 |
| equations | "Then the value of…" | 5 | 0 | 0 | EXT_G5_FP_2017_020, 2018_038, 2021_013 |
| equations | Linear equations / with fractions | 8 | 2 | 0 | EXT_G5_FP_2016_009, 2018_026, 2019_021 |
| decimals | Shift the decimal point | 6 | 0 | 0 | EXT_G5_FP_2017_026, 2018_003, 2020_021 |
| decimals | Decimal arithmetic | 4 | 0 | 0 | EXT_G5_FP_2022_014, 2024_010, 2025_019 |
| decimals | Dozen and gross / order decimals | 6 | 0 | 0 | EXT_G5_FP_2016_033, 2017_014, 2019_003 |
| fractions | Fraction arithmetic | 5 | 0 | 0 | EXT_G5_FP_2016_029, 2017_024, 2018_023 |
| bodmas | Fix the sign or bracket | 7 | 5 | 5 | EXT_G5_FP_2017_010, 2018_037, 2019_010 |
| placevalue | Number puzzles | 4 | 1 | 1 | EXT_G5_FP_2016_024, 2016_025, 2018_005 |
| angles | Clock angles / directions | 7 | 7 | 5 | EXT_G5_FP_2017_005, 2017_023, 2023_010 |
| operations2 | Star products, custom operations | 5 | 3 | 3 | EXT_G5_FP_2017_025, 2018_032, 2022_023 |

Well served, no action needed:
- simple interest (direct and reverse)
- place-value digits
- BODMAS simplification
- HCF/LCM relations
- sequences (patterns and arithmetic progressions)
- comparing fractions

The HCF direct row (4 real, 0 like it) is a measurement artefact: "H.C.F." splits into single letters.

## 5. New Medium and Hard questions needed for daily mocks

This assumes a daily 40-question mock in the audited paper shape (`src/data/mockPaperShape.ts`) with the Grade 5 mix
of 5% Easy, 60% Medium and 35% Hard, and no question repeated. It counts only questions a generated mock may draw.

| Topic | Slots per test | Mock-eligible now M/H | Shortfall for 10 tests | To write for 30 tests |
|---|---|---|---|---|
| area | 4.2 | 4 / 0 | M22 H15 | **M72 H45** |
| placevalue | 4.0 | 41 / 13 | H1 | M31 H29 |
| angles | 2.3 | 4 / 16 | M10 | M38 H9 |
| speed | 1.9 | 0 / 2 | M12 H5 | M35 H19 |
| decimals | 2.0 | 5 / 1 | M7 H6 | M31 H20 |
| profitloss | 1.8 | 2 / 0 | M9 H7 | M31 H19 |
| equations | 2.1 | 9 / 5 | M4 H3 | M29 H17 |
| interest | 2.2 | 35 / 0 | H8 | M5 H24 |
| hcflcm | 2.2 | 58 / 2 | H6 | H22 |
| algebra | 1.8 | 13 / 7 | - | M20 H12 |
| operations2 | 1.7 | 12 / 7 | - | M19 H12 |
| sequences | 2.0 | 21 / 9 | - | M15 H12 |
| squares | 2.1 | 54 / 6 | H2 | H16 |
| fractions | 2.6 | 97 / 13 | - | H15 |
| variation | 2.2 | 30 / 12 | - | M10 H12 |
| percentage | 2.1 | 33 / 11 | - | M5 H11 |
| bodmas | 2.0 | 126 / 10 | - | H11 |
| operations1 | 0.8 | 7 / 9 | - | M8 |
| **Total** | | | **about M64 H53** | **about M349 H305** |

The new Speed, Profit and loss, Interest and Area questions being written now should target the types in section 4.
Write them at Medium or Hard, where the paper sits, not at Easy.

## 6. Decisions for the owner

1. **Database-only rows.** Retiring them is now the default (Release 4.1a). Check the build log for the 20%
   guard. The narrower alternative is to retire the 39 `IPM2020_G5_*` rows by hand. Recommended: yes, one or the
   other. These rows serve wrong answers today.
2. **Moves.** Applied (169, Release 4.1b).
3. **Retirements.** Applied (279, Release 4.1b; 24 kept for the drills, section 3); they leave the database at the next deploy by the default retire.
4. **The 54 on the look list.** They need a human look, one by one.
5. **Template cap.** It is 10 similar Grade 4 questions per template. A higher cap moves more and retires fewer.
6. **Proposed relabels U2 (Medium to Hard) and D2 (Medium to Easy).** Not applied. See `relabel.json`.
7. **Easy level design.** Retiring below-grade questions alone leaves Easy still one step below the paper. Letting a
   Grade 5 child start at Build (Medium) would do more for exam-likeness than any data change. The difficulty filter
   in Release 4 partly does this.

Note: `scripts/fixes/g5_difficulty.json` was not changed. Re-running `difficulty_settle apply 5` would undo the 12
relabels. Re-run `scripts/fixes/g5_relabel.py` after it.
