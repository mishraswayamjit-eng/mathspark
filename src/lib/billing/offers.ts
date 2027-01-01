/**
 * What a parent may do with the family's plan, and what each choice costs
 * today (design/SUBSCRIPTION-PLAN.md, sections 3.1, 3.2 and 5.7). Pure and
 * client safe: the "Your plan" screen and its dev story draw from
 * `billingSummary`, and the billing route prices every request with
 * `priceRequest`, so an amount is always worked out on the server from the
 * catalogue, never taken from the browser.
 *
 *   No paid plan (none, the trial, Free)   start any paid plan, monthly or yearly
 *   A paid plan                            move up (pay the difference for the time left),
 *                                          move down (from the renewal, nothing today),
 *                                          keep a cancelled plan, add an extra place
 *                                          (Family Plus), cancel (at the period end)
 */

import { planInForce, familyChildLimit, type SubscriptionStatus } from './entitlements';
import {
  PLANS,
  PLAN_ORDER,
  TRIAL,
  isBillingPeriod,
  isPlanKey,
  planPricePaise,
  extraChildPricePaise,
  type BillingPeriod,
  type PlanKey,
} from './plans';
import { changeDuePaise, extraChildDuePaise, isUpgrade, renewalPaise, startDuePaise } from './proration';
import { PAID_STATES } from './state';

/** The family's plan as the offers read it (from `family.ts` on the server, or sample data in the story). */
export interface FamilyState {
  /** The stored plan; null when the family has no row. */
  planKey: PlanKey | null;
  status: SubscriptionStatus;
  billingPeriod: BillingPeriod;
  extraChildren: number;
  trialEndsAt: Date | null;
  currentPeriodStart: Date | null;
  currentPeriodEnd: Date | null;
  graceEndsAt: Date | null;
  pendingPlanKey: PlanKey | null;
  activeChildren: number;
  pausedChildren: number;
}

export type PlanOptionKind = 'start' | 'upgrade' | 'downgrade' | 'keep';

export interface PlanOption {
  kind: PlanOptionKind;
  planKey: PlanKey;
  period: BillingPeriod;
  /** Paid today, GST included. */
  dueTodayPaise: number;
  /** The plan's price for each period after today. */
  pricePaise: number;
}

export interface BillingSummary {
  /** The plan whose allowances apply (the trial's plan while trialing). */
  planKey: PlanKey;
  status: SubscriptionStatus;
  /** Monthly or yearly, when a paid plan is in force. */
  period: BillingPeriod | null;
  children: { active: number; limit: number; paused: number; extra: number; extraMax: number };
  /** ISO dates, or null. */
  trialEndsAt: string | null;
  renewsAt: string | null;
  endsAt: string | null;
  graceEndsAt: string | null;
  /** A move down waiting for the renewal. */
  pendingPlanKey: PlanKey | null;
  /** What the next period costs (paid plans that will renew). */
  nextPaymentPaise: number | null;
  options: PlanOption[];
  /** One more child place on Family Plus: paid today, then each period. */
  extraPlace: { dueTodayPaise: number; pricePaise: number } | null;
  canCancel: boolean;
}

export type BillingRequest =
  | { action: 'start'; planKey: PlanKey; period: BillingPeriod }
  | { action: 'change'; planKey: PlanKey }
  | { action: 'extra_child' }
  | { action: 'cancel' };

/** A request the server has priced from the catalogue. */
export type PricedAction =
  | { kind: 'start'; planKey: PlanKey; period: BillingPeriod; amountPaise: number }
  | { kind: 'change'; planKey: PlanKey; amountPaise: number }
  | { kind: 'extra_child'; amountPaise: number }
  | { kind: 'cancel' };

export type PriceAnswer = { ok: true; action: PricedAction } | { ok: false; reason: 'not_offered' };

function isPaid(status: SubscriptionStatus): boolean {
  return (PAID_STATES as readonly string[]).includes(status);
}

const PAID_PLANS: readonly PlanKey[] = PLAN_ORDER.filter((k) => PLANS[k].priceMonthlyPaise > 0);

/** Every choice open to the family today, with its cost. */
export function planOptions(state: FamilyState, now: Date): PlanOption[] {
  const out: PlanOption[] = [];
  if (!isPaid(state.status) || !state.planKey || !isPlanKey(state.planKey) || PLANS[state.planKey].priceMonthlyPaise <= 0) {
    for (const period of ['monthly', 'yearly'] as const) {
      for (const key of PAID_PLANS) {
        const due = startDuePaise(key, period);
        if (due !== null) out.push({ kind: 'start', planKey: key, period, dueTodayPaise: due, pricePaise: due });
      }
    }
    return out;
  }
  const from = state.planKey;
  const period = state.billingPeriod;
  for (const key of PAID_PLANS) {
    const price = planPricePaise(key, period);
    if (price === null) continue;
    if (key === from) {
      if (state.status === 'cancelled' || state.pendingPlanKey) {
        out.push({ kind: 'keep', planKey: key, period, dueTodayPaise: 0, pricePaise: price });
      }
      continue;
    }
    if (key === state.pendingPlanKey) continue;
    const due = changeDuePaise(from, key, period, state.currentPeriodStart, state.currentPeriodEnd, now);
    if (due === null) continue;
    out.push({ kind: isUpgrade(from, key) ? 'upgrade' : 'downgrade', planKey: key, period, dueTodayPaise: due, pricePaise: price });
  }
  return out;
}

function extraPlaceOffer(state: FamilyState, now: Date): BillingSummary['extraPlace'] {
  if (state.status !== 'active' || !state.planKey) return null;
  const extra = PLANS[state.planKey].extraChild;
  if (!extra || state.extraChildren >= extra.max) return null;
  const due = extraChildDuePaise(state.planKey, state.billingPeriod, state.currentPeriodStart, state.currentPeriodEnd, now);
  const price = extraChildPricePaise(state.planKey, state.billingPeriod);
  if (due === null || price === null) return null;
  return { dueTodayPaise: due, pricePaise: price };
}

function iso(d: Date | null): string | null {
  return d ? d.toISOString() : null;
}

/** Everything the "Your plan" screen shows. */
export function billingSummary(state: FamilyState, now: Date): BillingSummary {
  const inForce = planInForce(state.planKey, state.status);
  const paid = isPaid(state.status);
  const extraMax = PLANS[inForce].extraChild?.max ?? 0;
  const willRenew = state.status === 'active' || state.status === 'past_due' || state.status === 'grace';
  const nextKey = state.pendingPlanKey ?? state.planKey;
  return {
    planKey: inForce,
    status: state.status,
    period: paid ? state.billingPeriod : null,
    children: {
      active: state.activeChildren,
      limit: familyChildLimit(state.planKey, state.status, state.extraChildren),
      paused: state.pausedChildren,
      extra: paid ? Math.min(state.extraChildren, extraMax) : 0,
      extraMax,
    },
    trialEndsAt: state.status === 'trialing' ? iso(state.trialEndsAt) : null,
    renewsAt: willRenew ? iso(state.currentPeriodEnd) : null,
    endsAt: state.status === 'cancelled' ? iso(state.currentPeriodEnd) : null,
    graceEndsAt: state.status === 'past_due' || state.status === 'grace' ? iso(state.graceEndsAt) : null,
    pendingPlanKey: paid ? state.pendingPlanKey : null,
    nextPaymentPaise: willRenew && nextKey ? renewalPaise(nextKey, state.billingPeriod, nextKey === state.planKey ? state.extraChildren : 0) : null,
    options: planOptions(state, now),
    extraPlace: extraPlaceOffer(state, now),
    canCancel: state.status === 'active' || state.status === 'past_due' || state.status === 'grace',
  };
}

/** Reads a request body into a request, or null when it is not one. */
export function parseBillingRequest(body: { action?: unknown; planKey?: unknown; period?: unknown }): BillingRequest | null {
  switch (body.action) {
    case 'start':
      return isPlanKey(body.planKey) && isBillingPeriod(body.period)
        ? { action: 'start', planKey: body.planKey, period: body.period }
        : null;
    case 'change':
      return isPlanKey(body.planKey) ? { action: 'change', planKey: body.planKey } : null;
    case 'extra_child':
      return { action: 'extra_child' };
    case 'cancel':
      return { action: 'cancel' };
    default:
      return null;
  }
}

/**
 * The server's price for what the parent asked. Only a choice that
 * `planOptions` offers today is accepted, at the amount it shows.
 */
export function priceRequest(state: FamilyState, req: BillingRequest, now: Date): PriceAnswer {
  const no: PriceAnswer = { ok: false, reason: 'not_offered' };
  switch (req.action) {
    case 'start': {
      const o = planOptions(state, now).find((x) => x.kind === 'start' && x.planKey === req.planKey && x.period === req.period);
      return o ? { ok: true, action: { kind: 'start', planKey: o.planKey, period: o.period, amountPaise: o.dueTodayPaise } } : no;
    }
    case 'change': {
      const o = planOptions(state, now).find((x) => x.kind !== 'start' && x.planKey === req.planKey);
      return o ? { ok: true, action: { kind: 'change', planKey: o.planKey, amountPaise: o.dueTodayPaise } } : no;
    }
    case 'extra_child': {
      const o = extraPlaceOffer(state, now);
      return o ? { ok: true, action: { kind: 'extra_child', amountPaise: o.dueTodayPaise } } : no;
    }
    case 'cancel':
      return billingSummary(state, now).canCancel ? { ok: true, action: { kind: 'cancel' } } : no;
    default:
      return no;
  }
}

/** The trial plan's name, for the wording. */
export const TRIAL_PLAN_NAME = PLANS[TRIAL.plan].name;
