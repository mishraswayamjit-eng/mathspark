import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { Prisma } from '@prisma/client';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/db';
import { checkRateLimit } from '@/lib/rateLimit';
import { logError } from '@/lib/logger';
import { validateBody, ValidationError } from '@/lib/validateBody';
import { sendEmail } from '@/lib/mailer';
import { maskEmail } from '@/lib/parentEmail';
import { inviteState, normaliseEmail } from '@/lib/parentLink/decide';
import { looksLikeLinkToken } from '@/lib/parentLink/token';
import { buildEmailChangedNotice, emailChangeTokenHash } from '@/lib/parentLink/emailChange';

export const dynamic = 'force-dynamic';

const INVALID = 'This link has run out, was already used, or is for a different account.';

/** Thrown inside the transaction to undo using up the link. */
class ChangeRaced extends Error {}

// POST /api/parent/emails/confirm   body: { token: string }
//
// Finishes an email change asked for at POST /api/parent/emails/change. The
// caller must be signed in as the parent who asked: the link's stored hash is
// bound to that parent, their email at the time and their password
// (src/lib/parentLink/emailChange.ts), so any other session finds nothing.
//
// In one transaction: the link is used up, Parent.email becomes the new address
// (marked as proved: the link was opened from it), any reset or confirm link
// emailed to the old address stops working, and the children's
// Student.parentEmail is cleared where it was the old or the new address (so
// the old address no longer signs the children in; a second grown-up's address
// is kept). Then the old address gets a notice (best effort).
//
//   401 not signed in → the page asks the parent to sign in and open the link again
//   400 unknown, used, expired or someone else's link
//   409 another account took the address meanwhile
//   429 too many tries
//   → 200 { ok: true, email }
export async function POST(req: Request) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Please sign in first.', signIn: true }, { status: 401 });
  }
  const parentId = session.user.id;
  if (!checkRateLimit(`parent-email-confirm:${parentId}`, 10, 15 * 60_000)) {
    return NextResponse.json({ error: 'Too many requests.' }, { status: 429 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid request body' }, { status: 400 });
  }

  try {
    const { token } = validateBody<{ token: string }>(body, { token: 'string' });
    if (!looksLikeLinkToken(token)) return NextResponse.json({ error: INVALID }, { status: 400 });

    const parent = await prisma.parent.findUnique({
      where: { id: parentId },
      select: { id: true, email: true, passwordHash: true, deletedAt: true },
    });
    if (!parent || parent.deletedAt) {
      return NextResponse.json({ error: 'Please sign in first.', signIn: true }, { status: 401 });
    }

    const now = new Date();
    const invite = await prisma.parentInvite.findUnique({ where: { tokenHash: emailChangeTokenHash(token, parent) } });
    const newEmail = invite ? normaliseEmail(invite.email) : '';
    const oldEmail = parent.email;
    if (!invite || inviteState(invite, now) !== 'ok' || !newEmail || newEmail === normaliseEmail(oldEmail)) {
      return NextResponse.json({ error: INVALID }, { status: 400 });
    }

    const taken = await prisma.parent.findUnique({ where: { email: newEmail }, select: { id: true } });
    if (taken) {
      return NextResponse.json({ error: 'That email belongs to another account.' }, { status: 409 });
    }

    try {
      await prisma.$transaction(async (tx) => {
        const claimed = await tx.parentInvite.updateMany({
          where: { id: invite.id, usedAt: null, expiresAt: { gt: now } },
          data:  { usedAt: now },
        });
        if (claimed.count !== 1) throw new ChangeRaced();
        const changed = await tx.parent.updateMany({
          where: { id: parent.id, email: oldEmail, deletedAt: null },
          data:  { email: newEmail, emailVerifiedAt: now, resetToken: null, resetTokenExpiry: null },
        });
        if (changed.count !== 1) throw new ChangeRaced();
        await tx.student.updateMany({
          where: {
            parentId: parent.id,
            OR: [
              { parentEmail: { equals: oldEmail, mode: 'insensitive' } },
              { parentEmail: { equals: newEmail, mode: 'insensitive' } },
            ],
          },
          data: { parentEmail: null },
        });
      });
    } catch (err) {
      if (err instanceof ChangeRaced) return NextResponse.json({ error: INVALID }, { status: 400 });
      // The address was taken by another account in the same moment; nothing was changed.
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
        return NextResponse.json({ error: 'That email belongs to another account.' }, { status: 409 });
      }
      throw err;
    }

    // Tell the old address. Never fails the change: sendEmail does not throw.
    const notice = buildEmailChangedNotice({ newEmailShown: maskEmail(newEmail) });
    await sendEmail('parent/emails/confirm', { to: oldEmail, ...notice });

    return NextResponse.json({ ok: true, email: newEmail });
  } catch (err) {
    if (err instanceof ValidationError) {
      return NextResponse.json({ error: err.message }, { status: 400 });
    }
    logError('[parent/emails/confirm]', err);
    return NextResponse.json({ error: "We couldn't finish that. Please try again." }, { status: 500 });
  }
}
