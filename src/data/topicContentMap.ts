/**
 * Which learning content belongs to which Grade 4 and Grade 5 topic-tree node.
 *
 * Built by reading the content itself (src/data/lessonTopics.ts,
 * src/data/handsOn/fractions.json, data/skill-drills.json, data/math-stories.json,
 * data/strategy-bank.json, data/concept_flashcards_all_grades.json) against the
 * Grade 4 and Grade 5 nodes in src/data/topicTree.ts. A field is present only
 * where the content really is about that node and made for its grade; nothing is
 * guessed, so gaps are real gaps. src/lib/__tests__/topicContentLinks.test.ts
 * checks that every link a Grade 4 or Grade 5 topic page offers opens something.
 *
 * Other grades have no entry and so get no content actions.
 * The topic page (src/app/(app)/topic/[nodeId]) reads every field; the
 * next-action rules read all but conceptTrainerSlug, exampleTopic and the
 * `extra…` fields.
 *
 * Server-side use only (it reads the hands-on lesson list through
 * src/lib/handsOn/partition.ts). Do not import it into a client component.
 */

import { HANDS_ON_LESSONS } from '@/lib/handsOn/partition';

export interface TopicContent {
  /** Concept lesson slug (src/data/lessonTopics.ts) → /learn/lessons/[slug]. */
  lessonSlug?: string;
  /** More concept lessons about this node, shown on the topic page only. */
  extraLessonSlugs?: string[];
  /** Hands-on lesson ids, in teaching order → /learn/hands-on/[id]. */
  handsOnLessonIds?: string[];
  /** Skill-drill topic (data/skill-drills.json). */
  drillTopicId?: string;
  /**
   * The lowest drill level the child of this node's grade is shown: its
   * gradeRange covers the grade and it has sessions once the grade's band is
   * applied (src/lib/drillBand.ts). That level is always open: the lowest level
   * shown needs nothing finished first (src/lib/drillUnlock.ts). Higher levels
   * unlock on the device, in localStorage where the server cannot see it, so
   * they are never linked to.
   */
  drillLevelId?: string;
  /**
   * `topicId` values in data/math-stories.json. Only the stories tagged for the
   * node's grade are shown.
   */
  storyTopicIds?: string[];
  /**
   * Strategy ids (data/strategy-bank.json) that are a trick for this topic and
   * cover the node's grade, simplest first: the first one the child has not
   * opened is the one suggested.
   */
  strategyIds?: string[];
  /** Flashcard deck of the node's grade (`topicId` in data/concept_flashcards_all_grades.json). */
  flashcardTopicId?: string;
  /** More flashcard decks of the node's grade, shown on the topic page only. */
  extraFlashcardTopicIds?: string[];
  /** Concept trainer slug (src/data/conceptTrainers.ts) → /learn/concept-trainer/[slug]. */
  conceptTrainerSlug?: string;
  /**
   * `topic` in data/worked-examples.json about this node. The topic page shows it
   * only when that topic has examples for the node's grade; the next-action
   * rules do not read it.
   */
  exampleTopic?: string;
}

function handsOnFractionsFor(grade: number): string[] {
  return HANDS_ON_LESSONS.filter((l) => l.grades.indexOf(grade) !== -1).map((l) => l.id);
}

const GRADE5_HANDS_ON_FRACTIONS: string[] = handsOnFractionsFor(5);
const GRADE4_HANDS_ON_FRACTIONS: string[] = handsOnFractionsFor(4);

/**
 * Grade 4. No worked examples exist for Grade 4, so no node has exampleTopic.
 * Left out on purpose, as not right for Grade 4:
 *   - the Ratios lesson (one of its five levels is percentages, another profit
 *     sharing; Grade 4 learns neither), so Ratio has no lesson;
 *   - the story "Tree Branching — Powers of 2" (tagged squares, but it teaches
 *     powers and indices, not squares);
 *   - "India by Numbers" (speed and square roots of millions) and
 *     "Virat's Strike Rate" (percentages);
 *   - the trick "Squaring Numbers Near 50" (made for Grade 5 and up);
 *   - percentage, speed and average drills (no question in the Grade 4 band);
 *   - the time, angles, triangles and quadrilaterals drills, and Level 1 of the
 *     fractions drill: too few of their Grade 4-band questions have real hints
 *     and a worked solution to fill a session (src/lib/drillHelp.ts, Jan 2027).
 * Puzzles, Data Handling, Ages and Counting have no lesson; Data Handling has
 * nothing besides practice.
 */
const GRADE4_CONTENT: Record<string, TopicContent> = {
  gr4_numbers: {
    lessonSlug: 'place-value',
    drillTopicId: 'place_value_number_system',
    drillLevelId: 'L2',
    flashcardTopicId: 'numbers',
    extraFlashcardTopicIds: ['roman'],
  },
  gr4_factors: {
    lessonSlug: 'factors-primes',
    extraLessonSlugs: ['hcf-lcm'],
    drillTopicId: 'factors_multiples',
    drillLevelId: 'L1',
    strategyIds: ['STR_024'],
    flashcardTopicId: 'factors',
  },
  gr4_fractions: {
    lessonSlug: 'fractions',
    handsOnLessonIds: GRADE4_HANDS_ON_FRACTIONS,
    drillTopicId: 'fractions_decimals',
    drillLevelId: 'L2',
    storyTopicIds: ['fractions'],
    strategyIds: ['STR_026'],
    flashcardTopicId: 'fractions',
    conceptTrainerSlug: 'fractions-g4',
  },
  gr4_operations: {
    lessonSlug: 'bodmas',
    extraLessonSlugs: ['multiplication-division', 'addition-subtraction'],
    drillTopicId: 'arithmetic_operations',
    drillLevelId: 'L2',
    strategyIds: ['STR_017', 'STR_016', 'STR_014', 'STR_030'],
    flashcardTopicId: 'bodmas',
  },
  gr4_decimals: {
    lessonSlug: 'decimals',
    drillTopicId: 'fractions_decimals',
    drillLevelId: 'L2',
    flashcardTopicId: 'decimals',
  },
  gr4_units: {
    drillTopicId: 'money_measurement',
    drillLevelId: 'L2',
    // "The Rupee's Journey": 1 rupee = 100 paise, and sums of coins.
    storyTopicIds: ['decimals'],
    strategyIds: ['STR_028'],
    flashcardTopicId: 'measurement',
  },
  gr4_algebra: {
    lessonSlug: 'algebraic-expressions',
    drillTopicId: 'algebra_equations',
    drillLevelId: 'L1',
    flashcardTopicId: 'algebra',
  },
  gr4_equations: {
    lessonSlug: 'equations',
    drillTopicId: 'algebra_equations',
    drillLevelId: 'L1',
    strategyIds: ['STR_007'],
    flashcardTopicId: 'algebra',
  },
  gr4_puzzles: {
    flashcardTopicId: 'magic_squares',
  },
  gr4_sequences: {
    lessonSlug: 'sequences',
    // No drill: with the one-grade-below floor (1 Jan 2027) the patterns drill has no
    // Grade 4 session left (its questions are Grade 2 or Grade 6 and above).
    storyTopicIds: ['patterns'],
    flashcardTopicId: 'sequences',
  },
  gr4_time: {
    lessonSlug: 'time-calendar',
    strategyIds: ['STR_032'],
    flashcardTopicId: 'time_calendar',
  },
  gr4_angles: {
    lessonSlug: 'geometry',
    // "Rangoli Symmetry": a pattern repeats every 360° ÷ n.
    storyTopicIds: ['geometry'],
    flashcardTopicId: 'angles',
  },
  gr4_triangles: {
    lessonSlug: 'geometry',
    flashcardTopicId: 'triangles',
  },
  gr4_quads: {
    lessonSlug: 'geometry',
    extraLessonSlugs: ['area-perimeter'],
    flashcardTopicId: 'quadrilaterals',
  },
  gr4_circle: {
    // Grade 4 circle questions use radius, π = 22/7, circumference and area:
    // the "Circles" level of this lesson.
    lessonSlug: 'area-perimeter',
    flashcardTopicId: 'circles',
  },
  // No lesson, flashcards, drill (the average drill has nothing in the Grade 4
  // band), story or trick is about reading data for Grade 4: practice only.
  gr4_data: {},
  gr4_squares: {
    lessonSlug: 'squares-roots',
    drillTopicId: 'squares_roots_indices',
    drillLevelId: 'L1',
  },
  gr4_ratio: {
    drillTopicId: 'ratio_proportion',
    drillLevelId: 'L1',
    storyTopicIds: ['ratio'],
  },
  gr4_ages: {
    drillTopicId: 'age_problems',
    drillLevelId: 'L1',
  },
  gr4_counting: {
    storyTopicIds: ['counting'],
  },
};

const GRADE5_CONTENT: Record<string, TopicContent> = {
  gr5_placevalue: {
    lessonSlug: 'place-value',
    drillTopicId: 'place_value_number_system',
    drillLevelId: 'L2',
    exampleTopic: 'place_value',
  },
  gr5_operations1: {
    lessonSlug: 'addition-subtraction',
    drillTopicId: 'arithmetic_operations',
    drillLevelId: 'L2',
    strategyIds: ['STR_017'],
  },
  gr5_operations2: {
    lessonSlug: 'multiplication-division',
    drillTopicId: 'arithmetic_operations',
    drillLevelId: 'L2',
    strategyIds: ['STR_016', 'STR_014', 'STR_030', 'STR_023'],
  },
  gr5_divisibility: {
    lessonSlug: 'factors-primes',
    drillTopicId: 'factors_multiples',
    drillLevelId: 'L2',
    strategyIds: ['STR_024', 'STR_025'],
  },
  gr5_integers: {
    lessonSlug: 'integers',
    storyTopicIds: ['integers'],
  },
  gr5_bodmas: {
    lessonSlug: 'bodmas',
    drillTopicId: 'arithmetic_operations',
    drillLevelId: 'L2',
    exampleTopic: 'bodmas',
  },
  gr5_squares: {
    lessonSlug: 'squares-roots',
    drillTopicId: 'squares_roots_indices',
    drillLevelId: 'L1',
    storyTopicIds: ['squares'],
    strategyIds: ['STR_015'],
    exampleTopic: 'squares',
  },
  gr5_hcflcm: {
    lessonSlug: 'hcf-lcm',
    drillTopicId: 'factors_multiples',
    drillLevelId: 'L2',
    flashcardTopicId: 'lcmhcf',
    exampleTopic: 'hcf_lcm',
  },
  gr5_algebra: {
    lessonSlug: 'algebraic-expressions',
    drillTopicId: 'algebra_equations',
    drillLevelId: 'L2',
    flashcardTopicId: 'alg',
    exampleTopic: 'algebra',
  },
  gr5_equations: {
    lessonSlug: 'equations',
    drillTopicId: 'algebra_equations',
    drillLevelId: 'L2',
  },
  gr5_fractions: {
    lessonSlug: 'fractions',
    handsOnLessonIds: GRADE5_HANDS_ON_FRACTIONS,
    drillTopicId: 'fractions_decimals',
    drillLevelId: 'L2',
    storyTopicIds: ['fractions'],
    strategyIds: ['STR_026'],
    conceptTrainerSlug: 'fractions-g5',
    exampleTopic: 'fractions',
  },
  gr5_decimals: {
    lessonSlug: 'decimals',
    drillTopicId: 'fractions_decimals',
    drillLevelId: 'L2',
    flashcardTopicId: 'dec',
  },
  gr5_sequences: {
    lessonSlug: 'sequences',
    drillTopicId: 'patterns_sequences',
    drillLevelId: 'L2',
    storyTopicIds: ['patterns'],
    exampleTopic: 'patterns',
  },
  gr5_variation: {
    lessonSlug: 'ratios',
    drillTopicId: 'ratio_proportion',
    drillLevelId: 'L1',
    storyTopicIds: ['ratio'],
    exampleTopic: 'ratio',
  },
  gr5_percentage: {
    lessonSlug: 'percentage',
    drillTopicId: 'percentage_profit_loss',
    drillLevelId: 'L1',
    storyTopicIds: ['percentage'],
    strategyIds: ['STR_009', 'STR_031'],
    flashcardTopicId: 'pct',
    conceptTrainerSlug: 'percent',
  },
  gr5_profitloss: {
    lessonSlug: 'profit-loss',
    drillTopicId: 'percentage_profit_loss',
    drillLevelId: 'L1',
    strategyIds: ['STR_031'],
    flashcardTopicId: 'pl',
  },
  gr5_interest: {
    lessonSlug: 'simple-interest',
    flashcardTopicId: 'si',
  },
  gr5_speed: {
    lessonSlug: 'speed-distance-time',
    drillTopicId: 'speed_time_distance',
    drillLevelId: 'L1',
    storyTopicIds: ['speed_distance'],
    flashcardTopicId: 'speed',
  },
  gr5_angles: {
    lessonSlug: 'geometry',
    drillTopicId: 'geometry_angles',
    drillLevelId: 'L2',
  },
  gr5_triangles: {
    lessonSlug: 'geometry',
    drillTopicId: 'geometry_angles',
    drillLevelId: 'L2',
  },
  gr5_area: {
    lessonSlug: 'area-perimeter',
    drillTopicId: 'area_perimeter_mensuration',
    drillLevelId: 'L1',
    storyTopicIds: ['mensuration'],
    strategyIds: ['STR_029'],
  },
};

export const TOPIC_CONTENT_MAP: Record<string, TopicContent> = { ...GRADE4_CONTENT, ...GRADE5_CONTENT };

const NO_CONTENT: TopicContent = {};

/** The content mapped to a tree node. An empty object when nothing is mapped. */
export function getTopicContent(nodeId: string): TopicContent {
  return Object.prototype.hasOwnProperty.call(TOPIC_CONTENT_MAP, nodeId)
    ? TOPIC_CONTENT_MAP[nodeId]
    : NO_CONTENT;
}
