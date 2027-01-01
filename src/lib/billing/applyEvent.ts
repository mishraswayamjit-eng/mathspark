/**
 * Applies one billing event to a family (server only): the one place a plan
 * changes, for the `test` provider now and a real provider's webhook later
 * (design/SUBSCRIPTION-PLAN.md, section 5.3).
 *
 * Idempotent: every event is stored in PaymentEvent, unique on
 * (provider, eventId), in the same transaction as the change it makes. An event
 * seen before is answered `duplicate` and changes nothing; two copies arriving
 * together cannot both apply (the unique key lets one through, and the other's
 * transaction is undone). A payment is stored with its provider payment id,
 * which is unique too. Only ids, amounts, states and dates are kept: no card,
 * UPI, phone or address data, and no event payload.
 */

import { prisma } from '@/lib/db';
import { gstInsidePaise } from './plans';
import { nextState, type BillingEvent } from './state';
import { FAMILY_SUB_SELECT } from './family';

export type ApplyOutcome = 'applied' | 'duplicate' | 'not_allowed' | 'no_change';

function isUniqueClash(err: unknown): boolean {
  return Boolean(err && typeof err === 'object' && (err as { code?: unknown }).code === 'P2002');
}

/**
 * Applies `event` (id `eventId` from `provider`) to the family of `parentId`.
 * The caller has already checked who the parent is (a signed-in session for
 * the test provider; a verified signature for a webhook).
 */
export async function applyBillingEvent(
  provider: string,
  eventId: string,
  parentId: string,
  event: BillingEvent,
  now: Date = new Date(),
): Promise<ApplyOutcome> {
  try {
    return await prisma.$transaction(async (tx) => {
      const seen = await tx.paymentEvent.findUnique({
        where: { provider_eventId: { provider, eventId } },
        select: { id: true },
      });
      if (seen) return 'duplicate' as const;
      const stored = await tx.paymentEvent.create({
        data: { provider, eventId, type: event.type },
        select: { id: true },
      });

      // One family's events are applied one at a time.
      const lockKey = `family:${parentId}`;
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${lockKey}))`;

      const sub = await tx.familySubscription.findUnique({ where: { parentId }, select: FAMILY_SUB_SELECT });
      const step = nextState(sub, event, now);
      if (!step.ok) {
        await tx.paymentEvent.update({
          where: { id: stored.id },
          data: { processedAt: now, result: `ignored: ${step.reason}` },
        });
        return step.reason;
      }

      const next = {
        ...step.sub,
        // A plan bought through a provider belongs to that provider from then on.
        provider: event.type === 'plan.started' ? provider : step.sub.provider,
      };
      await tx.familySubscription.upsert({
        where: { parentId },
        create: { parentId, ...next },
        update: next,
      });

      if (step.payment) {
        await tx.payment.create({
          data: {
            parentId,
            kind: step.payment.kind,
            planKey: step.payment.planKey,
            amountPaise: step.payment.amountPaise,
            taxPaise: gstInsidePaise(step.payment.amountPaise),
            status: 'paid',
            provider,
            providerPaymentId: step.payment.providerPaymentId,
            periodStart: step.payment.periodStart,
            periodEnd: step.payment.periodEnd,
          },
        });
      }

      await tx.paymentEvent.update({
        where: { id: stored.id },
        data: { processedAt: now, result: 'applied' },
      });
      return 'applied' as const;
    });
  } catch (err) {
    // The same event (or the same payment) stored by a request that got there first.
    if (isUniqueClash(err)) return 'duplicate';
    throw err;
  }
}
