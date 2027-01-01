// Plain, kind messages for the sign-in and account screens. The server's own
// text (and anything about how the app is set up) never reaches a parent or a
// child: each screen maps the HTTP status to one of these instead.

export const TRY_AGAIN = "We couldn't finish that. Please try again.";
export const TOO_MANY_TRIES = 'Too many tries. Please wait a minute and try again.';

/**
 * NextAuth error code for a right password on an account whose email is not
 * proven yet (thrown by `authorize` in src/lib/auth.ts). No imports here, so
 * the server can share this constant with the login page.
 */
export const EMAIL_NOT_VERIFIED = 'EmailNotVerified';

/** Parent sign-in (NextAuth `signIn` result). `code` is NextAuth's error name. */
export function parentSignInMessage(code: string | null | undefined): string {
  if (code === 'CredentialsSignin' || !code) {
    return "That email or password doesn't match. Please try again.";
  }
  if (code === EMAIL_NOT_VERIFIED) {
    return 'Please confirm your email first: open the link we emailed you and sign in from there. '
      + 'Can\u2019t find it? Tap \u201cForgot your password?\u201d and we\u2019ll send a new link.';
  }
  // "Configuration" and anything else is a problem on our side, not the parent's.
  return "We can't sign you in right now. It's a problem on our side. Please try again in a little while.";
}

/** True when a failed parent sign-in is our fault and worth a log line. */
export function isSignInFault(code: string | null | undefined): boolean {
  return !!code && code !== 'CredentialsSignin' && code !== EMAIL_NOT_VERIFIED;
}

/** Parent account creation (POST /api/auth/register). */
export function registerMessage(status: number): string {
  if (status === 409) return 'An account with this email already exists. Try signing in instead.';
  if (status === 429) return TOO_MANY_TRIES;
  if (status === 400) {
    return 'Please check your details. The password needs 8 or more characters, with a letter and a number.';
  }
  return "We couldn't create your account just now. Please try again.";
}

/** After the account is made: the parent confirms the email before signing in. */
export function registeredMessage(emailSent: boolean): string {
  if (emailSent) {
    return 'Your account is made. We\u2019ve emailed you a link: open it and sign in to confirm your email. '
      + 'Check your spam folder if it doesn\u2019t arrive in a few minutes.';
  }
  return 'Your account is made, but we couldn\u2019t email you just now. On the sign-in page, tap '
    + '\u201cForgot your password?\u201d to get a link that confirms your email.';
}

/**
 * What the register page does after POST /api/auth/register answers 201.
 * `confirmEmail: false` (email is not set up, the stop-gap in
 * src/lib/parentAccount.ts): sign the parent straight in. Anything else: show
 * "Check your email" with the right line; the parent signs in from the link.
 */
export function registerNextStep(body: unknown): { signIn: true } | { signIn: false; message: string } {
  const data = body && typeof body === 'object' ? (body as { confirmEmail?: unknown; emailSent?: unknown }) : {};
  if (data.confirmEmail === false) return { signIn: true };
  return { signIn: false, message: registeredMessage(data.emailSent === true) };
}

/** Reset-link request (POST /api/auth/forgot-password). */
export function forgotPasswordMessage(status: number): string {
  if (status === 429) return TOO_MANY_TRIES;
  if (status === 400) return 'Please check the email address.';
  return "We couldn't send the email just now. Please try again in a little while.";
}

/** New password (POST /api/auth/reset-password). The password is checked before sending. */
export function resetPasswordMessage(status: number): string {
  if (status === 429) return TOO_MANY_TRIES;
  if (status === 400) return 'This reset link has expired or was already used. Please ask for a new one.';
  return TRY_AGAIN;
}

/** Using the one-time parent link (POST /api/auth/parent-link/complete). */
export function parentLinkMessage(status: number): string {
  if (status === 429) return TOO_MANY_TRIES;
  if (status === 400) return 'This link has run out or was already used. Please ask for a new one.';
  return TRY_AGAIN;
}

/** What is still to fix on a new password, or null when it is fine. Mirrors src/lib/passwordRules.ts. */
export function newPasswordProblem(password: string, confirm: string): string | null {
  if (password.length < 8 || password.length > 128 || !/[a-zA-Z]/.test(password) || !/\d/.test(password)) {
    return 'The password needs 8 or more characters, with a letter and a number.';
  }
  if (password !== confirm) return "The two passwords don't match yet. Please type them again.";
  return null;
}

/** Finding a child's profile by parent email (GET /api/student/lookup). */
export function lookupMessage(status: number, found: boolean): string | null {
  if (status === 429) return TOO_MANY_TRIES;
  if (status >= 500) return TRY_AGAIN;
  if (status >= 400 || !found) {
    return "We couldn't find a profile for that email. Try the parent email you gave when you signed up.";
  }
  return null;
}

/** Child sign-in with a PIN (POST /api/student/session). */
export function studentSessionMessage(status: number, flags: { requiresPinSetup?: boolean } = {}): string {
  if (flags.requiresPinSetup) return 'This account needs a PIN. Ask a parent to set one in the Parent dashboard.';
  if (status === 429) return 'Too many tries. Take a short break and try again in a few minutes.';
  if (status === 401) return "That PIN didn't match. Let's try again!";
  if (status === 404) return "We couldn't find that profile. Please start again with the parent email.";
  return "We couldn't sign you in just now. Please try again.";
}
