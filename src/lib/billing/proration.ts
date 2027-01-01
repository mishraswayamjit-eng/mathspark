/**
 * What a parent pays today (design/SUBSCRIPTION-PLAN.md, section 3.2). Pure and
 * client safe; every amount comes from the catalogue (`plans.ts`) and is worked
 * out on our side, so it never depends on how a provider prorates and never on
 * an amount sent by the browser.
 *
 *   Start a plan   the whole period's price
 *   Upgrade        (new price − old price) × time left ÷ period length, to the rupee
 *   Extra place    the place's price × time left ÷ period length, to the rupee
 *   Downgrade      nothing today; it starts at the renewal
 */

import {
  extraChildPricePaise,
  planPricePaise,
  PLAN_ORDER,
  type BillingPeriod,
  type PlanKey,
} from './plans';

/** Paise rounded to the nearest whole rupee. */
function toRupee(paise: number): number {
  return Math.round(paise / 100) * 100;
}

/** The share of the period still to come at `now`, from 0 to 1. */
export function shareLeft(periodStart: Date | null, periodEnd: Date | null, now: Date): number {
  if (!periodStart || !periodEnd) return 1;
  const total = periodEnd.getTime() - periodStart.getTime();
  if (total <= 0) return 0;
  const left = periodEnd.getTime() - now.getTime();
  return Math.max(0, Math.min(1, left / total));
}

/** `pricePaise` for the part of the period still to come, to the rupee. */
export function prorate(pricePaise: number, periodStart: Date | null, periodEnd: Date | null, now: Date): number {
  return toRupee(Math.max(0, pricePaise) * shareLeft(periodStart, periodEnd, now));
}

/** To start `planKey` now: the whole period's price; null when it has no price for that period. */
export function startDuePaise(planKey: PlanKey, period: BillingPeriod): number | null {
  return planPricePaise(planKey, period);
}

/** Is `to` a bigger plan than `from`? */
export function isUpgrade(from: PlanKey, to: PlanKey): boolean {
  return PLAN_ORDER.indexOf(to) > PLAN_ORDER.indexOf(from);
}

/**
 * Due today to move from `from` to `to` inside the current period: the price
 * difference for the time left on an upgrade, 0 on a downgrade or no change
 * (a downgrade waits for the renewal). Null when a plan has no price for the period.
 */
export function changeDuePaise(
  from: PlanKey,
  to: PlanKey,
  period: BillingPeriod,
  periodStart: Date | null,
  periodEnd: Date | null,
  now: Date,
): number | null {
  const oldPrice = planPricePaise(from, period);
  const newPrice = planPricePaise(to, period);
  if (newPrice === null || oldPrice === null) return null;
  if (!isUpgrade(from, to)) return 0;
  return prorate(newPrice - oldPrice, periodStart, periodEnd, now);
}

/** Due today for one more extra place until the renewal; null when the plan has none. */
export function extraChildDuePaise(
  planKey: PlanKey,
  period: BillingPeriod,
  periodStart: Date | null,
  periodEnd: Date | null,
  now: Date,
): number | null {
  const price = extraChildPricePaise(planKey, period);
  return price === null ? null : prorate(price, periodStart, periodEnd, now);
}

/** The price of a renewal of `planKey` with `extraChildren` places (what the next period costs). */
export function renewalPaise(planKey: PlanKey, period: BillingPeriod, extraChildren: number): number | null {
  const price = planPricePaise(planKey, period);
  if (price === null) return null;
  const extra = extraChildPricePaise(planKey, period) ?? 0;
  return price + extra * Math.max(0, Math.floor(extraChildren));
}
