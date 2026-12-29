import { NextResponse } from 'next/server';
import { checkRateLimit, clientIpFromForwardedFor } from '@/lib/rateLimit';
import { validateBody, ValidationError } from '@/lib/validateBody';
import { logError } from '@/lib/logger';
import { normaliseEmail } from '@/lib/parentLink/decide';
import { sendParentLink } from '@/lib/parentLink/invite';

export const dynamic = 'force-dynamic';

// POST /api/auth/parent-link/request   body: { email: string }
// "My child already uses MathSpark": emails the one-time parent link to the
// address, if a child is waiting for a parent there. The answer is always
// { ok: true }, whether or not anything was sent, so it never says whether an
// address is known.
export async function POST(req: Request) {
  const ip = clientIpFromForwardedFor(req.headers.get('x-forwarded-for'));
  if (!checkRateLimit(`parent-link-request:${ip}`, 5, 10 * 60_000)) {
    return NextResponse.json({ error: 'Too many requests.' }, { status: 429 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid request body' }, { status: 400 });
  }

  try {
    const { email } = validateBody<{ email: string }>(body, { email: 'string' });
    const clean = normaliseEmail(email);
    if (!clean) {
      return NextResponse.json({ error: 'Please check the email address.' }, { status: 400 });
    }
    // Per address, across all IPs. Over the limit the answer is the same and nothing is sent.
    if (checkRateLimit(`parent-link-email:${clean}`, 3, 60 * 60_000)) {
      await sendParentLink(clean, 'parent-link/request');
    }
    return NextResponse.json({ ok: true });
  } catch (err) {
    if (err instanceof ValidationError) {
      return NextResponse.json({ error: err.message }, { status: 400 });
    }
    logError('[parent-link/request]', err);
    return NextResponse.json({ error: "We couldn't finish that. Please try again." }, { status: 500 });
  }
}
