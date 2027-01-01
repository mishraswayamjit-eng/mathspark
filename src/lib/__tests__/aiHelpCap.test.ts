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
const streamCompletion = vi.fn();
const complete = vi.fn();
vi.mock('@/lib/llm/complete', () => ({
  streamCompletion: (...a: unknown[]) => streamCompletion(...a),
  complete: (...a: unknown[]) => complete(...a),
}));
vi.mock('@/lib/openTest', () => ({ isQuestionInOpenTest: async () => false }));
vi.mock('@/lib/lessonData', () => ({
  findLesson: () => ({
    topic: { topic: 'Fractions', gradeRange: [4] },
    lesson: { title: 'Halves', intro: 'Two equal parts.' },
  }),
}));

import { takeAiHelpUse } from '@/lib/llm/aiHelpCap';
import { entitlementsFor } from '@/lib/billing/entitlements';
import { readCapCeilings } from '@/lib/billing/loadEntitlements';

/** The child's entitlements with payments off: today's env caps. */
const today = () => entitlementsFor({ payments: 'off' }, readCapCeilings());
import { DEFAULT_AI_HELP_DAILY_CAP, aiHelpDailyCap } from '@/lib/llm/dailyCaps';
import { POST as stuckCoach } from '@/app/api/ai/stuck-coach/route';
import { POST as reexplain } from '@/app/api/ai/lesson-reexplain/route';
import { POST as narrative } from '@/app/api/ai/session-narrative/route';

const ENV = ['AI_STUCK_COACH_DAILY_CAP', 'AI_LESSON_REEXPLAIN_DAILY_CAP', 'AI_SESSION_NARRATIVE_DAILY_CAP'];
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
  kid += 1;
  who.mockResolvedValue(`kid-cap-${kid}`);
  db.student.findUnique.mockResolvedValue({ grade: 5, name: 'Asha' });
  db.question.findUnique.mockResolvedValue({ questionText: '1/2 + 1/2?', stepByStep: '[]' });
  streamCompletion.mockReturnValue(new ReadableStream({ start(c) { c.enqueue(new TextEncoder().encode('Nudge')); c.close(); } }));
  complete.mockResolvedValue({ text: 'Well done, Asha!' });
});

describe('the daily cap on the smaller AI helpers', () => {
  it('defaults to 40 a day each, and follows its env setting', () => {
    for (const k of ENV) delete process.env[k];
    expect(DEFAULT_AI_HELP_DAILY_CAP).toBe(40);
    expect(aiHelpDailyCap('stuck-coach')).toBe(40);
    expect(aiHelpDailyCap('lesson-reexplain')).toBe(40);
    expect(aiHelpDailyCap('session-narrative')).toBe(40);
    process.env.AI_LESSON_REEXPLAIN_DAILY_CAP = '7';
    expect(aiHelpDailyCap('lesson-reexplain')).toBe(7);
    expect(aiHelpDailyCap('stuck-coach')).toBe(40);
  });

  it('counts per child, per helper and per India-time day', () => {
    process.env.AI_STUCK_COACH_DAILY_CAP = '2';
    const day = Date.parse('2026-12-31T12:00:00Z');
    expect(takeAiHelpUse('stuck-coach', 'kid-a', today(), day)).toBe(true);
    expect(takeAiHelpUse('stuck-coach', 'kid-a', today(), day)).toBe(true);
    expect(takeAiHelpUse('stuck-coach', 'kid-a', today(), day)).toBe(false);
    // Another child, and another helper, have their own counts.
    expect(takeAiHelpUse('stuck-coach', 'kid-b', today(), day)).toBe(true);
    expect(takeAiHelpUse('lesson-reexplain', 'kid-a', today(), day)).toBe(true);
    // Midnight in India (18:30 UTC) starts a new day.
    expect(takeAiHelpUse('stuck-coach', 'kid-a', today(), Date.parse('2026-12-31T18:31:00Z'))).toBe(true);
  });
});

function post(body: unknown) {
  return new Request('http://x', { method: 'POST', body: JSON.stringify(body) });
}

describe('at the cap, each route gives its kind static line, never an error', () => {
  it('stuck coach', async () => {
    process.env.AI_STUCK_COACH_DAILY_CAP = '1';
    const first = await stuckCoach(post({ questionId: 'q1' }));
    expect(await first.text()).toBe('Nudge');
    const capped = await stuckCoach(post({ questionId: 'q1' }));
    expect(capped.status).toBe(200);
    expect(await capped.text()).toContain('Try the hints below');
    expect(streamCompletion).toHaveBeenCalledTimes(1);
  });

  it('lesson re-explain', async () => {
    process.env.AI_LESSON_REEXPLAIN_DAILY_CAP = '1';
    const body = { topicSlug: 'fractions', levelId: 1, lessonId: 'l1' };
    await reexplain(post(body));
    const capped = await reexplain(post(body));
    expect(capped.status).toBe(200);
    expect(await capped.text()).toContain('Try reading the steps above once more');
    expect(streamCompletion).toHaveBeenCalledTimes(1);
  });

  it('session wrap-up', async () => {
    process.env.AI_SESSION_NARRATIVE_DAILY_CAP = '1';
    const body = { topicName: 'Fractions', results: [{ wasCorrect: true }] };
    expect(await (await narrative(post(body))).json()).toEqual({ narrative: 'Well done, Asha!' });
    const capped = await narrative(post(body));
    expect(capped.status).toBe(200);
    expect(await capped.json()).toEqual({ narrative: null });
    expect(complete).toHaveBeenCalledTimes(1);
  });
});
