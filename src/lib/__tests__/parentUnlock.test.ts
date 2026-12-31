import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import bcrypt from 'bcryptjs';
import { SignJWT } from 'jose';

// The parent lock ("Grown-ups only"): the signed unlock cookie
// (src/lib/parent/unlock.ts), POST/GET/DELETE /api/parent/unlock, every route
// behind the lock, and the child session that clears it.
// No database: prisma, the parent session and the request cookies are mocked;
// the token signing and the rate limiter are the real ones.

if (!process.env.NEXTAUTH_SECRET) process.env.NEXTAUTH_SECRET = 'test-only-secret-for-parent-unlock';

const jar = new Map<string, string>();
vi.mock('next/headers', () => ({
  cookies: () => ({ get: (name: string) => (jar.has(name) ? { name, value: jar.get(name) } : undefined) }),
}));
const db = vi.hoisted(() => ({
  parent: { findUnique: vi.fn() },
  student: {
    findMany: vi.fn(), findFirst: vi.fn(), findUnique: vi.fn(), updateMany: vi.fn(), count: vi.fn(), create: vi.fn(),
  },
}));
vi.mock('@/lib/db', () => ({ prisma: db }));
vi.mock('@/lib/logger', () => ({ logError: vi.fn() }));
vi.mock('@/lib/auth', () => ({ authOptions: {} }));
const session = vi.fn();
vi.mock('next-auth', () => ({ getServerSession: () => session() }));
vi.mock('@/lib/mailer', () => ({ isEmailConfigured: () => true }));
const loadParentReport = vi.fn();
vi.mock('@/lib/parentReport/loadReport', () => ({ loadParentReport: (...a: unknown[]) => loadParentReport(...a) }));

import {
  PARENT_UNLOCK_COOKIE, PARENT_UNLOCK_SECONDS, createParentUnlockToken, verifyParentUnlockToken,
} from '../parent/unlock';
import {
  GROWN_UPS_LOCKED_LINE, GROWN_UPS_ONLY_LINE, GROWN_UPS_ONLY_TITLE, PARENT_LOCKED_CODE, UNLOCK_NOT_NOW_LINE,
  UNLOCK_NOT_RIGHT_LINE, UNLOCK_TOO_MANY_LINE, isParentLockedReply, unlockMessage,
} from '../parent/grownUpLock';
import { createStudentToken, verifyStudentToken } from '../studentAuth';
import { GET as LOCK_STATE, POST as UNLOCK, DELETE as RELOCK } from '@/app/api/parent/unlock/route';
import { GET as LIST_CHILDREN, POST as ADD_CHILD } from '@/app/api/parent/children/route';
import { PATCH as EDIT_CHILD, DELETE as REMOVE_CHILD } from '@/app/api/parent/children/[childId]/route';
import { GET as GET_GOAL, POST as SAVE_GOAL } from '@/app/api/parent/children/[childId]/goal/route';
import { GET as GET_EMAILS, PATCH as SET_SECOND_EMAIL } from '@/app/api/parent/emails/route';
import { GET as GET_REPORT } from '@/app/api/parent/report/[studentId]/route';
import { POST as OPEN_CHILD, DELETE as END_CHILD } from '@/app/api/student/session/route';

const UNKIND = /error|failed|wrong|incorrect/i;
const PASSWORD = 'garden42';
const HASH = bcrypt.hashSync(PASSWORD, 4);

let n = 0;
let parentId = '';

function json(method: string, body?: unknown, url = 'http://localhost/api/x') {
  return new Request(url, {
    method,
    headers: { 'content-type': 'application/json' },
    ...(body === undefined ? {} : { body: typeof body === 'string' ? body : JSON.stringify(body) }),
  });
}

/** Signs in a parent unlock token for `id` and puts it in the request cookies. */
async function unlockAs(id: string) {
  jar.set(PARENT_UNLOCK_COOKIE, await createParentUnlockToken(id));
}

beforeEach(() => {
  vi.clearAllMocks();
  jar.clear();
  n += 1;
  parentId = `parent-lock-${n}`;
  session.mockResolvedValue({ user: { id: parentId } });
  db.parent.findUnique.mockResolvedValue({
    id: parentId, email: 'priya@example.com', passwordHash: HASH, deletedAt: null, children: [{ parentEmail: null }],
  });
  db.student.findMany.mockResolvedValue([
    { id: 'kid-1', name: 'meera', grade: 5, pinHash: 'h', createdAt: new Date(), subscriptionId: null,
      dailyUsageMinutes: 3, lastActiveDate: null, aiChatMessagesUsedToday: 0, subscription: null },
  ]);
  db.student.findFirst.mockResolvedValue({ id: 'kid-1', examDate: null, targetScore: null });
  db.student.updateMany.mockResolvedValue({ count: 1 });
  db.student.count.mockResolvedValue(1);
  db.student.create.mockResolvedValue({ id: 'kid-2', name: 'Arjun', grade: 4 });
  loadParentReport.mockResolvedValue({ student: { name: 'Meera', grade: 5 } });
});

afterEach(() => {
  vi.useRealTimers();
});

// ─── The token ───────────────────────────────────────────────────────────────

describe('the unlock token', () => {
  it('opens the grown-up area for the parent it was made for', async () => {
    const token = await createParentUnlockToken('parent-a');
    expect(await verifyParentUnlockToken(token, 'parent-a')).toBe(true);
  });

  it('does nothing for another parent', async () => {
    const token = await createParentUnlockToken('parent-a');
    expect(await verifyParentUnlockToken(token, 'parent-b')).toBe(false);
  });

  it('runs out after 15 minutes', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    const start = new Date('2026-12-31T10:00:00Z');
    vi.setSystemTime(start);
    const token = await createParentUnlockToken('parent-a');
    vi.setSystemTime(new Date(start.getTime() + 14 * 60_000));
    expect(await verifyParentUnlockToken(token, 'parent-a')).toBe(true);
    vi.setSystemTime(new Date(start.getTime() + (PARENT_UNLOCK_SECONDS + 1) * 1000));
    expect(await verifyParentUnlockToken(token, 'parent-a')).toBe(false);
  });

  it('is refused when changed in any part', async () => {
    const token = await createParentUnlockToken('parent-a');
    const [head, body, sig] = token.split('.');
    // Another parent's id written into the payload, with the old signature.
    const forged = Buffer.from(JSON.stringify({ ...JSON.parse(Buffer.from(body, 'base64url').toString()), sub: 'parent-b' }))
      .toString('base64url');
    expect(await verifyParentUnlockToken(`${head}.${forged}.${sig}`, 'parent-b')).toBe(false);
    const flipped = sig.charAt(0) === 'A' ? `B${sig.slice(1)}` : `A${sig.slice(1)}`;
    expect(await verifyParentUnlockToken(`${head}.${body}.${flipped}`, 'parent-a')).toBe(false);
    expect(await verifyParentUnlockToken(`${head}.${body}`, 'parent-a')).toBe(false);
    expect(await verifyParentUnlockToken('', 'parent-a')).toBe(false);
    expect(await verifyParentUnlockToken(undefined, 'parent-a')).toBe(false);
  });

  it('is refused when signed with another secret', async () => {
    const other = await new SignJWT({ purpose: 'parent-unlock' })
      .setProtectedHeader({ alg: 'HS256' })
      .setSubject('parent-a')
      .setAudience('mathspark:parent-unlock')
      .setExpirationTime('15m')
      .sign(new TextEncoder().encode('some-other-secret'));
    expect(await verifyParentUnlockToken(other, 'parent-a')).toBe(false);
  });

  it('and a child session token cannot stand in for it, nor it for a child token', async () => {
    const childToken = await createStudentToken('parent-a');
    expect(await verifyParentUnlockToken(childToken, 'parent-a')).toBe(false);
    expect(await verifyStudentToken(await createParentUnlockToken('kid-1'))).toBeNull();
  });
});

describe('the words', () => {
  it('are plain and kind, and say nothing about any child', () => {
    for (const line of [
      GROWN_UPS_ONLY_TITLE, GROWN_UPS_ONLY_LINE, GROWN_UPS_LOCKED_LINE, UNLOCK_NOT_RIGHT_LINE, UNLOCK_TOO_MANY_LINE,
      UNLOCK_NOT_NOW_LINE,
    ]) {
      expect(line).not.toMatch(UNKIND);
    }
    expect(unlockMessage(403)).toBe(UNLOCK_NOT_RIGHT_LINE);
    expect(unlockMessage(429)).toBe(UNLOCK_TOO_MANY_LINE);
    expect(unlockMessage(500)).toBe(UNLOCK_NOT_NOW_LINE);
  });

  it('knows a locked reply when it sees one', () => {
    expect(isParentLockedReply(403, { code: PARENT_LOCKED_CODE })).toBe(true);
    expect(isParentLockedReply(403, { code: 'other' })).toBe(false);
    expect(isParentLockedReply(401, { code: PARENT_LOCKED_CODE })).toBe(false);
    expect(isParentLockedReply(403, null)).toBe(false);
  });
});

// ─── /api/parent/unlock ──────────────────────────────────────────────────────

describe('POST /api/parent/unlock', () => {
  it('with the right password, sets a short-lived, httpOnly, strict cookie for this parent', async () => {
    const res = await UNLOCK(json('POST', { password: PASSWORD }));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true, seconds: PARENT_UNLOCK_SECONDS });
    const cookie = res.cookies.get(PARENT_UNLOCK_COOKIE);
    expect(cookie?.value).toBeTruthy();
    expect(cookie?.httpOnly).toBe(true);
    expect(cookie?.sameSite).toBe('strict');
    expect(cookie?.path).toBe('/');
    expect(cookie?.maxAge).toBe(15 * 60);
    expect(await verifyParentUnlockToken(cookie?.value, parentId)).toBe(true);
    expect(await verifyParentUnlockToken(cookie?.value, 'someone-else')).toBe(false);
  });

  it('with a password that does not match: 403, a kind line, and no cookie', async () => {
    const res = await UNLOCK(json('POST', { password: 'garden43' }));
    expect(res.status).toBe(403);
    const body = await res.json();
    expect(body.error).toBe(UNLOCK_NOT_RIGHT_LINE);
    expect(body.error).not.toMatch(UNKIND);
    expect(res.cookies.get(PARENT_UNLOCK_COOKIE)).toBeUndefined();
  });

  it('counts every try, right or not: the 11th in 15 minutes waits', async () => {
    for (let i = 0; i < 9; i++) expect((await UNLOCK(json('POST', { password: 'nope' }))).status).toBe(403);
    expect((await UNLOCK(json('POST', { password: PASSWORD }))).status).toBe(200);
    const res = await UNLOCK(json('POST', { password: PASSWORD }));
    expect(res.status).toBe(429);
    expect(res.cookies.get(PARENT_UNLOCK_COOKIE)).toBeUndefined();
  });

  it('needs a parent session and an open account, and a proper body', async () => {
    session.mockResolvedValue(null);
    expect((await UNLOCK(json('POST', { password: PASSWORD }))).status).toBe(401);
    session.mockResolvedValue({ user: { id: parentId } });
    db.parent.findUnique.mockResolvedValue({ passwordHash: HASH, deletedAt: new Date() });
    expect((await UNLOCK(json('POST', { password: PASSWORD }))).status).toBe(401);
    for (const body of [{}, { password: 5 }, [], 'not json', { password: 'x'.repeat(1025) }]) {
      expect((await UNLOCK(json('POST', body))).status).toBe(400);
    }
  });

  it('GET says whether this parent is unlocked; DELETE clears the cookie', async () => {
    expect(await (await LOCK_STATE()).json()).toEqual({ unlocked: false });
    await unlockAs(parentId);
    expect(await (await LOCK_STATE()).json()).toEqual({ unlocked: true });
    await unlockAs('another-parent');
    expect(await (await LOCK_STATE()).json()).toEqual({ unlocked: false });

    const res = await RELOCK();
    const cleared = res.cookies.get(PARENT_UNLOCK_COOKIE);
    expect(cleared?.value).toBe('');
    expect(cleared?.maxAge).toBe(0);
  });
});

// ─── Every route behind the lock ─────────────────────────────────────────────

const params = { params: { childId: 'kid-1' } };
const reportParams = { params: { studentId: 'kid-1' } };

const PROTECTED: { name: string; call: () => Promise<Response>; ok: number }[] = [
  { name: 'PATCH /api/parent/children/[id] (PIN)', call: () => EDIT_CHILD(json('PATCH', { pin: '1234' }), params), ok: 200 },
  { name: 'PATCH /api/parent/children/[id] (name, grade)', call: () => EDIT_CHILD(json('PATCH', { name: 'Meera', grade: 6 }), params), ok: 200 },
  { name: 'DELETE /api/parent/children/[id]', call: () => REMOVE_CHILD(json('DELETE'), params), ok: 200 },
  { name: 'POST /api/parent/children', call: () => ADD_CHILD(json('POST', { name: 'Arjun', grade: 4 })), ok: 201 },
  { name: 'PATCH /api/parent/emails', call: () => SET_SECOND_EMAIL(json('PATCH', { secondEmail: 'dad@example.com' })), ok: 200 },
  { name: 'GET /api/parent/emails', call: () => GET_EMAILS(), ok: 200 },
  { name: 'GET /api/parent/report/[id]', call: () => GET_REPORT(json('GET'), reportParams), ok: 200 },
  { name: 'POST /api/parent/children/[id]/goal', call: () => SAVE_GOAL(json('POST', { examDate: '', targetScore: null }), params), ok: 200 },
  { name: 'GET /api/parent/children/[id]/goal', call: () => GET_GOAL(json('GET'), params), ok: 200 },
];

function noWrites() {
  expect(db.student.updateMany).not.toHaveBeenCalled();
  expect(db.student.create).not.toHaveBeenCalled();
  expect(loadParentReport).not.toHaveBeenCalled();
}

describe('routes behind the parent lock', () => {
  for (const route of PROTECTED) {
    it(`${route.name}: 403 parent_locked while locked, works once unlocked`, async () => {
      const locked = await route.call();
      expect(locked.status).toBe(403);
      const body = await locked.json();
      expect(body.code).toBe(PARENT_LOCKED_CODE);
      expect(body.error).not.toMatch(UNKIND);
      noWrites();

      await unlockAs(parentId);
      expect((await route.call()).status).toBe(route.ok);
    });

    it(`${route.name}: parent A's unlock does nothing for parent B`, async () => {
      await unlockAs('parent-a-elsewhere');
      const res = await route.call();
      expect(res.status).toBe(403);
      expect((await res.json()).code).toBe(PARENT_LOCKED_CODE);
      noWrites();
    });
  }

  it('an expired unlock is locked again', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    const start = new Date('2026-12-31T10:00:00Z');
    vi.setSystemTime(start);
    await unlockAs(parentId);
    expect((await EDIT_CHILD(json('PATCH', { pin: '1234' }), params)).status).toBe(200);
    vi.setSystemTime(new Date(start.getTime() + 16 * 60_000));
    db.student.updateMany.mockClear();
    const res = await EDIT_CHILD(json('PATCH', { pin: '1234' }), params);
    expect(res.status).toBe(403);
    expect(db.student.updateMany).not.toHaveBeenCalled();
  });

  it('a signed-out visitor still gets 401 first (not a hint that the lock exists)', async () => {
    session.mockResolvedValue(null);
    expect((await GET_REPORT(json('GET'), reportParams)).status).toBe(401);
    expect((await EDIT_CHILD(json('PATCH', { pin: '1234' }), params)).status).toBe(401);
  });
});

describe('GET /api/parent/children (the picker needs no password)', () => {
  it('while locked, lists only names and grades', async () => {
    db.student.findMany.mockResolvedValue([{ id: 'kid-1', name: 'meera', grade: 5 }]);
    const res = await LIST_CHILDREN();
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ children: [{ id: 'kid-1', name: 'meera', grade: 5 }], locked: true });
    expect(db.student.findMany.mock.calls[0][0].select).toEqual({ id: true, name: true, grade: true });
    expect(db.student.findMany.mock.calls[0][0].where).toEqual({ parentId, deletedAt: null });
  });

  it('once unlocked, the details the cards show (never the PIN hash)', async () => {
    await unlockAs(parentId);
    const body = await (await LIST_CHILDREN()).json();
    expect(body.locked).toBe(false);
    expect(body.children[0]).toMatchObject({ id: 'kid-1', hasPin: true, dailyUsageMinutes: 3 });
    expect(body.children[0]).not.toHaveProperty('pinHash');
  });
});

// ─── Handing the device to a child locks it again ───────────────────────────

describe('a child session clears the unlock', () => {
  beforeEach(() => {
    db.student.findUnique.mockResolvedValue({
      id: 'kid-1', name: 'Meera', grade: 5, pinHash: null, parentId, deletedAt: null,
    });
  });

  it('picking a child (POST /api/student/session as the owning parent) clears the cookie', async () => {
    await unlockAs(parentId);
    const res = await OPEN_CHILD(new Request('http://localhost/api/student/session', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-forwarded-for': `10.0.0.${n % 250}` },
      body: JSON.stringify({ studentId: 'kid-1' }),
    }));
    expect(res.status).toBe(200);
    const cleared = res.cookies.get(PARENT_UNLOCK_COOKIE);
    expect(cleared?.value).toBe('');
    expect(cleared?.maxAge).toBe(0);
    expect(res.cookies.get('mathspark_student_token')?.value).toBeTruthy();
  });

  it('ending a child session (and the parent signing out) clears it too', async () => {
    const res = await END_CHILD();
    expect(res.cookies.get(PARENT_UNLOCK_COOKIE)?.maxAge).toBe(0);
  });
});
