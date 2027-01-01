/**
 * The family subscription's states and how events move it between them
 * (design/SUBSCRIPTION-PLAN.md, sections 3.2, 3.4 and 5.2). Pure and client
 * safe: no database, no provider. The server applies these in
 * `applyEvent.ts`; the loader uses `effectiveStatus` for the lazy moves
 * (trial over, grace over, a cancelled plan at its period end), so no cron job
 * is needed.
 *
 *   trialing   7-day trial, no payment
 *   active     paid, inside the period
 *   past_due   a renewal payment failed; full access until `graceEndsAt`
 *   grace      retries done, or a period ended with no renewal; full access until `graceEndsAt`
 *   cancelled  will not renew; full access until `currentPeriodEnd`
 *   lapsed     over: the family has the Free plan
 */

import type { SubscriptionStatus } from './entitlements';
import {
  GRACE_DAYS,
  PLANS,
  PLAN_ORDER,
  isBillingPeriod,
  isPlanKey,
  type BillingPeriod,
  type PlanKey,
} from './plans';

const DAY_MS = 24 * 60 * 60_000;

/** The stored states (FamilySubscription.status). `none` means "no row" and is never stored. */
export type StoredStatus = Exclude<SubscriptionStatus, 'none'>;

const STORED: readonly StoredStatus[] = ['trialing', 'active', 'past_due', 'grace', 'cancelled', 'lapsed'];

export function isStoredStatus(value: unknown): value is StoredStatus {
  return typeof value === 'string' && (STORED as readonly string[]).includes(value);
}

/** The fields of a FamilySubscription row that the rules read and write. */
export interface FamilySub {
  planKey: string;
  billingPeriod: string;
  extraChildren: number;
  status: string;
  trialEndsAt: Date | null;
  currentPeriodStart: Date | null;
  currentPeriodEnd: Date | null;
  graceEndsAt: Date | null;
  cancelAtPeriodEnd: boolean;
  pendingPlanKey: string | null;
  provider: string;
}

/** States in which a paid plan is in force (its level applies). */
export const PAID_STATES: readonly StoredStatus[] = ['active', 'past_due', 'grace', 'cancelled'];

export function addDays(when: Date, days: number): Date {
  return new Date(when.getTime() + days * DAY_MS);
}

/**
 * The end of a period that starts at `start`: one calendar month or one year
 * later (UTC). A month from 31 January is the last day of February, never 3 March.
 */
export function periodEndFrom(start: Date, period: BillingPeriod): Date {
  const months = period === 'monthly' ? 1 : 12;
  const y = start.getUTCFullYear();
  const m = start.getUTCMonth() + months;
  const lastDay = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
  const day = Math.min(start.getUTCDate(), lastDay);
  return new Date(Date.UTC(
    y, m, day,
    start.getUTCHours(), start.getUTCMinutes(), start.getUTCSeconds(), start.getUTCMilliseconds(),
  ));
}

/**
 * The state that holds at `now`, with the dates applied: a trial, a grace
 * period or a cancelled plan whose date has passed is `lapsed`; an active plan
 * whose period ended with no renewal gets GRACE_DAYS of full access, then
 * lapses. An unknown stored value is `lapsed` (Free), never a paid level.
 */
export function effectiveStatus(sub: FamilySub | null, now: Date): SubscriptionStatus {
  if (!sub) return 'none';
  if (!isStoredStatus(sub.status)) return 'lapsed';
  const t = now.getTime();
  const passed = (d: Date | null) => !d || t >= d.getTime();
  switch (sub.status) {
    case 'trialing':
      return passed(sub.trialEndsAt) ? 'lapsed' : 'trialing';
    case 'active': {
      if (!sub.currentPeriodEnd) return 'lapsed';
      if (t < sub.currentPeriodEnd.getTime()) return 'active';
      return t < addDays(sub.currentPeriodEnd, GRACE_DAYS).getTime() ? 'grace' : 'lapsed';
    }
    case 'past_due':
    case 'grace':
      return passed(sub.graceEndsAt) ? 'lapsed' : sub.status;
    case 'cancelled':
      return passed(sub.currentPeriodEnd) ? 'lapsed' : 'cancelled';
    default:
      return 'lapsed';
  }
}

/**
 * The write that makes a stored row match `effectiveStatus`, or null when it
 * already does. Used lazily by the loader.
 */
export function lazyStatusWrite(sub: FamilySub, now: Date): { status: StoredStatus; graceEndsAt: Date | null } | null {
  const eff = effectiveStatus(sub, now);
  if (eff === 'none' || eff === sub.status) return null;
  if (eff === 'grace' && sub.currentPeriodEnd) {
    return { status: 'grace', graceEndsAt: addDays(sub.currentPeriodEnd, GRACE_DAYS) };
  }
  return { status: eff, graceEndsAt: sub.graceEndsAt };
}

/** India is UTC+5:30 all year round. */
const IST_OFFSET_MS = 330 * 60_000;

/** The first instant of the India-time calendar month that `now` falls in, and of the next. */
export function indiaMonth(now: Date): { start: Date; end: Date } {
  const shifted = new Date(now.getTime() + IST_OFFSET_MS);
  const y = shifted.getUTCFullYear();
  const m = shifted.getUTCMonth();
  return {
    start: new Date(Date.UTC(y, m, 1) - IST_OFFSET_MS),
    end: new Date(Date.UTC(y, m + 1, 1) - IST_OFFSET_MS),
  };
}

/**
 * The stretch the monthly allowances cover at `now`: the trial's 7 days, the
 * paid period (or, after a period ended with no renewal, the grace days), and
 * otherwise (Free) the India-time calendar month.
 */
export function allowancePeriod(
  sub: FamilySub | null,
  status: SubscriptionStatus,
  now: Date,
  trialDays: number,
): { start: Date; end: Date | null } {
  if (sub && status === 'trialing' && sub.trialEndsAt) {
    return { start: addDays(sub.trialEndsAt, -trialDays), end: sub.trialEndsAt };
  }
  if (sub && (PAID_STATES as readonly string[]).includes(status) && sub.currentPeriodStart) {
    const end = sub.currentPeriodEnd;
    if (end && now.getTime() >= end.getTime()) {
      return { start: end, end: sub.graceEndsAt ?? addDays(end, GRACE_DAYS) };
    }
    return { start: sub.currentPeriodStart, end };
  }
  return indiaMonth(now);
}

// ── Events ──────────────────────────────────────────────────────────────────

/**
 * An event, in our own words. The `test` provider makes them directly; a real
 * provider's webhook turns its own events into these (the seam in
 * `provider.ts`). Amounts are always worked out on the server from the
 * catalogue, never taken from the browser.
 */
export type BillingEvent =
  | { type: 'plan.started'; planKey: PlanKey; period: BillingPeriod; amountPaise: number; paymentId: string }
  | { type: 'plan.changed'; planKey: PlanKey; amountPaise: number; paymentId: string | null }
  | { type: 'extra_child.added'; amountPaise: number; paymentId: string }
  | { type: 'plan.cancelled' }
  | { type: 'renewal.paid'; amountPaise: number; paymentId: string }
  | { type: 'renewal.failed' };

export type BillingEventType = BillingEvent['type'];

/** A payment to record with a state change. */
export interface PaymentDraft {
  kind: 'first' | 'yearly' | 'upgrade' | 'extra_child' | 'renewal';
  planKey: PlanKey;
  amountPaise: number;
  providerPaymentId: string;
  periodStart: Date | null;
  periodEnd: Date | null;
}

export type Transition =
  | { ok: true; sub: FamilySub; payment: PaymentDraft | null }
  | { ok: false; reason: 'not_allowed' | 'no_change' };

function rank(key: string): number {
  return PLAN_ORDER.indexOf(key as PlanKey);
}

function periodOf(sub: FamilySub): BillingPeriod {
  return isBillingPeriod(sub.billingPeriod) ? sub.billingPeriod : 'monthly';
}

/** The extra places a plan can keep (0 on a plan with none). */
function extrasFor(key: PlanKey, extra: number): number {
  const max = PLANS[key].extraChild?.max ?? 0;
  return Math.max(0, Math.min(max, Math.floor(extra)));
}

const NOT_ALLOWED: Transition = { ok: false, reason: 'not_allowed' };

/**
 * The next row after `event`, and the payment to record with it. Pure. The
 * state used is the effective one at `now`, so an event on a trial that ended
 * yesterday sees `lapsed`.
 */
export function nextState(sub: FamilySub | null, event: BillingEvent, now: Date): Transition {
  const status = effectiveStatus(sub, now);
  const paid = (PAID_STATES as readonly string[]).includes(status);

  switch (event.type) {
    case 'plan.started': {
      // From no plan: no row, the trial, or Free after a lapse.
      if (paid) return NOT_ALLOWED;
      if (!isPlanKey(event.planKey) || PLANS[event.planKey].priceMonthlyPaise <= 0) return NOT_ALLOWED;
      const end = periodEndFrom(now, event.period);
      return {
        ok: true,
        sub: {
          planKey: event.planKey,
          billingPeriod: event.period,
          extraChildren: 0,
          status: 'active',
          trialEndsAt: sub?.trialEndsAt ?? null,
          currentPeriodStart: now,
          currentPeriodEnd: end,
          graceEndsAt: null,
          cancelAtPeriodEnd: false,
          pendingPlanKey: null,
          provider: sub?.provider ?? 'none',
        },
        payment: {
          kind: event.period === 'yearly' ? 'yearly' : 'first',
          planKey: event.planKey,
          amountPaise: event.amountPaise,
          providerPaymentId: event.paymentId,
          periodStart: now,
          periodEnd: end,
        },
      };
    }

    case 'plan.changed': {
      if (!sub || !paid || !isPlanKey(sub.planKey)) return NOT_ALLOWED;
      if (!isPlanKey(event.planKey) || PLANS[event.planKey].priceMonthlyPaise <= 0) return NOT_ALLOWED;
      const base: FamilySub = { ...sub, status: status === 'cancelled' ? 'active' : sub.status, cancelAtPeriodEnd: false };
      if (event.planKey === sub.planKey) {
        // The same plan: undoes a cancellation or a waiting downgrade; otherwise nothing to do.
        if (status !== 'cancelled' && !sub.pendingPlanKey) return { ok: false, reason: 'no_change' };
        return { ok: true, sub: { ...base, pendingPlanKey: null }, payment: null };
      }
      if (rank(event.planKey) > rank(sub.planKey)) {
        // Upgrade: at once; the renewal date does not move (section 3.2).
        return {
          ok: true,
          sub: {
            ...base,
            planKey: event.planKey,
            extraChildren: extrasFor(event.planKey, sub.extraChildren),
            pendingPlanKey: null,
          },
          payment: event.amountPaise > 0 && event.paymentId
            ? {
                kind: 'upgrade',
                planKey: event.planKey,
                amountPaise: event.amountPaise,
                providerPaymentId: event.paymentId,
                periodStart: now,
                periodEnd: sub.currentPeriodEnd,
              }
            : null,
        };
      }
      // Downgrade: waits for the end of the period; no refund (section 3.2).
      return { ok: true, sub: { ...base, pendingPlanKey: event.planKey }, payment: null };
    }

    case 'extra_child.added': {
      if (!sub || status !== 'active' || !isPlanKey(sub.planKey)) return NOT_ALLOWED;
      const extra = PLANS[sub.planKey].extraChild;
      if (!extra || sub.extraChildren >= extra.max) return NOT_ALLOWED;
      return {
        ok: true,
        sub: { ...sub, extraChildren: sub.extraChildren + 1 },
        payment: {
          kind: 'extra_child',
          planKey: sub.planKey,
          amountPaise: event.amountPaise,
          providerPaymentId: event.paymentId,
          periodStart: now,
          periodEnd: sub.currentPeriodEnd,
        },
      };
    }

    case 'plan.cancelled': {
      if (!sub || !paid || status === 'cancelled') return NOT_ALLOWED;
      // Full access until the period end, then Free (section 3.4).
      return { ok: true, sub: { ...sub, status: 'cancelled', cancelAtPeriodEnd: true, pendingPlanKey: null }, payment: null };
    }

    case 'renewal.paid': {
      if (!sub || !isPlanKey(sub.planKey) || !['active', 'past_due', 'grace'].includes(status)) return NOT_ALLOWED;
      const period = periodOf(sub);
      // The new period follows on from the old one (a renewal inside the grace
      // days does not give the late days away, and the renewal date never drifts).
      const start = sub.currentPeriodEnd ?? now;
      const end = periodEndFrom(start, period);
      const planKey = sub.pendingPlanKey && isPlanKey(sub.pendingPlanKey) ? sub.pendingPlanKey : sub.planKey;
      return {
        ok: true,
        sub: {
          ...sub,
          planKey,
          extraChildren: extrasFor(planKey, sub.extraChildren),
          status: 'active',
          currentPeriodStart: start,
          currentPeriodEnd: end,
          graceEndsAt: null,
          pendingPlanKey: null,
        },
        payment: {
          kind: 'renewal',
          planKey,
          amountPaise: event.amountPaise,
          providerPaymentId: event.paymentId,
          periodStart: start,
          periodEnd: end,
        },
      };
    }

    case 'renewal.failed': {
      if (!sub || !['active', 'past_due', 'grace'].includes(status)) return NOT_ALLOWED;
      // Full access goes on while the provider retries, until GRACE_DAYS after the first failure.
      return {
        ok: true,
        sub: { ...sub, status: 'past_due', graceEndsAt: sub.graceEndsAt ?? addDays(now, GRACE_DAYS) },
        payment: null,
      };
    }

    default:
      return NOT_ALLOWED;
  }
}
