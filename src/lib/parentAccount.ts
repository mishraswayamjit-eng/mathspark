// Server-only checks on a parent account: email proof and keeping a signed-in
// parent's session honest after the account changes.
//
// Without a column for "password changed at", a parent session carries a short
// fingerprint of the stored password hash (`pwv`). The NextAuth JWT is
// encrypted, and the fingerprint is a hash of a bcrypt hash, so it reveals
// nothing useful; it changes whenever the password changes.

import crypto from 'crypto';
import type { JWT } from 'next-auth/jwt';
import { prisma } from '@/lib/db';
import { logError } from '@/lib/logger';
import { isEmailConfigured } from '@/lib/mailer';

/** A signed-in parent's account is looked at again at most this often. */
export const PARENT_RECHECK_MS = 5 * 60_000;

/** How long the "confirm your email" link sent at sign-up works. */
export const VERIFY_LINK_TTL_MS = 24 * 60 * 60_000;

/**
 * Whether a parent must have proved their email (Parent.emailVerifiedAt) to sign
 * in and to stay signed in. STOP-GAP until MathSpark has its own sending domain.
 *
 * The proof is a link emailed to the address, so it is only asked for when email
 * can actually be sent: RESEND_API_KEY and RESEND_FROM_EMAIL both set
 * (isEmailConfigured in src/lib/mailer.ts). Without email, asking for it would
 * lock every parent out, with no way to get a link.
 *
 * With email not set up, an unproven parent signs in as before, but nothing here
 * marks the address as proven: emailVerifiedAt stays null, so once email is set
 * up the requirement applies to those accounts too, and everything else that
 * needs a proven address (the share-email cooling-off exception, the weekly
 * report, parent links) keeps treating it as unproven. Sessions still end on a
 * password change or a closed account in both modes.
 */
export function parentEmailProofRequired(): boolean {
  return isEmailConfigured();
}

/** A short fingerprint of the stored password hash. Changes whenever the password does. */
export function passwordFingerprint(passwordHash: string): string {
  return crypto.createHash('sha256').update(passwordHash).digest('hex').slice(0, 16);
}

/** SHA-256 of an emailed one-time token (reset and confirm links store only this). */
export function hashEmailToken(raw: string): string {
  return crypto.createHash('sha256').update(raw).digest('hex');
}

/** Emailed tokens are 64 hex characters. */
export function looksLikeEmailToken(raw: unknown): raw is string {
  return typeof raw === 'string' && /^[0-9a-f]{64}$/.test(raw);
}

/** A new one-time token for an emailed link: the raw value goes in the link, the hash in the row. */
export function newEmailToken(): { raw: string; hash: string } {
  const raw = crypto.randomBytes(32).toString('hex');
  return { raw, hash: hashEmailToken(raw) };
}

export interface ParentTokenRow {
  resetToken: string | null;
  resetTokenExpiry: Date | null;
}

/** Whether `raw` is the parent's current, unexpired emailed token. */
export function emailTokenMatches(row: ParentTokenRow, raw: unknown, now: Date): boolean {
  if (!looksLikeEmailToken(raw) || !row.resetToken || !row.resetTokenExpiry) return false;
  if (row.resetTokenExpiry.getTime() <= now.getTime()) return false;
  return row.resetToken === hashEmailToken(raw);
}

export interface ParentAccountState {
  passwordHash: string;
  emailVerifiedAt: Date | null;
  deletedAt: Date | null;
}

/**
 * Whether a parent session may carry on: the account still exists, is not
 * closed, its password is the one the session was signed in with, and (when
 * `proofRequired`, see parentEmailProofRequired) its email is proven.
 */
export function parentSessionStillValid(
  parent: ParentAccountState | null,
  pwv: unknown,
  proofRequired: boolean,
): boolean {
  if (!parent || parent.deletedAt) return false;
  if (proofRequired && !parent.emailVerifiedAt) return false;
  return typeof pwv === 'string' && pwv === passwordFingerprint(parent.passwordHash);
}

/** A token that opens nothing: every parent route needs `session.user.id`. */
const SIGNED_OUT: JWT = {};

/**
 * Runs on every NextAuth JWT read. At most every PARENT_RECHECK_MS it reads
 * the parent row again and ends the session when the account is gone, closed,
 * unproven (only while email proof is required) or its password changed. A
 * session signed in before fingerprints existed has no `pwv` and ends too. A database hiccup keeps the session (the
 * parent routes need the database anyway) and tries again on the next read.
 */
export async function recheckParentToken(token: JWT, now: number): Promise<JWT> {
  if (typeof token.id !== 'string' || !token.id) return SIGNED_OUT;
  const last = typeof token.checkedAt === 'number' ? token.checkedAt : 0;
  if (now - last < PARENT_RECHECK_MS && now >= last) return token;

  let parent: ParentAccountState | null;
  try {
    parent = await prisma.parent.findUnique({
      where: { id: token.id },
      select: { passwordHash: true, emailVerifiedAt: true, deletedAt: true },
    });
  } catch (err) {
    logError('[parent session] recheck', err);
    return token;
  }
  if (!parentSessionStillValid(parent, token.pwv, parentEmailProofRequired())) return SIGNED_OUT;
  return { ...token, checkedAt: now };
}
