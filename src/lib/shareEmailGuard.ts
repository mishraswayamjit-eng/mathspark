// Guards on "Share with Parents → Send via Email" (POST /api/share/email), so the
// share email cannot be turned into a way to send MathSpark-branded mail to
// strangers. The parent email is never verified, and anyone can sign up, so:
//
//   - per recipient: at most SHARE_EMAILS_PER_ADDRESS_PER_DAY share emails to one
//     address (trimmed, lower-cased) per India-time day, across all children;
//   - cooling-off: after a child's parent email is changed through PATCH
//     /api/student, no share email from that child for 24 hours (unless the
//     address belongs to a linked parent who has proved it, see the route);
//   - the child's name, as shown in the email, can never form a link.
//
// The counters live in server memory (src/lib/rateLimit.ts), like the other
// in-memory limits: a cold start or a second server instance starts its own
// count, so each limit is a ceiling per instance, not an exact number. There
// is no database column for "parent email changed at" (no schema change).

import { isRateLimited, rateLimitHits, recordRateLimitHit } from '@/lib/rateLimit';
import { istDayNumber } from '@/lib/sharedUtils';

const DAY_MS = 24 * 60 * 60_000;

export const SHARE_EMAILS_PER_ADDRESS_PER_DAY = 3;
export const PARENT_EMAIL_COOL_OFF_MS = DAY_MS;

/** The longest name shown in a share email; a longer one is cut. */
export const SHARE_EMAIL_NAME_MAX = 30;

/** Said to the child when the address has had its share emails for today. Kind, never a fault message. */
export const SHARED_ENOUGH_TODAY_LINE =
  'Your grown-up has already had a few notes from MathSpark today. You can share again tomorrow!';

/** Said to the child when the parent email was changed in the last day. */
export const NEW_PARENT_EMAIL_LINE =
  'Your parent email was changed today, so sending by email starts again tomorrow. You can still save the picture!';

/** Lower-cased and trimmed, the form the counters are keyed by. */
export function normaliseEmail(email: string): string {
  return email.trim().toLowerCase();
}

/**
 * Counts one share email to `email` today and says whether it may be sent.
 * A share that is not allowed is not counted.
 */
export function takeShareEmailToAddress(email: string, now: number = Date.now()): boolean {
  const key = `share-email-address-day:${normaliseEmail(email)}:${istDayNumber(now)}`;
  if (rateLimitHits(key) >= SHARE_EMAILS_PER_ADDRESS_PER_DAY) return false;
  recordRateLimitHit(key, DAY_MS);
  return true;
}

function coolOffKey(studentId: string): string {
  return `share-email-cool-off:${studentId}`;
}

/** Notes that this child's parent email was just changed (starts the 24-hour cooling-off). */
export function noteParentEmailChanged(studentId: string): void {
  // A fresh window each time: changing it again restarts the 24 hours.
  recordRateLimitHit(coolOffKey(studentId), PARENT_EMAIL_COOL_OFF_MS);
}

/** True when this child's parent email was changed in the last 24 hours (on this server instance). */
export function parentEmailRecentlyChanged(studentId: string): boolean {
  return isRateLimited(coolOffKey(studentId), 1);
}

// Something a mail client could turn into a link: a scheme, an @, or a dot (the
// full-width and ideographic dots too) with a letter or digit before it and at
// least two after it, as in "evil.example", "www.x.in" or "bit.ly". "A. Kumar"
// (a space after the dot) is not one.
// (Built with `new RegExp` because the TypeScript target is older than ES2015,
// which rejects the `u` flag in a literal; every runtime we serve supports it.)
const LINK_LIKE = new RegExp('://|@|[\\p{L}\\p{N}][.\\u3002\\uFF0E\\uFF61][\\p{L}\\p{N}]{2,}', 'u');
const FORMAT_CHARS = new RegExp('\\p{Cf}+', 'gu');
const CONTROL_CHARS = new RegExp('[\\p{Cc}\\u2028\\u2029]+', 'gu');

/**
 * The child's name as it may appear in a share email (subject and body): control
 * characters and runs of spaces collapsed, at most SHARE_EMAIL_NAME_MAX
 * characters, and "Your child" when it is empty or looks like a link or address.
 * Plain text: the caller still HTML-escapes it for the body.
 */
export function emailSafeName(raw: string): string {
  // Invisible format characters (zero-width spaces and the like) are dropped, so
  // "evil.\u200Bexample" is still seen as "evil.example"; control characters become spaces.
  const flat = raw
    .replace(FORMAT_CHARS, '')
    .replace(CONTROL_CHARS, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!flat || LINK_LIKE.test(flat)) return 'Your child';
  const cut = Array.from(flat).slice(0, SHARE_EMAIL_NAME_MAX).join('').trim();
  return cut || 'Your child';
}
