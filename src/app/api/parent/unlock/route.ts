import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import bcrypt from 'bcryptjs';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/db';
import { checkRateLimit } from '@/lib/rateLimit';
import { logError } from '@/lib/logger';
import { validateBody, ValidationError } from '@/lib/validateBody';
import { UNLOCK_NO_MATCH_CODE, UNLOCK_NOT_RIGHT_LINE } from '@/lib/parent/grownUpLock';
import {
  PARENT_UNLOCK_SECONDS, clearParentUnlockCookie, createParentUnlockToken, isParentUnlocked,
  setParentUnlockCookie,
} from '@/lib/parent/unlock';

export const dynamic = 'force-dynamic';

const NO_STORE = { 'Cache-Control': 'private, no-store' };

/** Password tries per parent per 15 minutes. Every try counts, right or not. */
const UNLOCK_TRIES_PER_15_MIN = 10;

// The parent lock ("Grown-ups only"; src/lib/parent/grownUpLock.ts).
//
// GET    /api/parent/unlock                  → { unlocked: boolean }
// POST   /api/parent/unlock  { password }    → { ok: true, seconds } and the cookie
//   401 not signed in as a parent (or the account was closed)
//   429 over UNLOCK_TRIES_PER_15_MIN tries for this parent (every try counts)
//   400 a bad body
//   403 { code: 'unlock_no_match' } the password does not match
// DELETE /api/parent/unlock                  → { ok: true }, the cookie cleared
//   (sign-out; needs no session, it only ever locks)

export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401, headers: NO_STORE });
  }
  return NextResponse.json({ unlocked: await isParentUnlocked(session.user.id) }, { headers: NO_STORE });
}

export async function POST(req: Request) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401, headers: NO_STORE });
  }
  const parentId = session.user.id;
  if (!checkRateLimit(`parent-unlock:${parentId}`, UNLOCK_TRIES_PER_15_MIN, 15 * 60_000)) {
    return NextResponse.json({ error: 'Too many tries.' }, { status: 429, headers: NO_STORE });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid request body' }, { status: 400, headers: NO_STORE });
  }

  try {
    const { password } = validateBody<{ password: string }>(body, { password: 'string' });
    // bcrypt reads at most 72 bytes; anything this long is not a real password.
    if (!password || password.length > 1024) {
      return NextResponse.json({ error: UNLOCK_NOT_RIGHT_LINE, code: UNLOCK_NO_MATCH_CODE }, { status: 400, headers: NO_STORE });
    }

    const parent = await prisma.parent.findUnique({
      where: { id: parentId },
      select: { passwordHash: true, deletedAt: true },
    });
    if (!parent || parent.deletedAt) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401, headers: NO_STORE });
    }
    if (!(await bcrypt.compare(password, parent.passwordHash))) {
      return NextResponse.json({ error: UNLOCK_NOT_RIGHT_LINE, code: UNLOCK_NO_MATCH_CODE }, { status: 403, headers: NO_STORE });
    }

    const res = NextResponse.json({ ok: true, seconds: PARENT_UNLOCK_SECONDS }, { headers: NO_STORE });
    setParentUnlockCookie(res, await createParentUnlockToken(parentId));
    return res;
  } catch (err) {
    if (err instanceof ValidationError) {
      return NextResponse.json({ error: err.message }, { status: 400, headers: NO_STORE });
    }
    logError('[parent/unlock]', err);
    return NextResponse.json({ error: "We couldn't finish that. Please try again." }, { status: 500, headers: NO_STORE });
  }
}

export async function DELETE() {
  const res = NextResponse.json({ ok: true }, { headers: NO_STORE });
  clearParentUnlockCookie(res);
  return res;
}
