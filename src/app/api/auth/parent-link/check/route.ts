import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/db';
import { checkRateLimit, clientIpFromForwardedFor } from '@/lib/rateLimit';
import { validateBody, ValidationError } from '@/lib/validateBody';
import { logError } from '@/lib/logger';
import { childrenToLink, decideLink } from '@/lib/parentLink/decide';
import { hashLinkToken, looksLikeLinkToken } from '@/lib/parentLink/token';

export const dynamic = 'force-dynamic';

// POST /api/auth/parent-link/check   body: { token: string }
// Tells the link page what to show. Changes nothing.
//   { state: 'invalid' }                         unknown, used or expired link
//   { state: 'create',  childNames }             choose a password to make the account
//   { state: 'sign_in', childNames }             an account has this email: sign in first
//   { state: 'ready',   childNames }             signed in as that account: confirm to add the children
//   { state: 'closed' }                          the account with this email was closed
// A POST (not GET) so the token is not written into request logs a second time.
export async function POST(req: Request) {
  const ip = clientIpFromForwardedFor(req.headers.get('x-forwarded-for'));
  if (!checkRateLimit(`parent-link-check:${ip}`, 30, 15 * 60_000)) {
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
    if (!looksLikeLinkToken(token)) return NextResponse.json({ state: 'invalid' });

    const invite = await prisma.parentInvite.findUnique({ where: { tokenHash: hashLinkToken(token) } });
    if (!invite) return NextResponse.json({ state: 'invalid' });

    const [parent, session, children] = await Promise.all([
      prisma.parent.findUnique({ where: { email: invite.email }, select: { id: true, deletedAt: true } }),
      getServerSession(authOptions),
      prisma.student.findMany({
        where: { parentEmail: { equals: invite.email, mode: 'insensitive' }, parentId: null, deletedAt: null },
        select: { id: true, name: true, parentEmail: true, parentId: true, deletedAt: true },
        orderBy: { createdAt: 'asc' },
        take: 20,
      }),
    ]);

    const decision = decideLink({ invite, now: new Date(), parent, sessionParentId: session?.user?.id });
    if (decision.action === 'invalid' || decision.action === 'closed') {
      return NextResponse.json({ state: decision.action });
    }
    const childNames = childrenToLink(children, invite.email).map((c) => c.name);
    const state = decision.action === 'link' ? 'ready' : decision.action;
    return NextResponse.json({ state, childNames });
  } catch (err) {
    if (err instanceof ValidationError) {
      return NextResponse.json({ error: err.message }, { status: 400 });
    }
    logError('[parent-link/check]', err);
    return NextResponse.json({ error: "We couldn't finish that. Please try again." }, { status: 500 });
  }
}
