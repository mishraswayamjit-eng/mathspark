# Living Maths for Grade 4: plan

Written 31 Dec 2026 on branch `lm-g4-plan` (from `world` at 6df0bf8). Measured, not estimated, unless a line
says "estimate". The full counts are in `G4-CENSUS.md`.

**Status: Phase 0 (plumbing) done, 31 Dec 2026, branch `lm-g4`. Grade 4 is still off for children.** See
section 4a.

## 1. The answer

- **Grade 4 has 2,074 questions in 20 topics, and every one already has a checked "Explain it to me" lesson.**
  So lessons are not the constraint. (They were written offline in Nov 2026, one generator script per topic,
  and every one passes `scripts/teach/validate.py`.)
- **Today a Grade 4 child sees no animated explanation.** Every board is switched to Grade 5 chapters only.
- **The 14 boards we already have would truthfully animate 788 Grade 4 questions (38%) with no new board
  code**, once each Grade 4 topic is pointed at the Grade 5 chapter it resembles. Every truth check and the
  keyed-answer match stay exactly as they are.
- **With extensions to existing boards, about 1,340 (65%) is a realistic target; with one new board (clock and
  calendar) and two small additions, about 1,450 (70%).** These are estimates from the shape of the unserved
  questions (section 4).
- **The binding constraint is the shape of the Grade 4 lessons, not their number.** They were written for
  9-year-olds: arithmetic first, little algebra, and their own picture types. The Grade 5 boards read Grade 5
  lessons. Three things block most of the rest:
  1. Grade 4 lessons solve word problems by working backwards in plain sums (`14 − 2 = 12`, `12 ÷ 3 = 4`)
     where a Grade 5 lesson writes `3b + 2 = 14`. The equations board needs that line.
  2. Grade 4 lessons draw triangles and four-sided shapes as general polygons, and draw circles, clocks and
     compasses; the geometry board reads only its own triangle, rectangle and angle pictures.
  3. Four Grade 4 topics have no Grade 5 twin: Time and calendar (72 questions, 0 served), Data handling
     (77, 0), Circle (72, 2) and Counting (58, 0: the counting board exists but Grade 4 counting lessons take
     different routes).
- **One-off questions are the hard part.** Generated question families would be 74% served; past papers 28%,
  hand-written 27%, newly written 20%. Hard questions 20%, easy 47%.
- **What it takes:** one plumbing step that keeps Grade 5 unchanged (Phase 0), a reading pass then switching on
  what already works (Phase 1, 38%), six parallel board-extension agents plus one lesson agent (Phase 2, about
  65%), and one new board (Phase 3, about 70%). Nothing calls a model when a scene is built or played.

## 2. Grade 4 today, measured

| Topic | Node | Questions | Would serve today | % | Boards it borrows (count) |
|---|---|---:|---:|---:|---|
| Number System & Place Value | `gr4_numbers` | 117 | 51 | 44% | place 51 |
| Factors & Multiples | `gr4_factors` | 160 | 40 | 25% | factors 40 |
| Fractions | `gr4_fractions` | 142 | 51 | 36% | fractions 50, equations 1 |
| Operations & BODMAS | `gr4_operations` | 201 | 145 | 72% | expressions 77, place 68 |
| Decimal Fractions | `gr4_decimals` | 112 | 55 | 49% | place 53, expressions 2 |
| Decimal Units of Measurement | `gr4_units` | 103 | 43 | 42% | unit ladder 31, bar 12 |
| Algebraic Expressions | `gr4_algebra` | 131 | 59 | 45% | expressions 59 |
| Equations | `gr4_equations` | 134 | 79 | 59% | equations 79 |
| Puzzles & Magic Squares | `gr4_puzzles` | 61 | 9 | 15% | expressions 9 |
| Sequence & Series | `gr4_sequences` | 86 | 43 | 50% | sequence 43 |
| Measurement of Time & Calendar | `gr4_time` | 72 | 0 | 0% | none |
| Angles | `gr4_angles` | 119 | 56 | 47% | geometry 54, equations 2 |
| Triangles | `gr4_triangles` | 106 | 25 | 24% | geometry 25 |
| Quadrilaterals | `gr4_quads` | 126 | 64 | 51% | geometry 63, equations 1 |
| Circle | `gr4_circle` | 72 | 2 | 3% | geometry 2 |
| Data Handling & Graphs | `gr4_data` | 77 | 0 | 0% | none |
| Squares & Square Roots | `gr4_squares` | 70 | 16 | 23% | squares 12, expressions 4 |
| Ratio & Proportion | `gr4_ratio` | 69 | 28 | 41% | bar 21, ratio table 7 |
| Age Problems | `gr4_ages` | 58 | 22 | 38% | expressions 12, bar 5, place 5 |
| Counting & Arrangements | `gr4_counting` | 58 | 0 | 0% | none |
| **All Grade 4** | | **2,074** | **788** | **38%** | |

How it was measured: the real code (`livingLessonFor`, the function the lesson route calls) over every Grade 4
bank question and its lesson, with each Grade 4 topic borrowing the Grade 5 chapter(s) in
`src/lib/living/borrowed.ts` (moved there from `scripts/living/personas.ts` in Phase 0; for example triangles →
Grade 5 triangles, then angles). Borrowing matters because
several boards teach a chapter in their own way (the bar board's recipes, the expressions board's number line).
Trying every board in every chapter would add about 290 more, but most of those animate only a lesson's last sum
(the place-board caveat in the Grade 5 census), so the plan does not count them.

**The bank:** 2,074 questions; 595 easy, 994 medium, 485 hard; 591 from generated families, 374 past papers
(2016-2025), 669 newly written, 385 hand-written, 55 worksheet. No AI-written or imported-textbook questions, so
no serve switch changes the Grade 4 counts. The Grade 4 chapter map (63 chapters) already exists in code.

**Why the other 1,286 are not served** (rounded; the census's shape groups, sections 3 and 4 of `G4-CENSUS.md`, gathered into six kinds):

| Reason | About | Where |
|---|---:|---|
| Lesson works in plain sums where the board needs a structured line (an equation, a recipe it knows) | 330 | equations 51, ages 34, factors stories 58, units stories 49, operations stories 49, ratio unitary 20 and others |
| Lesson draws a picture the board does not read (general polygon, circle, clock, compass) | 190 | triangles 63, quadrilaterals 40, circle 55, angles 30 |
| Topic has no board (time and calendar; charts) | 120 | time 72, data graphs 43 |
| Shapes boards still refuse in Grade 5 too (compare and order fractions, three-number HCF, nth term, nearest square, and so on) | 330 | fractions, factors, sequences, squares, decimals, algebra, puzzles |
| Words or reasoning only (Roman numerals, number puzzles, "write an expression", "which statement") | 200 | numbers, algebra, puzzles, counting |
| Nothing to animate (no line of maths) or needs the printed figure | 108 | everywhere |

## 3. Reuse map

Reuse is the default. A new board is proposed only where no existing board can truthfully show a group of
questions, and the count is given.

| Grade 4 topic | Borrows (as is) | Small extensions (Phase 2) | New board |
|---|---|---|---|
| Numbers | place (Grade 5 place value) | place: digit-sum, form-the-number, swap-two-digits lines (about 23) | none (Roman numerals and riddles stay on the ordinary lesson) |
| Factors | factor tree and Venn (HCF and LCM) | factors: three numbers, remainders, "how many multiples", bells and lights (about 60) | none |
| Fractions | fraction wall | fractions: compare and order, equivalent fractions, fraction of a day or hour, "what is left" (about 50) | none |
| Operations | expressions ladder, place column sums | place: small sums split into tens and ones (Grade 4 numbers are small; about 20) | none |
| Decimals | place | place: decimal place value and comparing (about 22) | none |
| Units | unit ladder, bar | bar: equal groups ("4 bottles of 2 litres", "half a dozen"; about 20) | none |
| Algebra | expressions ladder | expressions: put in the values, simplify with a number answer (about 23) | none |
| Equations | equations board | **lessons, not code:** add the equation line to about 51 word-problem lessons, then the board serves them unchanged | none |
| Puzzles | expressions ladder | expressions: "of" and fraction terms, compare the options (about 26) | none (magic squares stay ordinary) |
| Sequences | sequence strip | sequence: nth term, growing differences, sums (about 22) | none |
| Time and calendar | nothing fits | | **Clock and calendar board**: 72 time questions plus 28 clock and compass questions in Angles; no board can show them (the unit ladder and journey boards refuse clocks and calendars by design). Reuses the journey board's clock-time arithmetic and the existing clock and compass pictures |
| Angles | geometry (angles) | geometry: complements and supplements with letters (about 16) | clock and compass via the board above |
| Triangles | geometry | geometry: read a three-cornered polygon as a triangle and fill in the 180° rule (about 60) | none |
| Quadrilaterals | geometry (rectangles) | geometry: four-cornered polygons, side from perimeter, borders (about 36) | none |
| Circle | geometry (2 only) | geometry: a circle stage (radius and diameter, circumference and area with 22/7 in exact fractions; about 33) | none: a new stage on the geometry board |
| Data handling | nothing fits | bar: averages (about 12) | chart reader (about 33): **deferred**, the topic has exam weight 0 |
| Squares | squares board | squares: nearest square, "is it a square" (about 24) | none |
| Ratio | bar, ratio table | ratio table: unitary method stories (about 25) | none |
| Ages | expressions, bar, place | bar: two age bars moving together, "the difference never changes" (about 28) | none |
| Counting | counting boxes (0 today) | counting: numbers in a range, positions in a line, squares in a grid (about 15 to 35) | none |

## 4. Phases

Each phase ends with typecheck, the full unit suite, and the Grade 5 guards unchanged (Grade 5 census floors,
availability map and the served-boards fixture that proves no Grade 5 question is lost or moves board).

| Phase | What | Target (Grade 4 served) | Acceptance test |
|---|---|---|---|
| 0. Plumbing | Grade 4 topics borrow Grade 5 chapters inside the registry (the table in `personas.ts` moves into `src/lib/living/`); a per-grade switch `LIVING_GRADES` (default `5`); availability map per grade; Learn card, Living home, Living lesson page and topic page read the switch instead of `grade === 5`; Grade 4 showcase picks; the developer gallery takes a grade. **Grade 4 stays off.** | 0 for children | Every Grade 5 test and fixture byte-identical; with `LIVING_GRADES=5` no Grade 4 question is served; in a test with `4,5` the lesson route serves exactly the 788 the census counts |
| 1. Switch on what works | Read 40 Grade 4 scenes per topic that has any (16 topics), fix narration or add a refusal where a scene reads badly (never loosen a check); budget-phone timing; owner tries it in preview; then `LIVING_GRADES=4,5` | about 750 to 790 (38%) | Reading log signed per topic; Grade 4 floors equal served; owner OK |
| 2. Extend boards to Grade 4 lessons | Seven agents in parallel (below) | about 1,340 (65%, estimate) | Per agent: Grade 4 floors raised to the new count; Grade 5 floors hold and the served fixture is unchanged; 20 new scenes read per extension; truth-check tests over every Grade 4 question of its topics |
| 3. New board and the last extensions | Clock and calendar board (design doc first, owner picks); counting extension; averages on the bar board; chart reader only if the owner wants Data handling | about 1,450 (70%, estimate) | As Phase 2, plus the owner's sign-off of the board design |

**Why 70% and not Grade 5's 85%:** Grade 5's boards were tuned over many rounds on Grade 5 lessons. In Grade 4
about 300 questions are words, Roman numerals, riddles or one-off reasoning with nothing to animate, and four
topics have no Grade 5 twin. Going past 70% would mean rewriting many one-off lessons (a lesson programme, not a
board programme). Topics likely to stay under 70% even after Phase 3: Data handling, Counting, Puzzles, Numbers.

**Phase 2 agents (disjoint files; the lead owns `src/lib/living/borrowed.ts`, the Grade 4 census test and its floors, the
census document, the availability map and every fixture):**

| Agent | Owns | Works on |
|---|---|---|
| A Geometry | `src/lib/living/geometry/**`, its view folder | polygons as triangles and quadrilaterals, the circle stage, angle facts |
| B Factors | `src/lib/living/factors/**` | Grade 4 HCF and LCM stories |
| C Fractions | `src/lib/living/fractions/**` | compare, order, equivalent, what is left |
| D Bar and ratio | `src/lib/living/bar/**`, `ratio/**` | ages, equal groups, unitary method, averages |
| E Expressions and place | `src/lib/living/expr/**`, `place/**` | values put in, "of" terms, digits, small sums |
| F Sequence and squares | `src/lib/living/sequence/**`, `squares/**` | nth term, growing differences, nearest square |
| G Lessons | `data/teach/parts/g4-gr4_equations.json` (and `g4-gr4_ages.json` if needed), `scripts/teach/gen/g4_gr4_equations*` | add the equation line to about 51 equations word problems; passes `validate.py` |

Only agent G rebuilds the served lessons file (`src/data/teach/scripts.json`); the lead rebuilds it once at merge.

## 4a. Phase 0: what was built (31 Dec 2026, branch `lm-g4`)

- **Switch:** `LIVING_GRADES` (comma-separated; unset means `5`), read only by `livingGrades()` in
  `src/lib/living/fromLesson.ts` beside `LIVING_MATHS`, which still turns every grade off. Parsing is in
  `src/lib/living/grades.ts` (spaces, repeats, garbage and grades with no boards ignored; a value with no known
  grade keeps `5`). Tests: `livingGradesSwitch.test.ts`.
- **Registry:** `livingLessonFor` (and the lesson route, through `livingServesNode`) tries a question's own
  chapter (Grade 5) or the Grade 5 chapters its topic borrows (`src/lib/living/borrowed.ts`, the single table the
  census also reads), only while the question's grade is open. Every truth check and the keyed-answer match are
  the borrowed chapter's own.
- **Per grade:** one availability map per grade (`src/data/livingAvailability.json` unchanged,
  `src/data/livingAvailabilityG4.json` new, written with `LIVING_MAP_WRITE=1` by `livingCensusG4.test.ts`);
  `livingAvailability(grade)`; the Learn card, the Living Maths home, the Living lesson page and the topic page's
  line, chapter markers and "Watch it move" rows read the switch (`livingOpenTo` replaces `grade === 5` in
  `LivingHome.tsx`, `LivingLesson.tsx`, `LearnHubNotebook.tsx`, `LearnHubWorld.tsx`). The developer gallery takes
  `?grade=4` and plays any Grade 4 question through its borrowed chapters.
- **Measured:** default switches serve 0 Grade 4 questions and show no Grade 4 entry point; `LIVING_GRADES=5,4`
  serves the 788 of section 2 (per-topic floors pinned), each scene passing its board's `problems()` and equal to
  the Grade 5 chapter's own scene; no Grade 4 hand-back calls its value "the answer". Grade 5's census block,
  availability file, Learn card, Living home and topic lines are byte-identical (`livingGrade5Unchanged.test.ts`
  for the files; render hashes before and after for the screens).
- **Left for Phase 1:** Grade 4 showcase picks (`src/lib/living/showcase.ts`): until then the Grade 4 rows on the
  Living Maths home say "Practise, then tap Explain it to me" and Grade 4 topic pages have no "Watch it move"
  row. The Grade 4 word guard for narration (section 6, last row) is not built.

## 5. The lesson side

There is no lesson gap to fill: 2,074 of 2,074 Grade 4 questions have a lesson. How they were made, so the same
route can be used for the few that need a change:

- One writer agent per topic (`scripts/teach/README-G4.md` is the brief) wrote Python generators in
  `scripts/teach/gen/g4_*.py`: one rule per generated family that reads the numbers from the question and
  computes every line, and a hand-written lesson for every past-paper, worksheet, hand-written and newly written
  question. A model was used offline to write those scripts and lessons; none is used at runtime.
- `scripts/teach/validate.py` checks every lesson before it can be served: every line of maths on the board is
  true (an equation must hold when the answer is put in; a sum must be exactly right), the lesson ends on the
  keyed answer, every spoken number is in the question or already on the board, the words can be spoken, the
  board marks point at real text, the child gets at least one turn, and no banned word ("wrong" and so on)
  appears. `--build` writes the served file only if everything passes.
- **What Phase 2 asks of lessons:** about 51 Grade 4 equations word problems get one extra line, the equation
  (`3b + 2 = 14`) with its `check`, before the backwards working they already have. The validator proves the
  line true; the equations board then animates it with its own checks. This is offline model use (one writer
  agent, about one topic's worth of work) and needs the owner's OK. Possibly the same for some age problems;
  the bar-board route (agent D) is tried first.

## 6. What must change from "Grade 5 only" to "per grade"

| Piece | Today | Change (Phase 0 unless noted) |
|---|---|---|
| Board chapters (`BOARDS`, each board's `nodes`) | Grade 5 chapter ids only; the lesson route serves whenever the chapter is in `LIVING_NODES` | **Done (Phase 0).** Grade 4 topics borrow Grade 5 chapters in one table in the registry, behind the per-grade switch. Adding `gr4_*` ids to 14 boards one by one is the alternative; it touches every board's chapter-specific logic and is not recommended |
| Kill switch `LIVING_MATHS` | on or `off` (the `grade5` / `all` modes in `SCALE-UP.md` were never built) | **Done (Phase 0).** Kept as the master switch; `LIVING_GRADES` (default `5`) added |
| Census and floors | `livingCensus.test.ts` for Grade 5 | Done on this branch: `livingCensusG4.test.ts` (Grade 4 served stays 0 until switched on; would-serve floors per topic). On switching on, the "stays 0" check becomes served floors |
| Availability map | One file for Grade 5 (`src/data/livingAvailability.json`); `livingAvailability()` knows Grade 5 only and its test asserts Grade 4 is unknown | **Done (Phase 0).** One map per grade; `livingAvailability(grade)` |
| Living home, lesson page, Learn card | `grade !== 5` / `grade === 5` in `LivingHome.tsx`, `LivingLesson.tsx`, `LearnHubNotebook.tsx`, `LearnHubWorld.tsx`; the Learn page reads the Grade 5 count for everyone | **Done (Phase 0).** Read the switch and the child's grade's own count |
| Showcase (`src/lib/living/showcase.ts`) and topic page "Watch it move" | 71 Grade 5 picks | Grade 4 picks per topic (lead picks after Phase 1) |
| Developer gallery `/dev/living/boards` | Shows the Grade 5 map | **Done (Phase 0).** Grade picker (`?grade=4`); `?q=` plays any question, Grade 4 through its borrowed chapters |
| Guards | Served-boards fixture and hand-back wording test are Grade 5 | Add Grade 4 versions after Phase 1 |
| Pick a chapter (`CHAPTER_GRADES = [5]`) | Grade 5 only | **Not needed for Living Maths.** The Grade 4 chapter map exists, so it can be switched on separately whenever the owner wants |
| Narration level | Scenes reuse the lesson's own opening and ending (already written for age 9) and add sentences from fixed templates. Template words to watch: "both sides", "like terms", "variable", "expression", "complement", "supplement", "per cent" | Most are Grade 4 syllabus words. Add a word guard for Grade 4 scenes (a short list of words a Grade 4 scene may not say) and check it in the Phase 1 reading pass. Numbers in Grade 4 are smaller, so nothing new is needed for reading numbers aloud |

## 7. Risks

- **Grade 5 regressions.** Phase 2 extends boards Grade 5 uses. Guard: Grade 5 floors and the served-boards
  fixture must not move; an agent that changes a Grade 5 scene stops and reports.
- **A borrowed chapter teaches in the Grade 5 style.** Example: the bar board draws newer chapters in its large
  phone type. The Phase 1 reading pass is where this is caught.
- **Estimates.** Phase 2 and 3 targets assume Grade 5's past yields (85% of a regular group, 50% of a partly
  regular one). Past boards landed between 60% and 93%.
- **Voice.** About 25 spoken lines per scene: roughly 20,000 more lines at 788 scenes, 35,000 at 1,450, each
  synthesised once and then cached (estimate).
- **Scope creep into lessons.** Rewriting one-off lessons to suit boards would raise coverage but is a separate
  programme; only the equations lines are proposed here.

## 8. Decisions for the owner

1. **Lift "Grade 5 only" for Living Maths** (master plan, 29 Dec) so Grade 4 work can start.
2. **Borrowed chapters in the registry plus a `LIVING_GRADES` switch** (recommended) rather than adding Grade 4
   ids to every board.
3. **When Grade 4 children see it:** recommended after Phase 1 (38%, every scene truthful and read), with the
   ordinary lesson for everything else, as Grade 5 did on the way to 85%. Alternative: wait for Phase 2.
4. **Coverage goal for Grade 4:** 70% overall, with Data handling, Counting, Puzzles and Numbers allowed below
   70%. (Grade 5's goal was 85% with no topic under 70%.)
5. **Offline model use** for one writer agent to add the equation line to about 51 equations lessons.
6. **Clock and compass:** the Grade 5 decision keeps them on the ordinary lesson. Grade 4 Time needs a clock and
   calendar board; approve a design round for it.
7. **Data handling:** defer the chart reader (exam weight 0), or include it in Phase 3.

## 9. Not measured

- How the 788 scenes look on a phone or read aloud (no dev server was run): Phase 1 does this.
- The yields of the proposed extensions and the new board (estimates from question shapes).
- Whether a different borrowed chapter would serve more for the topics with no Grade 5 twin.
- Voice cost in money, and server load when Grade 4 scenes are built on request (the whole Grade 4 census, every
  question through the boards, runs in a few seconds, so this is not expected to matter).
