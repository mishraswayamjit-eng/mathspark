// Changing a parent account's email, by a link sent to the new address. Server
// only (Node's crypto). No new table: the link is a ParentInvite row (the
// one-time parent-link table), with `email` = the new address.
//
// What keeps it safe:
//   - The request needs the parent session AND the password typed again
//     (POST /api/parent/emails/change).
//   - Nothing changes until the link in the new mailbox is opened, while signed
//     in as the same parent (POST /api/parent/emails/confirm).
//   - The stored hash is not SHA-256(token) as for a parent link: it also binds
//     the parent's id, the account email at the time of asking and a fingerprint
//     of the password hash. So the link
//       * works only for the parent who asked (another session finds nothing);
//       * stops working once the email has changed (a second, older link dies);
//       * stops working if the password is changed meanwhile;
//       * can never be opened as a parent link, nor a parent link as this.
//   - The row is used up in the same transaction as the change (works once),
//     and it expires after EMAIL_CHANGE_TTL_MS.
// The raw token is only in the emailed link; it is never stored or logged.

import { SUPPORT_EMAIL } from '@/lib/contact';
import crypto from 'crypto';
import { escapeHtml } from '@/lib/emailReport';
import { newLinkToken } from './token';
import { EMAIL_CHANGE_TTL_MS } from '@/lib/parent/signInEmails';

export interface EmailChangeAccount {
  id: string;
  email: string;
  passwordHash: string;
}

function sha256(text: string): string {
  return crypto.createHash('sha256').update(text).digest('hex');
}

/** The hash stored for an email-change link, bound to the account as it is now. */
export function emailChangeTokenHash(raw: string, account: EmailChangeAccount): string {
  return sha256(['email-change', account.id, account.email.trim().toLowerCase(), sha256(account.passwordHash), raw].join('\n'));
}

/** A new link token: `raw` for the email, `hash` for ParentInvite.tokenHash. */
export function newEmailChangeToken(account: EmailChangeAccount): { raw: string; hash: string } {
  const { raw } = newLinkToken();
  return { raw, hash: emailChangeTokenHash(raw, account) };
}

/** When a link made at `now` stops working. */
export function emailChangeExpiry(now: Date): Date {
  return new Date(now.getTime() + EMAIL_CHANGE_TTL_MS);
}

/** The address of the page that finishes the change. */
export function emailChangeLink(baseUrl: string, raw: string): string {
  return `${baseUrl}/auth/confirm-new-email?token=${raw}`;
}

function frame(heading: string, body: string): string {
  return `<!DOCTYPE html>
<html lang="en">
<body style="margin:0;padding:24px 0;background:#eef3fb;font-family:Arial,Helvetica,sans-serif;">
<table width="100%" cellpadding="0" cellspacing="0"><tr><td align="center">
  <table width="520" cellpadding="0" cellspacing="0" style="max-width:520px;width:100%;background:#ffffff;border:2px solid #1d2a4d;border-radius:16px;">
    <tr><td style="padding:28px;">
      <h1 style="margin:0 0 12px;font-size:22px;color:#1d2a4d;">${heading}</h1>
      ${body}
    </td></tr>
  </table>
</td></tr></table>
</body>
</html>`;
}

const P = 'margin:0 0 14px;font-size:16px;line-height:1.6;color:#1d2a4d;';
const SMALL = 'margin:0;font-size:13px;line-height:1.6;color:#5d6b8c;';

/** Sent to the NEW address: the link that makes the change. */
export function buildEmailChangeLinkEmail(input: { link: string }): { subject: string; html: string } {
  const link = escapeHtml(input.link);
  const html = frame(
    'Confirm your new parent email',
    `<p style="${P}">Someone signed in to a MathSpark parent account asked to use this address as its email.</p>
      <p style="${P}">If that was you, open the link below while signed in to your parent account. The change happens only when you do.</p>
      <p style="margin:0 0 20px;">
        <a href="${link}" style="display:inline-block;background:#4f46e5;color:#ffffff;font-size:16px;font-weight:bold;text-decoration:none;padding:14px 28px;border-radius:12px;">Use this email</a>
      </p>
      <p style="${SMALL}">The link works once and for one day. If you did not ask for this, ignore this email: nothing changes.</p>`,
  );
  return { subject: 'Confirm your new MathSpark parent email', html };
}

/** Sent to the OLD address once the change is made. `newEmailShown` is already partly hidden. */
export function buildEmailChangedNotice(input: { newEmailShown: string }): { subject: string; html: string } {
  const shown = escapeHtml(input.newEmailShown);
  const html = frame(
    'Your parent email was changed',
    `<p style="${P}">The email on your MathSpark parent account is now <strong>${shown}</strong>. You sign in with it, and progress emails go there.</p>
      <p style="${SMALL}">${SUPPORT_EMAIL ? `If you did not make this change, write to us at ${escapeHtml(SUPPORT_EMAIL)} and we will help.` : 'If you did not make this change, reply to this email and we will help.'}</p>`,
  );
  return { subject: 'Your MathSpark parent email was changed', html };
}
