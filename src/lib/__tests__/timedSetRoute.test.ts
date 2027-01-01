import { beforeEach, describe, expect, it, vi } from 'vitest';

// Starting a timed set through POST /api/mock-tests (type `timed`, `topic`): one topic of
// the child's own grade, only where it offers a whole set; anything unexpected is refused
// with a kind line and nothing is created. No database: prisma and the helpers are mocked.

const findMany = vi.fn();
const findUnique = vi.fn();
const create = vi.fn();
vi.mock('@/lib/db', () => ({
  prisma: {
    mockTest: { findMany: (...a: unknown[]) => findMany(...a), updateMany: vi.fn() },
    student: { findUnique: (...a: unknown[]) => findUnique(...a) },
    mockTestResponse: { count: vi.fn() },
    $transaction: async (fn: (tx: unknown) => unknown) =>
      fn({
        mockTest: {
          findFirst: async () => null,
          create: async (args: unknown) => {
            create(args);
            return { id: 'test-new' };
          },
        },
      }),
  },
}));
const generateMockPaper = vi.fn();
vi.mock('@/lib/mockTest', () => ({
  listPastPapers: vi.fn(async () => []),
  generateMockPaper: (...a: unknown[]) => generateMockPaper(...a),
  completeMockTest: vi.fn(),
  isPastAnswerDeadline: () => false,
  MOCK_TEST_XP_PER_CORRECT: 15,
}));
const timedSetOfferFor = vi.fn();
const generateTimedSet = vi.fn();
vi.mock('@/lib/timedSetPaper', () => ({
  timedSetOfferFor: (...a: unknown[]) => timedSetOfferFor(...a),
  generateTimedSet: (...a: unknown[]) => generateTimedSet(...a),
}));
vi.mock('@/lib/leaderboard', () => ({ addWeeklyXP: vi.fn() }));
vi.mock('@/lib/logger', () => ({ logError: vi.fn() }));
vi.mock('@/lib/studentAuth', () => ({ getAuthenticatedStudentId: async () => 'student-1' }));
vi.mock('@/lib/rateLimit', () => ({ checkRateLimit: () => true }));

import { POST } from '@/app/api/mock-tests/route';
import { TIMED_SET_OTHER_GRADE, TIMED_SET_UNAVAILABLE } from '../timedSet';

const TEN = Array.from({ length: 10 }, (_, i) => ({ id: `q${i}` }));

function post(body: unknown): Promise<Response> {
  return POST(new Request('http://localhost/api/mock-tests', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  }));
}

beforeEach(() => {
  findMany.mockReset().mockResolvedValue([]);
  findUnique.mockReset().mockResolvedValue({ id: 'student-1', grade: 5 });
  create.mockReset();
  generateMockPaper.mockReset();
  timedSetOfferFor.mockReset().mockResolvedValue({ nodeId: 'gr5_equations', questions: 10, minutes: 15 });
  generateTimedSet.mockReset().mockResolvedValue({ questions: TEN, timeLimitMs: 900_000, totalQuestions: 10 });
});

describe('POST /api/mock-tests — a timed set', () => {
  it('starts a timed set of ten on the topic, with the exam-pace time', async () => {
    const res = await post({ type: 'timed', topic: 'gr5_equations' });
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ testId: 'test-new', resumed: false });
    expect(generateTimedSet).toHaveBeenCalledWith('student-1', expect.objectContaining({ id: 'gr5_equations' }));
    expect(generateMockPaper).not.toHaveBeenCalled();
    const data = create.mock.calls[0][0].data;
    expect(data.type).toBe('timed');
    expect(data.totalQuestions).toBe(10);
    expect(data.timeLimitMs).toBe(900_000);
    expect(data.responses.createMany.data.map((r: { questionId: string }) => r.questionId)).toEqual(TEN.map((q) => q.id));
  });

  it('refuses a timed set with no topic, an unknown or extra-practice topic, or a year', async () => {
    for (const body of [
      { type: 'timed' },
      { type: 'timed', topic: 'nope' },
      { type: 'timed', topic: 'gr5_mixed' },
      { type: 'timed', topic: 'gr5_equations', year: 2019 },
    ]) {
      const res = await post(body);
      expect(res.status, JSON.stringify(body)).toBe(400);
      expect((await res.json()).error).toBe(TIMED_SET_UNAVAILABLE);
    }
    expect(create).not.toHaveBeenCalled();
  });

  it('refuses a topic that is not a string', async () => {
    const res = await post({ type: 'timed', topic: 7 });
    expect(res.status).toBe(400);
    expect(create).not.toHaveBeenCalled();
  });

  it('refuses a topic on any other kind of test', async () => {
    const res = await post({ type: 'quick', topic: 'gr5_equations' });
    expect(res.status).toBe(400);
    expect(create).not.toHaveBeenCalled();
    expect(generateMockPaper).not.toHaveBeenCalled();
  });

  it('refuses a topic of another grade, kindly', async () => {
    findUnique.mockResolvedValue({ id: 'student-1', grade: 4 });
    const res = await post({ type: 'timed', topic: 'gr5_equations' });
    expect(res.status).toBe(400);
    expect((await res.json()).error).toBe(TIMED_SET_OTHER_GRADE);
    expect(create).not.toHaveBeenCalled();
  });

  it('refuses a topic that cannot fill a whole set, before any open test is closed', async () => {
    timedSetOfferFor.mockResolvedValue(null);
    const res = await post({ type: 'timed', topic: 'gr5_equations', replace: true });
    expect(res.status).toBe(400);
    expect((await res.json()).error).toBe(TIMED_SET_UNAVAILABLE);
    expect(findMany).not.toHaveBeenCalled();
    expect(create).not.toHaveBeenCalled();
  });

  it('never creates a short set', async () => {
    generateTimedSet.mockResolvedValue({ questions: TEN.slice(0, 9), timeLimitMs: 900_000, totalQuestions: 9 });
    const res = await post({ type: 'timed', topic: 'gr5_equations' });
    expect(res.status).toBe(400);
    expect(create).not.toHaveBeenCalled();
  });

  it('hands back a test already open instead of starting a set', async () => {
    findMany.mockResolvedValue([{ id: 'open-1', type: 'quick', startedAt: new Date(), timeLimitMs: 1_200_000, totalQuestions: 15 }]);
    const res = await post({ type: 'timed', topic: 'gr5_equations' });
    expect(await res.json()).toEqual({ testId: 'open-1', resumed: true, type: 'quick' });
    expect(create).not.toHaveBeenCalled();
  });

  it('never says Wrong, Incorrect, Failed or Error to the child', () => {
    for (const line of [TIMED_SET_UNAVAILABLE, TIMED_SET_OTHER_GRADE]) {
      expect(line).not.toMatch(/wrong|incorrect|fail|error|past paper/i);
    }
  });
});
