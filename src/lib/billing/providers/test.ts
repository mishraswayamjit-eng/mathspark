/**
 * The `test` payment provider (server only; design/SUBSCRIPTION-PLAN.md,
 * section 5.7): no money moves and no keys are needed. An action is turned
 * into the same event a real provider's webhook would send and applied at once
 * through `applyBillingEvent`, so the whole flow (trial, plans, extra place,
 * cancel) runs before a company or merchant account exists.
 *
 * Never in production: refused when VERCEL_ENV=production, whatever the caller
 * thinks the payments mode is.
 */

import { createHash } from 'crypto';
import { applyBillingEvent } from '../applyEvent';
import type { BeginOutcome, BeginRequest, BillingProvider } from '../provider';
import type { BillingEvent } from '../state';

/** The id of this action's event: the same press of the button is the same event. */
export function testEventId(parentId: string, kind: string, requestId: string): string {
  return `test:${parentId}:${kind}:${requestId}`;
}

/** A payment id for the event (unique per event, so a repeat never stores a second payment). */
export function testPaymentId(eventId: string): string {
  return `test_pay_${createHash('sha256').update(eventId).digest('hex').slice(0, 24)}`;
}

export const testProvider: BillingProvider = {
  key: 'test',
  async begin(req: BeginRequest): Promise<BeginOutcome> {
    if (process.env.VERCEL_ENV === 'production') {
      throw new Error('The test payment provider is never used in production.');
    }
    const { action } = req;
    const eventId = testEventId(req.parentId, action.kind, req.requestId);
    const paymentId = testPaymentId(eventId);
    let event: BillingEvent;
    switch (action.kind) {
      case 'start':
        event = { type: 'plan.started', planKey: action.planKey, period: action.period, amountPaise: action.amountPaise, paymentId };
        break;
      case 'change':
        event = { type: 'plan.changed', planKey: action.planKey, amountPaise: action.amountPaise, paymentId: action.amountPaise > 0 ? paymentId : null };
        break;
      case 'extra_child':
        event = { type: 'extra_child.added', amountPaise: action.amountPaise, paymentId };
        break;
      case 'cancel':
        event = { type: 'plan.cancelled' };
        break;
      default:
        throw new Error('Unknown billing action');
    }
    return { status: 'done', outcome: await applyBillingEvent('test', eventId, req.parentId, event) };
  },
};
