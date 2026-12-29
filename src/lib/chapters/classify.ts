/**
 * chapterFor: which chapter of its topic a question belongs to.
 *
 * Pure and deterministic: a function of the question's own fields only (its topic node,
 * its `subTopic` label, its text and LaTeX). No randomness, no clock, no network, no model,
 * and nothing depends on the order questions are seen in.
 *
 * For each node the rules are tried in this order, and the first that matches wins:
 *   1. a node with a single chapter: that chapter;
 *   2. the exact-label table: a specific `subTopic` label names the chapter outright;
 *   3. the node's text patterns, in the order listed (each says what it catches);
 *   4. the node's default chapter.
 * scripts/chapters/audit.mjs counts how many questions reach step 4 and lists them.
 *
 * Plain TypeScript with no runtime imports, so the audit script can load this file
 * directly with Node. Chapter ids are `<nodeId>.<slug>`; the slugs must exist in
 * ./chapters.ts (the unit tests check this).
 */

/** The fields of a question that the map reads. Bank questions and database rows both fit. */
export interface ChapterQuestion {
  /** Topic-tree node (database column `nodeId`). */
  nodeId?: string | null;
  /** Topic-tree node as the bank JSON names it. Used when `nodeId` is absent. */
  node?: string | null;
  subTopic?: string | null;
  questionText?: string | null;
  questionLatex?: string | null;
}

/** How a question got its chapter. */
export type ChapterRuleKind = 'single' | 'label' | 'pattern' | 'default';

export interface ChapterPick {
  chapterId: string;
  kind: ChapterRuleKind;
  /** The one-line description of the rule that matched. */
  why: string;
}

/** A question's text, prepared once for the patterns. */
export interface Stem {
  /** Lower case, dashes and minus signs as '-', LaTeX fractions as a/b, spaces collapsed. */
  t: string;
  /** The same text before lower-casing (Roman numerals need the capitals). */
  raw: string;
  /** Number of sentences (full stops, question marks and exclamation marks that end one). */
  sentences: number;
}

interface Rule {
  to: string;
  why: string;
  when: (s: Stem) => boolean;
}

interface NodeSpec {
  /** Exact `subTopic` labels (without the "Grade N — " prefix, lower case) → chapter slug. */
  labels?: Record<string, string>;
  rules: Rule[];
  /** Slug used when nothing else matches. */
  fallback: string;
  /** Set for a node with one chapter: every question goes there. */
  single?: string;
  /** Sure-fire text templates checked before the label table (for labels that are known to be loose). */
  first?: Rule[];
}

// ── Text helpers ───────────────────────────────────────────────────────────

/** Prepare a question's text for matching. */
export function stemOf(q: ChapterQuestion): Stem {
  const text = plain(q.questionText ?? '');
  const latex = plain(q.questionLatex ?? '');
  // Many rows repeat the sum in questionLatex ("Solve: 7x - 7 = 35" + "7x - 7 = 35"): count it once.
  const squash = (v: string) => v.replace(/[\s()]+/g, '').toLowerCase();
  const raw = latex !== '' && squash(text).includes(squash(latex)) ? text : `${text} ${latex}`.trim();
  const t = raw.toLowerCase();
  const sentences = (raw.match(/[.?!](?=\s+[A-Z(₹"'0-9]|\s*$)/g) ?? []).length;
  return { t, raw, sentences };
}

/** LaTeX fractions, ×, ÷ and dashes turned into plain text; spaces collapsed. */
function plain(v: string): string {
  return v
    .replace(/\\frac\{([^{}]*)\}\{([^{}]*)\}/g, '($1)/($2)')
    .replace(/\\times/g, '×')
    .replace(/\\div/g, '÷')
    .replace(/[\u2212\u2013\u2014]/g, '-')
    .replace(/[\u00a0\s]+/g, ' ')
    .trim();
}

/** The label without its "Grade N — " prefix, lower case and trimmed. */
export function labelKey(subTopic: string | null | undefined): string {
  return (subTopic ?? '')
    .replace(/^\s*grade\s*\d+\s*[\u2014\u2013-]\s*/i, '')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

const re = (pattern: RegExp) => (s: Stem) => pattern.test(s.t);
const rule = (to: string, why: string, when: RegExp | ((s: Stem) => boolean)): Rule => ({
  to,
  why,
  when: when instanceof RegExp ? re(when) : when,
});

/** A story: at least two sentences and more than about a line and a half of text. */
const isStory = (s: Stem, minLength = 110) => s.sentences >= 2 && s.t.length > minLength;

/** Money, measures or people that mark an everyday story. */
const STORY_WORDS =
  /₹|\brs\.?\s?\d|rupees|\bkg\b|litres?|\bml\b|metres?|shop|stall|mela|fair\b|bought|buys|sells?\b|sold|spent|saved|class\b|students|children|friends?|team\b|cricket|diwali|holi|pongal|tank|basket|box(es)?\b|bags?\b/;

/** A letter used as an unknown: next to a digit, a bracket or an operator. */
const VAR_TERM = /(\d\s*[a-z](?![a-z])|(?<![a-z'])[a-z]\s*[-+*/×÷)²]|[-+*/×÷(]\s*[a-z](?![a-z])|(?<![a-z'])[a-z](?![a-z'])\s*$|^\s*[a-z](?![a-z']))/;

/** Text around each '=' sign, cut at words and marks that end the equation. */
function equationSides(t: string): Array<[string, string]> {
  const out: Array<[string, string]> = [];
  const cutLeft = /.*(?:[:?;,]|\b(?:in|if|then|when|equation|solve|find|that|is|of|and)\b)/;
  const cutRight = /(?:[?;,]|\.(?!\d)|\b(?:then|find|and|what|where|which|for|so)\b).*/;
  for (let i = t.indexOf('='); i !== -1; i = t.indexOf('=', i + 1)) {
    const left = t.slice(Math.max(0, i - 40), i).replace(cutLeft, '');
    const right = t.slice(i + 1, i + 41).replace(cutRight, '');
    out.push([left, right]);
  }
  return out;
}

/** The unknown appears on both sides of one '=' (5x + 7 = 3x + 17). */
function letterBothSides(s: Stem): boolean {
  // The same letter on each side: "6a - 32 = 2a" yes, "q = p + 3" no (that is a formula).
  const letters = (side: string) => new Set(side.match(/(?<![a-z'])[a-z](?![a-z'])/g) ?? []);
  return equationSides(s.t).some(([l, r]) => {
    if (!VAR_TERM.test(l) || !VAR_TERM.test(r)) return false;
    const right = letters(r);
    return Array.from(letters(l)).some((v) => right.has(v));
  });
}

/** Distinct letters used as unknowns in the text's equations (a = b × c has three). */
function unknownsIn(s: Stem): number {
  const found = new Set<string>();
  for (const [l, r] of equationSides(s.t)) {
    for (const side of [l, r]) {
      const m = side.match(/(?<![a-z'])[a-z](?![a-z'])/g) ?? [];
      for (const v of m) if (v !== 'a' || /\d\s*a|a\s*[-+=*/]/.test(side)) found.add(v);
    }
  }
  return found.size;
}

/** A fraction a/b, written with digits or LaTeX. */
const FRACTION = /\d+\s*\/\s*\d+|\(\d+\)\/\(\d+\)/;
/** Two fractions joined by + or - (a sum or difference of fractions). */
const FRACTION_PLUS_MINUS = /(\d+\s*\/\s*\d+|\d)\s*[-+]\s*(\d+\s*)?\d*\s*\/\s*\d+|\d+\s*\/\s*\d+\s*[-+]|[□?★]\s*[-+]\s*\d+\s*\/\s*\d|\b[a-z]\s*\/\s*\d+\s*[-+]\s*[a-z]\s*\/\s*\d/;
/** Shared comparing words. */
const COMPARE_WORDS =
  /greater|greatest|smaller|smallest|larger|largest|biggest|ascending|descending|arrange|in order|order(ing)?\b|closest|compare|halfway|in the middle|lies? between|between .* and .*\?/;

// ── Shared rule sets (used by more than one node) ───────────────────────────

/** Fractions, Grades 4 and 5 (multiplying fractions is too rare in the bank for its own chapter). */
function fractionRules(): Rule[] {
  const rules: Rule[] = [
    rule('of', '"What is 3/4 of 36?" and "gives 1/6 of them to a friend"', /what is \d+\s*\/\s*\d+ of \d|\d+\s*\/\s*\d+ of (them|\d)|gives (away )?\d+\s*\/\s*\d+ of/),
    rule('of', '"Four-ninths of a number is 24": a fraction of an unknown number', /(fifths?|thirds?|quarters?|ninths?|halves|half|sevenths?|eighths?|sixths?|tenths?|\d+\s*\/\s*\d+) of (a|the same|that|this) number/),
    rule('basics', '"what fraction of the beads…", or a fraction from its numerator and denominator', /what fraction of (the|all|his|her|its)\b|numerator and denominator|its (numerator|denominator)\b/),
    rule('compare', 'comparing words: greater, smallest, arrange, closest, between …', COMPARE_WORDS),
    rule('compare', 'an inequality sign between fractions', /\d\s*\/\s*\d+\s*[<>]|[<>]\s*\d+\s*\/\s*\d/),
    rule('of', 'a fraction times a number or a fraction, with no story around it', (s) => !isStory(s) && FRACTION.test(s.t) && /[×]|product|multipl/.test(s.t)),
  ];
  rules.push(
    rule('addsub', 'a sum or difference of fractions with no story around it', (s) => !isStory(s, 140) && (FRACTION_PLUS_MINUS.test(s.t) || /\badd(ed)?\b|subtract|plus|minus|sum of/.test(s.t)) && FRACTION.test(s.t)),
    rule('basics', 'equivalent, simplest form, mixed numbers, missing ?/35, number line, figures', /equivalent|lowest (form|terms)|simplest form|simplify \d+\s*\/\s*\d+$|reduce|mixed (number|fraction)|improper|\?\s*\/\s*\d|\/\s*\?|□\s*\/|\/\s*□|★\s*\/|numerator|denominator|figure|shaded|number line|like fractions|unit fraction|reciprocal|written as a fraction|as a fraction|what fraction|what portion|fraction of (a|the) (day|hour|year)/),
    rule('word', 'an everyday story: money, measures, people or several steps', (s) => isStory(s, 70) || STORY_WORDS.test(s.t)),
  );
  return rules;
}

/** Angles, Grades 4 and 5. */
const ANGLE_RULES: Rule[] = [
  rule('clock', 'clock hands, directions and turns', /clock|hour hand|minute hand|o'clock|\bhands\b|facing|north|south|east|west|turns?\b|turned|direction|spokes|robot|lighthouse|quarter turn|three-quarter/),
  rule('compsupp', 'complementary or supplementary angles', /complement|supplement/),
  rule('types', 'naming angles: acute, obtuse, reflex, right, straight; points and lines', /\bacute\b|obtuse|reflex|right angle measures|is called|are called|called a|what type|what kind|kind of angle|type of angle|end points?|lines can pass|collinear|instrument|protractor|angle of 180° is|angle (measuring|of) \d+° is an?\b/),
  rule('lines', 'crossing lines, straight lines, parallel lines, rays and angles at a point', /straight line|cross|vertically opposite|parallel|\bray\b|rays|linear pair|at a point|meet at|intersect|point o\b|full turn|whole turn|adjacent/),
];

/** Algebraic expressions, Grades 4 and 5. */
const ALGEBRA_RULES: Rule[] = [
  rule('substitute', '"If x = 5, find …": putting numbers in place of letters', /\b(if|when|for|take)\s+'?[a-z]'?\s*=\s*-?\d|\b[a-z]\s*=\s*-?\d+\s*(,|and|&)\s*[a-z]\s*=|values? of x = |think of (a|the) number|\bif [a-z]\s*=\s*\d*[a-z]|if \d+[a-z]\s*[-+]\s*\d*[a-z]?\s*=|if [a-z]\/[a-z]\s*=|if [a-z]\s*-\s*[a-z]\s*=|the value of 3x \+ 2 is/),
  rule('simplify', 'simplify, add or subtract expressions, collect like terms', /^simplify|simplify:|\bsum of (the )?(expression|:)|what is the sum of|^add|\badd:|subtract \(|quotient|divides? \d|divided by \d*[a-z]|like terms|unlike terms|solve: \(|\d[a-z]\s*\+\s*\d+\s*\+\s*\d+[a-z]/),
  rule('writing', 'turning words or a story into an expression', (s) => isStory(s, 80) || /which (equation|expression)|expression (for|shows|gives|represents|can|would)|represent|in terms of|nth|years? (old|ago|hence)|more than|less than|times|difference of|successor|square of [a-z]|perimeter|side of|costs?|₹|rupee|notes|pages|metres|kg|even number|odd number|multiple/.test(s.t)),
];

/** Equations, shared parts. */
const EQ_STORY = rule('word', 'a story, ages, consecutive numbers or "a number" in words', (s) => isStory(s, 90) || /\bages?\b|years (old|older|younger)|consecutive|sum of (two|three|\d) (numbers|natural|odd|even)|\ba number\b|number (when|is)|the number\b|balance|pan|legs|wheels|marbles|stickers|toffees|money|₹|rs\.?\s?\d|cost|pens?|pencils|mangoes|shells|points|perimeter|breadth/.test(s.t));
const EQ_BOTH = rule('both', 'the unknown on both sides of "=", or a number times a bracket', (s) => letterBothSides(s) || /\d\s*\(\s*\d*\s*[a-z]/.test(s.t));
/** The generated drill "Solve: 7x - 4 = 38" / "Find the value of x: 3x + 9 = 54": one letter, one side, whole numbers. */
const EQ_DRILL = rule('solve', 'the plain drill "Solve: 7x - 4 = 38", whatever its label says', /^(solve|find the value of x):\s*\d*x\s*[-+]\s*\d+\s*=\s*\d+\.?$/);
const EQ_SOLVE = rule('solve', 'one equation in one letter: solve, find x, "x = ?"', /=|solve|find the value|find [a-z]\b/);

// ── The map ────────────────────────────────────────────────────────────────

const SPECS: Record<string, NodeSpec> = {
  // ── Grade 5 ──────────────────────────────────────────────────────────────
  gr5_placevalue: {
    labels: {
      'place value relationships': 'placevalue',
      'place value and number system': 'placevalue',
      'place value and face value': 'placevalue',
      'place value concepts': 'placevalue',
      'place value differences': 'placevalue',
      'comparing place values': 'placevalue',
      'place value and forming numbers': 'forming',
      'place value and digit manipulation': 'placevalue',
      'place value in squares': 'placevalue',
    },
    rules: [
      rule('placevalue', 'place value, face value, a named place, lakhs and crores', /place value|face value|\bplaces?\b|lakh|crore|how many tens|tens form|ten-thousands|interchanged|swapped/),
      rule('digits', 'digit sums, rounding, Roman numerals, palindromes, writing a digit many times', /digit sum|sum of (its|the|all its) digits|digits (add|whose|that add)|round|roman|palindrome|how many times|reads the same|page|i am a|how many \d-digit|how many (whole|odd|even) numbers|statements? is true|digits? (is|are) 0|product is/),
      rule('forming', 'forming numbers from digits; greatest and smallest n-digit numbers', /form(ed)?\b|using (the )?digits|using (each|all)|rearrange|only once|(greatest|smallest|largest|biggest) (\d|one|two|three|four|five|six|non)/),
      rule('oddeven', 'odd, even, consecutive and prime numbers', /\bodd\b|\beven\b|consecutive|prime|divisible|factors?|multiple/),
      rule('forming', 'adding or subtracting 1 to the greatest or smallest number', /digited|greatest|smallest|largest/),
    ],
    fallback: 'placevalue',
  },
  gr5_operations1: {
    labels: {
      'cryptarithmetic addition': 'puzzles',
      'addition and subtraction (cryptarithmetic subtraction)': 'puzzles',
      'addition carry concepts': 'puzzles',
      'addition and subtraction (combined operations)': 'calc',
      'addition and subtraction (simultaneous conditions)': 'word',
    },
    rules: [
      rule('puzzles', 'missing digits, letters for digits, copying mistakes', /\*|✻|□|\bletters?\b|stands? for a digit|replace|by mistake|instead of|copied|wrote|carry|find the digits|value of p \+ q|each used once|exactly once|page numbers|facing pages|tickets numbered/),
      rule('word', 'a story with money, runs, people or ages', (s) => isStory(s) || STORY_WORDS.test(s.t) || /\bages?\b|years|runs|tickets|donation|stickers|apples|oranges|boys|girls|ground|have .* together/.test(s.t)),
      rule('calc', 'a sum or difference to work out, numbers in words', /\badd|subtract|sum|difference|crore|lakh|thousand|\d\s*[-+]\s*\d|value of/),
    ],
    fallback: 'calc',
  },
  gr5_operations2: {
    first: [rule('remainders', '"multiplied by 35 instead of 53": a mistake to put right', /instead of/)],
    labels: {
      'multiplication and division (product digit analysis)': 'puzzles',
      'cryptarithmetic multiplication': 'puzzles',
      'multiplication and division (division with remainder)': 'remainders',
      'multiplication and division (division error correction)': 'remainders',
      'multiplication and division (finding the divisor)': 'remainders',
      'multiplication and division (operation error correction)': 'remainders',
      'multiplication and division (remainder arithmetic)': 'remainders',
      'multiplication word problem': 'word',
      'multiplication and division (replacement word problem)': 'word',
      'multiplication with a count': 'word',
      'multiplication and conversion': 'word',
      'multiplication and division (division relationship)': 'calc',
      'multiplication and division (product properties)': 'calc',
      'multiplication and division (finding missing factor)': 'calc',
      'multiplication and division (difference of products)': 'calc',
    },
    rules: [
      rule('puzzles', 'digits hidden behind symbols or letters', /♣|✻|\*\*|asterisk|each (distinct )?letter|proper digits/),
      rule('remainders', 'quotient, remainder, divisor, or dividing by the wrong number', /remainder|quotient|divisor|instead of/),
      rule('word', 'a story: boxes, trays, shops, factories, money', (s) => isStory(s) || STORY_WORDS.test(s.t) || /factory|unit|employs|men\b|dealer|salary|income|production|trays?|crates|rows|eggs|weeks|days|fare|dozen|notes|wire|basket/.test(s.t)),
      rule('calc', 'a product or quotient to work out', /multipl|divide|product|\d\s*[×÷*/x]\s*\d|fifteens|value of/),
    ],
    fallback: 'calc',
  },
  gr5_divisibility: {
    labels: {
      'divisibility': 'rules',
      'divisibility by 3': 'rules',
      'divisibility by 5': 'rules',
      'divisibility by 7': 'rules',
      'divisibility by 9': 'rules',
      'divisibility by 10': 'rules',
      'divisibility by 11': 'rules',
      'divisibility by 18': 'rules',
      'divisibility (number theory)': 'rules',
      'divisibility (prime number properties)': 'primes',
      'divisibility (prime digits)': 'primes',
      'primes and divisibility': 'primes',
    },
    rules: [
      rule('primes', 'prime numbers and factors', /prime|factors?\b/),
      rule('rules', 'divisible by, multiples, remainders and missing digits', /divisib|divided|multiple|remainder|[a-z]\d*[a-z]?\d*\s+is divisible|4p27q|4p8|digit/),
      rule('primes', 'sharing into equal groups (factors)', /equal|groups?|plates|bags|rows|teams/),
    ],
    fallback: 'primes',
  },
  gr5_integers: {
    rules: [
      rule('numberline', 'number line, below zero, opposites, which is greater or colder', /number line|greatest|smallest|coldest|warmest|opposite|below zero|how is this|written|floor|left of|right of|closer|which of these|always the greatest|true/),
      rule('calc', 'working out sums and changes: games, scores, temperatures, profit and loss', /work out|game|score|points|profit|loss|temperature|product|sum|multipl|depth|deep|metres|level|rose|fell|drops?|risen/),
    ],
    fallback: 'calc',
  },
  gr5_bodmas: {
    labels: {
      'bodmas brackets': 'signs',
      'bodmas evaluation': 'simplify',
      'bodmas comparison': 'simplify',
      'bodmas nested': 'brackets',
      'bodmas vinculum': 'brackets',
      'bodmas with fractions': 'simplify',
    },
    rules: [
      rule('signs', 'choose the signs, brackets or missing number that make it true', /insert|which (set of )?signs?|signs? of operation|sign is|□|\[box\]|_{2,}|where should|brackets? (is|are) put|one pair of brackets|bracket .* (put|placed|inserted)|which number (must|goes|should)|replace the (blank|box)|in the (three )?boxes|each box|which sequence of operations|putting brackets/),
      rule('word', 'a story turned into one calculation', (s) => isStory(s) || STORY_WORDS.test(s.t) || /runs|coach|scorer|formula/.test(s.t)),
      rule('brackets', 'square, curly or nested brackets, or a bar', /[[{]|bar\(|\(\s*[^()]*\([^()]*\)/),
      rule('simplify', 'an expression to simplify with the order of operations', /simplify|solve|evaluate|work out|value|correct|expression|statements?|=\s*\?|\d\s*[-+×÷*/]\s*\d/),
    ],
    fallback: 'simplify',
  },
  gr5_squares: {
    labels: {
      'squares and primes': 'squares',
      'making a perfect square': 'making',
      'prime factorization for squares': 'making',
      'square number digit frequency': 'squares',
      'identifying perfect squares': 'squares',
      'squares and division': 'squares',
      'squares of primes': 'squares',
      'sum of squares': 'squares',
      'division and squares': 'squares',
      'difference of squares': 'squares',
      'substitution with squares': 'squares',
      'squares and square roots (pythagorean relationship)': 'roots',
      'consecutive numbers and squares': 'squares',
      'products and squares': 'making',
      'identifying non-squares': 'squares',
      'how many square numbers': 'squares',
      'how many even squares': 'squares',
      'how many between squares': 'squares',
      'perfect square application': 'word',
      'perfect square remainder': 'word',
      'square numbers in word problems': 'word',
      'perfect squares': 'squares',
    },
    rules: [
      rule('making', 'the number to add, take away, multiply or divide by to make a perfect square', /(least|smallest|what|which) (smallest )?(number )?(should|must|that should|that can|that must|can)? ?(be )?(added|subtracted|multiplied|divided)|should (be )?(added|subtracted)|to (make|get) (it |the [a-z ]+ )?a (perfect )?square|so that the (sum|result|resulting number) is a (perfect )?square|97 added/),
      rule('word', 'squares in rows, tiles, formations and stories', (s) => isStory(s, 140) || /\brows?\b|columns?|formation|tiles?|rangoli|arrange|tray|grid|garden|courtyard|soldiers|students|players|each (row|room|box|temple)|as many|photo|coins|frames?|balloons/.test(s.t)),
      rule('roots', 'square roots', /root|√|sqrt/),
      rule('squares', 'square numbers, perfect squares, n²', /square|²|\^2/),
    ],
    fallback: 'squares',
  },
  gr5_hcflcm: {
    labels: {
      'hcf': 'hcf',
      'lcm (hcf and lcm)': 'lcm',
      'hcf unknown digit': 'hcf',
      'hcf + lcm': 'together',
      'lcm − hcf': 'together',
      'lcm - hcf': 'together',
      'lcm/hcf': 'together',
      'hcf remainders': 'word',
      'hcf and lcm (lcm remainders)': 'word',
      'product=hcf×lcm': 'together',
      'hcf and lcm (finding number)': 'together',
      'hcf/product': 'together',
      'hcf/lcm pairs': 'together',
    },
    rules: [
      rule('word', 'a story: ribbons, tiles, gift bags, bells', (s) => isStory(s, 130)),
      rule('together', 'HCF and LCM used together (product, sum, difference, the other number)', /(hcf|h\.c\.f|gcd).*(lcm|l\.c\.m)|(lcm|l\.c\.m).*(hcf|h\.c\.f|gcd)|product of two numbers/),
      rule('word', 'remainders, bells, "divisible by both", largest number which divides', /remainder|bells?|beep|bark|divisible by|every \d+ minutes|ribbon|tile|bags|boxes|rows|equal|which divides|which when divided/),
      rule('hcf', 'the HCF of given numbers', /hcf|h\.c\.f|gcd|highest common|greatest common/),
      rule('lcm', 'the LCM of given numbers', /lcm|l\.c\.m|least common|lowest common/),
    ],
    fallback: 'word',
  },
  gr5_algebra: {
    labels: {
      'place value algebra': 'substitute',
      'algebraic reasoning': 'writing',
    },
    rules: ALGEBRA_RULES,
    fallback: 'writing',
  },
  gr5_equations: {
    first: [EQ_DRILL],
    labels: {
      'equations+geometry': 'word',
      'fraction equations': 'both',
      'equation verification': 'solve',
      'simultaneous equations': 'formulas',
      'solving fraction equations': 'both',
      'equations (substitution)': 'formulas',
      'equations (multi-variable)': 'formulas',
      'equations (rearrangement)': 'formulas',
      'equations (system)': 'formulas',
    },
    rules: [
      EQ_STORY,
      rule('formulas', 'two or more letters, a formula, or "if 2x + 1 = 8, then 4x + 1 = ?"', (s) => unknownsIn(s) >= 2 || /formula|then (what (would|will) be )?(the value of )?\(?\d*\s*[a-z]\s*[-+]|then \d+[a-z]\s*=|find the value of (\d+[a-z]|\(\s*[a-z]\s*[-+])|find the value of \d+x|\bthen [a-z]\s*[-+]\s*\d|then \d[a-z]/.test(s.t)),
      rule('both', 'an equation with a fraction in it (shares the trickier chapter)', (s) => /[a-z)]\s*\/\s*[a-z0-9(]|\d\s*\/\s*[a-z(]/.test(s.t) && /=/.test(s.t)),
      EQ_BOTH,
      EQ_SOLVE,
    ],
    fallback: 'solve',
  },
  gr5_fractions: {
    labels: {
      'comparing fractions': 'compare',
      'adding fractions': 'addsub',
      'equivalent fractions': 'basics',
      'missing number in fractions': 'addsub',
      'fractions in time': 'word',
      'fractions of capacity': 'word',
      'fractions word problem': 'word',
      'reading fractions from figures': 'basics',
      'converting improper fractions': 'basics',
      'simplifying fractions': 'basics',
      'fractions with a count': 'basics',
      'fractions on a number line': 'basics',
      'fractions with equal numerators': 'compare',
      'ordering fractions': 'compare',
      'fraction comparison': 'compare',
      'fraction addition': 'addsub',
      'basic fraction addition': 'addsub',
      'like fractions': 'addsub',
      'fraction multiplication': 'of',
      'fraction arithmetic': 'addsub',
      'fractions of a number': 'of',
      'fractions of money': 'word',
      'multi-step fractions': 'word',
      'multi-step fraction word problem': 'word',
    },
    rules: fractionRules(),
    fallback: 'word',
  },
  gr5_decimals: {
    rules: [
      rule('basics', 'place value, comparing, ordering, writing a time or count as a decimal', /place value|hundredths|tenths place|\bdigit\b|greatest|smallest|arrange|descending|ascending|written as a decimal|decimal fraction (represents|cannot)|decimals? represents|what decimal|as a decimal|dozen|how many numbers|left out the decimal point|seven tenths/),
      rule('word', 'money and measures in a story', (s) => isStory(s, 80) || STORY_WORDS.test(s.t) || /seconds|overs|runs|train|journey/.test(s.t)),
      rule('calc', 'a decimal sum to work out, or a product from a given one', /\d\s*[-+×÷*/]\s*\d|given that|product|divid|multipl|sum of|difference/),
    ],
    fallback: 'calc',
  },
  gr5_sequences: {
    labels: {
      'sum of sequences': 'sum',
      'average and sequences': 'sum',
      'average of odd sequences': 'sum',
      'prime sequence': 'next',
    },
    rules: [
      rule('word', 'a pattern in a story: rows of diyas, savings, innings', (s) => isStory(s, 100) && /row|day|saves|saving|piggy|innings|match|over|layer|ring|week|monday|stack/.test(s.t)),
      rule('nth', 'a far-away term: the 20th term, the 75th number, how many terms', (s) => /\b\d+(st|nd|rd|th) (term|number)|(tenth|twelfth|ninth) term|how many terms|can appear|term 't'|units digit of the \d+/.test(s.t) && !/sum of (the )?(first|all)/.test(s.t)),
      rule('sum', 'adding up a sequence: sum of the first n numbers, a series total', /\bsum\b|add up|total|value of 100 - 99|\d+ - \d+ \+ \d+ - \d+/),
      rule('next', 'next number, missing term, odd one out', /next|missing|fill|blank|\*|odd man|does not (fit|belong)|place of|comes|\?|box|series|sequence/),
    ],
    fallback: 'next',
  },
  gr5_variation: {
    labels: {
      'unitary method (ratio and proportion)': 'unitary',
      'ratio and proportion (rate problems)': 'unitary',
      'ratio and proportion (proportion)': 'unitary',
      'ratio and proportion (wage calculation)': 'unitary',
      'ratio problems': 'ratio',
    },
    rules: [
      rule('changing', 'mixtures, or a ratio that changes into a new one (two ratios, or gives/joins/years with no total to share)', (s) => {
        if (!/ratio|\d\s*:\s*\d/.test(s.t)) return false;
        if (/mixture|mixed|mixing|must be added/.test(s.t)) return true;
        const change = /\b(after|then|later|now|becomes?|will be|joins?|leave|leaves|move|added|adds|in \d+ years|years' time|spent|each of them|gives ₹\d+|gives \d+ of)\b/.test(s.t);
        const ratios = (s.t.match(/\d+\s*:\s*\d+/g) ?? []).length;
        return change && (ratios >= 2 || !/divide|split|share|distribut|together|total|in all/.test(s.t));
      }),
      rule('share', 'dividing, splitting or sharing an amount (or an investment) in a ratio', /divide|split|share|distribut|invest/),
      rule('ratio', 'a missing term or simplest form: 5 : 3 = 20 : x', /\d+\s*:\s*\d+\s*=\s*\d*\s*:?|simplest form|ratio of .* to .* is|ratio of the children|share to|savings/),
      rule('share', 'dividing an amount in a given ratio', /divide|share|ratio/),
      rule('unitary', 'find one, then many: costs, work, rates', /cost|men|days|hours|workers|litres|km|rate|per|each|dozen|gross|how many|how much|wage|paid|rice|toys|jugs|buckets|words|charges/),
    ],
    fallback: 'unitary',
  },
  gr5_percentage: {
    rules: [
      rule('profit', 'profit, loss, discount, selling price', /profit|loss|discount|selling price|\bsale\b|marked price|cost price|sold for|sells it|sold it|tax|offer|marked/),
      rule('money', 'shopping sums with no per cent: total cost, change, cost of one', (s) => !/%|per ?cent/.test(s.t) && /change|total cost|cost of one|each|pays|cost/.test(s.t)),
      rule('word', 'per cents in several steps: spent, then of the rest', (s) => /%|per ?cent/.test(s.t) && (isStory(s, 120) || /remaining|the rest|left|then|raised|reduced|increase|decrease|interest/.test(s.t))),
      rule('of', 'percentage of a number, or what per cent one is of another', /%|per ?cent/),
    ],
    fallback: 'word',
  },
  gr5_profitloss: {
    rules: [
      rule('percent', 'profit or loss as a percentage', /%|per ?cent/),
      rule('basics', 'cost price, selling price, profit or loss in rupees', /profit|loss|cost|sold|sell|bought|buy|gain/),
    ],
    fallback: 'basics',
  },
  gr5_interest: {
    rules: [
      rule('word', 'a deposit or loan story, or two banks and parts', (s) => s.sentences >= 3 || /two (different )?banks|bank a|split|two parts|both received|each as/.test(s.t)),
      rule('missing', 'working backwards: the rate, the time or the sum', /what (sum|principal|rate|amount will you)|how many years|in (what|how much) time|find the rate|what is the rate|rate of interest per|rate of interest\?|what principal|double|become .* times|four times|what will be the principal|was the principal/),
      rule('find', 'the interest, or the amount after some years', /interest|amount/),
    ],
    fallback: 'find',
  },
  gr5_speed: {
    rules: [
      rule('units', 'changing between km/h and m/s, trains passing a pole', /m\/s|m\/sec|metres per second|speed in (km|m)|\d+ m(etres)? long|passes? a (pole|man)|crosses? a pole|in km\/hr? is|feet|miles/),
      rule('journeys', 'journeys with several parts, return trips, boats, average speed', (s) => s.sentences >= 3 || /average speed|return|back|boat|stream|meet|towards each other|opposite|first .* then|rounds|departs|leaves .* reaches|takes a total/.test(s.t)),
      rule('basics', 'speed, distance or time from the other two', /speed|km\/h|distance|how (far|long)|time|travels|covers|cycles|walks/),
    ],
    fallback: 'basics',
  },
  gr5_angles: {
    rules: ANGLE_RULES,
    fallback: 'lines',
  },
  gr5_triangles: {
    rules: [],
    fallback: 'all',
    single: 'all',
  },
  gr5_area: {
    labels: {},
    rules: [
      rule('perimeter', '"the perimeter of an isosceles triangle is 26 cm …" with no story and no area', (s) => /^the perimeter of an? (isosceles |equilateral |scalene |regular )?(triangle|square|rectangle|hexagon|pentagon)/.test(s.t) && !/area/.test(s.t) && !STORY_WORDS.test(s.t)),
      rule('word', 'tiles, floors, walls, paint, paths, costs and other stories', (s) => isStory(s, 120) || /tiles?|floor|wall|paint|carpet|cost|₹|rs\.|path|garden|rangoli|grass|levelling|wire|tablecloth|card|courtyard|room|hall|field|plot|playground|kite|frame|bracket|stand/.test(s.t)),
      rule('triangle', 'area of a triangle, or a circle', /triangle .*area|area of (a |an |the )?(right-angled |isosceles(s)? )?triangle|area .* triangle|circle|circumference/),
      rule('area', 'area of rectangles and squares', /area|sq\.|cm²|square (cm|metre)/),
      rule('perimeter', 'perimeter, or a side from the perimeter', /perimeter|side/),
    ],
    fallback: 'perimeter',
  },
  gr5_counting: {
    labels: {
      'counting and number formation (forming numbers)': 'digits',
      'counting and forming numbers': 'digits',
      'counting multiples': 'howmany',
      'counting digits': 'digits',
      'counting numbers': 'howmany',
    },
    rules: [
      rule('digits', 'digits used for page numbers; numbers formed from given digits', /digits? (are )?used|digits? used|form(ed)?\b|using (the|each|all)|digit .*middle|successor of the greatest|how many times is the digit/),
      rule('howmany', 'how many numbers in a range, odd, even or multiples', /how many/),
    ],
    fallback: 'howmany',
  },
  gr5_measurement: {
    rules: [
      rule('convert', 'converting between units', /^convert|express .* in|how many (cm|m|mm|g|kg|ml|litres) (are|is|make)/),
      rule('puzzles', 'clocks, calendars, cutting and other length or time puzzles', /clock|watch|bus|plane|calendar|camp|candle|saws?|cuts?|posts?|strips?|steps|model|sheet|card|pile|machine|garden/),
      rule('massvolume', 'bags, weights, bottles and glasses', /bags? of|weigh|kg|litres?|\bml\b|glasses|bottle|bucket|drum|tank|jug|juice|syrup/),
    ],
    fallback: 'puzzles',
  },
  gr5_mixed: {
    labels: {
      'mixed problem solving (age problems)': 'ages',
      'mixed problem solving (average)': 'average',
      'mixed problem solving (even and odd number patterns)': 'numbers',
      'mixed problem solving (even/odd number properties)': 'numbers',
      'mixed problem solving (even/odd number patterns)': 'numbers',
      'mixed problem solving (odd/even number properties)': 'numbers',
      'mixed problem solving (odd/even combinations)': 'numbers',
      'mixed problem solving (number properties)': 'numbers',
      'mixed problem solving (consecutive even number sums)': 'numbers',
      'mixed problem solving (sum of consecutive numbers)': 'numbers',
      'mixed problem solving (consecutive odd numbers)': 'numbers',
      'mixed problem solving (consecutive multiples)': 'numbers',
      'mixed problem solving (sum of odd numbers)': 'numbers',
      'mixed problem solving (units digit patterns)': 'numbers',
      'mixed problem solving (remainder problems)': 'numbers',
      'mixed problem solving (error correction in accounts)': 'puzzles',
      'mixed problem solving (sets and venn diagrams)': 'puzzles',
      'mixed problem solving (combinations)': 'puzzles',
      'mixed problem solving (equal distribution)': 'puzzles',
      'mixed problem solving (position problems)': 'puzzles',
      'mixed problem solving (logical reasoning)': 'puzzles',
      'mixed problem solving (doubling/exponential growth)': 'puzzles',
      'mixed problem solving (unit conversion chain)': 'puzzles',
      'mixed problem solving (division word problem)': 'puzzles',
      'mixed problem solving (cost problems)': 'puzzles',
    },
    rules: [
      rule('ages', 'ages now, years ago and years later', /\bages?\b|years? old|years (ago|hence)|born|celebrat/),
      rule('average', 'averages', /average|mean/),
      rule('numbers', 'odd, even and consecutive numbers, units digits', /\bodd\b|\beven\b|consecutive|multiple of|units (place|digit)|natural numbers|whole numbers/),
      rule('puzzles', 'everyday puzzles: queues, handshakes, votes, accounts, money', /queue|step|handshake|shook|chess|tournament|votes?|election|account|students|class|cost|notes|stamps|medals|amoeba|cups|jug|saved|sweets/),
    ],
    fallback: 'puzzles',
  },

  // ── Grade 4 ──────────────────────────────────────────────────────────────
  gr4_numbers: {
    rules: [
      rule('roman', 'Roman numerals', (s) => /roman/.test(s.t) || /\b[MDCLXVI]{2,}\b/.test(s.raw)),
      rule('placevalue', '"the place value of 9 is how many times the place value of 5"', /place value .* how many times/),
      rule('digits', 'digit sums, odd and even counts, writing a digit many times, palindromes', /digit sum|digits (add|that add)|sum of (its|the) digits|how many (odd|even) numbers|how many times|palindrome|reads the same|digits .* print|even integer|swapping its digits|added to the number made/),
      rule('placevalue', 'place value, reading and writing numbers, Indian system, lakhs and crores', /place value|face value|in words|in figures|expanded|indian system|international|lakh|crore|how many (zeros|digits)|is read|written|notes|\bplace\b|interchanged|replaced by/),
      rule('forming', 'forming numbers; greatest, smallest; rounding; before and after; comparing', /form|using (the )?digits|greatest|smallest|largest|round|nearest|estimate|successor|predecessor|ascending|descending|arrange|just before|lies between|___|digits/),
    ],
    fallback: 'forming',
  },
  gr4_factors: {
    rules: [
      rule('word', 'a story: bells, buses, rows, boxes, ribbons, dice', (s) => isStory(s, 90) || /bells?|buses|blink|lights|rows|boxes|garlands|marbles|sweets|staircase|steps|ribbon|wall panel|packed|apples|children|class|flower|dice|roll number|typist/.test(s.t)),
      rule('hcflcm', 'HCF and LCM', /hcf|h\.c\.f|lcm|l\.c\.m|gcd|common factor|common multiples?|co-?prime|divides both/),
      rule('divisibility', 'divisibility tests and missing digits', /divisib|divided|divide exactly|multiple of 1[12]|added to the product|subtracted from/),
      rule('factors', 'factors, multiples, primes and composites', /factor|multiple|prime|composite|perfect number|square/),
    ],
    fallback: 'factors',
  },
  gr4_fractions: {
    rules: fractionRules(),
    fallback: 'word',
  },
  gr4_operations: {
    rules: [
      rule('signs', 'choose the sign or bracket that makes it true', /insert|\bsign\b|signs|bracket|□|_{2,}|which comparison|compare:/),
      rule('basic', 'number patterns and the rules of numbers: "if 12 × 12 = 144 … 14 × 14?", "35 × 12 = 35 × 10 + 35 × ?"', /^if \d+ [×x] \d+ = \d+|\d+ × \d+ = \d+ × \d+ [-+] \d+ × \?/),
      rule('word', 'a story: shopping, dozens and gross, sharing', (s) => isStory(s, 80) || STORY_WORDS.test(s.t) || /dozen|gross|score|cost|profit|loss|farmer|school|train|hall|bottle|pencils|laddoos|speed|seats|coaches|chocolates|earns|teacher|chairs/.test(s.t)),
      rule('bodmas', 'mixed operations to simplify in the right order', /bodmas|simplify|work out|value of|\d\s*[-+]\s*\d+\s*[×÷*/x]|[×÷*/]\s*\d+\s*[-+]|[{[]|\(\s*\d+\s*[-+]/),
      rule('basic', 'a single operation, number facts and properties', /\d\s*[-+×÷*/x]\s*\d|multipl|product|remainder|estimate|think of|divided|\?\s*=/),
    ],
    fallback: 'basic',
  },
  gr4_decimals: {
    rules: [
      rule('convert', 'fractions as decimals and back; paise and rupees', /as (a )?(decimal|fraction|mixed number)|fraction (equals|in lowest)|to a decimal|decimal fraction|paise =|= _+ paise|_+ paise|\d+\s*\+\s*\d+\s*\/\s*10|which fraction equals|written in rupees|as a decimal fraction|express/),
      rule('place', 'decimal place value, comparing and ordering, rounding', /place|\bdigit|greater|greatest|smallest|larger|order|arrange|round|halfway|between|means|how many times as large|how many (of these|numbers)/),
      rule('calc', 'a missing-number sum "□ × 100 = 3.7", or a decimal number pattern', /^[□?]\s*[-+×÷]|[-+×÷]\s*[□?]\s*=|pattern goes|next number in the pattern/),
      rule('word', 'money and measures in a story', (s) => isStory(s, 70) || STORY_WORDS.test(s.t) || /cost|ribbon|rope|wire|tailor|plant|weigh|parcels|times in seconds|depth|dollar|pencil|bill/.test(s.t)),
      rule('calc', 'a decimal sum to work out', /\d\s*[-+×÷*/]\s*\d|product|sum|difference|multipl|divid|solve/),
    ],
    fallback: 'calc',
  },
  gr4_units: {
    rules: [
      rule('dozen', 'dozens, scores, gross and reams', /dozen|score|gross|ream/),
      rule('word', 'a measuring story', (s) => isStory(s, 70)),
      rule('word', '"how many bottles / pieces / mangoes …": a one-line measuring story', /how many (such )?(bottles|mangoes|pieces|jugs|buckets|packets|tablets|bags|coins|glasses|cups|days|minutes)|juice of/),
      rule('convert', 'converting between units and comparing lengths or weights', /=|_{2,}|express|convert|equal to|decimal|how many|is that|which unit|unit|greatest|longest|in (kilo|centi|milli)?(metres|grams|litres)|\d+\s*(m|cm|mm|kg|g|l|ml|dm|hm|dam)\b/),
    ],
    fallback: 'word',
  },
  gr4_algebra: {
    rules: ALGEBRA_RULES,
    fallback: 'writing',
  },
  gr4_equations: {
    rules: [EQ_STORY, EQ_BOTH, EQ_SOLVE],
    fallback: 'solve',
  },
  gr4_puzzles: {
    rules: [
      rule('magic', 'magic squares and number grids', /magic|square of numbers|each row, column|every row|rows?,? (every )?column|array|\|\s*\d+\s*\||cross pattern/),
      rule('digits', 'hidden digits: letters, stars or boxes standing for digits; number riddles', /□|★|\*|stands? for|\bp and q\b|product of|can be the (product|difference)|digits? (add|sum|of all)|sum of digits|i am a|palindrome|number cards|\d-digit|two-digit number ending/),
      rule('logic', 'logic and picture puzzles: who is taller, races, pets, labels, heads and legs', /taller|shorter|race|finished|pet|label|box|dice|heads|legs|queue|cost|think of|picture|star|trays|🔵|question mark|a=1|a \+ b/),
    ],
    fallback: 'logic',
  },
  gr4_sequences: {
    rules: [
      rule('nth', 'a far-away term, how many terms, or a sum', /\b\d+(st|nd|rd|th) (term|number|odd|even|symbol|place)|how many terms|\bsum\b|term of|th term|which equals|how many (numbers|of its numbers)|walked a total|after how many|on which day|value of 20 - 19/),
      rule('next', 'next number, missing term, odd one out, growing patterns', /next|missing|in place of|\?|★|\*|asterisk|replace|comes|not (in|belong)|series|sequence|pattern|_{2,}|rows?/),
    ],
    fallback: 'next',
  },
  gr4_time: {
    rules: [
      rule('calendar', 'days of the week, dates, months and leap years', /day of the week|monday|tuesday|wednesday|thursday|friday|saturday|sunday|leap|january|february|march|april|\bmay\b|june|july|august|september|october|november|december|odd days|\bdate\b|days are there|calendar|weeks in|years?\b|vacation|days after/),
      rule('time', 'clocks, durations, 24-hour time, watches that gain or lose', /clock|watch|minutes?|hours?|hrs|seconds|\bam\b|\bpm\b|a\.m|p\.m|:\d\d|o'clock|half past|quarter|time|journey|film|movie|days\b|bus|train/),
    ],
    fallback: 'time',
  },
  gr4_angles: {
    rules: ANGLE_RULES,
    fallback: 'lines',
  },
  gr4_triangles: {
    rules: [
      rule('kinds', 'naming a triangle by its sides or angles', /what kind|what type|which name|describes|is called|called\b|type of triangle|kind of triangle|not a type|by its sides|can a triangle|true for every|statements? about triangles|statements? is true|axes of symmetry/),
      rule('anglesum', 'base, vertex, third or largest angle: still the angle sum', /base angles?|vertex angle|angle between the (two )?equal sides|third angle|largest angle|each (base )?angle/),
      rule('sides', 'which sides make a triangle, perimeter and area', /side|perimeter|area|base|height|\bcm\b|sticks?|straw|median|hypotenuse|longest|legs/),
      rule('anglesum', 'the three angles add up to 180°', /\bangles?\b|°/),
    ],
    fallback: 'kinds',
  },
  gr4_quads: {
    rules: [
      rule('shapes', 'the angles of a quadrilateral', /angles? of a quadrilateral/),
      rule('perimeter', '"the perimeter of a rectangle is 42 cm; find the breadth" (not shapes joined or cut)', (s) => /^the perimeter of a (rectangle|square) is \d+/.test(s.t) && !/joined|such|\bcut\b/.test(s.t)),
      rule('word', 'paths, tiles, wire shapes, cut-outs and other puzzles', (s) => isStory(s, 100) || /path|tiles?|wire|carpet|cost|₹|garden|field|fence|lace|\bcut\b|joined|strip|sheet|card|handkerchief|rounds|hall|floor|park|circles|made \d+ times|made \d+ cm|were made|divided by straight/.test(s.t)),
      rule('shapes', 'kinds of quadrilaterals, their angles, sides and symmetry', /parallelogram|rhombus|trapezium|kite|diagonals?|quadrilateral|symmetry|\bangles?\b|°|statements?|true|rectangle has:/),
      rule('area', 'area of rectangles and squares', /area|sq\.? ?(cm|m)|cm²/),
      rule('perimeter', 'perimeter of rectangles and squares', /perimeter|side|length|breadth/),
    ],
    fallback: 'perimeter',
  },
  gr4_circle: {
    rules: [
      rule('shapes', 'circles inside squares or rectangles, in rows, touching, points on a circle', /inside|in a square|in a rectangle|square sheet|\brows?\b|straight row|coins?|bangles|tins?|tray|points (are )?marked|points on|points drawn|touch|joined|chords? .* drawn|biscuits|same centre|big circle|small circle/),
      rule('measure', 'circumference and area', /circumference|area|π|\bpi\b|laps?|rotations?|wheel|semicircle|perimeter|travel|wire/),
      rule('parts', 'centre, radius, diameter and chord', /radius|radii|diameter|chord|centre|boundary|called|axes|symmetry|compass|equidistant/),
    ],
    fallback: 'parts',
  },
  gr4_data: {
    rules: [
      rule('average', 'averages', /average|share .* equally|so that .* same/),
      rule('stats', 'mean, median, mode, range and chance', /\bmean\b|median|mode|range|chance|probability|toss|\bdie\b|dice|event|pie chart|certain|impossible|frequency|rolling/),
      rule('graphs', 'pictographs, tallies, bar graphs and tables', /pictograph|tally|bar|graph|chart|table|picture|stands for|symbol|chose|favourite|marks|heights|runs in|tickets|clubs?|\blike\b|voted|present|sold/),
    ],
    fallback: 'graphs',
  },
  gr4_squares: {
    rules: [
      rule('puzzles', 'making a perfect square, square arrays and patterns', /(smallest|least|what) (perfect square|number)?.*(added|subtracted|multiplied|divided|taken away)|\brows?\b|formation|tiles|stand|plant|field|sheet|board|pattern|odd one|not belong|year|\bage\b|factors|chairs|soldiers|saplings|stamps|between \d+² and|how many (perfect )?squares|i am a|add up to 60|the squares of two numbers|can be made by adding/),
      rule('squares', 'squares and square roots', /square|²|root/),
    ],
    fallback: 'squares',
  },
  gr4_ratio: {
    rules: [
      rule('share', 'dividing an amount in a ratio', /divide|share|shared|among/),
      rule('ratio', 'ratios, simplest form, missing terms and changing ratios', /ratio|\d\s*:\s*\d/),
      rule('unitary', 'find one, then find many: costs, speeds, work', /cost|same (speed|price|rate|time)|\bkm\b|hours?|minutes|days|workers|recipe|map|mixes|tins|bell|cuts?|fare|eggs|cloth|machine/),
    ],
    fallback: 'unitary',
  },
  gr4_ages: {
    rules: [
      rule('relations', 'times as old, sums, ratios and averages of ages', /times as old|ratio|twice|thrice|half as old|one-third as old|ages (add|multiply|are written)|add up to|average|together|\bx\b|in months|multiple of|as old as|born \d+ years apart|sum=|\+/),
      rule('simple', 'ages now, years ago and years later', /years? old|\bages?\b|born|ago|after|from now|older|younger/),
    ],
    fallback: 'simple',
  },
  gr4_counting: {
    rules: [
      rule('numbers', 'forming numbers from digits', /using (the )?digits|digits \d|using each of the digits/),
      rule('arrangements', 'arrangements, games, queues, posts and shapes to count', /hand|chess|games|outfit|ways|arrange|photo|queue|line\b|from the front|from the left|posts?|fence|cuts?|knockout|tournament|flag|stripes|flavours|points|chords|segments|cards|steps|floor|bell|squares|triangles|panes|board|strip|row/),
      rule('numbers', 'how many numbers, digits or multiples', /how many|count/),
    ],
    fallback: 'numbers',
  },
};

/** Every node the map covers. */
export const CLASSIFIED_NODES: readonly string[] = Object.keys(SPECS);

/** Every chapter slug a node's rules can return (for the tests). */
export function slugsUsed(nodeId: string): string[] {
  const spec = SPECS[nodeId];
  if (!spec) return [];
  const set = new Set<string>([spec.fallback]);
  if (spec.single) set.add(spec.single);
  for (const v of Object.values(spec.labels ?? {})) set.add(v);
  for (const r of [...(spec.first ?? []), ...spec.rules]) set.add(r.to);
  return Array.from(set);
}

/**
 * The chapter of a question within the given node, with the rule that chose it.
 * Null when the node has no chapter map (other grades).
 */
export function classifyInNode(nodeId: string, q: ChapterQuestion): ChapterPick | null {
  const spec = SPECS[nodeId];
  if (!spec) return null;
  const id = (slug: string) => `${nodeId}.${slug}`;
  if (spec.single) return { chapterId: id(spec.single), kind: 'single', why: 'the topic has one chapter' };

  const s = stemOf(q);
  for (const r of spec.first ?? []) {
    if (r.when(s)) return { chapterId: id(r.to), kind: 'pattern', why: r.why };
  }

  const key = labelKey(q.subTopic);
  const byLabel = spec.labels?.[key];
  if (byLabel) return { chapterId: id(byLabel), kind: 'label', why: `label "${key}"` };

  for (const r of spec.rules) {
    if (r.when(s)) return { chapterId: id(r.to), kind: 'pattern', why: r.why };
  }
  return { chapterId: id(spec.fallback), kind: 'default', why: 'nothing more specific matched' };
}

/** The question's node: `nodeId`, else the bank's `node`, else null. */
export function ownNode(q: ChapterQuestion): string | null {
  const n = (q.nodeId ?? q.node ?? '').trim();
  return n === '' ? null : n;
}
