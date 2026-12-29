/**
 * The chapter map: the finer chapters a child can pick inside a topic (Grades 4 and 5).
 *
 * A chapter belongs to one topic-tree node (`nodeId`, as in src/data/topicTree.ts). Every
 * bank question of that node is put in exactly one of its chapters by `chapterFor`
 * (./classify.ts). Names are for children: sentence case, British spelling. `order` is the
 * order a teacher would teach them.
 *
 * Plain data, no imports: scripts/chapters/audit.mjs loads this file directly with Node.
 * A chapter id is `<nodeId>.<slug>`; the slugs are what classify.ts names.
 */

export interface Chapter {
  /** `<nodeId>.<slug>`, unique across the map. */
  id: string;
  /** The topic-tree node the chapter belongs to, e.g. 'gr5_fractions'. */
  nodeId: string;
  /** Child-facing name, sentence case. */
  name: string;
  /** One short line under the name. */
  blurb: string;
  /** 1, 2, 3 … within the node: the teaching order. */
  order: number;
}

type Row = readonly [slug: string, name: string, blurb: string];

const SPEC: Record<string, readonly Row[]> = {
  // ── Grade 5 ──────────────────────────────────────────────────────────────
  gr5_placevalue: [
    ['placevalue', 'Place value and face value', 'What each digit is worth, in lakhs, crores and more.'],
    ['forming', 'Making the greatest and smallest numbers', 'Use the given digits to build numbers.'],
    ['oddeven', 'Odd, even and prime numbers', 'Consecutive numbers, primes, factors and divisibility.'],
    ['digits', 'Digit puzzles and rounding', 'Digit sums, rounding, Roman numerals and number riddles.'],
  ],
  gr5_operations1: [
    ['calc', 'Adding and subtracting big numbers', 'Sums and differences with large numbers.'],
    ['word', 'Adding and subtracting in stories', 'Money, runs, students and ages.'],
    ['puzzles', 'Missing digits and mistakes', 'Find the hidden digit or fix a wrong sum.'],
  ],
  gr5_operations2: [
    ['calc', 'Multiplying and dividing', 'Products, quotients and quick tricks.'],
    ['remainders', 'Remainders and wrong divisors', 'Quotient, remainder and divisor puzzles.'],
    ['word', 'Multiplying and dividing in stories', 'Boxes, trays, shops and stalls.'],
    ['puzzles', 'Missing digits in products', 'Find the digits hidden behind symbols.'],
  ],
  gr5_divisibility: [
    ['rules', 'Divisibility rules', 'Test for 3, 9, 11 and more, and find missing digits.'],
    ['primes', 'Primes and factors', 'Prime numbers, factors and equal groups.'],
  ],
  gr5_integers: [
    ['numberline', 'Integers on the number line', 'Below zero, opposites and which is greater.'],
    ['calc', 'Adding and subtracting integers', 'Work out sums, games and changes in temperature.'],
  ],
  gr5_bodmas: [
    ['simplify', 'Order of operations', 'Divide and multiply before you add and subtract.'],
    ['brackets', 'Brackets inside brackets', 'Open the brackets in the right order.'],
    ['signs', 'Missing signs and brackets', 'Choose the signs or brackets that make it true.'],
    ['word', 'BODMAS in stories', 'Turn a story into one calculation.'],
  ],
  gr5_squares: [
    ['squares', 'Square numbers', 'Squares, perfect squares and their last digits.'],
    ['roots', 'Square roots', 'Find the number that was squared.'],
    ['making', 'Making a perfect square', 'What to add, take away, multiply or divide.'],
    ['word', 'Squares in rows and tiles', 'Square arrays, tiles and word problems.'],
  ],
  gr5_hcflcm: [
    ['hcf', 'Finding the HCF', 'The highest common factor of two or three numbers.'],
    ['lcm', 'Finding the LCM', 'The lowest common multiple of two or three numbers.'],
    ['together', 'HCF and LCM together', 'HCF × LCM, sums and differences, the other number.'],
    ['word', 'HCF and LCM in stories', 'Ribbons, bells, gift bags and remainders.'],
  ],
  gr5_algebra: [
    ['substitute', 'Finding the value of an expression', 'Put the numbers in place of the letters.'],
    ['simplify', 'Simplifying expressions', 'Collect like terms and add expressions.'],
    ['writing', 'Writing expressions', 'Turn words and stories into algebra.'],
  ],
  gr5_equations: [
    ['solve', 'Solving simple equations', 'Find the letter: 2x + 14 = 40.'],
    ['both', 'Trickier equations', 'Brackets, fractions and the letter on both sides.'],
    ['formulas', 'Two letters and formulas', 'Use one fact to find another.'],
    ['word', 'Equations in stories', 'Write the equation from the story, then solve it.'],
  ],
  gr5_fractions: [
    ['basics', 'Understanding fractions', 'Equivalent fractions, simplest form and mixed numbers.'],
    ['compare', 'Comparing and ordering fractions', 'Which is greater? Put fractions in order.'],
    ['addsub', 'Adding and subtracting fractions', 'Add and take away fractions, and find the missing part.'],
    ['of', 'Fraction of a number', 'Find 3/4 of 36, and multiply fractions.'],
    ['word', 'Fraction word problems', 'Stories with more than one step.'],
  ],
  gr5_decimals: [
    ['basics', 'Place value and comparing decimals', 'Tenths, hundredths and which is greater.'],
    ['calc', 'Decimal sums', 'Add, subtract, multiply and divide decimals.'],
    ['word', 'Decimals with money and measures', 'Rupees, kilograms and litres in stories.'],
  ],
  gr5_sequences: [
    ['next', 'Next number and missing terms', 'Spot the rule and fill the gap.'],
    ['nth', 'Finding a far-away term', 'The 10th, 50th or 75th term of a sequence.'],
    ['sum', 'Adding up a sequence', 'Sums of odd, even and counting numbers.'],
    ['word', 'Patterns in stories', 'Rows of diyas, savings and growing patterns.'],
  ],
  gr5_variation: [
    ['ratio', 'Ratios and proportions', 'Simplest form and the missing term.'],
    ['share', 'Sharing in a ratio', 'Divide an amount in a given ratio.'],
    ['unitary', 'Unitary method', 'Find one, then find many: costs, work and rates.'],
    ['changing', 'Changing ratios and mixtures', 'When amounts are added, given or mixed.'],
  ],
  gr5_percentage: [
    ['of', 'Percentage of a number', 'Find 20% of a number, and what per cent one is of another.'],
    ['money', 'Cost, change and price of one', 'Shopping sums with rupees.'],
    ['profit', 'Profit, loss and discount', 'Selling price after a profit, loss or discount.'],
    ['word', 'Percentage word problems', 'Spending, saving and changes in several steps.'],
  ],
  gr5_profitloss: [
    ['basics', 'Finding profit and loss', 'Cost price, selling price and the gain or loss in rupees.'],
    ['percent', 'Profit and loss per cent', 'Profit and loss as a percentage.'],
  ],
  gr5_interest: [
    ['find', 'Finding interest and amount', 'Simple interest and the amount after some years.'],
    ['missing', 'Finding the rate, time or sum', 'Work backwards from the interest.'],
    ['word', 'Interest in stories', 'Deposits, loans and two banks.'],
  ],
  gr5_speed: [
    ['basics', 'Speed, distance and time', 'Use the formula to find the missing one.'],
    ['units', 'Changing units and trains', 'km/h and m/s, and trains passing a pole.'],
    ['journeys', 'Journeys and average speed', 'Trips with several parts, return journeys and boats.'],
  ],
  gr5_angles: [
    ['types', 'Types of angles', 'Acute, right, obtuse and straight.'],
    ['compsupp', 'Complementary and supplementary angles', 'Pairs that make 90° or 180°.'],
    ['lines', 'Angles on lines and at a point', 'Crossing lines, straight lines and parallel lines.'],
    ['clock', 'Clock and direction angles', 'Angles between clock hands and turns to face north.'],
  ],
  gr5_triangles: [
    ['all', 'All of triangles', 'Angles, sides and kinds of triangles.'],
  ],
  gr5_area: [
    ['perimeter', 'Perimeter', 'The distance all the way round.'],
    ['area', 'Area of rectangles and squares', 'Length times breadth, and side times side.'],
    ['triangle', 'Area of triangles and circles', 'Half of base times height, and circles.'],
    ['word', 'Area and perimeter in stories', 'Tiles, floors, walls, paths and costs.'],
  ],
  gr5_counting: [
    ['howmany', 'How many numbers?', 'Count numbers in a range, odd, even or multiples.'],
    ['digits', 'Counting digits and forming numbers', 'Digits used for page numbers, and numbers you can make.'],
  ],
  gr5_measurement: [
    ['convert', 'Converting units', 'Metres, centimetres, kilograms and litres.'],
    ['massvolume', 'Weight and capacity problems', 'Bags of rice and glasses of water.'],
    ['puzzles', 'Length and time puzzles', 'Cutting, clocks, calendars and harder problems.'],
  ],
  gr5_mixed: [
    ['ages', 'Age problems', 'Ages now, years ago and years later.'],
    ['average', 'Averages', 'Share totals out evenly.'],
    ['numbers', 'Odd, even and consecutive numbers', 'Numbers next to each other, and odd and even.'],
    ['puzzles', 'Everyday puzzles', 'Queues, handshakes, legs and heads, and more.'],
  ],

  // ── Grade 4 ──────────────────────────────────────────────────────────────
  gr4_numbers: [
    ['placevalue', 'Place value and reading numbers', 'What each digit is worth, in figures and in words.'],
    ['forming', 'Making, comparing and rounding numbers', 'Greatest, smallest, before, after and nearest.'],
    ['roman', 'Roman numerals', 'Read and write I, V, X, L, C, D and M.'],
    ['digits', 'Digit and number puzzles', 'Digit sums, odd and even, and number riddles.'],
  ],
  gr4_factors: [
    ['factors', 'Factors, multiples and primes', 'Find factors and multiples, and spot primes.'],
    ['divisibility', 'Divisibility rules', 'Test whether a number divides exactly.'],
    ['hcflcm', 'HCF and LCM', 'Highest common factor and lowest common multiple.'],
    ['word', 'Factors and multiples in stories', 'Bells, buses, rows and boxes.'],
  ],
  gr4_fractions: [
    ['basics', 'Understanding fractions', 'Equivalent fractions, simplest form and mixed numbers.'],
    ['compare', 'Comparing and ordering fractions', 'Which is greater? Put fractions in order.'],
    ['addsub', 'Adding and subtracting fractions', 'Add and take away fractions.'],
    ['of', 'Fraction of a number', 'Find 1/4 of 12, and multiply fractions.'],
    ['word', 'Fraction word problems', 'Stories with more than one step.'],
  ],
  gr4_operations: [
    ['basic', 'Add, subtract, multiply and divide', 'Quick sums and the rules of numbers.'],
    ['bodmas', 'Order of operations', 'Multiply and divide before you add and subtract.'],
    ['signs', 'Missing signs and brackets', 'Choose the sign or bracket that makes it true.'],
    ['word', 'Operations in stories', 'Shopping, dozens, gross and sharing.'],
  ],
  gr4_decimals: [
    ['place', 'Decimal place value and comparing', 'Tenths, hundredths and which is greater.'],
    ['convert', 'Decimals and fractions', 'Write a fraction as a decimal and back.'],
    ['calc', 'Decimal sums', 'Add, subtract, multiply and divide decimals.'],
    ['word', 'Decimals with money and measures', 'Rupees, metres and kilograms in stories.'],
  ],
  gr4_units: [
    ['convert', 'Converting units', 'Metres, grams, litres and their parts.'],
    ['dozen', 'Dozens, scores and gross', 'Count in 12s, 20s and 144s.'],
    ['word', 'Measurement word problems', 'Bags, bottles, ribbons and journeys.'],
  ],
  gr4_algebra: [
    ['substitute', 'Finding the value of an expression', 'Put the numbers in place of the letters.'],
    ['simplify', 'Simplifying and adding expressions', 'Collect like terms.'],
    ['writing', 'Writing expressions from words', 'Turn words and stories into algebra.'],
  ],
  gr4_equations: [
    ['solve', 'Solving simple equations', 'Find the letter: 2x + 3 = 11.'],
    ['both', 'Brackets and letters on both sides', 'Open brackets, or gather the letter on one side.'],
    ['word', 'Equations in stories', 'Write the equation from the story, then solve it.'],
  ],
  gr4_puzzles: [
    ['magic', 'Magic squares', 'Every row, column and diagonal adds up the same.'],
    ['digits', 'Hidden digits and number riddles', 'Find the missing digit or the secret number.'],
    ['logic', 'Logic and picture puzzles', 'Patterns, picture sums and thinking puzzles.'],
  ],
  gr4_sequences: [
    ['next', 'Next number and missing terms', 'Spot the rule and fill the gap.'],
    ['nth', 'Far-away terms and sums', 'The 10th term, how many terms, and adding them up.'],
  ],
  gr4_time: [
    ['time', 'Time and durations', 'Clocks, 24-hour time and how long things take.'],
    ['calendar', 'Calendars and days of the week', 'Leap years and which day a date falls on.'],
  ],
  gr4_angles: [
    ['types', 'Lines and types of angles', 'Points, lines, and acute, right and obtuse angles.'],
    ['compsupp', 'Complementary and supplementary angles', 'Pairs that make 90° or 180°.'],
    ['lines', 'Angles on lines and at a point', 'Crossing lines, straight lines and full turns.'],
    ['clock', 'Clock and direction angles', 'Angles between clock hands and turns.'],
  ],
  gr4_triangles: [
    ['anglesum', 'Angles of a triangle', 'The three angles add up to 180°.'],
    ['kinds', 'Kinds of triangles', 'Equilateral, isosceles, scalene, right and obtuse.'],
    ['sides', 'Sides, perimeter and area', 'Which sides make a triangle, and how big it is.'],
  ],
  gr4_quads: [
    ['perimeter', 'Perimeter of rectangles and squares', 'The distance all the way round.'],
    ['area', 'Area of rectangles and squares', 'Length times breadth, and side times side.'],
    ['shapes', 'Kinds of quadrilaterals', 'Squares, rhombuses, parallelograms and their angles.'],
    ['word', 'Area and perimeter puzzles', 'Paths, tiles, wire shapes and cut-outs.'],
  ],
  gr4_circle: [
    ['parts', 'Parts of a circle', 'Centre, radius, diameter and chord.'],
    ['measure', 'Circumference and area', 'Use π to measure round and across.'],
    ['shapes', 'Circles in shapes and rows', 'Circles inside squares, coins in a row, points on a circle.'],
  ],
  gr4_data: [
    ['graphs', 'Pictographs, tallies and bar graphs', 'Read and draw charts.'],
    ['average', 'Averages', 'Share totals out evenly.'],
    ['stats', 'Mean, mode, range and chance', 'More ways to describe data.'],
  ],
  gr4_squares: [
    ['squares', 'Squares and square roots', 'Square a number, or find what was squared.'],
    ['puzzles', 'Square number puzzles', 'Make a perfect square, square arrays and patterns.'],
  ],
  gr4_ratio: [
    ['ratio', 'Ratios', 'Compare two amounts, simplest form and missing terms.'],
    ['share', 'Sharing in a ratio', 'Divide an amount in a given ratio.'],
    ['unitary', 'Unitary method and rates', 'Find one, then find many.'],
  ],
  gr4_ages: [
    ['simple', 'Ages now and later', 'Years ago, years from now and differences.'],
    ['relations', 'Age puzzles', 'Times as old, sums and ratios of ages.'],
  ],
  gr4_counting: [
    ['numbers', 'Counting numbers and digits', 'How many numbers, digits and multiples.'],
    ['arrangements', 'Arrangements, queues and handshakes', 'Ways to arrange, games, lines and posts.'],
  ],
};

function build(): Chapter[] {
  const out: Chapter[] = [];
  for (const nodeId of Object.keys(SPEC)) {
    SPEC[nodeId].forEach(([slug, name, blurb], i) => {
      out.push({ id: `${nodeId}.${slug}`, nodeId, name, blurb, order: i + 1 });
    });
  }
  return out;
}

/** Every chapter of Grades 4 and 5, grouped by node, each node's chapters in teaching order. */
export const CHAPTERS: readonly Chapter[] = build();

/** The nodes the map covers. */
export const CHAPTER_NODES: readonly string[] = Object.keys(SPEC);
