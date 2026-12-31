import { beforeEach, describe, expect, it, vi } from 'vitest';

const db = vi.hoisted(() => ({
  mockTest: { findUnique: vi.fn() },
  mockTestResponse: { updateMany: vi.fn() },
  question: { findFirst: vi.fn() },
}));
vi.mock('@/lib/db', () => ({ prisma: db }));
vi.mock('@/lib/logger', () => ({ logError: vi.fn() }));
const who = vi.fn();
vi.mock('@/lib/studentAuth', () => ({ getAuthenticatedStudentId: () => who() }));

import { PATCH as saveResponse } from '@/app/api/mock-tests/[testId]/response/route';
import { POST as heartbeat } from '@/app/api/usage/heartbeat/route';
import { POST as previewCheck } from '@/app/api/questions/preview/check/route';

beforeEach(() => {
  vi.clearAllMocks();
  db.mockTest.findUnique.mockResolvedValue({
    status: 'in_progress', studentId: 'kid-r', startedAt: new Date(), timeLimitMs: 60 * 60_000,
  });
  db.mockTestResponse.updateMany.mockResolvedValue({ count: 1 });
});

describe('PATCH /api/mock-tests/[testId]/response', () => {
  it('saves 120 answers a minute, then asks the child to wait', async () => {
    who.mockResolvedValue('kid-r');
    const call = () => saveResponse(
      new Request('http://x', { method: 'PATCH', body: JSON.stringify({ questionNumber: 1, selectedAnswer: 'B' }) }),
      { params: { testId: 't1' } },
    );
    for (let i = 0; i < 120; i++) expect((await call()).status).toBe(204);
    expect((await call()).status).toBe(429);
  });
});

describe('POST /api/usage/heartbeat', () => {
  it('takes 30 beats a minute from one child, then refuses more', async () => {
    who.mockResolvedValue('kid-h');
    for (let i = 0; i < 30; i++) expect((await heartbeat()).status).toBe(200);
    expect((await heartbeat()).status).toBe(429);
  });
});

describe('POST /api/questions/preview/check', () => {
  const check = (body: string, ip: string) => previewCheck(new Request('http://x', {
    method: 'POST', headers: { 'x-forwarded-for': ip }, body,
  }));

  it('checks the body shape before looking anything up', async () => {
    expect((await check(JSON.stringify({ questionId: 7, selected: 'A' }), '10.9.0.1')).status).toBe(400);
    expect((await check(JSON.stringify({ questionId: 'q1' }), '10.9.0.2')).status).toBe(400);
    expect((await check('[1,2]', '10.9.0.3')).status).toBe(400);
    expect((await check('not json', '10.9.0.4')).status).toBe(400);
    expect(db.question.findFirst).not.toHaveBeenCalled();
  });

  it('still grades a well-formed preview answer', async () => {
    db.question.findFirst.mockResolvedValue({ correctAnswer: 'C' });
    const res = await check(JSON.stringify({ questionId: 'q1', selected: 'C' }), '10.9.0.5');
    expect(await res.json()).toEqual({ isCorrect: true, correctAnswer: 'C' });
  });
});
