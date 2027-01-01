// GET /api/reports/weekly: the topic lines of a child's week match the parent
// report (one per chapter in Grade 5). No database and nothing is sent: the
// database, the mailer and the email builder are stand-ins.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const db = vi.hoisted(() => ({
  student: { findMany: vi.fn(), updateMany: vi.fn() },
  attempt: { findMany: vi.fn() },
  progress: { findMany: vi.fn() },
}));
vi.mock('@/lib/db', () => ({ prisma: db }));
vi.mock('@/lib/logger', () => ({ logError: vi.fn() }));
vi.mock('@/lib/topicCache', () => ({
  getTopicsCached: vi.fn().mockResolvedValue([
    { id: 'grade5', name: 'Grade 5' },
    { id: 'ch06', name: 'Factors & Multiples' },
  ]),
}));
vi.mock('@/lib/llm/client', () => ({ isLlmConfigured: () => false }));
vi.mock('@/lib/llm/reportNarrative', () => ({ generateReportNarrative: vi.fn() }));
vi.mock('@/lib/weeklyReport/unsubscribeToken', () => ({ makeUnsubscribeToken: () => 'tok' }));
const sendEmail = vi.fn();
vi.mock('@/lib/mailer', () => ({
  isEmailConfigured: () => true,
  publicBaseUrl: () => 'https://app.test',
  sendEmail: (...a: unknown[]) => sendEmail(...a),
}));
const counts = vi.fn();
vi.mock('@/lib/student/nodeCounts', () => ({ loadGradeAnswerCounts: (...a: unknown[]) => counts(...a) }));
const built = vi.fn();
vi.mock('@/lib/emailReport', async (importOriginal) => {
  const real = await importOriginal<typeof import('@/lib/emailReport')>();
  return {
    ...real,
    buildReportEmail: (input: unknown) => { built(input); return { subject: 's', html: 'h' }; },
  };
});

import { GET } from '@/app/api/reports/weekly/route';

const NOW = Date.now();
const minsAgo = (n: number) => new Date(NOW - n * 60_000);

function kid(grade: number) {
  return {
    id: `kid-g${grade}`, name: 'Asha', grade, parentId: 'p1', lastReportSentAt: null, weeklyReportOptOut: false,
    parent: { email: 'mum@example.com', deletedAt: null, emailVerifiedAt: new Date(NOW - 86_400_000) },
  };
}

type Q = { topicId: string; subTopic: string; nodeId: string | null };
function answers(studentId: string, list: Array<[Q, boolean]>) {
  return list.map(([q, isCorrect], i) => ({
    studentId, questionId: `q${i}`, isCorrect, hintUsed: 0, createdAt: minsAgo(i + 1),
    question: { ...q, questionText: 'A question', questionLatex: '', interactionType: 'mcq' },
  }));
}

function setUp(student: ReturnType<typeof kid>, week: ReturnType<typeof answers>) {
  db.student.findMany.mockResolvedValue([student]);
  db.student.updateMany.mockResolvedValue({ count: 1 });
  db.progress.findMany.mockResolvedValue([]);
  db.attempt.findMany.mockImplementation((args: { select: Record<string, unknown>; distinct?: unknown }) => {
    if (args.distinct) return Promise.resolve([]);
    if (args.select.question) return Promise.resolve(week);
    return Promise.resolve(week.map((a) => ({ studentId: a.studentId, createdAt: a.createdAt })));
  });
}

function call() {
  return GET(new Request('http://x/api/reports/weekly', { headers: { authorization: 'Bearer cron-test' } }));
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubEnv('CRON_SECRET', 'cron-test');
  vi.stubEnv('NEXTAUTH_SECRET', 'test-secret');
  sendEmail.mockResolvedValue({ ok: true });
});
afterEach(() => { vi.unstubAllEnvs(); });

describe('weekly email topic lines', () => {
  it('lists a Grade 5 week by chapter, as the parent report does', async () => {
    const s = kid(5);
    setUp(s, answers(s.id, [
      [{ topicId: 'grade5', subTopic: 'Fractions', nodeId: 'gr5_fractions' }, true],
      [{ topicId: 'grade5', subTopic: 'Fractions', nodeId: 'gr5_fractions' }, false],
      [{ topicId: 'grade5', subTopic: 'Fractions', nodeId: 'gr5_fractions' }, true],
      [{ topicId: 'grade5', subTopic: 'Decimal fractions', nodeId: 'gr5_decimals' }, true],
      [{ topicId: 'grade5', subTopic: 'something else', nodeId: null }, true],
    ]));
    counts.mockResolvedValue({ overall: { attempted: 5, correct: 4 }, byNode: {} });

    const res = await call();
    expect(await res.json()).toMatchObject({ weekly: 1, failed: 0 });
    expect(counts).toHaveBeenCalledWith(s.id, 5);
    const input = built.mock.calls[0][0];
    expect(input.topics).toEqual([
      { name: 'Fractions', answered: 3, correct: 2 },
      { name: 'Decimal Fractions', answered: 1, correct: 1 },
    ]);
    // The unplaced answer still counts in the week's totals.
    expect(input.questionsAnswered).toBe(5);
    expect(input.questionsCorrect).toBe(4);
    expect(JSON.stringify(input)).not.toContain('Grade 5');
  });

  it('names a chapter that moved up a band from the report\'s own counts', async () => {
    const s = kid(5);
    const fraction: Q = { topicId: 'grade5', subTopic: 'Fractions', nodeId: 'gr5_fractions' };
    setUp(s, answers(s.id, Array.from({ length: 8 }, () => [fraction, true] as [Q, boolean])));
    // 10 answers, 3 right before this week; 8 of 8 right this week.
    counts.mockResolvedValue({ overall: { attempted: 18, correct: 11 }, byNode: { gr5_fractions: { attempted: 18, correct: 11 } } });

    await call();
    const input = built.mock.calls[0][0];
    expect(input.bandMoves.map((m: { name: string }) => m.name)).toEqual(['Fractions']);
  });

  it('lists a Grade 4 week by chapter too, with the chapter names the report uses', async () => {
    const s = kid(4);
    setUp(s, answers(s.id, [
      [{ topicId: 'ch06', subTopic: 'Factors', nodeId: null }, true],
      [{ topicId: 'ch06', subTopic: 'Multiples', nodeId: null }, false],
    ]));
    counts.mockResolvedValue({ overall: { attempted: 2, correct: 1 }, byNode: {} });

    await call();
    expect(counts).toHaveBeenCalledWith(s.id, 4);
    expect(built.mock.calls[0][0].topics).toEqual([{ name: 'Factors & Multiples', answered: 2, correct: 1 }]);
  });

  it('sends nothing and says so when email is not set up', async () => {
    vi.stubEnv('NEXTAUTH_SECRET', '');
    const res = await call();
    expect(await res.json()).toMatchObject({ emailConfigured: false, weekly: 0 });
    expect(sendEmail).not.toHaveBeenCalled();
  });
});
