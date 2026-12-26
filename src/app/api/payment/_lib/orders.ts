/**
 * The one way an Order becomes paid, shared by /api/payment/verify (the
 * browser's word, with the Razorpay signature) and /api/payment/webhook
 * (Razorpay's own word). Whichever arrives first activates the plan; the other
 * finds the order already paid and changes nothing.
 *
 * The plan, child and amount always come from the pending Order row that
 * /api/payment/create-order wrote from the server's own plan lookup, never
 * from a request body.
 */
import { prisma } from '@/lib/db';
import { MS_PER_DAY } from '@/lib/timeConstants';

/** Statuses an order can be paid from (a failed try can be followed by a good one). */
const PAYABLE_STATUSES = ['pending', 'failed'];

/**
 * The invoice number a pending order holds until it is paid. `invoiceNumber`
 * is required and unique, and Razorpay order ids are unique.
 */
export function pendingInvoiceNumber(razorpayOrderId: string): string {
  return `PENDING-${razorpayOrderId}`;
}

export type ActivationResult =
  | { status: 'activated' | 'already_paid'; invoiceNumber: string; expiresAt: Date }
  | { status: 'not_found' | 'plan_inactive' | 'student_unavailable' };

/**
 * Move the Razorpay order's pending Order row to paid and give the child the
 * plan. `parentId`, when given, limits the lookup to that parent's orders.
 * Call only after the Razorpay signature has been checked.
 */
export async function activatePaidOrder(opts: {
  razorpayOrderId: string;
  razorpayPaymentId: string;
  parentId?: string;
}): Promise<ActivationResult> {
  const { razorpayOrderId, razorpayPaymentId, parentId } = opts;

  const order = await prisma.order.findFirst({
    where: parentId
      ? { razorpayOrderId, paymentMethod: 'razorpay', parentId }
      : { razorpayOrderId, paymentMethod: 'razorpay' },
    orderBy: { createdAt: 'asc' },
    select: {
      id:             true,
      parentId:       true,
      studentId:      true,
      subscriptionId: true,
      paymentStatus:  true,
      invoiceNumber:  true,
      expiresAt:      true,
      subscription:   { select: { isActive: true, durationDays: true } },
      student:        { select: { parentId: true, deletedAt: true } },
    },
  });
  if (!order) return { status: 'not_found' };
  if (order.paymentStatus === 'paid') {
    return { status: 'already_paid', invoiceNumber: order.invoiceNumber, expiresAt: order.expiresAt };
  }
  if (PAYABLE_STATUSES.indexOf(order.paymentStatus) < 0) return { status: 'not_found' };
  if (!order.subscription.isActive) return { status: 'plan_inactive' };
  if (order.student.deletedAt || order.student.parentId !== order.parentId) {
    return { status: 'student_unavailable' };
  }

  const now       = new Date();
  const expiresAt = new Date(now.getTime() + order.subscription.durationDays * MS_PER_DAY);
  const prefix    = `MS-${now.getFullYear()}-`;

  const activated = await prisma.$transaction(async (tx) => {
    // One activation at a time: keeps invoice numbers in sequence and unique.
    // The lock is released when the transaction ends.
    const lockKey = 'payment:invoice-sequence';
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${lockKey}))`;

    const last = await tx.order.findFirst({
      where:   { invoiceNumber: { startsWith: prefix } },
      orderBy: { invoiceNumber: 'desc' },
      select:  { invoiceNumber: true },
    });
    const lastSeq = last ? parseInt(last.invoiceNumber.slice(prefix.length), 10) : 0;
    const invoiceNumber = prefix + String((isNaN(lastSeq) ? 0 : lastSeq) + 1).padStart(5, '0');

    // pending/failed -> paid, only once: a replay (or the webhook racing the
    // browser) finds nothing to move and changes nothing.
    const moved = await tx.order.updateMany({
      where: { id: order.id, paymentStatus: { in: PAYABLE_STATUSES } },
      data: {
        paymentStatus: 'paid',
        razorpayPaymentId,
        invoiceNumber,
        startsAt:      now,
        expiresAt,
      },
    });
    if (moved.count !== 1) return false;

    await tx.student.update({
      where: { id: order.studentId },
      data:  { subscriptionId: order.subscriptionId },
    });
    return { invoiceNumber, expiresAt };
  });

  if (activated) return { status: 'activated', invoiceNumber: activated.invoiceNumber, expiresAt: activated.expiresAt };

  // Someone else paid it while we waited: report what they stored.
  const done = await prisma.order.findUnique({
    where:  { id: order.id },
    select: { paymentStatus: true, invoiceNumber: true, expiresAt: true },
  });
  if (done && done.paymentStatus === 'paid') {
    return { status: 'already_paid', invoiceNumber: done.invoiceNumber, expiresAt: done.expiresAt };
  }
  return { status: 'not_found' };
}
