// Who may change a child's grade, and the words for it.
//
// The grade decides what the whole app serves (topics, practice, tests), so a
// child must not be able to switch it away from what their grown-up chose:
//   - a child linked to a live parent account (src/lib/parentEmail.ts,
//     `belongsToParentAccount`): never from a child session. The grown-up
//     changes it in the parent area ("Edit" on the child's card, behind the
//     parent password: PATCH /api/parent/children/[childId]);
//   - a child who signed up alone: from their Profile, after typing their own
//     4-digit PIN again, the same pattern as changing the parent email there.
//     A child with no PIN on record cannot change it.
// PATCH /api/student enforces this; the Profile only shows what the server allows.
//
// Pure: no database. Safe for server and client code.

/** The `code` in the 403 when a child linked to a parent account tries to change their grade. */
export const GRADE_BY_GROWN_UP_CODE = 'grade_by_grown_up';

// ── Words the child sees ─────────────────────────────────────────────────────

/** Under the grade of a child linked to a parent account (no buttons to change it). */
export const GRADE_GROWN_UP_LINE = 'A grown-up can change your grade from the parent dashboard.';

/** Under the grade buttons of a child who signed up alone. */
export const GRADE_OWN_PIN_LINE = 'You can change your grade here with your PIN.';

/** The server's answer when a child linked to a parent account tries to change their grade. */
export const GRADE_LOCKED_LINE = 'Only a grown-up can change your grade. Ask them to do it from the parent dashboard.';

/** The server's answer when a grade change needs the child's PIN and none was sent. */
export const GRADE_PIN_LINE = 'Type your 4-digit PIN to change your grade.';

/** The server's answer when the PIN typed for a grade change does not match. */
export const GRADE_PIN_NOT_RIGHT_LINE = "That PIN didn't match — let's try again!";

/** The server's answer when a grade change is sent together with a PIN or parent email change. */
export const GRADE_ON_ITS_OWN_LINE = 'Please change your grade on its own.';
