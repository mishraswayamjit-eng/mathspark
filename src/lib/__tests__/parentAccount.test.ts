import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import bcrypt from 'bcryptjs';

const parentDb = vi.hoisted(() => ({
  findUnique: vi.fn(),
  findFirst: vi.fn(),
  update: vi.fn(),
  create: vi.fn(),
}));
vi.mock('@/lib/db', () => ({ prisma: { parent: parentDb } }));
vi.mock('@/lib/logger', () => ({ logError: vi.fn() }));
const send = vi.hoisted(() => vi.fn());
vi.mock('resend', () => ({
  Resend: vi.fn().mockImplementation(() => ({ emails: { send: (...a: unknown[]) => send(...a) } })),
}));

import { authOptions } from '@/lib/auth';
import {
  PARENT_RECHECK_MS, emailTokenMatches, hashEmailToken, newEmailToken, parentEmailProofRequired,
  parentSessionStillValid, passwordFingerprint, recheckParentToken,
} from '@/lib/parentAccount';
import { EMAIL_NOT_VERIFIED } from '@/app/(app)/auth/_parts/messages';
import { POST as resetPassword } from '@/app/api/auth/reset-password/route';
import { POST as register } from '@/app/api/auth/register/route';

type Authorize = (credentials: Record<string, string>, req: unknown) => Promise<unknown>;
const authorize = (authOptions.providers[0] as unknown as { options: { authorize: Authorize } }).options.authorize;

let ipCounter = 0;
/** A fresh IP and email each time, so the real in-memory rate limits never trip. */
function signIn(creds: Record<string, string>) {
  ipCounter += 1;
  return authorize(creds, { headers: { 'x-forwarded-for': `10.0.0.${ipCounter}` } });
}

const PASSWORD = 'abcd1234';
let passwordHash = '';
beforeAll(async () => {
  passwordHash = await bcrypt.hash(PASSWORD, 4);
});

function parentRow(over: Record<string, unknown> = {}) {
  return {
    id: 'p1', email: 'mum@example.com', name: 'Mum', passwordHash,
    emailVerifiedAt: new Date('2026-12-01'), deletedAt: null, resetToken: null, resetTokenExpiry: null,
    ...over,
  };
}

/** Email can be sent: the confirmed-email rule applies (parentEmailProofRequired). */
function emailSetUp() {
  vi.stubEnv('RESEND_API_KEY', 'test-key');
  vi.stubEnv('RESEND_FROM_EMAIL', 'MathSpark <hello@owned.example>');
}

/** No sending domain yet (the stop-gap mode): no API key, no sender. */
function emailNotSetUp() {
  vi.stubEnv('RESEND_API_KEY', '');
  vi.stubEnv('RESEND_FROM_EMAIL', '');
}

// Unless a test says otherwise, email is set up: the sec-fixes behaviour.
beforeEach(() => {
  vi.clearAllMocks();
  send.mockResolvedValue({ error: null });
  emailSetUp();
});
afterEach(() => { vi.unstubAllEnvs(); });

describe('parentEmailProofRequired (stop-gap until a sending domain exists)', () => {
  it('is on only when both the API key and the sender address are set', () => {
    expect(parentEmailProofRequired()).toBe(true);
    vi.stubEnv('RESEND_FROM_EMAIL', '');
    expect(parentEmailProofRequired()).toBe(false);
    emailSetUp();
    vi.stubEnv('RESEND_API_KEY', '');
    expect(parentEmailProofRequired()).toBe(false);
  });
});

describe('parent sign-in (authorize)', () => {
  it('signs in a parent whose email is proven, with a password fingerprint', async () => {
    parentDb.findUnique.mockResolvedValue(parentRow());
    const user = await signIn({ email: 'mum1@example.com', password: PASSWORD });
    expect(user).toEqual({ id: 'p1', email: 'mum@example.com', name: 'Mum', pwv: passwordFingerprint(passwordHash) });
    expect(parentDb.update).not.toHaveBeenCalled();
  });

  it('refuses an account whose email was never proven, even with the right password', async () => {
    parentDb.findUnique.mockResolvedValue(parentRow({ emailVerifiedAt: null }));
    await expect(signIn({ email: 'mum2@example.com', password: PASSWORD })).rejects.toThrow(EMAIL_NOT_VERIFIED);
    expect(parentDb.update).not.toHaveBeenCalled();
  });

  it('says nothing about the email to someone with the wrong password', async () => {
    parentDb.findUnique.mockResolvedValue(parentRow({ emailVerifiedAt: null }));
    await expect(signIn({ email: 'mum3@example.com', password: 'nope12345' })).resolves.toBeNull();
  });

  it('proves the email when the parent signs in from the emailed link', async () => {
    const t = newEmailToken();
    parentDb.findUnique.mockResolvedValue(parentRow({
      emailVerifiedAt: null, resetToken: t.hash, resetTokenExpiry: new Date(Date.now() + 60_000),
    }));
    const user = await signIn({ email: 'mum4@example.com', password: PASSWORD, verifyToken: t.raw });
    expect(user).toMatchObject({ id: 'p1' });
    const data = parentDb.update.mock.calls[0][0].data;
    expect(data.emailVerifiedAt).toBeInstanceOf(Date);
    expect(data).toMatchObject({ resetToken: null, resetTokenExpiry: null });
  });

  it('does not take an expired or wrong link as proof', async () => {
    const t = newEmailToken();
    parentDb.findUnique.mockResolvedValue(parentRow({
      emailVerifiedAt: null, resetToken: t.hash, resetTokenExpiry: new Date(Date.now() - 1),
    }));
    await expect(signIn({ email: 'mum5@example.com', password: PASSWORD, verifyToken: t.raw })).rejects.toThrow(EMAIL_NOT_VERIFIED);
    parentDb.findUnique.mockResolvedValue(parentRow({
      emailVerifiedAt: null, resetToken: t.hash, resetTokenExpiry: new Date(Date.now() + 60_000),
    }));
    await expect(signIn({ email: 'mum6@example.com', password: PASSWORD, verifyToken: 'a'.repeat(64) })).rejects.toThrow(EMAIL_NOT_VERIFIED);
    expect(parentDb.update).not.toHaveBeenCalled();
  });
});

describe('emailTokenMatches', () => {
  it('matches only the current, unexpired, well-formed token', () => {
    const t = newEmailToken();
    const now = new Date('2026-12-31T10:00:00Z');
    const row = { resetToken: t.hash, resetTokenExpiry: new Date('2026-12-31T11:00:00Z') };
    expect(emailTokenMatches(row, t.raw, now)).toBe(true);
    expect(emailTokenMatches(row, t.raw.toUpperCase(), now)).toBe(false);
    expect(emailTokenMatches(row, undefined, now)).toBe(false);
    expect(emailTokenMatches({ ...row, resetToken: null }, t.raw, now)).toBe(false);
    expect(emailTokenMatches(row, t.raw, new Date('2026-12-31T11:00:00Z'))).toBe(false);
    expect(hashEmailToken(t.raw)).toBe(t.hash);
  });
});

describe('the parent session re-check (jwt callback)', () => {
  const NOW = 1_800_000_000_000;
  const pwv = () => passwordFingerprint(passwordHash);

  it('sets the fingerprint and the check time at sign-in', async () => {
    const jwt = authOptions.callbacks!.jwt!;
    const token = await jwt({ token: {}, user: { id: 'p1', pwv: 'abc' } as never, account: null } as never);
    expect(token).toMatchObject({ id: 'p1', pwv: 'abc' });
    expect(typeof token.checkedAt).toBe('number');
  });

  it('does not read the database again within 5 minutes', async () => {
    const token = { id: 'p1', pwv: pwv(), checkedAt: NOW - PARENT_RECHECK_MS + 1 };
    expect(await recheckParentToken(token, NOW)).toBe(token);
    expect(parentDb.findUnique).not.toHaveBeenCalled();
  });

  it('keeps a session whose account is unchanged, and moves the check time on', async () => {
    parentDb.findUnique.mockResolvedValue(parentRow());
    const out = await recheckParentToken({ id: 'p1', pwv: pwv(), checkedAt: NOW - PARENT_RECHECK_MS }, NOW);
    expect(out).toEqual({ id: 'p1', pwv: pwv(), checkedAt: NOW });
  });

  it('ends the session when the password changed after sign-in', async () => {
    parentDb.findUnique.mockResolvedValue(parentRow({ passwordHash: '$2a$04$someOtherHashValue' }));
    expect(await recheckParentToken({ id: 'p1', pwv: pwv(), checkedAt: 0 }, NOW)).toEqual({});
  });

  it('ends the session when the account is closed, gone or its email unproven', async () => {
    for (const row of [parentRow({ deletedAt: new Date() }), null, parentRow({ emailVerifiedAt: null })]) {
      parentDb.findUnique.mockResolvedValueOnce(row);
      expect(await recheckParentToken({ id: 'p1', pwv: pwv(), checkedAt: 0 }, NOW)).toEqual({});
    }
  });

  it('ends a session signed in before fingerprints existed', async () => {
    parentDb.findUnique.mockResolvedValue(parentRow());
    expect(await recheckParentToken({ id: 'p1' }, NOW)).toEqual({});
  });

  it('keeps the session through a database hiccup and tries again next time', async () => {
    parentDb.findUnique.mockRejectedValue(new Error('db down'));
    const token = { id: 'p1', pwv: pwv(), checkedAt: 0 };
    expect(await recheckParentToken(token, NOW)).toBe(token);
  });

  it('an ended session opens nothing', async () => {
    const session = await authOptions.callbacks!.session!({ session: { user: {} }, token: {} } as never);
    expect((session as { user: { id?: string } }).user.id).toBeUndefined();
  });
});

describe('POST /api/auth/reset-password', () => {
  const token = 'b'.repeat(64);
  const req = () => new Request('http://x/api/auth/reset-password', {
    method: 'POST',
    headers: { 'x-forwarded-for': `10.1.0.${++ipCounter}` },
    body: JSON.stringify({ token, password: 'newpass123' }),
  });

  it('marks the email as proven: the link came to that inbox', async () => {
    parentDb.findFirst.mockResolvedValue(parentRow({ emailVerifiedAt: null }));
    const res = await resetPassword(req());
    expect(res.status).toBe(200);
    const data = parentDb.update.mock.calls[0][0].data;
    expect(data.emailVerifiedAt).toBeInstanceOf(Date);
    expect(data).toMatchObject({ resetToken: null, resetTokenExpiry: null });
    expect(await bcrypt.compare('newpass123', data.passwordHash)).toBe(true);
  });

  it('keeps the first proof date', async () => {
    const first = new Date('2026-11-01');
    parentDb.findFirst.mockResolvedValue(parentRow({ emailVerifiedAt: first }));
    await resetPassword(req());
    expect(parentDb.update.mock.calls[0][0].data.emailVerifiedAt).toBe(first);
  });
});

describe('POST /api/auth/register', () => {
  it('makes an unproven account with a 24-hour confirm link and does not sign it in', async () => {
    send.mockResolvedValue({ error: { name: 'validation_error' } });
    parentDb.findUnique.mockResolvedValue(null);
    parentDb.create.mockImplementation(async ({ data }: { data: { name: string; email: string } }) => ({ id: 'p9', ...data }));
    const res = await register(new Request('http://x/api/auth/register', {
      method: 'POST',
      headers: { 'x-forwarded-for': '10.2.0.1' },
      body: JSON.stringify({ name: 'Dad', email: 'Dad@Example.com', password: 'abcd1234' }),
    }));
    expect(res.status).toBe(201);
    // The email could not be sent: the page tells the parent to use "Forgot your password?".
    expect(await res.json()).toMatchObject({ id: 'p9', email: 'dad@example.com', confirmEmail: true, emailSent: false });
    const data = parentDb.create.mock.calls[0][0].data;
    expect(data.emailVerifiedAt).toBeUndefined();
    expect(data.resetToken).toMatch(/^[0-9a-f]{64}$/);
    const ttl = data.resetTokenExpiry.getTime() - Date.now();
    expect(ttl).toBeGreaterThan(23 * 60 * 60_000);
    expect(ttl).toBeLessThanOrEqual(24 * 60 * 60_000);
  });

  function registerDad(ip: string) {
    parentDb.findUnique.mockResolvedValue(null);
    parentDb.create.mockImplementation(async ({ data }: { data: { name: string; email: string } }) => ({ id: 'p9', ...data }));
    return register(new Request('http://x/api/auth/register', {
      method: 'POST',
      headers: { 'x-forwarded-for': ip },
      body: JSON.stringify({ name: 'Dad', email: 'dad@example.com', password: 'abcd1234' }),
    }));
  }

  it('without a sender address: no email (there is no built-in sender), no link, signs straight in, address unproven', async () => {
    vi.stubEnv('RESEND_FROM_EMAIL', '');
    const res = await registerDad('10.2.0.2');
    expect(res.status).toBe(201);
    expect(await res.json()).toMatchObject({ confirmEmail: false, emailSent: false });
    expect(send).not.toHaveBeenCalled();
    const data = parentDb.create.mock.calls[0][0].data;
    expect(data.emailVerifiedAt).toBeUndefined();
    expect(data.resetToken).toBeUndefined();
    expect(data.resetTokenExpiry).toBeUndefined();
  });

  it('emails the confirm link from RESEND_FROM_EMAIL; the link carries the token whose hash is stored', async () => {
    vi.stubEnv('RESEND_API_KEY', 'test-key');
    vi.stubEnv('RESEND_FROM_EMAIL', 'MathSpark <hello@owned.example>');
    send.mockResolvedValue({ error: null });
    try {
      const res = await registerDad('10.2.0.3');
      expect(await res.json()).toMatchObject({ confirmEmail: true, emailSent: true });
      const mail = send.mock.calls[0][0] as { from: string; to: string[]; html: string };
      expect(mail.from).toBe('MathSpark <hello@owned.example>');
      expect(mail.to).toEqual(['dad@example.com']);
      const raw = /\/auth\/login\?verify=([0-9a-f]{64})/.exec(mail.html)?.[1];
      expect(raw).toBeDefined();
      expect(hashEmailToken(raw as string)).toBe(parentDb.create.mock.calls[0][0].data.resetToken);
    } finally {
      vi.unstubAllEnvs();
    }
  });
});

describe('with email not set up (stop-gap): sign-in and sessions', () => {
  const NOW = 1_800_000_000_000;
  const pwv = () => passwordFingerprint(passwordHash);
  beforeEach(() => { emailNotSetUp(); });

  it('an unproven parent signs in, and the address is NOT marked as proven', async () => {
    parentDb.findUnique.mockResolvedValue(parentRow({ emailVerifiedAt: null }));
    const user = await signIn({ email: 'nomail1@example.com', password: PASSWORD });
    expect(user).toEqual({ id: 'p1', email: 'mum@example.com', name: 'Mum', pwv: pwv() });
    expect(parentDb.update).not.toHaveBeenCalled();
  });

  it('a wrong password or a closed account still signs nothing in', async () => {
    parentDb.findUnique.mockResolvedValue(parentRow({ emailVerifiedAt: null }));
    await expect(signIn({ email: 'nomail2@example.com', password: 'nope12345' })).resolves.toBeNull();
    parentDb.findUnique.mockResolvedValue(parentRow({ emailVerifiedAt: null, deletedAt: new Date() }));
    await expect(signIn({ email: 'nomail3@example.com', password: PASSWORD })).resolves.toBeNull();
  });

  it('keeps an unproven session, and does not mark it proven', async () => {
    parentDb.findUnique.mockResolvedValue(parentRow({ emailVerifiedAt: null }));
    const out = await recheckParentToken({ id: 'p1', pwv: pwv(), checkedAt: 0 }, NOW);
    expect(out).toEqual({ id: 'p1', pwv: pwv(), checkedAt: NOW });
    expect(parentDb.update).not.toHaveBeenCalled();
  });

  it('still ends the session on a password change, a closed or a missing account', async () => {
    for (const row of [
      parentRow({ emailVerifiedAt: null, passwordHash: '$2a$04$someOtherHashValue' }),
      parentRow({ emailVerifiedAt: null, deletedAt: new Date() }),
      null,
    ]) {
      parentDb.findUnique.mockResolvedValueOnce(row);
      expect(await recheckParentToken({ id: 'p1', pwv: pwv(), checkedAt: 0 }, NOW)).toEqual({});
    }
  });

  it('still ends a session signed in before fingerprints existed', async () => {
    parentDb.findUnique.mockResolvedValue(parentRow({ emailVerifiedAt: null }));
    expect(await recheckParentToken({ id: 'p1' }, NOW)).toEqual({});
  });
});

describe('parentSessionStillValid', () => {
  const pwv = () => passwordFingerprint(passwordHash);
  it('asks for a proven email only when proof is required', () => {
    const unproven = { passwordHash, emailVerifiedAt: null, deletedAt: null };
    expect(parentSessionStillValid(unproven, pwv(), true)).toBe(false);
    expect(parentSessionStillValid(unproven, pwv(), false)).toBe(true);
  });
  it('ends on a password change or a closed account in both modes', () => {
    for (const required of [true, false]) {
      const proven = { passwordHash, emailVerifiedAt: new Date(), deletedAt: null };
      expect(parentSessionStillValid(proven, pwv(), required)).toBe(true);
      expect(parentSessionStillValid(proven, 'stale', required)).toBe(false);
      expect(parentSessionStillValid(proven, undefined, required)).toBe(false);
      expect(parentSessionStillValid({ ...proven, deletedAt: new Date() }, pwv(), required)).toBe(false);
      expect(parentSessionStillValid(null, pwv(), required)).toBe(false);
    }
  });
});
