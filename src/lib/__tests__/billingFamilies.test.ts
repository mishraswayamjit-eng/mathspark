import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createHash } from 'crypto';

// Subscriptions Phase 2 against the shared db mock (src/lib/__mocks__/db.ts),
// driven by a small in-memory store: payments off changes nothing, the trial is
// given once per parent email, each state gives its entitlements, pausing,
// idempotent payment events, parent A cannot read or change parent B's plan,
// and the meters at and over their limits (with the in-memory fallback).

vi.mock('@/lib/db');
vi.mock('@/lib/logger', () => ({ logError: vi.fn() }));
const session = vi.hoisted(() => ({ current: null as null | { user: { id: string } } }));
vi.mock('next-auth', () => ({ getServerSession: async () => session.current }));
vi.mock('@/lib/auth', () => ({ authOptions: {} }));
const lockState = vi.hoisted(() => ({ unlocked: true, asked: 0 }));
vi.mock('@/lib/parent/unlock', () => ({
  requireParentUnlock: async () => {
    lockState.asked += 1;
    return lockState.unlocked
      ? null
      : Response.json({ error: 'locked', code: 'parent_locked' }, { status: 403 });
  },
}));
const who = vi.hoisted(() => ({ id: 'kid-x' }));
vi.mock('@/lib/studentAuth', () => ({ getAuthenticatedStudentId: async () => who.id }));
vi.mock('@/lib/llm/client', () => ({ isLlmConfigured: () => true }));
vi.mock('@/lib/openTest', () => ({ isQuestionInOpenTest: async () => false }));

import { prisma } from '@/lib/db';
import { logError } from '@/lib/logger';
import { entitlementsForFamily, entitlementsForStudent } from '@/lib/billing/loadEntitlements';
import { loadFamily, trialEmailHash } from '@/lib/billing/family';
import { applyBillingEvent } from '@/lib/billing/applyEvent';
import { billingProvider } from '@/lib/billing/provider';
import { testProvider } from '@/lib/billing/providers/test';
import { giveBackMeter, takeMeter } from '@/lib/billing/meters';
import { refundVoice, reserveVoice, takeCoachLook, takeHelpUse, takeListen } from '@/lib/billing/childMeters';
import { changeDuePaise } from '@/lib/billing/proration';
import { GRACE_DAYS, LEVELS, PLANS, TRIAL, gstInsidePaise } from '@/lib/billing/plans';
import { addDays } from '@/lib/billing/state';
import { canAddChild } from '@/lib/billing/addChild';
import { AI_MONTH_REST_CHAT_MESSAGE, AI_MONTH_REST_MESSAGE, AI_REST_MESSAGE } from '@/lib/llm/dailyCaps';
import { checkAndIncrementUsage } from '@/lib/llm/usage';
import { usageDayKey } from '@/lib/sharedUtils';
import { GET as billingGet, POST as billingPost } from '@/app/api/parent/billing/route';
import { GET as modeGet } from '@/app/api/parent/billing/mode/route';
import { POST as boardCoach } from '@/app/api/coach/board/route';

type Fn = ReturnType<typeof vi.fn>;
const db = prisma as unknown as typeof import('@/lib/__mocks__/db').prisma;

const NOW = new Date('2027-01-10T06:30:00.000Z');
const DAY = 24 * 60 * 60_000;

// ─── The in-memory store ─────────────────────────────────────────────────────

interface Sub {
  id: string; parentId: string; planKey: string; planVersion: number; billingPeriod: string; extraChildren: number;
  status: string; trialEndsAt: Date | null; currentPeriodStart: Date | null; currentPeriodEnd: Date | null;
  graceEndsAt: Date | null; cancelAtPeriodEnd: boolean; pendingPlanKey: string | null; provider: string;
}
interface Kid {
  id: string; parentId: string | null; parentEmail: string | null; trialExpiresAt: Date | null;
  planPausedAt: Date | null; deletedAt: Date | null; createdAt: Date; grade: number;
}
type Col = 'aiChatMessages' | 'coachLooks' | 'voiceChars' | 'listenTurns' | 'helpUses';
type Usage = { studentId: string; date: Date } & Record<Col, number>;
const COLS: Col[] = ['aiChatMessages', 'coachLooks', 'voiceChars', 'listenTurns', 'helpUses'];

const S = {
  parents: new Map<string, { id: string; email: string; deletedAt: Date | null }>(),
  kids: new Map<string, Kid>(),
  subs: new Map<string, Sub>(),
  grants: new Map<string, { emailHash: string; endsAt: Date }>(),
  events: new Map<string, { id: string; provider: string; eventId: string; type: string; result: string | null; processedAt: Date | null }>(),
  payments: [] as Array<Record<string, unknown>>,
  usage: new Map<string, Usage>(),
  lastAnswer: new Map<string, Date>(),
};

function clash(): Error {
  return Object.assign(new Error('Unique constraint failed'), { code: 'P2002' });
}
const uKey = (studentId: string, date: Date) => `${studentId}|${date.toISOString()}`;
type Args = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

function installStore(): void {
  S.parents.clear(); S.kids.clear(); S.subs.clear(); S.grants.clear(); S.events.clear();
  S.payments.length = 0; S.usage.clear(); S.lastAnswer.clear();

  (db.$transaction as Fn).mockImplementation(async (fn: (tx: unknown) => unknown) => fn(db));
  (db.$executeRaw as Fn).mockResolvedValue(1);

  db.parent.findUnique.mockImplementation(async ({ where }: Args) => {
    const p = S.parents.get(where.id);
    if (!p) return null;
    const sub = S.subs.get(p.id);
    return {
      email: p.email,
      deletedAt: p.deletedAt,
      familySubscription: sub ? { ...sub } : null,
      children: Array.from(S.kids.values())
        .filter((k) => k.parentId === p.id && !k.deletedAt)
        .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime())
        .map((k) => ({ id: k.id, planPausedAt: k.planPausedAt, createdAt: k.createdAt })),
    };
  });

  db.familySubscription.findUnique.mockImplementation(async ({ where }: Args) => {
    const s = S.subs.get(where.parentId);
    return s ? { ...s } : null;
  });
  db.familySubscription.create.mockImplementation(async ({ data }: Args) => {
    if (S.subs.has(data.parentId)) throw clash();
    const row: Sub = {
      id: `sub-${data.parentId}`, planVersion: 1, billingPeriod: 'monthly', extraChildren: 0, trialEndsAt: null,
      currentPeriodStart: null, currentPeriodEnd: null, graceEndsAt: null, cancelAtPeriodEnd: false,
      pendingPlanKey: null, provider: 'none', ...data,
    };
    S.subs.set(row.parentId, row);
    return { ...row };
  });
  db.familySubscription.updateMany.mockImplementation(async ({ where, data }: Args) => {
    const s = Array.from(S.subs.values()).find((x) => x.id === where.id && x.status === where.status);
    if (!s) return { count: 0 };
    Object.assign(s, data);
    return { count: 1 };
  });
  db.familySubscription.upsert.mockImplementation(async ({ where, create, update }: Args) => {
    const s = S.subs.get(where.parentId);
    if (s) { Object.assign(s, update); return { ...s }; }
    const row = { id: `sub-${where.parentId}`, planVersion: 1, ...create } as Sub;
    S.subs.set(where.parentId, row);
    return { ...row };
  });

  db.trialGrant.findUnique.mockImplementation(async ({ where }: Args) => {
    const g = S.grants.get(where.emailHash);
    return g ? { endsAt: g.endsAt } : null;
  });
  db.trialGrant.create.mockImplementation(async ({ data }: Args) => {
    if (S.grants.has(data.emailHash)) throw clash();
    S.grants.set(data.emailHash, { emailHash: data.emailHash, endsAt: data.endsAt });
    return { endsAt: data.endsAt };
  });

  db.student.findUnique.mockImplementation(async ({ where }: Args) => {
    const k = S.kids.get(where.id);
    return k ? { ...k, lastActiveDate: null, subscription: null } : null;
  });
  db.student.updateMany.mockImplementation(async ({ where, data }: Args) => {
    let count = 0;
    for (const k of Array.from(S.kids.values())) {
      if (!where.id.in.includes(k.id) || k.parentId !== where.parentId) continue;
      if (where.planPausedAt === null && k.planPausedAt !== null) continue;
      Object.assign(k, data);
      count += 1;
    }
    return { count };
  });
  db.attempt.groupBy.mockImplementation(async ({ where }: Args) =>
    (where.studentId.in as string[])
      .filter((id) => S.lastAnswer.has(id))
      .map((id) => ({ studentId: id, _max: { createdAt: S.lastAnswer.get(id) } })),
  );

  db.paymentEvent.findUnique.mockImplementation(async ({ where }: Args) => {
    const { provider, eventId } = where.provider_eventId;
    const e = S.events.get(`${provider}|${eventId}`);
    return e ? { id: e.id } : null;
  });
  db.paymentEvent.create.mockImplementation(async ({ data }: Args) => {
    const key = `${data.provider}|${data.eventId}`;
    if (S.events.has(key)) throw clash();
    const row = { id: `ev-${S.events.size + 1}`, result: null, processedAt: null, ...data };
    S.events.set(key, row);
    return { id: row.id };
  });
  db.paymentEvent.update.mockImplementation(async ({ where, data }: Args) => {
    const e = Array.from(S.events.values()).find((x) => x.id === where.id);
    if (e) Object.assign(e, data);
    return e;
  });
  db.payment.create.mockImplementation(async ({ data }: Args) => {
    if (data.providerPaymentId && S.payments.some((p) => p.providerPaymentId === data.providerPaymentId)) throw clash();
    S.payments.push({ ...data });
    return data;
  });

  db.usageLog.findUnique.mockImplementation(async ({ where }: Args) => {
    const { studentId, date } = where.studentId_date;
    const u = S.usage.get(uKey(studentId, date));
    return u ? { ...u } : null;
  });
  db.usageLog.aggregate.mockImplementation(async ({ where }: Args) => {
    const sum = Object.fromEntries(COLS.map((c) => [c, 0])) as Record<Col, number>;
    for (const u of Array.from(S.usage.values())) {
      if (u.studentId !== where.studentId || u.date.getTime() < where.date.gte.getTime()) continue;
      for (const c of COLS) sum[c] += u[c];
    }
    return { _sum: sum };
  });
  db.usageLog.upsert.mockImplementation(async ({ where, create, update }: Args) => {
    const { studentId, date } = where.studentId_date;
    const key = uKey(studentId, date);
    const u = S.usage.get(key);
    if (!u) {
      const row = { studentId, date, ...Object.fromEntries(COLS.map((c) => [c, 0])), ...create } as Usage;
      S.usage.set(key, row);
      return row;
    }
    for (const c of COLS) if (update[c]) u[c] += update[c].increment;
    return u;
  });
  db.usageLog.updateMany.mockImplementation(async ({ where, data }: Args) => {
    const u = S.usage.get(uKey(where.studentId, where.date));
    if (!u) return { count: 0 };
    for (const c of COLS) {
      if (!data[c]) continue;
      if (where[c] && u[c] < where[c].gte) return { count: 0 };
      u[c] -= data[c].decrement;
    }
    return { count: 1 };
  });
  db.question.findUnique.mockResolvedValue(null);
}

function addParent(id: string, email = `${id}@example.com`): void {
  S.parents.set(id, { id, email, deletedAt: null });
}
function addKid(id: string, parentId: string | null, over: Partial<Kid> = {}, lastAnswerDaysAgo: number | null = null): void {
  S.kids.set(id, {
    id, parentId, parentEmail: null, trialExpiresAt: null, planPausedAt: null, deletedAt: null,
    createdAt: new Date(NOW.getTime() - (10 + S.kids.size) * DAY), grade: 5, ...over,
  });
  if (lastAnswerDaysAgo !== null) S.lastAnswer.set(id, new Date(NOW.getTime() - lastAnswerDaysAgo * DAY));
}
function addSub(parentId: string, over: Partial<Sub>): void {
  S.subs.set(parentId, {
    id: `sub-${parentId}`, parentId, planKey: 'solo', planVersion: 1, billingPeriod: 'monthly', extraChildren: 0,
    status: 'active', trialEndsAt: null, currentPeriodStart: new Date(NOW.getTime() - 5 * DAY),
    currentPeriodEnd: new Date(NOW.getTime() + 25 * DAY), graceEndsAt: null, cancelAtPeriodEnd: false,
    pendingPlanKey: null, provider: 'test', ...over,
  });
}
function setUsage(studentId: string, daysAgo: number, values: Partial<Record<Col, number>>): void {
  const date = usageDayKey(new Date(NOW.getTime() - daysAgo * DAY));
  S.usage.set(uKey(studentId, date), { studentId, date, ...Object.fromEntries(COLS.map((c) => [c, 0])), ...values } as Usage);
}
function usageToday(studentId: string): Usage | undefined {
  return S.usage.get(uKey(studentId, usageDayKey(new Date())));
}

const ENV = [
  'PAYMENTS_PROVIDER', 'VERCEL_ENV', 'AI_BOARD_COACH_DAILY_CAP', 'AI_VOICE_DAILY_CHARS', 'AI_STUCK_COACH_DAILY_CAP',
  'AI_CHAT_DAILY_CAP', 'AI_VOICE_STT_DAILY_CAP', 'AI_BOARD_COACH',
];
const saved = Object.fromEntries(ENV.map((k) => [k, process.env[k]]));

let seq = 0;
const rid = () => `req-${Date.now()}-${++seq}`;

beforeEach(() => {
  vi.clearAllMocks();
  for (const k of ENV) delete process.env[k];
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(NOW);
  installStore();
  session.current = null;
  lockState.unlocked = true;
  lockState.asked = 0;
});
afterEach(() => {
  vi.useRealTimers();
  for (const k of ENV) {
    if (saved[k] === undefined) delete process.env[k];
    else process.env[k] = saved[k];
  }
});

function post(body: Record<string, unknown>): Request {
  return new Request('http://x/api/parent/billing', { method: 'POST', body: JSON.stringify(body) });
}

// ─── Payments off ────────────────────────────────────────────────────────────

describe('payments off (the default) behaves exactly as today', () => {
  it('no family is read, the billing routes answer 404 and the mode is off', async () => {
    addParent('p1');
    addKid('k1', 'p1');
    session.current = { user: { id: 'p1' } };
    const kid = await entitlementsForStudent('k1');
    const family = await entitlementsForFamily('p1', 1);
    expect(kid.source).toBe('payments_off');
    expect(family.source).toBe('payments_off');
    expect((await billingGet()).status).toBe(404);
    const res = await billingPost(post({ action: 'start', planKey: 'solo', period: 'monthly', requestId: rid() }));
    expect(res.status).toBe(404);
    expect(await res.json()).toMatchObject({ on: false });
    expect(await (await modeGet()).json()).toEqual({ on: false });
    expect(db.parent.findUnique).not.toHaveBeenCalled();
    expect(db.familySubscription.create).not.toHaveBeenCalled();
    expect(db.trialGrant.create).not.toHaveBeenCalled();
    expect(lockState.asked).toBe(0);
    expect(S.subs.size).toBe(0);
    expect(billingProvider('off')).toBeNull();
  });

  it('the board coach keeps AI_BOARD_COACH_DAILY_CAP and its kind line, now counted on UsageLog', async () => {
    process.env.AI_BOARD_COACH_DAILY_CAP = '2';
    who.id = 'kid-coach-db';
    const look = () => new Request('http://x/api/coach/board', {
      method: 'POST', body: JSON.stringify({ questionId: 'q1', image: '/9j/' + 'A'.repeat(400) }),
    });
    expect((await boardCoach(look())).status).toBe(404);   // past the cap check, "question not found"
    expect((await boardCoach(look())).status).toBe(404);
    const capped = await boardCoach(look());
    expect(await capped.json()).toMatchObject({ capped: true, say: AI_REST_MESSAGE });
    expect(usageToday('kid-coach-db')?.coachLooks).toBe(2);
  });

  it('voice keeps AI_VOICE_DAILY_CHARS, with reserve and refund on UsageLog', async () => {
    process.env.AI_VOICE_DAILY_CHARS = '1000';
    const ent = await entitlementsForStudent('kid-voice');
    expect(await reserveVoice('kid-voice', 600, ent)).toEqual({ allowed: true, via: 'db' });
    expect(await reserveVoice('kid-voice', 500, ent)).toEqual({ allowed: false, reason: 'daily', via: 'db' });
    await refundVoice('kid-voice', 600, 'db');
    expect(usageToday('kid-voice')?.voiceChars).toBe(0);
    expect(await reserveVoice('kid-voice', 1000, ent)).toMatchObject({ allowed: true });
  });

  it('helpers keep their per-kind daily cap; listening keeps its cap', async () => {
    process.env.AI_STUCK_COACH_DAILY_CAP = '2';
    process.env.AI_VOICE_STT_DAILY_CAP = '1';
    const ent = await entitlementsForStudent('kid-help');
    expect(await takeHelpUse('stuck-coach', 'kid-help', ent)).toBe(true);
    expect(await takeHelpUse('stuck-coach', 'kid-help', ent)).toBe(true);
    expect(await takeHelpUse('stuck-coach', 'kid-help', ent)).toBe(false);
    expect(await takeHelpUse('lesson-reexplain', 'kid-help', ent)).toBe(true);   // another kind, its own cap
    expect(usageToday('kid-help')?.helpUses).toBe(3);
    expect(await takeListen('kid-help', ent)).toEqual({ allowed: true });
    expect(await takeListen('kid-help', ent)).toEqual({ allowed: false, reason: 'daily' });
  });
});

// ─── The trial ───────────────────────────────────────────────────────────────

describe('the trial: 7 days at Family, once per parent email', () => {
  beforeEach(() => { process.env.PAYMENTS_PROVIDER = 'test'; });

  it('a new family gets the trial; only a hash of the email is kept; it is not given twice', async () => {
    addParent('p1', ' Asha.Rao@Example.com ');
    addKid('k1', 'p1');
    const ent = await entitlementsForFamily('p1', 1);
    expect(ent).toMatchObject({ source: 'plan', planKey: TRIAL.plan, status: 'trialing' });
    expect(ent.children.limit).toBe(PLANS.family.childCap);
    const hash = createHash('sha256').update('asha.rao@example.com').digest('hex');
    expect(Array.from(S.grants.keys())).toEqual([hash]);
    expect(trialEmailHash('ASHA.RAO@example.com')).toBe(hash);
    expect(JSON.stringify(Array.from(S.grants.values()))).not.toContain('@');
    expect(S.subs.get('p1')).toMatchObject({ status: 'trialing', planKey: 'family', trialEndsAt: addDays(NOW, TRIAL.days) });

    await entitlementsForFamily('p1', 1);
    expect(db.trialGrant.create).toHaveBeenCalledTimes(1);
    expect(db.familySubscription.create).toHaveBeenCalledTimes(1);
  });

  it('another account with the same email (any case) never gets a fresh trial', async () => {
    addParent('p1', 'family@example.com');
    addParent('p2', 'FAMILY@example.com');
    addParent('p3', 'Family@Example.com');
    await entitlementsForFamily('p1', 0);
    // While the email's trial runs: the same trial, same end date, not a new 7 days.
    vi.setSystemTime(addDays(NOW, 3));
    await entitlementsForFamily('p2', 0);
    expect(S.subs.get('p2')).toMatchObject({ status: 'trialing', trialEndsAt: addDays(NOW, TRIAL.days) });
    // After it: Free.
    vi.setSystemTime(addDays(NOW, TRIAL.days + 1));
    const ent = await entitlementsForFamily('p3', 0);
    expect(ent).toMatchObject({ planKey: 'free', status: 'lapsed' });
    expect(S.subs.get('p3')).toMatchObject({ planKey: 'free', status: 'lapsed' });
    expect(S.grants.size).toBe(1);
  });

  it('the trial ends after 7 days and the family moves to Free (written lazily)', async () => {
    addParent('p1');
    await entitlementsForFamily('p1', 0);
    vi.setSystemTime(addDays(NOW, TRIAL.days + 1));
    const ent = await entitlementsForFamily('p1', 0);
    expect(ent.planKey).toBe('free');
    expect(S.subs.get('p1')?.status).toBe('lapsed');
  });

  it('a child who signed up alone starts the trial for the parent email; the parent does not get it again', async () => {
    const expires = addDays(NOW, 5);
    addKid('solo-kid', null, { parentEmail: 'Ravi@x.in', trialExpiresAt: expires });
    const kidEnt = await entitlementsForStudent('solo-kid');
    expect(kidEnt).toMatchObject({ status: 'trialing', planKey: 'family' });
    expect(S.grants.get(trialEmailHash('ravi@x.in'))?.endsAt).toEqual(expires);

    addParent('p3', 'ravi@x.in');
    await entitlementsForFamily('p3', 0);
    expect(S.subs.get('p3')).toMatchObject({ status: 'trialing', trialEndsAt: expires });

    // Later, once the trial is over, a brother signing up alone with the same email is on Free.
    vi.setSystemTime(addDays(NOW, 6));
    addKid('brother', null, { parentEmail: 'ravi@x.in', trialExpiresAt: addDays(new Date(), 7) });
    expect(await entitlementsForStudent('brother')).toMatchObject({ planKey: 'free', status: 'none' });
  });
});

// ─── States ──────────────────────────────────────────────────────────────────

describe('each state gives its entitlements', () => {
  beforeEach(() => {
    process.env.PAYMENTS_PROVIDER = 'test';
    addParent('p1');
    addKid('k1', 'p1');
  });

  it('active Solo: the Standard level, over its own period', async () => {
    addSub('p1', { planKey: 'solo', status: 'active' });
    const ent = await entitlementsForStudent('k1');
    expect(ent).toMatchObject({ source: 'plan', planKey: 'solo', status: 'active', childActive: true });
    expect(ent.chat).toEqual(LEVELS.standard.chat);
    expect(ent.voiceChars.monthly).toBe(LEVELS.standard.voiceChars.monthly);
    expect(ent.period?.start).toEqual(S.subs.get('p1')?.currentPeriodStart);
  });

  it('past_due keeps the plan until the grace end, then Free', async () => {
    addSub('p1', { planKey: 'family', status: 'past_due', graceEndsAt: addDays(NOW, 2) });
    expect((await entitlementsForStudent('k1')).planKey).toBe('family');
    vi.setSystemTime(addDays(NOW, 3));
    expect((await entitlementsForStudent('k1')).planKey).toBe('free');
    expect(S.subs.get('p1')?.status).toBe('lapsed');
  });

  it('a period that ended with no renewal: grace (written with its end date), then Free', async () => {
    addSub('p1', { planKey: 'family', currentPeriodEnd: addDays(NOW, -1) });
    const ent = await entitlementsForStudent('k1');
    expect(ent).toMatchObject({ planKey: 'family', status: 'grace' });
    expect(S.subs.get('p1')).toMatchObject({ status: 'grace', graceEndsAt: addDays(addDays(NOW, -1), GRACE_DAYS) });
    vi.setSystemTime(addDays(NOW, GRACE_DAYS));
    expect((await entitlementsForStudent('k1')).planKey).toBe('free');
  });

  it('a cancelled plan stays open to its period end', async () => {
    addSub('p1', { planKey: 'family_plus', status: 'cancelled' });
    expect((await entitlementsForStudent('k1')).chat).toEqual(LEVELS.plus.chat);
    vi.setSystemTime(addDays(NOW, 26));
    expect((await entitlementsForStudent('k1')).planKey).toBe('free');
  });

  it('the trial: Standard daily caps, monthly allowances × 7/30', async () => {
    addSub('p1', { planKey: 'family', status: 'trialing', trialEndsAt: addDays(NOW, 3) });
    const ent = await entitlementsForStudent('k1');
    expect(ent.chat).toEqual({ daily: LEVELS.standard.chat.daily, monthly: Math.floor(LEVELS.standard.chat.monthly! * 7 / 30) });
  });

  it('if the family cannot be read: logged, and today\u2019s limits (never a fault)', async () => {
    db.student.findUnique.mockRejectedValueOnce(new Error('db down'));
    const ent = await entitlementsForStudent('k1');
    expect(ent.source).toBe('payments_off');
    expect(logError).toHaveBeenCalled();
  });
});

// ─── Pausing ─────────────────────────────────────────────────────────────────

describe('pausing: over the cap, the most recently active stay; nothing is deleted', () => {
  beforeEach(() => {
    process.env.PAYMENTS_PROVIDER = 'test';
    addParent('p1');
    addKid('often', 'p1', {}, 1);
    addKid('rarely', 'p1', {}, 9);
  });

  it('Free holds one child: the other rests, then comes back when a plan has room', async () => {
    addSub('p1', { planKey: 'free', status: 'lapsed' });
    const rarely = await entitlementsForStudent('rarely');
    expect(rarely.childActive).toBe(false);
    expect([rarely.chat.daily, rarely.coach.daily, rarely.voiceChars.daily, rarely.practiceDailyQuestions]).toEqual([0, 0, 0, 0]);
    expect((await entitlementsForStudent('often')).childActive).toBe(true);
    expect(S.kids.get('rarely')?.planPausedAt).toEqual(NOW);
    expect(S.kids.has('rarely')).toBe(true);

    const fam = await entitlementsForFamily('p1', 2);
    expect(canAddChild(fam, fam.children.active)).toMatchObject({ allowed: false });

    addSub('p1', { planKey: 'family', status: 'active' });
    expect((await entitlementsForStudent('rarely')).childActive).toBe(true);
    expect(S.kids.get('rarely')?.planPausedAt).toBeNull();
  });
});

// ─── Payment events ──────────────────────────────────────────────────────────

describe('payment events are applied once', () => {
  const start = { type: 'plan.started' as const, planKey: 'solo' as const, period: 'monthly' as const, amountPaise: 79_900, paymentId: 'pay-1' };

  it('the same event twice: applied, then duplicate; one payment, one event', async () => {
    addParent('p1');
    expect(await applyBillingEvent('test', 'e1', 'p1', start)).toBe('applied');
    expect(await applyBillingEvent('test', 'e1', 'p1', start)).toBe('duplicate');
    expect(S.payments).toHaveLength(1);
    expect(S.payments[0]).toMatchObject({ parentId: 'p1', kind: 'first', amountPaise: 79_900, taxPaise: gstInsidePaise(79_900), status: 'paid', provider: 'test' });
    expect(S.events.size).toBe(1);
    expect(Array.from(S.events.values())[0]).toMatchObject({ result: 'applied', type: 'plan.started' });
    expect(S.subs.get('p1')).toMatchObject({ planKey: 'solo', status: 'active', provider: 'test' });
  });

  it('two copies at once: the one that loses the unique key is a duplicate', async () => {
    addParent('p1');
    db.paymentEvent.findUnique.mockResolvedValueOnce(null);
    db.paymentEvent.create.mockRejectedValueOnce(clash());
    expect(await applyBillingEvent('test', 'e2', 'p1', start)).toBe('duplicate');
    expect(S.payments).toHaveLength(0);
  });

  it('an event not allowed in the state is stored as ignored and never charges', async () => {
    addParent('p1');
    addSub('p1', { planKey: 'family' });
    const extra = { type: 'extra_child.added' as const, amountPaise: 84_900, paymentId: 'pay-x' };
    expect(await applyBillingEvent('test', 'e3', 'p1', extra)).toBe('not_allowed');
    expect(Array.from(S.events.values())[0]).toMatchObject({ result: 'ignored: not_allowed' });
    expect(S.payments).toHaveLength(0);
    expect(await applyBillingEvent('test', 'e3', 'p1', extra)).toBe('duplicate');
  });

  it('the test provider applies the same press (requestId) once', async () => {
    addParent('p1');
    const req = { parentId: 'p1', requestId: 'press-0001', action: { kind: 'start' as const, planKey: 'family' as const, period: 'yearly' as const, amountPaise: 1_429_000 } };
    expect(await testProvider.begin(req)).toEqual({ status: 'done', outcome: 'applied' });
    expect(await testProvider.begin(req)).toEqual({ status: 'done', outcome: 'duplicate' });
    expect(S.payments).toEqual([expect.objectContaining({ kind: 'yearly', amountPaise: 1_429_000 })]);
    expect(S.subs.get('p1')).toMatchObject({ planKey: 'family', billingPeriod: 'yearly' });
  });

  it('the test provider is never used in production; razorpay is not built', async () => {
    expect(billingProvider('test')).toBe(testProvider);
    expect(billingProvider('razorpay')).toBeNull();
    process.env.VERCEL_ENV = 'production';
    await expect(testProvider.begin({ parentId: 'p1', requestId: 'abcdefgh', action: { kind: 'cancel' } })).rejects.toThrow();
    expect(db.paymentEvent.create).not.toHaveBeenCalled();
  });
});

// ─── Routes ──────────────────────────────────────────────────────────────────

describe('the billing routes: the server prices, and parent A cannot touch parent B', () => {
  beforeEach(() => {
    process.env.PAYMENTS_PROVIDER = 'test';
    addParent('pa', 'a@example.com');
    addKid('ka', 'pa');
    addParent('pb', 'b@example.com');
    addKid('kb', 'pb');
    addSub('pb', { planKey: 'family_plus', status: 'active', extraChildren: 1 });
    session.current = { user: { id: 'pa' } };
  });

  it('GET shows the session parent\u2019s own plan only', async () => {
    const res = await billingGet();
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.summary).toMatchObject({ planKey: 'family', status: 'trialing' });
    expect(body.canPay).toBe(true);
    expect(JSON.stringify(body)).not.toContain('pb');
  });

  it('POST acts on the session parent with the catalogue amount, whatever the body says', async () => {
    const requestId = rid();
    const res = await billingPost(post({ action: 'start', planKey: 'solo', period: 'monthly', requestId, parentId: 'pb', amountPaise: 1 }));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.outcome).toBe('applied');
    expect(body.summary).toMatchObject({ planKey: 'solo', status: 'active' });
    expect(S.subs.get('pa')).toMatchObject({ planKey: 'solo', status: 'active' });
    expect(S.payments).toEqual([expect.objectContaining({ parentId: 'pa', amountPaise: PLANS.solo.priceMonthlyPaise })]);
    expect(S.subs.get('pb')).toMatchObject({ planKey: 'family_plus', status: 'active', extraChildren: 1 });

    // The same press again is applied once.
    const again = await billingPost(post({ action: 'start', planKey: 'solo', period: 'monthly', requestId }));
    expect(S.payments).toHaveLength(1);
    expect((await again.json()).outcome).not.toBe('applied');
  });

  it('change, extra place and cancel through the test provider, each priced from the catalogue', async () => {
    await billingPost(post({ action: 'start', planKey: 'solo', period: 'monthly', requestId: rid() }));
    vi.setSystemTime(addDays(NOW, 10));
    const sub = S.subs.get('pa')!;
    const due = changeDuePaise('solo', 'family_plus', 'monthly', sub.currentPeriodStart, sub.currentPeriodEnd, new Date());
    await billingPost(post({ action: 'change', planKey: 'family_plus', requestId: rid() }));
    expect(S.subs.get('pa')?.planKey).toBe('family_plus');
    expect(S.payments[1]).toMatchObject({ kind: 'upgrade', amountPaise: due });
    await billingPost(post({ action: 'extra_child', requestId: rid() }));
    expect(S.subs.get('pa')?.extraChildren).toBe(1);
    expect(S.payments[2]).toMatchObject({ kind: 'extra_child' });
    await billingPost(post({ action: 'cancel', requestId: rid() }));
    expect(S.subs.get('pa')).toMatchObject({ status: 'cancelled', cancelAtPeriodEnd: true });
    expect(S.subs.get('pb')).toMatchObject({ planKey: 'family_plus', status: 'active', extraChildren: 1 });
  });

  it('a choice not on offer is refused (409); a bad body is 400; no session 401; locked 403', async () => {
    expect((await billingPost(post({ action: 'change', planKey: 'family', requestId: rid() }))).status).toBe(409);
    expect((await billingPost(post({ action: 'refund', requestId: rid() }))).status).toBe(400);
    expect((await billingPost(post({ action: 'cancel', requestId: 'x' }))).status).toBe(400);
    expect((await billingPost(post({ action: 'cancel' }))).status).toBe(400);
    lockState.unlocked = false;
    const locked = await billingGet();
    expect(locked.status).toBe(403);
    expect(await locked.json()).toMatchObject({ code: 'parent_locked' });
    session.current = null;
    expect((await billingGet()).status).toBe(401);
    expect(S.payments).toHaveLength(0);
  });

  it('is rate limited', async () => {
    session.current = { user: { id: 'pa-rate' } };
    addParent('pa-rate');
    const codes: number[] = [];
    for (let i = 0; i < 11; i++) codes.push((await billingPost(post({ action: 'cancel', requestId: rid() }))).status);
    expect(codes.slice(0, 10).every((c) => c !== 429)).toBe(true);
    expect(codes[10]).toBe(429);
  });

  it('with razorpay asked for but not built: GET works (no payments), POST says plans open soon', async () => {
    process.env.PAYMENTS_PROVIDER = 'razorpay';
    expect((await (await billingGet()).json()).canPay).toBe(false);
    expect((await billingPost(post({ action: 'start', planKey: 'solo', period: 'monthly', requestId: rid() }))).status).toBe(503);
    expect(S.payments).toHaveLength(0);
  });
});

// ─── Meters on the database ──────────────────────────────────────────────────

describe('meters at and over their limits', () => {
  it('the daily cap: up to it, then refused, and nothing counted past it', async () => {
    const limit = { daily: 3, monthly: null, periodStart: null };
    for (let i = 0; i < 3; i++) expect(await takeMeter('m1', 'coach', 1, limit)).toEqual({ allowed: true, via: 'db' });
    expect(await takeMeter('m1', 'coach', 1, limit)).toEqual({ allowed: false, reason: 'daily', via: 'db' });
    expect(usageToday('m1')?.coachLooks).toBe(3);
    expect(db.$executeRaw).toHaveBeenCalled();   // the per-child lock
  });

  it('the monthly allowance counts every day of the period', async () => {
    setUsage('m2', 3, { coachLooks: 60 });
    setUsage('m2', 1, { coachLooks: 38 });
    setUsage('m2', 40, { coachLooks: 500 });   // before the period: not counted
    const limit = { daily: 10, monthly: 100, periodStart: new Date(NOW.getTime() - 5 * DAY) };
    expect(await takeMeter('m2', 'coach', 2, limit)).toMatchObject({ allowed: true });
    expect(await takeMeter('m2', 'coach', 1, limit)).toEqual({ allowed: false, reason: 'monthly', via: 'db' });
  });

  it('a plan\u2019s monthly allowance gives the child the monthly kind lines (coach and chat)', async () => {
    process.env.PAYMENTS_PROVIDER = 'test';
    addParent('p1');
    addKid('k1', 'p1');
    addSub('p1', { planKey: 'solo' });
    setUsage('k1', 1, { coachLooks: LEVELS.standard.coach.monthly!, aiChatMessages: LEVELS.standard.chat.monthly! });
    const ent = await entitlementsForStudent('k1');
    expect(await takeCoachLook('k1', ent)).toEqual({ allowed: false, reason: 'monthly' });
    expect(await checkAndIncrementUsage('k1', 'chat')).toEqual({ allowed: false, remaining: 0, reason: 'monthly' });

    who.id = 'k1';
    const res = await boardCoach(new Request('http://x/api/coach/board', {
      method: 'POST', body: JSON.stringify({ questionId: 'q1', image: '/9j/' + 'A'.repeat(400), asked: true }),
    }));
    expect(await res.json()).toMatchObject({ capped: true, say: AI_MONTH_REST_MESSAGE });
    expect(AI_MONTH_REST_CHAT_MESSAGE).not.toMatch(/plan|pay|upgrade|\u20B9|price|trial|subscri/i);
    expect(AI_MONTH_REST_MESSAGE).not.toMatch(/plan|pay|upgrade|\u20B9|price|trial|subscri/i);
  });

  it('if the database step fails: logged, and today\u2019s in-memory count takes over', async () => {
    (db.$transaction as Fn).mockRejectedValue(new Error('column "coachLooks" does not exist'));
    expect(await takeMeter('m3', 'coach', 1, { daily: 5, monthly: null, periodStart: null })).toEqual({ allowed: null, via: 'memory' });
    expect(logError).toHaveBeenCalled();
    const ent = { coach: { daily: 1, monthly: null }, period: null };
    expect(await takeCoachLook('m3', ent)).toEqual({ allowed: true });
    expect(await takeCoachLook('m3', ent)).toEqual({ allowed: false, reason: 'daily' });
    const voiceEnt = { voiceChars: { daily: 100, monthly: null }, period: null };
    const hold = await reserveVoice('m3', 80, voiceEnt);
    expect(hold).toEqual({ allowed: true, via: 'memory' });
    expect(await reserveVoice('m3', 30, voiceEnt)).toMatchObject({ allowed: false });
    await refundVoice('m3', 80, hold.via);
    expect(await reserveVoice('m3', 30, voiceEnt)).toMatchObject({ allowed: true });
  });

  it('giving back never goes below zero', async () => {
    setUsage('m4', 0, { voiceChars: 50 });
    expect(await giveBackMeter('m4', 'voiceChars', 80)).toBe(true);
    expect(usageToday('m4')?.voiceChars).toBe(0);
    expect(await giveBackMeter('m5', 'voiceChars', 10)).toBe(true);   // no row: nothing to do
  });

  it('loadFamily settles a family of none into nothing (no parent)', async () => {
    process.env.PAYMENTS_PROVIDER = 'test';
    expect(await loadFamily('ghost')).toBeNull();
  });
});
