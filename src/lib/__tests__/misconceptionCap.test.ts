import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const db = vi.hoisted(() => ({
  student: { findUnique: vi.fn() },
  question: { findUnique: vi.fn() },
}));
vi.mock('@/lib/db', () => ({ prisma: db }));
vi.mock('@/lib/logger', () => ({ logError: vi.fn() }));
const who = vi.fn();
vi.mock('@/lib/studentAuth', () => ({ getAuthenticatedStudentId: () => who() }));
vi.mock('@/lib/llm/client', () => ({ isLlmConfigured: () => true }));
const complete = vi.fn();
vi.mock('@/lib/llm/complete', () => ({ complete: (...a: unknown[]) => complete(...a) }));
vi.mock('@/lib/openTest', () => ({ isQuestionInOpenTest: async () => false }));
// The cache as it behaves on a miss: generate, and null if generating throws.
const cachedHit = vi.fn<() => boolean>(() => false);
vi.mock('@/lib/llm/cache', () => ({
  getOrCreateExplanation: async (args: { generate: () => Promise<{ content: string }> }) => {
    if (cachedHit()) return { content: 'Check how many equal parts there are.', cached: true };
    try {
      const out = await args.generate();
      return { content: out.content, cached: false };
    } catch {
      return null;
    }
  },
}));

import { DEFAULT_AI_HELP_DAILY_CAP, aiHelpDailyCap } from '@/lib/llm/dailyCaps';
import { takeAiHelpUse } from '@/lib/llm/aiHelpCap';
import { entitlementsFor } from '@/lib/billing/entitlements';
import { readCapCeilings } from '@/lib/billing/loadEntitlements';

/** The child's entitlements with payments off: today's env caps. */
const today = () => entitlementsFor({ payments: 'off' }, readCapCeilings());
import { POST as misconception } from '@/app/api/ai/misconception/route';

const ENV = ['AI_MISCONCEPTION_DAILY_CAP', 'AI_HOME_NARRATION_DAILY_CAP'];
const saved = Object.fromEntries(ENV.map((k) => [k, process.env[k]]));
afterEach(() => {
  for (const k of ENV) {
    if (saved[k] === undefined) delete process.env[k];
    else process.env[k] = saved[k];
  }
});

let kid = 0;
beforeEach(() => {
  vi.clearAllMocks();
  cachedHit.mockReturnValue(false);
  kid += 1;
  who.mockResolvedValue(`kid-nudge-${kid}`);
  db.student.findUnique.mockResolvedValue({ grade: 5 });
  db.question.findUnique.mockResolvedValue({
    questionText: 'What is 1/2 + 1/4?',
    option1: '2/6', option2: '3/4', option3: '1/6', option4: '2/4',
    correctAnswer: 'B',
    misconceptionA: 'You may have added the tops and the bottoms separately.',
    misconceptionB: '', misconceptionC: '', misconceptionD: '',
  });
  complete.mockResolvedValue({ text: 'Look at the bottom numbers first: are the parts the same size?' });
});

function post(body: unknown) {
  return new Request('http://x', { method: 'POST', body: JSON.stringify(body) });
}

describe('the daily cap on the common-mistake nudge and Home narration', () => {
  it('defaults to 40 a day each, and follows its env setting', () => {
    for (const k of ENV) delete process.env[k];
    expect(aiHelpDailyCap('misconception')).toBe(DEFAULT_AI_HELP_DAILY_CAP);
    expect(aiHelpDailyCap('home-narration')).toBe(40);
    process.env.AI_MISCONCEPTION_DAILY_CAP = '3';
    process.env.AI_HOME_NARRATION_DAILY_CAP = '2';
    expect(aiHelpDailyCap('misconception')).toBe(3);
    expect(aiHelpDailyCap('home-narration')).toBe(2);
  });

  it('counts Home narration per child and per India-time day', () => {
    process.env.AI_HOME_NARRATION_DAILY_CAP = '1';
    const day = Date.parse('2026-12-31T12:00:00Z');
    expect(takeAiHelpUse('home-narration', 'kid-h', today(), day)).toBe(true);
    expect(takeAiHelpUse('home-narration', 'kid-h', today(), day)).toBe(false);
    expect(takeAiHelpUse('home-narration', 'kid-h', today(), Date.parse('2026-12-31T18:31:00Z'))).toBe(true);
  });

  it('at the cap the nudge route gives { nudge: null } (the verified note shows), never an error', async () => {
    process.env.AI_MISCONCEPTION_DAILY_CAP = '1';
    const body = { questionId: 'q1', selected: 'A' };
    const first = await (await misconception(post(body))).json();
    expect(first.nudge).toContain('bottom numbers');
    const capped = await misconception(post(body));
    expect(capped.status).toBe(200);
    expect(await capped.json()).toEqual({ nudge: null });
    expect(complete).toHaveBeenCalledTimes(1);
  });

  it('a nudge already in the cache is not counted', async () => {
    process.env.AI_MISCONCEPTION_DAILY_CAP = '1';
    cachedHit.mockReturnValue(true);
    const body = { questionId: 'q1', selected: 'A' };
    await misconception(post(body));
    await misconception(post(body));
    cachedHit.mockReturnValue(false);
    const fresh = await (await misconception(post(body))).json();
    expect(fresh.nudge).toContain('bottom numbers');
    expect(complete).toHaveBeenCalledTimes(1);
  });
});
