/**
 * What each paid plan includes, in a parent's words, worked out from the plan
 * catalogue (`plans.ts`) so the pricing page, the front page and the parent
 * screens can never promise more than the entitlements give. Pure and client
 * safe. Grown-up copy only.
 */

import { LEVELS, PLANS, PLAN_ORDER, formatRupees, type PlanKey } from './plans';

/** The characters of one spoken reply, for "about N spoken replies" (design section 2.2). */
const CHARS_PER_SPOKEN_REPLY = 400;

/** The paid plans, cheapest first. */
export const PAID_PLAN_KEYS: readonly PlanKey[] = PLAN_ORDER.filter((k) => PLANS[k].priceMonthlyPaise > 0);

export function childrenIncluded(key: PlanKey): string {
  const plan = PLANS[key];
  const base = plan.childCap === 1 ? '1 child' : `Up to ${plan.childCap} children`;
  if (!plan.extraChild) return base;
  return `${base} (and up to ${plan.extraChild.max} more at ${formatRupees(plan.extraChild.priceMonthlyPaise)} a month each)`;
}

export function chatLine(key: PlanKey): string {
  return `Sparky chat: ${LEVELS[PLANS[key].level].chat.daily} messages a day for each child`;
}

export function coachLine(key: PlanKey): string {
  return `Board coach: ${LEVELS[PLANS[key].level].coach.daily} looks a day for each child`;
}

export function voiceLine(key: PlanKey): string {
  const monthly = LEVELS[PLANS[key].level].voiceChars.monthly ?? 0;
  if (monthly <= 0) return "Sparky reads aloud with the device's own voice";
  return `Sparky's own voice: about ${Math.round(monthly / CHARS_PER_SPOKEN_REPLY)} spoken replies a month for each child`;
}

export function practiceLine(key: PlanKey): string {
  const level = LEVELS[PLANS[key].level];
  if (level.practiceDailyQuestions === null && level.mockTestsPerMonth === null) {
    return 'Practice, lessons and timed mock tests with no daily limit';
  }
  return `${level.practiceDailyQuestions ?? 'Unlimited'} practice questions a day`;
}

/** The lines on a plan card, in order. */
export function planFeatureLines(key: PlanKey): string[] {
  return [
    childrenIncluded(key),
    practiceLine(key),
    chatLine(key),
    coachLine(key),
    voiceLine(key),
    'Parent dashboard and progress reports',
  ];
}

/** Rows for a side-by-side comparison of the paid plans: a label, then one cell per plan. */
export function comparisonRows(): Array<{ feature: string; cells: string[] }> {
  const keys = PAID_PLAN_KEYS;
  const level = (k: PlanKey) => LEVELS[PLANS[k].level];
  return [
    {
      feature: 'Children',
      cells: keys.map((k) => {
        const extra = PLANS[k].extraChild;
        return extra ? `${PLANS[k].childCap} (+${extra.max})` : String(PLANS[k].childCap);
      }),
    },
    { feature: 'Sparky chat a day', cells: keys.map((k) => String(level(k).chat.daily)) },
    { feature: 'Board-coach looks a day', cells: keys.map((k) => String(level(k).coach.daily)) },
    { feature: "Sparky's voice, spoken replies a month", cells: keys.map((k) => `about ${Math.round((level(k).voiceChars.monthly ?? 0) / CHARS_PER_SPOKEN_REPLY)}`) },
    { feature: 'Practice and mock tests', cells: keys.map((k) => (level(k).practiceDailyQuestions === null ? 'No daily limit' : `${level(k).practiceDailyQuestions} a day`)) },
    { feature: 'Parent dashboard', cells: keys.map(() => 'Yes') },
  ];
}
