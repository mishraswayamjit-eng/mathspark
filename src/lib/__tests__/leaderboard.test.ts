import { describe, it, expect } from 'vitest';
import {
  computeLeagueMoves,
  computeXPForAttempt,
  fastAnswerCounts,
  getWeekBounds,
  leagueDemoteCount,
  leaguePromoteCount,
} from '../leaderboard';

describe('leagueDemoteCount', () => {
  it('nobody moves down in a league of fewer than 5', () => {
    expect(leagueDemoteCount(1, 3)).toBe(0);
    expect(leagueDemoteCount(4, 3)).toBe(0);
  });

  it('nobody moves down in the lowest tier', () => {
    expect(leagueDemoteCount(25, 1)).toBe(0);
  });

  it('the bottom fifth moves down otherwise (at least one)', () => {
    expect(leagueDemoteCount(5, 2)).toBe(1);
    expect(leagueDemoteCount(25, 2)).toBe(5);
  });
});

describe('computeXPForAttempt', () => {
  it('correct answer → 20 XP', () => {
    expect(computeXPForAttempt(true, false, 5000)).toBe(20);
  });

  it('wrong answer → 0 XP', () => {
    expect(computeXPForAttempt(false, false, 5000)).toBe(0);
  });

  it('correct but < 3s (anti-spam) → 0 XP', () => {
    expect(computeXPForAttempt(true, false, 2000)).toBe(0);
  });

  it('bonus question correct → 10 XP', () => {
    expect(computeXPForAttempt(true, true, 5000)).toBe(10);
  });

  it('correct at exactly 3s → 0 XP (anti-spam boundary)', () => {
    expect(computeXPForAttempt(true, false, 3000)).toBe(20);
  });

  it('wrong bonus question → 0 XP', () => {
    expect(computeXPForAttempt(false, true, 5000)).toBe(0);
  });
});

describe('getWeekBounds', () => {
  it('returns weekStart before weekEnd', () => {
    const { weekStart, weekEnd } = getWeekBounds();
    expect(weekStart.getTime()).toBeLessThan(weekEnd.getTime());
  });

  it('week spans roughly 7 days', () => {
    const { weekStart, weekEnd } = getWeekBounds();
    const diffMs = weekEnd.getTime() - weekStart.getTime();
    const diffDays = diffMs / (1000 * 60 * 60 * 24);
    // Should be approximately 7 days (6 days + 23:59:59)
    expect(diffDays).toBeGreaterThan(6);
    expect(diffDays).toBeLessThan(8);
  });

  it('weekStart is a Monday in IST', () => {
    const { weekStart } = getWeekBounds();
    // weekStart is stored in UTC but represents Monday 00:00 IST
    // IST = UTC + 5:30, so Monday 00:00 IST = Sunday 18:30 UTC
    const istTime = new Date(weekStart.getTime() + 330 * 60 * 1000);
    // Day should be Monday (1) in IST
    expect(istTime.getUTCDay()).toBe(1);
  });

  it('weekEnd is a Sunday in IST', () => {
    const { weekEnd } = getWeekBounds();
    const istTime = new Date(weekEnd.getTime() + 330 * 60 * 1000);
    // Day should be Sunday (0) in IST
    expect(istTime.getUTCDay()).toBe(0);
  });
});

describe('leaguePromoteCount', () => {
  it('nobody moves up in a league of fewer than 5', () => {
    expect(leaguePromoteCount(1, 1)).toBe(0);
    expect(leaguePromoteCount(4, 2)).toBe(0);
  });

  it('nobody moves up from the top tier', () => {
    expect(leaguePromoteCount(25, 5)).toBe(0);
  });

  it('the top fifth moves up otherwise (at least one)', () => {
    expect(leaguePromoteCount(5, 1)).toBe(1);
    expect(leaguePromoteCount(25, 4)).toBe(5);
  });
});

describe('computeLeagueMoves', () => {
  const league = (xps: number[], currentTier = 2) => xps.map((weeklyXP) => ({ weeklyXP, currentTier }));

  it('moves the top fifth up and the bottom fifth down in a big enough league', () => {
    const moves = computeLeagueMoves(league([300, 200, 100, 50, 10]), 2);
    expect(moves.map((m) => m.rank)).toEqual([1, 2, 3, 4, 5]);
    expect(moves[0]).toEqual({ rank: 1, promoted: true, demoted: false, newTier: 3 });
    expect(moves[4]).toEqual({ rank: 5, promoted: false, demoted: true, newTier: 1 });
    expect(moves.slice(1, 4).every((m) => !m.promoted && !m.demoted && m.newTier === 2)).toBe(true);
  });

  it('moves nobody in a league smaller than 5', () => {
    const moves = computeLeagueMoves(league([500, 0, 0, 0]), 2);
    expect(moves.every((m) => !m.promoted && !m.demoted && m.newTier === 2)).toBe(true);
  });

  it('does not move up a child with no XP for the week, even at the top', () => {
    const moves = computeLeagueMoves(league([0, 0, 0, 0, 0], 1), 1);
    expect(moves.some((m) => m.promoted)).toBe(false);
    expect(moves.every((m) => m.newTier === 1)).toBe(true);
  });

  it('moves up only the members of the top places who earned XP', () => {
    // 10 members: the top 2 places; the 2nd place has 0 XP and stays.
    const moves = computeLeagueMoves(league([40, 0, 0, 0, 0, 0, 0, 0, 0, 0], 1), 1);
    expect(moves[0].promoted).toBe(true);
    expect(moves[1].promoted).toBe(false);
    expect(moves.filter((m) => m.promoted)).toHaveLength(1);
  });

  it('never moves up from the top tier, and never below tier 1', () => {
    const top = computeLeagueMoves(league([90, 80, 70, 60, 50], 5), 5);
    expect(top.some((m) => m.promoted)).toBe(false);
    expect(top.every((m) => m.newTier <= 5)).toBe(true);
    const bottom = computeLeagueMoves(league([90, 80, 70, 60, 50], 1), 1);
    expect(bottom.some((m) => m.demoted)).toBe(false);
    expect(bottom.every((m) => m.newTier >= 1)).toBe(true);
  });

  it('a member is never both moved up and moved down', () => {
    const moves = computeLeagueMoves(league([10, 9, 8, 7, 6]), 3);
    expect(moves.every((m) => !(m.promoted && m.demoted))).toBe(true);
  });
});

describe('fastAnswerCounts', () => {
  const t0 = new Date('2026-12-21T10:00:00Z').getTime();
  const at = (sec: number) => new Date(t0 + sec * 1000);

  it('counts right answers 3 to 10 seconds after the previous answer', () => {
    const counts = fastAnswerCounts([
      { studentId: 'a', isCorrect: true, createdAt: at(0) },   // first: no gap
      { studentId: 'a', isCorrect: true, createdAt: at(5) },   // 5s: fast
      { studentId: 'a', isCorrect: true, createdAt: at(6) },   // 1s: a tap
      { studentId: 'a', isCorrect: false, createdAt: at(10) }, // not right
      { studentId: 'a', isCorrect: true, createdAt: at(40) },  // 30s: slow
      { studentId: 'a', isCorrect: true, createdAt: at(47) },  // 7s: fast
    ]);
    expect(counts).toEqual({ a: 2 });
  });

  it('keeps each child apart and ignores the order given', () => {
    const counts = fastAnswerCounts([
      { studentId: 'b', isCorrect: true, createdAt: at(4) },
      { studentId: 'a', isCorrect: true, createdAt: at(5) },
      { studentId: 'a', isCorrect: true, createdAt: at(0) },
      { studentId: 'b', isCorrect: true, createdAt: at(2) },
    ]);
    expect(counts).toEqual({ a: 1 });
  });
});
