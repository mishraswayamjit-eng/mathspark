/**
 * The kind line Sparky's hint (POST /api/ai/stuck-coach) gives when the model cannot
 * answer or the day's coaching is used up. It must be true for the question on screen:
 * a question with no real worked solution has no "first step" to look at (audit,
 * help after a miss), so it gets a line that points only at what is there.
 *
 * Pure: no file, database or network access.
 */

const WITH_STEPS =
  "I'm having a little trouble right now! 🤔 Try the hints below, or look at the first step and take it one piece at a time.";
const WITHOUT_STEPS =
  "I'm having a little trouble right now! 🤔 Try the hints below, and read the question again slowly. You can also tap Ask Sparky and we'll work it out together.";

/** The fallback line: it names the first step only when the question has a real worked solution. */
export function stuckCoachFallback(hasWorkedSteps: boolean): string {
  return hasWorkedSteps ? WITH_STEPS : WITHOUT_STEPS;
}
