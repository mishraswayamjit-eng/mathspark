// The signed token in the weekly email's unsubscribe link. Server only.
//
// It names one child and is signed (HMAC-SHA256) with a key derived from
// NEXTAUTH_SECRET, so it cannot be made up for another child and needs no login.
// It carries no personal data and does not expire: an unsubscribe link in an old
// email must still work. All it can do is turn the weekly email off (or back on)
// for that child's parent.

import crypto from 'crypto';

const PURPOSE = 'mathspark-weekly-report-unsubscribe-v1';
const ID_RE = /^[A-Za-z0-9_-]{1,50}$/;

function signature(studentId: string, secret: string): string {
  const key = crypto.createHmac('sha256', secret).update(PURPOSE).digest();
  return crypto.createHmac('sha256', key).update(studentId).digest('base64url');
}

/** The token for a child, or null when the secret is not set (then no email is sent). */
export function makeUnsubscribeToken(studentId: string, secret: string | undefined = process.env.NEXTAUTH_SECRET): string | null {
  if (!secret || !ID_RE.test(studentId)) return null;
  return `${studentId}.${signature(studentId, secret)}`;
}

/** The child id in a token, or null when it is malformed, forged or the secret is not set. */
export function readUnsubscribeToken(token: unknown, secret: string | undefined = process.env.NEXTAUTH_SECRET): string | null {
  if (!secret || typeof token !== 'string' || token.length > 200) return null;
  const dot = token.indexOf('.');
  if (dot <= 0) return null;
  const studentId = token.slice(0, dot);
  const given = token.slice(dot + 1);
  if (!ID_RE.test(studentId)) return null;
  const expected = signature(studentId, secret);
  const a = Buffer.from(given);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  return studentId;
}
