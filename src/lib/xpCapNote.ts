/**
 * Saying kindly why a session earned less XP than it would have: the day's XP cap
 * (`DAILY_XP_CAP` in src/lib/leaderboard.ts) was reached.
 *
 * Presentation only. Nothing here decides how much XP is credited; the routes that
 * credit XP report, beside the amount, whether the cap held some back (`xpCapped`),
 * and end screens show the line below when it did.
 *
 * Pure: no database. Safe for server and client code.
 */

/** The line when the cap was reached and nothing more was earned this session (the daily challenge's wording). */
export const DAILY_XP_ALL_EARNED_LINE = "You have earned all of today's XP already. Brilliant work!";

/** The line when this session earned some XP and then reached the cap. */
export const DAILY_XP_NOW_ALL_EARNED_LINE = "That's all of today's XP earned. Brilliant work!";

/**
 * True when the cap held back some of the XP asked for: there was XP to credit and
 * less than that was credited. False when there was nothing to credit (a miss, a tap
 * that was too quick), so a miss is never explained as the cap.
 */
export function heldBackByDailyCap(asked: number, credited: number): boolean {
  return asked > 0 && credited < asked;
}

/**
 * The kind line for an end screen, or '' when the cap played no part.
 * `xpThisSession` is the XP the screen shows as earned.
 */
export function dailyXpCapLine(capped: boolean, xpThisSession: number): string {
  if (!capped) return '';
  return xpThisSession > 0 ? DAILY_XP_NOW_ALL_EARNED_LINE : DAILY_XP_ALL_EARNED_LINE;
}
