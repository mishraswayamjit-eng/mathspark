# Living Maths board: time (clocks and calendars)

Status: built 1 Jan 2027 on branch `r41-lm-time` (from `rel-4-1`). Code: `src/lib/living/time/`, drawn by
`src/components/living/time/TimeBoard.tsx`, registered as `timeLogic` in `BOARDS` (after the counting board, before
the equations board) and as `time` in `BOARD_VIEWS`. Tests: `src/lib/__tests__/livingTime.test.ts`.

It follows SPEC.md (down the page, one move per spoken phrase, every scene ends on a visual check, at most two
child turns) and the Living Maths rule in the repo `CLAUDE.md`: scenes are built by deterministic code, served only
when the board's own truth rules find nothing and the scene ends on the keyed answer. No model is called.

## 1. What the child sees

One board, two pictures.

**The clock.** An analogue face (numbers 1 to 12, minute marks) with a digital read-out under it. The hands sweep
forward from time to time, through midnight and noon, and the read-out counts with them. Under the face, a **time
line**: a tick at the start time, then one arc per hop, every hop drawn the same width with its size over it
("+ 15 min", "+ 6 h") and the time it reaches under it. A clock that gains or loses gets a second face beside the
real one ("Real time", "Fast clock" / "Slow clock"). For changing units the face has one hand that goes round once
for every hour (the minute hand), every minute (the second hand) or twice for every day (the hour hand), with a
turn counter under it ("2 turns + 15").

**The calendar.** A month page, Sunday first, whose dates light up: the date given (outlined), jumps of 7 (topic
colour), days being counted (soft), the answer (success), the extra days past the 28th (hint colour). Under the page:
a **weekday row** (Sun to Sat) with a marker that steps along day by day; a **weeks strip** ("52 weeks = 364 days"
and the days left over as small numbered squares, on a row under the strip when its label would not fit
beside them at the 15px label size); and a **row of years** for the same date in later years, each
chip with its weekday and "+1" or "+2" over it (the "+2" chips in the hint colour: a 29 February came in between).
A question that names no month ("the 5th is a Tuesday") gets a page called "This month" showing the first 28 days,
which every month has, the 1st placed by counting back. A count of days with no year gets plain rows of seven with
no weekdays over them.

Under both: the **ledger** (the last three sums, the ticked check in green) and the **answer card**, ringed when the
working ends. Colours are design tokens only; both looks come from the token values. The drawing is decorative
(`aria-hidden`); a live line under the board says what it shows ("The clock shows 3:30 am. Time line: 9:30 pm,
+ 6 h to 3:30 am."). Only the latest move animates (GSAP); with reduced motion, or stepping back, every move simply
appears. Type: numbers 20 to 22 px on a phone; no label under the `label` type token (15 px, `LABEL_PX` in
`src/lib/living/time/board.ts`, tested against `design/tokens.json`). The layout makes room instead of shrinking:
a ledger line too long for 15 px breaks before its last " = " onto a second row, the answer card and notes go
under the clock faces when the space beside them is too narrow, and time-line labels go on two staggered rows
when the hops are too narrow for them (15 to 16 px).

## 2. Shapes served

The board reads the opening label lines of the question's "Explain it to me" lesson (beat 1), exactly. The scene
starts at the lesson's second beat and ends on the keyed answer, so nothing of the lesson plays after it.

| Shape | Opening line the lesson writes | Example | Picture |
|---|---|---|---|
| arrival | `Leaves 9:30 pm. Journey 6 hours 45 minutes. Arrives?` (also Departs/Starts, Takes) | `G4A_TIME_009` | hours hop, fill to the o'clock, rest; a.m./p.m. turn |
| duration | `School: 8:00 am to 1:30 pm. How long?`, `6:45 am to 2:40 pm = ?`, `Leaves 22:40. Reaches 05:10 next morning. How long?` | `G4A_TIME_006`, `G4A_TIME_010` | fill, whole hours, rest; minutes added with carry |
| 24-hour clock | `17:20 on the 24-hour clock = ? on the 12-hour clock`, `3:45 pm = ? in 24-hour time`, `21:20 = ?` (the lesson names the 12- or 24-hour clock) | `G4A_TIME_001`, `Q_CH17_013` | read-out switches; add or take 12 |
| fast or slow clock | `Watch gains 2 minutes every hour. Correct at 8:00 am. What does it show at 8:00 pm?`, `Right at 6:00 am. Gains 3 min each hour. At 3:00 pm shows ?` (minutes or seconds) | `PYQ_2018_Q14` | two faces; hours × per hour; ahead/behind turn |
| together again | `Together at 7:35 am. Every 20 and every 30 min. Next?`, `Bells beep every 2, 5 and 8 minutes from 10:00 a.m.` (the lesson says "together") | `EXT_G5_FP_2020_017` | hops of the biggest gap until every gap fits |
| changing units | `135 minutes = ? hours ? minutes`, `3 hours 45 minutes = ? minutes`, `3 days = ? hours`, `How many seconds is that?` (with the amount in the spoken line) | `G4A_TIME_004`, `Q_CH17_011` | the hand goes round once per hour (or minute), twice per day |
| weekday from a date | `26 January 2020 = Sunday. 15 August 2020 = ?`, `2nd October = Wednesday. 14th November = ?`, `5th = Tuesday. 23rd = ?`, `All Fools' Day 2017 = Saturday. Teachers' Day = ?` | `Q_CH17_010`, `G4A_TIME_011` | same month: jumps of 7 then the marker; across months: rest of the month, whole months, the last part, weeks and days left |
| same date later | `1 January 2006 = Sunday. 1 January 2010 = ?`, `Republic Day 1993 = Tuesday. Republic Day 1997 = ?` (up to 8 years) | `Q_CH17_005` | row of years, +1 or +2 |
| year on a weekday | `2nd October 2000 = Monday. Sunday in which year?`, `Republic Day 2016 = Tuesday. Sunday in which year?` (up to 11 years) | `Q_CH17_025` | row of years until the weekday |
| days from today | `Today = Wednesday. 10 days from today = ?` | `G4A_TIME_005` | weeks strip, marker |
| date some days on | `24 May 2028 + 68 days = ?`, `Vacation begins 22nd April, lasts 40 days. Reopens?` | `EXT_G4_WS2_CH17_010` | rest of the month, whole months, landing |
| days between | `20 February 2024 → 5 March 2024: how many days?`, `1st March to 1st May, counting both dates = ? days`, `25 January 2024 to 5 March 2024, both days counted` | `G4A_TIME_012`, `G5A_MEASUREMENT_019` | pages month by month, parts added |
| one weekday in a month | `Month of 30 days. 1st = Saturday. How many Sundays?`, `31 days. 1st: Monday. Mondays = ?` | `G4A_TIME_014` | first one, then +7; check: 28 days = 4 weeks, the extra days |
| which days come 5 times | `9th April 1990 = Monday. Which days came 5 times?` | `Q_CH17_018` | back in sevens to the 1st, the extra days |

Fixed-date days (Republic Day 26 January, Independence Day 15 August, Gandhi Jayanti 2 October, Teachers' Day
5 September, Children's Day 14 November, Christmas 25 December, All Fools' Day 1 April) come from a table; if the
lesson writes a date for one, it must agree or the lesson is refused.

Chapters: `gr5_measurement` (every shape) and `gr5_hcflcm` (only "together again"). Grade 4 Time borrows
`gr5_measurement` first (so the time board now takes days-between questions the expressions board used to teach as
one sum: `G4A_TIME_012`, `Q_CH17_020`), and Grade 4 Factors borrows `gr5_hcflcm`.

## 3. Truth rules (`src/lib/living/time/checks.ts`)

A scene is shown only when `timeProblems` finds nothing:

- The answer is worked out twice, by different routes, and both agree with the scene: `solve` (day numbers,
  minutes modulo 1440, lcm) and `solveAgain` (Zeller's rule for weekdays, counting on one day at a time, carrying
  minutes by hand, walking the multiples). A date given with its year must really be that weekday (Zeller).
- The card says the answer; the working ends on the ringed card; nothing shows the card earlier; the check ends
  ticked. One working stage and one check stage, at least three working moves, at most 40 moves and two turns.
- Every ledger line is read back and checked: sums and products, "30 min + 6 h + 15 min = 6 h 45 min",
  "8:00 am + 5 h 30 min = 1:30 pm", "20 Feb 2024 + 14 days = 5 Mar 2024".
- Clock hops are as long as their labels, contiguous, and their ticks name their times; hands never go backwards;
  the final face shows the answer; a duration's time line adds up to the answer.
- Month pages have their true length (leap years) and their true first weekday (from the year, or counted from the
  question's own date when there is no year); a page with no year never shows February; dates and rings are on the
  page; weeks strips and the weekday marker add up; every year chip is its true weekday.
- No unkind words. Grade 4 scenes also pass the Grade 4 gate (words, no negative numbers).

In the tests (`livingTime.test.ts`): weekday and month length of every day from 1800 to 2200 (146,462 days) and
leap years from 1600 to 2400 against JavaScript's `Date` in UTC; 4,000 random "add days / days between" against
`Date`; every minute of the day written both ways and read back; the two routes agree over sweeps of every shape;
every served scene in Grade 4 and Grade 5 passes the rules, ends on the key, folds into a board at every move and
fits its view box; served counts are pinned by grade and shape.

## 4. What it refuses, and why

- **Clock-hand angles and "the minute hand turns N degrees"**: owner decision, they keep their ordinary lesson.
- **A February with no year** (days counted across the end of February, or a date some days on through it): the
  answer depends on the year. **An unnamed month past the 28th**: the month's length is not known.
- **Times with no a.m./p.m.** ("Together at 9:00", `Q_CH06_013`), "quarter to 7" in words, durations through
  midnight on the 24-hour clock unless the question says "next morning".
- **A key that is one of several right answers** (`EXT_G4_FP_2025_027`: three days come 5 times, the key names one).
- **Spans too long to show one move at a time**: more than 11 whole months, more than 8 years for the same date,
  more than 11 for the year on a weekday, a together-again wait over 240 minutes or more than 8 hops
  (`EXT_G5_FP_2017_027`, which the factor board teaches instead).
- **Shapes not read** (ordinary lesson): time zones (`G5A_MEASUREMENT_006`), a fast clock read backwards
  (`G5A_MEASUREMENT_007`), a day and a time as the answer ("Monday, 12:40 a.m."), buses before a time, the n-th
  ring of a bell, strikes of a clock, how late, days in a month as a sum (`G4A_TIME_002`), leap-year counts and
  "odd days", hours-minutes-seconds answers (`G4_C_TIME_038`, `_041`), two-step unit changes (`Q_CH17_023`
  "2 hours = ? seconds"), birthdays in words (`PYQ_2019_Q33`).
- **Lessons that answer in their first beat, or write no answer line**.

## 5. Coverage (1 Jan 2027)

| Bank | Served by the time board |
|---|---|
| Grade 4 Time (`gr4_time`, 72) | 40 (with Grade 4 open; 1 more stays on the expressions board) |
| Grade 4 Factors (`gr4_factors`) | 0 (its together-again questions have no a.m./p.m. or are counts) |
| Grade 5 Measurement (`gr5_measurement`, 79) | 1 (`G5A_MEASUREMENT_019`) |
| Grade 5 HCF and LCM (`gr5_hcflcm`, 263) | 1 (`EXT_G5_FP_2020_017`) |
| 50 new `G4_C_TIME_*` rows (branch `r41-g4-author-b`, measured from a copy) | 48 |

Grade 4 by shape: weekday from a date 8, same date later 7, year on a weekday 4, fast or slow clock 3, changing
units 3, duration 3, days between 3, 24-hour clock 2, arrival 2, which days come 5 times 2, date some days on 1,
days from today 1, one weekday in a month 1. Grade 2, 3 and 6 time questions have no "Explain it to me" lessons
yet, so no board can serve them.

## 6. To see it

Developer gallery (signed in, developer pages): `/dev/living/boards?q=G5A_MEASUREMENT_019`,
`/dev/living/boards?q=EXT_G5_FP_2020_017`, and with Grade 4: `/dev/living/boards?q=G4A_TIME_009&grade=4`,
`?q=G4A_TIME_011&grade=4`, `?q=Q_CH17_007&grade=4`, `?q=PYQ_2018_Q14&grade=4`, `?q=G4A_TIME_004&grade=4`,
`?q=Q_CH17_025&grade=4`. The Living Maths home has a "Clocks and calendars" group (non-past-paper questions only).
