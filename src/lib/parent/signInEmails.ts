// The parent dashboard's "Sign-in emails" card: the rules and the words, in one
// place, so the card, the routes and the tests agree. Pure: no database, no
// Node-only imports (the card imports this file).
//
// Two addresses can sign a child in again (GET /api/student/lookup):
//   - the parent account's own email (Parent.email). Changed only through a link
//     sent to the new address (POST /api/parent/emails/change, then
//     POST /api/parent/emails/confirm).
//   - a second grown-up's email, chosen by the parent. There is no column for it
//     on the parent, so it is kept in Student.parentEmail on each of the parent's
//     children (the column the child lookup already reads). One address for all
//     the children; a child added later gets it too (POST /api/parent/children).
// Progress emails still go only to the parent account's email
// (parentEmailOnRecord in src/lib/parentEmail.ts): the second address is for
// signing in again, nothing else.

import { normaliseEmail } from '@/lib/parentLink/decide';

/** Second-email saves a parent may make in an hour. */
import { SUPPORT_EMAIL } from '@/lib/contact';

export const SECOND_EMAIL_SAVES_PER_HOUR = 5;
/** Requests to change the account email a parent may make in an hour (each one re-checks the password). */
export const EMAIL_CHANGE_REQUESTS_PER_HOUR = 5;
/** How long the link sent to a new account email works. */
export const EMAIL_CHANGE_TTL_MS = 24 * 60 * 60 * 1000;

/**
 * The second grown-up's addresses on record: the children's Student.parentEmail
 * values, lower-cased, without the parent's own address, without repeats. Usually
 * none or one; older accounts can have different ones for different children.
 */
export function secondEmailsOf(ownEmail: string, childEmails: Array<string | null | undefined>): string[] {
  const own = normaliseEmail(ownEmail);
  const out: string[] = [];
  for (const raw of childEmails) {
    const email = typeof raw === 'string' ? raw.trim().toLowerCase() : '';
    if (!email || email === own || out.indexOf(email) !== -1) continue;
    out.push(email);
  }
  return out;
}

/** The one second address to give a newly added child, or null when there is none (or no single one). */
export function secondEmailForNewChild(ownEmail: string, childEmails: Array<string | null | undefined>): string | null {
  const list = secondEmailsOf(ownEmail, childEmails);
  return list.length === 1 && normaliseEmail(list[0]) ? list[0] : null;
}

export type EmailInput = { ok: true; email: string | null } | { ok: false; problem: string };

export const CHECK_EMAIL_LINE = 'Please check the email address.';
export const OWN_EMAIL_AS_SECOND_LINE = "That's already your own email. Add a different grown-up's email.";
export const SAME_ACCOUNT_EMAIL_LINE = "That's the email you already use.";

/** The second grown-up's email as typed: '' removes it, anything else must be an address that is not the parent's own. */
export function parseSecondEmail(raw: string, ownEmail: string): EmailInput {
  if (!raw.trim()) return { ok: true, email: null };
  const email = normaliseEmail(raw);
  if (!email) return { ok: false, problem: CHECK_EMAIL_LINE };
  if (email === normaliseEmail(ownEmail)) return { ok: false, problem: OWN_EMAIL_AS_SECOND_LINE };
  return { ok: true, email };
}

/** A new email for the parent account: required, an address, and not the one in use. */
export function parseNewAccountEmail(raw: string, ownEmail: string): { ok: true; email: string } | { ok: false; problem: string } {
  const email = normaliseEmail(raw);
  if (!email) return { ok: false, problem: CHECK_EMAIL_LINE };
  if (email === normaliseEmail(ownEmail)) return { ok: false, problem: SAME_ACCOUNT_EMAIL_LINE };
  return { ok: true, email };
}

// ── What GET /api/parent/emails answers ─────────────────────────────────────

export interface SignInEmails {
  /** The parent account's email, in full (this is the parent's own screen). */
  accountEmail: string;
  /** The second grown-up's address(es); see secondEmailsOf. */
  secondEmails: string[];
  /** Children on the account (a second email needs at least one to be kept on). */
  childCount: number;
  /** Email is set up, so a link can be sent to a new account email. */
  canChangeAccountEmail: boolean;
}

// ── Words the parent sees ───────────────────────────────────────────────────

export const SIGN_IN_EMAILS_TITLE = 'Sign-in emails';
export const SIGN_IN_EMAILS_LINE = 'Your child can use either email to sign in again on a new phone or computer.';
export const ACCOUNT_EMAIL_NOTE = 'Progress emails go here.';
export const SECOND_EMAIL_NOTE = 'For signing in again only. Progress emails still go to your email.';
export const NO_SECOND_EMAIL = 'None yet';
export const ADD_CHILD_FIRST_LINE = "Add a child first, then you can add a second grown-up's email.";
export const MIXED_SECOND_EMAILS_LINE = 'Your children have different second emails. Saving one sets it for all of them.';
/** When email is not set up, so no link can be sent: the account email cannot be changed here. */
export const CHANGE_EMAIL_CONTACT_LINE = SUPPORT_EMAIL
  ? `To change this email, write to us at ${SUPPORT_EMAIL}.`
  : "Changing this email isn't available yet.";
export const CHANGE_EMAIL_HOW_LINE = "We'll send a link to the new email. The change happens when you open it.";

/** Said in the card once the link has gone out. */
export function linkSentLine(email: string): string {
  return `We've sent a link to ${email}. Open it within a day to finish the change.`;
}

/** Plain words for each way saving the second email can be turned down (the server's own text stays in the log). */
export function secondEmailMessage(status: number, serverProblem?: string): string {
  if (status === 429) return 'Too many changes for now. Please try again in an hour.';
  if (status === 400 && (serverProblem === CHECK_EMAIL_LINE || serverProblem === OWN_EMAIL_AS_SECOND_LINE)) {
    return serverProblem;
  }
  if (status === 400) return CHECK_EMAIL_LINE;
  if (status === 409) return ADD_CHILD_FIRST_LINE;
  return "We couldn't save the email just now. Please try again.";
}

/** Plain words for each way a request to change the account email can be turned down. */
export function changeEmailMessage(status: number, serverProblem?: string): string {
  if (status === 429) return 'Too many tries for now. Please try again later.';
  if (status === 403) return "That password doesn't match. Please try again.";
  if (status === 409) return 'Another parent account already uses that email.';
  if (status === 400 && (serverProblem === CHECK_EMAIL_LINE || serverProblem === SAME_ACCOUNT_EMAIL_LINE)) {
    return serverProblem;
  }
  if (status === 400) return CHECK_EMAIL_LINE;
  if (status === 503) return CHANGE_EMAIL_CONTACT_LINE;
  return "We couldn't send the link just now. Please try again in a little while.";
}
