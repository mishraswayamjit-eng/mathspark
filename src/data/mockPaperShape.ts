// How a generated test (quick, half, full and the 40-question mock) shares its
// questions out across topics, for the grades whose paper shape has been measured.
// Other grades build their tests from `examWeight` in topicTree.ts.
//
// Each row names a topic-tree node and its weight. Weights are relative: a paper of
// N questions gives a topic weight / (sum of weights) x N questions, rounded up or
// down at random in proportion to what it is owed (see `shapeCounts` in
// src/lib/mockTest.ts). So a weight of 0.5 per 40 puts the topic on about every
// other 40-question paper, and every topic with a weight can appear on a short test.
//
// This file does NOT feed Home's recommendations: those use
// src/lib/brain/examWeight.ts and src/data/examEmphasis.ts.

export interface ShapeRow {
  /** Topic-tree node id (src/data/topicTree.ts). Never an extra-practice node. */
  node: string;
  /** Relative weight. Blueprint shapes: questions per 40-question paper; audited: paper shares. */
  weight: number;
}

/**
 * The hand-set blueprint shapes (questions per 40-question paper). Not the
 * default since Jan 2027: they build the tests only with MOCK_AUDITED_WEIGHTS=off.
 *
 * Grade 5: 18 topics, about two questions each; Numbers + Place value and
 * Perimeter + Area share a topic here, hence the 4s (the Std V finals 2016-2025
 * have 20 chapters of about two questions each).
 *
 * Grade 4: the hand-set mock blueprint, with room made for the four topics of the
 * `grade4` pool that it used to leave out (Jan 2027). Numbers' 5 used to include
 * squares, which now have their own pool, so 2 of them move to Squares. Counting,
 * and one question shared by Ages and Ratio, take one each from Quadrilaterals and
 * Decimals, the two slots (after Numbers) the topic audit found most over-weighted.
 * Data Handling has no slot: the papers do not test it.
 */
const BLUEPRINT_SHAPE: Record<number, ShapeRow[]> = {
  4: [
    { node: 'gr4_numbers', weight: 3 },
    { node: 'gr4_factors', weight: 4 },
    { node: 'gr4_fractions', weight: 3 },
    { node: 'gr4_operations', weight: 3 },
    { node: 'gr4_decimals', weight: 2 },
    { node: 'gr4_units', weight: 2 },
    { node: 'gr4_algebra', weight: 2 },
    { node: 'gr4_equations', weight: 3 },
    { node: 'gr4_puzzles', weight: 3 },
    { node: 'gr4_sequences', weight: 2 },
    { node: 'gr4_time', weight: 2 },
    { node: 'gr4_angles', weight: 2 },
    { node: 'gr4_triangles', weight: 2 },
    { node: 'gr4_quads', weight: 2 },
    { node: 'gr4_circle', weight: 1 },
    { node: 'gr4_squares', weight: 2 },
    { node: 'gr4_counting', weight: 1 },
    { node: 'gr4_ages', weight: 0.5 },
    { node: 'gr4_ratio', weight: 0.5 },
  ], // Total: 40
  5: [
    { node: 'gr5_placevalue', weight: 4 },
    { node: 'gr5_sequences', weight: 2 },
    { node: 'gr5_squares', weight: 2 },
    { node: 'gr5_operations1', weight: 2 },
    { node: 'gr5_operations2', weight: 2 },
    { node: 'gr5_bodmas', weight: 2 },
    { node: 'gr5_equations', weight: 2 },
    { node: 'gr5_algebra', weight: 2 },
    { node: 'gr5_hcflcm', weight: 2 },
    { node: 'gr5_fractions', weight: 2 },
    { node: 'gr5_decimals', weight: 2 },
    { node: 'gr5_variation', weight: 2 },
    { node: 'gr5_percentage', weight: 2 },
    { node: 'gr5_profitloss', weight: 2 },
    { node: 'gr5_interest', weight: 2 },
    { node: 'gr5_speed', weight: 2 },
    { node: 'gr5_angles', weight: 2 },
    { node: 'gr5_area', weight: 4 },
  ], // Total: 40
};

/**
 * The default (owner decision, Jan 2027): each topic's share of the ten papers per grade (2016-2025),
 * from the Grade 4 / Grade 5 topic audit (31 Dec 2026, section 6b, "Proposed weight").
 * Differences of a point or two are within the audit's margin (about +-2 points).
 *
 * Grade 4 Ratio and Data Handling have no paper question filed under them (the six
 * unitary-method questions are filed under Operations and Units), so they get no
 * slot here: Ratio leaves Grade 4 tests (accepted by the owner). Set
 * MOCK_AUDITED_WEIGHTS=off to go back to the blueprint shapes.
 */
const AUDITED_SHAPE: Record<number, ShapeRow[]> = {
  4: [
    { node: 'gr4_factors', weight: 0.143 },
    { node: 'gr4_operations', weight: 0.098 },
    { node: 'gr4_numbers', weight: 0.078 },
    { node: 'gr4_puzzles', weight: 0.065 },
    { node: 'gr4_equations', weight: 0.063 },
    { node: 'gr4_algebra', weight: 0.058 },
    { node: 'gr4_fractions', weight: 0.058 },
    { node: 'gr4_time', weight: 0.058 },
    { node: 'gr4_sequences', weight: 0.053 },
    { node: 'gr4_angles', weight: 0.048 },
    { node: 'gr4_decimals', weight: 0.048 },
    { node: 'gr4_units', weight: 0.048 },
    { node: 'gr4_squares', weight: 0.045 },
    { node: 'gr4_quads', weight: 0.043 },
    { node: 'gr4_triangles', weight: 0.038 },
    { node: 'gr4_counting', weight: 0.025 },
    { node: 'gr4_circle', weight: 0.020 },
    { node: 'gr4_ages', weight: 0.013 },
  ],
  5: [
    { node: 'gr5_area', weight: 0.105 },
    { node: 'gr5_placevalue', weight: 0.100 },
    { node: 'gr5_fractions', weight: 0.065 },
    { node: 'gr5_angles', weight: 0.058 },
    { node: 'gr5_hcflcm', weight: 0.055 },
    { node: 'gr5_interest', weight: 0.055 },
    { node: 'gr5_variation', weight: 0.055 },
    { node: 'gr5_equations', weight: 0.052 },
    { node: 'gr5_percentage', weight: 0.052 },
    { node: 'gr5_squares', weight: 0.052 },
    { node: 'gr5_bodmas', weight: 0.050 },
    { node: 'gr5_decimals', weight: 0.050 },
    { node: 'gr5_sequences', weight: 0.050 },
    { node: 'gr5_speed', weight: 0.048 },
    { node: 'gr5_algebra', weight: 0.045 },
    { node: 'gr5_profitloss', weight: 0.045 },
    { node: 'gr5_operations2', weight: 0.043 },
    { node: 'gr5_operations1', weight: 0.020 },
  ],
};

/**
 * True when the audited shapes build the tests: the default. The env setting
 * MOCK_AUDITED_WEIGHTS=off (or false, 0, no) is the kill switch back to the
 * blueprint shapes; any other value, or none, keeps the audited shapes.
 */
export function isAuditedMockWeightsOn(): boolean {
  const v = process.env.MOCK_AUDITED_WEIGHTS;
  if (!v) return true;
  const s = v.trim().toLowerCase();
  return !(s === 'off' || s === 'false' || s === '0' || s === 'no');
}

/**
 * The paper shape for a grade, or null where none has been measured (the grade's
 * tests are then built from topicTree `examWeight`). `audited` defaults to the switch.
 */
export function paperShape(grade: number, audited: boolean = isAuditedMockWeightsOn()): ShapeRow[] | null {
  const table = audited ? AUDITED_SHAPE : BLUEPRINT_SHAPE;
  return table[grade] ?? null;
}
