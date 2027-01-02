/**
 * Does a question have a real worked solution?
 *
 * A step counts only when it is more than a line that names the option letter
 * ("The answer is C.") or says "apply the method". The rule is the integrity audit's
 * (scripts/audit/content_integrity.py FILLER_STEP and real_steps; design/INTEGRITY-AUDIT.md
 * B1): keep the two in step. It decides what a child can be left with after a miss, so
 * it is used where a question with no solution must not be served (generated mock
 * papers, src/lib/mockTest.ts) or where a fallback must not point at steps that are not
 * there (Sparky's hint, src/app/api/ai/stuck-coach).
 *
 * Pure: no file, database or network access. Safe for server and client code.
 */

/** A step that only names the option letter ("The answer is C.") or says "apply the method". */
export const FILLER_STEP = new RegExp(
  '^(?:(?:so,? )?(?:the )?(?:correct )?(?:answer|option) (?:is )?:? ?\\(?[a-d]\\)?\\.?!?'
  + '|answer:? ?\\(?[a-d]\\)?\\.?|apply the relevant formula or method to compute the answer\\.?'
  + '|solve (?:it )?step by step\\.?)$',
  'i',
);

function norm(s: unknown): string {
  return String(s ?? '').replace(/\s+/g, ' ').trim();
}

/** The words of one stored step (a string, or `{ text, instruction, latex, math }`). */
export function stepLine(step: unknown): string {
  if (typeof step === 'string') return norm(step);
  if (!step || typeof step !== 'object') return '';
  const s = step as Record<string, unknown>;
  return norm([s.text, s.instruction, s.latex, s.math].filter((p) => typeof p === 'string' && p !== '').join(' '));
}

/** How many real worked steps a list holds (anything that is not a list holds none). */
export function realStepCount(steps: unknown): number {
  if (!Array.isArray(steps)) return 0;
  let n = 0;
  for (const s of steps) {
    const line = stepLine(s);
    if (line && !FILLER_STEP.test(line)) n++;
  }
  return n;
}

/** True when the steps hold at least one real worked step. */
export function hasWorkedSolution(steps: unknown): boolean {
  return realStepCount(steps) > 0;
}
