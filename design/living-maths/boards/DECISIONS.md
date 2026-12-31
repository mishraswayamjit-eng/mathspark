# Living Maths boards: decisions (27 Dec 2026)

Six design documents in this folder, one per board, written by six parallel design agents. The owner chose
on 27 Dec 2026:

| # | Board | File | Chosen option | First coverage (Grade 5) |
|---|---|---|---|---|
| 1 | Expressions down the page | `expressions.md` | V1, the equals ladder | about 220 of 650 |
| 2 | Bar model | `bar-model.md` | A, one tape with living parts | about 408 of 693 |
| 3 | Fraction bars and sets | `fractions.md` | B, the fraction wall | about 227 of 296 |
| 4 | Factor tree and Venn | `factor-tree.md` | A, tree then Venn | about 235 of 492 |
| 5 | Place value and column sums | `place-value.md` | A, sliding digits (plus one counters close-up) | about 290 of 519 |
| 6 | Geometry | `geometry.md` | A, twin stage (protractor check from C) | about 171 of 384 |

**For every board:**
- **Word problems:** when a board animates one step and the question asks for more, the lesson's own checked
  ending finishes it on the ordinary board (as Grade 5 equations do).
- **AI-written questions** are included when they pass the same generators and truth checks. They reach
  children only when the AI-questions switch is on.

**Defaults for the open questions in each document** (chosen by the lead agent; the owner can overturn any):

- **Expressions:** refuse negative middle results in nested brackets for now; a 7-line scene is fine; the
  integer number-line strip comes in a second pass; no "try each option" puzzle mode yet.
- **Bar model:** total-cost, change and unit-conversion questions keep their table lessons for now; per-cent
  bars in multiples of 5, a 1% card later; multi-leg speed journeys stay on the ordinary lesson for now.
  - *29 Dec 2026:* the lead reversed the first part on the owner's instruction to cover Grade 5 end to end: total-cost and change questions are now taught on the ratio table, and unit conversions and "how many glasses" on the unit ladder (`ratio-table-unit-ladder.md`; switches `SERVE_TOTAL_COST` and `SERVE_UNIT_CONVERSIONS`).
- **Fractions:** no bars thinner than 1/48; Sparky may say "one whole and two ninths" while the ring shows
  11/9; fractions are spoken as names ("two tenths"); big sets show numbers in the pieces, not counters; colours
  shared with the bar model (indigo for the part we want, yellow for what is taken away).
- **Factor tree:** trees are used for small LCMs too; primes are coloured by which number they came from;
  squares by pairing primes, the three-number layout and the ladder method come later.
- **Place value:** digits move and the point stays still; the Indian system by default with period headers
  shown; keep the counters close-up at the first regroup; long division and 3-digit × 3-digit come later.
- **Geometry:** triangle area as "box it in, it is half the rectangle"; unit squares only for whole-number
  sides up to 30; the same scene for repeated angle drills; clock and compass stay on the ordinary lesson.

**Next:** the foundation step (a board registry so each board is new files plus one registration line; shared
tape primitive for boards 2 and 3; player improvements), then six coding agents in parallel.
