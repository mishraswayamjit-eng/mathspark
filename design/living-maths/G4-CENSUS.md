# Living Maths: Grade 4 census

Census of 31 Dec 2026, taken on branch `lm-g4-plan` from `world` at 6df0bf8, **re-measured 1 Jan 2027 on branch
`r41-lm-g4-live` with the Grade 4 gate** (see "The Grade 4 gate" below: 1,107 served before it, 977 with it and
this round's extensions). The tables below were re-measured again on 1 Jan 2027 after the 923 authored Grade 4
questions (`G4B_`, `G4_C_`, `G4D_`; branch `r41-g4-content`): 1,646 of 2,997 served with the gate (the 977
served before are unchanged; 669 of the new questions are served, 104 are refused by the gate). The time board
(clocks and calendars, branch `r41-lm-time`) then brought Time from 8 to 89 served: 1,727 of 2,997. Same shape as
`G5-CENSUS.md`; the plan built on it is `G4-PLAN.md`.

Re-measured 2 Jan 2027 on branch `r43-lm-g4`: 2,074 of 3,166 served (2,056 of 3,143 on the availability map,
which leaves out imported textbook questions while `AI_TEXTBOOK_SERVE` is off), up from 1,884. Boards may now
offer their next way when the Grade 4 gate refuses the first (`LessonAccept` in `src/lib/living/registry.ts`),
and the geometry, unit ladder, factor, squares, place, expressions, counting and bar boards learned Grade 4
lesson shapes (Grade 4 questions only, after every existing reader); Equations also borrows `gr5_algebra`.
No truth check, gate or keyed-answer match was loosened; every Grade 5 scene is byte-identical.

## The Grade 4 gate (1 Jan 2027)

A reading pass over all 1,107 Grade 4 scenes served on 31 Dec 2026 (scripted: every word spoken or written, every
arithmetic line, every hand-back) found no untrue line of maths (4,314 arithmetic statements checked) and no word
above Grade 4, but three kinds of scene a Grade 4 child should not get. `src/lib/living/g4Gate.ts` now refuses
them for Grade 4 only (the registry applies it when the question's topic is Grade 4; Grade 5 is unchanged), and
the ordinary lesson plays instead:

| Rule | Scenes the reading pass found (of 1,107) | Examples |
|---|---:|---|
| No negative number on the board | 22, of which 12 were only a wrong-order choice on the order-of-operations board (that board no longer offers Grade 4 such a choice, so those 12 stay) | `G4A_EQUATIONS_025` (`−2 × 20`), `PYQ_2019_Q13` |
| A hand-back needs at least 2 steps of real working (`G4_MIN_HANDBACK_STEPS`) | 75 | `G4A_UNITS_013` (one unit change, then the lesson), `G4A_QUADS_011` (one calculation) |
| The place board may not animate only the last sum of an answer the lesson already worked out | 104 | `Q_CH06_016_V08` was "130 + 15 = 145" for 98 + 47 (now the column sum of 98 + 47) |
| Words above Grade 4 (variable, coefficient, transpose, integer, negative, LHS, ...) | 0 | kept as Grade 4 words: equation, term, like terms |

The rules overlap; 19 of the refused questions get another board's scene instead.

Net: 1,107 → 947. This round's extensions with existing boards then added 30: the place board's Grade 4 ways now
fall back to the next way when one is refused and can work the question's own given sum in columns (+5); the
ladder works Grade 4 "litres into glasses" per litre (+5); Time, Data and Counting also borrow `gr5_operations1`,
where a one-expression working (days in a holiday, an average, fence posts) plays on the order-of-operations
board (+22: time 0 → 5, data 8 → 17, counting 5 → 13); counting a fraction turned into a decimal as worked out
took 2 more away. Result: **977 of 2,074 (47%)**.

**Read "Served" in this file as "served once Grade 4 is switched on".** With the default switches
(`LIVING_GRADES` unset, so Grade 5 only) a Grade 4 child gets no Living scene (the test below checks that it
stays 0 until Grade 4 is switched on on purpose). The counts here are what the lesson route serves with
`LIVING_GRADES=5,4`: each Grade 4 topic borrows the boards of the Grade 5 chapter(s) listed in
`src/lib/living/borrowed.ts` (numbers → place value, triangles → triangles then angles, and so on), and
`livingLessonFor` is asked exactly as the lesson route asks it, with every truth check and the keyed-answer
match unchanged. The 31 Dec counts needed no board change; the 1 Jan gate and extensions are described above.

How it was made:
- `censusQuestions(4, { grades: [4, 5] })` and `censusTable` (`scripts/living/census.ts`) over
  `data/bank/grade4/gr4_*.json` and the offline lessons (`teachFor`). No database, no model.
- Every one of the 2,074 Grade 4 questions already has a checked "Explain it to me" lesson (written offline in
  Nov 2026, `data/teach/parts/g4-*.json`), so "With lesson" equals "Questions" everywhere.
- The shape groups (sections 3 to 7) reuse the Grade 5 rules in `scripts/living/classify.ts`, applied as if each
  question sat in its topic's first borrowed chapter. They are a good guide for topics Grade 5 also has, and only
  a rough one for topics Grade 5 does not have (ages, time, circle, data, puzzles, quadrilaterals). The "family"
  names and the "likely" yields are Grade 5's; several of those families have since been built as boards, so for
  Grade 4 read a family as "the board that would need extending".
- Section 2 tries every board with the Grade 4 chapter itself (no borrowing) on what the borrowed chapters
  refused. Most of it is the place board animating only a lesson's last sum, or the expressions board doing an
  angle sum as a ladder: planning only, not counted in the plan's targets.
- Re-run with
  `CENSUS_WRITE=1 node "../../../node_modules/vitest/vitest.mjs" run src/lib/__tests__/livingCensusG4.test.ts`
  (from the worktree root). The test fails if a topic's would-serve count falls below its floor.

<!-- census:begin (generated by src/lib/__tests__/livingCensus.test.ts with CENSUS_WRITE=1; do not edit by hand) -->

## 1. Coverage today

| Topic | Node | Questions | With lesson | Served | % | Boards |
|---|---|---:|---:|---:|---:|---|
| Number System & Place Value | `gr4_numbers` | 204 | 204 | 142 | 70% | place 142 |
| Factors & Multiples | `gr4_factors` | 245 | 245 | 169 | 69% | factors 169 |
| Fractions | `gr4_fractions` | 188 | 188 | 132 | 70% | fractions 131, flow 1 |
| Operations & BODMAS | `gr4_operations` | 301 | 301 | 232 | 77% | expr 153, place 68, bar 10, ratio 1 |
| Decimal Fractions | `gr4_decimals` | 155 | 155 | 76 | 49% | place 60, expr 16 |
| Decimal Units of Measurement | `gr4_units` | 148 | 148 | 81 | 55% | ladder 65, bar 16 |
| Algebraic Expressions | `gr4_algebra` | 171 | 171 | 103 | 60% | expr 99, place 4 |
| Equations | `gr4_equations` | 177 | 177 | 143 | 81% | flow 138, expr 5 |
| Puzzles & Magic Squares | `gr4_puzzles` | 119 | 119 | 70 | 59% | expr 66, place 4 |
| Sequence & Series | `gr4_sequences` | 139 | 139 | 107 | 77% | sequence 103, place 4 |
| Measurement of Time & Calendar | `gr4_time` | 122 | 122 | 90 | 74% | time 88, expr 1, ladder 1 |
| Angles | `gr4_angles` | 201 | 201 | 126 | 63% | geometry 108, flow 18 |
| Triangles | `gr4_triangles` | 176 | 176 | 103 | 59% | geometry 103 |
| Quadrilaterals | `gr4_quads` | 222 | 222 | 156 | 70% | geometry 150, flow 6 |
| Circle | `gr4_circle` | 114 | 114 | 64 | 56% | geometry 64 |
| Data Handling & Graphs | `gr4_data` | 89 | 89 | 34 | 38% | expr 20, bar 12, place 2 |
| Squares & Square Roots | `gr4_squares` | 121 | 121 | 75 | 62% | squares 71, expr 4 |
| Ratio & Proportion | `gr4_ratio` | 96 | 96 | 56 | 58% | bar 28, ratio 28 |
| Age Problems | `gr4_ages` | 81 | 81 | 55 | 68% | expr 29, bar 25, place 1 |
| Counting & Arrangements | `gr4_counting` | 97 | 97 | 60 | 62% | counting 50, expr 10 |
| **All Grade 4** | | **3166** | **3166** | **2074** | **66%** | |

## 2. Served by an existing board if its chapter were opened

Each board refuses chapters outside its `nodes` set. Trying every board on every unserved question (in `BOARDS` order) shows what opening a chapter alone would add, with no new code. **Read the place-board numbers with care:** in a chapter it was not written for, the place board animates only the lesson's last column sum (for example `256 − 196 = 60` in a squares story), not the topic's idea.

| Topic | Would be served | By board |
|---|---:|---|
| Number System & Place Value | 2 | expr 2 |
| Factors & Multiples | 8 | expr 4, place 3, squares 1 |
| Fractions | 1 | place 1 |
| Operations & BODMAS | 11 | ratio 7, squares 3, journey 1 |
| Decimal Fractions | 4 | ratio 3, squares 1 |
| Decimal Units of Measurement | 18 | place 9, expr 8, squares 1 |
| Algebraic Expressions | 2 | squares 2 |
| Equations | 13 | flow 12, place 1 |
| Puzzles & Magic Squares | 1 | squares 1 |
| Sequence & Series | 12 | expr 11, squares 1 |
| Angles | 14 | expr 9, geometry 5 |
| Triangles | 24 | geometry 18, expr 4, place 2 |
| Quadrilaterals | 26 | geometry 11, expr 8, squares 5, place 2 |
| Circle | 9 | geometry 4, expr 2, place 2, squares 1 |
| Data Handling & Graphs | 2 | squares 2 |
| Squares & Square Roots | 1 | expr 1 |
| Ratio & Proportion | 9 | expr 5, place 3, squares 1 |
| Counting & Arrangements | 1 | squares 1 |
| **All** | **158** | expr 54, place 23, squares 20, ratio 10, journey 1, flow 12, geometry 38 |

## 3. Why served topics still have gaps

For the bar and journey chapters the reasons come from the boards' own refusal paths (`whyNotBar`, `whyNotJourney`: the first recipe that recognised a shape and why it then refused). For the other boards, which do not report reasons, the shape groups of section 4 stand in.

**Number System & Place Value** (62 not served of 204).
Shapes: 19 × Roman numerals and number names; 19 × Number puzzles (palindromes, reversed digits, clues); 9 × Place value, face value, expanded form, interchanging digits; 6 × The nth odd or even number before or after a number (often with a letter).

**Factors & Multiples** (76 not served of 245).
Shapes: 47 × Other HCF and LCM stories; 12 × HCF or LCM of three numbers (often then how many each); 7 × No working: the lesson has no line of maths; 4 × LCM or HCF with a remainder.

**Fractions** (56 not served of 188).
Shapes: 17 × Other fraction questions; 11 × Compare or order fractions (which is greater, smallest, between two); 9 × Fractions of what is left, in turn (find the whole); 7 × Long fraction expressions (brackets, several operations).

**Operations & BODMAS** (69 not served of 301).
Shapes: 63 × Long sums in a story, patterns and carry questions; 4 × Missing digits in a column sum (letters, boxes, stars); 2 × Key is "None of these", "All of these" or "data inadequate".

**Decimal Fractions** (79 not served of 155).
Shapes: 43 × Decimal reasoning (calculator slips, ÷ 0.25); 25 × Decimal place value, comparing, writing tenths; 8 × Decimal stories with several steps (litres, metres, money); 2 × No working: the lesson has no line of maths.

**Decimal Units of Measurement** (67 not served of 148).
Board reasons: 67 × bar no recipe matches the lesson.
Shapes: 55 × Measurement puzzles (overlaps, cuts, posts, leaks); 4 × No working: the lesson has no line of maths; 3 × Clock times, durations, calendars; 2 × Key is "None of these", "All of these" or "data inadequate".

**Algebraic Expressions** (68 not served of 171).
Shapes: 42 × Write an expression or equation from words (answer has letters); 12 × Simplify, expand or divide expressions (answer has letters); 7 × Expression stories with a number answer; 5 × Value of an expression when the letters are given.

**Equations** (34 not served of 177).
Shapes: 29 × Equations the generator refuses (fractions, unknown under a bar, negatives, traps); 3 × Form the equation from words (answer is an equation); 2 × Key is "None of these", "All of these" or "data inadequate".

**Puzzles & Magic Squares** (49 not served of 119).
Shapes: 16 × Expressions with "of" and fractions; 14 × Expressions the board refuses (negative middle results, long lines); 12 × Which expression has the greatest or least value, or equals a number; 4 × No working: the lesson has no line of maths.

**Sequence & Series** (32 not served of 139).
Shapes: 8 × Other; 8 × The nth term of an arithmetic sequence: first + (n − 1) × difference; 6 × Next term or missing term, constant difference; 2 × Growing differences (differences go up by a fixed step).

**Measurement of Time & Calendar** (32 not served of 122).
Board reasons: 32 × bar no recipe matches the lesson.
Shapes: 22 × Clock times, durations, calendars; 8 × Measurement puzzles (overlaps, cuts, posts, leaks); 1 × Key is "None of these", "All of these" or "data inadequate"; 1 × No working: the lesson has no line of maths.

**Angles** (75 not served of 201).
Shapes: 21 × Clock hands; 19 × Turning to face a direction (compass); 15 × Complements and supplements (including with letters); 8 × No working: the lesson has no line of maths.

**Triangles** (73 not served of 176).
Shapes: 51 × Angles from the 180° rule (ratios, isosceles, exterior); 10 × Name the type of triangle (answer in words); 9 × No working: the lesson has no line of maths; 2 × Other triangle questions.

**Quadrilaterals** (66 not served of 222).
Shapes: 16 × Other area and perimeter questions (regular polygons, decimals); 14 × Tiles, cost per square metre, how many fit; 13 × No working: the lesson has no line of maths; 10 × Side from perimeter or area (then the other measure).

**Circle** (50 not served of 114).
Shapes: 20 × Circles (circumference with π); 15 × Paths, borders, cut-outs and painted walls (outer minus inner); 11 × No working: the lesson has no line of maths; 2 × Two shapes with equal perimeter or area.

**Data Handling & Graphs** (55 not served of 89).
Board reasons: 55 × bar no recipe matches the lesson.
Shapes: 22 × Multi-step money and quantity word problems; 13 × Needs the printed figure (the question points at a picture); 10 × Averages; 9 × No working: the lesson has no line of maths.

**Squares & Square Roots** (46 not served of 121).
Shapes: 13 × Other; 10 × Least number to add or subtract to reach a perfect square (or how many are left over); 8 × Which option is a perfect square (or not a square); 6 × Square story with several steps (trays, rangoli, gardens, money).

**Ratio & Proportion** (40 not served of 96).
Board reasons: 40 × bar no recipe matches the lesson.
Shapes: 16 × Unitary method: cost or amount for a new quantity (direct); 8 × Other ratio questions; 5 × Other; 5 × Three people in a ratio, or two ratios joined.

**Age Problems** (26 not served of 81).
Shapes: 24 × Ages later or earlier; 2 × Long sums in a story, patterns and carry questions.

**Counting & Arrangements** (37 not served of 97).
Shapes: 16 × Other; 9 × No working: the lesson has no line of maths; 3 × Games, handshakes, pairs; 3 × How many n-digit numbers (all, odd, even) there are.

## 4. What the unserved questions are, topic by topic

Groups come from deterministic rules (`scripts/living/classify.ts`): the first rule that matches wins. "Figure" counts questions whose text points at a printed figure / questions whose lesson draws a figure. "Regular" is a judgement after reading the questions: could one generator follow the lesson's steps?

### Number System & Place Value (`gr4_numbers`): 62 not served

| Group | Count | Figure | Regular | Family | Examples | Why |
|---|---:|---|---|---|---|---|
| No working: the lesson has no line of maths | 2 | 0 / 0 | no | never: words only | `Q_CH01_013` Which of the following is NOT a valid Roman numeral?<br>`Q_CH01_015` Write 23,45,678 in words (Indian system). | Nothing to animate: the lesson explains in words only. |
| Form the greatest or smallest number from given digits (odd, even, n-digit) | 4 | 0 / 1 | yes | Place board, digits | `EXT_G4_FP_2025_002` Difference between greatest and smallest number using all Roman Lette…<br>`G4A_NUMBERS_016` What is the smallest 5-digit odd number in which all five digits are…<br>`PYQ_2018_Q22` Using the digits 7, 4, 3, and 0 each only once, how many four-digit e… | Sort the digits into the chart from the left, fix the last place for odd or even: one rule set. |
| Place value, face value, expanded form, interchanging digits | 9 | 0 / 7 | yes | Place board, digits | `EXT_G4_FP_2021_031` Number 6★74★3: difference between place values of ★. ★ is same digit.<br>`G4A_NUMBERS_024` A two-digit number is added to the number made by swapping its digits…<br>`PYQ_2019_Q10` What will be the digit in the ten thousands place of the difference o… | The place board's chart; these miss its exact line patterns (two numbers, swaps, a key that is not one number). |
| The nth odd or even number before or after a number (often with a letter) | 6 | 0 / 3 | partly | Sequence strip | `EXT_G4_FP_2025_036` Greatest 3-digit even number − smallest 3-digit odd number in Roman N…<br>`G4A_NUMBERS_011` The successor of a number is 20,000. What is the predecessor of the s…<br>`PH3_EXT_G4_FP_2016_020_03_b` How many odd numbers are there from 50 to 90? | Jumps of 2 on the strip; the letter answers ("f + 40") need the strip to carry a letter. |
| Roman numerals and number names | 19 | 0 / 10 | no | — | `EXT_G4_FP_2020_027` Roman Numeral for 1945?<br>`G4A_NUMBERS_007` Which of these shows the Roman numerals XL, LX, XIV and XLIV in ascen…<br>`PYQ_2017_Q33` Of the following Roman Numeral which is correctly written? | Words and symbols, not working. |
| Counting digits or numbers (how many times a digit is written, how many numbers) | 3 | 0 / 0 | partly | Counting boxes | `G4A_NUMBERS_014` Riya writes all the numbers from 1 to 100. How many times does she wr…<br>`G4A_NUMBERS_023` A printer numbers the pages of a book from 1 to 120. How many digits…<br>`Q_CH01_007` The number 5,43,21,678 has how many digits? | Counting boxes by blocks. |
| Number puzzles (palindromes, reversed digits, clues) | 19 | 0 / 7 | no | — | `G4A_NUMBERS_004` In the Indian system a number is written as 3,05,40,000. How is the s…<br>`G4A_NUMBERS_025` A 4-digit number reads the same forwards and backwards, like 2552. It…<br>`Q_CH01_006` Round 4,567 to the nearest hundred. | Trial and reasoning, each its own. |

### Factors & Multiples (`gr4_factors`): 76 not served

| Group | Count | Figure | Regular | Family | Examples | Why |
|---|---:|---|---|---|---|---|
| No working: the lesson has no line of maths | 7 | 0 / 0 | no | never: words only | `G4A_FACTORS_021` What is the smallest number that has exactly 6 factors?<br>`Q_CH06_009` Which pair of numbers is co-prime?<br>`Q_CH06_019` A number is divisible by 5 if its last digit is: | Nothing to animate: the lesson explains in words only. |
| Key is "None of these", "All of these" or "data inadequate" | 3 | 0 / 1 | partly | — | `EXT_G4_FP_2022_036` Number 9★3★ divisible by 11, digit at ★ place is same. Find digit.<br>`EXT_G4_FP_2024_008` Square of sum of one-digit prime numbers?<br>`EXT_G4_FP_2024_027` 5-digit number A048A divisible by 11, digit at A place is same. A=? | A board must end on the keyed answer; it could only animate the working and hand back to the lesson to say "none of these". |
| Bells, lights or dogs together again: LCM, then a clock time | 2 | 0 / 0 | yes | Factor tree, more shapes | `G4A_FACTORS_007` Three decoration lights blink at different speeds: one every 4 second…<br>`G4A_FACTORS_024` Buses to Pune leave a bus stand every 12 minutes, starting at 7:00 in… | LCM from trees, then add minutes to a start time: a fixed two-part shape. |
| LCM or HCF with a remainder | 4 | 0 / 0 | yes | Factor tree, more shapes | `G4A_FACTORS_005` A sweet shop packs laddoos 8 in a box, with none left over. Which of…<br>`G4A_FACTORS_019` Rohan has some marbles. When he puts them in groups of 4, or groups o…<br>`G4A_FACTORS_025` Rina has fewer than 50 sweets. When she packs them in fives, 3 sweets… | LCM + r or HCF of (n − r): one extra step. |
| HCF or LCM of three numbers (often then how many each) | 12 | 0 / 3 | yes | Factor tree, more shapes | `EXT_G4_FP_2023_026` Sum of first 10 two-digit prime numbers in Roman Numerals?<br>`G4A_FACTORS_031` A number is a factor of 60. It is a multiple of 4. It is not a multip…<br>`PYQ_2019_Q04` In writing all the prime numbers between 1 and 100, how many times wo… | Three trees and a three-circle Venn; then each number ÷ HCF. Answers often have two parts ("60 bags, 12 each"). |
| HCF of large numbers by differences or division, and HCF or LCM of two numbers the tree refuses | 1 | 0 / 0 | partly | Factor tree, more shapes | `EXT_G4_FP_2020_020` HCF of 24 and 72? | Difference or long-division method rather than trees. |
| Other HCF and LCM stories | 47 | 0 / 6 | partly | Factor tree, more shapes | `EXT_G4_FP_2020_007` Product of smallest prime >50 and greatest prime <50?<br>`G4A_FACTORS_001` Which of these numbers is a factor of 36?<br>`G4B_FACTORS_057` Which one of these numbers does 12 divide exactly? | Two-number stories with a second step. |
| Other | 47 | 0 / 6 | no | — | `EXT_G4_FP_2020_007` Product of smallest prime >50 and greatest prime <50?<br>`G4A_FACTORS_001` Which of these numbers is a factor of 36?<br>`G4B_FACTORS_057` Which one of these numbers does 12 divide exactly? | No rule matched. |

### Fractions (`gr4_fractions`): 56 not served

| Group | Count | Figure | Regular | Family | Examples | Why |
|---|---:|---|---|---|---|---|
| No working: the lesson has no line of maths | 1 | 0 / 1 | no | never: words only | `Q_CH07_001` Which of the following are like fractions? | Nothing to animate: the lesson explains in words only. |
| Key is "None of these", "All of these" or "data inadequate" | 1 | 0 / 0 | partly | — | `EXT_G4_FP_2025_011` What fraction of a day is 72 minutes? | A board must end on the keyed answer; it could only animate the working and hand back to the lesson to say "none of these". |
| Compare or order fractions (which is greater, smallest, between two) | 11 | 0 / 7 | yes | Fraction wall, more shapes | `EXT_G4_FP_2022_006` If W=X=Y=Z, find smallest fraction: W/23, Y/29, X/17, Z/13.<br>`G4A_FRACTIONS_005` Arrange from smallest to greatest: 3/4, 5/8, 7/12, 2/3<br>`G4A_FRACTIONS_033` Which fraction is exactly halfway between 1/4 and 2/3? | Common denominator rows on the wall, then compare: one method. |
| Missing number in equivalent fractions | 6 | 0 / 1 | yes | Fraction wall, more shapes | `EXT_G4_FP_2020_002` 1/9+1/18=1/□. Find □.<br>`G4A_FRACTIONS_024` 1/4 + 1/6 − 1/□ = 1/3. Which number goes in the box?<br>`PYQ_2019_Q09` In the following pairs of fractions, which pair of fractions is Not E… | Find the scale factor, apply it to the top: identical lessons. |
| Fractions of what is left, in turn (find the whole) | 9 | 0 / 7 | partly | Fraction wall, more shapes | `G4A_FRACTIONS_001` A jug holds 7/8 litre of lassi. Meena pours out 5/12 litre for her br…<br>`G4A_FRACTIONS_022` In a basket of mangoes, 2/5 are ripe, 1/3 are raw and the remaining 1…<br>`G4A_FRACTIONS_030` Rita needs 3/4 m of ribbon to wrap one gift. She has 6 1/2 m of ribbo… | Bars for each step backwards; the stories differ in order. |
| Fraction equations (what must be added, y − 3/4 = ...) | 2 | 0 / 1 | yes | Equations board, more shapes | `EXT_G4_FP_2023_013` What should be added to 3/8 to get 8/3?<br>`G4A_FRACTIONS_031` What must be added to 1/2 + 1/4 + 1/8 + 1/16 to make exactly 1? | The equations board with exact fractions (SCALE-UP step E). |
| Long fraction expressions (brackets, several operations) | 7 | 0 / 4 | partly | Expressions board, more shapes | `EXT_G4_FP_2021_002` Find ★: 2/7+2/7+2/7=★/21<br>`EXT_G4_FP_2025_039` Three fractions with same denominator. Numerators 5, 8, 11. Sum=2. De…<br>`G4A_FRACTIONS_013` Anu drank 1/2 litre of water in the morning, 3/4 litre in the afterno… | The equals ladder with fractions; long lines on a phone. |
| Fraction word problems | 2 | 0 / 0 | partly | Fraction wall, more shapes | `G4A_FRACTIONS_025` A tank has 10 litres of water. In the morning 3 3/4 litres are used a…<br>`G4A_FRACTIONS_035` Asha, Bela and Charu have the same homework. Asha has finished 5/6 of… | Fraction of a quantity with an extra step. |
| Other fraction questions | 17 | 0 / 7 | partly | Fraction wall, more shapes | `EXT_G4_FP_2024_033` What fraction of 2-digit numbers are 2-digit square numbers?<br>`G4A_FRACTIONS_017` 3 pizzas are shared equally among 4 children. Each child eats only ha…<br>`G4B_FRACTIONS_044` What fraction of an hour is 36 minutes? | Mixed. |
| Other | 17 | 0 / 7 | no | — | `EXT_G4_FP_2024_033` What fraction of 2-digit numbers are 2-digit square numbers?<br>`G4A_FRACTIONS_017` 3 pizzas are shared equally among 4 children. Each child eats only ha…<br>`G4B_FRACTIONS_044` What fraction of an hour is 36 minutes? | No rule matched. |

### Operations & BODMAS (`gr4_operations`): 69 not served

| Group | Count | Figure | Regular | Family | Examples | Why |
|---|---:|---|---|---|---|---|
| Key is "None of these", "All of these" or "data inadequate" | 2 | 0 / 0 | partly | — | `EXT_G4_FP_2023_039` Brackets for BODMAS: 16+24÷4+6×2=40<br>`PYQ_2018_Q05` According to the BODMAS Rule, which of the following is correct? | A board must end on the keyed answer; it could only animate the working and hand back to the lesson to say "none of these". |
| Missing digits in a column sum (letters, boxes, stars) | 4 | 0 / 0 | partly | Place board, digits | `EXT_G4_FP_2025_033` 2+4+6+8+12+16 □ 8×7. Insert sign.<br>`G4A_OPERATIONS_015` In 12 □ 6 □ 2 = 9, each box holds one of the signs +, −, × or ÷. The…<br>`G4A_OPERATIONS_021` Which sign must go in the box to make this true? 6 + 12 □ 3 × 2 = 12… | Column by column with carries on the place board; letter puzzles (different letters, different digits) need trial. |
| Long sums in a story, patterns and carry questions | 63 | 0 / 22 | no | — | `BOOST_EXT_G5_WS_B2_018_05` Siddharth buys 7 notebooks at Rs.9 each. What is the total cost?<br>`G4A_OPERATIONS_019` A farmer packs 500 oranges into boxes that hold 24 oranges each. He f…<br>`Q_CH09_009` 35 × 12 = 35 × 10 + 35 × ? | Each its own. |

### Decimal Fractions (`gr4_decimals`): 79 not served

| Group | Count | Figure | Regular | Family | Examples | Why |
|---|---:|---|---|---|---|---|
| No working: the lesson has no line of maths | 2 | 0 / 2 | no | never: words only | `G4A_DECIMALS_001` In the number 536.429, which digit is in the hundredths place?<br>`Q_CH11_020` In the number 45.783, the digit 8 is in which place? | Nothing to animate: the lesson explains in words only. |
| Key is "None of these", "All of these" or "data inadequate" | 1 | 0 / 0 | partly | — | `EXT_G4_FP_2025_016` Solve: 19.19−7.62+4.37−8.95 | A board must end on the keyed answer; it could only animate the working and hand back to the lesson to say "none of these". |
| Decimal place value, comparing, writing tenths | 25 | 0 / 23 | yes | Place board, digits | `BOOST_EXT_G4_FP_2017_011_06` Neha buys 5 rulers at Rs.5 each and pays Rs.50. How much change does…<br>`G4A_DECIMALS_010` Aman has 8 rupees and 5 paise. How is this amount written in rupees?<br>`PYQ_2016_Q30` The sum of the smallest and the greatest numbers of the following: 0.… | Decimals in the place chart; these lessons have no column sum for the board to take. |
| Decimal stories with several steps (litres, metres, money) | 8 | 0 / 6 | partly | Money ledger | `G4A_DECIMALS_036` A bottle full of oil weighs 2.35 kg. When exactly half of the oil has…<br>`G4A_DECIMALS_042` A decimal number is written as 4.□□, with one digit in each box. The…<br>`G4A_DECIMALS_052` Four friends go to a tea stall. A cup of tea costs ₹12.50 and a samos… | Chains of decimal sums; each step is a place-board column. |
| Decimal reasoning (calculator slips, ÷ 0.25) | 43 | 0 / 16 | no | — | `EXT_G4_FP_2020_012` Express 8 hrs 45 min as decimal fraction:<br>`G4A_DECIMALS_027` 3 litres of juice are poured equally into 8 glasses. How much juice i…<br>`G4B_DECIMALS_034` 36.5 ÷ 1000 = ? | Reasoning about operations. |
| Other | 43 | 0 / 16 | no | — | `EXT_G4_FP_2020_012` Express 8 hrs 45 min as decimal fraction:<br>`G4A_DECIMALS_027` 3 litres of juice are poured equally into 8 glasses. How much juice i…<br>`G4B_DECIMALS_034` 36.5 ÷ 1000 = ? | No rule matched. |

### Decimal Units of Measurement (`gr4_units`): 67 not served

| Group | Count | Figure | Regular | Family | Examples | Why |
|---|---:|---|---|---|---|---|
| No working: the lesson has no line of maths | 4 | 0 / 0 | no | never: words only | `G4A_UNITS_042` Which unit is best for measuring the weight of a watermelon?<br>`G4A_UNITS_043` Which of these lengths is the longest?<br>`Q_CH12_001` To measure the perimeter of a classroom, which of the following units… | Nothing to animate: the lesson explains in words only. |
| Key is "None of these", "All of these" or "data inadequate" | 2 | 0 / 0 | partly | — | `EXT_G4_FP_2023_024` 100 decigrams + 300 decagrams = ___ grams<br>`EXT_G4_FP_2025_034` 160 hectogram rice distributed among 25 people. Each gets ___ grams. | A board must end on the keyed answer; it could only animate the working and hand back to the lesson to say "none of these". |
| Convert between units (mm, cm, m, km; g, kg; ml, litre) | 1 | 0 / 0 | yes | Unit ladder | `EXT_G4_FP_2024_040` Convert 29 decameters to centimeters. | One step on the ladder (× or ÷ by 10, 100, 1000); the bar board left unit conversions on their table lessons. |
| How many containers can be filled (convert, then divide with remainder) | 2 | 0 / 0 | yes | Unit ladder | `G4_C_UNITS_025` A tank holds 6 litres of juice. How many bottles of 400 ml each can b…<br>`Q_CH11_018` A ribbon is 6.9 metres long. How many pieces of 3 cm each can be cut… | Convert to the small unit, divide, report the remainder: a fixed shape. |
| Clock times, durations, calendars | 3 | 0 / 0 | partly | Unit ladder | `G4A_UNITS_018` A leaking tap drips 5 ml of water every minute. How many litres of wa…<br>`G4A_UNITS_027` A plumber cuts a pipe 12 m long into pieces that are each 1 m 50 cm l…<br>`G4A_UNITS_029` An empty tank holds 50 litres. A tap pours 4 litres of water into it… | A timeline in hours and minutes; the puzzles add gains, losses and time zones. |
| Measurement puzzles (overlaps, cuts, posts, leaks) | 55 | 0 / 1 | no | — | `EXT_G4_FP_2020_029` Gold ring 5g 15mg as decimal grams?<br>`G4A_UNITS_015` Rina needs 150 laddoos for a function. The shop sells laddoos only in…<br>`G4_C_UNITS_005` How many metres are there in 6 hm, 9 dam and 7 m? | Each puzzle has its own trick (fence posts, overlaps, one more cut); nothing shared to generate. |

### Algebraic Expressions (`gr4_algebra`): 68 not served

| Group | Count | Figure | Regular | Family | Examples | Why |
|---|---:|---|---|---|---|---|
| No working: the lesson has no line of maths | 2 | 0 / 1 | no | never: words only | `PYQ_2018_Q37` The side of a square measures (3a + 2b). Its perimeter would be?<br>`Q_CH13_024` Which of the following pairs are unlike terms? | Nothing to animate: the lesson explains in words only. |
| Value of an expression when the letters are given | 5 | 0 / 0 | yes | Expressions board, more shapes | `Q_CH13_001` If a = 3, find the value of a + 4.<br>`Q_CH13_002_V02` If a=3,b=9: a²=?<br>`Q_CH13_005` If a = 3, find the value of a². | Replace the letters, then the equals ladder. |
| Simplify, expand or divide expressions (answer has letters) | 12 | 0 / 5 | partly | Expressions board, more shapes | `EXT_G4_WS2_CH13_004` What is 4 more than the sum of a and b?<br>`G4A_ALGEBRA_009` Anu is x years old. Her father's age is 4 years more than three times…<br>`PYQ_2017_Q18` The sum of the ages of a mother and daughter 5 years ago was 5x. How… | Like terms and the distributive law with letters; the lessons check with a number instead of moving terms. |
| Write an expression or equation from words (answer has letters) | 42 | 0 / 25 | no | — | `EXT_G4_FP_2020_037` Rectangle: length=breadth+2. Breadth=a+2. Perimeter?<br>`G4A_ALGEBRA_016` The letter p stands for an odd number. Which of these is always a mul…<br>`PYQ_2016_Q20` If 'P' represents an odd number, then the 17th odd number coming afte… | Translation from words; the lessons try numbers, there is no working to animate. |
| Expression stories with a number answer | 7 | 0 / 5 | partly | Expressions board, more shapes | `EXT_G4_WS2_CH13_002` Mann reads k pages in an hour. How many pages can he read in 6 hours?<br>`G4A_ALGEBRA_019` Anu has (5k + 3) rupees and Bala has (3k + 11) rupees, where k is a w…<br>`G4A_ALGEBRA_026` The value of 3x + 2 is 20. What is the value of 3(x + 2)? | Build the expression, then evaluate. |

### Equations (`gr4_equations`): 34 not served

| Group | Count | Figure | Regular | Family | Examples | Why |
|---|---:|---|---|---|---|---|
| Key is "None of these", "All of these" or "data inadequate" | 2 | 0 / 0 | partly | — | `EXT_G4_FP_2023_011` If 3x+7=38, then 6x+7=?<br>`EXT_G4_FP_2023_028` If m+n=18, n+p=24, m+p=36, find value of p. | A board must end on the keyed answer; it could only animate the working and hand back to the lesson to say "none of these". |
| Form the equation from words (answer is an equation) | 3 | 0 / 0 | no | — | `G4A_EQUATIONS_012` Gopal is x years old. His sister is 3 years younger than Gopal. Their…<br>`IPMTB_grade5_ch08_q002` The number when divided by 7 gives 25. What will be the equation?<br>`Q_CH14_017` If x = 5, which equation is TRUE? | Translation from words; nothing to solve. |
| Equations the generator refuses (fractions, unknown under a bar, negatives, traps) | 29 | 0 / 4 | partly | Equations board, more shapes | `EXT_G4_FP_2020_005` Find x: 3x−7=8−2x<br>`G4A_EQUATIONS_021` Asha and Bina both start with the same number. Asha adds 8 to it and…<br>`G4_C_EQUATIONS_017` Solve the equation 4(x − 5) = x + 7. What is the value of x? | Listed in SCALE-UP: each needs its own generator step. |
| Other | 29 | 0 / 4 | no | — | `EXT_G4_FP_2020_005` Find x: 3x−7=8−2x<br>`G4A_EQUATIONS_021` Asha and Bina both start with the same number. Asha adds 8 to it and…<br>`G4_C_EQUATIONS_017` Solve the equation 4(x − 5) = x + 7. What is the value of x? | No rule matched. |

### Puzzles & Magic Squares (`gr4_puzzles`): 49 not served

| Group | Count | Figure | Regular | Family | Examples | Why |
|---|---:|---|---|---|---|---|
| No working: the lesson has no line of maths | 4 | 0 / 2 | no | never: words only | `G4A_PUZZLES_005` Amit is taller than Bina. Bina is taller than Chetan. Divya is shorte…<br>`G4A_PUZZLES_013` Isha, Jay, Kiran and Lata each have one pet: a cat, a dog, a parrot a…<br>`G4A_PUZZLES_017` Five children ran a race. Dev finished after Farah but before Esha. H… | Nothing to animate: the lesson explains in words only. |
| Which expression has the greatest or least value, or equals a number | 12 | 0 / 7 | yes | Expressions board, more shapes | `EXT_G4_FP_2022_005` 2-digit × 3-digit: (*8)×(**7). Which can be product?<br>`G4A_PUZZLES_007` Two signs are missing: 8 __ 4 __ 2 = 10. Which two signs, in this ord…<br>`G4A_PUZZLES_022` I am a 3-digit number. My hundreds digit is double my ones digit. My… | Each option on the equals ladder; four short ladders. |
| Expressions with "of" and fractions | 16 | 0 / 10 | yes | Expressions board, more shapes | `EXT_G4_FP_2020_010` Teacher's 3-digit odd number: hundreds digit >8, tens digit 4 more th…<br>`EXT_G4_FP_2024_035` Queue of 63 students. You are 13th from beginning, friend is 19th fro…<br>`Q_CH15_001` In a 3×3 magic square, the sums of each row, column, and diagonal are: | "of" as ×, fractions exact: the ladder with fraction terms. |
| Word problems written as one expression | 3 | 0 / 2 | partly | Expressions board, more shapes | `Q_CH15_004` In this magic square, find A and B. / 9 / 15 / 6 / / A / 10 / 13 / /…<br>`Q_CH15_013` Find the missing number: / 3 / 4 / 25 / / 5 / 7 / 71 / / 6 / 8 / ? /<br>`Q_CH15_025` Rohan makes a 3×3 magic square using 9 consecutive odd numbers starti… | Build the expression from the story, then ladder it. |
| Expressions the board refuses (negative middle results, long lines) | 14 | 0 / 11 | partly | Expressions board, more shapes | `G4A_PUZZLES_003` In the sum 4P + 25 = 71, the letter P stands for one digit, so 4P is…<br>`G4A_PUZZLES_010` In the sum 3P + P8 = 82, the letter P stands for the same digit both…<br>`G4A_PUZZLES_021` In the sum P + P + P = QP, the letters P and Q stand for two differen… | Owner default: negatives refused in nested brackets for now. |
| Other | 14 | 0 / 11 | no | — | `G4A_PUZZLES_003` In the sum 4P + 25 = 71, the letter P stands for one digit, so 4P is…<br>`G4A_PUZZLES_010` In the sum 3P + P8 = 82, the letter P stands for the same digit both…<br>`G4A_PUZZLES_021` In the sum P + P + P = QP, the letters P and Q stand for two differen… | No rule matched. |

### Sequence & Series (`gr4_sequences`): 32 not served

| Group | Count | Figure | Regular | Family | Examples | Why |
|---|---:|---|---|---|---|---|
| Key is "None of these", "All of these" or "data inadequate" | 1 | 0 / 0 | partly | — | `EXT_G4_FP_2022_014` Sum of 7th and 11th even numbers after greatest 2-digit prime? | A board must end on the keyed answer; it could only animate the working and hand back to the lesson to say "none of these". |
| The nth term of an arithmetic sequence: first + (n − 1) × difference | 8 | 0 / 1 | yes | Sequence strip | `EXT_G4_FP_2022_030` 12th term of series 13,15,18,23,30,41...?<br>`G4A_SEQUENCES_001` Look at this number pattern: 2, 50, 5, 46, 8, 42, 11, 38, ... What is…<br>`G4A_SEQUENCES_005` Farid arranges dots in rows to make a triangle. The 1st row has 1 dot… | One formula with a picture (n − 1 jumps); lessons write exactly "(n − 1) × d", then add. |
| Sequence word problem (rows, rings, days) | 2 | 0 / 1 | partly | Sequence strip | `G4A_SEQUENCES_006` Arun saves ₹5 on the first day. Every day after that he saves ₹3 more…<br>`G4A_SEQUENCES_008` Pattern A is 5, 9, 13, 17, ... and goes up by 4 each time. Pattern B… | Usually an arithmetic sequence underneath, but each asks for something different (a term, a sum, how many fit). |
| Sum of an arithmetic sequence (pair the ends) | 2 | 0 / 1 | partly | Sequence strip | `EXT_G4_FP_2021_027` Sum of series 1,3,5,7,...,27?<br>`PYQ_2017_Q05` A man walked a total of 66 km in 6 days. Every day he walked 4 km les… | Pairing first and last is regular; counting the terms first and odd counts vary. |
| Next term or missing term, constant difference | 6 | 0 / 0 | yes | Sequence strip | `EXT_G4_WS2_CH16_017` How many terms are in the sequence: 1, 7, 13, 19, 25, ......., 103?<br>`G4_C_SEQUENCES_041` How many numbers are there in the list 8, 17, 26, ..., 359?<br>`G4_C_SEQUENCES_043` How many numbers are there in the list 15, 19, 23, ..., 259? | Find the difference from two pairs, then add it on: the most regular shape in the chapter. |
| Growing differences (differences go up by a fixed step) | 2 | 0 / 0 | yes | Sequence strip | `EXT_G4_FP_2020_003` Series: 64,81,100,121,... Which number NOT in series?<br>`Q_CH16_009` Find the next two terms: 4, 7, 11, 18, 29, ______, ______ | Two rows of jumps (the differences, then their differences); a fixed method. |
| Which number does not belong (odd one out) | 1 | 0 / 1 | partly | Sequence strip | `Q_CH16_021` Which number does NOT belong: 2, 5, 10, 17, 28, 37 | Differences show the break; the lesson then names the fix. |
| Special patterns: squares, primes, Roman numerals, fractions, repeating cycles, digit patterns | 2 | 0 / 0 | no | — | `EXT_G4_FP_2024_002` (x+9) is 2-digit prime. Find 12th even number after it?<br>`Q_CH16_010` Find the next term in the sequence: 1/5, 2/5, 4/5, 7/5, 11/5, ______ | Each pattern is its own idea; no shared working. |
| Other | 8 | 0 / 1 | no | — | `EXT_G4_FP_2021_030` 59th odd number prior to 726?<br>`PYQ_2016_Q01` Which of the following numbers should replace the ★ in the following…<br>`Q_CH16_004` What is the next number in the sequence: 1, 8, 27, 64, 125, ______ | No rule matched. |

### Measurement of Time & Calendar (`gr4_time`): 32 not served

| Group | Count | Figure | Regular | Family | Examples | Why |
|---|---:|---|---|---|---|---|
| No working: the lesson has no line of maths | 1 | 0 / 1 | no | never: words only | `Q_CH17_022` Rahul celebrated his 5th birthday on 3rd August 2014 which was a Sund… | Nothing to animate: the lesson explains in words only. |
| Key is "None of these", "All of these" or "data inadequate" | 1 | 0 / 1 | partly | — | `EXT_G4_FP_2023_034` Angle between hour and minute hand at 8:30 am? | A board must end on the keyed answer; it could only animate the working and hand back to the lesson to say "none of these". |
| Clock times, durations, calendars | 22 | 0 / 7 | partly | Unit ladder | `EXT_G4_FP_2020_033` At half past six, angle between hour and minute hand?<br>`EXT_G4_WS2_CH17_001` If it takes 10 seconds to print a picture, how many pictures can be p…<br>`G4A_TIME_013` Anil practises the tabla for 40 minutes every day. For how long does… | A timeline in hours and minutes; the puzzles add gains, losses and time zones. |
| Measurement puzzles (overlaps, cuts, posts, leaks) | 8 | 0 / 3 | no | — | `EXT_G4_FP_2021_022` Teacher: angle between hands=45°. What time?<br>`EXT_G4_WS2_CH17_008` How many leap years are there between 1990 and 2004?<br>`PYQ_2018_Q18` Express the time 3 hrs 45 min as decimal fraction | Each puzzle has its own trick (fence posts, overlaps, one more cut); nothing shared to generate. |

### Angles (`gr4_angles`): 75 not served

| Group | Count | Figure | Regular | Family | Examples | Why |
|---|---:|---|---|---|---|---|
| No working: the lesson has no line of maths | 8 | 0 / 4 | no | never: words only | `EXT_G4_WS2_CH18_001` A line segment has how many end points?<br>`EXT_G4_WS2_CH18_003` Three or more points on the same line are called:<br>`G4A_ANGLES_004` Arjun is facing East. He makes a three-quarter turn anticlockwise. Wh… | Nothing to animate: the lesson explains in words only. |
| Key is "None of these", "All of these" or "data inadequate" | 1 | 0 / 1 | partly | — | `EXT_G4_FP_2024_038` Man walking south-west turns clockwise to face north. Degrees turned? | A board must end on the keyed answer; it could only animate the working and hand back to the lesson to say "none of these". |
| Turning to face a direction (compass) | 19 | 0 / 12 | no | — | `EXT_G4_FP_2020_025` Man facing north turns 135° left, then 225° right. Facing?<br>`G4A_ANGLES_015` Farhan is facing North-East. He turns 90° clockwise, then 225° anticl…<br>`G4D_ANGLES_066` Through how many degrees does the hour hand of a clock turn from 12 o… | Owner decision: compass questions keep the ordinary lesson. |
| Clock hands | 21 | 0 / 20 | no | — | `EXT_G4_FP_2024_017` Angle between hour and minute hand at 7:20 pm?<br>`G4D_ANGLES_061` Meena looks at the wall clock at 11:30. What is the smaller angle bet…<br>`Q_CH18_013` At which of these times will the angle between the clock hands be obt… | Owner decision: clock questions keep the ordinary lesson. |
| Complements and supplements (including with letters) | 15 | 0 / 6 | yes | Angle facts on the geometry board | `EXT_G4_FP_2021_029` Angle = (1/5)th of supplementary. Find angle.<br>`G4A_ANGLES_021` Angle P and angle Q are complementary, so they add up to 90°. Angle Q…<br>`PYQ_2016_Q34` Which of the following angle given below could be the supplementary a… | 90 − a or 180 − a; letter answers need the board to carry a letter. |
| Crossing lines and straight angles (vertically opposite, linear pairs, angles round a point) | 2 | 0 / 2 | partly | Angle facts on the geometry board | `G4A_ANGLES_009` Two straight lines cross each other. One of the angles formed is 4 ti…<br>`G4A_ANGLES_019` Two straight lines cross each other and make four angles around the c… | Fixed facts, but the stories add halving and ratio steps in their own order. |
| Answer is a name or a statement (what kind of angle, which statement is true) | 4 | 0 / 4 | no | — | `EXT_G4_WS2_CH18_006` An angle of 180° is called a:<br>`EXT_G4_WS2_CH18_007` What type of angle is 135°?<br>`EXT_G4_WS2_CH18_008` Two angles that add up to 90° are called: | The key is words; the working is a check, not a calculation. |
| Other angle questions (ratios, rays round a point, rangoli stories) | 5 | 0 / 5 | partly | Angle facts on the geometry board | `EXT_G4_FP_2025_013` Angle between hour and minute at 18 minutes past 5?<br>`EXT_G4_WS2_CH18_005` A right angle measures:<br>`G4A_ANGLES_002` A round pizza is cut from the centre into 8 equal slices. Ria eats 3… | Mixed. |
| Other | 5 | 0 / 5 | no | — | `EXT_G4_FP_2025_013` Angle between hour and minute at 18 minutes past 5?<br>`EXT_G4_WS2_CH18_005` A right angle measures:<br>`G4A_ANGLES_002` A round pizza is cut from the centre into 8 equal slices. Ria eats 3… | No rule matched. |

### Triangles (`gr4_triangles`): 73 not served

| Group | Count | Figure | Regular | Family | Examples | Why |
|---|---:|---|---|---|---|---|
| No working: the lesson has no line of maths | 9 | 0 / 9 | no | never: words only | `EXT_G4_WS2_CH19_002` A triangle with all sides equal is called:<br>`G4A_TRIANGLES_002` The angles of a triangle are 35°, 55° and 90°. What kind of triangle…<br>`Q_CH19_016` How many axes of symmetry does a scalene triangle have? | Nothing to animate: the lesson explains in words only. |
| Name the type of triangle (answer in words) | 10 | 0 / 7 | partly | Triangle facts on the geometry board | `EXT_G4_FP_2022_019` Which pair can be isosceles triangle angles?<br>`G4A_TRIANGLES_014` An isosceles triangle has a perimeter of 50 cm. One of its sides is 1…<br>`Q_CH19_006` Which of the following are the measures of the angles of an isosceles… | Work out the angles or sides, then name it; the key is words, so the board must end on a label. |
| Angles from the 180° rule (ratios, isosceles, exterior) | 51 | 0 / 35 | yes | Triangle facts on the geometry board | `EXT_G4_FP_2021_035` Which angles CANNOT be triangle angles?<br>`G4A_TRIANGLES_020` An isosceles triangle has one side of 5 cm and another side of 11 cm.…<br>`G4D_TRIANGLES_061` Which set of three lengths can never be the three sides of one triang… | 180 − the known angles, or 180 ÷ the ratio parts: fixed shapes. |
| Sides: can these make a triangle, possible third side, Pythagoras | 1 | 0 / 1 | partly | Triangle facts on the geometry board | `G4D_TRIANGLES_039` Riya places two equilateral tiles of side 19 cm so that they share on… | Sum and difference of two sides; the right-angle checks square the sides. |
| Other triangle questions | 2 | 0 / 1 | partly | Triangle facts on the geometry board | `G4D_TRIANGLES_055` A triangular piece of paper has an area of 95 sq cm. Its base is 10 c…<br>`G4D_TRIANGLES_060` A carpenter joins three wooden strips end to end to make a triangular… | Mixed. |
| Other | 2 | 0 / 1 | no | — | `G4D_TRIANGLES_055` A triangular piece of paper has an area of 95 sq cm. Its base is 10 c…<br>`G4D_TRIANGLES_060` A carpenter joins three wooden strips end to end to make a triangular… | No rule matched. |

### Quadrilaterals (`gr4_quads`): 66 not served

| Group | Count | Figure | Regular | Family | Examples | Why |
|---|---:|---|---|---|---|---|
| No working: the lesson has no line of maths | 13 | 0 / 10 | no | never: words only | `EXT_G4_WS2_CH20_003` A rectangle has:<br>`G4A_QUADS_022` Which of these statements about quadrilaterals is true?<br>`Q_CH20_018` In a rhombus, the axes of symmetry are: | Nothing to animate: the lesson explains in words only. |
| Sides written with letters (perimeter as an expression) | 1 | 0 / 1 | partly | Expressions board, more shapes | `EXT_G4_FP_2021_038` Perimeter of square a = 28cm. Area of rectangle 3a × 2a? | Add the sides as expressions, then substitute. |
| Two shapes with equal perimeter or area | 3 | 0 / 3 | yes | Area and perimeter, more recipes | `G4A_QUADS_005` A wire is bent into a square of side 18 cm. The same wire is then ben…<br>`G4A_QUADS_019` Rahul has 36 square tiles, each of side 1 cm. He lays all 36 tiles fl…<br>`Q_CH20_015` The area of a square is equal to the area of a rectangle whose length… | Work out one shape, carry the number to the other. |
| Triangles inside area questions (half a rectangle, a missing side, possible perimeters) | 1 | 0 / 0 | partly | Triangle facts on the geometry board | `PYQ_2016_Q29` A square and an equilateral triangle have equal perimeter. Then which… | Triangle inequality or a missing side; small. |
| Side from perimeter or area (then the other measure) | 10 | 0 / 9 | yes | Area and perimeter, more recipes | `EXT_G4_FP_2020_017` Rectangle length 2 more than width. Length=8ft. Area?<br>`G4A_QUADS_017` A rectangle has an area of 24 sq cm. Its length is made 2 times as lo…<br>`PYQ_2017_Q21` The length of a rectangle is twice its breadth and both are natural n… | Half the perimeter minus the length, or area ÷ length: two fixed steps, then often area or perimeter. |
| Paths, borders, cut-outs and painted walls (outer minus inner) | 8 | 0 / 8 | partly | Area and perimeter, more recipes | `EXT_G4_FP_2024_024` Eight equal circles are drawn inside a rectangle in 2 rows of 4. Each…<br>`G4A_QUADS_008` A square sheet of paper has sides of 12 cm. It is cut into two equal…<br>`G4A_QUADS_026` A square sheet of card has sides of 10 cm. A small square of side 4 c… | Outer area minus inner area is regular; the stories add tiles, cans and costs. |
| Tiles, cost per square metre, how many fit | 14 | 0 / 14 | partly | Area and perimeter, more recipes | `G4A_QUADS_007` A floor is 6 m long and 4 m wide. It is covered with square tiles of…<br>`G4D_QUADS_039` Meena puts 5 square tiles of side 2 cm in one straight row, edge to e…<br>`G4D_QUADS_054` A school puts a wire all round its rectangular garden, 25 m by 21 m.… | Area then ÷ or ×. |
| Other area and perimeter questions (regular polygons, decimals) | 16 | 0 / 13 | yes | Area and perimeter, more recipes | `EXT_G4_FP_2022_013` Perimeter of square = 132cm. Area?<br>`G4A_QUADS_003` The perimeter of a rhombus is 52 cm. How long is each side?<br>`Q_CH20_001` The sum of all angles of a quadrilateral is: | Side × count or ÷ count. |
| Other | 16 | 0 / 13 | no | — | `EXT_G4_FP_2022_013` Perimeter of square = 132cm. Area?<br>`G4A_QUADS_003` The perimeter of a rhombus is 52 cm. How long is each side?<br>`Q_CH20_001` The sum of all angles of a quadrilateral is: | No rule matched. |

### Circle (`gr4_circle`): 50 not served

| Group | Count | Figure | Regular | Family | Examples | Why |
|---|---:|---|---|---|---|---|
| No working: the lesson has no line of maths | 11 | 0 / 10 | no | never: words only | `EXT_G4_FP_2020_006` How many diameters of a circle can be drawn from one point on the cir…<br>`EXT_G4_WS2_CH21_005` The boundary of a circle is called the:<br>`Q_CH21_004` The longest chord of a circle is called the: | Nothing to animate: the lesson explains in words only. |
| Sides written with letters (perimeter as an expression) | 1 | 0 / 1 | partly | Expressions board, more shapes | `Q_CH21_017` The area of a circle is 616 cm². Find its radius. (Use π = 22/7) | Add the sides as expressions, then substitute. |
| Two shapes with equal perimeter or area | 2 | 0 / 2 | yes | Area and perimeter, more recipes | `EXT_G4_FP_2022_020` Circumference and area of circle are numerically same. Diameter?<br>`G4A_CIRCLE_011` Two circles are drawn with the same centre. The radius of the big cir… | Work out one shape, carry the number to the other. |
| Triangles inside area questions (half a rectangle, a missing side, possible perimeters) | 1 | 0 / 1 | partly | Triangle facts on the geometry board | `G4A_CIRCLE_017` Three equal circles with centres A, B and C each have a radius of 4 c… | Triangle inequality or a missing side; small. |
| Paths, borders, cut-outs and painted walls (outer minus inner) | 15 | 0 / 14 | partly | Area and perimeter, more recipes | `EXT_G4_FP_2022_033` Eight equal circles are drawn inside a rectangle in 2 rows of 4. Each…<br>`G4A_CIRCLE_022` A circle of radius 7 cm is cut out of a square sheet of paper of side…<br>`G4A_CIRCLE_033` Two round tins, each of radius 7 cm, stand on a table touching each o… | Outer area minus inner area is regular; the stories add tiles, cans and costs. |
| Circles (circumference with π) | 20 | 0 / 16 | partly | Area and perimeter, more recipes | `EXT_G4_FP_2021_024` Area of circle = 3× circumference. Radius?<br>`G4A_CIRCLE_007` Six round bangles, each of radius 4 cm, are placed in a straight row…<br>`G4A_CIRCLE_023` Five points are marked on a circle. Every pair of points is joined by… | The geometry board has no circle yet. |

### Data Handling & Graphs (`gr4_data`): 55 not served

| Group | Count | Figure | Regular | Family | Examples | Why |
|---|---:|---|---|---|---|---|
| Needs the printed figure (the question points at a picture) | 13 | 13 / 13 | no | never: figure-dependent | `G4A_DATA_002` In a pictograph, each picture of a book stands for 5 books sold. Mond…<br>`G4A_DATA_014` In a pictograph of library books, each picture stands for 5 books. Mo…<br>`G4A_DATA_030` A pictograph shows old newspapers collected by two classes. Class 4A… | The numbers live in a figure the lesson cannot read back; a board would have to redraw it exactly. |
| No working: the lesson has no line of maths | 9 | 0 / 4 | no | never: words only | `G4A_DATA_001` Rohit's runs in five cricket matches were: Match 1 34, Match 2 52, Ma…<br>`Q_DH_005` The mode of 3, 5, 7, 5, 9, 5, 2 is:<br>`Q_DH_014` Find the median of: 7, 3, 9, 5, 11. | Nothing to animate: the lesson explains in words only. |
| Two overlapping groups (at least one, both, neither) | 1 | 0 / 1 | partly | Factor tree, more shapes | `G4A_DATA_038` In a class of 40 children, 24 like cricket and 20 like football. 6 ch… | The factor board's Venn could hold counts instead of primes. |
| Averages | 10 | 0 / 5 | partly | Money ledger | `G4A_DATA_023` Meera read 12 pages on Monday, 0 pages on Tuesday, 9 pages on Wednesd…<br>`G4A_DATA_039` The average of five whole numbers is 8. Which of these statements is…<br>`G4A_DATA_046` Five different whole numbers have an average of 11. The greatest of t… | Total = average × count, then take away; varied stories. |
| Multi-step money and quantity word problems | 22 | 0 / 15 | no | Money ledger | `G4A_DATA_004` The number of children present in Class 4 was: Mon 38, Tue 35, Wed 40…<br>`G4A_DATA_026` Children chose their favourite fruit: Mango 18, Apple 9, Banana 12, O…<br>`G4D_DATA_003` The table shows the glasses of lemonade sold at a stall over six days… | Each story has its own chain of 3 to 8 operations. |

### Squares & Square Roots (`gr4_squares`): 46 not served

| Group | Count | Figure | Regular | Family | Examples | Why |
|---|---:|---|---|---|---|---|
| Key is "None of these", "All of these" or "data inadequate" | 1 | 0 / 1 | partly | — | `EXT_G4_FP_2022_022` Least number by which 588 should be multiplied to make a perfect squa… | A board must end on the keyed answer; it could only animate the working and hand back to the lesson to say "none of these". |
| Least number to add or subtract to reach a perfect square (or how many are left over) | 10 | 0 / 1 | yes | Square and root | `EXT_G4_FP_2021_032` By what smallest number must 28 be multiplied to get a perfect square?<br>`G4A_SQUARES_032` A farmer plants his young trees in a square, with the same number in…<br>`G4B_SQUARES_031` What is the smallest number by which 180 must be multiplied to get a… | Bracket the number between two consecutive squares, then subtract: the same three steps every time. |
| Next perfect square: add a border (2n + 1) or step to a bigger square | 1 | 0 / 0 | partly | Square and root | `G4A_SQUARES_005` What is the next perfect square after 49? | The idea is regular (n² to (n + 1)²), but the stories ask for different things (the old square, the new one, the gap). |
| Which option is a perfect square (or not a square) | 8 | 0 / 0 | partly | Square and root | `EXT_G4_FP_2021_018` Sum of which pair gives square number?<br>`G4A_SQUARES_041` Some numbers can be made by adding two perfect squares. For example,…<br>`G4B_SQUARES_021` Which of these numbers is a perfect square? 36000, 3600, 360, 3600000 | Each option is bracketed or factor-paired; the board would test four numbers in turn. |
| Square of a number (n × n split into tens and units) | 1 | 0 / 0 | yes | Square and root | `EXT_G4_FP_2024_019` Quotient: smallest 4-digit square ÷ greatest 2-digit even square? | n × n = n × tens + n × units, then add: the place board already does this column multiplication. |
| Square root of a number (or the side of a square from its count or area) | 1 | 0 / 0 | yes | Square and root | `G4A_SQUARES_027` How many perfect squares are there from 1 to 100, counting both 1 and… | Bracket between tens (10 × 10, 20 × 20), try the units digit, check: lessons follow this exactly. |
| Expressions with squares: x² − y², (x + y)², sums of squares, numbers between two squares | 5 | 0 / 0 | yes | Expressions board, more shapes | `EXT_G4_FP_2021_023` Compare: (29)² □ (31)²−(10)²?<br>`EXT_G4_FP_2022_009` Sum of squares of which two gives square?<br>`G4A_SQUARES_022` The squares of two numbers that come one after the other are 144 and… | An equals ladder with powers worked first: the expressions board with one more operation. |
| Square story with several steps (trays, rangoli, gardens, money) | 6 | 0 / 4 | no | Square and root | `EXT_G4_FP_2021_005` In a hall, the chairs are arranged so that the number of rows is equa…<br>`G4A_SQUARES_040` A square floor is covered with 225 tiles, in equal rows and columns.…<br>`G4A_SQUARES_047` Anu picks any odd number greater than 1, squares it and then subtract… | Each story chains a square or root with other operations in its own order; a board could only animate the square step. |
| Other | 13 | 0 / 3 | no | — | `EXT_G4_FP_2023_032` Sum of which two numbers gives a square? 159&165, 198&145, 189&330, n…<br>`G4A_SQUARES_004` A number ends in the digit 7. Which digit does its square end in?<br>`G4A_SQUARES_034` I am a two-digit perfect square. The sum of my two digits is 13. Whic… | No rule matched. |

### Ratio & Proportion (`gr4_ratio`): 40 not served

| Group | Count | Figure | Regular | Family | Examples | Why |
|---|---:|---|---|---|---|---|
| Inverse variation (men and days, same work, speed and time) | 1 | 0 / 0 | yes | Ratio (unitary) table | `G4A_RATIO_032` 8 workers can paint a school in 12 days, all working at the same spee… | Keep the product (men × days), then divide: one shape. |
| Three people in a ratio, or two ratios joined | 5 | 0 / 3 | partly | Ratio (unitary) table | `G4A_RATIO_014` ₹ 120 is shared among Amit, Bina and Chetan in the ratio 1 : 2 : 3. H…<br>`G4A_RATIO_020` What is the ratio 18 : 24 : 30 in its simplest form?<br>`G4A_RATIO_028` 96 sweets are shared among three children in the ratio 1 : 3 : 4. Wha… | One tape of a + b + c parts is regular; joining two ratios (a : b and b : c) adds a step. |
| A ratio that changes after more is added | 5 | 0 / 1 | partly | Per-cent bar, more recipes | `G4A_RATIO_018` 45 mangoes are shared between Kiran and Leela in the ratio 4 : 5. How…<br>`G4A_RATIO_044` Some sweets are shared between Anu and Bala in the ratio 3 : 4, with…<br>`G4_C_RATIO_018` In a class, the ratio of boys to girls is 4 : 7. There are 12 more gi… | Bar model with an extra piece; the stories differ. |
| Unitary method: cost or amount for a new quantity (direct) | 16 | 0 / 8 | yes | Ratio (unitary) table | `G4A_RATIO_003` 4 notebooks cost ₹ 60. How many rupees does 1 notebook cost?<br>`G4A_RATIO_025` Asha's money and Bina's money are in the ratio 2 : 3. Bina's money an…<br>`G4A_RATIO_036` A carpenter takes 12 minutes to cut a long wooden pole into 4 pieces.… | Divide to one, multiply up; the bar recipe refuses decimal unit values and dozens, the table would not. |
| Other ratio questions | 8 | 0 / 2 | partly | Per-cent bar, more recipes | `G4A_RATIO_001` A class has 12 boys and 18 girls. What is the ratio of boys to girls…<br>`G4A_RATIO_005` Which of these ratios is equal to 2 : 3?<br>`G4A_RATIO_012` A kabaddi club has 20 children. 8 of them are girls. What is the rati… | Bar model ratio with an untidy step. |
| Other | 5 | 0 / 0 | no | — | `BOOST_EXT_G4_WS2_CH17_003_06` If 4 : 7 = 8 : x, find x.<br>`BOOST_EXT_G4_WS2_CH17_003_08` If 3 : 6 = 6 : x, find x.<br>`G4A_RATIO_030` To make green paint, a painter mixes 2 tins of blue with every 3 tins… | No rule matched. |

### Age Problems (`gr4_ages`): 26 not served

| Group | Count | Figure | Regular | Family | Examples | Why |
|---|---:|---|---|---|---|---|
| Ages later or earlier | 24 | 0 / 7 | yes | Money ledger | `BOOST_EXT_G4_FP_2016_010_07` Arjun is 47 years old and Riya is 9 years old. What was the differenc…<br>`G4A_AGES_008` Ravi is 12 years old now. In how many years will he be 20 years old?<br>`G4A_AGES_031` A mother was 28 years old when her twin daughters were born. Today th… | Each age moves by the same years. |
| Long sums in a story, patterns and carry questions | 2 | 0 / 1 | no | — | `G4A_AGES_022` Aman is twice as old as Bhavna. Four years ago, Aman was three times…<br>`G4A_AGES_024` Neel says that in 6 years he will be twice as old as he was 2 years a… | Each its own. |

### Counting & Arrangements (`gr4_counting`): 37 not served

| Group | Count | Figure | Regular | Family | Examples | Why |
|---|---:|---|---|---|---|---|
| Needs the printed figure (the question points at a picture) | 1 | 1 / 1 | no | never: figure-dependent | `G4A_COUNTING_021` A big triangle has two straight lines drawn from its top corner down… | The numbers live in a figure the lesson cannot read back; a board would have to redraw it exactly. |
| No working: the lesson has no line of maths | 9 | 0 / 0 | no | never: words only | `G4A_COUNTING_004` How many 2-digit numbers end in the digit 5?<br>`G4A_COUNTING_039` Anu and Bala stand in a line, one behind the other. In how many diffe…<br>`G4A_COUNTING_045` Anu, Binu and Charu stand in a row. Writing A for Anu, B for Binu and… | Nothing to animate: the lesson explains in words only. |
| Digits used to number the pages of a book | 2 | 0 / 0 | yes | Counting boxes | `G4A_COUNTING_009` The pages of a small story book are numbered from 1 to 25. How many d…<br>`G4A_COUNTING_024` The pages of a book are numbered starting from 1. In all, 129 digits… | Three blocks (1-, 2-, 3-digit pages), count × digits, add: lessons are identical. |
| How many odd or even numbers in a range | 1 | 0 / 0 | yes | Counting boxes | `G4A_COUNTING_006` How many even numbers are there from 1 to 30? | (last − first) ÷ 2 + 1 on a strip; one shape. |
| How many n-digit numbers (all, odd, even) there are | 3 | 0 / 0 | yes | Counting boxes | `G4A_COUNTING_008` How many different 2-digit numbers can you make using only the digits…<br>`G4A_COUNTING_025` How many 2-digit numbers have a tens digit that is bigger than the on…<br>`G4A_COUNTING_026` How many 3-digit numbers have digits that add up to 4? | Boxes for each place with 9, 10, 10, 5 choices: the counting-boxes picture. |
| Arrangements of given digits (how many numbers can be formed) | 2 | 0 / 1 | partly | Counting boxes | `EXT_G4_FP_2024_029` Using digits 1,5,3,7 each once, how many numbers >5000?<br>`G4A_COUNTING_015` A window has 4 small square panes, arranged as 2 rows of 2. Counting… | Boxes with choices multiplied, but zero and repeats change the first box each time. |
| Games, handshakes, pairs | 3 | 0 / 0 | partly | Counting boxes | `EXT_G4_FP_2023_035` 15 people meeting, each shakes hands once. Total handshakes?<br>`G4A_COUNTING_016` 16 players enter a knockout badminton tournament. In every match the…<br>`G4D_COUNTING_004` In a chess club of 10 players, every player plays every other player… | n(n − 1) ÷ 2 with a tree; rare. |
| Other | 16 | 0 / 2 | no | — | `G4A_COUNTING_001` How many whole numbers are there from 15 to 42, counting both 15 and…<br>`G4A_COUNTING_018` Sunita walks up from the 1st floor to the 4th floor and climbs 48 ste…<br>`G4A_COUNTING_033` Aman writes all the numbers from 1 to 100. How many times does he wri… | No rule matched. |

## 5. What new boards would unlock (generated ranking)

Ranked by questions in regular or partly regular groups. "Likely" assumes 85% of regular and 50% of partly regular questions end up served (the boards built so far reached 60% to 93% of their target groups). "Stretch" counts questions in irregular groups the family could at best touch.

"Owner-held" counts questions the family would fit but an owner decision keeps on the ordinary lesson for now; they are not in the other columns.

| # | Family | Kind | Regular | Partly | Likely | Stretch | Owner-held | Topics and groups | Draws | Reuses |
|---:|---|---|---:|---:|---:|---:|---:|---|---|---|
| 1 | Area and perimeter, more recipes | extend | 31 | 57 | 55 | 0 | 0 | quads: inverse 10, other 16, composite 8, compare-shapes 3, cost-tiles 14; circle: circle 20, compare-shapes 2, composite 15 | The rectangle stage run backwards (side from perimeter or area), with a path or border cut away (outer minus inner), and two shapes with the same perimeter side by side. | geometry board (rectangle stage, unit squares) |
| 2 | Expressions board, more shapes | extend | 38 | 45 | 55 | 0 | 0 | fractions: expression 7; algebra: story 7, simplify 12, evaluate 5; puzzles: fraction-of 16, compare-options 12, other 14, story 3; quads: algebra 1; circle: algebra 1; squares: square-expression 5 | The equals ladder with powers (5², 2³), fraction-of terms, negative middle results, letters replaced by their values, and several option expressions worked out side by side. | expr board (equals ladder) |
| 3 | Factor tree, more shapes | extend | 18 | 49 | 40 | 0 | 0 | factors: other 47, large-hcf 1, three-numbers 12, remainder 4, bells 2; data: venn 1 | Three trees and a three-circle Venn for HCF or LCM of three numbers, the LCM carried on to a clock time or a count of multiples, and remainders added back. | factor board (tree, Venn, digit rules) |
| 4 | Triangle facts on the geometry board | extend | 51 | 15 | 51 | 0 | 0 | triangles: angle-sum 51, classify 10, sides 1, other 2; quads: triangle-sides 1; circle: triangle-sides 1 | A triangle whose angles fill in from the 180° rule (ratios as one tape of parts, isosceles twins), sides tested against each other, and its type named from what was found. | geometry board; tape for angle ratios |
| 5 | Fraction wall, more shapes | extend | 17 | 28 | 28 | 0 | 0 | fractions: equivalent 6, compare 11, other 17, remaining 9, story 2 | The fraction wall used to compare and order (common denominator rows), find a missing numerator, and take fractions of what is left in turn. | fractions board (fraction wall) |
| 6 | Money ledger | new board | 24 | 18 | 29 | 22 | 0 | decimals: story 8; data: average 10; ages: ages 24 | Two columns, money out and money in, filled line by line from the story, then totalled and compared (profit, loss, short by); signed amounts as gains and losses for integers. | bar board (two compared bars); place column sums for the totals |
| 7 | Place board, digits | extend | 38 | 4 | 34 | 0 | 0 | numbers: place-value 9, form-number 4; operations: missing-digits 4; decimals: concept 25 | Digits dropped into the place chart to make the greatest or smallest number, digit sums added under the chart, two digits swapped to show the change in place value, and missing digits found column by column. | place board (chart, column sums) |
| 8 | Equations board, more shapes | extend | 2 | 29 | 16 | 0 | 0 | fractions: fraction-equation 2; equations: other 29 | The equations board with √x as the unknown (then square it), two equations at once (sum and difference), and equations written from words. | flow board (linear generator) |
| 9 | Sequence strip | new board | 16 | 11 | 19 | 0 | 0 | numbers: nth-odd-even 6; sequences: growing 2, sum 2, nth-term 8, next-ap 6, story 2, odd-one-out 1 | The terms sit in boxes on a strip with a jump arc (+d, ×r) between each pair; the nth term is the first box plus (n − 1) jumps, and a sum pairs the ends. | tape (boxes in a row); expr for the a + (n − 1)d line |
| 10 | Unit ladder | new board | 0 | 25 | 13 | 0 | 3 | units: time 3; time: time 22 | A ladder of units (km, m, cm, mm; kg, g; litre, ml; hours, minutes) where a quantity steps down or up by its factor, then is shared into containers with any remainder shown. | place board slide (× and ÷ by 10, 100, 1000); journey timeline for clock times |
| 11 | Ratio (unitary) table | new board | 17 | 5 | 17 | 0 | 0 | ratio: unitary 16, three-part 5, inverse 1 | Two rows (quantity and cost, men and days) with ÷ and × arrows down to one unit and back up, or a kept product for inverse variation; three-part ratios as one tape. | bar board arithmetic and ledger; tape for three-part ratios |
| 12 | Angle facts on the geometry board | extend | 15 | 7 | 16 | 0 | 0 | angles: comp-supp 15, other 5, crossing 2 | Crossing lines, straight angles, complements and supplements and parallel lines on the twin stage, with each angle filled in as it is found. | geometry board (angle stage, protractor check) |
| 13 | Square and root | new board | 12 | 9 | 15 | 6 | 0 | squares: is-square 8, nearest-square 10, square-of 1, next-square 1, find-root 1 | An n × n square of dots or tiles that is split into tens and units to work out n², bracketed between two known squares to find a root, and grown by one border (2n + 1) to reach the next square. | geometry unit squares; place column × for n × n; tape for the 2n + 1 border |
| 14 | Counting boxes | new board | 6 | 8 | 9 | 0 | 0 | numbers: count-digits 3; counting: handshakes 3, arrangements 2, odd-even-range 1, n-digit-count 3, page-digits 2 | One box per digit place with the number of choices written in it and multiplied; ranges of numbers as a strip counted in steps (odd, even, multiples); page digits by blocks of 1-, 2- and 3-digit numbers. | place chart (digit slots); tape for ranges |
| 15 | Per-cent bar, more recipes | extend | 0 | 13 | 7 | 0 | 0 | ratio: ratio-other 8, ratio-change 5 | The bar board's 100% tape, run backwards (whole from a part, cost price from selling price), as a fraction of the whole (what per cent), or twice in a row (successive changes, discounts). | bar board (tape, percent recipe) |
| 16 | Interest year strip | extend | 0 | 0 | 0 | 0 | 0 |  | One block of interest per year beside the principal, so rate, time or principal is found by dividing the blocks back out; two accounts side by side. | bar board (interest recipe, tape) |
| 17 | Journey board, more shapes | extend | 0 | 0 | 0 | 0 | 0 |  | Two travellers on one road (meeting, racing, who arrives first), a journey in legs with average speed as total distance over total time, and streams. | journey board (road and clock) |

## 6. Coverage reachable if every family is built

"Upper bound" adds every regular and partly regular question to today's served count; "likely" applies the yields above. "Owner-held" questions (section 7) are left out of both.

| Topic | Questions | Served now | + regular | + partly | Upper bound | % | Likely | % | Owner-held |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| Number System & Place Value | 204 | 142 | 13 | 9 | 164 | 80% | 158 | 77% | 0 |
| Factors & Multiples | 245 | 169 | 18 | 48 | 235 | 96% | 208 | 85% | 0 |
| Fractions | 188 | 132 | 19 | 35 | 186 | 99% | 166 | 88% | 0 |
| Operations & BODMAS | 301 | 232 | 0 | 4 | 236 | 78% | 234 | 78% | 0 |
| Decimal Fractions | 155 | 76 | 25 | 8 | 109 | 70% | 101 | 65% | 0 |
| Decimal Units of Measurement | 148 | 81 | 0 | 3 | 84 | 57% | 83 | 56% | 3 |
| Algebraic Expressions | 171 | 103 | 5 | 19 | 127 | 74% | 117 | 68% | 0 |
| Equations | 177 | 143 | 0 | 29 | 172 | 97% | 158 | 89% | 0 |
| Puzzles & Magic Squares | 119 | 70 | 28 | 17 | 115 | 97% | 102 | 86% | 0 |
| Sequence & Series | 139 | 107 | 16 | 5 | 128 | 92% | 123 | 88% | 0 |
| Measurement of Time & Calendar | 122 | 90 | 0 | 22 | 112 | 92% | 101 | 83% | 0 |
| Angles | 201 | 126 | 15 | 7 | 148 | 74% | 142 | 71% | 40 |
| Triangles | 176 | 103 | 51 | 13 | 167 | 95% | 153 | 87% | 0 |
| Quadrilaterals | 222 | 156 | 29 | 24 | 209 | 94% | 193 | 87% | 0 |
| Circle | 114 | 64 | 2 | 37 | 103 | 90% | 84 | 74% | 0 |
| Data Handling & Graphs | 89 | 34 | 0 | 11 | 45 | 51% | 40 | 45% | 0 |
| Squares & Square Roots | 121 | 75 | 17 | 9 | 101 | 83% | 94 | 78% | 0 |
| Ratio & Proportion | 96 | 56 | 17 | 18 | 91 | 95% | 79 | 82% | 0 |
| Age Problems | 81 | 55 | 24 | 0 | 79 | 98% | 75 | 93% | 0 |
| Counting & Arrangements | 97 | 60 | 6 | 5 | 71 | 73% | 68 | 70% | 0 |
| **All Grade 4** | **3166** | **2074** | **285** | **323** | **2682** | **85%** | **2479** | **78%** | **43** |

Topics under 70% even on the likely count: `gr4_decimals`, `gr4_units`, `gr4_algebra`, `gr4_data`.

## 7. Questions no board should serve

| Reason | Questions |
|---|---:|
| words only | 82 |
| figure-dependent | 14 |
| **Total** | **96** |

Held by an owner decision for now (each would fit a family; revisiting the decision makes them reachable):

| Decision | Questions |
|---|---:|
| clock hands keep the ordinary lesson (geometry decision) | 21 |
| compass turns keep the ordinary lesson (geometry decision) | 19 |
| unit conversions keep their table lessons (bar-model decision) | 3 |
| **Total** | **43** |

Groups with no family proposed (reasoning, words, one-off puzzles; they keep the ordinary lesson):

| Group | Questions |
|---|---:|
| Long sums in a story, patterns and carry questions | 65 |
| Measurement puzzles (overlaps, cuts, posts, leaks) | 63 |
| Decimal reasoning (calculator slips, ÷ 0.25) | 43 |
| Write an expression or equation from words (answer has letters) | 42 |
| Other | 42 |
| Roman numerals and number names | 19 |
| Number puzzles (palindromes, reversed digits, clues) | 19 |
| Key is "None of these", "All of these" or "data inadequate" | 15 |
| Answer is a name or a statement (what kind of angle, which statement is true) | 4 |
| Form the equation from words (answer is an equation) | 3 |
| Special patterns: squares, primes, Roman numerals, fractions, repeating cycles, digit patterns | 2 |
| **Total** | **317** |


<!-- census:end -->
