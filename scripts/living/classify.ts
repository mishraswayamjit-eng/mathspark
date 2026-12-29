/**
 * Groups the Grade 5 questions no Living board serves by the shape of their maths: how
 * the answer is worked out. Deterministic rules on the question text, its options and
 * keyed answer, and its ordinary lesson's own lines and figures. The first rule that
 * matches wins; what no rule matches is "other". Planning only: nothing in the app
 * reads this.
 *
 * Each group carries a judgement (written by hand after reading the questions): is the
 * lesson's working regular enough for a generator, and which proposed board family
 * (FAMILIES) would serve it. Rules were refined by reading unserved questions by eye.
 */

import type { CensusQuestion } from './census';

// ── Board families ───────────────────────────────────────────────────────────

export type FamilyId =
  | 'square'
  | 'sequence'
  | 'percentPlus'
  | 'ratioTable'
  | 'interest'
  | 'ledger'
  | 'counting'
  | 'angleFacts'
  | 'triangleFacts'
  | 'areaPlus'
  | 'unitLadder'
  | 'placeDigits'
  | 'equationsPlus'
  | 'exprPlus'
  | 'factorsPlus'
  | 'fractionsPlus'
  | 'speedPlus';

export interface Family {
  id: FamilyId;
  name: string;
  /** One sentence: what the board draws. */
  draws: string;
  /** The existing board or shared part it could reuse. */
  reuses: string;
  /** New board, or an extension of an existing one. */
  kind: 'new board' | 'extend';
}

export const FAMILIES: Family[] = [
  { id: 'square', name: 'Square and root', kind: 'new board', reuses: 'geometry unit squares; place column × for n × n; tape for the 2n + 1 border',
    draws: 'An n × n square of dots or tiles that is split into tens and units to work out n², bracketed between two known squares to find a root, and grown by one border (2n + 1) to reach the next square.' },
  { id: 'sequence', name: 'Sequence strip', kind: 'new board', reuses: 'tape (boxes in a row); expr for the a + (n − 1)d line',
    draws: 'The terms sit in boxes on a strip with a jump arc (+d, ×r) between each pair; the nth term is the first box plus (n − 1) jumps, and a sum pairs the ends.' },
  { id: 'percentPlus', name: 'Per-cent bar, more recipes', kind: 'extend', reuses: 'bar board (tape, percent recipe)',
    draws: 'The bar board\'s 100% tape, run backwards (whole from a part, cost price from selling price), as a fraction of the whole (what per cent), or twice in a row (successive changes, discounts).' },
  { id: 'ratioTable', name: 'Ratio (unitary) table', kind: 'new board', reuses: 'bar board arithmetic and ledger; tape for three-part ratios',
    draws: 'Two rows (quantity and cost, men and days) with ÷ and × arrows down to one unit and back up, or a kept product for inverse variation; three-part ratios as one tape.' },
  { id: 'interest', name: 'Interest year strip', kind: 'extend', reuses: 'bar board (interest recipe, tape)',
    draws: 'One block of interest per year beside the principal, so rate, time or principal is found by dividing the blocks back out; two accounts side by side.' },
  { id: 'ledger', name: 'Money ledger', kind: 'new board', reuses: 'bar board (two compared bars); place column sums for the totals',
    draws: 'Two columns, money out and money in, filled line by line from the story, then totalled and compared (profit, loss, short by); signed amounts as gains and losses for integers.' },
  { id: 'counting', name: 'Counting boxes', kind: 'new board', reuses: 'place chart (digit slots); tape for ranges',
    draws: 'One box per digit place with the number of choices written in it and multiplied; ranges of numbers as a strip counted in steps (odd, even, multiples); page digits by blocks of 1-, 2- and 3-digit numbers.' },
  { id: 'angleFacts', name: 'Angle facts on the geometry board', kind: 'extend', reuses: 'geometry board (angle stage, protractor check)',
    draws: 'Crossing lines, straight angles, complements and supplements and parallel lines on the twin stage, with each angle filled in as it is found.' },
  { id: 'triangleFacts', name: 'Triangle facts on the geometry board', kind: 'extend', reuses: 'geometry board; tape for angle ratios',
    draws: 'A triangle whose angles fill in from the 180° rule (ratios as one tape of parts, isosceles twins), sides tested against each other, and its type named from what was found.' },
  { id: 'areaPlus', name: 'Area and perimeter, more recipes', kind: 'extend', reuses: 'geometry board (rectangle stage, unit squares)',
    draws: 'The rectangle stage run backwards (side from perimeter or area), with a path or border cut away (outer minus inner), and two shapes with the same perimeter side by side.' },
  { id: 'unitLadder', name: 'Unit ladder', kind: 'new board', reuses: 'place board slide (× and ÷ by 10, 100, 1000); journey timeline for clock times',
    draws: 'A ladder of units (km, m, cm, mm; kg, g; litre, ml; hours, minutes) where a quantity steps down or up by its factor, then is shared into containers with any remainder shown.' },
  { id: 'placeDigits', name: 'Place board, digits', kind: 'extend', reuses: 'place board (chart, column sums)',
    draws: 'Digits dropped into the place chart to make the greatest or smallest number, digit sums added under the chart, two digits swapped to show the change in place value, and missing digits found column by column.' },
  { id: 'equationsPlus', name: 'Equations board, more shapes', kind: 'extend', reuses: 'flow board (linear generator)',
    draws: 'The equations board with √x as the unknown (then square it), two equations at once (sum and difference), and equations written from words.' },
  { id: 'exprPlus', name: 'Expressions board, more shapes', kind: 'extend', reuses: 'expr board (equals ladder)',
    draws: 'The equals ladder with powers (5², 2³), fraction-of terms, negative middle results, letters replaced by their values, and several option expressions worked out side by side.' },
  { id: 'factorsPlus', name: 'Factor tree, more shapes', kind: 'extend', reuses: 'factor board (tree, Venn, digit rules)',
    draws: 'Three trees and a three-circle Venn for HCF or LCM of three numbers, the LCM carried on to a clock time or a count of multiples, and remainders added back.' },
  { id: 'fractionsPlus', name: 'Fraction wall, more shapes', kind: 'extend', reuses: 'fractions board (fraction wall)',
    draws: 'The fraction wall used to compare and order (common denominator rows), find a missing numerator, and take fractions of what is left in turn.' },
  { id: 'speedPlus', name: 'Journey board, more shapes', kind: 'extend', reuses: 'journey board (road and clock)',
    draws: 'Two travellers on one road (meeting, racing, who arrives first), a journey in legs with average speed as total distance over total time, and streams.' },
];

// ── Features ─────────────────────────────────────────────────────────────────

export interface Features {
  /** Question text and LaTeX, lower case, dashes made '-', spaces collapsed. */
  text: string;
  /** The lesson's maths lines (not label lines), as written. */
  lines: string[];
  /** The keyed option's text, as printed. */
  keyedText: string;
  /** Figure kinds the lesson draws. */
  figs: string[];
  /** The keyed answer is one plain number (₹, a unit or a % allowed). */
  keyedNumber: boolean;
  /** That number, when it is one. */
  keyedValue: number | null;
  /** The question itself points at a figure ("in the figure", "shown below"). */
  figureInQuestion: boolean;
  /** The longest run of three or more comma-separated numbers in the question. */
  seq: number[] | null;
}

const FIGURE_WORDS = /\b(in the (given )?(figure|diagram|picture)|(given|following|adjoining|above|below) (figure|diagram|picture)|the figure|as shown|shown (below|above|in the)|look at the (figure|picture|diagram)|bar graph|pie chart|pictograph)\b/;

export function featuresOf(q: CensusQuestion): Features {
  const text = `${q.questionText} ${q.questionLatex}`
    .toLowerCase()
    .replace(/[−–—]/g, '-')
    .replace(/\s+/g, ' ')
    .trim();
  const lines: string[] = [];
  const figs: string[] = [];
  for (const b of q.beats ?? []) {
    for (const op of b.board ?? []) {
      if (op.op === 'write' && !op.label) lines.push(op.text);
      if (op.op === 'figure') figs.push(op.spec.kind);
    }
  }
  const k = q.keyed.replace(/[₹,]|rs\.?|\s+/gi, ' ').trim();
  const keyedNumber = /^-?\d+(\.\d+)?\s*(%|°|[a-z.²]{0,8}( [a-z.²]{1,8})?)$/i.test(k) && !/\d\s*[a-z]\s*[+−-]/i.test(q.keyed);
  const keyedValue = keyedNumber ? Number((/-?\d+(\.\d+)?/.exec(k) ?? ['NaN'])[0]) : null;
  return { text, keyedText: q.keyed, lines, figs, keyedNumber, keyedValue, figureInQuestion: FIGURE_WORDS.test(text), seq: sequenceIn(q.questionText) };
}

function sequenceIn(text: string): number[] | null {
  const re = /-?\d+(?:\.\d+)?(?:\s*,\s*-?\d+(?:\.\d+)?){2,}/g;
  let best: number[] | null = null;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text.replace(/[−]/g, '-'))) !== null) {
    const nums = m[0].split(',').map((s) => Number(s.trim()));
    if (!best || nums.length > best.length) best = nums;
  }
  return best;
}

/** Every number written in a text ("1,225" is one number). */
function numbersInText(text: string): number[] {
  return (text.match(/\d[\d,]*(\.\d+)?/g) ?? []).map((t) => Number(t.replace(/,/g, ''))).filter((n) => Number.isFinite(n));
}

function diffs(a: number[]): number[] {
  return a.slice(1).map((x, i) => x - a[i]);
}

function allSame(a: number[]): boolean {
  return a.length > 0 && a.every((x) => Math.abs(x - a[0]) < 1e-9);
}

/** Arithmetic (constant difference), growing (constant second difference), geometric, or none. */
export function sequenceKind(seq: number[] | null): 'ap' | 'second' | 'gp' | null {
  if (!seq || seq.length < 3) return null;
  const d = diffs(seq);
  if (allSame(d)) return 'ap';
  if (seq.every((x) => x !== 0)) {
    const r = seq.slice(1).map((x, i) => x / seq[i]);
    if (allSame(r)) return 'gp';
  }
  if (d.length >= 2 && allSame(diffs(d))) return 'second';
  return null;
}

// ── Groups ───────────────────────────────────────────────────────────────────

export type Regular = 'yes' | 'partly' | 'no';

export interface Group {
  id: string;
  label: string;
  regular: Regular;
  why: string;
  /** The board family that would serve it, or null. */
  family: FamilyId | null;
  /** Why no board should ever serve it (figure-dependent, words only). */
  never?: string;
  /** An owner decision keeps it on its ordinary lesson for now; reachable only if the decision is revisited. */
  owner?: string;
}

interface Rule extends Group {
  test: (f: Features) => boolean;
}

const has = (re: RegExp) => (f: Features) => re.test(f.text);
const lineHas = (re: RegExp) => (f: Features) => f.lines.some((l) => re.test(l));
const and = (...ts: Array<(f: Features) => boolean>) => (f: Features) => ts.every((t) => t(f));
const or = (...ts: Array<(f: Features) => boolean>) => (f: Features) => ts.some((t) => t(f));
const not = (t: (f: Features) => boolean) => (f: Features) => !t(f);
const keyedNum = (f: Features) => f.keyedNumber;
/** A story: long text, or several steps of working. */
const story = (f: Features) => f.text.length > 160;

const OPTIONS_WORDS = /which (of the following|one of these|of these|is|expression|number|statement|fraction|set|two|pair|could|can)|following (is|are|will|can|could)|from the (given|following|below)/;

/** Rules that apply in every chapter, tried first. */
const COMMON: Rule[] = [
  { id: 'figure', label: 'Needs the printed figure (the question points at a picture)', regular: 'no', family: null,
    why: 'The numbers live in a figure the lesson cannot read back; a board would have to redraw it exactly.',
    never: 'figure-dependent', test: (f) => f.figureInQuestion },
  { id: 'words', label: 'No working: the lesson has no line of maths', regular: 'no', family: null,
    why: 'Nothing to animate: the lesson explains in words only.', never: 'words only',
    test: (f) => f.lines.length === 0 },
  { id: 'none-key', label: 'Key is "None of these", "All of these" or "data inadequate"', regular: 'partly', family: null,
    why: 'A board must end on the keyed answer; it could only animate the working and hand back to the lesson to say "none of these".',
    test: (f) => /none of|all of these|inadequate|cannot be/i.test(f.keyedText) },
];

const RULES: Record<string, Rule[]> = {
  gr5_squares: [
    { id: 'root-equation', label: 'Solve √x + a = b (or similar), then square', regular: 'yes', family: 'equationsPlus',
      why: 'One fixed shape: undo the +a, then square both sides; lessons are identical line for line.',
      test: or(lineHas(/√x\s*[+−-]|[+−-]\s*√x/), has(/√x/)) },
    { id: 'nearest-square', label: 'Least number to add or subtract to reach a perfect square (or how many are left over)', regular: 'yes', family: 'square',
      why: 'Bracket the number between two consecutive squares, then subtract: the same three steps every time.',
      test: or(has(/should be (added|subtracted)|subtracted from|(least|smallest|greatest) number .*(add|subtract)|(added|subtracted) to .*(square)|left (out|over)|square number is/), and(has(/perfect square|square number/), has(/least|smallest/))) },
    { id: 'next-square', label: 'Next perfect square: add a border (2n + 1) or step to a bigger square', regular: 'partly', family: 'square',
      why: 'The idea is regular (n² to (n + 1)²), but the stories ask for different things (the old square, the new one, the gap).',
      test: has(/next (bigger |larger )?(perfect )?square|(bigger|larger|new) (perfect )?square|more (rows|tiles|diyas|dots|coins)|border|add(s|ed)? \d+ more/) },
    { id: 'is-square', label: 'Which option is a perfect square (or not a square)', regular: 'partly', family: 'square',
      why: 'Each option is bracketed or factor-paired; the board would test four numbers in turn.',
      test: has(/which .*(perfect square|square number|not be a square|is a square)|can be the total|is a perfect square|how many .*square numbers/) },
    { id: 'sum-odds', label: 'Sum of the first n odd numbers is n²', regular: 'yes', family: 'square',
      why: 'The L-shaped layers of a square; one picture, one rule.', test: has(/odd numbers/) },
    { id: 'square-of', label: 'Square of a number (n × n split into tens and units)', regular: 'yes', family: 'square',
      why: 'n × n = n × tens + n × units, then add: the place board already does this column multiplication.',
      test: (f) => {
        const k = f.keyedValue;
        if (k === null || k < 4 || !Number.isInteger(Math.sqrt(k))) return false;
        return numbersInText(f.text).includes(Math.sqrt(k)) && !numbersInText(f.text).includes(k);
      } },
    { id: 'find-root', label: 'Square root of a number (or the side of a square from its count or area)', regular: 'yes', family: 'square',
      why: 'Bracket between tens (10 × 10, 20 × 20), try the units digit, check: lessons follow this exactly.',
      test: (f) => f.keyedValue !== null && f.keyedValue > 1 && Number.isInteger(f.keyedValue) && numbersInText(f.text).includes(f.keyedValue * f.keyedValue) },
    { id: 'square-expression', label: 'Expressions with squares: x² − y², (x + y)², sums of squares, numbers between two squares', regular: 'yes', family: 'exprPlus',
      why: 'An equals ladder with powers worked first: the expressions board with one more operation.',
      test: or(has(/\^2|²|squares? of (the |all )?(two|three|first|one-digit|sum|greatest|smallest)|sum of (the )?squares|square of the sum|x\s*=\s*\d+.*y\s*=/), lineHas(/^\(?\d+ [+−-] \d+\)?²/)) },
    { id: 'cube', label: 'Cubes and higher powers', regular: 'partly', family: 'exprPlus', why: 'Repeated multiplication; rare.', test: has(/cube|³|\^3/) },
    { id: 'square-story', label: 'Square story with several steps (trays, rangoli, gardens, money)', regular: 'no', family: 'square',
      why: 'Each story chains a square or root with other operations in its own order; a board could only animate the square step.',
      test: or(story, has(/each (row|side|column|room)|rows? and columns?|square (tray|garden|grid|formation|pattern)/)) },
  ],
  gr5_sequences: [
    { id: 'nth-term', label: 'The nth term of an arithmetic sequence: first + (n − 1) × difference', regular: 'yes', family: 'sequence',
      why: 'One formula with a picture (n − 1 jumps); lessons write exactly "(n − 1) × d", then add.',
      test: and(has(/\d+(st|nd|rd|th) (term|number|row|ring|day|place)/), not(has(/sum|total|altogether|in all/))) },
    { id: 'story', label: 'Sequence word problem (rows, rings, days)', regular: 'partly', family: 'sequence',
      why: 'Usually an arithmetic sequence underneath, but each asks for something different (a term, a sum, how many fit).',
      test: story },
    { id: 'sum', label: 'Sum of an arithmetic sequence (pair the ends)', regular: 'partly', family: 'sequence',
      why: 'Pairing first and last is regular; counting the terms first and odd counts vary.',
      test: has(/sum|total|altogether|in all|add (up )?all/) },
    { id: 'next-ap', label: 'Next term or missing term, constant difference', regular: 'yes', family: 'sequence',
      why: 'Find the difference from two pairs, then add it on: the most regular shape in the chapter.',
      test: (f) => sequenceKind(f.seq) === 'ap' || (/blank|\[box\]|□|next|missing|place of|come in|\*/.test(f.text) && f.lines.filter((l) => /^\d+ − \d+ = \d+$/.test(l)).map((l) => l.split('= ')[1]).filter((v, _i, a) => a.indexOf(v) !== a.lastIndexOf(v)).length >= 2) },
    { id: 'growing', label: 'Growing differences (differences go up by a fixed step)', regular: 'yes', family: 'sequence',
      why: 'Two rows of jumps (the differences, then their differences); a fixed method.',
      test: (f) => sequenceKind(f.seq) === 'second' || (f.lines.filter((l) => /^\d+ [+] \d+ = \d+$/.test(l)).length >= 4 && /next|term|\.\.\.|…/.test(f.text)) },
    { id: 'geometric', label: 'Multiply each time (doubling, ×r)', regular: 'yes', family: 'sequence',
      why: 'Same strip with × arcs.', test: (f) => sequenceKind(f.seq) === 'gp' || f.lines.filter((l) => /^\d+ × 2 = \d+$/.test(l)).length >= 2 },
    { id: 'odd-one-out', label: 'Which number does not belong (odd one out)', regular: 'partly', family: 'sequence',
      why: 'Differences show the break; the lesson then names the fix.', test: has(/not belong|odd one|wrong (number|term)|does not fit/) },
    { id: 'special', label: 'Special patterns: squares, primes, Roman numerals, fractions, repeating cycles, digit patterns', regular: 'no', family: null,
      why: 'Each pattern is its own idea; no shared working.', test: has(/roman|prime|[xvi]{3,}|\/|again and again|repeat|cycle|written \w+ times|letters?|1111/) },
  ],
  gr5_counting: [
    { id: 'page-digits', label: 'Digits used to number the pages of a book', regular: 'yes', family: 'counting',
      why: 'Three blocks (1-, 2-, 3-digit pages), count × digits, add: lessons are identical.', test: has(/pages?/) },
    { id: 'odd-even-range', label: 'How many odd or even numbers in a range', regular: 'yes', family: 'counting',
      why: '(last − first) ÷ 2 + 1 on a strip; one shape.', test: has(/how many (odd|even) numbers .*(from|between)/) },
    { id: 'multiples-range', label: 'How many numbers in a range are divisible by k', regular: 'yes', family: 'counting',
      why: 'Find the first and last multiple, then count the steps; one shape.', test: has(/divisible by|multiples? of/) },
    { id: 'n-digit-count', label: 'How many n-digit numbers (all, odd, even) there are', regular: 'yes', family: 'counting',
      why: 'Boxes for each place with 9, 10, 10, 5 choices: the counting-boxes picture.', test: has(/how many .*(\d|two|three|four|five)[- ]digit(ed)?|\d-digit (odd|even) numbers/) },
    { id: 'arrangements', label: 'Arrangements of given digits (how many numbers can be formed)', regular: 'partly', family: 'counting',
      why: 'Boxes with choices multiplied, but zero and repeats change the first box each time.', test: has(/using|formed|form|arrange|each only once|digits/) },
    { id: 'handshakes', label: 'Games, handshakes, pairs', regular: 'partly', family: 'counting', why: 'n(n − 1) ÷ 2 with a tree; rare.', test: has(/handshake|played|games|pairs|teams/) },
  ],
  gr5_mixed: [
    { id: 'age-ratio', label: 'Ages in a ratio, one age given (bar model ratio)', regular: 'yes', family: 'percentPlus',
      why: 'The bar board\'s ratio recipe: one part = given ÷ its share, then × the other share. Needs the chapter opened to the bar board and the age wording.',
      test: and(has(/ratio/), has(/age|years old|old/)) },
    { id: 'age-shift', label: 'Ages years ago or later (each person moves by the same years)', regular: 'yes', family: 'ledger',
      why: 'Add or take the years from each person, or 2 × years from the sum: one fixed move.', test: has(/\bages?\b|years old|years ago|years hence|after \d+ years|from now/) },
    { id: 'consecutive', label: 'Consecutive numbers from their sum', regular: 'yes', family: 'sequence',
      why: 'Sum ÷ count gives the middle, then step out: one picture on the sequence strip.', test: has(/consecutive/) },
    { id: 'nth-odd-even', label: 'The nth odd or even number before or after a number', regular: 'yes', family: 'sequence',
      why: 'n − 1 jumps of 2 on the strip.', test: has(/(odd|even) number (prior|before|after|coming)|\d+(st|nd|rd|th) (odd|even)/) },
    { id: 'venn', label: 'Two overlapping groups (at least one, both, neither)', regular: 'partly', family: 'factorsPlus',
      why: 'The factor board\'s Venn could hold counts instead of primes.', test: has(/at least one|both|neither|only one of/) },
    { id: 'queue', label: 'Positions in a queue or row', regular: 'partly', family: 'sequence',
      why: 'A strip of people; front + back − 1. Small and varied.', test: has(/queue|from the (front|back|left|right)|position|rank/) },
    { id: 'units-digit', label: 'Units digit of a product or sum', regular: 'no', family: null, why: 'A reasoning shortcut, not a calculation to animate.', test: has(/units? (place|digit)/) },
    { id: 'average', label: 'Averages', regular: 'partly', family: 'ledger', why: 'Total = average × count, then take away; varied stories.', test: has(/average/) },
    { id: 'story', label: 'Multi-step money and quantity word problems', regular: 'no', family: 'ledger',
      why: 'Each story has its own chain of 3 to 8 operations.', test: () => true },
  ],
  gr5_percentage: [
    { id: 'total-cost', label: 'Total cost (or change) for n items at a price each (no per cent)', regular: 'yes', family: 'ratioTable',
      why: 'One multiplication; the bar board even has a unit-cost recipe, but the owner kept these on their table lessons. A decision, not code.',
      owner: 'total cost and change keep their table lessons (bar-model decision)',
      test: and(has(/total cost|at rs\.? ?\d+ each|at ₹ ?\d+ each|cost of \d+/), not(has(/%|per ?cent/))) },
    { id: 'whole-from-part', label: 'Find the whole from a part (p% of what is n; pass marks; fails by)', regular: 'yes', family: 'percentPlus',
      why: 'The 100% bar run backwards: part ÷ p gives 1%, × 100. Lessons follow it.',
      test: has(/% of (which|what) (number|amount)|is \d+% of|of which number|maximum marks|fails by|total (number of )?votes|how many (votes|students) (were|are) there|how much money did .* (have|start)|already includes/) },
    { id: 'what-percent', label: 'What per cent is a of b (or by what per cent more or less)', regular: 'yes', family: 'percentPlus',
      why: 'a/b written over 100; a fixed two-line shape.', test: has(/what (percent|per cent|percentage)|by what (percent|per cent)|percentage of|how many percent/) },
    { id: 'successive', label: 'Successive changes (p% of the rest, then q% of what is left)', regular: 'partly', family: 'percentPlus',
      why: 'Two bars in a row; regular when both steps are per cent, varied when money is spent in between.',
      test: has(/remaining|of the rest|what (was|is) left|then (she|he|they)? ?(spent|saved|gave)/) },
    { id: 'change', label: 'Increase or decrease by p% (new price, discount, tax)', regular: 'yes', family: 'percentPlus',
      why: 'One bar with a p% piece added or cut off.', test: has(/increase|decrease|discount|tax|more than|less than|raised|reduced|hike/) },
    { id: 'convert', label: 'Fraction, decimal and per cent conversions', regular: 'yes', family: 'fractionsPlus',
      why: 'Write over 100 and simplify: the fraction wall with a 100-strip.', test: has(/(fraction|decimal) (form|equal)|as a (percent|per cent|fraction|decimal)|express/) },
    { id: 'percent-of', label: 'p% of n where the bar recipe refused (decimals, untidy per cents)', regular: 'partly', family: 'percentPlus',
      why: 'The bar board already does p% of n; these miss its tidy-number rules or the lesson works by 1% or 10% chunks.',
      test: has(/% of|per ?cent of/) },
    { id: 'story', label: 'Money and per cent stories with several steps', regular: 'no', family: 'ledger',
      why: 'Mixed chains (spend, save, share); only some steps are per cent.', test: () => true },
  ],
  gr5_profitloss: [
    { id: 'profit-percent', label: 'Profit or loss per cent from cost and selling price', regular: 'yes', family: 'percentPlus',
      why: 'Profit ÷ cost over 100: one shape, the bar board\'s profit recipe turned around.',
      test: has(/(profit|loss|gain) (percent|per cent|%|percentage)|(percent|percentage|%) (profit|loss|gain)|what (percent|per cent)/) },
    { id: 'cp-from-sp', label: 'Cost price from selling price and profit or loss per cent', regular: 'yes', family: 'percentPlus',
      why: 'SP is 100% ± p%: the 100% bar run backwards.', test: and(has(/cost price|what (was|is) the cost|bought it for|at what price .* (bought|purchased)/), has(/%|per ?cent/)) },
    { id: 'discount', label: 'Discounts and marked or list prices', regular: 'partly', family: 'percentPlus',
      why: 'Two bars (discount then profit); the stories stack steps differently.', test: has(/discount|marked price|list price|sale/) },
    { id: 'reprice', label: 'Sell again at a new price or per cent', regular: 'partly', family: 'percentPlus',
      why: 'Find the cost first, then a new selling price: two bar steps.', test: has(/should (it|he|she) be sold|same article is sold|sold for rs\.? ?\d+.*(sold|sell) (for|at)/) },
    { id: 'simple', label: 'Profit or loss in one step (selling price minus cost price, or back)', regular: 'yes', family: 'ledger',
      why: 'One subtraction or addition; a two-bar compare.', test: and((f) => f.text.length <= 160, not(has(/%|per ?cent/)), keyedNum) },
    { id: 'stall-ledger', label: 'Stall stories: several costs and takings, then the profit (no per cent)', regular: 'yes', family: 'ledger',
      why: 'Costs added, takings added, one subtraction: the same ledger every time, just longer or shorter.',
      test: and(story, not(has(/%|per ?cent/))) },
    { id: 'story', label: 'Profit stories that mix per cent with several costs', regular: 'partly', family: 'ledger',
      why: 'A ledger first, then a per cent step.', test: () => true },
  ],
  gr5_interest: [
    { id: 'two-accounts', label: 'Two banks or two parts of the money', regular: 'partly', family: 'interest',
      why: 'Two interest strips side by side; some ask for a missing rate or part, which adds a reverse step.',
      test: has(/two (different )?(banks|accounts|parts)|bank a|account a|half (of )?(the|this) (money|amount)|other half/) },
    { id: 'find-rate', label: 'Find the rate', regular: 'yes', family: 'interest',
      why: 'Interest ÷ years ÷ (principal ÷ 100): lessons follow this order exactly.', test: has(/rate (of interest|per)|what rate|certain rate|find the rate|at what (rate|percent)/) },
    { id: 'find-time', label: 'Find the time in years', regular: 'yes', family: 'interest',
      why: 'Interest ÷ one year\'s interest: count the blocks.', test: has(/how many years|in what time|after how (many|long)|some years|time period|how long/) },
    { id: 'find-principal', label: 'Find the principal (sum) from interest or amount', regular: 'yes', family: 'interest',
      why: 'One year\'s interest, then scale to 100%: the year strip backwards.', test: has(/what sum|principal|what amount .*(deposit|invest)|how much (money )?(was|did|should) .*(deposit|invest|borrow)|sum of money/) },
    { id: 'interest-or-amount', label: 'Interest or amount where the bar recipe refused (per-100 working, decimals, then spends)', regular: 'partly', family: 'interest',
      why: 'The bar board serves P × R × T ÷ 100; these lessons work P ÷ 100 first, use months or decimals, or go on to spend the money.',
      test: () => true },
  ],
  gr5_variation: [
    { id: 'inverse', label: 'Inverse variation (men and days, same work, speed and time)', regular: 'yes', family: 'ratioTable',
      why: 'Keep the product (men × days), then divide: one shape.', test: has(/\bmen\b|workers|same work|complete (the|a) (same )?work|pipes?|taps?|days? .* (complete|finish)|food .* last/) },
    { id: 'three-part', label: 'Three people in a ratio, or two ratios joined', regular: 'partly', family: 'ratioTable',
      why: 'One tape of a + b + c parts is regular; joining two ratios (a : b and b : c) adds a step.',
      test: or(has(/\d+\s*:\s*\d+\s*:\s*\d+/), and(has(/ratio/), has(/three|,.* and .*(collect|invest|score|share)/))) },
    { id: 'ratio-change', label: 'A ratio that changes after more is added', regular: 'partly', family: 'percentPlus',
      why: 'Bar model with an extra piece; the stories differ.', test: and(has(/ratio/), has(/more|after|then|new ratio|becomes/)) },
    { id: 'unitary', label: 'Unitary method: cost or amount for a new quantity (direct)', regular: 'yes', family: 'ratioTable',
      why: 'Divide to one, multiply up; the bar recipe refuses decimal unit values and dozens, the table would not.',
      test: has(/cost|costs|how many|how much|travel|produce|consume|earn|pay|hold/) },
    { id: 'ratio-other', label: 'Other ratio questions', regular: 'partly', family: 'percentPlus', why: 'Bar model ratio with an untidy step.', test: has(/ratio/) },
  ],
  gr5_measurement: [
    { id: 'convert', label: 'Convert between units (mm, cm, m, km; g, kg; ml, litre)', regular: 'yes', family: 'unitLadder',
      why: 'One step on the ladder (× or ÷ by 10, 100, 1000); the bar board left unit conversions on their table lessons.',
      owner: 'unit conversions keep their table lessons (bar-model decision)',
      test: has(/^convert|convert \d|express .* in|how many (mm|cm|m|km|g|kg|ml|millilitres?|litres?|grams?) (are|is|make)/) },
    { id: 'containers', label: 'How many containers can be filled (convert, then divide with remainder)', regular: 'yes', family: 'unitLadder',
      why: 'Convert to the small unit, divide, report the remainder: a fixed shape.',
      owner: 'unit conversions keep their table lessons (bar-model decision)', test: has(/how many (glasses|bottles|cups|jugs|buckets|packets|pieces)|can be filled/) },
    { id: 'time', label: 'Clock times, durations, calendars', regular: 'partly', family: 'unitLadder',
      why: 'A timeline in hours and minutes; the puzzles add gains, losses and time zones.', test: has(/clock|a\.m\.|p\.m\.|minutes?|hours?|o'clock|monday|tuesday|wednesday|thursday|friday|saturday|sunday|january|february|march/) },
    { id: 'puzzle', label: 'Measurement puzzles (overlaps, cuts, posts, leaks)', regular: 'no', family: null,
      why: 'Each puzzle has its own trick (fence posts, overlaps, one more cut); nothing shared to generate.', test: () => true },
  ],
  gr5_placevalue: [
    { id: 'digit-sum', label: 'Which option has a given digit sum', regular: 'yes', family: 'placeDigits',
      why: 'Add the digits of each option under the chart: identical lessons.', test: has(/digit sum|sum of (its|the) digits/) },
    { id: 'form-number', label: 'Form the greatest or smallest number from given digits (odd, even, n-digit)', regular: 'yes', family: 'placeDigits',
      why: 'Sort the digits into the chart from the left, fix the last place for odd or even: one rule set.',
      test: has(/(greatest|smallest|largest|biggest|least) .*(number|numeral).*(digits|formed|form|using)|form the|formed by|using the digits|each only once/) },
    { id: 'place-value', label: 'Place value, face value, expanded form, interchanging digits', regular: 'yes', family: 'placeDigits',
      why: 'The place board\'s chart; these miss its exact line patterns (two numbers, swaps, a key that is not one number).',
      test: has(/place value|face value|interchang|swap|expanded|place of|in the .* place/) },
    { id: 'nth-odd-even', label: 'The nth odd or even number before or after a number (often with a letter)', regular: 'partly', family: 'sequence',
      why: 'Jumps of 2 on the strip; the letter answers ("f + 40") need the strip to carry a letter.', test: has(/(odd|even) number|consecutive|prior|successor|predecessor/) },
    { id: 'roman-names', label: 'Roman numerals and number names', regular: 'no', family: null, why: 'Words and symbols, not working.', test: has(/roman|in words|number name|lakh|crore|million/) },
    { id: 'count-digits', label: 'Counting digits or numbers (how many times a digit is written, how many numbers)', regular: 'partly', family: 'counting',
      why: 'Counting boxes by blocks.', test: has(/how many (times|numbers|digits)/) },
    { id: 'puzzle', label: 'Number puzzles (palindromes, reversed digits, clues)', regular: 'no', family: null, why: 'Trial and reasoning, each its own.', test: () => true },
  ],
  gr5_operations1: [
    { id: 'missing-digits', label: 'Missing digits in a column sum (letters, boxes, stars)', regular: 'partly', family: 'placeDigits',
      why: 'Column by column with carries on the place board; letter puzzles (different letters, different digits) need trial.',
      test: has(/✻|\*|♣|□|letter|place of a, b|digits? in place|stands? for/) },
    { id: 'pair-sums', label: 'Three bags: totals of pairs given', regular: 'yes', family: 'ledger', why: 'Total − pair gives the third: a two-bar picture.', test: has(/bags?|first and (the )?second/) },
    { id: 'ages', label: 'Ages later or earlier', regular: 'yes', family: 'ledger', why: 'Each age moves by the same years.', test: has(/\bages?\b|years old|yrs/) },
    { id: 'story', label: 'Long sums in a story, patterns and carry questions', regular: 'no', family: null, why: 'Each its own.', test: () => true },
  ],
  gr5_operations2: [
    { id: 'missing-digits', label: 'Which option could be the product of numbers with hidden digits', regular: 'yes', family: 'placeDigits',
      why: 'Units digit, then smallest and largest products: the same three checks each time.', test: has(/✻|\*|♣|asterisk|not necessarily the same/) },
    { id: 'remainder', label: 'Remainders (of sums, products, numbers)', regular: 'partly', family: 'factorsPlus',
      why: 'Write each as a multiple plus remainder; reasoning rather than a column sum.', test: has(/remainder|left over/) },
    { id: 'story', label: 'Multi-step multiplication and division stories (boxes, batches, crates)', regular: 'partly', family: 'ledger',
      why: 'Two to five operations in the story\'s order; each step is a place-board column sum, so a board could chain them.',
      test: story },
    { id: 'one-step', label: 'One-step × or ÷ the place board refuses (short division, times tables)', regular: 'yes', family: 'placeDigits',
      why: 'One operation; the place board does × by one digit and slides, not short division or splitting.', test: (f) => f.lines.length <= 6 && f.text.length <= 130 },
    { id: 'other', label: 'Other multiplication and division questions', regular: 'partly', family: 'placeDigits', why: 'Long multiplication or division the place board does not do yet.', test: () => true },
  ],
  gr5_divisibility: [
    { id: 'missing-digit', label: 'Find a missing digit so a number is divisible by k', regular: 'yes', family: 'factorsPlus',
      why: 'The factor board\'s digit rules (digit sum, last digits) with a blank: one shape.', test: has(/✻|\*|asterisk|replace|missing digit|place of/) },
    { id: 'nearest-multiple', label: 'Greatest or smallest number divisible by k, or least number to add or subtract', regular: 'yes', family: 'factorsPlus',
      why: 'Divide, look at the remainder, step to the multiple: the same steps every time.',
      test: has(/(greatest|smallest|least|largest) .*(divisible|multiple)|(added|subtracted) .*divisible|exactly divisible/) },
    { id: 'remainders', label: 'Remainder puzzles (left over when grouped, remainders of sums)', regular: 'partly', family: 'factorsPlus',
      why: 'LCM then add the remainder, or add remainders; stories vary.', test: has(/remainder|left over|leaves|groups of/) },
    { id: 'factor-count', label: 'Counting factors, factor pairs', regular: 'partly', family: 'factorsPlus', why: 'Factor pairs or prime powers; a few shapes.', test: has(/factors?|divide .* equally/) },
    { id: 'primes', label: 'Prime number questions', regular: 'no', family: null, why: 'Reasoning about primes, often by elimination.', test: has(/prime/) },
    { id: 'statements', label: 'Which statement is true', regular: 'no', family: null, why: 'Reasoning about rules.', test: () => true },
  ],
  gr5_hcflcm: [
    { id: 'bells', label: 'Bells, lights or dogs together again: LCM, then a clock time', regular: 'yes', family: 'factorsPlus',
      why: 'LCM from trees, then add minutes to a start time: a fixed two-part shape.', test: has(/beep|bark|ring|toll|blink|flash|together again|at what time|a\.m\.|p\.m\./) },
    { id: 'common-multiples', label: 'How many numbers are divisible by both (LCM, then count)', regular: 'yes', family: 'factorsPlus',
      why: 'LCM, then count multiples in the range.', test: has(/how many .* divisible|divisible by (both|all)/) },
    { id: 'remainder', label: 'LCM or HCF with a remainder', regular: 'yes', family: 'factorsPlus', why: 'LCM + r or HCF of (n − r): one extra step.', test: has(/remainder|leaves|left over/) },
    { id: 'three-numbers', label: 'HCF or LCM of three numbers (often then how many each)', regular: 'yes', family: 'factorsPlus',
      why: 'Three trees and a three-circle Venn; then each number ÷ HCF. Answers often have two parts ("60 bags, 12 each").',
      test: (f) => f.lines.filter((l) => /^\d+ = \d+( × \d+)+$/.test(l)).length >= 3 || /three|,\s*\d+,? and \d+/.test(f.text) },
    { id: 'hcf-lcm-product', label: 'HCF × LCM = product of the two numbers', regular: 'yes', family: 'factorsPlus',
      why: 'One identity, then a division: the lessons write it the same way.', test: has(/(h\.?c\.?f|highest common).*(l\.?c\.?m|lowest common)|(l\.?c\.?m|lowest common).*(h\.?c\.?f|highest common)|product of (the )?two numbers/) },
    { id: 'large-hcf', label: 'HCF of large numbers by differences or division, and HCF or LCM of two numbers the tree refuses', regular: 'partly', family: 'factorsPlus',
      why: 'Difference or long-division method rather than trees.', test: has(/h\.?c\.?f\.?|highest common|greatest common/) },
    { id: 'other', label: 'Other HCF and LCM stories', regular: 'partly', family: 'factorsPlus', why: 'Two-number stories with a second step.', test: () => true },
  ],
  gr5_algebra: [
    { id: 'number-machine', label: 'Think of a number: a chain of operations', regular: 'yes', family: 'exprPlus',
      why: 'Each instruction is one line of the equals ladder.', test: and(has(/think of a number|number machine/), keyedNum) },
    { id: 'substitute-compare', label: 'Put in the values and compare the options', regular: 'yes', family: 'exprPlus',
      why: 'Each option is an expression worked out with the values: the equals ladder four times.',
      test: and(has(OPTIONS_WORDS), has(/[a-z]\s*=\s*-?\d|for [a-z] = |value of/)) },
    { id: 'evaluate', label: 'Value of an expression when the letters are given', regular: 'yes', family: 'exprPlus',
      why: 'Replace the letters, then the equals ladder.', test: and(has(/[a-z]\s*=\s*-?\d|if [a-z] is/), keyedNum) },
    { id: 'simplify', label: 'Simplify, expand or divide expressions (answer has letters)', regular: 'partly', family: 'exprPlus',
      why: 'Like terms and the distributive law with letters; the lessons check with a number instead of moving terms.',
      test: and(not(keyedNum), has(/simplif|quotient|divided by|multiplied by|expand|like terms|product of|sum of|subtract|added to/)) },
    { id: 'form', label: 'Write an expression or equation from words (answer has letters)', regular: 'no', family: null,
      why: 'Translation from words; the lessons try numbers, there is no working to animate.', test: not(keyedNum) },
    { id: 'digits', label: 'Digit puzzles with letters or stars', regular: 'partly', family: 'placeDigits', why: 'Place-value differences.', test: has(/✻|\*|digit/) },
    { id: 'story', label: 'Expression stories with a number answer', regular: 'partly', family: 'exprPlus', why: 'Build the expression, then evaluate.', test: () => true },
  ],
  gr5_equations: [
    { id: 'system', label: 'Two or more unknowns (sums and differences, pairs of totals)', regular: 'partly', family: 'equationsPlus',
      why: 'Add or subtract the equations; sum-and-difference is regular, the others vary.',
      test: has(/[a-z]\s*\+\s*[a-z]\s*=|sum of two numbers|difference is|for a and b|paid a total|total of rs/) },
    { id: 'form', label: 'Form the equation from words (answer is an equation)', regular: 'no', family: null,
      why: 'Translation from words; nothing to solve.', test: has(/form an equation|what will be the equation|represents|which equation/) },
    { id: 'verify', label: 'Which equation is true for a given value', regular: 'yes', family: 'exprPlus', why: 'Substitute into each side of each option.', test: has(/which (is|of the following is) true|for [a-z]\s*=\s*\d/) },
    { id: 'other', label: 'Equations the generator refuses (fractions, unknown under a bar, negatives, traps)', regular: 'partly', family: 'equationsPlus',
      why: 'Listed in SCALE-UP: each needs its own generator step.', test: () => true },
  ],
  gr5_integers: [
    { id: 'ledger', label: 'Profit and loss, earnings and spending as signed numbers', regular: 'yes', family: 'ledger',
      why: 'Gains in one column, losses in the other, then the difference: the money ledger with signs.', test: has(/profit|loss|earn|spend|expense|rupees|₹/) },
    { id: 'number-line', label: 'Number line moves (floors, temperatures, heights)', regular: 'partly', family: 'exprPlus',
      why: 'The expressions board\'s integer number line; the stories add floor-zero gaps and two-way choices.', test: has(/number line|floor|temperature|°c|above|below|sea level|depth|height/) },
    { id: 'other', label: 'Other integer questions (powers of −1, games)', regular: 'partly', family: 'exprPlus', why: 'Sign rules with patterns.', test: () => true },
  ],
  gr5_decimals: [
    { id: 'concept', label: 'Decimal place value, comparing, writing tenths', regular: 'yes', family: 'placeDigits',
      why: 'Decimals in the place chart; these lessons have no column sum for the board to take.', test: and((f) => f.lines.length <= 3, not(story)) },
    { id: 'story', label: 'Decimal stories with several steps (litres, metres, money)', regular: 'partly', family: 'ledger',
      why: 'Chains of decimal sums; each step is a place-board column.', test: story },
    { id: 'other', label: 'Decimal reasoning (calculator slips, ÷ 0.25)', regular: 'no', family: null, why: 'Reasoning about operations.', test: () => true },
  ],
  gr5_speed: [
    { id: 'average-speed', label: 'Average speed over a journey in legs', regular: 'yes', family: 'speedPlus',
      why: 'Total distance ÷ total time after each leg\'s time: a fixed shape.', test: has(/average speed/) },
    { id: 'stream', label: 'Upstream and downstream', regular: 'partly', family: 'speedPlus', why: 'Speed plus or minus the current.', test: has(/stream|current/) },
    { id: 'two-travellers', label: 'Two travellers (who arrives first, meeting, opposite directions)', regular: 'partly', family: 'speedPlus',
      why: 'Two roads on the journey board; the questions ask different things.', test: has(/both|same time|first|meet|opposite|brother|and (her|his)|race/) },
    { id: 'legs', label: 'Journeys in legs (distance or time for each part)', regular: 'yes', family: 'speedPlus', why: 'The journey board leg by leg.', test: () => true },
  ],
  gr5_angles: [
    { id: 'compass', label: 'Turning to face a direction (compass)', regular: 'no', family: null,
      why: 'Owner decision: compass questions keep the ordinary lesson.', owner: 'compass turns keep the ordinary lesson (geometry decision)', test: has(/facing|north|south|east|west|clockwise|turns?/) },
    { id: 'clock', label: 'Clock hands', regular: 'no', family: null, why: 'Owner decision: clock questions keep the ordinary lesson.', owner: 'clock hands keep the ordinary lesson (geometry decision)', test: has(/clock|hour hand|minute hand|o'clock/) },
    { id: 'comp-supp', label: 'Complements and supplements (including with letters)', regular: 'yes', family: 'angleFacts',
      why: '90 − a or 180 − a; letter answers need the board to carry a letter.', test: has(/complement|supplement/) },
    { id: 'crossing', label: 'Crossing lines and straight angles (vertically opposite, linear pairs, angles round a point)', regular: 'partly', family: 'angleFacts',
      why: 'Fixed facts, but the stories add halving and ratio steps in their own order.', test: has(/cross|intersect|straight line|vertically|around a point|round a point|meet at/) },
    { id: 'parallel', label: 'Parallel lines and a transversal', regular: 'partly', family: 'angleFacts', why: 'Alternate and co-interior pairs.', test: has(/parallel|transversal|alternate|corresponding/) },
    { id: 'polygon', label: 'Angles in triangles and polygons', regular: 'partly', family: 'triangleFacts', why: 'Angle sums.', test: has(/triangle|polygon|quadrilateral|pentagon|hexagon/) },
    { id: 'statement', label: 'Answer is a name or a statement (what kind of angle, which statement is true)', regular: 'no', family: null,
      why: 'The key is words; the working is a check, not a calculation.', test: (f) => !/\d/.test(f.keyedText) },
    { id: 'other', label: 'Other angle questions (ratios, rays round a point, rangoli stories)', regular: 'partly', family: 'angleFacts', why: 'Mixed.', test: () => true },
  ],
  gr5_triangles: [
    { id: 'classify', label: 'Name the type of triangle (answer in words)', regular: 'partly', family: 'triangleFacts',
      why: 'Work out the angles or sides, then name it; the key is words, so the board must end on a label.',
      test: (f) => !f.keyedNumber && /acute|obtuse|right|scalene|isosceles|equilateral|type|kind/.test(f.text + ' ' + f.lines.join(' ')) },
    { id: 'angle-sum', label: 'Angles from the 180° rule (ratios, isosceles, exterior)', regular: 'yes', family: 'triangleFacts',
      why: '180 − the known angles, or 180 ÷ the ratio parts: fixed shapes.', test: has(/angle|°/) },
    { id: 'sides', label: 'Sides: can these make a triangle, possible third side, Pythagoras', regular: 'partly', family: 'triangleFacts',
      why: 'Sum and difference of two sides; the right-angle checks square the sides.', test: has(/sides?|sticks?|lengths?|roads?/) },
    { id: 'other', label: 'Other triangle questions', regular: 'partly', family: 'triangleFacts', why: 'Mixed.', test: () => true },
  ],
  gr5_area: [
    { id: 'algebra', label: 'Sides written with letters (perimeter as an expression)', regular: 'partly', family: 'exprPlus',
      why: 'Add the sides as expressions, then substitute.', test: has(/\(\d*[a-z]\s*[+-]|[0-9][a-z] \+ [0-9]*[a-z]|a\s*=\s*\d/) },
    { id: 'compare-shapes', label: 'Two shapes with equal perimeter or area', regular: 'yes', family: 'areaPlus',
      why: 'Work out one shape, carry the number to the other.', test: has(/same|equal to the (perimeter|area)|are equal|is equal/) },
    { id: 'triangle-sides', label: 'Triangles inside area questions (half a rectangle, a missing side, possible perimeters)', regular: 'partly', family: 'triangleFacts',
      why: 'Triangle inequality or a missing side; small.', test: and(has(/triangle/), not(has(/area of (the|a) (square|rectangle)/))) },
    { id: 'inverse', label: 'Side from perimeter or area (then the other measure)', regular: 'yes', family: 'areaPlus',
      why: 'Half the perimeter minus the length, or area ÷ length: two fixed steps, then often area or perimeter.',
      test: has(/perimeter .*(is|of) \d+.*(find|what).*(breadth|length|width|side|area)|area .*(is|of) \d+.*(breadth|length|side|perimeter)|(length|breadth|width) .*(twice|double|thrice|half|more than|greater than)|perimeter of (a|the) (square|rectangle|regular) .* is \d/) },
    { id: 'composite', label: 'Paths, borders, cut-outs and painted walls (outer minus inner)', regular: 'partly', family: 'areaPlus',
      why: 'Outer area minus inner area is regular; the stories add tiles, cans and costs.', test: has(/path|border|cut|remov|leaving|inside|around|window|door|paint|frame|margin/) },
    { id: 'circle', label: 'Circles (circumference with π)', regular: 'partly', family: 'areaPlus', why: 'The geometry board has no circle yet.', test: has(/circle|radius|diameter|π/) },
    { id: 'cost-tiles', label: 'Tiles, cost per square metre, how many fit', regular: 'partly', family: 'areaPlus', why: 'Area then ÷ or ×.', test: has(/tiles?|cost|rate|how many/) },
    { id: 'other', label: 'Other area and perimeter questions (regular polygons, decimals)', regular: 'yes', family: 'areaPlus', why: 'Side × count or ÷ count.', test: () => true },
  ],
  gr5_fractions: [
    { id: 'compare', label: 'Compare or order fractions (which is greater, smallest, between two)', regular: 'yes', family: 'fractionsPlus',
      why: 'Common denominator rows on the wall, then compare: one method.', test: has(/greater|greatest|smaller|smallest|compare|order|ascending|descending|between|lies/) },
    { id: 'equivalent', label: 'Missing number in equivalent fractions', regular: 'yes', family: 'fractionsPlus',
      why: 'Find the scale factor, apply it to the top: identical lessons.', test: has(/missing|□|\?\/|\/\?|✻|asterisk|equivalent|replace/) },
    { id: 'remaining', label: 'Fractions of what is left, in turn (find the whole)', regular: 'partly', family: 'fractionsPlus',
      why: 'Bars for each step backwards; the stories differ in order.', test: has(/remaining|of the rest|left|remainder/) },
    { id: 'whole-from-part', label: 'Find the whole from a fraction of it (tank is 4/7 full, 3/5 of a number is 24)', regular: 'yes', family: 'fractionsPlus',
      why: 'One part = given ÷ numerator, whole = parts × denominator: the bar model with fraction parts.', test: has(/(of a|of the|of that|of his|of her) (number|total|amount|capacity)|(th|is|was) full|which is .*of|part of/) },
    { id: 'lowest-form', label: 'Lowest form (simplify a fraction)', regular: 'yes', family: 'fractionsPlus', why: 'Divide top and bottom by the HCF.', test: has(/lowest (form|terms)|simplest form|reduce/) },
    { id: 'fraction-equation', label: 'Fraction equations (what must be added, y − 3/4 = ...)', regular: 'yes', family: 'equationsPlus',
      why: 'The equations board with exact fractions (SCALE-UP step E).', test: or(lineHas(/^[a-z?] [+−-] |[+−-] \? = |^\? [×+]/), has(/should be (added|multiplied|subtracted)|value of [a-z] in/)) },
    { id: 'expression', label: 'Long fraction expressions (brackets, several operations)', regular: 'partly', family: 'exprPlus',
      why: 'The equals ladder with fractions; long lines on a phone.', test: (f) => f.lines.some((l) => /\[|\{/.test(l)) || f.lines.some((l) => (l.match(/\//g) ?? []).length >= 4) },
    { id: 'mixed-number', label: 'Mixed numbers and improper fractions', regular: 'yes', family: 'fractionsPlus', why: 'Divide, the remainder over the divisor.', test: has(/mixed|improper/) },
    { id: 'story', label: 'Fraction word problems', regular: 'partly', family: 'fractionsPlus', why: 'Fraction of a quantity with an extra step.', test: story },
    { id: 'other', label: 'Other fraction questions', regular: 'partly', family: 'fractionsPlus', why: 'Mixed.', test: () => true },
  ],
  gr5_bodmas: [
    { id: 'equation', label: 'Linear equations filed under BODMAS', regular: 'yes', family: 'equationsPlus',
      why: 'The equations board already solves these; the chapter just is not opened to it.', test: lineHas(/^\d*x [+−-] \d+ = \d+$/) },
    { id: 'compare-options', label: 'Which expression has the greatest or least value, or equals a number', regular: 'yes', family: 'exprPlus',
      why: 'Each option on the equals ladder; four short ladders.', test: has(OPTIONS_WORDS) },
    { id: 'insert', label: 'Insert brackets or signs to make it true', regular: 'partly', family: 'exprPlus',
      why: 'Trial of the options; the board would ladder the right one only.', test: has(/insert|bracket|signs|symbols|sequence of operations|replaced in the boxes/) },
    { id: 'fraction-of', label: 'Expressions with "of" and fractions', regular: 'yes', family: 'exprPlus', why: '"of" as ×, fractions exact: the ladder with fraction terms.', test: has(/ of |\/\d/) },
    { id: 'story', label: 'Word problems written as one expression', regular: 'partly', family: 'exprPlus', why: 'Build the expression from the story, then ladder it.', test: story },
    { id: 'nested', label: 'Nested brackets (often a negative middle result: owner default is to refuse these for now)', regular: 'yes', family: 'exprPlus',
      why: 'The equals ladder already does brackets; these need negative middle values or [ ] and { } on a phone line.', test: lineHas(/[[{]/) },
    { id: 'other', label: 'Expressions the board refuses (negative middle results, long lines)', regular: 'partly', family: 'exprPlus', why: 'Owner default: negatives refused in nested brackets for now.', test: () => true },
  ],
};

const OTHER: Group = { id: 'other', label: 'Other', regular: 'no', family: null, why: 'No rule matched.' };

/** Every group a chapter can produce, in rule order. */
export function groupsOf(node: string): Group[] {
  return [...COMMON, ...(RULES[node] ?? []), OTHER].map(({ id, label, regular, why, family, never, owner }) => ({ id, label, regular, why, family, never, owner }));
}

/** The group a question falls in (its chapter's first matching rule). */
export function classify(q: CensusQuestion): Group {
  const f = featuresOf(q);
  for (const r of [...COMMON, ...(RULES[q.node] ?? [])]) {
    if (r.test(f)) return { id: r.id, label: r.label, regular: r.regular, why: r.why, family: r.family, never: r.never, owner: r.owner };
  }
  return OTHER;
}
