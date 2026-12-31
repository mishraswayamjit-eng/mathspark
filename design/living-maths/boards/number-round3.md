# Number chapters, round three (Grade 5)

Branch `lm-number3`. Goal: at least 30 more Grade 5 questions served by Living Maths in the number
chapters, without loosening any truth check. Result: **31 newly served** (gr5_interest +15,
gr5_sequences +10, gr5_placevalue +6). Every scene served before is byte-for-byte the same
(hash of all 2,783 previously served Grade 5 scenes before and after: 0 lost, 0 changed).

Each shape follows the lesson's own route. Each has new truth rules (each with a mutation test that
fails when the rule is broken) and an independent check in `src/lib/__tests__/livingNumber3.test.ts`
that works the keyed answer out again from the question text with plain arithmetic, sharing no code
with the board.

## Bar board, simple interest (gr5_interest only, tried after every older recipe)

Readers: `src/lib/living/bar/fromLessonInterest3.ts`. Builders: `recipesInterest.ts`,
`recipesInterest3.ts`. Truth rules: `facts.ts`.

| Shape | What the scene does | Served |
|---|---|---|
| rateBack | one person's deposit and amount (or interest) give the rate; the lesson's ending uses it for someone else | 3 |
| twoBack / twoHandBack | two banks for the same years, then everything back (or a total the lesson carries on from) | 3 |
| sameRate | savings split between two banks that earn the same interest: the second deposit is the rest, the second rate is one year shared over its hundreds | 2 |
| restDeposit | interest from two banks together: the first bank's years come off, the rest gives the second bank's hundreds, then its deposit | 2 |
| twoTimes | one deposit seen after two numbers of years: the difference is the years between, shared into one year; the early amount less its interest is the deposit (then the rate) | 2 |
| partsRate | the interest given as spent and left: put together first, then the rate | 1 |
| amountSpend | deposit and interest both given, all taken out, some spent: what is left | 2 |

New rules, in plain words:
- N1–N3 (deposits together): the deposits are written as the two accounts' deposits added; everything back is the deposits plus the interest, worked out last and ringed.
- S1–S4 (same interest): both accounts earn the same in the same years; one year of each is drawn side by side, the second written after the first and before the rate; the savings are the two deposits, the second worked as the rest; the ringed rate is that year shared over the hundreds.
- Q1–Q4 (interest together): the whole is both accounts' interest; the interest bar is the first account's years then the second's interest; the second's interest is worked as the rest, then each hundred's interest over the years, then the hundreds, in that order; the ringed deposit is the hundreds made back into rupees.
- W1–W5 (two times): the late years are more than the early ones; each amount is the deposit plus that many years; each bar is the deposit then its years; the years between are worked from the two amounts and then shared; the deposit is the early amount less its interest; the ring is on the deposit.
- Parts: the two parts make the interest, and are written together first ("a + b = I").
- M1–M5 (amount and spend): the interest is a whole number of years at the rate the story gives (the story holds together); the amount bar is the deposit then the interest; the spending bar is the same money, spent then left, on the same scale; the amount is worked first, then the spending comes off; the ring is on what is left.

## Sequence strip

| Shape | Chapter | Served |
|---|---|---|
| built (rule 22): each term made from rows under its box (a number times itself, times itself twice, a top over a bottom, a digit written so many times) | gr5_sequences | 7 |
| steps from a start written with a letter (rule 23): "(f − 9) is even: the 25th odd number after it" | gr5_placevalue | 5 |
| a far term counted from a number ("the 27th even number after 27") | gr5_placevalue | 1 |
| prime jumps (rule 24): the jumps are the primes in order | gr5_sequences | 3 |

Rule 24, in plain words: five or more printed terms in a row; every jump goes the same way in whole
numbers; the jumps are the prime numbers in order with none left out (checked by trial division,
written apart from the generator); no other rule fits the printed terms; no little arcs (the next
prime is not a fixed step); every chip in the jumps row is a prime and the next prime after the one
before; the scene says they are the prime numbers and says each new jump as the next prime. The
reader tries primes only as a second pass in gr5_sequences, only when nothing else fits, only when
the lesson calls the jumps primes, and only when the lesson writes its next jumps itself and they are
the strip's.

## Still refused, with reasons

- Interest: 13ec64a9 and 3c453b93 (alligation: a mixture, a different method); 5a0113bc (the gap per year gives a time, not drawn); 3e15386d (trial of years); 98c88c51 (decimal rupees); e15d0d87 (an extra multiplying step the bars would skip); EXT_G5_FP_2020_018, 2023_009, 2023_019, 2023_024, 2024_038, 2025_026, 2025_040 (per-cent tricks, deposits not whole hundreds, months).
- Sequences: q002 (the lesson tries 222 and 2, never writes rows); q030 (seven digits: too long for a box on a phone); q026 (digits shuffled, not a row); G5A_SEQUENCES_001 (each term the two before added: a later board); G5A_SEQUENCES_002 and EXT_G5_FP_2016_030 (two strands woven together); "None of these" keys; reasoning questions (units digits, counting terms below a number, n written n times).
- Place value: EXT_G5_FP_2020_005 (the lesson walks each number; it never counts the jumps, so a strip would teach a different method); hidden-digit products (need a row-label view the place board does not have).
- Algebra (no new shape this round): IPMTB_grade5_ch01_q033 walks each even number with a letter start, a strip of symbolic boxes the sequence board cannot hold; the rest are expression work the expr board does not draw yet.

## Edits to existing tests

- `livingBarMoney.test.ts`: `recipeOf` and `recompute` learn the round-three shapes (the deposits-together amount, and `interestPair`), each recomputed with the textbook formula. No truth check touched.
- `livingCensus.test.ts`: floors raised to the measured counts for gr5_placevalue (209), gr5_sequences (91), gr5_interest (115).
- `livingSequence.test.ts`, guard tests and fixtures: unchanged (the prime reader is a second pass in gr5_sequences, so that test's node-free run sees exactly what it saw before).

## Weak spots

- Fixed on the way: the sequence strip's place tags ("1st", "25th") were 15px on a phone; they now never go under 20px (`layout.ts`), checked in the browser on every far-term scene of the gallery and this round, no overlaps.
- The bar board's working note shrinks to about 17px at 600 × 400 when the unit card sits beside it (two-bank scenes, and older scenes with a card). Board layout, not fixed here.
- Bar names are drawn at about 14px on a phone; this round's bars that had a number in the name ("1 year", "3 years") were renamed ("A year", "Early", "Later") so no number is that small. The years still show as blocks and in the ledger.
- The amountSpend reader trusts the story card's words "deposit" and "interest" to tell the two numbers apart; a card that names them differently is refused, not misread.
- Prime jumps assume the lesson's jumps row starts at the first gap; a series whose primes start part-way is refused.
