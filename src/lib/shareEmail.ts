/**
 * "Share with Parents → Send via Email": what the row says, from the parent email on
 * record for the signed-in child (the parent account's email, else Student.parentEmail
 * given at sign-up; src/lib/parentEmail.ts). The server sends it partly hidden.
 *
 * The address comes from the server (`GET /api/share/email`), never from this device's
 * storage: a device can be shared by brothers and sisters, and an address kept there by
 * one child must never be shown to another.
 *
 * Pure: no database. Safe for server and client code.
 */

/** The parent email on record: a string, `null` (none on record) or `undefined` (not known yet). */
export type ParentEmailOnRecord = string | null | undefined;

/** What the child can actually do when there is no parent email on record. */
export const NO_PARENT_EMAIL_LINE = 'Ask a grown-up to add a parent email in Profile, under For parents.';

/** When email is not set up on the server yet (no API key or no sender address). */
export const EMAIL_NOT_SET_UP_LINE = "Sending isn't switched on yet. Show your grown-up on this screen instead!";

/** The row's second line. */
export function shareEmailSubtitle(email: ParentEmailOnRecord): string {
  if (typeof email === 'string' && email !== '') return `To ${email}`;
  if (email === null || email === '') return 'Ask a grown-up to add a parent email in Profile';
  // Not known yet (still asking, or the question could not be asked): the server
  // sends to the address on record anyway.
  return "To your parent's email";
}

/** True when tapping the row should send (the server sends to the address on record). */
export function canTrySendingEmail(email: ParentEmailOnRecord): boolean {
  return email !== null && email !== '';
}

/** The address to tell the child about, from `GET /api/share/email`'s reply; `undefined` for an unusable reply. */
export function parentEmailFromReply(body: unknown): ParentEmailOnRecord {
  if (!body || typeof body !== 'object' || !('parentEmail' in body)) return undefined;
  const value = (body as { parentEmail?: unknown }).parentEmail;
  if (value === null) return null;
  return typeof value === 'string' ? (value.trim() === '' ? null : value.trim()) : undefined;
}
