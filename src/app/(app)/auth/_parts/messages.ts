// Plain, kind messages for the sign-in and account screens. The server's own
// text (and anything about how the app is set up) never reaches a parent or a
// child: each screen maps the HTTP status to one of these instead.

export const TRY_AGAIN = "We couldn't finish that. Please try again.";
export const TOO_MANY_TRIES = 'Too many tries. Please wait a minute and try again.';

/** Parent sign-in (NextAuth `signIn` result). `code` is NextAuth's error name. */
export function parentSignInMessage(code: string | null | undefined): string {
  if (code === 'CredentialsSignin' || !code) {
    return "That email or password doesn't match. Please try again.";
  }
  // "Configuration" and anything else is a problem on our side, not the parent's.
  return "We can't sign you in right now. It's a problem on our side. Please try again in a little while.";
}

/** True when a failed parent sign-in is our fault and worth a log line. */
export function isSignInFault(code: string | null | undefined): boolean {
  return !!code && code !== 'CredentialsSignin';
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
