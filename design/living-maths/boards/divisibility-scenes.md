# Factor board: the multiples strip and the sieve (divisibility scenes)

Status: design, 29 Dec 2026 (branch `lm-divisibility`, from `living-g5` at 8143986). Builds on the factor board
([factor-tree.md](factor-tree.md)) and its prime rows (`src/lib/living/factors/rows*.ts`).

`gr5_divisibility` serves 22 of 59 questions (37%). The floor in the plan is 70% (42). This note reads all 37
that are not served, groups them by the shape of their maths, and adds two scenes to the factor board that serve
20 of them, plus 4 refused `gr5_hcflcm` questions ("find the LCM, then count multiples in a range").

## 1. The 37, grouped by their maths

| Group | Ids | Scene |
|---|---|---|
| **A. Step to a multiple** (greatest or smallest n-digit multiple, least number to add, largest multiple in a range) | `EXT_G5_WS_B3_016`, `EXT_G5_WS_B3_017`, `EXT_G5_WS_B4_013`, `AIGEN_…3aed085e` | strip |
| **B. A common multiple in a range** (none left over in 3s and 5s, between 40 and 60) | `AIGEN_…1bac6564`, `AIGEN_…a157f53d` | strip |
| **C. One short of a common multiple** (remainder 3 by 4, 4 by 5, 5 by 6) | `G5A_DIVISIBILITY_007` | strip |
| **D. Count the multiples in a range** (divisible by both 4 and 6; by 3 but not 6) | `G5A_DIVISIBILITY_016`, `G5A_DIVISIBILITY_015`; and in `gr5_hcflcm` `EXT_G5_FP_2016_016`, `EXT_G5_FP_2017_013`, `EXT_G5_FP_2024_013`, `EXT_G5_FP_2025_009` | strip |
| **E. Which numbers in a range are prime** (how many, odd primes, even primes, the odd one out, prime digits, still prime reversed) | `IPMTB_grade5_ch01_q035`, `IPMTB_grade5_ch01_q036`, `IPMTB_grade5_ch01_q037`, `IPMTB_grade5_ch01_q038`, `IPMTB_grade5_ch03_q032`, `EXT_G5_WS_B4_021`, `G5A_DIVISIBILITY_014` | sieve |
| **F. Clues that cross numbers off** (prime and 1 left over in 3s; odd, 1 left over in 3s, a multiple of 5) | `AIGEN_…eca45cd9`, `AIGEN_…382913bb` | sieve |
| **G. Test each divisor** (which row sizes divide 2023; which number of friends cannot share 84) | `AIGEN_…5555e2f5`, `AIGEN_…adc40db0` | sieve |
| H. Statements and "always divisible by" (four statements; four consecutive numbers; a number plus its reverse; zeros at the end of 10!) | `EXT_G5_WS_B4_015`, `G5A_DIVISIBILITY_009`, `G5A_DIVISIBILITY_010`, `G5A_DIVISIBILITY_011` | refused |
| I. Reasoning about primes (p, p + 2, p + 4; two primes add to 99; which digit never ends a prime, twice) | `G5A_DIVISIBILITY_005`, `G5A_DIVISIBILITY_006`, `EXT_G5_WS_B4_016`, `IPMTB_grade5_ch01_q039` | refused |
| J. Find M, then test the choices | `EXT_G5_WS_B4_022` | refused |
| K. Missing digit, tried against the choices | `EXT_G5_WS_B4_001` ("all of these"), `EXT_G5_WS_B4_007` | refused |
| L. Counting factors | `G5A_DIVISIBILITY_003`, `G5A_DIVISIBILITY_004`, `AIGEN_…9630683a` (prime factors of 720, added), `AIGEN_…c2bc13fb` (factor pairs of 84, share above 5) | refused |
| M. Remainder of a sum | `G5A_DIVISIBILITY_008` | refused |
| N. Greatest number of bags (HCF of three, tested at 42 first) | `AIGEN_…24d92d6d` | refused |

## 2. The scenes

Both are new kinds of scene on the factor board (`goal: 'strip'` and `goal: 'sieve'`), tried after the trees,
the digit tests and the prime rows, so nothing served today changes. Each is a picture at the top and written
rows under it, in the rows board's style: every number on a row comes from the picture, an earlier row, or the
row's own sum; at most two turns; the line being written stays in view.

### 2.1 The multiples strip (groups A to D)

**Picture.** Up to two parts, one above the other.

- *Counting tracks* (when two or three numbers must all divide): one track of dots per number, counting in 4s,
  in 6s, to the first place where every track has a dot. That column lights up: the counts meet at 12. The
  tracks stop there, so a child can see no earlier column is shared.
- *The number line*: multiples of the step as dots, each with its value and its place in the times table
  ("×17"); the given numbers (999, the ends of a range) as tall marks; hops of one step drawn as arcs. A long
  range is two windows with a break (the first multiple, and the last).

**Moves, by shape.**

| Shape | Example | Rows |
|---|---|---|
| `below` greatest multiple up to a number | 999 and 57 | `57 × 20 = 1140`, hops back `1140 − 57 = 1083` … `1026 − 57 = 969`, ringed `57 × 17 = 969`, check `999 − 969 = 30` (less than one 57) |
| `from` smallest multiple from a number | 1000 and 57 | the same, stepping back until one more hop drops below 1000 |
| `add` least number to add | 555 and 12 | hops to 564 and one past (552); ringed `564 − 555 = 9`; check `555 + 9 = 564` |
| `between` the one multiple inside a range | 15s between 40 and 60 | one row per nearby multiple; the one inside ringed; checks divide it by each number |
| `short` one short of a common multiple | 4, 5, 6 with remainders 3, 4, 5 | `4 − 3 = 1` (each), tracks meet at 60, ringed `60 − 1 = 59`, checks `4 × 14 + 3 = 59` … |
| `count` multiples in a range | 12s up to 2008 | `12 × 167 = 2004`, `12 × 168 = 2016` (past), ringed `167 numbers` (or `24 − 3 + 1 = 22`); check |
| `count` with "but not" | 3 but not 6, 100 to 200 | the 3s counted, the 6s counted, ringed `33 − 17 = 16`; check `16 + 17 = 33` |

The jumps start from a round anchor (`57 × 20`) and take at most four hops, as the lessons do; otherwise the
question is refused. A question that asks for the digit sum of what is found ends on `3 + 9 + 6 = 18`.

**Truth rules** (`stripChecks.ts`, each with a mutation test):

- T1 the step is the LCM of the numbers (by Euclid, here), every track's dots are exactly the multiples of its
  number up to the step, and the meeting column is the first value every track shares;
- T2 every point on the line is a true multiple (`value = step × place`), the given marks are the givens, hops join
  neighbouring multiples one step apart, and a point is marked outside exactly when it is outside what is asked;
- T3 the answer is worked out again from the givens by a second route (largest multiple: `L − L mod k`; a
  count: `⌊hi/k⌋ − ⌈lo/k⌉ + 1`, minus the same for the "but not" number; one short: `LCM − 1`) and equals the
  scene's answer and the ringed row;
- T4 the check row is true and says what it should (the gap to the given number is less than one step; the count
  adds back up);
- rows (shared, `divChecks.ts`): every row is true whole-number arithmetic (÷ exact), every number with a source
  equals it, every token shows once, one ringed result, at most two turns each with one right choice that is
  what the board then shows, no forbidden word, no symbol in anything spoken.

### 2.2 The sieve (groups E to G)

**Picture.** A grid of numbers: a range in rows of ten (units in columns, so the multiples of 2 and 5 make
columns), a short list in one row, or the prime digits 2, 3, 5, 7 as tens down the side and units across the top.
A move crosses numbers out with one rule, in that rule's colour; what is left gets a ring.

**Rules a move may use:** 1 is not prime; the multiples of a prime p other than p; numbers that do not leave
remainder r when divided by d (a clue); numbers that do not go into n (a divisor test).

**Moves, by shape.** Count (`q036`: 2 to 49, cross 2s, 3s, 5s, 7s, ring the 15 left, add the rows
`4 + 4 + 2 + 2 + 3 = 15`); odd primes (25, then `25 − 1 = 24`); even primes (only the 2s step: what is even and
left is 2); odd one out (the one crossed, `27 = 3 × 9`); prime digits; reversed (the ten primes from 51 to 99
reversed into a second row, sieved again: 4 left); clues (after the sieve or a list, each number divided by 3
with its remainder written, those without remainder 1 crossed); divisor tests (`2023 = 11 × 183 + 10`, crossed).
The step for 7 carries the rows `49 = 7 × 7`, `77 = 7 × 11`, `91 = 7 × 13` (91 is the number children miss) and a
turn: which of these does 7 go into?

**Truth rules** (`sieveChecks.ts`, each with a mutation test):

- S1 the cells are exactly the numbers asked about (worked out again from the scene's source), in place;
- S2 each cross move crosses exactly the cells still standing that fail its rule, and nothing else;
- S3 cells are ringed as primes only after every prime up to the square root of the largest cell has had its move
  (and 1 is crossed), every ringed cell is prime and every standing cell is ringed;
- S4 a clue or divisor move writes one true row per cell it tests, and the remainder on that row decides the cross;
- S5 the answer is worked out again from the source by a second route (`isPrime` over the range, the reversed
  digits, the remainders) and equals the scene's answer and the ringed row; a count row's terms are the ringed
  cells in each grid row.

## 3. Delivery

The scene starts where the lesson starts working (the first beat after the question with anything on the board),
so the lesson's own opening, and any turn in it, plays first. Every scene ends on the keyed answer (a number, or
the keyed text for "Cannot be: 16"): if what it finds is not the key, the question is refused. The lesson's
answer line gives the words for the result row when it fits a phone ("Coins = 25", "43 coins").

## 4. Still refused, and why

- **H and I (8):** the maths is an argument (a counterexample, a parity or digit argument, "one of three numbers
  in a row is a multiple of 3"), not a calculation a picture can carry. A scene would have to judge statements
  it cannot work out on the board.
- **J (1):** the scene would have to judge four choices it is not given (only the keyed one reaches the board).
- **K (2):** "all of these" and the missing digit by 7 are judged against the choices; trying every digit would
  find 196 as well as 896, so a scene could not end on the key without the choices.
- **L (4):** counting factors needs a factor-pair picture (a rainbow); listing 36's nine factors does not fit a
  phone row, and the smallest number with 6 factors is only shown among the choices. Worth a third scene later.
- **M, N (2):** one-offs (an example and then an argument; a lesson that answers before its prime lines).
