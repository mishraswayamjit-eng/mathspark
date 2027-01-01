import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// Entitlements (src/lib/billing/entitlements.ts) and their server loader. The
// rule proved here: while payments are off (the default) every child gets
// exactly today's caps, read from the same env values as before, and the
// counters that use them behave as they did. No database: prisma is mocked.

const db = vi.hoisted(() => ({
  $transaction: vi.fn(),
  question: { findUnique: vi.fn() },
  student: { findUnique: vi.fn() },
}));
vi.mock('@/lib/db', () => ({ prisma: db }));
vi.mock('@/lib/logger', () => ({ logError: vi.fn() }));
const who = vi.fn();
vi.mock('@/lib/studentAuth', () => ({ getAuthenticatedStudentId: () => who() }));
vi.mock('@/lib/llm/client', () => ({ isLlmConfigured: () => true }));
vi.mock('@/lib/openTest', () => ({ isQuestionInOpenTest: async () => false }));

import {
  AI_HELP_KINDS,
  entitlementsFor,
  type CapCeilings,
  type SubscriptionStatus,
} from '@/lib/billing/entitlements';
import { entitlementsForFamily, entitlementsForStudent, readCapCeilings } from '@/lib/billing/loadEntitlements';
import { ACCOUNT_CHILD_LIMIT, LEVELS, PLANS } from '@/lib/billing/plans';
import {
  aiBoardCoachDailyCap,
  aiChatDailyCap,
  aiHelpDailyCap,
  DEFAULT_AI_BOARD_COACH_DAILY_CAP,
  DEFAULT_AI_CHAT_DAILY_CAP,
  DEFAULT_AI_HELP_DAILY_CAP,
} from '@/lib/llm/dailyCaps';
import {
  DEFAULT_VOICE_DAILY_CALLS,
  DEFAULT_VOICE_DAILY_CHARS,
  DEFAULT_VOICE_STT_DAILY_CAP,
  voiceDailyCalls,
  voiceDailyChars,
  voiceSttDailyCap,
} from '@/lib/speech/voiceBudget';
import { checkAndIncrementUsage } from '@/lib/llm/usage';
import { POST as boardCoach } from '@/app/api/coach/board/route';

const ENV = [
  'AI_CHAT_DAILY_CAP', 'AI_BOARD_COACH_DAILY_CAP',
  'AI_VOICE_DAILY_CHARS', 'AI_VOICE_DAILY_CALLS', 'AI_VOICE_STT_DAILY_CAP',
  'AI_STUCK_COACH_DAILY_CAP', 'AI_LESSON_REEXPLAIN_DAILY_CAP', 'AI_SESSION_NARRATIVE_DAILY_CAP',
  'AI_MISCONCEPTION_DAILY_CAP', 'AI_HOME_NARRATION_DAILY_CAP',
  'PAYMENTS_PROVIDER', 'VERCEL_ENV', 'AI_BOARD_COACH',
];
const saved = Object.fromEntries(ENV.map((k) => [k, process.env[k]]));
afterEach(() => {
  for (const k of ENV) {
    if (saved[k] === undefined) delete process.env[k];
    else process.env[k] = saved[k];
  }
});
beforeEach(() => {
  vi.clearAllMocks();
  for (const k of ENV) delete process.env[k];
});

/** A generous set of env ceilings, so a plan's own values show through. */
const WIDE: CapCeilings = {
  chatDaily: 1000, coachDaily: 1000, voiceCharsDaily: 1_000_000, voiceCallsDaily: 300, listenTurnsDaily: 1000,
  helpDaily: Object.fromEntries(AI_HELP_KINDS.map((k) => [k, 1000])) as CapCeilings['helpDaily'],
};

// ─── Payments off: today's caps, exactly ─────────────────────────────────────

describe('payments off (the default): every child gets today\u2019s caps', () => {
  it('with no env set: the defaults of today, no monthly allowances, up to 5 children', async () => {
    const ent = await entitlementsForStudent('kid-1');
    expect(ent.source).toBe('payments_off');
    expect(ent.planKey).toBeNull();
    expect(ent.childActive).toBe(true);
    expect(ent.chat).toEqual({ daily: DEFAULT_AI_CHAT_DAILY_CAP, monthly: null });
    expect(ent.coach).toEqual({ daily: DEFAULT_AI_BOARD_COACH_DAILY_CAP, monthly: null });
    expect(ent.voiceChars).toEqual({ daily: DEFAULT_VOICE_DAILY_CHARS, monthly: null });
    expect(ent.voiceCalls).toEqual({ daily: DEFAULT_VOICE_DAILY_CALLS });
    expect(ent.listenTurns).toEqual({ daily: DEFAULT_VOICE_STT_DAILY_CAP, monthly: null });
    for (const k of AI_HELP_KINDS) expect(ent.help.daily[k]).toBe(DEFAULT_AI_HELP_DAILY_CAP);
    expect(ent.help.monthly).toBeNull();
    expect(ent.practiceDailyQuestions).toBeNull();
    expect(ent.mockTestsPerMonth).toBeNull();
    expect(ent.allGrades).toBe(true);
    expect(ent.children.limit).toBe(ACCOUNT_CHILD_LIMIT);
    // The figures of today, written out, so a change to a default shows here too.
    expect([ent.chat.daily, ent.coach.daily, ent.voiceChars.daily, ent.voiceCalls.daily, ent.listenTurns.daily])
      .toEqual([30, 20, 72_000, 300, 120]);
  });

  it('every cap follows its env value exactly as the old readers do (0 still means none)', async () => {
    process.env.AI_CHAT_DAILY_CAP = '7';
    process.env.AI_BOARD_COACH_DAILY_CAP = '0';
    process.env.AI_VOICE_DAILY_CHARS = '50,000';
    process.env.AI_VOICE_DAILY_CALLS = '9';
    process.env.AI_VOICE_STT_DAILY_CAP = 'lots';   // not a number: the default
    process.env.AI_STUCK_COACH_DAILY_CAP = '2';
    process.env.AI_HOME_NARRATION_DAILY_CAP = '999999';   // held at the top a cap may have
    const ent = await entitlementsForStudent('kid-2');
    expect(ent.chat.daily).toBe(aiChatDailyCap());
    expect(ent.chat.daily).toBe(7);
    expect(ent.coach.daily).toBe(aiBoardCoachDailyCap());
    expect(ent.coach.daily).toBe(0);
    expect(ent.voiceChars.daily).toBe(voiceDailyChars());
    expect(ent.voiceChars.daily).toBe(50_000);
    expect(ent.voiceCalls.daily).toBe(voiceDailyCalls());
    expect(ent.listenTurns.daily).toBe(voiceSttDailyCap());
    expect(ent.listenTurns.daily).toBe(DEFAULT_VOICE_STT_DAILY_CAP);
    for (const k of AI_HELP_KINDS) expect(ent.help.daily[k]).toBe(aiHelpDailyCap(k));
    expect(ent.help.daily['stuck-coach']).toBe(2);
    expect(ent.help.daily['home-narration']).toBe(1000);
  });

  it('the loader answers "payments off", with no database query, whenever payments are off', async () => {
    // Unset, `none`, a typing slip, and `test` in production all mean off.
    // (With payments on the loader reads the family's plan: billingPhase2.test.ts.)
    const offs: Array<[string | undefined, string | undefined]> = [
      [undefined, undefined], ['none', undefined], ['nonsense', undefined], ['', undefined], ['test', 'production'],
    ];
    for (const [value, vercelEnv] of offs) {
      if (value === undefined) delete process.env.PAYMENTS_PROVIDER;
      else process.env.PAYMENTS_PROVIDER = value;
      if (vercelEnv === undefined) delete process.env.VERCEL_ENV;
      else process.env.VERCEL_ENV = vercelEnv;
      const kid = await entitlementsForStudent('kid-3');
      const family = await entitlementsForFamily('parent-1', 2);
      expect(kid.source).toBe('payments_off');
      expect(kid.period).toBeNull();
      expect(family.source).toBe('payments_off');
      expect(family.children).toMatchObject({ limit: ACCOUNT_CHILD_LIMIT, active: 2, slotsLeft: 3 });
    }
    expect(db.student.findUnique).not.toHaveBeenCalled();
    expect(db.$transaction).not.toHaveBeenCalled();
  });

  it('is the same as entitlementsFor({ payments: "off" }) on the env ceilings', async () => {
    process.env.AI_CHAT_DAILY_CAP = '12';
    expect(await entitlementsForStudent('kid-4')).toEqual(entitlementsFor({ payments: 'off' }, readCapCeilings()));
  });
});

// ─── Plans and states ────────────────────────────────────────────────────────

describe('entitlementsFor with a plan', () => {
  const on = (planKey: 'free' | 'solo' | 'family' | 'family_plus' | null, status: SubscriptionStatus, activeChildren = 1, extra = 0) =>
    entitlementsFor({ payments: 'on', planKey, status, activeChildren, extraChildren: extra }, WIDE);

  it('an active plan gets its level and its children', () => {
    for (const key of ['solo', 'family', 'family_plus'] as const) {
      const ent = on(key, 'active');
      const level = LEVELS[PLANS[key].level];
      expect(ent.source).toBe('plan');
      expect(ent.planKey).toBe(key);
      expect(ent.childActive).toBe(true);
      expect(ent.chat).toEqual(level.chat);
      expect(ent.coach).toEqual(level.coach);
      expect(ent.voiceChars).toEqual(level.voiceChars);
      expect(ent.listenTurns).toEqual(level.listenTurns);
      expect(ent.help.monthly).toBe(level.help.monthly);
      for (const k of AI_HELP_KINDS) expect(ent.help.daily[k]).toBe(level.help.daily);
      expect(ent.practiceDailyQuestions).toBe(level.practiceDailyQuestions);
      expect(ent.allGrades).toBe(true);
      expect(ent.children.limit).toBe(PLANS[key].childCap);
    }
  });

  it('past due, grace and cancelled keep full access to the plan', () => {
    for (const status of ['past_due', 'grace', 'cancelled'] as const) {
      expect(on('family', status).planKey).toBe('family');
      expect(on('family', status).chat).toEqual(LEVELS.standard.chat);
    }
  });

  it('lapsed, none, or no plan at all: Free (Taste), one child', () => {
    for (const [key, status] of [['family_plus', 'lapsed'], ['solo', 'none'], [null, 'none'], [null, 'active']] as const) {
      const ent = on(key, status);
      expect(ent.planKey).toBe('free');
      expect(ent.chat).toEqual(LEVELS.taste.chat);
      expect(ent.voiceChars).toEqual({ daily: 0, monthly: 0 });
      expect(ent.practiceDailyQuestions).toBe(20);
      expect(ent.mockTestsPerMonth).toBe(1);
      expect(ent.allGrades).toBe(false);
      expect(ent.children.limit).toBe(1);
    }
  });

  it('the trial: the Family plan\u2019s children and daily caps, 7 of 30 days of its monthly allowances', () => {
    const ent = on(null, 'trialing', 1);
    expect(ent.planKey).toBe('family');
    expect(ent.status).toBe('trialing');
    expect(ent.children.limit).toBe(2);
    expect(ent.chat).toEqual({ daily: 15, monthly: 35 });        // 150 × 7/30
    expect(ent.coach).toEqual({ daily: 10, monthly: 23 });       // 100 × 7/30, rounded down
    expect(ent.voiceChars).toEqual({ daily: 6_000, monthly: 9_333 });
    expect(ent.listenTurns).toEqual({ daily: 40, monthly: null });
    expect(ent.help.monthly).toBe(35);
  });

  it('extra places add to Family Plus only, up to its most, never past the account limit', () => {
    expect(on('family_plus', 'active', 3, 1).children).toMatchObject({ limit: 4, extra: 1, extraMax: 2 });
    expect(on('family_plus', 'active', 3, 9).children).toMatchObject({ limit: 5, extra: 2 });
    expect(on('family', 'active', 2, 2).children).toMatchObject({ limit: 2, extra: 0, extraMax: 0 });
  });

  it('counts the family\u2019s children: places left, never below zero', () => {
    expect(on('family', 'active', 1).children).toMatchObject({ active: 1, slotsLeft: 1 });
    expect(on('family', 'active', 2).children.slotsLeft).toBe(0);
    expect(on('family', 'active', 4).children.slotsLeft).toBe(0);
  });

  it('a paused child rests: nothing new starts, every meter is 0', () => {
    const ent = entitlementsFor({ payments: 'on', planKey: 'family', status: 'active', activeChildren: 2, childPaused: true }, WIDE);
    expect(ent.childActive).toBe(false);
    expect(ent.chat).toEqual({ daily: 0, monthly: 0 });
    expect(ent.coach.daily).toBe(0);
    expect(ent.voiceChars.daily).toBe(0);
    expect(ent.listenTurns.daily).toBe(0);
    for (const k of AI_HELP_KINDS) expect(ent.help.daily[k]).toBe(0);
    expect(ent.practiceDailyQuestions).toBe(0);
    expect(ent.mockTestsPerMonth).toBe(0);
    expect(ent.children.limit).toBe(2);
  });

  it('the env values are ceilings: a plan never goes above them, and 0 turns a feature off for all', () => {
    const tight: CapCeilings = { ...WIDE, chatDaily: 12, coachDaily: 0, voiceCharsDaily: 1_000, helpDaily: { ...WIDE.helpDaily, 'stuck-coach': 4 } };
    const ent = entitlementsFor({ payments: 'on', planKey: 'family_plus', status: 'active', activeChildren: 1 }, tight);
    expect(ent.chat.daily).toBe(12);          // Plus would be 20
    expect(ent.coach.daily).toBe(0);
    expect(ent.voiceChars.daily).toBe(1_000);
    expect(ent.help.daily['stuck-coach']).toBe(4);
    expect(ent.help.daily['lesson-reexplain']).toBe(LEVELS.plus.help.daily);
    // A plan below the ceiling keeps its own value.
    expect(entitlementsFor({ payments: 'on', planKey: 'solo', status: 'active', activeChildren: 1 }, tight).chat.daily).toBe(12);
    expect(entitlementsFor({ payments: 'on', planKey: null, status: 'none', activeChildren: 1 }, tight).chat.daily).toBe(3);
  });
});

// ─── The counters still behave as today ──────────────────────────────────────

describe('Sparky chat: the daily limit is unchanged while payments are off', () => {
  /** The limit the chat counter used, read from the condition of its guarded update. */
  async function chatLimitUsed(): Promise<number> {
    const updateMany = vi.fn().mockResolvedValue({ count: 1 });
    const tx = {
      student: {
        findUnique: vi.fn()
          .mockResolvedValueOnce({ lastActiveDate: new Date(), subscription: null })
          .mockResolvedValueOnce({ aiChatMessagesUsedToday: 1 }),
        updateMany,
      },
      usageLog: { upsert: vi.fn() },
    };
    db.$transaction.mockImplementation((fn: (t: typeof tx) => unknown) => fn(tx));
    const res = await checkAndIncrementUsage('kid-chat', 'chat');
    expect(res.allowed).toBe(true);
    return updateMany.mock.calls[0][0].where.aiChatMessagesUsedToday.lt;
  }

  it('is AI_CHAT_DAILY_CAP (default 30), under the old ceiling of 100', async () => {
    expect(await chatLimitUsed()).toBe(30);
    process.env.AI_CHAT_DAILY_CAP = '7';
    expect(await chatLimitUsed()).toBe(7);
    process.env.AI_CHAT_DAILY_CAP = '500';
    expect(await chatLimitUsed()).toBe(100);
  });

  it('a cap of 0 refuses before anything is counted', async () => {
    process.env.AI_CHAT_DAILY_CAP = '0';
    const tx = { student: { findUnique: vi.fn().mockResolvedValue({ lastActiveDate: null, subscription: null }), updateMany: vi.fn() } };
    db.$transaction.mockImplementation((fn: (t: typeof tx) => unknown) => fn(tx));
    expect(await checkAndIncrementUsage('kid-chat', 'chat')).toEqual({ allowed: false, remaining: 0, reason: 'daily' });
    expect(tx.student.updateMany).not.toHaveBeenCalled();
  });
});

describe('the board coach: the daily cap is unchanged while payments are off', () => {
  let n = 0;
  function look(): Request {
    return new Request('http://x/api/coach/board', {
      method: 'POST',
      body: JSON.stringify({ questionId: 'q1', image: '/9j/' + 'A'.repeat(400) }),
    });
  }
  beforeEach(() => {
    n += 1;
    who.mockResolvedValue(`kid-coach-${n}`);
    db.question.findUnique.mockResolvedValue(null);   // past the cap check, the route stops at "not found"
    db.student.findUnique.mockResolvedValue({ grade: 5 });
  });

  it('follows AI_BOARD_COACH_DAILY_CAP: looks go ahead up to it, then the kind rest line', async () => {
    process.env.AI_BOARD_COACH_DAILY_CAP = '2';
    expect((await boardCoach(look())).status).toBe(404);
    expect((await boardCoach(look())).status).toBe(404);
    const capped = await boardCoach(look());
    expect(capped.status).toBe(200);
    expect(await capped.json()).toMatchObject({ capped: true });
  });

  it('a cap of 0 means no looks today', async () => {
    process.env.AI_BOARD_COACH_DAILY_CAP = '0';
    const res = await boardCoach(look());
    expect(await res.json()).toMatchObject({ capped: true });
    expect(db.question.findUnique).not.toHaveBeenCalled();
  });
});
