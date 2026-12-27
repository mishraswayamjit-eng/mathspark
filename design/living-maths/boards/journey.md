# Living Maths board 8: the journey strip (speed, distance, time)

Status: built, 27 Dec 2026, on branch `living-journey`. Node: `gr5_speed` (73 questions, all with a lesson).
Before this board none of them were served: the bar board lists the node, but it reads no speed stories.

Code: `src/lib/living/journey/` (story reader, builder, layout, checks, lesson adapter),
`src/components/living/journey/JourneyBoard.tsx`, tests in `src/lib/__tests__/livingJourney.test.ts`.

---

## 1. Survey

I read every `gr5_speed` question and its lesson in `src/data/teach/scripts.json`.

| Shape | Count | Examples |
|---|---|---|
| One steady leg: find d, s or t | 13 | `G5A_SPEED_001`–`009`, `VAR_01`–`03`, `EXT_2019_023` |
| Multi-leg trip: stops, "rest of the way", halves, there and back; asks total time, total distance or arrival time | 24 | `AIGEN_…005fc3f8`, `AIGEN_…008aeb36`, `VAR_04/05` |
| Average speed over legs (total distance ÷ total time) | included above | `AIGEN_…4c99bde9` |
| Two movers: meeting, catching up, gap after t | 10 | `AIGEN_…10d2ce3d`, `…cd0b4e43` |
| Unit conversion (m/s ↔ km/hr), answer in a different unit | 7 | `EXT_2017_029`, `EXT_2018_020` |
| Trains passing a pole, a man or a platform | 4 | `EXT_2017_038`, `EXT_2022_012` |
| "Excluding the break", "not counted", "half the time" averages | 5 | `AIGEN_…a954701c`, `…27632c7e` |
| Puzzles, "none of these", comparisons, clock spans, perimeter, per day, feet | 10 | `EXT_2022_030`, `G5A_SPEED_010` |

## 2. The visual idea

One trip, drawn twice, both to scale:

- **The road** (top strip, "km"): one coloured piece per leg, width ∝ distance. Moving legs alternate the
  two house tones (`action` indigo, `strong` teal). A stop has no road, so it is a yellow (`star`) pin
  between pieces. Speeds sit inside the piece when they fit; distances sit above.
- **The clock** (lower strip, "h"): one piece per leg, width ∝ time. A stop is a full yellow piece here:
  you stand still, but the clock keeps running. Times sit below.
- **Braces** over the road and under the clock carry the totals ("270 km", "4 h 30 min") or "?".
- **A token** (indigo dot) drives along the road while a **now marker** sweeps the clock, both at the
  leg's speed. Behind them the pale piece fills in. This is the "living" part: the child sees that a
  slow leg is short on the road but long on the clock.
- **The ladder** under the strips is the written working, one line per frame (`90 ÷ 60 = 1.5`).
- **Average card** ("Average speed = ?") under the strips for average questions; it is ringed at the end.
- **One steady leg** with a whole number of hours (2 to 8) is cut into equal hourly pieces ("1 h" each)
  and the token hops piece by piece: "every hour covers the same 12 kilometres".

Reduced motion: every beat shows its finished picture (token parked at the leg end, fills complete), no
travel. Compact size fits a 390 px phone with no horizontal scroll (checked).

## 3. Scene types

1. **Steady leg** (find distance, speed or time). Show givens, optional hourly cut, one compute line,
   ring the answer, check by the inverse (`36 ÷ 12 = 3`).
2. **Multi-leg, total time** (with stops, rest of the way, halves). Per leg: work out the missing one of
   d / t, drive it. Stops drive too (clock only). Sum the clock, ring it. Check: Σ s × t = whole distance.
3. **Multi-leg, total distance**. Same, summing the road.
4. **Average speed**. Work out the legs, sum road, sum clock, divide, ring the card. One ask offers the
   naive average of the speeds as the other choice when it differs. Check: v × T = D.
5. **Hand-back** (arrival clock time, 3 questions). The board works out the total time; the lesson's own
   last beats ("7:00 AM + 4 h 30 min = 11:30 AM") play after it. The board never does clock arithmetic.

## 4. Walkthroughs (real frames from the builder)

### 4.1 `AIGEN_grade5_005fc3f8…` (arrival time; key 11:30 AM; hand-back)

Story: 270 km; 90 km at 60 km/hr; 30-minute chai stop; 120 km at 80 km/hr; the rest at 60 km/hr; start 7:00.

| Frame | Board | Says |
|---|---|---|
| show | road 90 / ? / 120 / ?, speeds 60, 80, 60; clock ? / 30 min / ? / ?; road brace 270 km, clock brace ? | "Here is the whole trip on one strip, drawn to scale…" |
| leg 1 | `90 ÷ 60 = 1.5`, clock "1.5 h", token drives (ask: ÷ or ×) | "Time is distance divided by speed…" |
| stop | token waits, now marker crosses the yellow piece | "We stay still, but the clock keeps running." |
| leg 3 | `120 ÷ 80 = 1.5`, drive | |
| rest | `270 − 90 − 120 = 60`, road "60 km" | "The last part is the road that is left…" |
| leg 4 | `60 ÷ 60 = 1`, drive | |
| total | `1.5 + 0.5 + 1.5 + 1 = 4.5`, brace "4 h 30 min", ringed | "…the whole trip takes 4 hours 30 minutes." |
| check | replay whole trip, `60 × 1.5 + 80 × 1.5 + 60 × 1 = 270 ✓` | |

Then the lesson's 3 closing beats add 4 h 30 min to 7:00 AM.

### 4.2 `AIGEN_grade5_4c99bde9…` (average speed; key 40 km/hr)

60 km/hr for 45 min, 30 km/hr for 40 min, 15 km/hr for 20 min. Frames: show; `60 × 0.75 = 45` (ask);
`30 × 2/3 = 20`; `15 × 1/3 = 5`; `45 + 20 + 5 = 70`; `45 + 40 + 20 = 105` ("1 h 45 min, that is 1.75
hours"); `70 ÷ 1.75 = 40` (ask against `(60 + 30 + 15) ÷ 3`), card ringed; check `40 × 1.75 = 70 ✓`.
The picture makes the point the naive average misses: the 15 km/hr leg is a sliver of road but a third of
the clock.

### 4.3 `G5A_SPEED_001` (steady leg; key 36 km)

12 km/hr for 3 hours. Show "?", "12 km/hr", "3 h"; cut into three "1 h" pieces, first labelled "12 km";
`12 × 3 = 36` with the token hopping hour by hour, ringed; check `36 ÷ 12 = 3 ✓`.

## 5. Truth rules (all in `checks.ts`, run in tests and again at runtime)

- Every moving leg has d = s × t exactly (rationals, no floats); stops have no distance, are never first,
  last or next to another stop; totals are exact sums.
- Road and clock pieces are to scale within 1 px; a label that does not fit is a problem (speeds that
  do not fit are dropped from the picture, never squeezed).
- Every written value equals the trip's truth for that slot, in canonical text; it must be given, come
  from this frame's ladder line, or already be on the board.
- Every ladder line evaluates true, and its numbers are given, already on the board, or 1, 2, 60, 100,
  1000, 3600.
- A leg drives only once its distance and time are on the board, in order; replay only in the check after
  the full trip; the tick is last and the check comes back to the given.
- At most 2 asks; the right choice evaluates to the frame's result and the other choice differs.
- Spoken numbers must be on the board or in the story; forbidden words ("wrong", "incorrect", "failed",
  "error") are a problem.

Serving (`fromLesson.ts`): the story must read completely (any unread clause refuses); the board's answer
must equal the keyed option in its unit (km / km/hr / min / "h min" forms), or for a clock-time key the
board must stop at a total time the lesson itself writes, with the lesson's later beats played after.
Every value the board works out must appear in the lesson's maths. Trap lessons (answer before working)
get no scene.

## 6. Data contract

`JourneyScene { board: 'journey', units, legs: JourneyLeg[], givens, answer: { at, value }, lines }`.
A leg is `{ id, kind: 'move' | 'stop', dist, time, speed, tone: 'a' | 'b' | 'taken', steps? }`. Slots are
`dist:L1`, `time:L1`, `speed:L1`, `piece:L1`, `total:dist`, `total:time`, `avg`. A frame may `show`,
`cut`, `write` (slot, exact value, text), add a `ledger` line, `drive` legs, `replay`, `ring` a slot,
`tick`, and carry an `ask`. Time is held in hours as exact fractions; minutes are display only.

## 7. Coverage

**37 of 73** (test floor): multi-leg 24, steady leg 13; 3 of these hand back for the arrival clock time. Now 50: see section 10.

## 8. Refused, and why

| Refused | Count | Why |
|---|---|---|
| Two movers | 10 | Needs two tokens and a relative-speed idea: a different picture, not a strip |
| Unit conversions, answers in m or another unit | 7 | Conversion is the whole lesson; the strip would hide it |
| Trains | 4 | Train length is part of the distance; needs its own picture |
| "Excluding the break", "not counted", "half the time" | 5 | The board counts stops on the clock; these exclude them, so the board's average differs from the key. Refused rather than bent |
| Puzzles, "none of these", comparisons, clock spans, perimeter, per day, feet | 10 | Not one trip, or no single keyed value to land on |

## 9. Owner decisions

1. **Excluded-break averages**: show the stop on the clock greyed out and leave it out of the sum, or keep
   refusing? (2 to 5 more questions.)
2. **Two movers** (10 questions) is the next biggest group: a second road above the first, both tokens
   driving at once. Worth a board of its own?
3. **Unit conversions**: add a conversion rung (`54 km/hr = 54 × 1000 ÷ 3600 = 15 m/s`) to the ladder?
4. The bar board still lists `gr5_speed`. It serves none of them, and removing it breaks a bar test, so I
   left it. Tidy that in the bar code later.

## 10. Second round (28 Dec 2026): 37 → 50 of 73

Nothing served before is lost (checked against the board at `3225f8a`, question by question). Coverage by shape:
multi-leg 28 (was 24; 4 now leave a stop out), steady leg 13, two movers 2 (new), unit changes 7 (new; 3 trains,
2 plain km/hr ↔ m/s), hand-back 3. One change to scenes already served: when the lesson asks "which sum?"
(every choice a bare sum like `12 × 3`) just before the working, the scene now takes that beat over, because it
asks the same thing itself; the child was being asked twice in a row (9 questions, `G5A_SPEED_001`–`009`).
Any other question the lesson asks first stays with the lesson.

**What was added**
- **Two movers** (`pair.ts`, `PairBoard.tsx`): one road, two lanes (A indigo above, B teal below), one shared
  clock strip, a yellow gap band that shrinks as they run. Towards each other: the gap closes by the sum of the
  speeds; catching up: by the difference. Rules: each mover's distance = speed × the shared time; the distances
  add (towards) or differ (catching up) to the gap; meeting time = gap ÷ closing speed; they meet exactly at the
  end of the meeting phase and not before; the chase road ends where they meet; tokens, lanes and clock to scale
  within a pixel. A "run back" after meeting is a third phase on the same clock.
- **Unit changes** (`convert.ts`): a card under the road, `30 m/s = 108000 m in 1 h = 108 km/hr`, built in two
  exact steps (via metres in one hour), each with one spoken fact ("1 hour is 3600 seconds, so…") and one turn
  (× or ÷). The leg's speed must be the story's speed times the exact factor. A plain conversion follows the
  mover for one whole hour; the check changes it back (`108 × 1000 ÷ 3600 = 30`).
- **Trains**: the train's length is the distance (platform: train + platform). A striped train slides past a
  pole at the road's end; the rule checks the leg's distance is the train length.
- **A stop the question leaves out** (owner default): only when the lesson says so ("not counted", "excluded",
  "left out", "leaving … out"), only for one stop and only for an average. The stop is drawn grey on the road,
  takes no room on the clock strip, its time label is struck through, and the total time adds only moving
  time. Counting it, or leaving out a moving leg, fails the rules.

**Two key frames, in words**
1. *Meeting then running back* (`9fab80d7`, 600 m track, Neha 5 m/s, Kavitha 3 m/s, Neha back at 4 m/s): both
   tokens run toward the middle while the yellow gap shrinks to nothing at 375 m; the clock strip fills 75 s;
   the card reads "Gap closes by 8 m each second". The child picked `5 + 3` for how fast the gap closes.
2. *Leaving the stop out* (`760c2d33`): the stop sits grey on the road with its time struck through; the
   teacher says "The question leaves this time out, so our clock strip skips it", and the turn asks which times
   to add (moving only vs all). The average is moving distance ÷ moving time.

**Still refused, and why**: two separate trips compared, "who is first", "faster by how much" (not one
journey); a round track's third meeting (needs laps); "the same total time" averages and "half the time"
(could come next: same strip, a different reader); an unknown distance; answers the lesson never writes down
(1912500 ÷ 765, 200/9 m/s); "None of these"; a compound key (clock time plus distance).

**Owner decisions**
1. The "which sum?" fold above changes 9 lessons already live: one ask fewer. Keep?
2. Excluded stops follow the owner default; anything unclear about the stop is refused.
