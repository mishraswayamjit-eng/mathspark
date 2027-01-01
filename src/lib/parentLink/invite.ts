// Makes a one-time parent link and emails it. Server only.
//
// Used after a child signs up at /start, and by the "send me the parent link"
// form. It never throws and never says what it did: the caller answers the same
// whether a link went out or not.

import { prisma } from '@/lib/db';
import { logError } from '@/lib/logger';
import { isEmailConfigured, publicBaseUrl, sendEmail } from '@/lib/mailer';
import { childrenToLink, LINK_SEND_WINDOW_MS, normaliseEmail, shouldSendLink } from './decide';
import { buildParentLinkEmail } from './email';
import { linkExpiry, newLinkToken } from './token';

export async function sendParentLink(rawEmail: string, context: string): Promise<void> {
  try {
    const email = normaliseEmail(rawEmail);
    if (!email) return;
    if (!isEmailConfigured()) {
      logError(`[${context}] email is not set up (RESEND_API_KEY and RESEND_FROM_EMAIL); no parent link was sent`);
      return;
    }

    const now = new Date();
    const [children, linksSentInWindow] = await Promise.all([
      prisma.student.findMany({
        where: { parentEmail: { equals: email, mode: 'insensitive' }, parentId: null, deletedAt: null },
        select: { id: true, name: true, parentEmail: true, parentId: true, deletedAt: true },
        orderBy: { createdAt: 'asc' },
        take: 20,
      }),
      prisma.parentInvite.count({
        where: { email, createdAt: { gte: new Date(now.getTime() - LINK_SEND_WINDOW_MS) } },
      }),
    ]);
    const waiting = childrenToLink(children, email);
    if (!shouldSendLink({ waitingChildren: waiting.length, linksSentInWindow })) return;

    const token = newLinkToken();
    const invite = await prisma.parentInvite.create({
      data: { email, tokenHash: token.hash, expiresAt: linkExpiry(now) },
      select: { id: true },
    });

    const link = `${publicBaseUrl()}/auth/parent-link?token=${token.raw}`;
    const { subject, html } = buildParentLinkEmail({ childNames: waiting.map((c) => c.name), link });
    const sent = await sendEmail(context, { to: email, subject, html });
    if (!sent.ok) {
      // A link nobody received is of no use, and should not count towards the daily cap.
      await prisma.parentInvite.delete({ where: { id: invite.id } });
    }
  } catch (err) {
    logError(`[${context}] could not send the parent link`, err);
  }
}
