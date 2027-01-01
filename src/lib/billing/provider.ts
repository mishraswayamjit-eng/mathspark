/**
 * The payment provider seam (server only; design/SUBSCRIPTION-PLAN.md, section 5.7).
 *
 * The server decides what an action costs (`offers.ts`, from the catalogue);
 * a provider only carries it out:
 *
 *   test       provider-free: applies the event at once through the same
 *              `applyBillingEvent` a webhook will use. Never in production:
 *              `paymentsMode()` already answers "off" for `test` when
 *              VERCEL_ENV=production, and `testProvider` checks again.
 *   razorpay   NOT BUILT. See the RAZORPAY SEAM note below.
 *
 * With payments off there is no provider and the billing routes answer 503.
 */

import { paymentsMode, type PaymentsMode } from './paymentsMode';
import type { PricedAction } from './offers';
import type { ApplyOutcome } from './applyEvent';
import { testProvider } from './providers/test';

export interface BeginRequest {
  parentId: string;
  action: PricedAction;
  /**
   * The browser's id for this one press of the button (a fresh one each
   * time). The same id twice is the same action: it is applied once.
   */
  requestId: string;
}

export type BeginOutcome =
  /** Done at once (the test provider): the outcome of applying the event. */
  | { status: 'done'; outcome: ApplyOutcome }
  /**
   * A real provider: the browser finishes the payment on the provider's
   * checkout; only the provider's webhook then changes the plan.
   */
  | { status: 'checkout'; checkout: Record<string, string | number> };

export interface BillingProvider {
  key: 'test' | 'razorpay';
  begin(req: BeginRequest): Promise<BeginOutcome>;
}

/*
 * RAZORPAY SEAM (phase 3). A `razorpay` provider plugs in here, beside
 * `providers/test.ts`, implementing BillingProvider. What it needs:
 *
 *   - Env settings in Vercel only, never in a file: RAZORPAY_KEY_ID,
 *     RAZORPAY_KEY_SECRET, RAZORPAY_WEBHOOK_SECRET, and one Razorpay plan id
 *     per catalogue plan and period (e.g. RAZORPAY_PLAN_SOLO_MONTHLY), or a
 *     map built from them. Answer 503 ("Plans open soon") when any is missing.
 *   - begin(): `start` monthly creates a Razorpay Subscription (UPI Autopay or
 *     card e-mandate) for the plan id; `start` yearly, `change` (upgrade) and
 *     `extra_child` create a one-time Order for the server's amount; `cancel`
 *     cancels the subscription at the period end. Returns { status:
 *     'checkout', checkout: { key, orderId | subscriptionId, amount } } for the
 *     browser's Razorpay Checkout. Never applies an event itself.
 *   - A webhook route, POST /api/billing/webhook/razorpay: read the raw body,
 *     check `x-razorpay-signature` (HMAC-SHA256 of the raw body with
 *     RAZORPAY_WEBHOOK_SECRET, compared timing-safe, as
 *     src/app/api/payment/webhook/route.ts does today), take the event id from
 *     Razorpay's event id header, find the parent from the stored
 *     providerSubscriptionId / order notes, turn the event into a BillingEvent
 *     (subscription.activated/charged -> plan.started or renewal.paid,
 *     payment.failed/subscription.pending -> renewal.failed,
 *     subscription.cancelled -> plan.cancelled, order paid -> plan.changed or
 *     extra_child.added), and call applyBillingEvent('razorpay', eventId, ...).
 *     Answer 200 for a duplicate. Read Razorpay's current subscription state
 *     rather than trusting event order.
 *   - Store providerCustomerId / providerSubscriptionId on FamilySubscription.
 *   - No npm package is added by this phase; the `razorpay` dependency
 *     already in package.json is what the old /api/payment routes use.
 */

/** The provider for the current payments mode; null when payments are off or the provider is not built. */
export function billingProvider(mode: PaymentsMode = paymentsMode()): BillingProvider | null {
  if (mode === 'test') return testProvider;
  // mode === 'razorpay': not built yet (RAZORPAY SEAM above).
  return null;
}
