import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import bcrypt from 'bcryptjs';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/db';
import { checkRateLimit } from '@/lib/rateLimit';
import { logError } from '@/lib/logger';
import { validateBody, ValidationError } from '@/lib/validateBody';
import { isEmailConfigured, publicBaseUrl, sendEmail } from '@/lib/mailer';
import { LINK_SEND_WINDOW_MS, MAX_LINKS_PER_WINDOW } from '@/lib/parentLink/decide';
import { EMAIL_CHANGE_REQUESTS_PER_HOUR, parseNewAccountEmail } from '@/lib/parent/signInEmails';
import {
  buildEmailChangeLinkEmail, emailChangeExpiry, emailChangeLink, newEmailChangeToken,
} from '@/lib/parentLink/emailChange';

export const dynamic = 'force-dynamic';

// POST /api/parent/emails/change   body: { newEmail: string; password: string }
//
// Asks to change the parent account's email. Nothing changes here: a one-time
// link is emailed to the NEW address, and the change is made only when it is
// opened by this parent (POST /api/parent/emails/confirm; see
// src/lib/parentLink/emailChange.ts for how the link is bound to the account).
//
// Checks, in order:
//   401 not signed in (or the account was closed)
//   429 over EMAIL_CHANGE_REQUESTS_PER_HOUR an hour for this parent (every try counts,
//       so the password cannot be guessed here)
//   400 a bad body or address, or the address already in use on this account
//   403 the password does not match (checked before anything is said about the address)
//   503 email is not set up: no link can be sent, so nothing is done
//   409 another parent account has that address
//   429 the address has had MAX_LINKS_PER_WINDOW links in a day (same cap as parent links)
//   502 the email provider did not take the message (the link is deleted again)
//   → 200 { ok: true }
export async function POST(req: Request) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  const parentId = session.user.id;
  if (!checkRateLimit(`parent-email-change:${parentId}`, EMAIL_CHANGE_REQUESTS_PER_HOUR, 60 * 60_000)) {
    return NextResponse.json({ error: 'Too many requests.' }, { status: 429 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid request body' }, { status: 400 });
  }

  try {
    const { newEmail, password } = validateBody<{ newEmail: string; password: string }>(
      body,
      { newEmail: 'string', password: 'string' },
    );
    // bcrypt reads at most 72 bytes; anything this long is not a real password.
    if (!password || password.length > 1024 || newEmail.length > 320) {
      return NextResponse.json({ error: 'Please check the details.' }, { status: 400 });
    }

    const parent = await prisma.parent.findUnique({
      where: { id: parentId },
      select: { id: true, email: true, passwordHash: true, deletedAt: true },
    });
    if (!parent || parent.deletedAt) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const parsed = parseNewAccountEmail(newEmail, parent.email);
    if (!parsed.ok) return NextResponse.json({ error: parsed.problem }, { status: 400 });

    if (!(await bcrypt.compare(password, parent.passwordHash))) {
      return NextResponse.json({ error: 'Password does not match.' }, { status: 403 });
    }

    if (!isEmailConfigured()) {
      logError('[parent/emails/change] email is not set up (RESEND_API_KEY and RESEND_FROM_EMAIL); no link was sent');
      return NextResponse.json({ error: 'Email is not set up.' }, { status: 503 });
    }

    const email = parsed.email;
    const now = new Date();
    const [taken, linksSent] = await Promise.all([
      prisma.parent.findUnique({ where: { email }, select: { id: true } }),
      prisma.parentInvite.count({ where: { email, createdAt: { gte: new Date(now.getTime() - LINK_SEND_WINDOW_MS) } } }),
    ]);
    if (taken) {
      return NextResponse.json({ error: 'That email belongs to another account.' }, { status: 409 });
    }
    if (linksSent >= MAX_LINKS_PER_WINDOW) {
      return NextResponse.json({ error: 'Too many links to that address today.' }, { status: 429 });
    }

    const token = newEmailChangeToken(parent);
    const invite = await prisma.parentInvite.create({
      data: { email, tokenHash: token.hash, expiresAt: emailChangeExpiry(now) },
      select: { id: true },
    });
    const { subject, html } = buildEmailChangeLinkEmail({ link: emailChangeLink(publicBaseUrl(), token.raw) });
    const sent = await sendEmail('parent/emails/change', { to: email, subject, html });
    if (!sent.ok) {
      // A link nobody received is of no use, and should not count towards the daily cap.
      await prisma.parentInvite.delete({ where: { id: invite.id } });
      return NextResponse.json({ error: 'The email could not be sent.' }, { status: 502 });
    }
    return NextResponse.json({ ok: true });
  } catch (err) {
    if (err instanceof ValidationError) {
      return NextResponse.json({ error: err.message }, { status: 400 });
    }
    logError('[parent/emails/change]', err);
    return NextResponse.json({ error: "We couldn't finish that. Please try again." }, { status: 500 });
  }
}
