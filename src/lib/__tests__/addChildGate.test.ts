import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// The add-a-child gate (src/lib/billing/addChild.ts) and where it is wired:
// POST /api/parent/children asks it only when payments are on. With payments
// off (the default) adding a child works exactly as before. No database:
// prisma, the parent session and the rate limiter are mocked.

const db = vi.hoisted(() => ({
  parent: { findUnique: vi.fn() },
  student: { count: vi.fn(), create: vi.fn() },
}));
vi.mock('@/lib/db', () => ({ prisma: db }));
vi.mock('@/lib/logger', () => ({ logError: vi.fn() }));
vi.mock('@/lib/auth', () => ({ authOptions: {} }));
vi.mock('@/lib/parent/unlock', () => ({
  requireParentUnlock: vi.fn().mockResolvedValue(null),
  isParentUnlocked: vi.fn().mockResolvedValue(true),
}));
vi.mock('next-auth', () => ({ getServerSession: async () => ({ user: { id: 'parent-1' } }) }));
vi.mock('@/lib/rateLimit', async (orig) => ({
  ...(await orig<typeof import('@/lib/rateLimit')>()),
  checkRateLimit: () => true,
}));
// The family's plan: the real loader (payments off) unless a test sets one.
const familyPlan = vi.hoisted(() => ({ current: null as null | import('@/lib/billing/entitlements').Entitlements }));
vi.mock('@/lib/billing/loadEntitlements', async (orig) => {
  const real = await orig<typeof import('@/lib/billing/loadEntitlements')>();
  return {
    ...real,
    entitlementsForFamily: async (parentId: string, n: number) =>
      familyPlan.current ?? real.entitlementsForFamily(parentId, n),
  };
});

import { ADD_CHILD_BLOCKED_CODE, canAddChild } from '@/lib/billing/addChild';
import { AI_HELP_KINDS, entitlementsFor, type CapCeilings, type SubscriptionStatus } from '@/lib/billing/entitlements';
import type { PlanKey } from '@/lib/billing/plans';
import { POST as addChild } from '@/app/api/parent/children/route';
import { blockFromReply } from '@/app/(app)/parent/add-child/AddChildBlocked';

const CEILINGS: CapCeilings = {
  chatDaily: 30, coachDaily: 20, voiceCharsDaily: 72_000, voiceCallsDaily: 300, listenTurnsDaily: 120,
  helpDaily: Object.fromEntries(AI_HELP_KINDS.map((k) => [k, 40])) as CapCeilings['helpDaily'],
};
const plan = (planKey: PlanKey | null, status: SubscriptionStatus, children: number, extra = 0) =>
  entitlementsFor({ payments: 'on', planKey, status, activeChildren: children, extraChildren: extra }, CEILINGS);
const off = (children: number) => entitlementsFor({ payments: 'off', activeChildren: children }, CEILINGS);

/** Words a grown-up should never read here: it is a kind note, not a fault. */
const HARSH = /\b(wrong|incorrect|fail(ed)?|error|denied|forbidden|not allowed)\b/i;

describe('canAddChild', () => {
  it('payments off: any number up to 5 is fine, as today', () => {
    for (let n = 0; n < 5; n++) expect(canAddChild(off(n), n)).toEqual({ allowed: true });
    const six = canAddChild(off(5), 5);
    expect(six.allowed).toBe(false);
    if (!six.allowed) expect(six.block.reason).toBe('account_full');
  });

  it('a free place: allowed, no payment', () => {
    expect(canAddChild(plan('family', 'active', 1), 1)).toEqual({ allowed: true });
    expect(canAddChild(plan('family_plus', 'active', 2), 2)).toEqual({ allowed: true });
    expect(canAddChild(plan(null, 'none', 0), 0)).toEqual({ allowed: true });
    expect(canAddChild(plan(null, 'trialing', 1), 1)).toEqual({ allowed: true });
  });

  it('Free full: offers Family and Family Plus (Solo has room for one child only)', () => {
    const d = canAddChild(plan(null, 'none', 1), 1);
    expect(d.allowed).toBe(false);
    if (d.allowed) return;
    expect(d.block.reason).toBe('plan_full');
    expect(d.block.upgradeTo).toEqual(['family', 'family_plus']);
    expect(d.block.title).toBe('Your Free plan has room for 1 child');
    expect(d.block.line).toContain('move to Family or Family Plus');
  });

  it('Solo full: a bigger plan; Family full: Family Plus', () => {
    const solo = canAddChild(plan('solo', 'active', 1), 1);
    const family = canAddChild(plan('family', 'active', 2), 2);
    expect(solo.allowed || family.allowed).toBe(false);
    if (!solo.allowed) expect(solo.block.upgradeTo).toEqual(['family', 'family_plus']);
    if (!family.allowed) {
      expect(family.block.upgradeTo).toEqual(['family_plus']);
      expect(family.block.title).toBe('Your Family plan has room for 2 children');
    }
  });

  it('the trial full at 2: choose a plan with room for 3', () => {
    const d = canAddChild(plan(null, 'trialing', 2), 2);
    expect(d.allowed).toBe(false);
    if (d.allowed) return;
    expect(d.block.reason).toBe('trial_full');
    expect(d.block.title).toBe('The free trial has room for 2 children');
    expect(d.block.upgradeTo).toEqual(['family_plus']);
  });

  it('Family Plus full with a place still to buy: an extra place, with its price from the catalogue', () => {
    const d = canAddChild(plan('family_plus', 'active', 3), 3);
    expect(d.allowed).toBe(false);
    if (d.allowed) return;
    expect(d.block.reason).toBe('extra_place');
    expect(d.block.extraPlacePaise).toBe(84_900);
    expect(d.block.line).toContain('\u20B9849 a month');
    expect(canAddChild(plan('family_plus', 'active', 3, 1), 3)).toEqual({ allowed: true });
  });

  it('five children is the most on any plan', () => {
    const d = canAddChild(plan('family_plus', 'active', 5, 2), 5);
    expect(d.allowed).toBe(false);
    if (!d.allowed) {
      expect(d.block.reason).toBe('account_full');
      expect(d.block.title).toBe('Your account has room for 5 children');
    }
  });

  it('a lapsed plan is Free: one child', () => {
    const d = canAddChild(plan('family', 'lapsed', 1), 1);
    expect(d.allowed).toBe(false);
  });

  it('every note is kind: no fault words, and it says the children\u2019s work stays', () => {
    const cases = [
      canAddChild(plan(null, 'none', 1), 1),
      canAddChild(plan('solo', 'active', 1), 1),
      canAddChild(plan('family', 'active', 2), 2),
      canAddChild(plan(null, 'trialing', 2), 2),
      canAddChild(plan('family_plus', 'active', 3), 3),
      canAddChild(plan('family_plus', 'active', 5, 2), 5),
    ];
    for (const d of cases) {
      expect(d.allowed).toBe(false);
      if (d.allowed) continue;
      expect(d.block.title).not.toMatch(HARSH);
      expect(d.block.line).not.toMatch(HARSH);
      if (d.block.reason !== 'account_full') expect(d.block.line).toContain('stays just as it is');
    }
  });
});

// ─── POST /api/parent/children ───────────────────────────────────────────────

describe('POST /api/parent/children and the gate', () => {
  const saved = { p: process.env.PAYMENTS_PROVIDER, v: process.env.VERCEL_ENV };
  afterEach(() => {
    familyPlan.current = null;
    if (saved.p === undefined) delete process.env.PAYMENTS_PROVIDER; else process.env.PAYMENTS_PROVIDER = saved.p;
    if (saved.v === undefined) delete process.env.VERCEL_ENV; else process.env.VERCEL_ENV = saved.v;
  });
  beforeEach(() => {
    vi.clearAllMocks();
    delete process.env.PAYMENTS_PROVIDER;
    delete process.env.VERCEL_ENV;
    db.parent.findUnique.mockResolvedValue({ email: 'priya@example.com', children: [] });
    db.student.create.mockImplementation(({ data }: { data: Record<string, unknown> }) => Promise.resolve({ id: 'kid-new', ...data }));
  });
  const add = () => addChild(new Request('http://x/api/parent/children', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ name: 'Kabir', grade: 4 }),
  }));

  it('payments off: a second child is added even if a plan would say no (the gate is not asked)', async () => {
    familyPlan.current = plan(null, 'none', 1);   // Free, full: ignored while payments are off
    db.student.count.mockResolvedValue(1);
    expect((await add()).status).toBe(201);
    expect(db.student.create).toHaveBeenCalledTimes(1);
  });

  it('payments off: the sixth child is refused exactly as today', async () => {
    db.student.count.mockResolvedValue(5);
    const res = await add();
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ error: 'Maximum 5 children per account.' });
    expect(db.student.create).not.toHaveBeenCalled();
  });

  it('payments on, today: the loader still answers "payments off", so nothing changes', async () => {
    process.env.PAYMENTS_PROVIDER = 'test';
    db.student.count.mockResolvedValue(3);
    expect((await add()).status).toBe(201);
  });

  it('payments on and the plan full: 402 with the kind note, and no child is made', async () => {
    process.env.PAYMENTS_PROVIDER = 'test';
    familyPlan.current = plan('solo', 'active', 1);
    db.student.count.mockResolvedValue(1);
    const res = await add();
    expect(res.status).toBe(402);
    const body = await res.json();
    expect(body.code).toBe(ADD_CHILD_BLOCKED_CODE);
    expect(body.block.upgradeTo).toEqual(['family', 'family_plus']);
    expect(blockFromReply(body)?.title).toBe('Your Solo plan has room for 1 child');
    expect(db.student.create).not.toHaveBeenCalled();
  });

  it('payments on with a free place: added as today', async () => {
    process.env.PAYMENTS_PROVIDER = 'test';
    familyPlan.current = plan('family', 'active', 1);
    db.student.count.mockResolvedValue(1);
    expect((await add()).status).toBe(201);
  });

  it('test mode in production is off: the gate is not asked', async () => {
    process.env.PAYMENTS_PROVIDER = 'test';
    process.env.VERCEL_ENV = 'production';
    familyPlan.current = plan('solo', 'active', 1);
    db.student.count.mockResolvedValue(1);
    expect((await add()).status).toBe(201);
  });
});

describe('blockFromReply (the Add a child page)', () => {
  it('reads the note only from a well-formed reply', () => {
    expect(blockFromReply(null)).toBeNull();
    expect(blockFromReply({ error: 'x' })).toBeNull();
    expect(blockFromReply({ block: { title: 1, line: 'a' } })).toBeNull();
    expect(blockFromReply({ block: { title: 'T', line: 'L' } })).toMatchObject({ title: 'T', line: 'L' });
  });
});
