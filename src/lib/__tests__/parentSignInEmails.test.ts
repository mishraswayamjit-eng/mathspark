import { beforeEach, describe, expect, it, vi } from 'vitest';
import bcrypt from 'bcryptjs';

// The parent dashboard's "Sign-in emails": the second grown-up's email
// (GET/PATCH /api/parent/emails), asking to change the account email
// (POST /api/parent/emails/change) and finishing it from the emailed link
// (POST /api/parent/emails/confirm). Also: a child added later gets the second email.
// No database, no mail: prisma, the parent session, the mail sender and the
// rate limiter are mocked.

const db = vi.hoisted(() => ({
  parent: { findUnique: vi.fn(), updateMany: vi.fn() },
  parentInvite: { count: vi.fn(), create: vi.fn(), delete: vi.fn(), findUnique: vi.fn(), updateMany: vi.fn() },
  student: { updateMany: vi.fn(), count: vi.fn(), create: vi.fn() },
  $transaction: vi.fn(),
}));
vi.mock('@/lib/db', () => ({ prisma: db }));
vi.mock('@/lib/logger', () => ({ logError: vi.fn() }));
vi.mock('@/lib/auth', () => ({ authOptions: {} }));
// The parent lock is open in these tests; parentUnlock.test.ts covers the lock itself.
vi.mock('@/lib/parent/unlock', () => ({
  requireParentUnlock: vi.fn().mockResolvedValue(null),
  isParentUnlocked: vi.fn().mockResolvedValue(true),
}));
const session = vi.fn();
vi.mock('next-auth', () => ({ getServerSession: () => session() }));
const allow = vi.fn();
vi.mock('@/lib/rateLimit', () => ({ checkRateLimit: (...a: unknown[]) => allow(...a) }));
const configured = vi.fn();
const sendEmail = vi.fn();
vi.mock('@/lib/mailer', () => ({
  isEmailConfigured: () => configured(),
  sendEmail: (...a: unknown[]) => sendEmail(...a),
  publicBaseUrl: () => 'https://mathspark.test',
}));

import { GET, PATCH } from '@/app/api/parent/emails/route';
import { POST as CHANGE } from '@/app/api/parent/emails/change/route';
import { POST as CONFIRM } from '@/app/api/parent/emails/confirm/route';
import { POST as ADD_CHILD } from '@/app/api/parent/children/route';
import {
  CHECK_EMAIL_LINE, OWN_EMAIL_AS_SECOND_LINE, SAME_ACCOUNT_EMAIL_LINE, changeEmailMessage, parseNewAccountEmail,
  parseSecondEmail, secondEmailForNewChild, secondEmailMessage, secondEmailsOf, EMAIL_CHANGE_TTL_MS,
} from '../parent/signInEmails';
import {
  buildEmailChangeLinkEmail, buildEmailChangedNotice, emailChangeTokenHash, newEmailChangeToken,
} from '../parentLink/emailChange';
import { hashLinkToken } from '../parentLink/token';
import { PARENT_EMAIL_GROWN_UP_LINE } from '../parentEmail';

const PASSWORD = 'garden42';
const HASH = bcrypt.hashSync(PASSWORD, 4);
const PRIYA = { id: 'parent-1', email: 'priya@example.com', passwordHash: HASH, deletedAt: null };

function req(method: string, body: unknown) {
  return new Request('http://localhost/api/parent/emails', {
    method,
    headers: { 'content-type': 'application/json' },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  });
}

beforeEach(() => {
  vi.clearAllMocks();
  session.mockResolvedValue({ user: { id: 'parent-1' } });
  allow.mockReturnValue(true);
  configured.mockReturnValue(true);
  sendEmail.mockResolvedValue({ ok: true });
  db.$transaction.mockImplementation((fn: (tx: typeof db) => unknown) => fn(db));
});

// ─── The rules ───────────────────────────────────────────────────────────────

describe('sign-in email rules', () => {
  it('lists the second grown-up once, lower-cased, never the parent\'s own address', () => {
    expect(secondEmailsOf('priya@example.com', [null, ' Dad@Example.com ', 'dad@example.com', 'PRIYA@example.com', ''])).toEqual(['dad@example.com']);
    expect(secondEmailsOf('priya@example.com', ['a@x.in', 'b@y.in'])).toEqual(['a@x.in', 'b@y.in']);
    expect(secondEmailsOf('priya@example.com', [])).toEqual([]);
  });

  it('gives a new child the second email only when there is exactly one', () => {
    expect(secondEmailForNewChild('priya@example.com', ['dad@example.com', null])).toBe('dad@example.com');
    expect(secondEmailForNewChild('priya@example.com', ['priya@example.com'])).toBeNull();
    expect(secondEmailForNewChild('priya@example.com', ['a@x.in', 'b@y.in'])).toBeNull();
    expect(secondEmailForNewChild('priya@example.com', ['not an email'])).toBeNull();
  });

  it('accepts a second address, removes on empty, refuses bad ones and the parent\'s own', () => {
    expect(parseSecondEmail('  Dad@Example.COM ', 'priya@example.com')).toEqual({ ok: true, email: 'dad@example.com' });
    expect(parseSecondEmail('   ', 'priya@example.com')).toEqual({ ok: true, email: null });
    for (const bad of ['dad', 'dad@x', 'a b@x.in', `${'a'.repeat(250)}@x.in`]) {
      expect(parseSecondEmail(bad, 'priya@example.com')).toEqual({ ok: false, problem: CHECK_EMAIL_LINE });
    }
    expect(parseSecondEmail('Priya@Example.com', 'priya@example.com')).toEqual({ ok: false, problem: OWN_EMAIL_AS_SECOND_LINE });
  });

  it('needs a real, different address for the account', () => {
    expect(parseNewAccountEmail(' New@Example.com', 'priya@example.com')).toEqual({ ok: true, email: 'new@example.com' });
    expect(parseNewAccountEmail('', 'priya@example.com').ok).toBe(false);
    expect(parseNewAccountEmail('PRIYA@example.com', 'priya@example.com')).toEqual({ ok: false, problem: SAME_ACCOUNT_EMAIL_LINE });
  });

  it('maps statuses to plain words, passing on only its own lines', () => {
    expect(secondEmailMessage(400, OWN_EMAIL_AS_SECOND_LINE)).toBe(OWN_EMAIL_AS_SECOND_LINE);
    expect(secondEmailMessage(400, 'Field "secondEmail" must be a string, got number')).toBe(CHECK_EMAIL_LINE);
    expect(changeEmailMessage(403)).toMatch(/password/);
    expect(changeEmailMessage(400, 'Missing required field: password')).toBe(CHECK_EMAIL_LINE);
    for (const s of [0, 400, 403, 409, 429, 500, 502, 503]) {
      expect(changeEmailMessage(s)).not.toMatch(/wrong|incorrect|error|fail/i);
      expect(secondEmailMessage(s)).not.toMatch(/wrong|incorrect|error|fail/i);
    }
  });

  it('tells the child the truth: a grown-up can change it from the parent dashboard', () => {
    expect(PARENT_EMAIL_GROWN_UP_LINE).toBe('A grown-up can change this from the parent dashboard.');
  });
});

describe('the email-change link', () => {
  it('is bound to the parent, their current email and their password', () => {
    const { raw, hash } = newEmailChangeToken(PRIYA);
    expect(raw).toMatch(/^[0-9a-f]{64}$/);
    expect(hash).toBe(emailChangeTokenHash(raw, PRIYA));
    expect(hash).toBe(emailChangeTokenHash(raw, { ...PRIYA, email: ' PRIYA@example.com ' }));
    expect(emailChangeTokenHash(raw, { ...PRIYA, id: 'parent-2' })).not.toBe(hash);
    expect(emailChangeTokenHash(raw, { ...PRIYA, email: 'other@example.com' })).not.toBe(hash);
    expect(emailChangeTokenHash(raw, { ...PRIYA, passwordHash: 'changed' })).not.toBe(hash);
    // Never the same as a parent link's hash, so neither link opens the other.
    expect(hash).not.toBe(hashLinkToken(raw));
  });

  it('writes the emails with the link, escaped, and nothing more of the address than shown', () => {
    const { subject, html } = buildEmailChangeLinkEmail({ link: 'https://x.test/auth/confirm-new-email?token=ab"c' });
    expect(subject).toContain('Confirm');
    expect(html).toContain('token=ab&quot;c');
    expect(html).not.toContain('ab"c');
    const notice = buildEmailChangedNotice({ newEmailShown: 'n•••••@<b>x.in' });
    expect(notice.html).toContain('n•••••@&lt;b&gt;x.in');
    // No made-up address: with no support mailbox set, the notice asks for a reply.
    expect(notice.html).not.toContain('mathspark.app');
    expect(notice.html).toContain('reply to this email');
  });
});

// ─── GET / PATCH /api/parent/emails ──────────────────────────────────────────

describe('GET /api/parent/emails', () => {
  it('shows the parent their own email in full and the second email', async () => {
    db.parent.findUnique.mockResolvedValue({
      email: 'priya@example.com', deletedAt: null,
      children: [{ parentEmail: 'priya@example.com' }, { parentEmail: 'Dad@example.com' }, { parentEmail: null }],
    });
    const res = await GET();
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({
      accountEmail: 'priya@example.com', secondEmails: ['dad@example.com'], childCount: 3, canChangeAccountEmail: true,
    });
    expect(db.parent.findUnique.mock.calls[0][0].where).toEqual({ id: 'parent-1' });
  });

  it('says the account email cannot be changed here when email is not set up', async () => {
    configured.mockReturnValue(false);
    db.parent.findUnique.mockResolvedValue({ email: 'priya@example.com', deletedAt: null, children: [] });
    expect((await (await GET()).json()).canChangeAccountEmail).toBe(false);
  });

  it('needs a signed-in parent whose account is open', async () => {
    session.mockResolvedValue(null);
    expect((await GET()).status).toBe(401);
    session.mockResolvedValue({ user: { id: 'parent-1' } });
    db.parent.findUnique.mockResolvedValue({ email: 'priya@example.com', deletedAt: new Date(), children: [] });
    expect((await GET()).status).toBe(401);
  });
});

describe('PATCH /api/parent/emails (second grown-up)', () => {
  beforeEach(() => {
    db.parent.findUnique.mockResolvedValue({ email: 'priya@example.com', deletedAt: null, children: [{ parentEmail: null }] });
    db.student.updateMany.mockResolvedValue({ count: 1 });
  });

  it('writes the address on this parent\'s children only', async () => {
    const res = await PATCH(req('PATCH', { secondEmail: ' Dad@Example.com ' }));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true, secondEmail: 'dad@example.com' });
    expect(db.student.updateMany).toHaveBeenCalledTimes(1);
    expect(db.student.updateMany).toHaveBeenCalledWith({
      where: { parentId: 'parent-1', deletedAt: null },
      data: { parentEmail: 'dad@example.com' },
    });
    expect(allow).toHaveBeenCalledWith('parent-second-email:parent-1', 5, 3_600_000);
  });

  it('never touches another parent\'s children: the session decides, not the body', async () => {
    await PATCH(req('PATCH', { secondEmail: 'dad@example.com', parentId: 'parent-2', childId: 'kid-9' }));
    expect(db.student.updateMany.mock.calls[0][0].where).toEqual({ parentId: 'parent-1', deletedAt: null });
    session.mockResolvedValue({ user: { id: 'parent-2' } });
    await PATCH(req('PATCH', { secondEmail: 'dad@example.com' }));
    expect(db.student.updateMany.mock.calls[1][0].where).toEqual({ parentId: 'parent-2', deletedAt: null });
  });

  it('removes it with an empty address', async () => {
    const res = await PATCH(req('PATCH', { secondEmail: '' }));
    expect(await res.json()).toEqual({ ok: true, secondEmail: null });
    expect(db.student.updateMany.mock.calls[0][0].data).toEqual({ parentEmail: null });
  });

  it('turns down bad addresses, the parent\'s own, and bad bodies without writing', async () => {
    for (const body of [{ secondEmail: 'dad' }, { secondEmail: 'PRIYA@example.com' }, { secondEmail: 5 }, {}, [], 'nope', { secondEmail: 'a'.repeat(400) }]) {
      expect((await PATCH(req('PATCH', body))).status).toBe(400);
    }
    const own = await PATCH(req('PATCH', { secondEmail: 'priya@example.com' }));
    expect((await own.json()).error).toBe(OWN_EMAIL_AS_SECOND_LINE);
    expect(db.student.updateMany).not.toHaveBeenCalled();
  });

  it('needs a child to keep it on', async () => {
    db.parent.findUnique.mockResolvedValue({ email: 'priya@example.com', deletedAt: null, children: [] });
    expect((await PATCH(req('PATCH', { secondEmail: 'dad@example.com' }))).status).toBe(409);
    expect(db.student.updateMany).not.toHaveBeenCalled();
  });

  it('is rate limited and needs a parent session', async () => {
    allow.mockReturnValue(false);
    expect((await PATCH(req('PATCH', { secondEmail: 'dad@example.com' }))).status).toBe(429);
    allow.mockReturnValue(true);
    session.mockResolvedValue(null);
    expect((await PATCH(req('PATCH', { secondEmail: 'dad@example.com' }))).status).toBe(401);
    expect(db.student.updateMany).not.toHaveBeenCalled();
  });
});

// ─── POST /api/parent/emails/change ──────────────────────────────────────────

describe('POST /api/parent/emails/change', () => {
  beforeEach(() => {
    db.parent.findUnique.mockImplementation(({ where }: { where: { id?: string; email?: string } }) =>
      Promise.resolve(where.id === 'parent-1' ? PRIYA : null));
    db.parentInvite.count.mockResolvedValue(0);
    db.parentInvite.create.mockResolvedValue({ id: 'inv-1' });
  });

  const change = (body: unknown) => CHANGE(req('POST', body));

  it('sends a link to the NEW address and changes nothing yet', async () => {
    const res = await change({ newEmail: ' New@Example.com ', password: PASSWORD });
    expect(res.status).toBe(200);
    const created = db.parentInvite.create.mock.calls[0][0].data;
    expect(created.email).toBe('new@example.com');
    expect(created.expiresAt.getTime() - Date.now()).toBeGreaterThan(EMAIL_CHANGE_TTL_MS - 5_000);
    expect(created.expiresAt.getTime() - Date.now()).toBeLessThanOrEqual(EMAIL_CHANGE_TTL_MS);
    expect(sendEmail).toHaveBeenCalledTimes(1);
    const [, mail] = sendEmail.mock.calls[0];
    expect(mail.to).toBe('new@example.com');
    const raw = /token=([0-9a-f]{64})/.exec(mail.html)?.[1] ?? '';
    expect(mail.html).toContain('https://mathspark.test/auth/confirm-new-email?token=');
    // The stored hash is the account-bound one, never the raw token or a plain parent-link hash.
    expect(created.tokenHash).toBe(emailChangeTokenHash(raw, PRIYA));
    expect(created.tokenHash).not.toBe(hashLinkToken(raw));
    expect(db.parent.updateMany).not.toHaveBeenCalled();
    expect(allow).toHaveBeenCalledWith('parent-email-change:parent-1', 5, 3_600_000);
  });

  it('re-checks the password before saying anything about the address', async () => {
    db.parent.findUnique.mockImplementation(({ where }: { where: { id?: string; email?: string } }) =>
      Promise.resolve(where.id === 'parent-1' ? PRIYA : { id: 'parent-2' }));
    const res = await change({ newEmail: 'taken@example.com', password: 'not-it-1' });
    expect(res.status).toBe(403);
    expect(db.parentInvite.create).not.toHaveBeenCalled();
    expect(sendEmail).not.toHaveBeenCalled();
  });

  it('refuses an address another account has', async () => {
    db.parent.findUnique.mockImplementation(({ where }: { where: { id?: string; email?: string } }) =>
      Promise.resolve(where.id === 'parent-1' ? PRIYA : { id: 'parent-2' }));
    expect((await change({ newEmail: 'taken@example.com', password: PASSWORD })).status).toBe(409);
    expect(db.parentInvite.create).not.toHaveBeenCalled();
  });

  it('refuses a bad address or the one in use', async () => {
    for (const newEmail of ['nope', '', 'PRIYA@example.com']) {
      expect((await change({ newEmail, password: PASSWORD })).status).toBe(400);
    }
    for (const body of [{ newEmail: 'n@x.in' }, { password: PASSWORD }, { newEmail: 'n@x.in', password: '' }, 'x', { newEmail: 'n@x.in', password: 'p'.repeat(2000) }]) {
      expect((await change(body)).status).toBe(400);
    }
    expect(db.parentInvite.create).not.toHaveBeenCalled();
  });

  it('does nothing when email is not set up', async () => {
    configured.mockReturnValue(false);
    expect((await change({ newEmail: 'new@example.com', password: PASSWORD })).status).toBe(503);
    expect(db.parentInvite.create).not.toHaveBeenCalled();
  });

  it('is rate limited per parent, and per address like parent links', async () => {
    allow.mockReturnValue(false);
    expect((await change({ newEmail: 'new@example.com', password: PASSWORD })).status).toBe(429);
    allow.mockReturnValue(true);
    db.parentInvite.count.mockResolvedValue(3);
    expect((await change({ newEmail: 'new@example.com', password: PASSWORD })).status).toBe(429);
    expect(db.parentInvite.create).not.toHaveBeenCalled();
  });

  it('deletes the link again when the email could not be sent', async () => {
    sendEmail.mockResolvedValue({ ok: false, reason: 'failed' });
    expect((await change({ newEmail: 'new@example.com', password: PASSWORD })).status).toBe(502);
    expect(db.parentInvite.delete).toHaveBeenCalledWith({ where: { id: 'inv-1' } });
  });

  it('needs a signed-in parent with an open account', async () => {
    session.mockResolvedValue(null);
    expect((await change({ newEmail: 'new@example.com', password: PASSWORD })).status).toBe(401);
    session.mockResolvedValue({ user: { id: 'parent-1' } });
    db.parent.findUnique.mockResolvedValue({ ...PRIYA, deletedAt: new Date() });
    expect((await change({ newEmail: 'new@example.com', password: PASSWORD })).status).toBe(401);
  });
});

// ─── POST /api/parent/emails/confirm ─────────────────────────────────────────

describe('POST /api/parent/emails/confirm', () => {
  const RAW = 'ab'.repeat(32);
  const live = () => ({ id: 'inv-1', email: 'new@example.com', expiresAt: new Date(Date.now() + 60_000), usedAt: null });
  let others: Record<string, unknown>;

  beforeEach(() => {
    others = {};
    db.parent.findUnique.mockImplementation(({ where }: { where: { id?: string; email?: string } }) =>
      Promise.resolve(where.id === 'parent-1' ? PRIYA : where.email ? others[where.email] ?? null : null));
    // Only the hash bound to Priya as she is now finds the row.
    db.parentInvite.findUnique.mockImplementation(({ where }: { where: { tokenHash: string } }) =>
      Promise.resolve(where.tokenHash === emailChangeTokenHash(RAW, PRIYA) ? live() : null));
    db.parentInvite.updateMany.mockResolvedValue({ count: 1 });
    db.parent.updateMany.mockResolvedValue({ count: 1 });
    db.student.updateMany.mockResolvedValue({ count: 2 });
  });

  const confirm = (body: unknown) => CONFIRM(req('POST', body));

  it('makes the change in one go: link used, email changed and proved, old links dead, old address unlinked', async () => {
    const res = await confirm({ token: RAW });
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true, email: 'new@example.com' });
    expect(db.$transaction).toHaveBeenCalledTimes(1);
    expect(db.parentInvite.updateMany.mock.calls[0][0].where).toMatchObject({ id: 'inv-1', usedAt: null });
    const upd = db.parent.updateMany.mock.calls[0][0];
    expect(upd.where).toEqual({ id: 'parent-1', email: 'priya@example.com', deletedAt: null });
    expect(upd.data).toMatchObject({ email: 'new@example.com', resetToken: null, resetTokenExpiry: null });
    expect(upd.data.emailVerifiedAt).toBeInstanceOf(Date);
    const kids = db.student.updateMany.mock.calls[0][0];
    expect(kids.where.parentId).toBe('parent-1');
    expect(kids.data).toEqual({ parentEmail: null });
    // The old address is told, partly hidden.
    expect(sendEmail).toHaveBeenCalledTimes(1);
    const [, notice] = sendEmail.mock.calls[0];
    expect(notice.to).toBe('priya@example.com');
    expect(notice.html).toContain('n•••••@example.com');
    expect(notice.html).not.toContain('new@example.com');
  });

  it('finds nothing when signed in as a different parent', async () => {
    session.mockResolvedValue({ user: { id: 'parent-2' } });
    db.parent.findUnique.mockImplementation(({ where }: { where: { id?: string } }) =>
      Promise.resolve(where.id === 'parent-2' ? { ...PRIYA, id: 'parent-2', email: 'sam@example.com' } : null));
    expect((await confirm({ token: RAW })).status).toBe(400);
    expect(db.$transaction).not.toHaveBeenCalled();
  });

  it('stops working once the password has changed', async () => {
    db.parent.findUnique.mockImplementation(({ where }: { where: { id?: string } }) =>
      Promise.resolve(where.id === 'parent-1' ? { ...PRIYA, passwordHash: 'new-hash' } : null));
    expect((await confirm({ token: RAW })).status).toBe(400);
    expect(db.$transaction).not.toHaveBeenCalled();
  });

  it('refuses an expired or used link, or one that is not token-shaped', async () => {
    db.parentInvite.findUnique.mockResolvedValue({ ...live(), expiresAt: new Date(Date.now() - 1) });
    expect((await confirm({ token: RAW })).status).toBe(400);
    db.parentInvite.findUnique.mockResolvedValue({ ...live(), usedAt: new Date() });
    expect((await confirm({ token: RAW })).status).toBe(400);
    for (const token of ['short', 'G'.repeat(64), 12]) {
      expect((await confirm({ token })).status).toBe(400);
    }
    expect(db.$transaction).not.toHaveBeenCalled();
  });

  it('undoes everything when the link was used a moment ago', async () => {
    db.parentInvite.updateMany.mockResolvedValue({ count: 0 });
    expect((await confirm({ token: RAW })).status).toBe(400);
    expect(db.parent.updateMany).not.toHaveBeenCalled();
    expect(sendEmail).not.toHaveBeenCalled();
  });

  it('leaves the email alone when another account has the address', async () => {
    others['new@example.com'] = { id: 'parent-3' };
    expect((await confirm({ token: RAW })).status).toBe(409);
    expect(db.$transaction).not.toHaveBeenCalled();
  });

  it('asks the parent to sign in when there is no session, and is rate limited', async () => {
    session.mockResolvedValue(null);
    const res = await confirm({ token: RAW });
    expect(res.status).toBe(401);
    expect((await res.json()).signIn).toBe(true);
    session.mockResolvedValue({ user: { id: 'parent-1' } });
    allow.mockReturnValue(false);
    expect((await confirm({ token: RAW })).status).toBe(429);
    expect(db.$transaction).not.toHaveBeenCalled();
  });
});

// ─── A child added later ─────────────────────────────────────────────────────

describe('POST /api/parent/children keeps the second email in step', () => {
  beforeEach(() => {
    db.student.count.mockResolvedValue(1);
    db.student.create.mockImplementation(({ data }: { data: Record<string, unknown> }) => Promise.resolve({ id: 'kid-2', ...data }));
  });

  const add = () => ADD_CHILD(req('POST', { name: 'Kabir', grade: 4 }));

  it('gives the new child the second grown-up\'s email', async () => {
    db.parent.findUnique.mockResolvedValue({ email: 'priya@example.com', children: [{ parentEmail: 'dad@example.com' }] });
    expect((await add()).status).toBe(201);
    expect(db.student.create.mock.calls[0][0].data).toEqual({ name: 'Kabir', grade: 4, parentId: 'parent-1', parentEmail: 'dad@example.com' });
  });

  it('gives nothing when there is no second email (or only the parent\'s own)', async () => {
    db.parent.findUnique.mockResolvedValue({ email: 'priya@example.com', children: [{ parentEmail: 'priya@example.com' }, { parentEmail: null }] });
    await add();
    expect(db.student.create.mock.calls[0][0].data).toEqual({ name: 'Kabir', grade: 4, parentId: 'parent-1' });
  });
});
