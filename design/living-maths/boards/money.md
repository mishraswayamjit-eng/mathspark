# Living Maths board family: money (ledger, year strip, per-cent recipes)

Grade 5 only. Topics: profit and loss (`gr5_profitloss`, 75 questions, 13 served today), simple interest
(`gr5_interest`, 128, 73 served), percentage (`gr5_percentage`, 231, 149 served). Source of the gaps:
`design/living-maths/G5-CENSUS.md`, sections 3 to 7.

Three parts:

| Part | What it is | Board name | New questions (expected) |
|---|---|---|---|
| A | **Money ledger**: two money bars, spent and earned, on one scale; the gap is the profit or loss | new board `ledger` | 46 |
| B | **Interest year strip**: the deposit drawn as hundreds that each earn ₹R a year; the interest drawn as equal year blocks | new recipes in `bar` | 31 |
| C | **More per-cent bar recipes**: back to 100%, selling price back to cost price, a 1% card, a unit fraction to a per cent | new recipes in `bar` | 20 |

Total: about **97** more Grade 5 questions served. Profit and loss goes from 13 to 63 of 75 (84%). Simple
interest goes from 73 to 109 of 128 (85%). Percentage goes from 149 to 160 of 231 (69%; 94% of the 170 that are
not owner-held).

**Out of scope.** The 61 "total cost and change" shopping questions in percentage stay on their table lessons
(owner decision). The census also puts signed money (integers, 9), money stories in decimals (11) and some
operations and mixed stories in a wider "ledger" family; they are not designed or counted here (see open
question 11).

Shared rules for all three parts:

- **Exact money.** Every value is an exact fraction (`Frac` from `src/lib/living/bar/arith.ts`). Rupees and paise
  are exact: a value whose denominator does not divide 100 is never shown as money. Nothing is rounded unless the
  lesson rounds, and then the scene says "about" and the check stage uses the rounded value the lesson used.
- **The base is always said.** Every per cent in every scene names what it is a per cent of: "of the cost price",
  "of the marked price", "of all the students", "of each ₹100, every year".
- **Profit is not green and loss is not red.** `success` means "right" in this app and `retry` means "not
  quite". Profit uses the `action` wash (the part we look at); loss and discount use the `star` wash that tapes
  already use for "taken away". The check stage keeps `success`, because the check really is "it fits".
- **Phone type floor.** On a phone (board about 340 × 300), every number a child must read is at least 20px:
  bar totals, the gap, the card, the account book, the ringed answer, count chips. A part label is drawn inside a
  part only when it fits at 20px; otherwise the part carries no number and the same value is in the account book
  or on the card (see open question 2).
- **The last line is the keyed answer**, or the scene hands back to the lesson's own ending (`assembleLesson`),
  exactly as every board does now.
- **Forbidden words** are the app-wide list (never "Wrong", "Incorrect", "Failed", "Error"). "Loss" is a maths
  word and is allowed.

How every count in this file was made is in section D. Open questions for all three parts are in section F.

---

## Part A. The money ledger (new board `ledger`)

### A1. What the child sees

Two bars start at the same left edge and use one scale (rupees per pixel). The top bar is the money that went
out. The bottom bar is the money that came in. Each bar is cut into one part per item (the diyas, the paint).
The bar's total sits above its right end. A thin drop line falls from the end of the shorter bar. The piece of
the longer bar past that line is the **gap**: the profit if earned is longer, the loss if spent is longer. A
brace marks the gap and its value is ringed when it is the answer.

Below the bars sits a small **account book**: two columns, Spent and Earned, one line per item ("200 × ₹3 =
₹600"), and a total line. The book is where every item's number lives at full size. When the narration names an
item, that part of the bar and that line of the book are highlighted together (`hl`).

Bar names by story:

| Story | Top bar | Bottom bar | Gap word |
|---|---|---|---|
| Stall, shop, business (several items) | Spent | Earned | profit or loss |
| One article bought and sold | Cost price | Selling price | profit or loss |
| Discount | Marked price | Sale price | discount |
| Wholesaler and retailer (FP_2017_003) | List price (third bar, on top) | Paid by retailer, Sold by retailer | profit |

What is large: the two totals, the gap value, the book lines, the ringed answer. What is quiet: the bar names
(15px, `ink-muted`), the cuts between parts, the drop line (dashed `line`), the brace.

Count chips. A count the story derives ("180 sold" from 200 − 20) appears as a small pill next to the Earned
bar name, written when its line is written. Chips are 20px on a phone.

Per cent. When the question asks for a profit or loss per cent, the base bar (cost price, or marked price for a
discount) is measured in one of two ways:

- **Fraction route** (gap ÷ base is m/k with k at most 12): the base bar is cut into k equal parts, a copy of the
  gap slides under it and covers m parts. "One part of four. A quarter is 25 per cent."
- **1% route** (anything else, such as 76 of 400): a card says "1% of ₹400 = ₹4", a ruler of tens (0%, 10%, …,
  100%) appears under the base bar, and the gap copy slides under it to its mark. "76 ÷ 4 = 19. So the loss is 19
  per cent of the cost price."

**Phone (about 340 × 300)**, story AIGEN 5887181f (diyas):

```
┌────────────────────────────────────────┐
│ Profit = earned − spent        (15px)  │
│ Spent                         ₹850     │  name 15px quiet, total 20px
│ ▕ diyas ₹600      ▕ paint ▕            │  bar 36px; parts drawn to scale
│ Earned  (180 sold)             ₹1,560  │  count chip 20px
│ ▕ shop ₹960             ▕ stall ₹600  ▕│
│                     ┆└── ₹710 ──┘◯     │  drop line, brace, gap 20px ringed
│ ───────────────────┬────────────────── │
│ SPENT              │ EARNED            │  book header 15px
│ 200 × 3 = 600      │ 120 × 8 = 960     │  book lines 20px
│ paint      250     │  60 × 10 = 600    │
│ total      850     │ total    1,560    │
└────────────────────────────────────────┘
```

Height budget: note 22, Spent name and total 24, bar 36, Earned name 24, bar 36, brace 34, rule 6, book 4 × 26 =
104. Total 286 of 300. A book column shows at most three item lines on a phone; a fourth and later item fold
into "others" with their sum (the book on tablet and laptop shows all of them).

**Tablet (about 600 × 400)**: the same column, drawn larger. Bars about 520px long, book lines at 22px, item
labels fit inside most parts at 20px, so parts carry their own value as well.

```
┌──────────────────────────────────────────────────────────────┐
│ Profit = money earned − money spent                          │
│ Spent                                     ₹850               │
│ ▕ 200 diyas × ₹3 = ₹600        ▕ paint ₹250 ▕                │
│ Earned   (180 sold)                                 ₹1,560   │
│ ▕ 120 × ₹8 = ₹960                  ▕ 60 × ₹10 = ₹600       ▕ │
│                                   ┆└──── profit ₹710 ────┘◯ │
│ ─────────────────────────────┬────────────────────────────── │
│ SPENT                        │ EARNED                        │
│ 200 × 3 = 600                │ 120 × 8 = 960                 │
│ paint 250                    │ 180 − 120 = 60 · 60 × 10 = 600│
│ total 850                    │ total 1,560                   │
│ check: 710 + 850 = 1,560 ✓                                   │
└──────────────────────────────────────────────────────────────┘
```

**Laptop (about 830 × 530)**: the picture on the left (bars about 540px), the account book in a side column on
the right (about 250px), as the bar board's stage layout does from 820px.

```
┌────────────────────────────────────────────────────────────┬───────────────────────┐
│ Profit = money earned − money spent                        │ SPENT                 │
│                                                            │ 200 × 3 = 600         │
│ Spent                                   ₹850               │ paint 250             │
│ ▕ 200 diyas × ₹3 = ₹600      ▕ paint ₹250 ▕                │ total 850             │
│                                                            │                       │
│ Earned  (180 sold)                              ₹1,560     │ EARNED                │
│ ▕ 120 × ₹8 = ₹960                ▕ 60 × ₹10 = ₹600       ▕ │ 200 − 20 = 180        │
│                                 ┆└──── profit ₹710 ────┘◯ │ 120 × 8 = 960         │
│                                                            │ 180 − 120 = 60        │
│                                                            │ 60 × 10 = 600         │
│                                                            │ total 1,560           │
│                                                            │ 1,560 − 850 = 710     │
│                                                            │ 710 + 850 = 1,560 ✓   │
└────────────────────────────────────────────────────────────┴───────────────────────┘
```

Per cent, phone (EXT_G5_FP_2022_011, worth ₹400, sold ₹324, 1% route):

```
┌────────────────────────────────────────┐
│ Cost price                     ₹400    │
│ ▕                                    ▕ │
│ Selling price           ₹324           │
│ ▕                        ▕┆└ ₹76 ┘     │  loss drawn on the cost bar, star wash
│ 0%  10%  20% ... 100%  (ruler, 15px)   │
│ ▕▔▔▔▔ ₹76 ▔▔▏19%                       │  gap copy under the ruler
│ ┌──────────────────┐                   │
│ │ 1% of ₹400 = ₹4  │  card 20px        │
│ └──────────────────┘                   │
│ 76 ÷ 4 = 19   →  loss 19% ◯            │
└────────────────────────────────────────┘
```

### A2. Shapes served

Lessons are regular here. A stall lesson writes the spent items, the spent total, the sold count (if any), the
earned items, the earned total, then "earned − spent = profit" and a check. The generator reads only the
lesson's written lines and the question text; it never invents a step.

How the generator reads quantities:

- **Working lines**: each written line is parsed as one exact operation: `a × b = c`, `a + b = c`, `a − b = c`,
  `a ÷ b = c`, with thousands separators, ₹ / Rs. and paise allowed (`numbersIn`). A line with two `=` signs is
  split into a chain and each link must be true.
- **Roles from words** in the line's `say` and the question text: bought, buys, paid, spends, cost, purchase,
  rent, transport, wrapping → **spent**; sells, sold, earned, gets, receives, collects → **earned**; crack, broke,
  left, unsold, free, gave away, spoiled → a **count** adjustment (no money). The label line "Profit = money
  earned − money spent" (or "Cost price = selling price + loss") fixes the gap's direction.
- **Totals**: a sum line whose addends are already items of one role becomes that bar's total. A product line
  `n × p = v` becomes an item with a count chip n and price p.
- **Gap**: the line `E − S = G` (or `S − E = L`) where E and S are the two totals.
- **Givens**: numbers from the question text and the label lines only.
- **Per cent**: `G/B = m/k = p/100` (fraction route) or `B ÷ 100 = c` then `G ÷ c = p` (1% route).

| Shape | Census group(s) | Count | Real example | Moves, line by line | Final line |
|---|---|---|---|---|---|
| Profit from CP and SP | simple | 7 across these three rows | G5A_PROFITLOSS_001: "A shopkeeper bought a toy car for ₹40 and sold it for ₹55. How much profit did he make?" | Cost bar ₹40; Selling bar ₹55; drop line at 40; gap appears; `55 − 40 = 15` | profit ₹15, ringed on the gap |
| SP from CP and loss | simple | (in the 7) | G5A_PROFITLOSS_004: "Ravi bought a cricket bat for ₹500. He sold it to a friend at a loss of ₹80. For how much did he sell the bat?" | Cost bar ₹500; loss ₹80 marked on its right end (star wash); Selling bar drawn up to the cut; `500 − 80 = 420` | ₹420 ringed at the Selling total |
| CP from SP and loss (or profit) | simple | (in the 7) | G5A_PROFITLOSS_006: "Sita sold a storybook for ₹150. She made a loss of ₹30. How much had she paid?" | Selling bar ₹150; Cost bar unknown (dashed); loss ₹30 added past 150 on the cost bar; `150 + 30 = 180`; check `180 − 150 = 30` | ₹180 ringed at the Cost total |
| Stall: several items bought and sold | stall-ledger | 22 | AIGEN 5887181f (diyas, see A6) | spent items one by one, spent total; count chip; earned items, earned total; gap; check | profit ₹710 ringed |
| Stall: one item's margin times a count | stall-ledger, discount | 3 | AIGEN a7e98512: "She spends ₹8 on ingredients for each samosa and sells each one for ₹12 … 25 samosas … total profit?" | one-item bars ₹8 and ₹12, gap ₹4; chip "25 samosas"; card `25 × 4 = 100` (the same gap stamped as a count, not drawn 25 times) | ₹100 ringed on the card |
| Stall with a hand-back ending | stall-ledger | 1 | EXT_G5_FP_2018_019 | bars and gap as above; the lesson's own last lines play after the scene | lesson's own ending |
| Discount group: a stall with a marked price and a cheaper batch | discount | 5 | AIGEN 25704843: "He purchases 80 boxes at ₹125 each … wrapping ₹400, ribbons ₹200, transport ₹400 … sells 60 boxes …" | spent items (small items merged into "extras"); earned at marked price, then the discounted batch; gap | "Profit of ₹3,250" ringed |
| Discount per cent from two prices | change (percentage) | 1 | EXT_G5_FP_2016_032: "A shirt costing Rs.700 is sold for Rs.651. What was the discount percent?" | Marked ₹700; Sale ₹651; gap ₹49 (star wash); card "1% of ₹700 = ₹7"; `49 ÷ 7 = 7` | 7% ringed |
| Profit or loss per cent, one article | profit-percent | 5 across these three rows | EXT_G5_FP_2022_011: "An article worth Rs.400 is sold for Rs.324. Find the loss percent." | Cost ₹400; Selling ₹324; gap ₹76; card "1% of ₹400 = ₹4"; ruler; `76 ÷ 4 = 19` | 19% ringed, "of the cost price" said |
| Profit per cent, stall or bulk | profit-percent | (in the 5) | EXT_G5_FP_2021_002: "buys 1000 candy bars at 5 for Rs.2 … sells … 2 for Rs.1. Profit/loss percent?" | chips "200 fives", "500 twos"; Cost ₹400, Selling ₹500; gap ₹100; cost cut into 4; gap covers one part | "25% Profit" ringed |
| Profit per cent with a thirds answer | profit-percent | (in the 3 above) | AIGEN 0b7c7609: "She spends ₹240 on ingredients and ₹60 on packaging … sells each for ₹8 … 10 left unsold" | Spent ₹300; chip "50 sold"; Earned ₹400; gap ₹100; spent cut into 3; gap covers one | "33⅓%" ringed (vulgar fraction, matched to the key exactly) |
| Three bars: list, paid, sold | profit-percent | 1 | EXT_G5_FP_2017_003: "discount of 20% on the list price to a retailer. The retailer sells at 8% discount … profit %" | three bars on one scale in per cents of the list price (List 100, Paid 80, Sold 92; unit `percent`); gap 12; the base is what the retailer paid, 80; card shows the written chain `12/80 = 3/20 = 15/100` | 15% ringed, "of what the retailer paid" said |
| Story ending in a ledger | story | 1 | AIGEN 5fefd62f | ledger as a stall; the lesson's last line plays after | lesson's own ending |

Total for Part A: **46** (profit and loss 45, percentage 1).

### A3. Shapes refused

| Refused shape | Count | Example | Why |
|---|---|---|---|
| "None of these" keys | 2 | EXT_G5_FP_2023_023 | The last line cannot equal the key. |
| Three bars in a chain with a gap of a gap | 1 | EXT_G5_FP_2025_006 ("profit would have been twice the loss") | Needs an unknown cost found from a ratio of two gaps; that is an equation, not a ledger. |
| Which price is better (a comparison, word answer) | 3 | G5A_PROFITLOSS_010, G5A_PROFITLOSS_007, G5A_PROFITLOSS_008 | The answer is a word; nothing to ring. |
| "How much more" between two items | 1 | AIGEN 249c24ef | The answer is a difference of two items inside one bar, not the gap. |
| Lesson splits a product into helper lines | 1 | AIGEN 0937e6f4 | Lines such as "100 × 5 = 500" are pieces of 125 × 4; the reader cannot tell which line is an item. |
| Discount inside one item's price | 1 | AIGEN d6513269 ("wholesaler gives her a 20% discount on the total bill") | The spent bar would need a per-cent cut inside one item; conservative refusal (open question 7). |
| Count never written as a line | 1 | EXT_G5_FP_2024_024 (26 − 14 = 12 is only said) | A chip must come from a written line. |
| Donation after the profit, toffees per rupee | 2 | AIGEN 83b1192f, EXT_G5_FP_2016_021 | A per cent of earnings taken away after the gap; a rate inverted (toffees per rupee). Two pictures in one. |
| Successive per-cent changes | 0 here | (see Part C) | Each change has a different base. |
| Too-small parts that cannot be merged | 0 seen | | Rule: consecutive parts under 6px merge into one "extras" part with their sum; if a part under 6px is the one the narration names on its own, refuse. |

### A4. Truth rules (`ledgerProblems(scene)`, one line each)

1. Every value is an exact `Frac`; every money value has a denominator dividing 100.
2. Each bar's total equals the sum of its parts exactly.
3. Each part with a count chip has value = count × price exactly.
4. All bars use one scale: each drawn part's width is value × px-per-rupee within 1px, or the part is a gap run with a break mark and its value written.
5. Parts under 6px are merged into an "extras" part whose value is their exact sum; no drawn part is under 6px.
6. The drop line sits at the shorter bar's end exactly (within 1px).
7. The gap value equals |earned − spent| exactly; kind is `profit` only if earned > spent, `loss` only if spent > earned; equal bars are refused.
8. A discount gap equals marked − sale exactly and is drawn on the marked bar.
9. Every per cent names its base bar, and the base bar exists in the scene; the narration line that states the per cent contains the base words.
10. Fraction route: the base bar is cut into k equal parts (k ≤ 12), the gap copy covers m parts, and m/k = gap/base exactly.
11. 1% route: the card value equals base ÷ 100 exactly, and the written per cent equals gap ÷ card exactly.
11a. Chain route: every fraction in the card's chain equals gap ÷ base exactly, and the last has denominator 100.
12. Each count chip is a given or the result of a written line before the first use of that chip.
13. Givens appear before any working line; every number said is a given or already written (reuse the bar board's rule).
14. The check stage is last, is ticked, and states spent + profit = earned (or earned + loss = spent, or sale + discount = marked) exactly.
15. The ringed value equals the keyed answer (with `numbersIn` able to read ⅓ ⅔ ½ ¼ ¾), or the scene hands back.
16. Phone layout: totals, gap, card, chips, book lines and ringed answer are at least 20px.
17. No forbidden word in any `say`, note or card.

### A5. Data sketch (new board `ledger`)

The ledger is a **new board**, not a bar recipe. It reads a different kind of lesson (stories with items,
roles and counts), it has an account book, and its two bars mean "out" and "in" rather than parts of one whole.

```ts
type Money = Frac;                                   // exact rupees

interface LedgerItem {
  id: string;
  label: string;                                     // "diyas", "paint", "extras"
  value: Money;
  count?: { n: number; each: Money; unit?: string }; // 200 × ₹3
  merged?: string[];                                 // ids folded into "extras"
}

type LedgerRole = 'spent' | 'earned' | 'cost' | 'selling' | 'marked' | 'sale' | 'list' | 'paid';

interface LedgerBar {
  id: string;
  name: string;                                      // "Spent", "Cost price"
  role: LedgerRole;
  items: LedgerItem[];
  total: Money;
  unknown?: boolean;                                 // dashed until found
}

interface LedgerChip { id: string; label: string; value: number; line?: number }

interface LedgerGap {
  kind: 'profit' | 'loss' | 'discount';
  from: string;                                      // shorter bar id
  to: string;                                        // longer bar id
  value: Money;
}

type LedgerPercent =
  | { base: string; route: 'fraction'; k: number; m: number; value: Frac }
  | { base: string; route: 'onePercent'; card: Money; value: Frac }
  | { base: string; route: 'chain'; chain: Frac[]; value: Frac }; // card shows 12/80 = 3/20 = 15/100

interface LedgerScene extends SceneBase {
  board: 'ledger';
  unit: 'rupees' | 'percent';                       // 'percent' only for list-price stories
  bars: LedgerBar[];                                 // 2, or 3 for list/paid/sold
  chips: LedgerChip[];
  gap?: LedgerGap;
  perItem?: { item: string; margin: Money; n: number }; // one item's gap × a count
  percent?: LedgerPercent;
  givens: string[];
  answer:
    | { kind: 'gap'; value: Money }
    | { kind: 'total'; bar: string; value: Money }
    | { kind: 'percent'; value: Frac; text: string } // text "33⅓%"
    | { kind: 'card'; value: Money };
  lines: LedgerStage[];
}

interface LedgerStage { kind: 'solve' | 'check'; frames: LedgerFrame[] }

interface LedgerFrame extends FrameBase {             // say, ask
  show?: string[];                                    // bars or items to draw
  add?: string;                                       // an item slides into its bar
  total?: string;                                     // a bar's total is written
  chip?: string;
  drop?: true;
  gap?: true;
  cut?: { bar: string; k: number };
  slide?: 'gapCopy';
  ruler?: true;
  card?: string;
  book?: { col: 'spent' | 'earned' | 'note'; text: string };
  note?: string;                                      // label strip
  ring?: true;
  tick?: true;
}
```

### A6. Narration

Templates (fixed sentences, slots in braces; one or two short sentences per step):

| Step | Template |
|---|---|
| Opening | "Profit is the money that comes in, take away the money that goes out. So we need two totals." |
| Spent item | "{Name} spends {count} times {price}: that is {value} rupees." / "Then {label}: {value} rupees." |
| Spent total | "Everything that went out: {total} rupees." |
| Count chip | "Only {n} were sold. {Name} still paid for all {m}." |
| Earned item | "{count} at {price} rupees each brings in {value} rupees." |
| Earned total | "Everything that came in: {total} rupees." |
| Drop line | "Line the two bars up. Where the shorter one stops, look at what is left." |
| Profit | "The money in is longer by {gap} rupees. That is a profit of {gap} rupees." |
| Loss | "The money out is longer by {gap} rupees. That is a loss of {gap} rupees." |
| CP from SP and loss | "With a loss, the cost was more. Put the {loss} rupees back: {sp} plus {loss} is {cp}." |
| Base | "Profit per cent is always out of the cost price, {base} rupees." / "Discount per cent is out of the marked price." |
| Fraction route | "Cut the cost price into {k} equal parts. The profit covers {m} of them, so it is {p} per cent." |
| 1% route | "One per cent of {base} rupees is {card} rupees. {gap} divided by {card} is {p}. So it is {p} per cent." |
| Check | "Check: {spent} plus {profit} makes {earned}. It fits." |

**Narration 1: G5A_PROFITLOSS_006** (sold ₹150, loss ₹30, key ₹180)

1. "Sita sold a storybook for 150 rupees and made a loss of 30 rupees." (Selling bar ₹150 draws in.)
2. "She made a loss, so she had paid more than 150 rupees." (Cost bar appears dashed, longer.)
3. "Put the 30 rupees back: 150 plus 30 is 180." (Loss piece ₹30 joins the cost bar; `150 + 30 = 180`.)
4. "She had paid 180 rupees for the storybook." (₹180 ringed at the Cost total.)
5. "Check: 180 take away 150 is 30, the loss in the story. It fits." (`180 − 150 = 30` ✓)

**Narration 2: AIGEN 5887181f** (diyas, key ₹710)

1. "Profit is the money that comes in, take away the money that goes out. So we need two totals." (Label strip.)
2. "Priya's father buys 200 diyas at 3 rupees each: that is 600 rupees." (Diyas part slides into Spent; book `200 × 3 = 600`.)
3. "Then paint and glitter: 250 rupees. Everything that went out: 850 rupees." (Paint part; Spent total ₹850.)
4. "20 diyas cracked. Only 180 were sold, but he still paid for all 200." (Chip "180 sold"; book `200 − 20 = 180`.)
5. "120 diyas at 8 rupees each bring in 960 rupees." (Shop part slides into Earned.)
6. "180 take away 120 leaves 60 diyas. 60 at 10 rupees each bring in 600 rupees." (Stall part; book lines.)
7. "Everything that came in: 1,560 rupees." (Earned total ₹1,560.)
8. "Line the two bars up. Where the spent bar stops, look at what is left." (Drop line.)
9. "The money in is longer by 710 rupees. That is a profit of 710 rupees." (Gap brace, `1,560 − 850 = 710`, ringed.)
10. "Check: 850 plus 710 makes 1,560. It fits." (`710 + 850 = 1,560` ✓)

**Narration 3: EXT_G5_FP_2021_002** (candy bars, key "25% Profit")

1. "He buys 1000 bars in fives. 1000 divided by 5 is 200 fives, at 2 rupees each: 400 rupees." (Chip "200 fives"; Cost bar ₹400.)
2. "He sells them in twos. 1000 divided by 2 is 500 twos, at 1 rupee each: 500 rupees." (Chip "500 twos"; Selling bar ₹500.)
3. "The selling price is longer by 100 rupees. That is a profit of 100 rupees." (Drop line, gap.)
4. "Profit per cent is always out of the cost price, 400 rupees." (Cost bar highlighted.)
5. "Cut the cost price into 4 equal parts. The profit covers 1 of them." (Cut into 4; gap copy slides under, covers one.)
6. "One quarter is 25 out of 100. So it is a profit of 25 per cent." (`100/400 = 1/4 = 25/100`; "25% Profit" ringed.)
7. "Check: a quarter of 400 is 100, and 400 plus 100 is 500. It fits." ✓

### A7. Motion

| Step | Motion (about 400 to 600ms each) | Reduced motion |
|---|---|---|
| Bar appears | outline draws left to right, total fades in | bar and total appear at once |
| Item added | the part slides in from the right end and settles; the matching book line wipes in (`hl`) | part and book line appear; `hl` stays one beat |
| Total | the total number counts up from the last item | number appears |
| Chip | pill pops (scale 0.9 to 1) | pill appears |
| Drop line | dashed line draws down | line appears |
| Gap | the gap fills with its wash, brace draws | fill and brace appear |
| Fraction route | cuts draw on the base bar; gap copy lifts and slides under it | cuts and copy appear in place |
| 1% route | card flips in; ruler draws; gap copy slides to its mark | all appear in place |
| Ring | pencil ring draws (600ms) | ring appears |
| Check | tick draws; check line in `success` | tick appears |

### A8. Two looks

| Thing | Notebook (now) | Adventure (later) |
|---|---|---|
| Surface | `card` on `canvas`, light | the Adventure look's light `card`; a market-stall awning strip above the board (decoration, no numbers) |
| Spent / Cost / Marked bar | `soft` fill, `ink` outline | a wooden shelf: same rectangle, `soft` fill with the look's grain texture outside the number areas |
| Earned / Selling / Sale bar | `card` fill, topic-deep outline (`parts` family) | a shelf in the topic colour wash |
| Profit gap | `action` wash, `action-dark` text | the same roles; a coin-jar icon at the brace end |
| Loss and discount gap | `star` wash (the tape's "taken" tone), `hint-ink` text | the same roles; a small "price tag snipped" icon |
| Unknown bar | dashed `line` outline | the same |
| What changed | highlighter `hl` | the look's highlighter role |
| Account book | `card` with `margin` rule, Nunito numbers | a parchment card, same text roles and sizes |
| Check | `success` tick and line | the same |

Geometry, sizes and truth do not change between looks. Only roles are named; no colour values.

### A9. Reuse and size

Reuse: `Frac` and money formatting from `bar/arith.ts`; `Tape` and `partBoxes` from `src/components/living/tape/`
for drawing bars and parts; the stage sizing contract (`data-board-fit="stage"`, `useStageRoom`); `numbersIn`,
`keyedIs`, `answeredAt`, `assembleLesson` from `lessonParts.ts`; the bar board's givens-before-working and
said-numbers rules; `Highlight`, ring and tick parts.

New: the story reader (roles, counts, items), the account book, the drop line and gap, the 1% ruler, merging small
parts, vulgar-fraction per cents in `numbersIn`/`keyedIs`.

| Piece | Size |
|---|---|
| Logic: reader (`fromLesson`, roles, chips, per cent routes) | L |
| Logic: checks (`ledgerProblems`) | M |
| View: board, account book, stage layout | M |
| Vulgar fractions in `numbersIn` / `keyedIs` | S |

Suggested files:

- `src/lib/living/ledger/types.ts`, `index.ts` (the `BoardLogic`), `read.ts` (roles and counts), `fromLesson.ts`,
  `checks.ts`, `layout.ts`, `samples.ts`
- `src/components/living/ledger/LedgerBoard.tsx`, `AccountBook.tsx`, `stageLayout.ts`
- one line in `BOARDS` (`src/lib/living/registry.ts`), placed **before** `bar`; one line in `BOARD_VIEWS`
- `src/lib/__tests__/livingLedger.test.ts`, with a test that the served count of every node never drops
- nodes: `gr5_profitloss`, `gr5_percentage`

### A10. Expected coverage

Counted as described in section D. Only questions not served today are counted.

| Topic | Census group | Unserved | Ledger serves |
|---|---|---|---|
| profit and loss | simple | 9 | 7 |
| profit and loss | stall-ledger | 27 | 25 |
| profit and loss | discount | 7 | 6 |
| profit and loss | profit-percent | 8 | 6 |
| profit and loss | story | 7 | 1 |
| profit and loss | cp-from-sp | 2 | 0 (Part C) |
| profit and loss | none-key | 2 | 0 |
| percentage | change | 4 | 1 |
| **Total** | | | **46** |

Several of the 13 already-served profit and loss questions also match the ledger (the bar board today animates
only a per-cent sub-step, for example AIGEN 17b56841 "20% of 10 = 2"). With `ledger` before `bar` they move to
the ledger; the served total does not drop.

Gallery (10): G5A_PROFITLOSS_001, G5A_PROFITLOSS_004, G5A_PROFITLOSS_006,
AIGEN_grade5_2d5f2d51-7ff9-4342-874b-8b380c7e73c1, AIGEN_grade5_5887181f-13ce-4930-b289-b05daac11269,
AIGEN_grade5_25704843-c4e8-4316-aaf9-96a65deb53e6, AIGEN_grade5_a7e98512-d056-4594-b61d-175eac6373cd,
EXT_G5_FP_2021_002, EXT_G5_FP_2022_011, AIGEN_grade5_0b7c7609-4d5f-4e77-8737-0ce08ee5129f.
Spares: EXT_G5_FP_2017_003, EXT_G5_FP_2016_032, EXT_G5_FP_2020_012.

---

## Part B. The interest year strip (new recipes in the bar board)

### B1. What the child sees

The lessons explain interest one way: "8000 is 80 hundreds, and each hundred earns 4 rupees a year." The picture
follows that sentence.

- **Deposit bar** (top): the money put in, cut into hundreds. A phone cannot draw 80 hundreds, so it draws three
  hundreds, a gap run with a break mark labelled "80 hundreds", and one last hundred (the bar board's existing gap
  part). Over each drawn hundred sits a small earn tag "+₹4" (20px on a phone).
- A thin rule separates the two scales. The deposit and the interest never share a scale (interest is small next
  to the deposit), so no brace or drop line crosses the rule.
- **Interest strip** (below): the interest, cut into equal **year blocks** ("year 1", "year 2", …), each holding
  one year's interest. Its total sits at its right end.
- **Card**: "1 year: 80 × ₹4 = ₹320", as the bar interest recipe does now.

Finding the time: a one-year block (outlined in `action`) slides along the interest strip and stops at each year;
a count chip counts "1, 2, 3, 4, 5". The answer is the chip, "5 years".
Finding the rate: one year's interest is shared out over the hundreds; each hundred's earn tag fills in ("+₹5");
the answer "5%" is said as "each ₹100 earns ₹5 a year".
Finding the deposit: one year's interest is split into earn tags of ₹R; the deposit bar builds one hundred per
tag; the chip counts the hundreds; "40 hundreds is ₹4,000".
Amount: when an amount is given, an **Amount** bar sits on the deposit's scale: the deposit drawn short with a
break mark, plus the interest piece (the existing interest recipe). "Amount take away deposit is the interest."

What is large: the card, the year values, the chip, the earn tags, the ringed answer. What is quiet: the bar
names, the rule between scales, the hundreds' cuts.

**Phone (about 340 × 300)**, AIGEN 54d4577b (₹8,000 at 4%, interest ₹1,600, key 5 years):

```
┌────────────────────────────────────────┐
│ Deposit ₹8,000                          │  name 15px, total 20px
│  +4   +4   +4             +4            │  earn tags 20px
│ ▕100 ▕100 ▕100 ▕╱╱ 80 hundreds ╱╱▕100 ▕ │  bar 36px, gap run with break mark
│ ─────────────────────────────────────── │  rule: different scale
│ Interest                       ₹1,600   │
│ ▕ yr 1 ▕ yr 2 ▕ yr 3 ▕ yr 4 ▕ yr 5 ▕    │  year blocks to scale
│ ┌──────────────────────────┐            │
│ │ 1 year: 80 × 4 = ₹320    │  card 20px │
│ └──────────────────────────┘            │
│ 1,600 ÷ 320 = 5       (5 years) ◯       │  chip, ringed
└────────────────────────────────────────┘
```

Year labels inside the blocks are 15px and say only "yr 1" (no money); the money for a year is on the card at
20px. On a tablet and laptop each block also shows "₹320" at 20px when it fits.

**Tablet (about 600 × 400)**:

```
┌──────────────────────────────────────────────────────────────┐
│ Deposit ₹8,000            each ₹100 earns ₹4 a year          │
│   +₹4    +₹4    +₹4                       +₹4                │
│ ▕ ₹100 ▕ ₹100 ▕ ₹100 ▕╱╱╱ 80 hundreds ╱╱╱▕ ₹100 ▕            │
│ ──────────────────────────────────────────────────────────── │
│ Interest                                         ₹1,600      │
│ ▕ year 1 ▕ year 2 ▕ year 3 ▕ year 4 ▕ year 5 ▕               │
│ ▕  ₹320  ▕  ₹320  ▕  ₹320  ▕  ₹320  ▕  ₹320  ▕               │
│ ┌──────────────────────────────┐   ┌───────────┐             │
│ │ 1 year: 80 × ₹4 = ₹320       │   │  5 years  │ ◯           │
│ └──────────────────────────────┘   └───────────┘             │
│ 8000 ÷ 100 = 80 · 80 × 4 = 320 · 1,600 ÷ 320 = 5             │
└──────────────────────────────────────────────────────────────┘
```

**Laptop (about 830 × 530)**: picture left, working in the side column (the bar board's layout from 820px).

```
┌─────────────────────────────────────────────────────────┬──────────────────────┐
│ Deposit ₹8,000                each ₹100 earns ₹4        │ 8000 ÷ 100 = 80      │
│   +₹4    +₹4    +₹4                    +₹4              │ 80 × 4 = 320         │
│ ▕ ₹100 ▕ ₹100 ▕ ₹100 ▕╱╱ 80 hundreds ╱╱▕ ₹100 ▕         │ 1,600 ÷ 320 = 5      │
│ ─────────────────────────────────────────────────────── │ T = 5 years          │
│ Interest                                     ₹1,600     │                      │
│ ▕ year 1 ▕ year 2 ▕ year 3 ▕ year 4 ▕ year 5 ▕          │ check:               │
│ ▕  ₹320  ▕  ₹320  ▕  ₹320  ▕  ₹320  ▕  ₹320  ▕          │ 8000 × 4 × 5 ÷ 100   │
│      [▔▔ one year ▔▔] → slides                          │   = 1,600 ✓          │
│ ┌────────────────────────────┐   ( 5 years ) ◯          │                      │
│ │ 1 year: 80 × ₹4 = ₹320     │                          │                      │
│ └────────────────────────────┘                          │                      │
└─────────────────────────────────────────────────────────┴──────────────────────┘
```

Two accounts (at most three bars): the first account's deposit is shown as a chip ("Bank A: ₹3,000 at 4%"), and
each account has its own interest strip, each on its own scale group. Sums or differences between accounts are
written note lines, never a brace across the rule.

### B2. Shapes served

Lessons are regular: they write `P ÷ 100 = H`, `H × R = Y` (one year), then `I ÷ Y = T`, or `I ÷ T = Y` and
`Y ÷ H = R`, or `Y ÷ R = H` and `H × 100 = P`; an amount lesson starts with `A − P = I`. The formula line
`P × R × T ÷ 100 = I` comes last as a check.

How the generator reads quantities:

- From the question text: P (deposited, borrowed, sum, principal, "₹n in a bank"), R ("n% per year", "n% p.a.",
  "per annum"), T ("n years", "after n years", "end of n years"), A ("amount", "amounts to", "became", "total
  amount", "cleared … by paying"), I ("interest", "earned … as interest").
- From the lesson lines, the operations above, each exact. The formula line is a **check**, never working (this
  fixes today's adapter, which picks the formula even after the answer, for example AIGEN 56c0860d).
- Lines with two `=` signs become a chain ("265 × 8 = 1600 + 480 + 40 = 2120" is read as 265 × 8 = 2120 with a
  helper sum; this fixes EXT_G5_FP_2022_022).
- The deposit must be a whole number of hundreds for the hundreds picture; otherwise the recipe refuses.

| Shape | Census group(s) | Count | Real example | Moves, line by line | Final line |
|---|---|---|---|---|---|
| Find the time (from the interest, or from an amount) | find-time | 8 across these two rows | AIGEN 54d4577b: "₹8,000 … 4% per year … earned ₹1,600 as interest. How many years?" | deposit as 80 hundreds, tags +₹4; card `80 × 4 = 320`; interest strip ₹1,600; one-year block slides 5 times; `1,600 ÷ 320 = 5` | chip "5 years" ringed |
| Find the time from an amount | find-time | (in the 8) | AIGEN 49fa24cd: "₹3,500 … 8% per year … total amount became ₹4,340. How many years?" | Amount bar: deposit (short, break mark) + interest; `4,340 − 3,500 = 840`; 35 hundreds, +₹8; `35 × 8 = 280`; slide 3 times | chip "3 years" ringed |
| Find the rate (from an amount or the interest) | find-rate | 5 | EXT_G5_FP_2019_031: "If Rs.3200 amounts to Rs.3680 in 3 years, what is the rate?" | Amount bar; `3680 − 3200 = 480`; strip of 3 years; `480 ÷ 3 = 160`; 32 hundreds; share 160 over 32: tags fill "+₹5" | "5%" ringed, "each ₹100 earns ₹5 a year" |
| Same rate, a second deposit's time | find-rate | 1 | AIGEN 300ad9ba | rate found as above for the first deposit; second deposit's year found; slide | chip ringed |
| Find the deposit from interest | find-principal | 2 | AIGEN ad2aecc1: "5% per year. After 4 years the interest was ₹800. How much was deposited?" | strip ₹800 in 4 years; `800 ÷ 4 = 200`; deposit dashed; tags ₹5 build hundreds; `200 ÷ 5 = 40`; `40 × 100 = 4,000` | ₹4,000 ringed at the deposit total |
| Amount from deposit, rate, time (adapter fix) | find-principal, two-accounts | 2 | AIGEN 56c0860d (₹4,000 at 5% for 3 years, total amount); EXT_G5_FP_2022_022 (₹26,500 at 8% for 4 years) | existing interest recipe: card "1 year", strip, Amount bar = deposit + interest; formula line plays as the check | amount ringed |
| Two accounts, total interest | two-accounts | 4 | AIGEN 1ffea6d1: "₹3,000 in Bank A at 4% and ₹2,000 in Bank B at 7%. After 2 years, total interest?" | chip "Bank A"; A's strip (2 years of ₹120); B's strip (2 years of ₹140); note `240 + 280 = 520` | ₹520 ringed on the note |
| Two accounts, how much more | two-accounts | 1 | AIGEN 51bc47d4 | two strips; note difference | ringed note |
| Same rate, a friend's interest | two-accounts | 5 | AIGEN 347217a1: "₹4,500 … after 3 years ₹5,850 in total … Meena deposited ₹6,000 at the same rate. How much interest …?" | Ravi's Amount bar; rate found (+₹10 per hundred); Meena's deposit 60 hundreds, +₹10; her strip | ₹2,400 ringed |
| Two accounts, find a rate | two-accounts | 2 | AIGEN 35a7e6d5 | first account's interest from its strip; the rest is the second's; share over its hundreds | rate ringed |
| Two readings of the same deposit | two-accounts | 1 | AIGEN 20e7bc3c: "After 3 years ₹7,800; after 5 years ₹9,000. Rate?" | two Amount bars sharing the same deposit drawn short at the same break; `9,000 − 7,800 = 1,200` for 2 years; `1,200 ÷ 2 = 600`; `7,800 − 3 × 600 = 6,000`; 60 hundreds share 600: +₹10 | "10%" ringed |

Total for Part B: **31** (find-time 8, find-rate 6, find-principal 3, two-accounts 14). All 14 two-account
questions are `ai_generated`; they reach children only while `AI_QUESTIONS_SERVE` is on.

### B3. Shapes refused

| Refused shape | Count | Example | Why |
|---|---|---|---|
| Split an unknown between two rates | 2 | AIGEN 13ec64a9, 3c453b93 ("split ₹12,000 into two parts at 5% and 8%") | That is an alligation or an equation. |
| Two unknowns in the key | 1 | AIGEN a133bece ("Principal = ₹5,000; Interest after 7 years = ₹3,500") | Two answers, one ring. |
| Two amounts both asked, or a rule we cannot draw | 8 | AIGEN c8e400d8, ef719755, 98c88c51, 3e15386d, f5b795fe, 5a0113bc, 3164e238, b9233dff | Possible later with more bars; each is a separate small design. |
| Money spent after the interest, no interest working | 2 | AIGEN 76988107, b9f2d16b | The key is the money left after shopping; the interest is only a step. |
| Odd route or deposit not a whole number of hundreds | 2 | EXT_G5_FP_2020_018 (₹25 becomes ₹37), EXT_G5_FP_2024_038 (₹4,250, SI worked in one line) | 25 is not hundreds; the lesson's route does not use one year's interest. |
| Months, not years | 2 | EXT_G5_FP_2023_019 ("12 months at 18%"), EXT_G5_FP_2025_040 ("18 months") | Needs a half-year block (open question 8). |
| Half-year answer | 1 | EXT_G5_FP_2023_024 ("four times itself at 24%", 12 years 6 months) | Same. |
| "None of these" | 1 | EXT_G5_FP_2023_009 | Last line cannot equal the key. |
| Compound interest | 0 in the bank | | Not in Grade 5; would be refused (each year's interest has a different base). |

### B4. Truth rules (added to `barProblems` when a scene has `scales`)

1. Every bar belongs to exactly one scale group; parts are true to their own group's scale within 1px, or are a gap run with a break mark.
2. No brace, drop line or slide joins bars in different scale groups; a rule is drawn between groups.
3. Hundreds × 100 = deposit exactly; the deposit is a whole number of hundreds.
4. Each earn tag reads "+₹R" where R is the rate; R is the same on every tag of one deposit.
5. Hundreds × R = one year's interest exactly; the card shows that line.
6. Year blocks of one strip are equal; their count × one year = the strip's total exactly; the count is a whole number.
7. Amount bar total = deposit + interest exactly.
8. A count chip's value equals the number of year blocks (or hundreds) drawn or named in the gap run.
9. A rate answer equals the earn per hundred and the line saying it includes "each ₹100" and "a year".
10. Two bars sharing a deposit drawn short break at the same place and draw the same length.
11. The formula line, if shown, is in the check stage and is true: P × R × T ÷ 100 = I.
12. The ringed value equals the keyed answer, or the scene hands back.
13. Phone layout: earn tags, card, chip, totals and the ringed answer at least 20px.

### B5. Data sketch (extensions to `BarScene`; board stays `bar`)

The year strip is a set of **new recipes in the bar board** (`interestTime`, `interestRate`,
`interestPrincipal`, `interestTwo`, plus fixes to `interest`). It needs one structural change: **scale groups**.
Today a bar scene has one `perUnit`; the year strip needs two.

```ts
interface BarScale { id: string; perUnit: Frac; label?: string }

interface BarScene {                     // existing fields kept
  scales?: BarScale[];                   // absent: one scale from perUnit, exactly as today
  chips?: BarChip[];
  share?: { bars: [string, string]; units: Frac }; // same deposit drawn short identically
  answer:
    | { brace: string; value: Frac }                 // existing
    | { chip: string; value: number; unit: 'years' | 'hundreds' }
    | { percent: Frac; from: 'tag' };                // "5%" from the earn tag
}

interface BarSpec { scale?: string }     // which scale group the bar uses

interface BarPart {
  tag?: string;                          // "+₹4" over a hundred
  year?: number;                         // "year 3"
}

interface BarChip { id: string; label: string; value: number; unit: 'years' | 'hundreds' | 'accounts' }

interface BarFrame {
  slide?: { bar: string; part: string; to: number }; // one-year block moves to block n
  chip?: { id: string; value: number };              // chip counts up
  tags?: { bar: string; value: string };             // earn tags fill in
}
```

### B6. Narration

| Step | Template |
|---|---|
| Hundreds | "{P} rupees is {H} hundreds. Each hundred earns {R} rupees a year." |
| One year | "So one year brings {H} times {R}: {Y} rupees." |
| Interest from amount | "The amount is the deposit with the interest on top. {A} take away {P} is {I}." |
| Year blocks | "The interest comes the same every year. Cut it into years." |
| Time | "How many years of {Y} make {I}? Count them: {list}. That is {T} years." |
| Rate | "{H} hundreds share {Y} rupees a year. Each hundred gets {R}. So the rate is {R} per cent a year." |
| Principal | "Each hundred earns {R} rupees. {Y} rupees a year needs {H} hundreds. {H} hundreds is {P} rupees." |
| Two accounts | "Bank {X} first: {P} rupees at {R} per cent." |
| Check | "Check with the rule: {P} times {R} times {T}, divided by 100, is {I}. It matches." |

**Narration 1: AIGEN 54d4577b** (key 5 years)

1. "Kavya puts 8,000 rupees in the bank at 4 per cent a year. She earned 1,600 rupees of interest." (Deposit and interest bars draw.)
2. "8,000 rupees is 80 hundreds. Each hundred earns 4 rupees a year." (Hundreds cut, gap run "80 hundreds", tags "+₹4"; `8000 ÷ 100 = 80`.)
3. "So one year brings 80 times 4: 320 rupees." (Card "1 year: 80 × 4 = ₹320".)
4. "The interest comes the same every year. How many years of 320 make 1,600?" (Year blocks appear in the strip.)
5. "Count them: 1, 2, 3, 4, 5. That is 5 years." (One-year block slides; chip counts; `1,600 ÷ 320 = 5`; chip ringed.)
6. "Check with the rule: 8,000 times 4 times 5, divided by 100, is 1,600. It matches." ✓

**Narration 2: EXT_G5_FP_2019_031** (key 5%)

1. "3,200 rupees grows to 3,680 rupees in 3 years." (Amount bar: deposit drawn short, interest piece unknown.)
2. "The amount is the deposit with the interest on top. 3,680 take away 3,200 is 480." (`3680 − 3200 = 480`.)
3. "The interest comes the same every year. 480 shared over 3 years is 160 a year." (Strip cut into 3; `480 ÷ 3 = 160`.)
4. "3,200 rupees is 32 hundreds." (Deposit hundreds; `3200 ÷ 100 = 32`.)
5. "32 hundreds share 160 rupees a year. Each hundred gets 5." (Tags fill "+₹5"; `160 ÷ 32 = 5`.)
6. "Each 100 rupees earns 5 rupees a year. So the rate is 5 per cent a year." ("5%" ringed.)
7. "Check with the rule: 3,200 times 5 times 3, divided by 100, is 480. It matches." ✓

**Narration 3: AIGEN ad2aecc1** (key ₹4,000)

1. "The bank pays 5 per cent a year. After 4 years the interest is 800 rupees." (Interest strip ₹800; deposit dashed.)
2. "The interest comes the same every year. 800 shared over 4 years is 200 a year." (Strip cut into 4; `800 ÷ 4 = 200`.)
3. "5 per cent means each 100 rupees earns 5 rupees a year." (One tag "+₹5" over one hundred.)
4. "200 rupees a year needs 40 hundreds." (Hundreds build; chip counts to 40; `200 ÷ 5 = 40`.)
5. "40 hundreds is 4,000 rupees. That is the deposit." (`40 × 100 = 4,000`; ₹4,000 ringed.)
6. "Check it forwards: 5 per cent of 4,000 is 200 a year, and 4 years of 200 is 800. It matches." ✓

### B7. Motion

| Step | Motion | Reduced motion |
|---|---|---|
| Hundreds | cuts draw left to right; the gap run's break mark draws | cuts and mark appear |
| Earn tags | tags pop one after another (80ms apart) | all appear at once |
| Rule between scales | draws across | appears |
| Year blocks | cuts draw | appear |
| Slide (time) | one-year block slides from block 1 to block T, pausing 300ms at each; chip counts up | blocks numbered 1..T appear at once; chip shows T |
| Share (rate) | one year's value splits into small coins that drop onto each drawn hundred's tag | tags show their value |
| Build (principal) | hundreds join the dashed deposit bar one by one, then the gap run fills | the full bar appears |
| Ring, check | as Part A | as Part A |

### B8. Two looks

| Thing | Notebook (now) | Adventure (later) |
|---|---|---|
| Deposit bar | `card` fill, `ink` outline, hundreds cut in `line` | a row of coin sacks drawn inside the same rectangles (texture only), roles unchanged |
| Earn tags | topic-deep text on topic wash (`parts` family) | small coin badges, same roles |
| Interest strip | year blocks alternate `action` wash and `card` | stepping stones on a path, same widths and roles |
| One-year slider | `action` outline | a footprint marker, `action` outline |
| Rule between scales | `line` | a river bank line, same role |
| Count chip | `soft` pill, `ink` text | the same |
| What changed | `hl` | the look's highlighter role |
| Check | `success` | `success` |

### B9. Reuse and size

Reuse: the existing `interest` recipe (card "1 year", principal drawn short, amount bar), the gap part with break
mark, braces, the card, the stage layout and its side column, `barProblems`.

New: scale groups (`scales`, `BarSpec.scale`) in layout, checks and the view; earn tags; year blocks; count chips
and the chip answer; the slide; the shared break; the adapter fixes (formula line as a check; chained `=`).

| Piece | Size |
|---|---|
| Scale groups in `tape/layout.ts`, `bar/checks.ts`, `BarBoard.tsx` (one scale stays byte-identical) | M |
| Recipes: time, rate, principal, two accounts, adapter fixes | M |
| View: tags, year blocks, chip, slide, share | M |

Suggested files:

- `src/lib/living/bar/types.ts` (fields above), `src/lib/living/bar/recipes/interest.ts` (split out of
  `recipes.ts`), `src/lib/living/bar/checks.ts`, `src/lib/living/tape/layout.ts`
- `src/components/living/bar/BarBoard.tsx`, `src/components/living/bar/YearStrip.tsx` (tags, blocks, slider)
- `src/lib/__tests__/livingBarInterest.test.ts`, plus a snapshot test that every scene served today is unchanged

### B10. Expected coverage

| Census group | Unserved | Year strip serves | Part C serves |
|---|---|---|---|
| find-time | 11 | 8 | 0 |
| find-rate | 8 | 6 | 1 (EXT_G5_FP_2025_026) |
| find-principal | 6 | 3 | 2 (EXT_G5_FP_2016_039, EXT_G5_FP_2022_005) |
| two-accounts | 27 | 14 | 2 (AIGEN 7f6507a5, 838c8ba1) |
| interest-or-amount | 2 | 0 | 0 |
| none-key | 1 | 0 | 0 |
| **Total** | 55 | **31** | 5 |

Gallery (10): AIGEN_grade5_54d4577b-f74a-4fe4-a21b-2102d004b5ea,
AIGEN_grade5_49fa24cd-644d-4cb9-84fe-fd4b2c08666b, EXT_G5_FP_2017_017, EXT_G5_FP_2019_031, EXT_G5_FP_2021_034,
AIGEN_grade5_ad2aecc1-d666-4f4a-adb1-77982b0b09e4, EXT_G5_FP_2019_004,
AIGEN_grade5_56c0860d-a2c4-406a-a113-e9ecedba89a4, EXT_G5_FP_2022_022,
AIGEN_grade5_1ffea6d1-eb13-49bd-ab99-25ec5bedcaf1. Spares: AIGEN_grade5_347217a1-bd16-4ab1-9072-9b8046e46c79,
AIGEN_grade5_20e7bc3c-6c20-4817-9589-5aad512377a4.

---

## Part C. More per-cent bar recipes (bar board)

### C1. What the child sees

The existing per-cent bar: one bar for the whole (100%), cut into equal pieces of 10% (or 20%, 25%, 50%, 5%).
New recipes add four things:

1. **Back to 100%.** The known per cent is shaded and holds the given number. One piece is found, then the whole
   is built from pieces. When the given number is "the others" (420 did not pass), the shaded part is the
   complement, and the narration says why.
2. **Over 100%.** Two bars on one scale: the cost price as 10 pieces of 10%, and the selling price as 11 pieces.
   The pieces are the same size on both bars, because both are 10% **of the cost price**.
3. **A 1% card** when the per cent does not fit tidy pieces (12%, 18%, 28%). The bar is drawn as two pieces true to
   scale ("12%" and "the rest, 88%") and a card says "1% = ₹3". No hundred tiny pieces are drawn.
4. **A unit fraction to a per cent.** One piece out of k is 100/k per cent ("1 of 5 is 20%").

What is large: the given number in its brace, the card, the piece value, the ringed answer. What is quiet: the
piece labels (shown only when they fit at 20px on a phone), cuts, names.

**Phone (about 340 × 300)**, EXT_G5_FP_2019_016 (40% passed, 420 did not, key 700):

```
┌────────────────────────────────────────┐
│ All the students = 100%                 │
│ ▕··▕··▕··▕··▕  ▕  ▕  ▕  ▕  ▕  ▕         │  10 pieces, 4 shaded "passed" (star wash)
│  └ passed 40% ┘└──── 60% = 420 ────┘    │  brace 20px
│ ┌────────────────────┐                  │
│ │ one piece = 70     │  card 20px       │
│ └────────────────────┘                  │
│ 100% − 40% = 60%                        │
│ 420 ÷ 6 = 70                            │
│ 10 × 70 = 700              700 ◯        │
└────────────────────────────────────────┘
```

**Tablet (about 600 × 400)**, EXT_G5_FP_2019_002 (sold ₹407 at 10% profit, key ₹370):

```
┌──────────────────────────────────────────────────────────────┐
│ Cost price      ▕10%▕10%▕10%▕10%▕10%▕10%▕10%▕10%▕10%▕10%▕    │  = 100%
│ Selling price   ▕10%▕10%▕10%▕10%▕10%▕10%▕10%▕10%▕10%▕10%▕10%▕│  = 110%
│                 └──────────────── ₹407 ──────────────────┘   │
│ Profit is 10% of the cost price, so the pieces are the same. │
│ ┌──────────────────────┐                                     │
│ │ one piece = ₹37      │                                     │
│ └──────────────────────┘                                     │
│ 407 ÷ 11 = 37 · 10 × 37 = 370               ₹370 ◯           │
└──────────────────────────────────────────────────────────────┘
```

**Laptop (about 830 × 530)**, EXT_G5_FP_2016_005 (36 is 12% of which number, key 300), working in the side column:

```
┌─────────────────────────────────────────────────────────┬──────────────────────┐
│ The number = 100%                                       │ 12% of the number    │
│ ▕ 12% ▕                 the rest, 88%                 ▕ │   = 36               │
│ └ 36 ┘                                                  │ 36 ÷ 12 = 3          │
│ ┌──────────────┐                                        │ 100 × 3 = 300        │
│ │  1% = 3      │                                        │ The number = 300     │
│ └──────────────┘                                        │                      │
│ ▕ 12% ▕                 the rest, 88%                 ▕ │ check:               │
│ └──────────────────── 100 × 3 = 300 ──────────────────┘◯│ 10% of 300 = 30      │
│                                                         │ 30 + 3 + 3 = 36 ✓    │
└─────────────────────────────────────────────────────────┴──────────────────────┘
```

### C2. Shapes served

Lessons are regular: `100% − p% = q%`, `V ÷ m = u` (one piece), `k × u = W` (whole); or `p% = n × s%`; or
`V ÷ p = c` with a "1%" label line, then `100 × c = W`. The generator reads per cents from label lines ("40%
passed", "Cost price = 100%"), and the given value from the question text.

Piece size k is chosen from the per cents in the scene: pieces of 10% when all per cents are multiples of 10;
20%, 25%, 50% or 5% when they fit; otherwise the 1% card. The piece size always follows the lesson's own lines.
A bar over 100% may need more than 12 pieces (115% in 5% pieces is 23): it draws as two rows of at most 12 on a
phone (MAX_DRAWN stays 12 per row), see open question 4.

| Shape | Census group(s) | Count | Real example | Moves, line by line | Final line |
|---|---|---|---|---|---|
| Whole from a part (back to 100%), 1% card | whole-from-part | 1 | EXT_G5_FP_2016_005: "The number 36 is 12% of which number?" | bar "12%" + "88%" true to scale; brace 36 on 12%; card `36 ÷ 12 = 3` "1% = 3"; `100 × 3 = 300` | 300 ringed |
| Whole from a part, sum first | whole-from-part | 1 | EXT_G5_FP_2022_015: "secure 40% marks to pass. He scores 94 marks and fails by 74 marks. Maximum marks?" | `94 + 74 = 168`; 40% = 4 pieces = 168; `168 ÷ 4 = 42`; `10 × 42 = 420` | 420 ringed |
| Over 100% (tax inside a bill), one piece is the answer | whole-from-part | 1 | G5A_PERCENTAGE_008: "A bill of ₹1,155 already includes a 5% tax … How many rupees of tax?" | food 20 pieces of 5% + tax 1 piece = 21 pieces = ₹1,155; `1,155 ÷ 21 = 55` | ₹55 ringed on the tax piece |
| Back to 100%, complement | percent-of | 1 | EXT_G5_FP_2020_003: "If 20% of a bill is deducted, Rs.100 is still to be paid. Original bill?" | 5 pieces of 20%; one taken (star wash); 4 left = ₹100; `100 ÷ 4 = 25`; `5 × 25 = 125` | ₹125 ringed |
| One per cent across to another | percent-of | 1 | EXT_G5_FP_2024_015: "If 28% of a number is 196, find 43% of that same number." | bar "28%" brace 196; card `196 ÷ 28 = 7` "1% = 7"; second brace 43%; `43 × 7 = 301` | 301 ringed |
| Between two per cents | percent-of, change | 2 | G5A_PERCENTAGE_013: "The winner got 60% of the votes and won by 240 votes. How many votes?" | 10 pieces; winner 6, other 4; the 2 between = 240; `240 ÷ 2 = 120`; `10 × 120 = 1,200` | 1,200 ringed |
| Back to 100% with the complement from a story | percent-of | 1 | EXT_G5_FP_2019_016 (see C6) | 10 pieces; 4 passed; `100% − 40% = 60%`; `420 ÷ 6 = 70`; `10 × 70 = 700` | 700 ringed |
| Unit fraction to a per cent | what-percent | 2 | G5A_PERCENTAGE_015: "'Buy 4, get 1 more free.' Riya takes 5 and pays for 4. What percent discount?" | bar of 5 notebooks; 1 free piece (star wash); 1 of 5; 100 ÷ 5 = 20 | 20% ringed |
| CP from SP and profit % (over 100%) | cp-from-sp | 2 | EXT_G5_FP_2020_034: "sold a bat for Rs.600 making a profit of 20%. Cost price?" | Cost 5 pieces of 20%; Selling 6 pieces = ₹600; `600 ÷ 6 = 100`; `5 × 100 = 500` | Rs.500 ringed |
| SP from CP and an untidy profit %, 1% card | story | 1 | EXT_G5_FP_2022_031: "buys a mobile phone for Rs.18000 … profit of 18%. Selling price?" | Cost bar; card `18000 ÷ 100 = 180` "1% = 180"; `18 × 180 = 3,240`; Selling = `18,000 + 3,240 = 21,240` | Rs.21240 ringed |
| Back to the cost, then a new per cent | profit-percent, story | 2 | EXT_G5_FP_2025_024: "By selling for Rs.78, a loss of 35% is made. Sell for how much to make a profit of 15%?" | Cost 20 pieces of 5%; Selling 13 pieces = 78; `78 ÷ 13 = 6`; new Selling 23 pieces; `23 × 6 = 138` | Rs.138 ringed |
| Interest as a per cent of the deposit, back to 100% | find-principal, find-rate, two-accounts | 5 | EXT_G5_FP_2022_005: "SI at 8% p.a. in 5 years is Rs.160. Principal?" | 8% × 5 = 40% of the deposit; 40% = 4 pieces = 160; `160 ÷ 4 = 40`; `10 × 40 = 400` | Rs.400 ringed |

Total for Part C: **20** (profit and loss 5, percentage 10, interest 5). Two of the five interest ones are
`ai_generated` (AIGEN 7f6507a5, 838c8ba1).

### C3. Shapes refused

| Refused shape | Count | Example | Why |
|---|---|---|---|
| Successive changes | 2 | G5A_PERCENTAGE_002: "raised by 20%. Later the new fare was reduced by 10% … now ₹594" | The second 10% is of a different whole; one bar's pieces cannot show both. Later design: two bars, each with its own 100%. |
| Equations with per cents | 2 | EXT_G5_FP_2023_007, EXT_G5_FP_2025_020 | An unknown on both sides; belongs to the equations board. |
| Non-unit fraction to a per cent | 1 | EXT_G5_FP_2024_026 | 3 of 8 is 37½%; the picture would need eighths and a half piece. Possible later. |
| Statement or word keys | 1 | G5A_PERCENTAGE_004 | Nothing to ring. |
| Not money or per cent pictures (area, odd routes) | 4 | G5A_PERCENTAGE_011 (area), G5A_PERCENTAGE_014, EXT_G5_FP_2018_012, EXT_G5_FP_2019_025 | The picture is an area or the lesson's route is not a bar. |
| Compound interest | 0 in the bank | | Each year has a new base; refused if it appears. |

These are the 10 refused percentage questions outside the owner-held shopping group; the 3 in the census
"story" group are among them. Refusals in profit and loss and interest are listed in A3 and B3.

### C4. Truth rules (added to `barProblems` for per-cent recipes)

1. Every 100% bar names its base ("cost price", "marked price", "all the students", "the deposit"), and the narration line stating each per cent contains the base words.
2. All pieces of one bar are equal; pieces × piece per cent = the bar's per cent exactly (100%, 110%, 105%).
3. Two bars drawn together with pieces share one piece size only when both per cents are of the same base.
4. The shaded part covers m pieces and the given value ÷ m = one piece exactly.
5. The whole = 100 ÷ piece per cent × one piece exactly.
6. A 1% card's value = given ÷ given per cent exactly; any later "n × card" line is exact.
7. A bar drawn as "p%" and "the rest" is true to scale: the p% piece's width = p/100 of the bar within 1px; the rest is labelled 100 − p.
8. A unit-fraction answer: one piece of k, and the per cent = 100/k exactly.
9. "Then a new per cent" uses the same base and the same piece size.
10. Interest per cent: rate × years = the per cent of the deposit exactly.
11. The ringed value equals the keyed answer, or the scene hands back.
12. Phone layout: brace values, card, ringed answer at least 20px.

### C5. Data sketch (no new board; recipes in `bar`)

New recipes produce today's `BarScene`. Additions:

```ts
interface BarSpec {
  base?: string;               // "cost price", "the deposit": the 100% this bar is out of
  percent?: Frac;              // this bar's per cent of the base: 100, 110, 105
}

interface BarPart {
  pct?: Frac;                  // the per cent this part holds, for checks and labels
  rest?: true;                 // "the rest, 88%", drawn true to scale, not cut
}

interface BarScene {
  pieces?: { pct: Frac };      // piece size shared by bars of the same base
  then?: BarStage;             // "then a new per cent" stage on the same base
}
```

The card already exists; the 1% card is a card whose text starts "1% =". Recipes: `percentBack`, `percentOver`,
`percentCard`, `percentBetween`, `unitFraction`, `interestPercent`. Order in `RECIPES`: after `interest` and before
`percent`, so a question the existing `percent` recipe serves today keeps the same scene (checked by the snapshot
test).

### C6. Narration

| Step | Template |
|---|---|
| Base | "{Base} is 100 per cent. Cut it into {k} pieces of {s} per cent." |
| Which per cent | "Careful: {V} is not the {p} per cent. It is the other part, {q} per cent." |
| One piece | "{q} per cent is {m} pieces. One piece is {V} divided by {m}: {u}." |
| Whole | "The whole is {k} pieces. {k} times {u} is {W}." |
| Over 100% | "The profit is {p} per cent of the cost price, so the selling price is {k} pieces." |
| 1% card | "One per cent is {V} divided by {p}: {c}." |
| From 1% | "{n} per cent is {n} times {c}: {X}." |
| Unit fraction | "{1} piece out of {k} is {100/k} per cent." |
| Check | "Check: {short line}. It works." |

**Narration 1: EXT_G5_FP_2019_016** (key 700)

1. "40 per cent passed, and 420 students did not." (Bar "All the students = 100%".)
2. "All the students are 100 per cent. Cut them into 10 pieces of 10 per cent." (Ten cuts.)
3. "Careful: 420 is not the 40 per cent. It is the other part, 60 per cent." (Four pieces shaded "passed"; brace "60% = 420"; `100% − 40% = 60%`.)
4. "60 per cent is 6 pieces. One piece is 420 divided by 6: 70." (Card "one piece = 70"; `420 ÷ 6 = 70`.)
5. "The whole is 10 pieces. 10 times 70 is 700." (`10 × 70 = 700`; 700 ringed.)
6. "Check: 4 pieces passed, 280, and 700 take away 280 is 420. It works." ✓

**Narration 2: EXT_G5_FP_2019_002** (key Rs.370)

1. "The article is sold for 407 rupees at a profit of 10 per cent." (Selling bar, brace ₹407.)
2. "The cost price is 100 per cent: 10 pieces of 10 per cent." (Cost bar, 10 pieces.)
3. "The profit is 10 per cent of the cost price, so the selling price is 11 of the same pieces." (Selling bar shows 11 pieces lined up under the cost bar.)
4. "One piece is 407 divided by 11: 37." (Card "one piece = ₹37"; `407 ÷ 11 = 37`.)
5. "The cost price is 10 pieces. 10 times 37 is 370." (`10 × 37 = 370`; ₹370 ringed.)
6. "Check: 10 per cent of 370 is 37, and 370 plus 37 is 407. It works." ✓

**Narration 3: EXT_G5_FP_2016_005** (key 300)

1. "36 is 12 per cent of some number. The number is 100 per cent." (Bar "12%" and "the rest, 88%".)
2. "One per cent is 36 divided by 12: 3." (Card "1% = 3"; `36 ÷ 12 = 3`.)
3. "Careful: 36 is already the 12 per cent. We climb up to the whole." (12% piece highlighted.)
4. "100 per cent is 100 times 3: 300." (Brace over the whole; `100 × 3 = 300`; 300 ringed.)
5. "Check: 10 per cent of 300 is 30, and 30 plus 3 plus 3 is 36. It works." ✓

### C7. Motion

| Step | Motion | Reduced motion |
|---|---|---|
| Pieces | cuts draw left to right | cuts appear |
| Shade | the shaded pieces fill one after another | fill appears |
| Over 100% | the extra piece slides in at the right end of the selling bar | appears |
| 1% card | the card flips in; the p% piece pulses once (`hl`) | card appears; `hl` one beat |
| Build the whole | pieces stamp along the bar (or the brace stretches over the whole for the 1% card) | brace appears |
| New per cent | the selling bar's piece count changes one piece at a time | final bar appears |
| Ring, check | as Part A | as Part A |

### C8. Two looks

| Thing | Notebook (now) | Adventure (later) |
|---|---|---|
| Whole bar | `card` fill, `ink` outline | a chocolate bar or a row of crates (texture only, same pieces) |
| Part we want | `action` wash (tape tone `a`) | same role |
| Taken away or "the others" | `star` wash (tape tone `taken`) | same role |
| Profit piece over 100% | `action` wash | same role |
| Card | `card` with `hint` edge | the look's card |
| Check | `success` | `success` |

### C9. Reuse and size

Reuse: the `percent` recipe's routes (k = 10, 4, 2, half pieces for 5%), the card, braces, `Tape`, layout and
checks. New: recipes listed above; `base`, `percent`, `pct`, `rest`; the "then" stage; vulgar-fraction per cents
(shared with Part A).

| Piece | Size |
|---|---|
| Logic: recipes and their readers | M |
| Logic: extra checks | S |
| View: "the rest" piece, extra piece slide, two-row bar for over 100% on a phone | S |

Suggested files: `src/lib/living/bar/recipes/percentBack.ts` (and siblings, or one `recipes/percent.ts`),
`src/lib/living/bar/checks.ts`, `src/lib/living/bar/types.ts`, `src/components/living/bar/BarBoard.tsx`,
`src/lib/__tests__/livingBarPercent.test.ts`.

### C10. Expected coverage

| Topic | Census group | Unserved | Part C serves |
|---|---|---|---|
| percentage | whole-from-part | 4 | 3 |
| percentage | percent-of | 7 | 4 |
| percentage | what-percent | 3 | 2 |
| percentage | change | 4 | 1 (G5A_PERCENTAGE_006; EXT_G5_FP_2016_032 is ledger) |
| percentage | story | 3 | 0 |
| profit and loss | cp-from-sp | 2 | 2 |
| profit and loss | profit-percent | 8 | 1 (EXT_G5_FP_2024_002) |
| profit and loss | story | 7 | 2 |
| interest | find-principal, find-rate, two-accounts | | 5 |
| **Total** | | | **20** |

Gallery (10): EXT_G5_FP_2016_005, EXT_G5_FP_2019_016, EXT_G5_FP_2020_003, EXT_G5_FP_2022_015, EXT_G5_FP_2019_002,
EXT_G5_FP_2020_034, EXT_G5_FP_2025_024, EXT_G5_FP_2022_031, G5A_PERCENTAGE_008, EXT_G5_FP_2022_005.
Spares: G5A_PERCENTAGE_013, G5A_PERCENTAGE_015, EXT_G5_FP_2016_039.

---

## D. How the coverage was counted

1. A throwaway vitest file (kept in the scratchpad, not committed) loaded every Grade 5 question in the three
   topics with its lesson (`teachFor`, from `src/data/teach/scripts.json`), today's board result, the census
   group (`scripts/living/classify.ts`) and today's bar refusal reason (`whyNotBar`). The question counts matched
   the census exactly (profit and loss 75 / 13 served, interest 128 / 73, percentage 231 / 149).
2. A throwaway Python script applied the reading rules in A2, B2 and C2 to each **unserved** question's written
   lesson lines: givens only from the question text and label lines; each working line parsed as one exact
   operation (chains split); every operand a given or an earlier result; the final value equal to the keyed
   answer (or a hand-back where the lesson continues after the scene); a stated base for every per cent; ledger
   rules in percentage only where money words appear.
3. Every match was then read by hand, and false matches were removed (helper lines that split a product, counts
   only said aloud, word keys, the 61 owner-held shopping questions). Each refusal above is named by id.
4. Geometry was checked for the ledger on the phone width (bars 250 to 316px): every gap is at least 16px; three
   questions have items of 3 to 8px (AIGEN 25704843, a62bebf7, 179ea186), which the "extras" merge rule handles.

These are estimates of what a careful build can serve, not promises. The real number comes from the gallery and
the unit tests once the code exists.

## E. Expected coverage per topic after all three parts

| Topic | Questions | Served today | + Ledger | + Year strip | + Per-cent | Served after | Share |
|---|---|---|---|---|---|---|---|
| Profit and loss | 75 | 13 | 45 | 0 | 5 | 63 | 84% |
| Simple interest | 128 | 73 | 0 | 31 | 5 | 109 | 85% |
| Percentage | 231 | 149 | 1 | 0 | 10 | 160 | 69% (94% of the 170 not owner-held) |
| **All three** | 434 | 235 | 46 | 31 | 20 | 332 | 76% |

The census's "likely" figures were 59, 109 and 162; this design lands on 63, 109 and 160.

## F. Open questions, with recommendations (section 11 for all three parts)

1. **Ledger before bar in `BOARDS`?** Several served profit and loss questions would move from the bar board (which
   animates only a per-cent sub-step) to the ledger. *Recommend yes*, with a test that no node's served count ever
   drops and a gallery review of the moved ones.
2. **20px phone floor versus the bar board's 13px part labels and 15px notes.** *Recommend* that in all money
   scenes (all three parts) totals, card, chips, tags, brace values and the ringed answer are 20px on a phone, and
   part labels appear only when they fit at 20px (the value is always also in the card or the account book).
   Apply it to the new recipes first; decide on existing bar scenes after a phone review.
3. **Scale groups in the bar board.** The year strip needs two scales in one scene. *Recommend* the general
   `scales[]` field, with one scale as the default, and a snapshot test proving every scene served today is
   unchanged.
4. **The 1% card and bars over 100%.** `bar-model.md` deferred the 1% card. About nine questions here need it,
   and over-100% bars need up to 24 pieces. *Recommend* building the card now, and drawing a bar of more than 12
   pieces as two rows of at most 12 on a phone (the lesson's piece size is kept, never re-chosen).
5. **AI-only two-account questions** (14 year strip, 2 per-cent) reach children only with `AI_QUESTIONS_SERVE` on.
   *Recommend* building the single-account recipes first and the two-account recipes second; they are cheap once
   singles exist.
6. **Successive per-cent changes** (2 in percentage). *Recommend* keep refused for now; a later design with two
   bars, each its own 100%, and the narration saying "a new whole".
7. **Discount inside one item's price** (AIGEN d6513269). *Recommend* refuse now; revisit if more appear.
8. **Months and half-years** (3 in interest). *Recommend* a later half-year block (a year block cut in two),
   after the yearly recipes are live.
9. **The 61 total-cost shopping questions** stay on table lessons (owner decision). No design here.
10. **Profit colour.** *Recommend* profit in the `action` wash and loss or discount in the `star` wash (the tape's
    "taken away"), never `success` or `retry`. Owner to confirm on the gallery.
11. **The wider ledger family** (signed money in integers, money stories in decimals and operations, ages in
    mixed). *Recommend* later, once the Grade 5 money ledger is live and its reader has proved itself on 46
    questions.
