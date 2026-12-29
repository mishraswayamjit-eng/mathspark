import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import bcrypt from 'bcryptjs';
import { Prisma } from '@prisma/client';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/db';
import { checkRateLimit, clientIpFromForwardedFor } from '@/lib/rateLimit';
import { validateBody, ValidationError } from '@/lib/validateBody';
import { passwordProblem } from '@/lib/passwordRules';
import { logError } from '@/lib/logger';
import { decideLink } from '@/lib/parentLink/decide';
import { hashLinkToken, looksLikeLinkToken } from '@/lib/parentLink/token';

export const dynamic = 'force-dynamic';

const INVALID = 'This link has run out or was already used. Please ask for a new one.';

// POST /api/auth/parent-link/complete   body: { token: string; password?: string; name?: string }
//
// Uses the one-time link.
//   - No parent account has the link's email: `password` is required. The
//     account is made (email marked as verified) and every child whose parent
//     email is that address and who has no parent yet is linked to it.
//       → 201 { ok: true, created: true, email, linked }
//   - An account already has that email: the link NEVER sets a password. The
//     caller must be signed in as that account; then the children are linked.
//       → 200 { ok: true, created: false, linked }
//       → 401 { error, signIn: true } when not signed in as that account
//   - Unknown, used or expired link → 400.
// The link is used up in the same transaction as the change, so it works once.
export async function POST(req: Request) {
  const ip = clientIpFromForwardedFor(req.headers.get('x-forwarded-for'));
  if (!checkRateLimit(`parent-link-complete:${ip}`, 10, 15 * 60_000)) {
    return NextResponse.json({ error: 'Too many requests. Please wait and try again.' }, { status: 429 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid request body' }, { status: 400 });
  }

  try {
    const { token, password, name } = validateBody<{ token: string; password?: string; name?: string }>(
      body,
      { token: 'string', password: 'string?', name: 'string?' },
    );
    if (!looksLikeLinkToken(token)) return NextResponse.json({ error: INVALID }, { status: 400 });

    const invite = await prisma.parentInvite.findUnique({ where: { tokenHash: hashLinkToken(token) } });
    if (!invite) return NextResponse.json({ error: INVALID }, { status: 400 });

    const [parent, session] = await Promise.all([
      prisma.parent.findUnique({ where: { email: invite.email }, select: { id: true, deletedAt: true } }),
      getServerSession(authOptions),
    ]);
    const now = new Date();
    const decision = decideLink({ invite, now, parent, sessionParentId: session?.user?.id });

    if (decision.action === 'invalid' || decision.action === 'closed') {
      return NextResponse.json({ error: INVALID }, { status: 400 });
    }
    if (decision.action === 'sign_in') {
      return NextResponse.json({ error: 'Please sign in to your parent account first.', signIn: true }, { status: 401 });
    }

    const email = invite.email;
    const waitingChildren = { parentEmail: { equals: email, mode: 'insensitive' as const }, parentId: null, deletedAt: null };
    // Uses up this link, and any other unused link for the same address. Count 0
    // means someone else used it a moment ago: nothing else in the transaction runs.
    const claimLink = { id: invite.id, usedAt: null, expiresAt: { gt: now } };

    if (decision.action === 'link') {
      const parentId = decision.parentId;
      const linked = await prisma.$transaction(async (tx) => {
        const claimed = await tx.parentInvite.updateMany({ where: claimLink, data: { usedAt: now } });
        if (claimed.count !== 1) return null;
        await tx.parentInvite.updateMany({ where: { email, usedAt: null }, data: { usedAt: now } });
        // Only the first proof is recorded; a later link does not move the date.
        await tx.parent.updateMany({ where: { id: parentId, emailVerifiedAt: null }, data: { emailVerifiedAt: now } });
        const res = await tx.student.updateMany({ where: waitingChildren, data: { parentId } });
        return res.count;
      });
      if (linked === null) return NextResponse.json({ error: INVALID }, { status: 400 });
      return NextResponse.json({ ok: true, created: false, linked });
    }

    // decision.action === 'create'
    const problem = passwordProblem(password);
    if (problem) return NextResponse.json({ error: problem }, { status: 400 });
    const passwordHash = await bcrypt.hash(password as string, 12);
    const cleanName = (typeof name === 'string' ? name.trim().slice(0, 100) : '') || 'Parent';

    try {
      const linked = await prisma.$transaction(async (tx) => {
        const claimed = await tx.parentInvite.updateMany({ where: claimLink, data: { usedAt: now } });
        if (claimed.count !== 1) return null;
        await tx.parentInvite.updateMany({ where: { email, usedAt: null }, data: { usedAt: now } });
        const created = await tx.parent.create({
          data: { email, name: cleanName, passwordHash, emailVerifiedAt: now },
          select: { id: true },
        });
        const res = await tx.student.updateMany({ where: waitingChildren, data: { parentId: created.id } });
        return res.count;
      });
      if (linked === null) return NextResponse.json({ error: INVALID }, { status: 400 });
      return NextResponse.json({ ok: true, created: true, email, linked }, { status: 201 });
    } catch (err) {
      // An account with this email was made in the same moment. The transaction
      // rolled back (the link is still unused), and the rule for an existing
      // account applies: sign in first.
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
        return NextResponse.json({ error: 'Please sign in to your parent account first.', signIn: true }, { status: 401 });
      }
      throw err;
    }
  } catch (err) {
    if (err instanceof ValidationError) {
      return NextResponse.json({ error: err.message }, { status: 400 });
    }
    logError('[parent-link/complete]', err);
    return NextResponse.json({ error: "We couldn't finish that. Please try again." }, { status: 500 });
  }
}
