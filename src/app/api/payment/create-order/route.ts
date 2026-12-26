import { NextResponse } from 'next/server';
import Razorpay from 'razorpay';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/db';
import { checkRateLimit } from '@/lib/rateLimit';
import { validateBody, ValidationError } from '@/lib/validateBody';
import { logError } from '@/lib/logger';
import { pendingInvoiceNumber } from '../_lib/orders';

// POST /api/payment/create-order
// Body: { subscriptionId, studentId }
export async function POST(req: Request) {
  // Fail fast if Razorpay credentials are missing — avoids creating "ghost" orders
  // with empty keys that would then fail signature verification on /verify.
  const razorpayKeyId     = process.env.RAZORPAY_KEY_ID;
  const razorpayKeySecret = process.env.RAZORPAY_KEY_SECRET;
  if (!razorpayKeyId || !razorpayKeySecret) {
    logError('[payment/create-order] Razorpay credentials missing');
    return NextResponse.json(
      { error: 'Payments are not configured. Please contact support.' },
      { status: 503 },
    );
  }
  // Lazy init — avoids constructor crash during Next.js build-time page collection
  const razorpay = new Razorpay({
    key_id:     razorpayKeyId,
    key_secret: razorpayKeySecret,
  });
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const userId = session.user.id;
  if (!checkRateLimit(`payment:${userId}`, 10, 60_000)) {
    return NextResponse.json({ error: 'Too many requests.' }, { status: 429 });
  }

  try {
    const { subscriptionId, studentId } = validateBody<{ subscriptionId: string; studentId: string }>(
      await req.json().catch(() => null),
      { subscriptionId: 'string', studentId: 'string' },
    );
    if (!subscriptionId || !studentId) {
      return NextResponse.json({ error: 'subscriptionId and studentId required.' }, { status: 400 });
    }

    // Verify student belongs to this parent
    const student = await prisma.student.findFirst({
      where: { id: studentId, parentId: userId, deletedAt: null },
      select: { id: true },
    });
    if (!student) {
      return NextResponse.json({ error: 'Student not found.' }, { status: 404 });
    }

    const plan = await prisma.subscription.findUnique({ where: { id: subscriptionId } });
    if (!plan || !plan.isActive) {
      return NextResponse.json({ error: 'Invalid subscription plan.' }, { status: 400 });
    }

    const order = await razorpay.orders.create({
      amount:   plan.priceINR,
      currency: 'INR',
      notes:    { subscriptionId, studentId, parentId: userId },
    });

    // The pending order is the server's record of what is being bought: verify
    // and the webhook take the plan, child and amount from this row, never from
    // a request. Real dates and the invoice number are set when it is paid.
    const now = new Date();
    await prisma.order.create({
      data: {
        parentId:        userId,
        subscriptionId:  plan.id,
        studentId:       student.id,
        amountPaise:     plan.priceINR,
        currency:        'INR',
        paymentMethod:   'razorpay',
        paymentStatus:   'pending',
        razorpayOrderId: order.id,
        invoiceNumber:   pendingInvoiceNumber(order.id),
        startsAt:        now,
        expiresAt:       now,
      },
    });

    return NextResponse.json({
      orderId:    order.id,
      amount:     plan.priceINR,
      currency:   'INR',
      keyId:      razorpayKeyId,
      planName:   plan.name,
    });
  } catch (err) {
    if (err instanceof ValidationError) {
      return NextResponse.json({ error: err.message }, { status: 400 });
    }
    logError('[payment/create-order]', err);
    return NextResponse.json({ error: 'Failed to create payment order.' }, { status: 500 });
  }
}
