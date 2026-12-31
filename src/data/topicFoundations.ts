// Foundation topics and the topics that build on them, for Home's "readiness"
// rule (src/lib/brain/topicScore.ts): a child who is already strong on a topic
// that builds on a foundation is not sent back to start that foundation.
//
// Kept deliberately small: only the basic operations, which every later Grade 5
// topic uses. The concept graph in data/dependency-graph.json is finer-grained
// (88 concepts across grades) and is not mapped to topic-tree nodes, so it is not
// used here. Grades with no entry get no readiness adjustment.
//
// Judgement, not measured: review with a teacher before adding more.

/** Foundation node id -> topic-tree node ids that build on it. */
export const FOUNDATION_FOR: Readonly<Record<string, readonly string[]>> = {
  // Addition & Subtraction
  gr5_operations1: [
    'gr5_operations2', 'gr5_integers', 'gr5_bodmas', 'gr5_decimals', 'gr5_fractions',
    'gr5_equations', 'gr5_sequences', 'gr5_speed', 'gr5_profitloss', 'gr5_area',
  ],
  // Multiplication & Division
  gr5_operations2: [
    'gr5_divisibility', 'gr5_hcflcm', 'gr5_squares', 'gr5_bodmas', 'gr5_fractions',
    'gr5_decimals', 'gr5_equations', 'gr5_percentage', 'gr5_profitloss', 'gr5_interest',
    'gr5_speed', 'gr5_variation', 'gr5_area',
  ],
};
