/**
 * The grown-up words for plans (design/SUBSCRIPTION-PLAN.md, sections 3.5 and
 * 7). Pure and client safe. For parents only: a child never sees a plan, a
 * price, a trial or a payment.
 *
 * Plain and calm: say what the plan is, what it costs and when something
 * happens. No pressure, no countdowns, no "last chance", no fault words.
 */

import type { SubscriptionStatus } from './entitlements';
import type { BillingSummary, PlanOption } from './offers';
import { PLANS, formatRupees, type BillingPeriod, type PlanKey } from './plans';

export const BILLING_OPEN_SOON_LINE = 'Plans open soon. Everything works as it does now until then.';
export const BILLING_NOT_NOW_LINE = "We couldn't do that just now. Please try again.";
export const BILLING_NOT_OFFERED_LINE = 'That choice is not open for your plan right now. Please look at the choices again.';

/** "8 January 2027", India time. */
export function billingDate(iso: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Kolkata' });
}

export function perPeriod(paise: number, period: BillingPeriod): string {
  return `${formatRupees(paise)} a ${period === 'monthly' ? 'month' : 'year'}`;
}

function childrenWord(n: number): string {
  return n === 1 ? '1 child' : `${n} children`;
}

/** The plan's name as the heading shows it. */
export function planTitle(s: BillingSummary): string {
  if (s.status === 'trialing') return `Free trial of ${PLANS[s.planKey].name}`;
  return `${PLANS[s.planKey].name} plan`;
}

/** One or two plain lines under the heading: what happens next. */
export function planStatusLines(s: BillingSummary): string[] {
  const lines: string[] = [];
  const status: SubscriptionStatus = s.status;
  if (status === 'trialing') {
    lines.push(`The trial runs until ${billingDate(s.trialEndsAt)}. No payment is taken.`);
    lines.push('After that your family moves to the Free plan unless you choose a plan. Nothing is deleted.');
  } else if (status === 'active') {
    const next = s.nextPaymentPaise !== null && s.period ? ` for ${formatRupees(s.nextPaymentPaise)}` : '';
    lines.push(`Renews on ${billingDate(s.renewsAt)}${next}.`);
  } else if (status === 'past_due' || status === 'grace') {
    lines.push('The last renewal payment did not go through.');
    lines.push(`Everything stays open until ${billingDate(s.graceEndsAt)} while it is tried again.`);
  } else if (status === 'cancelled') {
    lines.push(`Your plan will not renew. It stays open until ${billingDate(s.endsAt)}, then your family moves to the Free plan.`);
    lines.push('Nothing is deleted.');
  } else {
    lines.push(`The Free plan: ${childrenWord(PLANS.free.childCap)}, with a smaller daily helping of Sparky.`);
  }
  if (s.pendingPlanKey) {
    lines.push(`From ${billingDate(s.renewsAt)} your plan becomes ${PLANS[s.pendingPlanKey].name}.`);
  }
  return lines;
}

/** "2 of 2 children", and a note when some are waiting for a place. */
export function childrenLine(s: BillingSummary): string {
  const base = `${s.children.active} of ${childrenWord(s.children.limit)} active`;
  if (s.children.paused <= 0) return base;
  const waiting = s.children.paused === 1 ? '1 child is' : `${s.children.paused} children are`;
  return `${base}. ${waiting} waiting for a place; their progress is kept.`;
}

/** What the plan holds, in a few words, for a choice card. */
export function planHoldsLine(key: PlanKey): string {
  const plan = PLANS[key];
  const extra = plan.extraChild ? `, and room for ${plan.extraChild.max} more at ${formatRupees(plan.extraChild.priceMonthlyPaise)} a month each` : '';
  return `${childrenWord(plan.childCap)}${extra}`;
}

/** The button on a choice card. */
export function optionButton(o: PlanOption): string {
  const name = PLANS[o.planKey].name;
  switch (o.kind) {
    case 'start':
      return `Choose ${name}`;
    case 'upgrade':
      return `Move to ${name}`;
    case 'downgrade':
      return `Move to ${name} at renewal`;
    case 'keep':
      return `Keep ${name}`;
    default:
      return name;
  }
}

/** The cost line on a choice card. */
export function optionCost(o: PlanOption, renewsAt: string | null): string {
  const then = perPeriod(o.pricePaise, o.period);
  switch (o.kind) {
    case 'start':
      return `${then}. Paid today: ${formatRupees(o.dueTodayPaise)}.`;
    case 'upgrade':
      return `${formatRupees(o.dueTodayPaise)} today for the rest of this period, then ${then}.`;
    case 'downgrade':
      return `Nothing today. ${then} from ${billingDate(renewsAt)}.`;
    case 'keep':
      return `Nothing today. ${then} from ${billingDate(renewsAt)}.`;
    default:
      return then;
  }
}
