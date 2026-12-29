# Mixed and speed, round 2 (30 Dec 2026)

Branch `lm-mixed-speed2` from `living-g5` at 8eae29d. Grade 5 `gr5_mixed` went from 20 of 65 to
40, and `gr5_speed` from 50 of 73 to 52. Everything served before is still served, byte for byte in
these two chapters (`livingServedGuard.test.ts`, `livingJourneyGuard.test.ts`, written before any
edit). No other board was opened to `gr5_mixed`.

Every scene is built by deterministic code with exact fractions. A scene is served only if the
board's checks (`barProblems`, `journeyProblems`, now with the rules below) find nothing and it
rings the keyed answer, or rings a value the lesson writes and hands back to the lesson's own
ending. `src/lib/__tests__/livingMixedSpeed2.test.ts` works every new answer out again from the
question's words (its own regular expressions and plain arithmetic, no board code) and breaks one
scene for every new rule.

## Mixed: the bar board

Readers: `src/lib/living/bar/fromLessonMixed.ts` (gr5_mixed only, tried after every older
recipe). Builders: `recipesMixed2.ts`, `recipesMixed3.ts`. Rules: `facts.ts`.

### 1. Steps on one tape (8 questions)

The story gives one total and moves it in equal steps. One tape: the smaller total, then one piece
per person for every step. Ages given only as a sum move by people × years.

| Shape | Questions | Scene |
| --- | --- | --- |
| One age, moved twice | EXT_G5_WS_B2_015 | Sumit's tape: 17 in 6 years, back 6 to today, back 8 more: 3 |
| A sum of ages, moved once or twice | EXT_G5_WS_B2_016, 017, 018 | "Together" tape, a piece for each person per step: 25 − 2 × 4 = 17; 100 + 3 × 8 = 124; 67 − 2 × 4 − 2 × 5 = 49 |
| A balance put right | EXT_G5_WS_B2_024, 025 | Balance tape: 15000, the wrong entry taken back, then the right one made: 15000 − 600 − 600 = 13800 (and + 600 + 600 = 16200) |

Rules (`steps`): one to three people, each named in what is said; whole steps; known ± per × the
steps = asked; the tape is the smaller total, then the pieces in order, and adds to the larger
total; the ring is the asked total.

### 2. An average with a newcomer (3)

VAR_EXT_G5_WS_B2_012_02, VAR_EXT_G5_WS_B2_013_02, VAR_EXT_G5_WS_B2_013_05_b2. Two tapes of one
length: before, the old count of parts at the old average with the newcomer on the end; after, one
more part at the new average.

Rules (`averageJoin`): the old level is count × mean; the last piece is the newcomer; the new level
is count + 1 equal parts of the new average; the two tapes are the same length and value; old total
+ newcomer = new total; the ring is the new average.

### 3. One share and how many more (2)

EXT_G5_WS_B2_022 (42 girls, 11 fewer boys: 73 in all), EXT_G5_WS_B2_023 (A 275 votes, B won by 35:
585 cast). Two bars: the bigger is the smaller and the gap; the chip says both together. A gap too
thin for its number carries it on a brace over it.

Rules (`moreTotal`): two bars of that shape; equal shares; the extra piece is the gap; the share the
story gives is the one drawn; the chip and the ring are both shares together.

### 4. Names longer than 8 letters (3)

VAR2_EXT_G5_WS_B2_012_04_p2b, VAR2_EXT_G5_WS_B2_013_02, VAR2_EXT_G5_WS_B2_015_02 (Siddharth). The
old rule refused every name over 8 letters. Now, on the large tier only, a longer name is drawn at
12px and allowed when it measures inside the 70px name column (`nameFits` in `board.ts`, used by
`checks.ts`, drawn by `Tape.tsx`'s new `namePx`). Shorter names and the first tier are unchanged.
"Chandrasekhar" is still refused (the refusal test that used "Siddharth" now uses it).

### 5. A queue or a staircase counted from both ends (3)

| Shape | Questions | Scene |
| --- | --- | --- |
| People between | EXT_G5_WS_01_017 | Queue: [Anay's 10 \| 5 between \| Vinay's 8] = 23 |
| One person counted from both ends | EXT_G5_WS_B3_034 (stairs), EXT_G5_WS_B3_035 (queue) | [below \| the person \| above]: the front count covers the first two stretches, the back count the last two, so the whole is 11 + 17 − 1 = 27 (19 + 11 − 1 = 29). The scene rings the whole and hands back: the lesson finds the middle itself |

Rules (`line`): places are whole numbers from 1; three stretches; for "between" the stretches are
the front count, the people between and the back count, each count's brace covering its own
stretch; for "overlap" the person is one place, both counts include it and their braces reach it;
the whole-line brace covers every stretch, the tape is the whole line and it is written as such.

### 6. Two groups that overlap (2)

EXT_G5_WS_B2_026 (40 in a class, Delhi 18, Kashmir 15, both 6: neither 13) and EXT_G5_WS_B2_027
(30, everyone speaks one, Hindi 21, both 5: only Marathi 9). One tape of the class: only the first,
both, only the second, then neither when there is any. The first group's brace covers only-first
and both, the second's both and only-second; the chip says everyone.

Rules (`sets`): the parts in that order; whole counts; the overlap is the number in both;
only-first + both = the first group; both + only-second = the second (when drawn); each brace
covers its parts; the tape is everyone and the chip says so.

### 7. Two neighbouring multiples (1)

EXT_G5_WS_B3_027 (two neighbouring multiples of 9 add up to 153). The sum-and-gap bars, gap 9,
with its own opening line (`buildSumGap` takes an optional `opening`; existing scenes unchanged).

Rules (`consecutive`): a sum with a gap; the gap is the step (2 for odd or even numbers); both
numbers are of that kind (both multiples of 9 here).

## Speed: the journey board (2)

A second mover who covers the trip's whole distance in the same whole time at one steady speed:
its speed is the trip's average speed.

| Question | Story | Scene |
| --- | --- | --- |
| AIGEN_grade5_7c4fc3bc… | Suresh to the park (6 km) at 6 km/hr and back at 4 km/hr; Priya there and back in the same time | Suresh's two-leg trip, 12 km in 2.5 h: average 4.8 km/hr, which is Priya's speed |
| AIGEN_grade5_a6765258… | Train 120 km at 60, 80 at 40, 100 at 50; the bus does the whole 300 km in the same time | 300 km in 6 h: 50 km/hr, the bus's speed |

`fromLesson.ts` (`twinOf`) reads "Name: same total time, one steady speed" (the opening must say
the name goes "there and back") or a closing "Bus: 300 km", and only when the opening says both
"the same time" and "one steady speed". The first mover's tag is taken off and the rest is read as
an ordinary trip. The scene's last line says the second mover covers the same distance in the same
time, so that is its speed.

Rules (`journeyProblems`, `scene.twin`): the second mover covers the trip's whole distance; the
ring is on the average; two moving parts or more; no stop left out of the time.

## Still refused, and why

Mixed (25):

- Number facts with no picture worth drawing: EXT_G5_WS_01_018, 019, 020, EXT_G5_WS_B2_003, 004,
  007, EXT_G5_WS_B3_003, EXT_G5_WS_B4_008, EXT_G5_WS_B5_023.
- Five consecutive numbers (EXT_G5_WS_B2_014) and two consecutive odd numbers found by halving
  first (EXT_G5_WS_B3_026: the lesson halves, then steps one either side; the bar would tell a
  different working).
- Equal numbers of notes or stamps (EXT_G5_WS_B3_032, 033): a set of three as one unit, then the
  number of sets. Drawable, but not built this round.
- A school that loses some and gains others (EXT_G5_WS_B2_020): steps in two directions; the steps
  recipe takes one direction only.
- Fruit prices (EXT_G5_WS_B3_031), sweets shared in kilograms and grams (EXT_G5_WS_B3_013), cups to
  buckets (EXT_G5_WS_B3_006), the amoeba (EXT_G5_WS_B3_004), Siya's savings (EXT_G5_WS_B2_028),
  handshakes and games (EXT_G5_WS_B2_029, 030), Aman and Suman's birth year (EXT_G5_WS_B2_019):
  other pictures, not built.
- Averages with decimals or a thin part: AIGEN_grade5_11110146…, AIGEN_grade5_59dc509c…,
  VAR_EXT_G5_WS_B2_012_04 (its 20 is too thin to label on a phone; an existing refusal test).

Speed (21):

- "None of these" keys: EXT_G5_FP_2022_030, 2023_003, 2025_027.
- Compound keys ("Priya reaches first, by 30 minutes", "9:30 AM, and they are 12 km away"):
  AIGEN 4b594e5a, 7dad391b, 6ce388ca; and "Tina" (G5A_SPEED_010).
- A speed given relative to another ("17 km/hr slower", EXT_G5_FP_2024_008): the board has no leg
  whose speed is worked out from another leg's.
- Feet and days are not units the board knows (EXT_G5_FP_2020_020, 2017_007); an answer asked in
  km for a trip in metres (EXT_G5_FP_2019_006).
- Half the time at each speed (4a0451d9), a round track (cd0b4e43), an unknown distance (eae4d773),
  the walk-and-ride puzzle (EXT_G5_FP_2016_013), two cyclists' times (10d2ce3d), the houseboat
  (ec5a09e1), a train with a stop and a clock (9f8bd7db), a park's perimeter in minutes (9abd6007),
  values the lesson never writes (EXT_G5_FP_2017_038, 2021_033).

## Checks and where they live

- `src/lib/__tests__/livingMixedSpeed2.test.ts`: the 22 newly served questions (board, no problems,
  keyed answer or hand-back, the answer from the words), one broken scene per rule, refusals.
- `src/lib/__tests__/livingBarMoney.test.ts`: unchanged except the long-name refusal case.
- `src/lib/__tests__/livingCensus.test.ts`: floors gr5_mixed 40, gr5_speed 52.
- Story pages: `/dev/living/bar-money-stage?q=<ids>` and the new `/dev/living/journey-stage?q=<ids>`.
