/** Map topicName → accent color for card left border */
export function getTopicColor(topicName: string): string {
  const lower = topicName.toLowerCase();
  if (lower.includes('number') || lower.includes('arithmetic') || lower.includes('place value'))
    return '#34D399'; // emerald
  if (lower.includes('algebra') || lower.includes('equation') || lower.includes('expression'))
    return '#60A5FA'; // sky blue
  if (lower.includes('geometry') || lower.includes('angle') || lower.includes('triangle') || lower.includes('quadrilateral') || lower.includes('circle'))
    return '#A78BFA'; // purple
  if (lower.includes('fraction') || lower.includes('decimal'))
    return '#F472B6'; // pink
  if (lower.includes('measurement') || lower.includes('time') || lower.includes('calendar') || lower.includes('unit'))
    return '#FBBF24'; // amber
  if (lower.includes('data') || lower.includes('statistic') || lower.includes('graph'))
    return '#2DD4BF'; // teal
  if (lower.includes('percent') || lower.includes('interest') || lower.includes('ratio') || lower.includes('profit'))
    return '#FB923C'; // orange
  if (lower.includes('mental') || lower.includes('warm') || lower.includes('speed') || lower.includes('puzzle') || lower.includes('magic'))
    return '#E879F9'; // fuchsia
  if (lower.includes('factor') || lower.includes('multiple') || lower.includes('hcf') || lower.includes('lcm'))
    return '#34D399'; // emerald
  if (lower.includes('bodmas') || lower.includes('operation') || lower.includes('sequence'))
    return '#60A5FA'; // sky blue
  return '#94A3B8'; // default gray
}

// ── Notebook look: topic families ────────────────────────────────────────────
// Every topic belongs to one of five families, each with a colour (approved
// table: design/NOTEBOOK-BUILD-PLAN.md section 5.3). The colours are Tailwind
// colours `topic-<family>` (mid: a fill only), `topic-<family>-deep` (text and
// outlines) and `topic-<family>-wash` (backgrounds); see design/tokens.json.
// Topic colours never mean right or wrong: feedback keeps its own colours.

export type TopicFamily = 'parts' | 'algebra' | 'number' | 'comparing' | 'shape';

export const TOPIC_FAMILIES: readonly TopicFamily[] = ['parts', 'algebra', 'number', 'comparing', 'shape'];

/**
 * Every topic id the app uses, mapped to its family: the database topic ids
 * (`BANK_TOPICS` in scripts/bank/bankRows.mjs: chapters, `dh`, `grade2`…`grade9`),
 * the bare chapter ids found in question data (`ch01`…`ch10`), and the topic
 * page node ids (`TOPIC_TREE` in src/data/topicTree.ts), and the skill-drill topic
 * ids (`place_value_number_system`, …). A generic grade pool
 * (`grade5`) is `number`. A unit test fails if a known id is missing here.
 */
export const TOPIC_FAMILY: Readonly<Record<string, TopicFamily>> = {
  // Grade 4 chapters (database topic ids)
  'ch01-05': 'number',    // Number System & Place Value
  ch06: 'comparing',      // Factors & Multiples
  'ch07-08': 'parts',     // Fractions
  'ch09-10': 'algebra',   // Operations & BODMAS
  ch11: 'number',         // Decimal Fractions
  ch12: 'number',         // Decimal Units of Measurement
  ch13: 'algebra',        // Algebraic Expressions
  ch14: 'algebra',        // Equations
  ch15: 'algebra',        // Puzzles & Magic Squares
  ch16: 'algebra',        // Sequence & Series
  ch17: 'shape',          // Measurement of Time & Calendar
  ch18: 'shape',          // Angles
  ch19: 'shape',          // Triangles
  ch20: 'shape',          // Quadrilaterals
  ch21: 'shape',          // Circle
  dh: 'shape',            // Data Handling & Graphs
  // Bare chapter ids in question data (merged into the ranges above)
  ch01: 'number', ch02: 'number', ch03: 'number', ch04: 'number', ch05: 'number',
  ch07: 'parts', ch08: 'parts',
  ch09: 'algebra', ch10: 'algebra',
  // IPM practice pools: a whole grade, so the generic family
  grade2: 'number', grade3: 'number', grade4: 'number', grade5: 'number',
  grade6: 'number', grade7: 'number', grade8: 'number', grade9: 'number',

  // Grade 2
  gr2_numbers: 'number',      // Numbers & Counting
  gr2_addition: 'number',     // Addition & Subtraction
  gr2_shapes: 'shape',        // Shapes & Measurement
  // Grade 3
  gr3_numbers: 'number',      // Numbers & Operations
  gr3_multiply: 'number',     // Multiplication & Factors
  gr3_fractions: 'parts',     // Basic Fractions
  gr3_geometry: 'shape',      // Shapes & Measurement
  // Grade 4
  gr4_numbers: 'number',
  gr4_factors: 'comparing',
  gr4_fractions: 'parts',
  gr4_operations: 'algebra',  // Operations & BODMAS
  gr4_decimals: 'number',
  gr4_units: 'number',
  gr4_algebra: 'algebra',
  gr4_equations: 'algebra',
  gr4_puzzles: 'algebra',
  gr4_sequences: 'algebra',
  gr4_time: 'shape',          // Time & Calendar
  gr4_angles: 'shape',
  gr4_triangles: 'shape',
  gr4_quads: 'shape',
  gr4_circle: 'shape',
  gr4_data: 'shape',
  gr4_squares: 'number',      // Squares & Square Roots
  gr4_ratio: 'comparing',
  gr4_ages: 'comparing',
  gr4_counting: 'number',     // Counting & Arrangements
  // Grade 5
  gr5_placevalue: 'number',
  gr5_operations1: 'number',  // Addition & Subtraction
  gr5_operations2: 'number',  // Multiplication & Division
  gr5_divisibility: 'comparing',
  gr5_integers: 'algebra',
  gr5_bodmas: 'algebra',
  gr5_squares: 'number',
  gr5_hcflcm: 'comparing',
  gr5_algebra: 'algebra',
  gr5_equations: 'algebra',
  gr5_fractions: 'parts',
  gr5_decimals: 'number',
  gr5_sequences: 'algebra',
  gr5_variation: 'comparing', // Ratio, Proportion & Variation
  gr5_percentage: 'parts',    // Percentage & Money
  gr5_profitloss: 'parts',
  gr5_interest: 'parts',
  gr5_speed: 'comparing',     // Time, Distance & Speed
  gr5_angles: 'shape',
  gr5_triangles: 'shape',
  gr5_area: 'shape',          // Area & Perimeter
  gr5_counting: 'number',     // Counting & Number Formation
  gr5_measurement: 'number',  // Measurement (units, like Decimal Units)
  gr5_mixed: 'number',        // Mixed Problem Solving (generic)
  // Grade 6
  gr6_percentages: 'parts',   // Percentages & Interest
  gr6_integers: 'algebra',    // Integers & BODMAS
  gr6_algebra: 'algebra',
  gr6_geometry: 'shape',      // Geometry & Mensuration
  gr6_fractions: 'parts',     // Fractions & Rationals
  // Grade 7
  gr7_algebra: 'algebra',
  gr7_percentages: 'parts',
  gr7_ratio: 'comparing',
  gr7_geometry: 'shape',      // Areas & Volumes
  gr7_triangles: 'shape',
  // Grade 8
  gr8_ratio: 'comparing',     // Ratio, Interest & Percent
  gr8_polynomials: 'algebra',
  gr8_linear: 'algebra',      // Linear Equations
  gr8_mensuration: 'shape',
  gr8_quads: 'shape',
  // Grade 9
  gr9_number: 'number',
  gr9_polynomials: 'algebra',
  gr9_surface: 'shape',       // Surface Areas & Volumes
  gr9_coordinate: 'shape',    // Coordinate Geometry
  // Skill-drill topics (data/skill-drills: their own ids, not the bank's)
  place_value_number_system: 'number',
  arithmetic_operations: 'number',
  fractions_decimals: 'parts',
  factors_multiples: 'comparing',
  algebra_equations: 'algebra',
  percentage_profit_loss: 'parts',
  ratio_proportion: 'comparing',
  geometry_angles: 'shape',
  area_perimeter_mensuration: 'shape',
  speed_time_distance: 'comparing',
  average_statistics: 'shape',
  squares_roots_indices: 'number',
  patterns_sequences: 'algebra',
  money_measurement: 'number',
  time_calendar_clock: 'shape',
  age_problems: 'comparing',
};

/** What a family is called above its topics (Learn, Practise, the parent report). */
export const FAMILY_TITLE: Readonly<Record<TopicFamily, string>> = {
  number: 'Number',
  algebra: 'Algebra',
  parts: 'Parts and percentages',
  comparing: 'Comparing',
  shape: 'Shape and data',
};

/** True when `topicId` has its own entry in `TOPIC_FAMILY` (no fallback used). */
export function hasTopicFamily(topicId: string): boolean {
  return Object.prototype.hasOwnProperty.call(TOPIC_FAMILY, topicId);
}

/**
 * The family of a topic id (database topic id, bare chapter id or topic node
 * id). An unknown id gets `number`, the generic family, so a screen never
 * breaks on a new topic; add new ids to `TOPIC_FAMILY`.
 */
export function topicFamily(topicId: string): TopicFamily {
  return hasTopicFamily(topicId) ? TOPIC_FAMILY[topicId] : 'number';
}

/**
 * Whole Tailwind class names for one family. Tailwind only generates classes it
 * can see written out in full, so never build `bg-topic-${family}` by string
 * concatenation: take the class from here.
 *
 * Text in a topic colour is always the deep shade, so there is no mid `text`.
 * `scope` is the CSS class that sets the family's variables (--t, --t-deep,
 * --t-wash) for the `.dots`, `.stamp` and `.tape.t2` utilities inside it.
 */
export interface TopicFamilyClasses {
  /** mid: fill only (sticker, path node) */
  bg: string;
  bgDeep: string;
  bgWash: string;
  textDeep: string;
  border: string;
  borderDeep: string;
  fill: string;
  fillDeep: string;
  fillWash: string;
  stroke: string;
  strokeDeep: string;
  scope: string;
}

const FAMILY_CLASSES: Readonly<Record<TopicFamily, TopicFamilyClasses>> = {
  parts: {
    bg: 'bg-topic-parts', bgDeep: 'bg-topic-parts-deep', bgWash: 'bg-topic-parts-wash',
    textDeep: 'text-topic-parts-deep',
    border: 'border-topic-parts', borderDeep: 'border-topic-parts-deep',
    fill: 'fill-topic-parts', fillDeep: 'fill-topic-parts-deep', fillWash: 'fill-topic-parts-wash',
    stroke: 'stroke-topic-parts', strokeDeep: 'stroke-topic-parts-deep',
    scope: 't-parts',
  },
  algebra: {
    bg: 'bg-topic-algebra', bgDeep: 'bg-topic-algebra-deep', bgWash: 'bg-topic-algebra-wash',
    textDeep: 'text-topic-algebra-deep',
    border: 'border-topic-algebra', borderDeep: 'border-topic-algebra-deep',
    fill: 'fill-topic-algebra', fillDeep: 'fill-topic-algebra-deep', fillWash: 'fill-topic-algebra-wash',
    stroke: 'stroke-topic-algebra', strokeDeep: 'stroke-topic-algebra-deep',
    scope: 't-algebra',
  },
  number: {
    bg: 'bg-topic-number', bgDeep: 'bg-topic-number-deep', bgWash: 'bg-topic-number-wash',
    textDeep: 'text-topic-number-deep',
    border: 'border-topic-number', borderDeep: 'border-topic-number-deep',
    fill: 'fill-topic-number', fillDeep: 'fill-topic-number-deep', fillWash: 'fill-topic-number-wash',
    stroke: 'stroke-topic-number', strokeDeep: 'stroke-topic-number-deep',
    scope: 't-number',
  },
  comparing: {
    bg: 'bg-topic-comparing', bgDeep: 'bg-topic-comparing-deep', bgWash: 'bg-topic-comparing-wash',
    textDeep: 'text-topic-comparing-deep',
    border: 'border-topic-comparing', borderDeep: 'border-topic-comparing-deep',
    fill: 'fill-topic-comparing', fillDeep: 'fill-topic-comparing-deep', fillWash: 'fill-topic-comparing-wash',
    stroke: 'stroke-topic-comparing', strokeDeep: 'stroke-topic-comparing-deep',
    scope: 't-comparing',
  },
  shape: {
    bg: 'bg-topic-shape', bgDeep: 'bg-topic-shape-deep', bgWash: 'bg-topic-shape-wash',
    textDeep: 'text-topic-shape-deep',
    border: 'border-topic-shape', borderDeep: 'border-topic-shape-deep',
    fill: 'fill-topic-shape', fillDeep: 'fill-topic-shape-deep', fillWash: 'fill-topic-shape-wash',
    stroke: 'stroke-topic-shape', strokeDeep: 'stroke-topic-shape-deep',
    scope: 't-shape',
  },
};

/** Whole Tailwind class names for a family (see `TopicFamilyClasses`). */
export function topicFamilyClasses(family: TopicFamily): TopicFamilyClasses {
  return FAMILY_CLASSES[family];
}

/** Whole Tailwind class names for a topic id's family. */
export function topicClasses(topicId: string): TopicFamilyClasses {
  return FAMILY_CLASSES[topicFamily(topicId)];
}
