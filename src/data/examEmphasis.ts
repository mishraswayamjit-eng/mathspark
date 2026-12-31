// The owner's view of which topics are the core of the IPM paper, for ranking
// Home's recommendations (src/lib/brain/examWeight.ts). Owner decision, 31 Dec 2026.
//
// Grade 5: the past papers alone put Numbers & Place Value, Fractions, Area,
// Decimals and Percentage on top. The owner's judgement is that these overlap
// with Grade 4, and that the real core of the Grade 5 paper is the topics in the
// first tier below. Divisibility, Triangles and Integers have no past-paper
// question filed under them (the papers' questions are filed with neighbouring
// topics), so the counts understate them: they sit just under the core.
//
// A tier always outranks the tier under it. Inside a tier the past-paper and
// syllabus figures still decide the order (see TIER_DATA_SPREAD in examWeight.ts).
// A grade that is not listed here is weighed by the figures alone.

export type ExamTier = 'core' | 'nearCore' | 'overlap' | 'basics' | 'basicsLow';

/** The level of each tier. Gaps are wide enough that the data never lifts a topic past the tier above. */
export const TIER_LEVEL: Record<ExamTier, number> = {
  core: 1,
  nearCore: 0.85,
  overlap: 0.7,
  basics: 0.5,
  basicsLow: 0.3,
};

export const EXAM_TIERS: Record<number, Record<string, ExamTier>> = {
  5: {
    gr5_equations: 'core',
    gr5_squares: 'core',
    gr5_profitloss: 'core',
    gr5_hcflcm: 'core',
    gr5_interest: 'core',
    gr5_variation: 'core',
    gr5_angles: 'core',
    gr5_speed: 'core',
    gr5_algebra: 'core',
    gr5_bodmas: 'core',
    gr5_sequences: 'core',

    gr5_divisibility: 'nearCore',
    gr5_triangles: 'nearCore',
    gr5_integers: 'nearCore',

    gr5_placevalue: 'overlap',
    gr5_fractions: 'overlap',
    gr5_decimals: 'overlap',
    gr5_percentage: 'overlap',
    gr5_area: 'overlap',

    gr5_operations2: 'basics',
    gr5_operations1: 'basicsLow',
  },
};
