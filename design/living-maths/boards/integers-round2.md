# Living Maths: integers, round two

Status: built, 30 Dec 2026, on branch `lm-integers2`. It follows the integer strip in [expressions.md](expressions.md)
(design V3: the ladder with a number-line strip under it).

Before this round, the expressions board served 20 of the 46 gr5_integers questions (43%). It now serves 34
(74%). No scene that was served before is lost or changed: every Grade 5 lesson was hashed before and after, and
the 2,668 served before are byte-for-byte the same. The new paths run last, after every existing one.

I read all 26 unserved questions and their lessons, then grouped them by the shape of the lesson's working.

---

## 1. What is served now (14 questions)

### 1.1 Later moves on the line (6)

These lessons first work out positive totals (for example "45 + 30 + 25 = 100" and "60 + 55 = 115"), then write a
move that goes below 0. The scene starts at that move, so the strip shows the part that is really about integers.

| Question | Start line | Strip | Ends |
|---|---|---|---|
| AIGEN_grade5_39019d6e-4c53-4541-8e62-f8b666ac09c8 | 100 − 115 | marks in 5s | hands back (penalty 3 × 15 = 45) |
| AIGEN_grade5_5336bb01-0415-4af0-b4d2-16627a35d178 | 10 − 12 | ones | hands back (Sahil 2 − Meera −2 = 4) |
| AIGEN_grade5_7ce5f74f-2dde-4f4d-b009-c93316191955 | 30 − 50 | marks in 5s | hands back (Suresh covers ₹20) |
| G5A_INTEGERS_010 | −10 + 4 − 2 + 4 − 2 + 4 − 2 | ones | hands back (the 4th day) |
| G5A_INTEGERS_001 | −1 + 1 | ones | keyed answer 0 |
| G5A_INTEGERS_018 | 1 − 3 | ones | keyed answer −2 |

The scene is the same as a round-one integer scene: one hop per move, plus a "make 0 first" split when a move
crosses 0. The lesson must write every line the ladder writes, with the same running values. When the start
line is not the lesson's first line of maths, the scene ends where the lesson's own line ends, and the lesson's
ending takes over.

**Scaled strips.** When the numbers do not fit 40 marks counting in ones, the strip counts in 5, 10, 25, 50 or 100,
using the smallest step that fits. The tutor says so once, when the marker goes down: "Here each mark is 5 more
than the one before." With a scaled strip, a hop is described by its size alone ("100 to the left"), never as
"100 steps".

### 1.2 The gap between a point below 0 and a point above it (5)

These lessons measure a distance through 0: "8 cm below the soil, 14 cm above it, so 8 + 14 = 22".

| Question | Ends | Gap | Ends |
|---|---|---|---|
| AIGEN_grade5_687b6c4c-97ad-46c2-ac11-82b0270c6447 | −8 and 14 | 22 | keyed 22 cm |
| AIGEN_grade5_cd575693-1598-4372-9b86-9dd65817d191 | −12 and 22 | 34 | keyed 34 |
| AIGEN_grade5_fc8a2b52-f41b-4ef5-9079-9086af9a7e47 | −2 and 3 | 5 | keyed 5 |
| G5A_INTEGERS_004 | −14 and 6 | 20 | hands back (they meet at 1) |
| G5A_INTEGERS_007 | −9 and 5 | 14 | hands back (Tuesday's highest is −2°C) |

The scene:

1. Both ends are pinned on the strip, and the marker goes down at the lower end.
2. Hop 1 goes from the lower end up to 0 as A appears ("From minus 8 up to 0 is 8 steps").
3. Hop 2 goes from 0 up to the higher end as B appears ("From 0 up to 14 is 14 more steps").
4. The start line is "A + B" and the next line is their sum.
5. The check is written out: "14 − (−8)" comes to 22, the same number.

A gap is served only when the lesson itself measures it. Either it writes "B − (−A) = C", or it has already
written both ends and says "to 0" in the beat where the sum is written. Every write in that beat must be the
gap's sum or its minus form.

### 1.3 Comparing integers on the line (3)

| Question | Asks | Answer |
|---|---|---|
| G5A_INTEGERS_011 | the greatest of −9, −4, −6, −12 | −4 |
| G5A_INTEGERS_020 | the coldest of −1°C, −10°C, 2°C, 0°C | −10°C |
| G5A_INTEGERS_017 | which statement is true | −5 < −2 |

The scene:

1. The start line is the list, as given. Each number is pinned at its place, one at a time, with its number lit
   ("Minus 9 is 9 steps to the left of 0").
2. The order line writes them smallest first with "<" between ("−12 < −9 < −6 < −4"), because numbers get greater
   from left to right.
3. The greatest (furthest right) or least (furthest left) is copied down and ringed, after a turn that offers the
   list's numbers.
4. For a statement, the order line is the statement itself, and it is ringed as true. There is no turn.

A compare is served only when the lesson draws a piece of number line that holds every listed number. Every
write up to the answer must be a piece of number line, the order line, or the answer. The keyed answer must name
the extreme number plainly.

---

## 2. Truth rules (in `src/lib/living/expr/checks.ts`)

- **13, on a scaled strip.** Everything in rule 13 still holds: each hop's length and direction equal the move,
  hops chain from one marker, and every place lands on a mark. In addition, the tutor says once what each mark
  is worth, and it is the strip's step. A strip counting in ones never says this.
- **18, gap scenes.**
  - The two ends are whole numbers on opposite sides of 0, each on a mark.
  - They are pinned once, on the start line, at their own values.
  - The start line is exactly "A + B", where A is the lower end's distance from 0 and B is the higher end.
  - The marker goes down once, at the lower end, before any hop.
  - There are exactly two hops, both on the start line: lower end to 0 as A appears, then 0 to the higher end
    as B appears. Each hop is as long as its number and labelled with it.
  - The answer is the higher end take away the lower end.
  - The check is exactly "higher − (lower)", and it lands on the answer.
  - No other line hops, and there is no "which way?" turn. Pins appear only in gap and compare scenes.
- **19, compare scenes.**
  - Two to six different whole numbers, each on a mark.
  - The start line is the list as given, pinned one number at a time, in order, each pin lighting its number.
  - The order line holds every number once, each copied from the list, sorted smallest first. Every "<" is true
    and made from its two neighbours. Greatest first, with ">", is allowed only when the keyed statement says so.
  - The answer is the greatest or the least, copied from its place on the order line and ringed. Every turn
    offers exactly the list's numbers, and the choice that works is the extreme.
  - A statement compares two numbers, equals the order line, is the scene's value, and is ringed.
  - No hops, markers, notes or crossings-out, and at most two turns.

Each rule has mutation tests in `src/lib/__tests__/livingExprIntegers2.test.ts` (30 of them). The same file also
has an independent check that shares no code with the board. It reads each new question's numbers from the
question text, works the question out with plain whole-number sums, and checks that the scene's value, every hop
and pin, and the keyed answer all agree.

---

## 3. What stays refused (12), and why

| Question(s) | Why |
|---|---|
| AIGEN 1be8f27d, 4c39ca55, 73f036cf, 7a67b583, 81de1bf3, d4e7a09e | The lesson adds profits and losses separately as whole numbers ("130 − 85 = 45") and never goes below 0, so the strip would show nothing about integers. A strip scene would teach a different route from the lesson's. |
| G5A_INTEGERS_002 | Sign reasoning about a product, with options crossed out. No number-line working. |
| G5A_INTEGERS_003 | "Greatest possible distance" tries both directions. A single chain of hops would skip the branch the lesson weighs. |
| G5A_INTEGERS_005 | The building has no floor 0, so a plain number line would put the car in the wrong place. The lesson also crosses out. |
| G5A_INTEGERS_006 | The key is a letter expression. The lesson tries values. |
| G5A_INTEGERS_012 | Notation ("−5°C"). The maths line comes after the answer. |
| G5A_INTEGERS_013 | The opposite of −8. The maths line comes after the answer. |

### 3.1 Negative middle values in gr5_bodmas, gr5_operations and gr5_algebra (none taken)

I checked whether the same number-line hops could serve these truthfully. None qualifies, so none is served:

- **EXT_G5_2024_003, VAR_EXT_G5_WS_B4_025_02, IPMTB_grade5_ch09_q004:** the lessons deliberately rearrange the sum
  so it never goes below 0. A scene that hops below 0 would teach a different route.
- **EXT_G5_WS_B4_029:** uses implicit multiplication ("8[", "2(5 + 7)"). That is not plus and minus on a line.
- **EXT_G5_WS_B4_032:** needs a negative inside a bracket, and its moves do not chain from one marker (6 to −6,
  then 5 to 11). These are not the same hops.
- **EXT_G5_WS_B4_028:** a claim (option) whose result is negative, and its start line is not the first write in
  its beat.
- **IPMTB_grade5_ch09_q021 and ch09_q027** (in gr5_algebra): multi-option substitutions of letters with negative
  values, not moves on a line.
- **IPMTB_grade5_ch09_q026** (in gr5_algebra): puts x = 9 and y = 2 into four options. Nothing goes below 0, so
  there is no move on a line.

---

## 4. The view

- **Pins** (`NumberStrip.tsx`): hollow rings on the axis, each labelled in ink at 20px on the stage. When two labels
  would touch, the later one goes above the axis. A pin under the marker leaves its label to the marker. Tick
  labels near a pin give way to it.
- **The order line** uses "<" and ">" tokens, and the list uses a comma token (`ExprBoard.tsx`, `face()`).
