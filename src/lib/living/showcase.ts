/**
 * The lessons picked for the Living Maths home in Learn (/learn/living): a few
 * good questions for each board, grouped by kind of maths.
 *
 * Every one is a real question of its grade from the bank (never an AI-written or
 * imported-textbook question, which have their own switches). A card's grade is its
 * chapter's (`gr4_…`, `gr5_…`): a grade's home lists only its own cards, and "Watch
 * another" stays in the same grade. The Grade 4 cards are authored or worksheet
 * questions, one or more for every board that serves Grade 4 (not ledger or journey,
 * which serve no Grade 4 question yet). No card says which paper or year it is from.
 * Each plays through the ordinary lesson route, so the same checks apply; a question
 * that stops qualifying simply plays its ordinary lesson.
 *
 * Pure data: nothing is imported here, so a client screen can use it without
 * pulling the boards' logic into the browser. src/lib/__tests__/livingShowcase.test.ts
 * checks that every id still gets a scene from its board through the registry.
 */

export interface ShowcaseItem {
  questionId: string;
  equation: string;
  title: string;
  sub: string;
}

/** The Grade 5 equations: one of each kind. (Also read by livingGenerate.test.ts.) */
export const LIVING_SHOWCASE: ShowcaseItem[] = [
  { questionId: 'BOOST_EXT_G5_WS_B6_013_06', equation: '7x + 18 = 95', title: 'Clear the number, then divide', sub: 'Take the same away from both sides' },
  { questionId: 'BOOST_EXT_G5_WS_B6_013_07', equation: '5x − 3 = 47', title: 'Undo a minus', sub: 'Add the same to both sides' },
  { questionId: 'EXT_G5_WS_B6_013', equation: '7a + 6 − 2a = 26', title: 'Like terms first', sub: 'Put the a terms together' },
  { questionId: 'EXT_G5_FP_2024_014', equation: '6x − 9 = 2x + 15', title: 'x on both sides', sub: 'Move the x terms to one side' },
  { questionId: 'EXT_G5_FP_2018_026', equation: '4a − 5 = 2a + 3', title: 'Letters on both sides', sub: 'Keep the letters on one side' },
  { questionId: 'EXT_G5_FP_2022_006', equation: '4(2x − 1) = 5(x + 2) + 4', title: 'Open the brackets', sub: 'Follow the number into the bracket' },
];

/** One lesson on the Living Maths home. */
export interface LivingLessonCard {
  questionId: string;
  /** The chapter (topic-tree node) the question is filed under. */
  node: string;
  /** What the lesson is about, in a few words. The title of its page. */
  title: string;
  /** The maths itself, as the row shows it. */
  label: string;
  /** True when `label` is an equation or a sum, to be drawn as maths. */
  maths?: boolean;
}

/** One kind of maths: a board and its lessons. */
export interface LivingGroup {
  /** The board that plays these lessons (its name in src/lib/living/registry.ts). */
  board: string;
  /** What a child calls this kind of maths. */
  name: string;
  emoji: string;
  /** One line on what moves. */
  blurb: string;
  lessons: LivingLessonCard[];
}

function equationCard(item: ShowcaseItem): LivingLessonCard {
  return {
    questionId: item.questionId,
    node: 'gr5_equations',
    title: item.title,
    label: item.equation,
    maths: true,
  };
}

/** Every board, in the order the home shows them. */
export const LIVING_GROUPS: LivingGroup[] = [
  {
    board: 'flow',
    name: 'Equations',
    emoji: '⚖️',
    blurb: 'The working flows down the page, one move at a time',
    lessons: [
      ...LIVING_SHOWCASE.map(equationCard),
      { questionId: 'G4A_EQUATIONS_005', node: 'gr4_equations', title: 'Boxes on a balance', label: '3b + 2 = 14', maths: true },
      { questionId: 'G4A_EQUATIONS_001', node: 'gr4_equations', title: 'Think of a number', label: '4(n + 6) = 60', maths: true },
      { questionId: 'G4A_EQUATIONS_014', node: 'gr4_equations', title: 'Tins on both pans', label: '5t + 3 = 2t + 18', maths: true },
    ],
  },
  {
    board: 'bar',
    name: 'Bar pictures',
    emoji: '📊',
    blurb: 'Percentages, ratios and interest drawn as bars',
    lessons: [
      { questionId: 'BOOST_EXT_G5_WS_B3_019_06', node: 'gr5_variation', title: 'Share in a ratio', label: '104 marbles in the ratio 3 : 5' },
      { questionId: 'EXT_G5_FP_2018_030', node: 'gr5_percentage', title: 'Take off a discount', label: '20% off Rs.800' },
      { questionId: 'EXT_G5_FP_2019_035', node: 'gr5_profitloss', title: 'Add a profit', label: 'A profit of 25% on Rs.40' },
      { questionId: 'EXT_G5_FP_2017_009', node: 'gr5_interest', title: 'Simple interest', label: 'Rs.3000 at 12% for 5 years' },
      { questionId: 'BOOST_EXT_G5_WS_B2_026_06', node: 'gr5_measurement', title: 'Kilograms into grams', label: '5 bags of 10 kg 750 g' },
      { questionId: 'EXT_G5_FP_2019_031', node: 'gr5_interest', title: 'Find the rate', label: 'Rs.3200 grows to Rs.3680' },
      { questionId: 'EXT_G5_FP_2019_016', node: 'gr5_percentage', title: 'Back to 100%', label: '40% passed, 420 did not' },
      { questionId: 'G5B_PROFITLOSS_009', node: 'gr5_profitloss', title: 'Sell at a profit', label: '15% profit on Rs.1700' },
      { questionId: 'G5B_PROFITLOSS_091', node: 'gr5_profitloss', title: 'Same price, a gain and a loss', label: 'Rs.4740 each, 20% up and down' },
      { questionId: 'G5B_INTEREST_004', node: 'gr5_interest', title: 'Four times itself', label: 'At 25% a year: how many years?' },
      { questionId: 'G5B_INTEREST_019', node: 'gr5_interest', title: 'One sum at two rates', label: 'Rs.21500 at 5% and 8%' },
      { questionId: 'VAR_EXT_G5_WS_B2_012_01', node: 'gr5_mixed', title: 'The missing number', label: 'An average of 52 for 5 numbers' },
      { questionId: 'G4A_AGES_014', node: 'gr4_ages', title: 'A father and his son', label: '3 times as old, 48 years in all' },
      { questionId: 'G4A_UNITS_044', node: 'gr4_units', title: 'Litres in bottles', label: '4 bottles of 2 litres' },
    ],
  },
  {
    board: 'ledger',
    name: 'Money in, money out',
    emoji: '🪙',
    blurb: 'Profit, loss and discount as two money bars',
    lessons: [
      { questionId: 'EXT_G5_FP_2020_012', node: 'gr5_profitloss', title: 'Many deals, one profit', label: 'Bought and sold a saddle twice' },
      { questionId: 'EXT_G5_FP_2022_011', node: 'gr5_profitloss', title: 'Loss as a per cent', label: 'Worth Rs.400, sold for Rs.324' },
      { questionId: 'EXT_G5_FP_2016_032', node: 'gr5_percentage', title: 'Discount as a per cent', label: 'Rs.700 shirt sold for Rs.651' },
      { questionId: 'G5B_PROFITLOSS_054', node: 'gr5_profitloss', title: 'Bought and sold in pairs', label: 'Buy 2 for Rs.5, sell 2 for Rs.6' },
      { questionId: 'G5B_PROFITLOSS_046', node: 'gr5_profitloss', title: 'Repairs are a cost too', label: 'Rs.7300 and Rs.500 of repairs' },
    ],
  },
  {
    board: 'journey',
    name: 'Journeys',
    emoji: '🚄',
    blurb: 'Speed, distance and time on a moving road',
    lessons: [
      { questionId: 'G5A_SPEED_001', node: 'gr5_speed', title: 'One steady trip', label: '12 km/hr for 3 hours' },
      { questionId: 'EXT_G5_FP_2019_023', node: 'gr5_speed', title: 'How long does it take?', label: '18 km at 72 km/hr' },
      { questionId: 'EXT_G5_FP_2018_036', node: 'gr5_speed', title: 'A train passes a man', label: 'A 100 m train at 36 km/hr' },
      { questionId: 'EXT_G5_FP_2020_040', node: 'gr5_speed', title: 'Metres a second into km/hr', label: '10 m/sec in km/hr' },
      { questionId: 'G5B_SPEED_002', node: 'gr5_speed', title: 'km/hr into metres a second', label: '144 km/hr, followed for an hour' },
      { questionId: 'G5B_SPEED_061', node: 'gr5_speed', title: 'A train crosses a bridge', label: '280 m train, 260 m bridge' },
      { questionId: 'G5B_SPEED_054', node: 'gr5_speed', title: 'The way back, slower', label: '180 km in 2 hours, back slower' },
      { questionId: 'G5B_SPEED_081', node: 'gr5_speed', title: 'A car and a bus meet', label: '425 km apart, 60 and 40 km/hr' },
    ],
  },
  {
    board: 'fractions',
    name: 'Fractions',
    emoji: '🍕',
    blurb: 'Bars cut into equal parts that you can count',
    lessons: [
      { questionId: 'BOOST_EXT_G5_WS_B7_001_05', node: 'gr5_fractions', title: 'A fraction of a number', label: '3/4 of 36' },
      { questionId: 'BOOST_EXT_G5_WS_B7_002_05', node: 'gr5_fractions', title: 'Add fractions', label: '2/10 + 6/10' },
      { questionId: 'BOOST_EXT_G5_WS_B7_020_05', node: 'gr5_fractions', title: 'Which is greater?', label: '3/4 or 2/8' },
      { questionId: 'BOOST_EXT_G5_WS_B7_001_07', node: 'gr5_fractions', title: 'Give some away', label: '24 marbles, give away 1/6' },
      { questionId: 'G4A_FRACTIONS_008', node: 'gr4_fractions', title: 'Back to the whole class', label: '3/5 of the class is 18 girls' },
      { questionId: 'Q_CH07_007', node: 'gr4_fractions', title: 'Add fractions', label: '1/3 + 1/4' },
      { questionId: 'Q_CH07_002', node: 'gr4_fractions', title: 'Which is the largest?', label: '3/7, 5/7, 2/7 or 6/7' },
    ],
  },
  {
    board: 'factors',
    name: 'Factors and multiples',
    emoji: '🔑',
    blurb: 'Factor trees grow, and digits are tested one by one',
    lessons: [
      { questionId: 'BOOST_EXT_G5_WS_B4_007_07', node: 'gr5_hcflcm', title: 'Highest common factor', label: 'HCF of 56 and 48' },
      { questionId: 'BOOST_EXT_G5_WS_B4_013_05', node: 'gr5_hcflcm', title: 'Lowest common multiple', label: 'LCM of 18 and 8' },
      { questionId: 'EXT_G5_WS_B4_009', node: 'gr5_divisibility', title: 'Find the missing digit', label: '7✻✻5 divides by 9' },
      { questionId: 'VAR_EXT_G5_WS_B3_016_02', node: 'gr5_divisibility', title: 'Test for 12', label: 'Which number does 12 divide?' },
      { questionId: 'G4A_FACTORS_008', node: 'gr4_factors', title: 'The biggest square tile', label: 'A panel 48 cm by 60 cm' },
      { questionId: 'G4A_FACTORS_014', node: 'gr4_factors', title: 'Garlands with none left over', label: 'Garlands of 10 or of 15' },
      { questionId: 'Q_CH06_004', node: 'gr4_factors', title: 'Test for 4', label: 'Which number does 4 divide?' },
    ],
  },
  {
    board: 'place',
    name: 'Place value and decimals',
    emoji: '🔢',
    blurb: 'Digits slide into their places, column by column',
    lessons: [
      { questionId: 'EXT_G5_FP_2016_019', node: 'gr5_placevalue', title: 'Build the smallest number', label: 'Digits 1, 8, 4, 0 and 7' },
      { questionId: 'EXT_G5_FP_2023_001', node: 'gr5_operations1', title: 'Add in columns', label: '1234 + 2341 + 3412 + 4123', maths: true },
      { questionId: 'EXT_G5_WS_B3_005', node: 'gr5_operations2', title: 'Multiply in two parts', label: '1720 boxes a day in July' },
      { questionId: 'G5A_DECIMALS_014', node: 'gr5_decimals', title: 'Times a hundred', label: '3.25 × 100', maths: true },
      { questionId: 'G4A_NUMBERS_001', node: 'gr4_numbers', title: 'The smallest 5-digit number', label: 'Digits 4, 0, 7, 2 and 9' },
      { questionId: 'Q_CH06_016_V08', node: 'gr4_operations', title: 'Add in columns', label: '98 + 47', maths: true },
      { questionId: 'G4A_NUMBERS_005', node: 'gr4_numbers', title: 'Count the notes', label: '₹3,00,000 in ₹100 notes' },
      { questionId: 'G4A_DECIMALS_005', node: 'gr4_decimals', title: 'Add decimals in columns', label: '1.6 km and then 0.85 km' },
      { questionId: 'Q_CH15_008', node: 'gr4_puzzles', title: 'The magic number', label: '8 in the centre of a 3 × 3' },
    ],
  },
  {
    board: 'geometry',
    name: 'Shapes and angles',
    emoji: '📐',
    blurb: 'Squares fill a shape, and angles swing open',
    lessons: [
      { questionId: 'VAR_G5_vary_perimeter_area_V317', node: 'gr5_area', title: 'Area of a rectangle', label: '12 cm long, 7 cm wide' },
      { questionId: 'VAR_G5_vary_perimeter_area_V301', node: 'gr5_area', title: 'Area of a triangle', label: 'Base 7 cm, height 12 cm' },
      { questionId: 'VAR_G5_vary_angles_V03', node: 'gr5_angles', title: 'Angles on a straight line', label: 'The partner of 156°' },
      { questionId: 'PH3_EXT_G5_WS_B6_022_02', node: 'gr5_angles', title: 'The angles of a triangle', label: '41° and 71°: find the third' },
      { questionId: 'G5A_TRIANGLES_008', node: 'gr5_triangles', title: 'Two sides the same', label: 'Sides of 4 cm and 9 cm' },
      { questionId: 'Q_CH20_006', node: 'gr4_quads', title: 'Area of a rectangle', label: '15 cm long, 8 cm wide' },
      { questionId: 'G4A_ANGLES_001', node: 'gr4_angles', title: 'Three angles on a line', label: '48° and 67°: find the third' },
      { questionId: 'Q_CH19_003', node: 'gr4_triangles', title: 'The angles of a triangle', label: '35° and 65°: find the third' },
      { questionId: 'G4A_CIRCLE_001', node: 'gr4_circle', title: 'Radius from the diameter', label: 'A plate 18 cm across' },
    ],
  },
  {
    board: 'squares',
    name: 'Squares and square roots',
    emoji: '🟩',
    blurb: 'Tiles make a square, and roots are trapped between squares',
    lessons: [
      { questionId: 'EXT_G5_FP_2018_034', node: 'gr5_squares', title: 'The square of a big number', label: '125 × 125', maths: true },
      { questionId: 'VAR2_EXT_G5_WS_B5_001_01', node: 'gr5_squares', title: 'Find a square root', label: 'The square root of 484' },
      { questionId: 'EXT_G5_FP_2019_034', node: 'gr5_squares', title: 'Add on to make a square', label: '1325 and the next square' },
      { questionId: 'G4A_SQUARES_006', node: 'gr4_squares', title: 'Saplings in a square', label: '11 rows of 11' },
      { questionId: 'G4A_SQUARES_020', node: 'gr4_squares', title: 'Soldiers in a square', label: '441 soldiers' },
      { questionId: 'G4A_SQUARES_025', node: 'gr4_squares', title: 'The next bigger square', label: '64 tiles and the next square' },
    ],
  },
  {
    board: 'expr',
    name: 'Order of operations and integers',
    emoji: '🧮',
    blurb: 'One part of the sum is worked out at a time',
    lessons: [
      { questionId: 'EXT_G5_FP_2019_026', node: 'gr5_bodmas', title: 'Brackets first', label: '{(4 + 2 × 6) ÷ 4} − 4', maths: true },
      { questionId: 'EXT_G5_FP_2016_023', node: 'gr5_bodmas', title: 'Divide and multiply before you add', label: '8 − 4.2 ÷ 6 + 0.3 × 0.4', maths: true },
      { questionId: 'VAR2_EXT_G5_WS_01_003_01', node: 'gr5_algebra', title: 'Collect like terms', label: '6x + 9 + 8x − 5', maths: true },
      { questionId: 'G5A_INTEGERS_014', node: 'gr5_integers', title: 'Below zero and back', label: '(−6) + 9', maths: true },
      { questionId: 'Q_CH09_001', node: 'gr4_operations', title: 'Multiply before you take away', label: '50 − 3 × 8 + 2', maths: true },
      { questionId: 'G4A_OPERATIONS_002', node: 'gr4_operations', title: 'Brackets first', label: '48 ÷ (10 − 2 × 3) + 5 × (7 − 4)', maths: true },
      { questionId: 'G4A_OPERATIONS_006', node: 'gr4_operations', title: 'Spot the easy pair', label: '25 × 37 × 4 − 37 × 99', maths: true },
      { questionId: 'Q_CH13_008', node: 'gr4_algebra', title: 'Put the numbers in', label: 'a = 3, b = 5: find 4a + b' },
    ],
  },
  {
    board: 'sequence',
    name: 'Number patterns',
    emoji: '👣',
    blurb: 'Jumps arc from box to box along a strip',
    lessons: [
      { questionId: 'EXT_G5_FP_2021_005', node: 'gr5_sequences', title: 'A term far along', label: '12th term of 15, 19, 23, 27, …' },
      { questionId: 'EXT_G5_FP_2016_008', node: 'gr5_sequences', title: 'Jumps that grow', label: '2, 7, 14, 23, 34, …' },
      { questionId: 'PH3_EXT_G5_WS_B3_026_03_b', node: 'gr5_sequences', title: 'Add them in pairs', label: 'The first 20 natural numbers' },
      { questionId: 'Q_CH16_002', node: 'gr4_sequences', title: 'Jumps that grow', label: '416, 525, 636, 749, …' },
      { questionId: 'Q_CH16_008', node: 'gr4_sequences', title: 'A term far along', label: '10th term of 53, 60, 68, 77, …' },
      { questionId: 'Q_CH16_006', node: 'gr4_sequences', title: 'The missing number', label: '525, 438, ?, 264, 177, 90' },
    ],
  },
  {
    board: 'ratio',
    name: 'Ratio tables: one, then many',
    emoji: '🧾',
    blurb: 'Find one first, then as many as you need',
    lessons: [
      { questionId: 'EXT_G5_FP_2017_031', node: 'gr5_variation', title: 'A dozen pencils', label: '12 pencils cost ₹18' },
      { questionId: 'EXT_G5_FP_2016_034', node: 'gr5_variation', title: 'Buckets of water', label: '12 buckets hold 108 litres' },
      { questionId: 'EXT_G5_FP_2017_008', node: 'gr5_variation', title: 'More men, fewer hours', label: '72 men take 40 hours' },
      { questionId: 'EXT_G5_FP_2019_009', node: 'gr5_variation', title: 'Rice for a week', label: '5 people eat 1 kg a day' },
      { questionId: 'BOOST_EXT_G5_WS_B2_006_05', node: 'gr5_percentage', title: 'The total cost', label: '6 pencils at ₹3 each' },
      { questionId: 'G4A_RATIO_013', node: 'gr4_ratio', title: 'Rice by the kilogram', label: '5 kg of rice cost ₹300' },
      { questionId: 'G4A_RATIO_019', node: 'gr4_ratio', title: 'Distances on a map', label: '2 cm stands for 10 km' },
      { questionId: 'Q_CH09_018', node: 'gr4_ratio', title: 'More workers, fewer days', label: '12 workers take 10 days' },
    ],
  },
  {
    board: 'ladder',
    name: 'Changing units',
    emoji: '📏',
    blurb: 'Climb the ladder of units, one step at a time',
    lessons: [
      { questionId: 'VAR2_EXT_G5_WS_B3_006_04', node: 'gr5_measurement', title: 'Centimetres into metres', label: '1400 cm = ? m' },
      { questionId: 'VAR2_EXT_G5_WS_B6_006_04_p2b', node: 'gr5_measurement', title: 'Glasses from a bucket', label: '20 litres, glasses of 250 ml' },
      { questionId: 'VAR2_EXT_G5_WS_B2_026_02', node: 'gr5_measurement', title: 'Some water left over', label: '20 litres, glasses of 300 ml' },
      { questionId: 'G5A_MEASUREMENT_005', node: 'gr5_measurement', title: 'A bottle of juice', label: '1 kg 350 g' },
      { questionId: 'G4A_UNITS_036', node: 'gr4_units', title: 'Kilograms into grams', label: '5 kg = ? g' },
      { questionId: 'G4A_UNITS_035', node: 'gr4_units', title: 'Metres into centimetres', label: '3 m = ? cm' },
      { questionId: 'Q_CH12_014', node: 'gr4_units', title: 'Metres into kilometres', label: '80 m = ? km' },
    ],
  },
  {
    board: 'counting',
    name: 'Counting',
    emoji: '🔢',
    blurb: 'Count the jumps, fill the boxes, then check it another way',
    lessons: [
      { questionId: 'PH3_EXT_G5_WS_01_014_03_b', node: 'gr5_counting', title: 'One more than the jumps', label: 'Odd numbers from 100 to 140' },
      { questionId: 'EXT_G5_WS_B4_003', node: 'gr5_counting', title: 'When the ends do not count', label: 'Threes between 60 and 100' },
      { questionId: 'EXT_G5_WS_01_015', node: 'gr5_counting', title: 'Zero cannot go first', label: '7, 0, 3 and 9, each used once' },
      { questionId: 'PH3_EXT_G5_WS_01_012_02', node: 'gr5_counting', title: 'Digits in a book', label: 'A book of 150 pages' },
      { questionId: 'G4A_COUNTING_020', node: 'gr4_counting', title: 'Zero cannot go first', label: '2, 0 and 5, each used once' },
      { questionId: 'G4A_COUNTING_017', node: 'gr4_counting', title: 'Two-digit multiples of 7', label: 'From 10 up to 99' },
      { questionId: 'G4A_COUNTING_040', node: 'gr4_counting', title: 'Swap the two digits', label: '4 and 7, each used once' },
    ],
  },
  {
    board: 'time',
    name: 'Clocks and calendars',
    emoji: '🕒',
    blurb: 'Sweep the clock hands, hop along the time line, count whole weeks on the calendar',
    lessons: [
      { questionId: 'G5A_MEASUREMENT_019', node: 'gr5_measurement', title: 'Count both days', label: '25 Jan to 5 Mar in a leap year' },
      { questionId: 'G4A_TIME_009', node: 'gr4_time', title: 'Through midnight', label: '9:30 pm, then 6 h 45 min' },
      { questionId: 'G4A_TIME_006', node: 'gr4_time', title: 'How long is school?', label: '8:00 am to 1:30 pm' },
      { questionId: 'G4A_TIME_001', node: 'gr4_time', title: 'The 24-hour clock', label: '17:20 on the 12-hour clock' },
      { questionId: 'G4A_TIME_004', node: 'gr4_time', title: 'Minutes into hours', label: '135 minutes' },
      { questionId: 'G4A_TIME_011', node: 'gr4_time', title: 'Jumps of 7', label: 'The 5th is a Tuesday: the 23rd?' },
      { questionId: 'G4A_TIME_014', node: 'gr4_time', title: 'Sundays in a month', label: '30 days, the 1st a Saturday' },
      { questionId: 'Q_CH17_018', node: 'gr4_time', title: 'Which days come 5 times?', label: '9th April is a Monday' },
    ],
  },
];

/** A lesson and the group it belongs to, by question id. Null when it is not on the home. */
export function findLivingLesson(questionId: string): { group: LivingGroup; lesson: LivingLessonCard } | null {
  for (let g = 0; g < LIVING_GROUPS.length; g++) {
    const group = LIVING_GROUPS[g];
    for (let i = 0; i < group.lessons.length; i++) {
      if (group.lessons[i].questionId === questionId) return { group, lesson: group.lessons[i] };
    }
  }
  return null;
}

/** The lessons filed under one chapter, in home order. */
export function livingLessonsForNode(nodeId: string): LivingLessonCard[] {
  const out: LivingLessonCard[] = [];
  for (let g = 0; g < LIVING_GROUPS.length; g++) {
    const lessons = LIVING_GROUPS[g].lessons;
    for (let i = 0; i < lessons.length; i++) {
      if (lessons[i].node === nodeId) out.push(lessons[i]);
    }
  }
  return out;
}

/** The grade a chapter id belongs to ("gr4_units" → 4), or null. */
function cardGrade(nodeId: string): number | null {
  const m = /^gr(\d+)_/.exec(nodeId);
  return m ? Number(m[1]) : null;
}

/**
 * The lesson after this one in its group and of its own grade (round to the first),
 * for "Watch another". Null when the group has no other lesson of that grade.
 */
export function nextLivingLesson(questionId: string): LivingLessonCard | null {
  const found = findLivingLesson(questionId);
  if (!found) return null;
  const grade = cardGrade(found.lesson.node);
  const same = found.group.lessons.filter((l) => cardGrade(l.node) === grade);
  if (same.length < 2) return null;
  const at = same.indexOf(found.lesson);
  return same[(at + 1) % same.length];
}

/** The link to one lesson's own page. */
export function livingLessonHref(questionId: string, fromTopic?: boolean): string {
  return `/learn/living/${encodeURIComponent(questionId)}${fromTopic ? '?from=topic' : ''}`;
}

/**
 * A label written the way a child reads it ("3.25 × 100") as LaTeX for the
 * maths renderer. Only signs and grouping are changed; no number is touched.
 */
export function labelAsLatex(label: string): string {
  return label
    .replace(/\{/g, '\\{')
    .replace(/\}/g, '\\}')
    .replace(/−/g, '-')
    .replace(/×/g, '\\times ')
    .replace(/÷/g, '\\div ');
}
