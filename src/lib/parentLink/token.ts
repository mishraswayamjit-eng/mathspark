// The one-time link that lets the parent of a child who signed up at /start
// make (or sign in to) a parent account. Pure functions only: no database.
// (Server only: it uses Node's crypto. The rules live in ./decide, which a screen may import.)
//
// The raw token goes in the emailed link and nowhere else. Only its SHA-256 is
// stored (ParentInvite.tokenHash), so a copy of the database cannot be used to
// open anyone's link. Tokens are never logged.

import crypto from 'crypto';
import { LINK_TTL_MS } from './decide';

const TOKEN_BYTES = 32;
const TOKEN_RE = /^[0-9a-f]{64}$/;

/** SHA-256 of a raw token, as stored. */
export function hashLinkToken(raw: string): string {
  return crypto.createHash('sha256').update(raw).digest('hex');
}

/** A new random token: `raw` for the email, `hash` for the database. */
export function newLinkToken(): { raw: string; hash: string } {
  const raw = crypto.randomBytes(TOKEN_BYTES).toString('hex');
  return { raw, hash: hashLinkToken(raw) };
}

/** True when the text has the shape of a token (so anything else is refused without a lookup). */
export function looksLikeLinkToken(raw: unknown): raw is string {
  return typeof raw === 'string' && TOKEN_RE.test(raw);
}

/** When a link made at `now` stops working. */
export function linkExpiry(now: Date): Date {
  return new Date(now.getTime() + LINK_TTL_MS);
}
