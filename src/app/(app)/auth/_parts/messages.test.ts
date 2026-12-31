import { describe, expect, it } from 'vitest';
import {
  EMAIL_NOT_VERIFIED,
  registeredMessage,
  forgotPasswordMessage,
  isSignInFault,
  lookupMessage,
  newPasswordProblem,
  parentSignInMessage,
  registerMessage,
  resetPasswordMessage,
  studentSessionMessage,
} from './messages';

const DEVELOPER_TEXT = /NEXTAUTH|env|Vercel|configur|server|request body|internal|token|registration failed/i;
const BANNED = /\b(wrong|incorrect|failed|error)\b/i;

describe('account messages', () => {
  it('never show developer text or harsh words', () => {
    const all: string[] = [
      parentSignInMessage('Configuration'),
      parentSignInMessage('CredentialsSignin'),
      parentSignInMessage(undefined),
      parentSignInMessage('SomethingNew'),
      studentSessionMessage(401),
      studentSessionMessage(404),
      studentSessionMessage(429),
      studentSessionMessage(500),
      studentSessionMessage(403, { requiresPinSetup: true }),
      newPasswordProblem('short', 'short') ?? '',
      newPasswordProblem('abcd1234', 'abcd1235') ?? '',
    ];
    for (const status of [400, 401, 404, 409, 429, 500, 503]) {
      all.push(registerMessage(status), forgotPasswordMessage(status), resetPasswordMessage(status));
      all.push(lookupMessage(status, false) ?? '');
    }
    for (const m of all) {
      expect(m.length).toBeGreaterThan(0);
      expect(m).not.toMatch(DEVELOPER_TEXT);
      expect(m).not.toMatch(BANNED);
    }
  });

  it('tells a mistyped password apart from a problem on our side', () => {
    expect(parentSignInMessage('CredentialsSignin')).toContain("doesn't match");
    expect(parentSignInMessage('Configuration')).toContain('our side');
    expect(isSignInFault('Configuration')).toBe(true);
    expect(isSignInFault('CredentialsSignin')).toBe(false);
    expect(isSignInFault(null)).toBe(false);
  });

  it('asks a parent with an unconfirmed email to use the emailed link, kindly', () => {
    const m = parentSignInMessage(EMAIL_NOT_VERIFIED);
    expect(m).toContain('confirm your email');
    expect(m).toContain('Forgot your password?');
    expect(isSignInFault(EMAIL_NOT_VERIFIED)).toBe(false);
    for (const line of [m, registeredMessage(true), registeredMessage(false)]) {
      expect(line).not.toMatch(DEVELOPER_TEXT);
      expect(line).not.toMatch(BANNED);
    }
    expect(registeredMessage(false)).toContain('Forgot your password?');
  });

  it('points an existing parent to sign-in', () => {
    expect(registerMessage(409)).toContain('already exists');
  });

  it('checks a new password the way the server does', () => {
    expect(newPasswordProblem('abcd1234', 'abcd1234')).toBeNull();
    expect(newPasswordProblem('abcdefgh', 'abcdefgh')).not.toBeNull();
    expect(newPasswordProblem('12345678', '12345678')).not.toBeNull();
    expect(newPasswordProblem('abc123', 'abc123')).not.toBeNull();
    expect(newPasswordProblem('abcd1234', 'abcd12345')).toContain("don't match");
  });

  it('has nothing to say when a profile was found', () => {
    expect(lookupMessage(200, true)).toBeNull();
    expect(lookupMessage(200, false)).toContain("couldn't find");
  });
});
