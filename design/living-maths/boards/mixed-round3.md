# Mixed round 3, and three divisibility scenes (30 Dec 2026)

Branch `lm-mixed3` from `living-g5` at e39acbc. Grade 5 `gr5_mixed` went from 40 of 65 to 48, and
`gr5_divisibility` from 42 of 59 to 45. Grade 5 as a whole: 2754 served lessons to 2765. Every
Grade 5 lesson's served scene was hashed before and after the work: 0 lost, 0 changed, 11 new.

Every scene is built by deterministic code with exact fractions. A scene is served only if its
board's checks find nothing wrong, and it either rings the keyed answer or rings a value the
lesson writes and hands back to the lesson's own ending. `src/lib/__tests__/livingMixed3.test.ts`
works every new answer out again from the question's words (its own regular expressions and plain
arithmetic, no board code). It also breaks one scene for every new rule (36 mutation tests) and
pins the refusals below.

## Mixed: the bar board (5 questions)

Reader: `src/lib/living/bar/fromLessonMixed3.ts` (gr5_mixed only, tried after every older
recipe). Builders: `recipesMixed4.ts`. Rules: `facts.ts` (`picture:` and `bundles:`).

### 1. The lesson's own picture (3)

The lesson draws a bar with a whole, some parts it knows and some equal parts to find. The scene
redraws that bar to scale: the whole, less the known parts, shared equally among the parts to find.

| Question | Scene | Ends |
| --- | --- | --- |
| EXT_G5_WS_B2_020 | students: 1035 at the start, those who left, joined and passed | the keyed answer |
| EXT_G5_WS_B2_019 | ages in one year: Suman's age, 40 | hands back (the lesson then finds 1975) |
| EXT_G5_WS_B3_031 | apples and oranges: the oranges' cost taken off, one apple is 20 | hands back (the lesson then finds 90) |

Rules (`picture`): the whole is a number the story gives and is the whole bar; every part is
either known or to be found, once; the known parts are all one value, each the story's own; the
parts to find are equal and side by side; the whole brace covers every part; the known parts are
taken away from the whole before the ring, and what is left is shared on the ringed move; the
ring is on one part to find and equals (whole − known) ÷ parts to find. No part to find is written
before it is worked out.

### 2. Notes or stamps in equal sets (2)

Equal numbers of notes (stamps) of different values: one of each makes a set, worth the values
together, and the whole amount is that many sets.

| Question | Scene | Ends |
| --- | --- | --- |
| EXT_G5_WS_B3_032 | notes of three values: the sets counted | the keyed answer |
| EXT_G5_WS_B3_033 | stamps of three values: the sets counted | hands back (the lesson multiplies by 3) |

Rules (`bundles`): two or more different whole values; the set is one of each, in order, and its
brace covers it; each part of the whole bar is one set (a run drawn short is whole sets); one set
and the whole are drawn to different scales; the chip says how many sets are drawn; the whole is
that many sets; the whole is cut into sets before they are counted; the ring is the number of sets.

## Mixed: the sequence strip (3 questions)

Reader: `src/lib/living/sequence/fromLessonMixed.ts`, run only in gr5_mixed
(`MIXED_SEQUENCE_NODES`; the general reader stays on gr5_sequences). Rules: `checks.ts`.

| Question | Shape | Rule |
| --- | --- | --- |
| EXT_G5_WS_01_018 | the 6th even number before 100 | 20: the 1st is the nearest even (odd) number on that side, found by stepping one at a time; every printed term is of that kind and in its place; the rule is ±2; the jumps count from the 1st |
| EXT_G5_WS_B2_014 | five consecutive even numbers add to a total: the fourth | 21: the middle is total ÷ count, from the total the question gives; the place is on the strip and ringed; every box is filled; the check adds every box back to the total |
| EXT_G5_WS_B2_028 | 1 + 2 + ... + 28 (February) | the existing sum rules, with the lesson's own key rows |

Each reader also checks that the lesson's own route agrees (`mixedRouteAgrees`): the scene uses
the rows the lesson writes and ends on the keyed answer. EXT_G5_WS_B2_014 was pinned as refused in
`livingMixedSpeed2.test.ts`; that line now says the sequence board serves it.

## Divisibility: the factor board (3 questions)

| Question | Kit | Scene | Rule |
| --- | --- | --- | --- |
| AIGEN_grade5_c2bc13fb | digits, pairs, ask `most` | the factor pairs of 84; the smallest share above 5 is 6, and its partner 14 is the most groups; the next factor up (21 gives 4 each) is checked | `digitSolveChecks`: the answer is the greatest divisor whose share is above k (plain loop); the result row is N ÷ share = answer, both from a pair; the check is the next divisor, from its pair, with a share not above k |
| G5A_DIVISIBILITY_008 | strip, shape `remainder` | count in 9s to 29: 27, 2 left over; 29 = 9 × 3 + 2; then the lesson's own reason, 4 + 7 = 11 and 11 − 9 = 2; check 9 + 2 = 11 | T5 in `stripChecks`: the two remainders are givens below k; the picked numbers leave them and sum to the bound; the answer is the bound's remainder, between 0 and k; the remainders' sum less k is the answer; the multiples drawn are 1 to q + 1; the rows are bound = k × q + r, r1 + r2 = R, R − k, k + answer = R |
| G5A_DIVISIBILITY_003 | sieve, shape `three` | the square numbers up to 50; 1, 16 and 36 crossed by their factor counts; 4, 9, 25 and 49 are left: 4 numbers | S6 in `sieveChecks`: the list is exactly the squares up to the bound; one clue `three`, no primes; crossing uses each number's own factor count; the answer also equals the count of numbers with exactly three factors from 1 to the bound |

Factor scenes never hand back (an existing guard), so the remainder scene carries the lesson's
own general reason and ends on 2.

The pairs digit board now draws its rows at 22px (labels 19px, tiles 22px) so a 340px phone, where
the board is scaled to about 0.92, shows every number at 20px or more. This changes the look of
all five pairs scenes (180, 72, 84, 60, 120), not their content or hashes.

## Refused, with reasons

Mixed (17 left):
- EXT_G5_WS_B3_004: doubling, and the lesson's boxes do not line up with a bar.
- EXT_G5_WS_B5_023: the lesson's route is the square pattern, not a sum.
- EXT_G5_WS_01_019, B2_003, B2_004, B2_007, B3_003, B4_008: number facts or arguments, nothing to draw.
- EXT_G5_WS_01_020: a letter key, K − 23.
- EXT_G5_WS_B3_026: halving, then one either side.
- EXT_G5_WS_B2_029, B2_030: handshakes; the counting board is kept to gr5_counting.
- EXT_G5_WS_B3_006: the unit ladder is kept to measurement.
- EXT_G5_WS_B3_013: a change of unit with extra information.
- AIGEN 11110146, 59dc509c: decimal averages.
- VAR_EXT_G5_WS_B2_012_04: the thin part does not fit a phone.

Divisibility (14 left):
- AIGEN 24d92d6d: the lesson's main route is testing 42 itself.
- AIGEN 9630683a: the tree splits the smallest prime first; the lesson splits 72 × 10.
- EXT_G5_WS_B4_001: the key is "all of these".
- EXT_G5_WS_B4_007: no digit rule for 7.
- EXT_G5_WS_B4_015, B4_016, G5A_DIVISIBILITY_009, 010, 011, IPMTB ch01_q039: statements or arguments.
- EXT_G5_WS_B4_022: two steps (find M, then test the choices).
- G5A_DIVISIBILITY_004: several numbers, one a square (16).
- G5A_DIVISIBILITY_005, 006: arguments; another board would only animate the trivial arithmetic.

## Weak spots

- The remainder and three-factor readers are narrow: each fits one question's wording.
- The remainder scene is long (about eight rows); the lesson's closing summary beat is dropped.
- On the pairs board, the pinned number copy overlaps scrolled tiles, and at 340px the last check
  row can sit partly below the box. Both were there before this round.
