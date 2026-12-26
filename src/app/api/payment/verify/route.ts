import { NextResponse } from 'next/server';
import crypto from 'crypto';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { checkRateLimit } from '@/lib/rateLimit';
import { validateBody, ValidationError } from '@/lib/validateBody';
import { logError } from '@/lib/logger';
import { activatePaidOrder } from '../_lib/orders';

/** Razorpay ids and signatures are short; anything longer is not one. */
const MAX_FIELD_LENGTH = 128;

// POST /api/payment/verify
// Body: { razorpayOrderId, razorpayPaymentId, razorpaySignature }
// The plan, child and amount come from the pending Order that
// /api/payment/create-order stored for this Razorpay order, never from the body
// (any subscriptionId / studentId sent by older clients is ignored).
export async function POST(req: Request) {
  // Without the secret no signature can be checked: refuse rather than accept
  // signatures made with an empty key.
  const secret = process.env.RAZORPAY_KEY_SECRET;
  if (!secret) {
    logError('[payment/verify] RAZORPAY_KEY_SECRET is not set');
    return NextResponse.json(
      { error: 'Payments are not configured. Please contact support.' },
      { status: 503 },
    );
  }

  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  const parentId = session.user.id;

  if (!checkRateLimit(`payment-verify:${parentId}`, 10, 60_000)) {
    return NextResponse.json({ error: 'Too many requests.' }, { status: 429 });
  }

  try {
    const { razorpayOrderId, razorpayPaymentId, razorpaySignature } = validateBody<{
      razorpayOrderId: string;
      razorpayPaymentId: string;
      razorpaySignature: string;
    }>(
      await req.json().catch(() => null),
      { razorpayOrderId: 'string', razorpayPaymentId: 'string', razorpaySignature: 'string' },
    );
    if (
      !razorpayOrderId || !razorpayPaymentId || !razorpaySignature ||
      razorpayOrderId.length > MAX_FIELD_LENGTH ||
      razorpayPaymentId.length > MAX_FIELD_LENGTH ||
      razorpaySignature.length > MAX_FIELD_LENGTH
    ) {
      return NextResponse.json({ error: 'Invalid payment details.' }, { status: 400 });
    }

    // Verify Razorpay signature (timing-safe)
    const expected = crypto
      .createHmac('sha256', secret)
      .update(`${razorpayOrderId}|${razorpayPaymentId}`)
      .digest('hex');
    const expectedBuf = Buffer.from(expected);
    const givenBuf    = Buffer.from(razorpaySignature);
    if (expectedBuf.length !== givenBuf.length || !crypto.timingSafeEqual(expectedBuf, givenBuf)) {
      return NextResponse.json({ error: 'Invalid payment signature.' }, { status: 400 });
    }

    const result = await activatePaidOrder({ razorpayOrderId, razorpayPaymentId, parentId });

    switch (result.status) {
      case 'activated':
      case 'already_paid':
        return NextResponse.json({
          ok:            true,
          invoiceNumber: result.invoiceNumber,
          expiresAt:     result.expiresAt.toISOString(),
        });
      case 'plan_inactive':
        logError(`[payment/verify] paid order ${razorpayOrderId} (payment ${razorpayPaymentId}) is for an inactive plan`);
        return NextResponse.json(
          { error: 'This plan is no longer available. Please contact support about your payment.' },
          { status: 409 },
        );
      case 'student_unavailable':
        return NextResponse.json({ error: 'Student not found.' }, { status: 404 });
      default:
        return NextResponse.json({ error: 'Order not found.' }, { status: 404 });
    }
  } catch (err) {
    if (err instanceof ValidationError) {
      return NextResponse.json({ error: err.message }, { status: 400 });
    }
    logError('[payment/verify]', err);
    return NextResponse.json({ error: 'Failed to verify payment.' }, { status: 500 });
  }
}
