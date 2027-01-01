# Living Maths for Grade 4: question shapes each board serves best

For the agents authoring new Grade 4 questions (Release 4.1). Written 1 Jan 2027 on branch `r41-lm-g4-live`
from the Grade 4 census (`G4-CENSUS.md`) and the served scenes themselves (1,107 of 2,074 served with
`LIVING_GRADES=5,4`, 53%). Goal: a bank of about 3,000 with Living Maths on about 70%.

**Update, same day:** the Grade 4 gate (`src/lib/living/g4Gate.ts`) is now in. With it and this round's board
extensions Grade 4 serves **977 of 2,074 (47%)**; the per-board counts in brackets below are the earlier,
pre-gate ones (current per-topic numbers: `G4-CENSUS.md`). Rules 6, 7, 9 and 10 are what the gate checks. At
3,000 questions, 70% is 2,100 served: about 1,120 more than today, so most of the ~900 new questions need to be
written in a served shape below, and some existing lessons rewritten into one.

## Read this first: what a board actually reads

1. **A board reads the question's "Explain it to me" lesson, not the question.** Every new question needs its
   offline lesson (`data/teach/parts/g4-<topic>.json`, built by `python scripts/teach/validate.py --build`), and
   the board animates only if the lesson is written in one of the shapes below. A good question with a lesson
   written another way gets the ordinary lesson. Copy the lesson pattern of a served example id listed below
   (look it up in `data/teach/parts/g4-*.json`).
2. **The keyed answer is one plain number** (units allowed: "56 m", "₹140", "31°", "5000 g"). Keys like
   "None of these", "All of these", "60 bags, 12 each", words ("isosceles"), letters ("3b − 5a") or an equation
   never get a full scene.
3. **The lesson works before it answers.** A lesson that writes its answer first (a trap or check lesson) gets no
   scene. Write the working lines, then the answer line (tone `answer`).
4. **Every number the board starts from is in the question**, in the same unit as the lesson states it.
5. **Ids.** Some Grade 4 shapes are tried only for Grade 4 ids: use `G4A_<TOPIC>_nnn` (or an id containing `_G4_`).
6. **Grade 4 words only** in the lesson's spoken lines: no "variable", "coefficient", "transpose", "integer",
   "negative number", "LHS/RHS", "simultaneous", "reciprocal", "substitute". The gate sends a scene with such
   words back to the ordinary lesson (the full list is `G4_DISALLOWED_WORDS` in `src/lib/living/g4Gate.ts`).
   "Equation", "term" and "like terms" are Grade 4 words and fine.
7. **No answer hidden in one last sum.** A word problem whose only board step is its final column sum
   ("53 − 48 = 5" after the story was worked in words) is gated off for Grade 4 on this branch: the board should
   animate the idea of the question, not its last subtraction. Make the board step the heart of the question.
8. **No figure-only numbers.** If the numbers live in a printed picture (pictographs, bar graphs), no board can
   serve it.
9. **No negative numbers** anywhere in the working (no "5w − 2(20 − w)" that expands to "−2 × 20"). Grade 4
   equations should balance with whole numbers at every step.
10. **If the board hands back to the lesson, it must have done at least two steps of real working first**
    (`G4_MIN_HANDBACK_STEPS`). One unit change followed by the rest in words, or one calculation on a figure,
    gets the ordinary lesson. Either let the board's shape carry the whole question or keep the question
    single-shape.
11. **Data and counting stories** are served when the whole working is one expression the lesson writes
    on one line ("(44 + 26 + 51 + 56 + 48) ÷ 5", "40 ÷ 5 + 1" posts). Examples: `G4A_COUNTING_003`,
    `G4A_COUNTING_023`. **Clocks and calendars now have their own board** (the time board, below): write the
    opening line in one of its shapes. `G4A_TIME_012` and `Q_CH17_020` moved from the one-sum shape to it.
12. **Litres into glasses** is served per litre for Grade 4 ("20 litres, glasses of 250 ml": a drum, tank,
    bottle, jug, bucket, can or pot in the opening line, "L × 1000 = X", then per litre, then "L × k = n").
    Example: `VAR2_EXT_G4_FP_2021_009_02`.

## Shapes, board by board

Numbers in brackets: served Grade 4 scenes today. "Borrows" is the Grade 5 chapter the topic uses
(`src/lib/living/borrowed.ts`). Most productive targets first.

### Geometry board (220: quads 75, angles 59, triangles 55, circle 31)
Serves best:
- Area or perimeter of a rectangle or square, length and breadth given ("A rectangle is 25 cm long and 16 cm wide.
  What is its area?"). Lesson draws the rectangle with its two sides labelled (one number + unit each). Example:
  `PH3_EXT_G4_FP_2018_012_03`, `Q_CH20_016_V08`.
- Third angle of a triangle from two angles; angles in a ratio (1 : 1 : 4); isosceles twins. Example:
  `Q_CH19_013_V04`, `PH3_EXT_G4_FP_2018_040_03_b`.
- Supplement or complement of an angle (angles on a straight line / in a right angle). Example: `Q_CH20_001_V08`.
- Circle: circumference from radius or diameter with π = 22/7, and back (diameter from circumference). Example:
  `Q_CH21_009`.
Avoid: clock-hand angles and compass turns (owner decision: ordinary lesson), "name the triangle" (word keys),
composite figures that need a printed picture.

### Place-value board (248: operations 90, numbers 64, decimals 63)
Serves best:
- Place value and face value of a digit, and their difference/sum, with a place-value chart figure in the lesson
  ("7 × 1000 = 7000", "Face value of 7 = 7"). Example: `Q_CH01_012`.
- Greatest / smallest number with n digits, with different digits, or from given digits (odd/even last digit).
  Example: `G4A_NUMBERS_002`.
- A column sum that IS the question: add up to four numbers, subtract, multiply by one digit, × or ÷ by 10, 100,
  1000, short division by 2 to 12; decimals lined up by the point ("34.56 + 7.8 + 0.004"). Example: `Q_CH11_014`.
- Which option is greatest / smallest (compared column by column); which option has a given digit sum.
Avoid: Indian lakh/crore words as the key ("ten lakh tens"), the international system (millions), Roman numerals,
multi-step money stories where the board would only do the last sum.

### Expressions board (171: operations 77, algebra 67, ages 12, puzzles 9)
Serves best:
- BODMAS with two to four operations on whole numbers ("18 ÷ 6 + 3 × 6", "29 − 6 × 3 + 5"); brackets fine.
  The lesson's first line of maths is the whole expression. Example: `VAR_EXT_G4_FP_2016_008_03`.
- Value of an expression when the letters are given ("If a = 6, b = 9: a + 4b = ?"), with label lines
  "a = 6", "b = 9" and the expression with letters, then the numbers put in. Example: `Q_CH13_007_V01`.
Avoid: middle results below zero, answers with letters, "which expression has the least value" (hands back).

### Equations board (flow, 109 of 134 equations)
Serves best: one-unknown equations with a whole-number answer: "7x + 17 = 101", "2x − 9 = 5", x on both sides
("z = 12 − 2z"), brackets, a story that the lesson turns into one equation. Example: `BOOST_EXT_G4_FP_2022_021_08`.
Avoid: the unknown under a fraction bar, two equations at once, "form the equation" (answer is an equation),
negative answers. Narrate as "the same on both sides", never "transpose".

### Fractions board (88 of 142)
The lesson's first given line must be one of these forms, exactly:
"3/8 + 1/8 = ?", "5/6 − 1/3 = ?", "Which is greater: 3/4 or 4/6?", "Which is the smallest: 3/4, 3/8, 3/5, 3/2?",
"5/7 = ?/35", "5/8 of 24 = ?", "Aarav: 36 marbles, gives away 1/4", "8 hours = what fraction of a day?".
The lesson's first figure shows the same fractions as bars (or counters). Examples: `VAR2_EXT_G4_FP_2016_025_02`,
`VAR2_EXT_G4_FP_2017_003_03`, `Q_CH07_003`.
Avoid: long fraction expressions with brackets, "fraction of what is left" chains.

### Factor board (81 of 160)
Serves best: HCF or LCM of two numbers ("Find the HCF of 24 and 60"), with a factor tree, prime lines or factor
lists in the lesson; HCF/LCM stories where the lesson's choice names "The HCF of 48 and 60" (bags, rows);
"which number is divisible by 9 / 11" (digit rules). Example: `VAR_EXT_G4_FP_2024_027_03`, `EXT_G4_FP_2020_014`.
Avoid: three numbers (not yet), two-part answers ("12 bags, 5 each").

### Sequence strip (53 of 86 sequences)
Serves best: next or missing term with a constant difference, a constant ratio, or growing differences; the nth
term ("38th term of 12, 19, 26, ..."); the sum of an arithmetic run ("1, 3, 5, ..., 19"). Example:
`EXT_G4_FP_2025_037`, `Q_CH16_006`. One rule must fit every printed term.

### Bar board (63: ratio 21, ages 17, units 16, data 8)
Serves best: average of a list; divide N in the ratio a : b; ages moved together ("sum of their ages after 10
years"), "3 times as old"; dozens and scores; equal groups ("5 bags, each 8 kg 500 g, total in grams"); profit
per cent on a cost. Examples: `VAR_EXT_G4_FP_2016_032_05`, `VAR_EXT_G4_FP_2023_010_03`, `BOOST_EXT_G4_FP_2017_018_06`.

### Unit ladder (31 of 103 units)
Serves best: one conversion "5 kg = ? g", "2000 ml = ? litres" (the lesson's first maths line is "5 × 1000 =
5000"); containers ("A drum holds 15 litres. How many glasses of 250 ml?"). Example: `G4A_UNITS_036`,
`VAR2_EXT_G4_FP_2021_009_02`. Time units ("3 days = ? hours", "135 minutes = ? hours ? minutes") go to the time
board below.

### Time board (40 of 72 time; 48 of the 50 `G4_C_TIME_*` rows on `r41-g4-author-b`)
Reads the lesson's **first beat label line(s)** exactly (design: `boards/time.md`). Times always carry am/pm
("9:30 pm"; the board writes "pm", the voice says "p.m.") or are two-digit 24-hour ("09:45", "21:20"). The key is
the answer in the same form ("4:15 am", "5 hours 30 minutes", "Saturday", "Sunday and Monday", "31 July", "2027",
"72"). The lesson ends with an answer line (tone `answer`) that says the same. Serves:
- Arrival: `Leaves 8:55 am. Takes 5 hours 40 minutes. Arrives ?` (or `Departs … Journey …`). `G4A_TIME_009`.
- How long: `6:45 am to 2:40 pm = ?`, `School: 8:00 am to 1:30 pm. How long?`; through midnight pm to am is fine,
  on the 24-hour clock add "next morning". `G4A_TIME_006`, `G4A_TIME_010`.
- 24-hour clock: `6:25 pm = ?` / `21:20 = ?` with the spoken line naming "the 24-hour clock" or "the 12-hour
  clock". `G4A_TIME_001`.
- Fast or slow clock: `Right at 6:00 am. Gains 3 min each hour. At 3:00 pm shows ?`. `EXT_G4_WS2_CH17_006`.
- Together again: `Together at 7:35 am. Every 20 and every 30 min. Next?` (the spoken line says "together again";
  the wait at most 240 minutes and 8 steps of the biggest gap). `G4_C_TIME_032`.
- Changing units, one step down or up: `3 hours 45 minutes = ? minutes`, `135 minutes = ? hours ? minutes`,
  `3 days = ? hours`, or the spoken line `A song is 14 minutes 53 seconds long. How many seconds is that?` with the
  label `How many seconds is that?`. `G4A_TIME_004`. Not hours-minutes-seconds answers; not two steps (hours to
  seconds).
- Weekday from a date: `18 June 2024: Tuesday.  15 July 2024: ?`, `5th = Tuesday.  23rd = ?` (spoken: "in a
  month"; dates up to the 28th), `Republic Day 2007 = Friday. Republic Day 2008 = ?`. Up to 11 whole months between.
  `Q_CH17_010`, `G4A_TIME_011`.
- Same date later (up to 8 years) and the year a date falls on a weekday (up to 11): `1 January 2006 = Sunday.
  1 January 2010 = ?`, `2nd October 2000 = Monday. Sunday in which year?`. `Q_CH17_025`.
- Days from today `Today = Wednesday. 10 days from today = ?`; date some days on `24 May 2028 + 68 days = ?`; days
  between `20 February 2024 → 5 March 2024: how many days?` or `… to …, counting both dates = ? days` (a span across
  February needs the year). `G4A_TIME_005`, `G4A_TIME_012`.
- One weekday in a month `31 days. 1st: Monday. Mondays = ?`; which days come 5 times `9th April 1990 = Monday.
  Which days came 5 times?` (key names all of them). `G4A_TIME_014`, `Q_CH17_018`.
Avoid (ordinary lesson): clock-hand angles, time zones, "quarter to" in words, times without am/pm, days-in-months
sums, leap-year counts and odd days, the n-th ring of a bell, how late, birthdays in words, a key that is one of
several right days.

### Ratio table (11 of 69 ratio)
The lesson writes two short lines, one pair of amounts each, "?" for the one asked, then plain unitary sums:
"2 cm stands for 10 km" / "7 cm stands for ? km", then "10 ÷ 2 = 5", "7 × 5 = 35". Also inverse: "12 workers in
10 days" / "15 workers in ? days". Examples: `G4A_RATIO_019`, `Q_CH09_018`. **Big gap: unitary questions
written this way are the cheapest Grade 4 ratio wins.**

### Square and root board (23 of 70 squares)
Square of n, square root of a perfect square, least number to add or subtract to reach a perfect square, which
option is a perfect square, next perfect square. Examples: `G4A_SQUARES_001`, `G4A_SQUARES_030`.

### Counting board (5 of 58 counting)
Numbers made from given digits each used once (odd/even, with 0), how many n-digit multiples of k, how many odd or
even numbers in a range, digits used to number pages. Examples: `G4A_COUNTING_020`, `G4A_COUNTING_017`. The
condition words are a closed list: odd, even, a multiple of k, below a number, each used once.

## Where authoring pays most (topics far below 70%)

| Topic | Served today | Cheapest shapes to add |
|---|---:|---|
| Time & Calendar | 57% | the time board shapes above (arrival, how long, weekday from a date, days between) |
| Data Handling | 10% | averages (bar board); no pictographs |
| Counting | 8% | digits each used once; multiples of k in a range |
| Puzzles | 27% | BODMAS "which signs go in the boxes" written as the expression with the signs put in |
| Squares | 38% | the five square shapes above |
| Circle | 43% | circumference with 22/7 and back |
| Units | 45% | single conversions and containers |
| Ratio | 46% | unitary two-line shape; inverse (workers, days) |
| Factors | 50% | HCF/LCM of two numbers and their stories |
| Angles, Triangles | 51% | third angle, angle ratios, supplements/complements |
