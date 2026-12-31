import { NextResponse } from 'next/server';
import { checkRateLimit, clientIpFromForwardedFor } from '@/lib/rateLimit';
import { validateBody, ValidationError } from '@/lib/validateBody';
import { LOOK_COOKIE, isLook } from '@/lib/look/looks';
import { isLookChooserOn, lookCookieOptions } from '@/lib/look/switch';

export const dynamic = 'force-dynamic';

/**
 * POST /api/look: keep the child's look on this device.
 *
 * Body: { look: 'notebook' | 'world' }. Reply: { look } and the `ms_look` cookie
 * (SameSite=Lax, path /, one year, Secure in production). Not HttpOnly: the page
 * writes the same cookie at the moment of the pick and sends this with keepalive
 * (src/lib/look/keep.ts), so the choice holds even if the child moves on before
 * this answers. The server stays the judge of the value: only the two look names
 * are accepted here, and getLook() ignores anything else in the cookie.
 *
 * No sign-in needed, on purpose: the chooser also appears during sign-up (/start),
 * before the child has an account. The cookie holds only the look's name, nothing
 * is stored in the database and no personal data is read or kept, so there is
 * nothing to protect behind a session. Rate limited per IP all the same.
 *
 * With LOOK_CHOOSER off it refuses (503, the same answer as other switched-off
 * features) and sets nothing.
 */

// A child tapping between two cards: 20 changes a minute is far more than anyone needs.
const PER_MINUTE = 20;

export async function POST(req: Request) {
  if (!isLookChooserOn()) {
    return NextResponse.json({ error: 'Choosing a look is not available yet.' }, { status: 503 });
  }

  const ip = clientIpFromForwardedFor(req.headers.get('x-forwarded-for'));
  if (!checkRateLimit(`look:${ip}`, PER_MINUTE, 60_000)) {
    return NextResponse.json({ error: 'Too many changes. Try again in a minute.' }, { status: 429 });
  }

  let look: unknown;
  try {
    const body = validateBody<{ look: string }>(await req.json(), { look: 'string' });
    look = body.look;
  } catch (err) {
    // Malformed JSON (SyntaxError) and a wrong shape (ValidationError) are both the caller's mistake.
    const message = err instanceof ValidationError ? err.message : 'Request body must be JSON';
    return NextResponse.json({ error: message }, { status: 400 });
  }
  if (!isLook(look)) {
    return NextResponse.json({ error: 'Unknown look' }, { status: 400 });
  }

  const res = NextResponse.json({ look });
  res.cookies.set(LOOK_COOKIE, look, lookCookieOptions());
  return res;
}
