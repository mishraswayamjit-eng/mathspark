// The parent lock ("Grown-ups only"): words, the reply code and the small
// client helpers. The server side (the signed cookie) is src/lib/parent/unlock.ts.
//
// Why: a parent picks a child on "Who's practising?" and hands the device over,
// while the parent's own sign-in stays on the device. Without a lock the child
// could open Manage children and change a brother's or sister's PIN, read their
// reports or change the sign-in emails. So those need the parent password again
// (POST /api/parent/unlock), which opens them for PARENT_UNLOCK_MINUTES. Picking
// a child, or signing out, locks them again.
//
// Pure: no database, no server imports. Safe for server and client code.

/** How long the grown-up area stays open after the password is typed. */
export const PARENT_UNLOCK_MINUTES = 15;

/** The `code` in a 403 reply when the grown-up area is locked. */
export const PARENT_LOCKED_CODE = 'parent_locked';

/** The `code` in a 403 reply from POST /api/parent/unlock when the password does not match. */
export const UNLOCK_NO_MATCH_CODE = 'unlock_no_match';

// ── Words ────────────────────────────────────────────────────────────────────

export const GROWN_UPS_ONLY_TITLE = 'Grown-ups only';

/** Under the title of the password dialog. Says nothing about any child. */
export const GROWN_UPS_ONLY_LINE = 'Please type the parent password to open this part of MathSpark.';

/** The server's own text for a locked reply (never shown as a fault). */
export const GROWN_UPS_LOCKED_LINE = 'This part is for grown-ups. Please type the parent password first.';

/** When the password typed does not match. Kind: never a fault word. */
export const UNLOCK_NOT_RIGHT_LINE = "That's not quite right. Please try again.";

export const UNLOCK_TOO_MANY_LINE = 'Too many tries. Please wait a few minutes and try again.';

export const UNLOCK_NOT_NOW_LINE = "We couldn't check that just now. Please try again.";

/** What the parent sees for each answer from POST /api/parent/unlock. */
export function unlockMessage(status: number): string {
  if (status === 403 || status === 400) return UNLOCK_NOT_RIGHT_LINE;
  if (status === 429) return UNLOCK_TOO_MANY_LINE;
  return UNLOCK_NOT_NOW_LINE;
}

/** True for a reply that means "locked: ask for the parent password". */
export function isParentLockedReply(status: number, body: unknown): boolean {
  if (status !== 403 || !body || typeof body !== 'object') return false;
  return (body as { code?: unknown }).code === PARENT_LOCKED_CODE;
}

/** Reads a reply's body (when it is JSON) and says whether it means "locked". */
export async function repliedLocked(res: Response): Promise<boolean> {
  if (res.status !== 403) return false;
  try {
    return isParentLockedReply(res.status, await res.clone().json());
  } catch {
    return false;
  }
}

/**
 * Right after the parent signs in with their password (sign in, including the
 * first sign-in from the "confirm your email" link sent at sign-up; create
 * account while email is not set up; the parent link), open the grown-up area too, so a fresh sign-in is not asked for
 * the password a second time. Best effort: if it does not work, the parent is
 * simply asked once when they open Manage children.
 */
export async function unlockAfterSignIn(password: string): Promise<void> {
  try {
    await fetch('/api/parent/unlock', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ password }),
    });
  } catch {
    // Nothing to do: the lock dialog asks later.
  }
}
