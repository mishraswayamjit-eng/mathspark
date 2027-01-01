/**
 * The plan catalogue: the one place in the code that names a plan, a price or a
 * plan limit (design/SUBSCRIPTION-PLAN.md, sections 2.2 to 2.5).
 *
 * The owner accepted the STRUCTURE provisionally (Free, Solo, Family, Family
 * Plus; family plans with a child cap; per-child Sparky allowances). Every
 * price below is PROVISIONAL and will change as costs are measured. The
 * parent "Your plan" screen, the billing routes (which decide every amount on
 * the server from this file), the pricing page, the front page and the parent
 * dashboard all read their prices from here.
 *
 * Plans apply only when payments are on (`PAYMENTS_PROVIDER`, see
 * `paymentsMode.ts`). While payments are off, every child gets today's limits
 * (`entitlements.ts`), whatever this file says.
 *
 * Client safe: plain data and pure functions, no server imports.
 */

export type PlanKey = 'free' | 'solo' | 'family' | 'family_plus';
export type LevelKey = 'taste' | 'standard' | 'plus';

/** A per-child meter: a daily cap (pacing) and a monthly allowance (the worst case). */
export interface Meter {
  daily: number;
  /** `null`: no monthly allowance is set for this meter. */
  monthly: number | null;
}

/** What one child gets at a level ("Sparky allowance"). */
export interface Level {
  /** Sparky chat messages. */
  chat: Meter;
  /** Board-coach looks. */
  coach: Meter;
  /** Characters spoken live by Sarvam. 0 = the device's own voice only. */
  voiceChars: Meter;
  /** Spoken turns listened to by Sarvam (only when SARVAM_STT_ENABLED=on). 0 = the browser listens. */
  listenTurns: Meter;
  /** The smaller AI helpers: `daily` is per kind, `monthly` is all kinds together. */
  help: Meter;
  /** Practice questions a day; `null` = no plan limit (rate limits only). */
  practiceDailyQuestions: number | null;
  /** Mock tests a month; `null` = no plan limit. */
  mockTestsPerMonth: number | null;
  /** Every grade, or only the child's own grade and below. */
  allGrades: boolean;
}

export const LEVELS: Readonly<Record<LevelKey, Level>> = {
  taste: {
    chat: { daily: 3, monthly: 30 },
    coach: { daily: 3, monthly: 30 },
    voiceChars: { daily: 0, monthly: 0 },
    listenTurns: { daily: 0, monthly: 0 },
    help: { daily: 5, monthly: 50 },
    practiceDailyQuestions: 20,
    mockTestsPerMonth: 1,
    allGrades: false,
  },
  standard: {
    chat: { daily: 15, monthly: 150 },
    coach: { daily: 10, monthly: 100 },
    voiceChars: { daily: 6_000, monthly: 40_000 },
    // The design names a daily cap only.
    listenTurns: { daily: 40, monthly: null },
    help: { daily: 15, monthly: 150 },
    practiceDailyQuestions: null,
    mockTestsPerMonth: null,
    allGrades: true,
  },
  plus: {
    chat: { daily: 20, monthly: 180 },
    coach: { daily: 15, monthly: 120 },
    voiceChars: { daily: 12_000, monthly: 80_000 },
    listenTurns: { daily: 60, monthly: null },
    help: { daily: 20, monthly: 150 },
    practiceDailyQuestions: null,
    mockTestsPerMonth: null,
    allGrades: true,
  },
};

export interface Plan {
  key: PlanKey;
  /** The name a parent sees. */
  name: string;
  /** Bumped when a price or an allowance changes, so a family can keep the terms it bought. */
  version: number;
  /** Children the plan includes. */
  childCap: number;
  level: LevelKey;
  /** PROVISIONAL. Paise, 18% GST included. 0 for Free. */
  priceMonthlyPaise: number;
  /** PROVISIONAL. Paise, GST included; `null` when there is no yearly price. */
  priceYearlyPaise: number | null;
  /** A place for one more child on top of `childCap` (Family Plus only). PROVISIONAL price. */
  extraChild: { priceMonthlyPaise: number; max: number } | null;
}

export const PLANS: Readonly<Record<PlanKey, Plan>> = {
  free: {
    key: 'free', name: 'Free', version: 1, childCap: 1, level: 'taste',
    priceMonthlyPaise: 0, priceYearlyPaise: null, extraChild: null,
  },
  solo: {
    key: 'solo', name: 'Solo', version: 1, childCap: 1, level: 'standard',
    priceMonthlyPaise: 79_900, priceYearlyPaise: 879_000, extraChild: null,
  },
  family: {
    key: 'family', name: 'Family', version: 1, childCap: 2, level: 'standard',
    priceMonthlyPaise: 129_900, priceYearlyPaise: 1_429_000, extraChild: null,
  },
  family_plus: {
    key: 'family_plus', name: 'Family Plus', version: 1, childCap: 3, level: 'plus',
    priceMonthlyPaise: 249_900, priceYearlyPaise: 2_749_000,
    extraChild: { priceMonthlyPaise: 84_900, max: 2 },
  },
};

/** Cheapest first. */
export const PLAN_ORDER: readonly PlanKey[] = ['free', 'solo', 'family', 'family_plus'];

/** The most children one parent account can have, on any plan and with payments off. */
export const ACCOUNT_CHILD_LIMIT = 5;

/**
 * The free trial: days, the plan whose children cap and daily caps it uses, and
 * the share of that plan's monthly allowances it gets (7 of 30 days). Once per
 * parent email.
 */
export const TRIAL = { days: 7, plan: 'family' as PlanKey, monthlyShare: 7 / 30 } as const;

/** Days of full access after a renewal payment fails. */
export const GRACE_DAYS = 7;

export function isPlanKey(value: unknown): value is PlanKey {
  return typeof value === 'string' && Object.prototype.hasOwnProperty.call(PLANS, value);
}

/** The most children a plan can hold, extra places included, never past the account limit. */
export function planMaxChildren(key: PlanKey): number {
  const plan = PLANS[key];
  return Math.min(ACCOUNT_CHILD_LIMIT, plan.childCap + (plan.extraChild?.max ?? 0));
}

export type BillingPeriod = 'monthly' | 'yearly';

export function isBillingPeriod(value: unknown): value is BillingPeriod {
  return value === 'monthly' || value === 'yearly';
}

/** "Pay yearly, get one month free": a yearly price is this many months (design section 2.3). */
export const YEARLY_MONTHS_CHARGED = 11;

/** GST included in every price (design section 2.3). PROVISIONAL until a chartered accountant confirms. */
export const GST_RATE = 0.18;

/** The GST inside a GST-inclusive amount, in paise. */
export function gstInsidePaise(amountPaise: number): number {
  const amount = Math.max(0, Math.round(amountPaise));
  return amount - Math.round(amount / (1 + GST_RATE));
}

/**
 * A plan's price for one whole period, in paise; `null` when the plan has no
 * price for that period (Free, or a plan with no yearly price). PROVISIONAL.
 */
export function planPricePaise(key: PlanKey, period: BillingPeriod): number | null {
  const plan = PLANS[key];
  if (plan.priceMonthlyPaise <= 0) return null;
  return period === 'monthly' ? plan.priceMonthlyPaise : plan.priceYearlyPaise;
}

/**
 * One extra child place for one whole period, in paise (Family Plus only);
 * `null` when the plan has none. Yearly follows the same one-month-free rule as
 * the plans. PROVISIONAL.
 */
export function extraChildPricePaise(key: PlanKey, period: BillingPeriod): number | null {
  const extra = PLANS[key].extraChild;
  if (!extra) return null;
  return period === 'monthly' ? extra.priceMonthlyPaise : extra.priceMonthlyPaise * YEARLY_MONTHS_CHARGED;
}

/** Rupees from paise for a parent-facing line: "₹849", "₹1,299". */
export function formatRupees(paise: number): string {
  const rupees = Math.round(paise / 100);
  return `\u20B9${rupees.toLocaleString('en-IN')}`;
}
