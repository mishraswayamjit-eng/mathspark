import { describe, expect, it, vi } from 'vitest';

// The parent report is titled with the child's real first name (capitalised for
// show), never the leaderboard name. No database: every read is mocked empty.

const empty = vi.hoisted(() => () => ({ findMany: vi.fn().mockResolvedValue([]), count: vi.fn().mockResolvedValue(0) }));
const db = vi.hoisted(() => ({
  student: { findUnique: vi.fn() },
  progress: empty(),
  studentAnalytics: { findUnique: vi.fn().mockResolvedValue(null) },
  attempt: { ...empty(), groupBy: vi.fn().mockResolvedValue([]) },
  question: empty(),
  mockTest: empty(),
  contentView: empty(),
  lessonProgress: empty(),
  flashcardSession: empty(),
}));
vi.mock('@/lib/db', () => ({ prisma: db }));
vi.mock('@/lib/topicCache', () => ({ getTopicsCached: vi.fn().mockResolvedValue([]) }));
vi.mock('@/lib/student/streakData', () => ({ loadStreakAttempts: vi.fn().mockResolvedValue([]) }));

import { loadParentReport } from '../parentReport/loadReport';

describe('the parent report title', () => {
  it("uses the child's own first name, capitalised, and never reads the leaderboard name", async () => {
    db.student.findUnique.mockResolvedValue({ name: 'meera  rao', grade: 5 });
    const report = await loadParentReport('kid-1', new Date('2026-12-31T10:00:00Z'));
    expect(report?.student.name).toBe('Meera Rao');
    expect(db.student.findUnique.mock.calls[0][0].select).toEqual({ name: true, grade: true });
  });

  it('is null for a child who does not exist', async () => {
    db.student.findUnique.mockResolvedValue(null);
    expect(await loadParentReport('nobody')).toBeNull();
  });
});
