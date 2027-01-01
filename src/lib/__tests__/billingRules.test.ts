import { describe, expect, it } from 'vitest';

// The pure rules of subscriptions Phase 2 (design/SUBSCRIPTION-PLAN.md):
// the state machine, proration, who stays active, the offers the server prices,
// the meter decision and the grown-up wording. No database.

import {
  addDays,
  allowancePeriod,
  effectiveStatus,
  indiaMonth,
  lazyStatusWrite,
  nextState,
  periodEndFrom,
  type FamilySub,
} from '@/lib/billing/state';
import { changeDuePaise, extraChildDuePaise, prorate, renewalPaise, shareLeft, startDuePaise } from '@/lib/billing/proration';
import { needsPauseCheck, planPauses, type PauseChild } from '@/lib/billing/pausing';
import { billingSummary, parseBillingRequest, planOptions, priceRequest, type FamilyState } from '@/lib/billing/offers';
import { decideMeter } from '@/lib/billing/meters';
import { GRACE_DAYS, PLANS, TRIAL, extraChildPricePaise, gstInsidePaise, planPricePaise, formatRupees } from '@/lib/billing/plans';
import { childrenLine, optionButton, optionCost, planStatusLines, planTitle } from '@/lib/billing/words';
import { comparisonRows, planFeatureLines, PAID_PLAN_KEYS } from '@/lib/billing/planFeatures';
import { PRICING_LINE } from '@/app/(app)/parent/dashboard/parts';

const NOW = new Date('2027-01-10T06:30:00.000Z');
const START = new Date('2026-12-25T06:30:00.000Z');
const END = new Date('2027-01-25T06:30:00.000Z');

function sub(over: Partial<FamilySub> = {}): FamilySub {
  return {
    planKey: 'solo', billingPeriod: 'monthly', extraChildren: 0, status: 'active',
    trialEndsAt: null, currentPeriodStart: START, currentPeriodEnd: END, graceEndsAt: null,
    cancelAtPeriodEnd: false, pendingPlanKey: null, provider: 'test',
    ...over,
  };
}

function fam(over: Partial<FamilyState> = {}): FamilyState {
  return {
    planKey: null, status: 'none', billingPeriod: 'monthly', extraChildren: 0,
    trialEndsAt: null, currentPeriodStart: null, currentPeriodEnd: null, graceEndsAt: null,
    pendingPlanKey: null, activeChildren: 1, pausedChildren: 0,
    ...over,
  };
}

// ─── States ──────────────────────────────────────────────────────────────────

describe('effectiveStatus: the dates decide, lazily', () => {
  it('no row is none; an unknown stored value is lapsed (Free), never a paid level', () => {
    expect(effectiveStatus(null, NOW)).toBe('none');
    expect(effectiveStatus(sub({ status: 'gold' }), NOW)).toBe('lapsed');
  });

  it('a trial runs until trialEndsAt, then lapses', () => {
    expect(effectiveStatus(sub({ status: 'trialing', trialEndsAt: addDays(NOW, 1) }), NOW)).toBe('trialing');
    expect(effectiveStatus(sub({ status: 'trialing', trialEndsAt: NOW }), NOW)).toBe('lapsed');
    expect(effectiveStatus(sub({ status: 'trialing', trialEndsAt: null }), NOW)).toBe('lapsed');
  });

  it('an active plan past its period end gets GRACE_DAYS of full access, then lapses', () => {
    expect(effectiveStatus(sub(), NOW)).toBe('active');
    expect(effectiveStatus(sub(), addDays(END, 1))).toBe('grace');
    expect(effectiveStatus(sub(), addDays(END, GRACE_DAYS))).toBe('lapsed');
  });

  it('past_due and grace hold until graceEndsAt', () => {
    for (const status of ['past_due', 'grace']) {
      expect(effectiveStatus(sub({ status, graceEndsAt: addDays(NOW, 2) }), NOW)).toBe(status);
      expect(effectiveStatus(sub({ status, graceEndsAt: addDays(NOW, -1) }), NOW)).toBe('lapsed');
    }
  });

  it('a cancelled plan holds until its period end', () => {
    expect(effectiveStatus(sub({ status: 'cancelled' }), NOW)).toBe('cancelled');
    expect(effectiveStatus(sub({ status: 'cancelled' }), END)).toBe('lapsed');
  });

  it('lazyStatusWrite writes only a change, and sets the grace end after a missed renewal', () => {
    expect(lazyStatusWrite(sub(), NOW)).toBeNull();
    expect(lazyStatusWrite(sub(), addDays(END, 1))).toEqual({ status: 'grace', graceEndsAt: addDays(END, GRACE_DAYS) });
    expect(lazyStatusWrite(sub({ status: 'trialing', trialEndsAt: addDays(NOW, -1) }), NOW)).toMatchObject({ status: 'lapsed' });
  });
});

describe('periods', () => {
  it('a month from 31 January is the end of February; a year is twelve months', () => {
    expect(periodEndFrom(new Date('2027-01-31T10:00:00.000Z'), 'monthly').toISOString()).toBe('2027-02-28T10:00:00.000Z');
    expect(periodEndFrom(new Date('2027-03-15T10:00:00.000Z'), 'monthly').toISOString()).toBe('2027-04-15T10:00:00.000Z');
    expect(periodEndFrom(new Date('2027-03-15T10:00:00.000Z'), 'yearly').toISOString()).toBe('2028-03-15T10:00:00.000Z');
  });

  it('the India calendar month starts at midnight India time', () => {
    const m = indiaMonth(new Date('2027-01-31T20:00:00.000Z'));   // already 1 February in India
    expect(m.start.toISOString()).toBe('2027-01-31T18:30:00.000Z');
    expect(m.end.toISOString()).toBe('2027-02-28T18:30:00.000Z');
  });

  it('allowance periods: the trial, the paid period, the grace days, else the India month', () => {
    const trial = sub({ status: 'trialing', trialEndsAt: addDays(NOW, 3) });
    expect(allowancePeriod(trial, 'trialing', NOW, TRIAL.days)).toEqual({ start: addDays(NOW, 3 - TRIAL.days), end: addDays(NOW, 3) });
    expect(allowancePeriod(sub(), 'active', NOW, TRIAL.days)).toEqual({ start: START, end: END });
    expect(allowancePeriod(sub(), 'grace', addDays(END, 1), TRIAL.days)).toEqual({ start: END, end: addDays(END, GRACE_DAYS) });
    expect(allowancePeriod(null, 'none', NOW, TRIAL.days)).toEqual(indiaMonth(NOW));
  });
});

describe('nextState: every event from the states it is allowed in', () => {
  it('plan.started from no row, the trial or Free; never over a paid plan', () => {
    const ev = { type: 'plan.started' as const, planKey: 'family' as const, period: 'monthly' as const, amountPaise: 129_900, paymentId: 'p1' };
    const fromNothing = nextState(null, ev, NOW);
    expect(fromNothing.ok).toBe(true);
    if (fromNothing.ok) {
      expect(fromNothing.sub).toMatchObject({ planKey: 'family', status: 'active', currentPeriodStart: NOW, extraChildren: 0 });
      expect(fromNothing.sub.currentPeriodEnd).toEqual(periodEndFrom(NOW, 'monthly'));
      expect(fromNothing.payment).toMatchObject({ kind: 'first', amountPaise: 129_900, providerPaymentId: 'p1' });
    }
    expect(nextState(sub({ status: 'trialing', trialEndsAt: addDays(NOW, 2), planKey: 'family' }), ev, NOW).ok).toBe(true);
    expect(nextState(sub({ status: 'lapsed', planKey: 'free' }), ev, NOW).ok).toBe(true);
    for (const status of ['active', 'past_due', 'grace', 'cancelled']) {
      expect(nextState(sub({ status, graceEndsAt: addDays(NOW, 3) }), ev, NOW)).toEqual({ ok: false, reason: 'not_allowed' });
    }
    // Free is not a plan one can buy.
    expect(nextState(null, { ...ev, planKey: 'free' }, NOW).ok).toBe(false);
  });

  it('a yearly start records a yearly payment', () => {
    const t = nextState(null, { type: 'plan.started', planKey: 'solo', period: 'yearly', amountPaise: 879_000, paymentId: 'y' }, NOW);
    expect(t.ok && t.payment?.kind).toBe('yearly');
  });

  it('plan.changed: up at once with a payment, down at the renewal, same plan undoes a cancel', () => {
    const up = nextState(sub(), { type: 'plan.changed', planKey: 'family', amountPaise: 24_000, paymentId: 'u' }, NOW);
    expect(up.ok && up.sub).toMatchObject({ planKey: 'family', currentPeriodEnd: END, pendingPlanKey: null });
    expect(up.ok && up.payment).toMatchObject({ kind: 'upgrade', amountPaise: 24_000 });

    const down = nextState(sub({ planKey: 'family_plus', extraChildren: 1 }), { type: 'plan.changed', planKey: 'solo', amountPaise: 0, paymentId: null }, NOW);
    expect(down.ok && down.sub).toMatchObject({ planKey: 'family_plus', pendingPlanKey: 'solo', extraChildren: 1 });
    expect(down.ok && down.payment).toBeNull();

    const keep = nextState(sub({ status: 'cancelled', cancelAtPeriodEnd: true }), { type: 'plan.changed', planKey: 'solo', amountPaise: 0, paymentId: null }, NOW);
    expect(keep.ok && keep.sub).toMatchObject({ status: 'active', cancelAtPeriodEnd: false });

    expect(nextState(sub(), { type: 'plan.changed', planKey: 'solo', amountPaise: 0, paymentId: null }, NOW)).toEqual({ ok: false, reason: 'no_change' });
    expect(nextState(sub({ status: 'lapsed' }), { type: 'plan.changed', planKey: 'family', amountPaise: 0, paymentId: null }, NOW).ok).toBe(false);
  });

  it('extra_child.added only on an active Family Plus with a place left', () => {
    const ev = { type: 'extra_child.added' as const, amountPaise: 42_450, paymentId: 'x' };
    const ok = nextState(sub({ planKey: 'family_plus' }), ev, NOW);
    expect(ok.ok && ok.sub.extraChildren).toBe(1);
    expect(ok.ok && ok.payment?.kind).toBe('extra_child');
    expect(nextState(sub({ planKey: 'family_plus', extraChildren: 2 }), ev, NOW).ok).toBe(false);
    expect(nextState(sub({ planKey: 'family' }), ev, NOW).ok).toBe(false);
    expect(nextState(sub({ planKey: 'family_plus', status: 'cancelled' }), ev, NOW).ok).toBe(false);
  });

  it('plan.cancelled keeps access to the period end; renewal.paid moves the period on and applies a waiting move down', () => {
    const c = nextState(sub(), { type: 'plan.cancelled' }, NOW);
    expect(c.ok && c.sub).toMatchObject({ status: 'cancelled', cancelAtPeriodEnd: true, currentPeriodEnd: END });
    expect(nextState(sub({ status: 'cancelled' }), { type: 'plan.cancelled' }, NOW).ok).toBe(false);

    const r = nextState(sub({ planKey: 'family_plus', extraChildren: 2, pendingPlanKey: 'family' }), { type: 'renewal.paid', amountPaise: 129_900, paymentId: 'r' }, NOW);
    expect(r.ok && r.sub).toMatchObject({ planKey: 'family', extraChildren: 0, pendingPlanKey: null, currentPeriodStart: END, status: 'active' });
    expect(r.ok && r.sub.currentPeriodEnd).toEqual(periodEndFrom(END, 'monthly'));
  });

  it('renewal.failed: past_due with GRACE_DAYS from the first failure only', () => {
    const f = nextState(sub(), { type: 'renewal.failed' }, NOW);
    expect(f.ok && f.sub).toMatchObject({ status: 'past_due', graceEndsAt: addDays(NOW, GRACE_DAYS) });
    const again = nextState(sub({ status: 'past_due', graceEndsAt: addDays(NOW, 2) }), { type: 'renewal.failed' }, NOW);
    expect(again.ok && again.sub.graceEndsAt).toEqual(addDays(NOW, 2));
  });
});

// ─── Proration ───────────────────────────────────────────────────────────────

describe('proration: worked out on our side, to the rupee', () => {
  const mid = new Date((START.getTime() + END.getTime()) / 2);

  it('the share left of the period', () => {
    expect(shareLeft(START, END, START)).toBe(1);
    expect(shareLeft(START, END, mid)).toBeCloseTo(0.5);
    expect(shareLeft(START, END, END)).toBe(0);
    expect(shareLeft(START, END, addDays(END, 3))).toBe(0);
  });

  it('starting a plan is the whole price; Free has none', () => {
    expect(startDuePaise('solo', 'monthly')).toBe(PLANS.solo.priceMonthlyPaise);
    expect(startDuePaise('family', 'yearly')).toBe(PLANS.family.priceYearlyPaise);
    expect(startDuePaise('free', 'monthly')).toBeNull();
  });

  it('an upgrade halfway pays half the difference; a downgrade pays nothing today', () => {
    const diff = PLANS.family.priceMonthlyPaise - PLANS.solo.priceMonthlyPaise;
    expect(changeDuePaise('solo', 'family', 'monthly', START, END, mid)).toBe(Math.round(diff / 2 / 100) * 100);
    expect(changeDuePaise('family_plus', 'solo', 'monthly', START, END, mid)).toBe(0);
    expect(changeDuePaise('solo', 'family', 'monthly', START, END, END)).toBe(0);   // the last moment
  });

  it('an extra place is pro-rated to the renewal; yearly follows the one-month-free rule', () => {
    expect(extraChildDuePaise('family_plus', 'monthly', START, END, START)).toBe(84_900);
    expect(extraChildDuePaise('family', 'monthly', START, END, START)).toBeNull();
    expect(extraChildPricePaise('family_plus', 'yearly')).toBe(84_900 * 11);
    expect(prorate(84_900, START, END, mid) % 100).toBe(0);
  });

  it('a renewal costs the plan and its extra places', () => {
    expect(renewalPaise('family_plus', 'monthly', 2)).toBe(249_900 + 2 * 84_900);
    expect(renewalPaise('free', 'monthly', 0)).toBeNull();
  });

  it('GST is inside the price', () => {
    expect(gstInsidePaise(118_000)).toBe(18_000);
    expect(planPricePaise('solo', 'monthly')).toBe(79_900);
  });
});

// ─── Pausing ─────────────────────────────────────────────────────────────────

describe('who stays active', () => {
  const day = (n: number) => addDays(NOW, -n);
  const kid = (id: string, last: number | null, paused = false, created = 10): PauseChild => ({
    id, planPausedAt: paused ? day(1) : null, lastActiveAt: last === null ? null : day(last), createdAt: day(created),
  });

  it('over the cap: the most recently active stay, the rest pause', () => {
    const kids = [kid('a', 5), kid('b', 1), kid('c', null)];
    expect(needsPauseCheck(kids, 1)).toBe(true);
    expect(planPauses(kids, 1)).toEqual({ pause: ['a', 'c'], unpause: [] });
    expect(planPauses(kids, 2)).toEqual({ pause: ['c'], unpause: [] });
  });

  it('places free: paused children come back, most recently active first', () => {
    const kids = [kid('a', 1), kid('b', 9, true), kid('c', 2, true)];
    expect(planPauses(kids, 2)).toEqual({ pause: [], unpause: ['c'] });
    expect(planPauses(kids, 5)).toEqual({ pause: [], unpause: ['c', 'b'] });
  });

  it('inside the cap nothing moves (and no activity query is needed)', () => {
    const kids = [kid('a', 1), kid('b', 2)];
    expect(needsPauseCheck(kids, 2)).toBe(false);
    expect(planPauses(kids, 2)).toEqual({ pause: [], unpause: [] });
  });
});

// ─── Offers ──────────────────────────────────────────────────────────────────

describe('offers: what the parent may choose, priced on the server', () => {
  it('with no paid plan: every paid plan, monthly and yearly, at its whole price', () => {
    for (const status of ['none', 'trialing', 'lapsed'] as const) {
      const options = planOptions(fam({ status, planKey: status === 'trialing' ? 'family' : null }), NOW);
      expect(options.map((o) => `${o.planKey}:${o.period}`)).toEqual([
        'solo:monthly', 'family:monthly', 'family_plus:monthly', 'solo:yearly', 'family:yearly', 'family_plus:yearly',
      ]);
      for (const o of options) expect(o.dueTodayPaise).toBe(planPricePaise(o.planKey, o.period));
    }
  });

  it('on Solo: move up, pro-rated; on Family Plus: move down at renewal and an extra place', () => {
    const solo = fam({ planKey: 'solo', status: 'active', currentPeriodStart: START, currentPeriodEnd: END });
    const up = planOptions(solo, NOW);
    expect(up.map((o) => `${o.kind}:${o.planKey}`)).toEqual(['upgrade:family', 'upgrade:family_plus']);
    expect(up[0].dueTodayPaise).toBe(changeDuePaise('solo', 'family', 'monthly', START, END, NOW));

    const plus = fam({ planKey: 'family_plus', status: 'active', currentPeriodStart: START, currentPeriodEnd: END, activeChildren: 3 });
    expect(planOptions(plus, NOW).map((o) => `${o.kind}:${o.planKey}:${o.dueTodayPaise}`)).toEqual(['downgrade:solo:0', 'downgrade:family:0']);
    expect(billingSummary(plus, NOW).extraPlace).toEqual({
      dueTodayPaise: extraChildDuePaise('family_plus', 'monthly', START, END, NOW),
      pricePaise: 84_900,
    });
  });

  it('a cancelled plan can be kept; a waiting move down can be undone', () => {
    const c = fam({ planKey: 'family', status: 'cancelled', currentPeriodStart: START, currentPeriodEnd: END });
    expect(planOptions(c, NOW).find((o) => o.kind === 'keep')).toMatchObject({ planKey: 'family', dueTodayPaise: 0 });
    expect(billingSummary(c, NOW).canCancel).toBe(false);
    const p = fam({ planKey: 'family_plus', status: 'active', pendingPlanKey: 'solo', currentPeriodStart: START, currentPeriodEnd: END });
    const kinds = planOptions(p, NOW).map((o) => `${o.kind}:${o.planKey}`);
    expect(kinds).toContain('keep:family_plus');
    expect(kinds).not.toContain('downgrade:solo');
  });

  it('priceRequest only accepts a choice on offer, at the offer\u2019s amount', () => {
    const none = fam();
    expect(priceRequest(none, { action: 'start', planKey: 'family', period: 'monthly' }, NOW)).toEqual({
      ok: true, action: { kind: 'start', planKey: 'family', period: 'monthly', amountPaise: 129_900 },
    });
    expect(priceRequest(none, { action: 'change', planKey: 'family' }, NOW).ok).toBe(false);
    expect(priceRequest(none, { action: 'extra_child' }, NOW).ok).toBe(false);
    expect(priceRequest(none, { action: 'cancel' }, NOW).ok).toBe(false);
    const active = fam({ planKey: 'solo', status: 'active', currentPeriodStart: START, currentPeriodEnd: END });
    expect(priceRequest(active, { action: 'start', planKey: 'solo', period: 'monthly' }, NOW).ok).toBe(false);
    expect(priceRequest(active, { action: 'cancel' }, NOW)).toEqual({ ok: true, action: { kind: 'cancel' } });
  });

  it('parseBillingRequest ignores anything but the action, plan and period', () => {
    expect(parseBillingRequest({ action: 'start', planKey: 'solo', period: 'monthly' })).toEqual({ action: 'start', planKey: 'solo', period: 'monthly' });
    expect(parseBillingRequest({ action: 'start', planKey: 'gold', period: 'monthly' })).toBeNull();
    expect(parseBillingRequest({ action: 'start', planKey: 'solo', period: 'weekly' })).toBeNull();
    expect(parseBillingRequest({ action: 'refund' })).toBeNull();
  });
});

// ─── Meters ──────────────────────────────────────────────────────────────────

describe('decideMeter: at and over the limits', () => {
  it('the daily cap', () => {
    expect(decideMeter(2, 0, 1, { daily: 3, monthly: null })).toEqual({ allowed: true });
    expect(decideMeter(3, 0, 1, { daily: 3, monthly: null })).toEqual({ allowed: false, reason: 'daily' });
    expect(decideMeter(0, 0, 1, { daily: 0, monthly: null })).toEqual({ allowed: false, reason: 'daily' });
    expect(decideMeter(5_000, 0, 1_001, { daily: 6_000, monthly: null })).toEqual({ allowed: false, reason: 'daily' });
    expect(decideMeter(5_000, 0, 1_000, { daily: 6_000, monthly: null })).toEqual({ allowed: true });
  });

  it('the monthly allowance, and no cap at all', () => {
    expect(decideMeter(0, 99, 1, { daily: 10, monthly: 100 })).toEqual({ allowed: true });
    expect(decideMeter(0, 100, 1, { daily: 10, monthly: 100 })).toEqual({ allowed: false, reason: 'monthly' });
    expect(decideMeter(999, 999, 1, { daily: null, monthly: null })).toEqual({ allowed: true });
  });
});

// ─── Words and the catalogue on the pages ───────────────────────────────────

describe('grown-up wording and prices from the catalogue', () => {
  const MONEY_FAULT = /\b(wrong|incorrect|failed|error|hurry|last chance|only \d+ left|expires? soon)\b/i;

  it('says what the plan is and when something happens, without pressure words', () => {
    const states: FamilyState[] = [
      fam({ planKey: 'family', status: 'trialing', trialEndsAt: addDays(NOW, 4), activeChildren: 2 }),
      fam({ planKey: 'free', status: 'lapsed', activeChildren: 1, pausedChildren: 1 }),
      fam({ planKey: 'solo', status: 'active', currentPeriodStart: START, currentPeriodEnd: END }),
      fam({ planKey: 'family', status: 'past_due', graceEndsAt: addDays(NOW, 5), currentPeriodStart: START, currentPeriodEnd: END }),
      fam({ planKey: 'family', status: 'cancelled', currentPeriodStart: START, currentPeriodEnd: END }),
      fam({ planKey: 'family_plus', status: 'active', pendingPlanKey: 'family', currentPeriodStart: START, currentPeriodEnd: END }),
    ];
    for (const st of states) {
      const s = billingSummary(st, NOW);
      const text = [planTitle(s), ...planStatusLines(s), childrenLine(s), ...s.options.flatMap((o) => [optionButton(o), optionCost(o, s.renewsAt)])].join(' ');
      expect(text).not.toMatch(MONEY_FAULT);
      expect(text).not.toMatch(/undefined|NaN|Invalid Date/);
    }
    const trial = billingSummary(states[0], NOW);
    expect(planTitle(trial)).toBe('Free trial of Family');
    expect(planStatusLines(trial)[0]).toContain('14 January 2027');
    expect(childrenLine(billingSummary(states[1], NOW))).toContain('waiting for a place');
  });

  it('the pricing lines and plan cards read the catalogue', () => {
    expect(PAID_PLAN_KEYS).toEqual(['solo', 'family', 'family_plus']);
    expect(PRICING_LINE).toBe(`Solo ${formatRupees(79_900)}/mo · Family ${formatRupees(129_900)}/mo · Family Plus ${formatRupees(249_900)}/mo`);
    expect(planFeatureLines('family')[0]).toBe('Up to 2 children');
    expect(planFeatureLines('family_plus')[0]).toContain('2 more at \u20B9849 a month');
    expect(comparisonRows().every((r) => r.cells.length === PAID_PLAN_KEYS.length)).toBe(true);
    // Nothing from the old per-child plans survives.
    expect(PRICING_LINE).not.toMatch(/Starter|Advanced|Unlimited|500|5,000/);
  });
});
