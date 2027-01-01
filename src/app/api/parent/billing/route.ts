import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { checkRateLimit } from '@/lib/rateLimit';
import { logError } from '@/lib/logger';
import { validateBody, ValidationError } from '@/lib/validateBody';
import { requireParentUnlock } from '@/lib/parent/unlock';
import { paymentsOn } from '@/lib/billing/paymentsMode';
import { familyState, loadFamily } from '@/lib/billing/family';
import { billingSummary, parseBillingRequest, priceRequest } from '@/lib/billing/offers';
import { billingProvider } from '@/lib/billing/provider';
import {
  BILLING_NOT_NOW_LINE,
  BILLING_NOT_OFFERED_LINE,
  BILLING_OPEN_SOON_LINE,
} from '@/lib/billing/words';

export const dynamic = 'force-dynamic';

const NO_STORE = { 'Cache-Control': 'private, no-store' };

/** Changes a parent may make to the plan in ten minutes. */
const CHANGES_PER_10_MIN = 10;

// The family's plan (design/SUBSCRIPTION-PLAN.md, Phase 2).
//
// GET  /api/parent/billing
//   → BillingSummary (src/lib/billing/offers.ts): the plan, children used,
//     renewal or trial end, and every choice open today with its cost.
// POST /api/parent/billing   body: { action, planKey?, period?, requestId }
//   action: 'start' (planKey, period) | 'change' (planKey) | 'extra_child' | 'cancel'
//   requestId: the browser's id for this one press (8 to 64 letters, digits,
//   '-' or '_'); the same id twice is applied once.
//   The amount is always worked out here from the catalogue; anything else in
//   the body (an amount, a parent id) is ignored.
//   → { outcome, summary } once the provider has applied it (the test
//     provider), or { checkout } for a real provider's checkout (not built).
//
// Both: a parent session for THIS family (the session's own id, never one
// from the body), the grown-ups lock (src/lib/parent/unlock.ts), and payments
// on. With payments off (the default) they answer 404 { on: false } and read
// nothing. POST is rate limited and validated.

function offResponse(): NextResponse {
  return NextResponse.json({ on: false, error: BILLING_OPEN_SOON_LINE }, { status: 404, headers: NO_STORE });
}

export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  if (!paymentsOn()) return offResponse();
  const parentId = session.user.id;
  const locked = await requireParentUnlock(parentId);
  if (locked) return locked;

  try {
    const now = new Date();
    const family = await loadFamily(parentId, now);
    if (!family) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    return NextResponse.json(
      { on: true, summary: billingSummary(familyState(family), now), canPay: billingProvider() !== null },
      { headers: NO_STORE },
    );
  } catch (err) {
    logError('[parent/billing GET]', err);
    return NextResponse.json({ error: BILLING_NOT_NOW_LINE }, { status: 500, headers: NO_STORE });
  }
}

export async function POST(req: Request) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  if (!paymentsOn()) return offResponse();
  const parentId = session.user.id;
  const locked = await requireParentUnlock(parentId);
  if (locked) return locked;

  if (!checkRateLimit(`parent-billing:${parentId}`, CHANGES_PER_10_MIN, 10 * 60_000)) {
    return NextResponse.json({ error: 'Too many requests.' }, { status: 429, headers: NO_STORE });
  }

  let request;
  let requestId: string;
  try {
    const body = validateBody<{ action: string; planKey?: string; period?: string; requestId: string }>(
      await req.json(),
      { action: 'string', planKey: 'string?', period: 'string?', requestId: 'string' },
    );
    request = parseBillingRequest(body);
    requestId = body.requestId;
    if (!request || !/^[A-Za-z0-9_-]{8,64}$/.test(requestId)) {
      return NextResponse.json({ error: BILLING_NOT_OFFERED_LINE }, { status: 400, headers: NO_STORE });
    }
  } catch (err) {
    const message = err instanceof ValidationError ? err.message : 'Invalid request body';
    return NextResponse.json({ error: message }, { status: 400, headers: NO_STORE });
  }

  const provider = billingProvider();
  if (!provider) {
    return NextResponse.json({ error: BILLING_OPEN_SOON_LINE }, { status: 503, headers: NO_STORE });
  }

  try {
    const now = new Date();
    const family = await loadFamily(parentId, now);
    if (!family) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const priced = priceRequest(familyState(family), request, now);
    if (!priced.ok) {
      return NextResponse.json({ error: BILLING_NOT_OFFERED_LINE }, { status: 409, headers: NO_STORE });
    }

    const begun = await provider.begin({ parentId, action: priced.action, requestId });
    if (begun.status === 'checkout') {
      return NextResponse.json({ checkout: begun.checkout }, { headers: NO_STORE });
    }
    const after = await loadFamily(parentId, new Date());
    return NextResponse.json(
      { outcome: begun.outcome, summary: after ? billingSummary(familyState(after), new Date()) : null },
      { headers: NO_STORE },
    );
  } catch (err) {
    logError('[parent/billing POST]', err);
    return NextResponse.json({ error: BILLING_NOT_NOW_LINE }, { status: 500, headers: NO_STORE });
  }
}
