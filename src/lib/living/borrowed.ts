/**
 * Borrowed chapters: which Grade 5 chapter(s) each Grade 4 topic borrows its Living Maths
 * boards from (design/living-maths/G4-PLAN.md, Phase 0).
 *
 * Every board serves Grade 5 chapters (its `nodes`), and some boards teach a chapter in their
 * own way (the bar board's recipes, the expressions board's number line, the ledger's
 * discount rule all look at the chapter). So a Grade 4 question is asked of the boards exactly
 * as a question in the Grade 5 chapter listed here would be, trying each listed chapter in
 * turn; the first that makes a scene wins. Borrowing changes only which boards are tried:
 * every truth check and the keyed-answer match stay exactly as they are.
 *
 * The registry (./registry.ts) borrows only while `LIVING_GRADES` includes 4 (./grades.ts);
 * the census (scripts/living/census.ts) reads the same table. This is the single source:
 * change a topic's chapters here and both move together (and the Grade 4 census floors in
 * src/lib/__tests__/livingCensusG4.test.ts say what it did).
 *
 * Order matters: the first chapter that makes a scene wins. A topic with no fitting Grade 5
 * chapter lists the nearest ones; the census shows how little they serve.
 *
 * Time, Data and Counting also borrow gr5_operations1 (1 Jan 2027): there a lesson whose whole
 * working is one expression (days in a holiday, an average, fence posts) plays on the
 * order-of-operations board. Other topics were tried the same way and left out: the scenes were
 * true but often not the topic's own method ("180 − 90 − 50 − 8" for an angle).
 *
 * Equations also borrows gr5_algebra (2 Jan 2027, r43-lm-g4), tried after gr5_equations: Grade 4
 * equations lessons often work a story backwards in plain sums ("[(3 + 1) × 2 + 1] × 2") or put a
 * value into one side of an equation; the expressions board teaches exactly those lines (+5).
 */

export const BORROWED_CHAPTERS: Readonly<Record<string, readonly string[]>> = {
  gr4_numbers: ['gr5_placevalue'],
  gr4_factors: ['gr5_hcflcm', 'gr5_divisibility'],
  gr4_fractions: ['gr5_fractions'],
  gr4_operations: ['gr5_operations1', 'gr5_operations2', 'gr5_bodmas', 'gr5_variation'],
  gr4_decimals: ['gr5_decimals'],
  gr4_units: ['gr5_measurement', 'gr5_variation'],
  gr4_algebra: ['gr5_algebra', 'gr5_placevalue', 'gr5_area'],
  gr4_equations: ['gr5_equations', 'gr5_algebra'],
  gr4_puzzles: ['gr5_bodmas', 'gr5_operations2', 'gr5_mixed'],
  gr4_sequences: ['gr5_sequences', 'gr5_placevalue'],
  gr4_time: ['gr5_measurement', 'gr5_operations1'],
  gr4_angles: ['gr5_angles'],
  gr4_triangles: ['gr5_triangles', 'gr5_angles'],
  gr4_quads: ['gr5_area', 'gr5_angles'],
  gr4_circle: ['gr5_area', 'gr5_angles'],
  gr4_data: ['gr5_mixed', 'gr5_percentage', 'gr5_operations1'],
  gr4_squares: ['gr5_squares'],
  gr4_ratio: ['gr5_variation'],
  gr4_ages: ['gr5_operations1', 'gr5_equations', 'gr5_mixed'],
  gr4_counting: ['gr5_counting', 'gr5_operations1'],
};

/** The chapters a topic borrows, or an empty list (a board's own chapter, or a topic with none). */
export function borrowedChapters(node: string): readonly string[] {
  return Object.prototype.hasOwnProperty.call(BORROWED_CHAPTERS, node) ? BORROWED_CHAPTERS[node] : [];
}
