// Every decision about the parent link, as pure functions so each one is
// covered by unit tests (src/lib/parentLink/parentLink.test.ts).
//
// The rules, in one place:
//   - Opening the link proves the person controls the mailbox. That is enough
//     to MAKE a parent account for that address when none exists.
//   - It is never enough to change an account that already exists. If a parent
//     account has that email, the person must sign in to it (or use the normal
//     password reset) and then confirm; the link never sets a password there.
//   - Children are linked only when their stored parent email is the link's
//     email, and only when they have no parent yet. A child that already has a
//     parent is never moved.

// No Node-only imports here: the link screen uses joinNames from this file.

/** How long a link works for. Long enough for a parent to get round to it. */
export const LINK_TTL_MS = 3 * 24 * 60 * 60 * 1000;

/** At most this many links are emailed to one address in LINK_SEND_WINDOW_MS. */
export const MAX_LINKS_PER_WINDOW = 3;
export const LINK_SEND_WINDOW_MS = 24 * 60 * 60 * 1000;

export interface StoredInvite {
  expiresAt: Date;
  usedAt: Date | null;
}

export type InviteState = 'ok' | 'missing' | 'used' | 'expired';

/** Whether a stored link can still be used at `now`. */
export function inviteState(invite: StoredInvite | null | undefined, now: Date): InviteState {
  if (!invite) return 'missing';
  if (invite.usedAt) return 'used';
  if (invite.expiresAt.getTime() <= now.getTime()) return 'expired';
  return 'ok';
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Lower-cased, trimmed email, or '' when it is not an email address. */
export function normaliseEmail(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const email = raw.trim().toLowerCase();
  if (!email || email.length > 254 || !EMAIL_RE.test(email)) return '';
  return email;
}

export interface LinkChild {
  id: string;
  name: string;
  parentEmail: string | null;
  parentId: string | null;
  deletedAt: Date | null;
}

/**
 * The children this link may attach to a parent account: same email, no parent
 * yet, not removed.
 */
export function childrenToLink<T extends LinkChild>(children: T[], inviteEmail: string): T[] {
  const email = normaliseEmail(inviteEmail);
  if (!email) return [];
  return children.filter(
    (c) => !c.deletedAt && !c.parentId && normaliseEmail(c.parentEmail) === email,
  );
}

export interface ExistingParent {
  id: string;
  deletedAt: Date | null;
}

export type LinkDecision =
  /** The link is unknown, already used or too old. */
  | { action: 'invalid' }
  /** No parent account has this email: the person may choose a password and one is made. */
  | { action: 'create' }
  /** An account has this email: sign in to it first. The link sets no password. */
  | { action: 'sign_in' }
  /** Signed in as the account with this email: the children can be added on their say-so. */
  | { action: 'link'; parentId: string }
  /** The account with this email was closed: nothing is made or linked. */
  | { action: 'closed' };

export function decideLink(input: {
  invite: StoredInvite | null | undefined;
  now: Date;
  /** The parent account whose email is the link's email, if there is one. */
  parent: ExistingParent | null | undefined;
  /** The parent signed in on this device, if any. */
  sessionParentId: string | null | undefined;
}): LinkDecision {
  if (inviteState(input.invite, input.now) !== 'ok') return { action: 'invalid' };
  const parent = input.parent;
  if (!parent) return { action: 'create' };
  if (parent.deletedAt) return { action: 'closed' };
  if (input.sessionParentId && input.sessionParentId === parent.id) {
    return { action: 'link', parentId: parent.id };
  }
  return { action: 'sign_in' };
}

/**
 * Whether to email a link to an address. Only when a child is waiting for a
 * parent there, and never more than a few times a day (so the form cannot be
 * used to fill a stranger's inbox). The caller answers the same either way.
 */
export function shouldSendLink(input: { waitingChildren: number; linksSentInWindow: number }): boolean {
  return input.waitingChildren > 0 && input.linksSentInWindow < MAX_LINKS_PER_WINDOW;
}

/** "Aanya", "Aanya and Kabir", "Aanya, Kabir and Meera". Falls back to "your child". */
export function joinNames(names: string[]): string {
  const clean = names.map((n) => n.trim()).filter(Boolean);
  if (clean.length === 0) return 'your child';
  if (clean.length === 1) return clean[0];
  return `${clean.slice(0, -1).join(', ')} and ${clean[clean.length - 1]}`;
}
