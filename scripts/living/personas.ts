/**
 * Planning only: which Grade 5 chapter each Grade 4 topic would borrow its boards from.
 *
 * Every Living Maths board is gated to Grade 5 chapters (its `nodes`), and some boards also
 * teach a chapter in their own way (the bar board's recipes, the expressions board's number
 * line, the ledger's discount rule all look at the chapter). To ask "what would the boards
 * we already have serve in Grade 4?" the census (./census.ts, `asIf`) asks the registry
 * exactly as the lesson route does, but with the Grade 5 chapter listed here in place of the
 * Grade 4 one, trying each in turn. Every truth check and the keyed-answer match stay as
 * they are. The app does not read this file: Grade 4 children see no Living scene until a
 * board's chapters include a Grade 4 topic (see design/living-maths/G4-PLAN.md).
 *
 * Order matters: the first chapter that makes a scene wins. A topic with no fitting Grade 5
 * chapter lists the nearest ones; the census shows how little they serve.
 */

export const G4_PERSONAS: Readonly<Record<string, readonly string[]>> = {
  gr4_numbers: ['gr5_placevalue'],
  gr4_factors: ['gr5_hcflcm', 'gr5_divisibility'],
  gr4_fractions: ['gr5_fractions'],
  gr4_operations: ['gr5_operations1', 'gr5_operations2', 'gr5_bodmas'],
  gr4_decimals: ['gr5_decimals'],
  gr4_units: ['gr5_measurement'],
  gr4_algebra: ['gr5_algebra'],
  gr4_equations: ['gr5_equations'],
  gr4_puzzles: ['gr5_bodmas', 'gr5_mixed'],
  gr4_sequences: ['gr5_sequences'],
  gr4_time: ['gr5_measurement', 'gr5_speed'],
  gr4_angles: ['gr5_angles'],
  gr4_triangles: ['gr5_triangles', 'gr5_angles'],
  gr4_quads: ['gr5_area', 'gr5_angles'],
  gr4_circle: ['gr5_area', 'gr5_angles'],
  gr4_data: ['gr5_mixed', 'gr5_percentage'],
  gr4_squares: ['gr5_squares'],
  gr4_ratio: ['gr5_variation'],
  gr4_ages: ['gr5_operations1', 'gr5_equations', 'gr5_mixed'],
  gr4_counting: ['gr5_counting'],
};
