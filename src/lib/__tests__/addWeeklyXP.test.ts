import { beforeEach, describe, expect, it, vi } from 'vitest';

const tx = vi.hoisted(() => ({
  usageLog: { upsert: vi.fn(), findUnique: vi.fn(), update: vi.fn() },
  leagueMembership: { update: vi.fn() },
  student: { update: vi.fn() },
}));
const db = vi.hoisted(() => ({
  leagueMembership: { findFirst: vi.fn() },
  $transaction: vi.fn(),
}));
vi.mock('@/lib/db', () => ({ prisma: db }));

import { DAILY_XP_CAP, addWeeklyXP } from '@/lib/leaderboard';

beforeEach(() => {
  vi.clearAllMocks();
  db.leagueMembership.findFirst.mockResolvedValue({ id: 'm1', league: {} });
  db.$transaction.mockImplementation(async (fn: (t: typeof tx) => unknown) => fn(tx));
});

describe('addWeeklyXP (mock tests and lessons) obeys the daily XP cap', () => {
  it('credits in full while the day is under the cap', async () => {
    tx.usageLog.findUnique.mockResolvedValue({ xpEarned: 100 });
    expect(await addWeeklyXP('kid', 75)).toBe(75);
    // Today's log row is written first, so concurrent credits queue on its lock.
    expect(tx.usageLog.upsert.mock.invocationCallOrder[0]).toBeLessThan(tx.usageLog.findUnique.mock.invocationCallOrder[0]);
    expect(tx.usageLog.update.mock.calls[0][0].data).toEqual({ xpEarned: { increment: 75 } });
    expect(tx.leagueMembership.update.mock.calls[0][0]).toEqual({ where: { id: 'm1' }, data: { weeklyXP: { increment: 75 } } });
    expect(tx.student.update.mock.calls[0][0].data).toEqual({ totalLifetimeXP: { increment: 75 } });
  });

  it('credits only what is left of the 500 a day', async () => {
    tx.usageLog.findUnique.mockResolvedValue({ xpEarned: DAILY_XP_CAP - 30 });
    expect(await addWeeklyXP('kid', 200)).toBe(30);
    expect(tx.leagueMembership.update.mock.calls[0][0].data).toEqual({ weeklyXP: { increment: 30 } });
  });

  it('credits nothing once the cap is reached', async () => {
    tx.usageLog.findUnique.mockResolvedValue({ xpEarned: DAILY_XP_CAP });
    expect(await addWeeklyXP('kid', 200)).toBe(0);
    expect(tx.leagueMembership.update).not.toHaveBeenCalled();
    expect(tx.student.update).not.toHaveBeenCalled();
  });

  it('does nothing for no XP', async () => {
    expect(await addWeeklyXP('kid', 0)).toBe(0);
    expect(db.$transaction).not.toHaveBeenCalled();
  });
});
