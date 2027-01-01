import { describe, expect, it } from 'vitest';
import {
  ACCOUNT_CHILD_LIMIT,
  GRACE_DAYS,
  LEVELS,
  PLANS,
  PLAN_ORDER,
  TRIAL,
  formatRupees,
  isPlanKey,
  planMaxChildren,
  type LevelKey,
  type Meter,
} from '@/lib/billing/plans';
import { readPaymentsMode } from '@/lib/billing/paymentsMode';

// The plan catalogue (src/lib/billing/plans.ts): the structure the owner
// accepted provisionally. Prices are provisional, so these checks hold the
// shape and the order of the plans, not the figures.

const METERS = ['chat', 'coach', 'voiceChars', 'listenTurns', 'help'] as const;
const LEVEL_ORDER: LevelKey[] = ['taste', 'standard', 'plus'];

describe('the plan catalogue', () => {
  it('has Free, Solo, Family and Family Plus, cheapest first, each under its own key', () => {
    expect(PLAN_ORDER).toEqual(['free', 'solo', 'family', 'family_plus']);
    expect(Object.keys(PLANS).sort()).toEqual([...PLAN_ORDER].sort());
    for (const key of PLAN_ORDER) {
      expect(PLANS[key].key).toBe(key);
      expect(PLANS[key].name.length).toBeGreaterThan(0);
      expect(PLANS[key].version).toBeGreaterThanOrEqual(1);
      expect(isPlanKey(key)).toBe(true);
    }
    expect(isPlanKey('unlimited')).toBe(false);
    expect(isPlanKey('toString')).toBe(false);
  });

  it('prices: Free costs nothing; paid plans rise with the tier; yearly is cheaper than 12 months', () => {
    expect(PLANS.free.priceMonthlyPaise).toBe(0);
    expect(PLANS.free.priceYearlyPaise).toBeNull();
    const paid = PLAN_ORDER.filter((k) => k !== 'free');
    for (let i = 0; i < paid.length; i++) {
      const p = PLANS[paid[i]];
      expect(Number.isInteger(p.priceMonthlyPaise)).toBe(true);
      expect(p.priceMonthlyPaise).toBeGreaterThan(0);
      expect(p.priceYearlyPaise).not.toBeNull();
      expect(p.priceYearlyPaise!).toBeLessThan(12 * p.priceMonthlyPaise);
      expect(p.priceYearlyPaise!).toBeGreaterThan(10 * p.priceMonthlyPaise);
      if (i > 0) expect(p.priceMonthlyPaise).toBeGreaterThan(PLANS[paid[i - 1]].priceMonthlyPaise);
    }
  });

  it('children: each plan holds at least as many as the one below, never past the account limit', () => {
    expect(ACCOUNT_CHILD_LIMIT).toBe(5);
    expect(PLANS.free.childCap).toBe(1);
    expect(PLANS.solo.childCap).toBe(1);
    expect(PLANS.family.childCap).toBe(2);
    expect(PLANS.family_plus.childCap).toBe(3);
    for (let i = 1; i < PLAN_ORDER.length; i++) {
      expect(PLANS[PLAN_ORDER[i]].childCap).toBeGreaterThanOrEqual(PLANS[PLAN_ORDER[i - 1]].childCap);
    }
    for (const key of PLAN_ORDER) expect(planMaxChildren(key)).toBeLessThanOrEqual(ACCOUNT_CHILD_LIMIT);
    // Extra places only on Family Plus, and they fill the account exactly.
    expect(PLAN_ORDER.filter((k) => PLANS[k].extraChild)).toEqual(['family_plus']);
    expect(planMaxChildren('family_plus')).toBe(ACCOUNT_CHILD_LIMIT);
    expect(PLANS.family_plus.extraChild!.priceMonthlyPaise).toBeGreaterThan(0);
  });

  it('levels: Free is Taste, Solo and Family are Standard, Family Plus is Plus', () => {
    expect(PLANS.free.level).toBe('taste');
    expect(PLANS.solo.level).toBe('standard');
    expect(PLANS.family.level).toBe('standard');
    expect(PLANS.family_plus.level).toBe('plus');
  });

  it('levels: every meter is whole and never falls from Taste to Standard to Plus', () => {
    const okMeter = (m: Meter) => {
      expect(Number.isInteger(m.daily) && m.daily >= 0).toBe(true);
      if (m.monthly !== null) {
        expect(Number.isInteger(m.monthly) && m.monthly >= 0).toBe(true);
        // A month's allowance is at least one day's cap (or both are nothing).
        expect(m.monthly).toBeGreaterThanOrEqual(m.daily === 0 ? 0 : m.daily);
      }
    };
    for (const lk of LEVEL_ORDER) for (const meter of METERS) okMeter(LEVELS[lk][meter]);
    for (let i = 1; i < LEVEL_ORDER.length; i++) {
      const lo = LEVELS[LEVEL_ORDER[i - 1]];
      const hi = LEVELS[LEVEL_ORDER[i]];
      for (const meter of METERS) expect(hi[meter].daily).toBeGreaterThanOrEqual(lo[meter].daily);
    }
  });

  it('Free is the bounded taste of the design: device voice only, a practice and a mock-test limit', () => {
    expect(LEVELS.taste.voiceChars).toEqual({ daily: 0, monthly: 0 });
    expect(LEVELS.taste.listenTurns.daily).toBe(0);
    expect(LEVELS.taste.practiceDailyQuestions).toBe(20);
    expect(LEVELS.taste.mockTestsPerMonth).toBe(1);
    expect(LEVELS.taste.allGrades).toBe(false);
    expect(LEVELS.standard.practiceDailyQuestions).toBeNull();
    expect(LEVELS.plus.allGrades).toBe(true);
    // Plus doubles Standard's voice.
    expect(LEVELS.plus.voiceChars.daily).toBe(2 * LEVELS.standard.voiceChars.daily);
  });

  it('trial and grace: 7 days on the Family plan, 7 of 30 days of its allowances; 7 days of grace', () => {
    expect(TRIAL.days).toBe(7);
    expect(TRIAL.plan).toBe('family');
    expect(TRIAL.monthlyShare).toBeCloseTo(7 / 30);
    expect(GRACE_DAYS).toBe(7);
  });

  it('formats rupees from paise the Indian way', () => {
    expect(formatRupees(84_900)).toBe('\u20B9849');
    expect(formatRupees(129_900)).toBe('\u20B91,299');
    expect(formatRupees(2_749_000)).toBe('\u20B927,490');
  });
});

describe('the payments setting (PAYMENTS_PROVIDER)', () => {
  it('is off when unset, empty, none, or anything it does not know', () => {
    expect(readPaymentsMode(undefined, undefined)).toBe('off');
    expect(readPaymentsMode('', 'preview')).toBe('off');
    expect(readPaymentsMode('none', 'production')).toBe('off');
    expect(readPaymentsMode('stripe', 'preview')).toBe('off');
    expect(readPaymentsMode('yes', 'production')).toBe('off');
  });

  it('test mode is refused in production', () => {
    expect(readPaymentsMode('test', 'preview')).toBe('test');
    expect(readPaymentsMode(' Test ', undefined)).toBe('test');
    expect(readPaymentsMode('test', 'production')).toBe('off');
  });

  it('razorpay is read as asked', () => {
    expect(readPaymentsMode('razorpay', 'production')).toBe('razorpay');
  });
});
