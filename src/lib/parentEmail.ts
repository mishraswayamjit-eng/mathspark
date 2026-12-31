// The parent email a child is tied to, worked out in one place.
//
// A child can be tied to a grown-up's email in two ways (prisma/schema.prisma):
//   - Student.parentId → Parent.email: the parent account the child belongs to.
//     A child added from the parent dashboard (POST /api/parent/children) has
//     ONLY this: Student.parentEmail stays empty.
//   - Student.parentEmail: the address typed at sign-up (/start) by a child who
//     signed up alone. A parent who later opens the emailed parent link gets
//     the child linked (parentId set) as well.
// Child sign-in (GET /api/student/lookup) accepts either address.
//
// Who may change it:
//   - a child linked to a live parent account: never from the child's Profile;
//     the grown-up uses the parent dashboard (behind the parent password);
//   - a child who signed up alone (no live parent account) with an address: the
//     child, from the Profile, after typing their own 4-digit PIN again (so a
//     mistyped address can be put right, and nobody else on the device can
//     redirect it). PATCH /api/student checks the PIN;
//   - a child with NO address at all (older accounts): may add one without the
//     PIN, because an email is the only way to sign in again.
//
// Pure: no database. Safe for server and client code.

/** The columns `parentEmailOnRecord` needs (a Prisma `select`). */
export const PARENT_EMAIL_SELECT = {
  parentEmail: true,
  parent: { select: { email: true, deletedAt: true } },
} as const;

export interface ParentEmailRow {
  parentEmail: string | null;
  parent: { email: string; deletedAt: Date | null } | null;
}

function clean(raw: string | null | undefined): string | null {
  const email = (raw ?? '').trim().toLowerCase();
  return email ? email : null;
}

/** True when the child belongs to a parent account that has not been closed. */
export function belongsToParentAccount(row: ParentEmailRow): boolean {
  return Boolean(row.parent && !row.parent.deletedAt && clean(row.parent.email));
}

/**
 * The address on record: the parent account's email when the child belongs to
 * one, else the parent email given at sign-up, else null.
 */
export function parentEmailOnRecord(row: ParentEmailRow): string | null {
  if (row.parent && belongsToParentAccount(row)) return clean(row.parent.email);
  return clean(row.parentEmail);
}

/** True only for a child with no address at all: the one case a child may add one. */
export function childMayAddParentEmail(row: ParentEmailRow): boolean {
  return parentEmailOnRecord(row) === null;
}

/**
 * An address shown on a child's screen, partly hidden (others can see the
 * screen): the first letter, five dots, then the domain. "sunita@gmail.com"
 * becomes "s•••••@gmail.com". The dots never tell how long the name is.
 */
export function maskEmail(email: string): string {
  const e = email.trim();
  const at = e.lastIndexOf('@');
  if (at <= 0 || at === e.length - 1) return '•••••';
  const first = Array.from(e.slice(0, at))[0];
  return `${first}•••••@${e.slice(at + 1)}`;
}

/** What the child's Profile is told about the parent email (never the full address). */
export interface ParentContact {
  /** The address on record, partly hidden; null when there is none. */
  email: string | null;
  /** The address is the email of the parent account the child belongs to. */
  byParentAccount: boolean;
  /** The child may add an address (only when there is none). */
  canAdd: boolean;
  /** The child may change the address with their PIN (signed up alone, with one on record). */
  canChange: boolean;
}

export function parentContactView(row: ParentEmailRow): ParentContact {
  const email = parentEmailOnRecord(row);
  return {
    email: email ? maskEmail(email) : null,
    byParentAccount: belongsToParentAccount(row),
    canAdd: email === null,
    canChange: email !== null && !belongsToParentAccount(row),
  };
}

// ── Words the child sees ─────────────────────────────────────────────────────

/** Under a parent email the child cannot change (linked to a parent account). */
export const PARENT_EMAIL_GROWN_UP_LINE = 'A grown-up can change this from the parent dashboard.';

/** Under the parent email of a child who signed up alone: they can change it with their PIN. */
export const PARENT_EMAIL_OWN_PIN_LINE = 'Need to fix it? You can change it here with your PIN.';

/** The server's answer when a change needs the child's PIN and none was sent. */
export const PARENT_EMAIL_PIN_LINE = 'Type your 4-digit PIN to change the parent email.';

/** The server's answer when the PIN typed for the change does not match. */
export const PARENT_EMAIL_PIN_NOT_RIGHT_LINE = "That PIN didn't match — let's try again!";

/** Above the box, for a child with no parent email at all. */
export const PARENT_EMAIL_ADD_LINE =
  "Add a grown-up's email. It's how you sign in again on a new phone or computer.";

/** The server's answer when a child session tries to change a parent email already on record. */
export const PARENT_EMAIL_LOCKED_LINE =
  'Only a grown-up can change the parent email. Ask them to do it from the parent dashboard.';

/** The server's answer when the box was sent empty. */
export const PARENT_EMAIL_EMPTY_LINE = "Type a grown-up's email address first.";
