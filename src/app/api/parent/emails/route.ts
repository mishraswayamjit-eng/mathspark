import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/db';
import { checkRateLimit } from '@/lib/rateLimit';
import { logError } from '@/lib/logger';
import { validateBody, ValidationError } from '@/lib/validateBody';
import { isEmailConfigured } from '@/lib/mailer';
import {
  ADD_CHILD_FIRST_LINE, SECOND_EMAIL_SAVES_PER_HOUR, parseSecondEmail, secondEmailsOf, type SignInEmails,
} from '@/lib/parent/signInEmails';
import { requireParentUnlock } from '@/lib/parent/unlock';

export const dynamic = 'force-dynamic';

const NO_STORE = { 'Cache-Control': 'private, no-store' };

// The "Sign-in emails" card on the parent dashboard (src/lib/parent/signInEmails.ts).
//
// GET   /api/parent/emails
//   → { accountEmail, secondEmails, childCount, canChangeAccountEmail }
//
// PATCH /api/parent/emails   body: { secondEmail: string }   ('' removes it)
//   Sets (or removes) the second grown-up's email on every child of this parent:
//   Student.parentEmail, which the child sign-in lookup accepts. Never the parent's
//   own address. Only this parent's children are written (where parentId = session).
//   → { ok: true, secondEmail: string | null }
//   400 a bad address or the parent's own; 409 no children yet; 429 over
//   SECOND_EMAIL_SAVES_PER_HOUR an hour.
//
// Both are the grown-up area: 403 { code: 'parent_locked' } until the parent
// password has been typed again (src/lib/parent/unlock.ts).

async function liveParent(id: string) {
  const parent = await prisma.parent.findUnique({
    where: { id },
    select: {
      email: true,
      deletedAt: true,
      children: { where: { deletedAt: null }, select: { parentEmail: true } },
    },
  });
  return parent && !parent.deletedAt ? parent : null;
}

export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  const locked = await requireParentUnlock(session.user.id);
  if (locked) return locked;
  try {
    const parent = await liveParent(session.user.id);
    if (!parent) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const out: SignInEmails = {
      accountEmail: parent.email,
      secondEmails: secondEmailsOf(parent.email, parent.children.map((c) => c.parentEmail)),
      childCount: parent.children.length,
      canChangeAccountEmail: isEmailConfigured(),
    };
    return NextResponse.json(out, { headers: NO_STORE });
  } catch (err) {
    logError('[parent/emails GET]', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  const parentId = session.user.id;
  const locked = await requireParentUnlock(parentId);
  if (locked) return locked;
  if (!checkRateLimit(`parent-second-email:${parentId}`, SECOND_EMAIL_SAVES_PER_HOUR, 60 * 60_000)) {
    return NextResponse.json({ error: 'Too many requests.' }, { status: 429 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid request body' }, { status: 400 });
  }

  try {
    const { secondEmail } = validateBody<{ secondEmail: string }>(body, { secondEmail: 'string' });
    if (secondEmail.length > 320) {
      return NextResponse.json({ error: 'Please check the email address.' }, { status: 400 });
    }
    const parent = await liveParent(parentId);
    if (!parent) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const parsed = parseSecondEmail(secondEmail, parent.email);
    if (!parsed.ok) return NextResponse.json({ error: parsed.problem }, { status: 400 });
    if (parent.children.length === 0) {
      return NextResponse.json({ error: ADD_CHILD_FIRST_LINE }, { status: 409 });
    }

    await prisma.student.updateMany({
      where: { parentId, deletedAt: null },
      data:  { parentEmail: parsed.email },
    });
    return NextResponse.json({ ok: true, secondEmail: parsed.email }, { headers: NO_STORE });
  } catch (err) {
    if (err instanceof ValidationError) {
      return NextResponse.json({ error: err.message }, { status: 400 });
    }
    logError('[parent/emails PATCH]', err);
    return NextResponse.json({ error: "We couldn't finish that. Please try again." }, { status: 500 });
  }
}
