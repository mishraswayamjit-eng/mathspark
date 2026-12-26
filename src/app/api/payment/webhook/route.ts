import { NextResponse } from 'next/server';
import crypto from 'crypto';
import { prisma } from '@/lib/db';
import { logError } from '@/lib/logger';
import { activatePaidOrder } from '../_lib/orders';

export const dynamic = 'force-dynamic';

// POST /api/payment/webhook
// Handles Razorpay webhook events
export async function POST(req: Request) {
  const secret = process.env.RAZORPAY_WEBHOOK_SECRET;
  if (!secret) {
    logError('[payment/webhook] RAZORPAY_WEBHOOK_SECRET is not set');
    return NextResponse.json({ error: 'Webhook not configured' }, { status: 500 });
  }

  const body      = await req.text();
  const signature = req.headers.get('x-razorpay-signature') ?? '';

  // Verify webhook signature (timing-safe to prevent timing attacks)
  const expected    = Buffer.from(crypto.createHmac('sha256', secret).update(body).digest('hex'));
  const signatureBuf = Buffer.from(signature);
  if (
    !signature ||
    expected.length !== signatureBuf.length ||
    !crypto.timingSafeEqual(expected, signatureBuf)
  ) {
    return NextResponse.json({ error: 'Invalid signature' }, { status: 400 });
  }

  try {
    const event = JSON.parse(body) as {
      event: string;
      payload: { payment: { entity: { id: string; order_id: string; status: string } } };
    };

    const payment = event.payload?.payment?.entity;
    if (!payment || typeof payment.order_id !== 'string' || !payment.order_id) {
      return NextResponse.json({ ok: true });
    }

    if (event.event === 'payment.captured') {
      // The same one-time pending -> paid move as /api/payment/verify, with the
      // plan and child taken from the stored order. If verify got there first
      // this changes nothing.
      const result = await activatePaidOrder({
        razorpayOrderId:   payment.order_id,
        razorpayPaymentId: String(payment.id),
      });
      if (result.status !== 'activated' && result.status !== 'already_paid') {
        // Money was taken but no plan was given: needs a person to look.
        logError(`[payment/webhook] captured payment ${String(payment.id)} for order ${payment.order_id} not activated: ${result.status}`);
      }
    } else if (event.event === 'payment.failed') {
      // Only a pending order can fail; a paid one is never moved back.
      await prisma.order.updateMany({
        where: { razorpayOrderId: payment.order_id, paymentStatus: 'pending' },
        data:  { paymentStatus: 'failed' },
      });
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    logError('[payment/webhook]', err);
    return NextResponse.json({ error: 'Webhook processing failed' }, { status: 500 });
  }
}
