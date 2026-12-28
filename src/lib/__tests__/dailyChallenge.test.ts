import { describe, it, expect } from 'vitest';
import {
  DAILY_CHALLENGE_XP_PER_CORRECT,
  challengeIndexForDay,
  dailyChallengeRawXP,
  dailyChallengeRefId,
  getStreakMilestone,
  gradeDailyChallenge,
  indiaDayOfYear,
  mergePracticeMoments,
} from '../dailyChallenge';
import { computeStreak } from '../sharedUtils';

const KEY = [
  { correctAnswer: 'A' },
  { correctAnswer: 'D' },
  { correctAnswer: 'B' },
  { correctAnswer: 'C' },
  { correctAnswer: 'A' },
];

describe('gradeDailyChallenge', () => {
  it('marks each answer against the key', () => {
    expect(gradeDailyChallenge(KEY, ['A', 'D', 'C', 'C', 'B'])).toEqual({
      results: [true, true, false, true, false],
      score: 3,
      total: 5,
    });
  });
  it('gives full marks and no marks', () => {
    expect(gradeDailyChallenge(KEY, ['A', 'D', 'B', 'C', 'A'])?.score).toBe(5);
    expect(gradeDailyChallenge(KEY, ['B', 'A', 'A', 'A', 'B'])?.score).toBe(0);
  });
  it('does not mark too few or too many answers', () => {
    expect(gradeDailyChallenge(KEY, ['A', 'D', 'B', 'C'])).toBeNull();
    expect(gradeDailyChallenge(KEY, ['A', 'D', 'B', 'C', 'A', 'A'])).toBeNull();
    expect(gradeDailyChallenge(KEY, [])).toBeNull();
  });
  it('does not mark anything that is not a letter A to D', () => {
    expect(gradeDailyChallenge(KEY, ['A', 'D', 'B', 'C', 'E'])).toBeNull();
    expect(gradeDailyChallenge(KEY, ['a', 'D', 'B', 'C', 'A'])).toBeNull();
    expect(gradeDailyChallenge(KEY, ['A', 'D', 'B', 'C', true])).toBeNull();
    expect(gradeDailyChallenge(KEY, ['A', 'D', 'B', 'C', null])).toBeNull();
    expect(gradeDailyChallenge(KEY, ['A', 'D', 'B', 'C', 'AA'])).toBeNull();
  });
  it('does not mark a challenge with no questions', () => {
    expect(gradeDailyChallenge([], [])).toBeNull();
  });
});

describe('dailyChallengeRawXP', () => {
  it('pays the practice amount for each right answer', () => {
    expect(DAILY_CHALLENGE_XP_PER_CORRECT).toBe(20);
    expect(dailyChallengeRawXP(5)).toBe(100);
    expect(dailyChallengeRawXP(3)).toBe(60);
  });
  it('pays nothing for no right answers or an odd score', () => {
    expect(dailyChallengeRawXP(0)).toBe(0);
    expect(dailyChallengeRawXP(-2)).toBe(0);
    expect(dailyChallengeRawXP(NaN)).toBe(0);
  });
});

describe('which challenge is today\'s', () => {
  it('counts the day of the year in India time', () => {
    // 31 Dec 2026 18:29 UTC is still 31 December in India (23:59)...
    expect(indiaDayOfYear(new Date('2026-12-31T18:29:00Z'))).toBe(365);
    // ...and one minute later it is 1 January there.
    expect(indiaDayOfYear(new Date('2026-12-31T18:30:00Z'))).toBe(1);
    expect(indiaDayOfYear(new Date('2026-01-01T00:00:00Z'))).toBe(1);
    // A leap year has a day 366.
    expect(indiaDayOfYear(new Date('2028-12-31T06:00:00Z'))).toBe(366);
  });
  it('goes round the list again when the grade has fewer challenges than days', () => {
    expect(challengeIndexForDay(1, 365)).toBe(0);
    expect(challengeIndexForDay(365, 365)).toBe(364);
    expect(challengeIndexForDay(366, 365)).toBe(0);
    expect(challengeIndexForDay(298, 297)).toBe(0);
    expect(challengeIndexForDay(200, 197)).toBe(2);
  });
  it('has no index for an empty list', () => {
    expect(challengeIndexForDay(10, 0)).toBe(-1);
  });
  it('names the day record by the India-time date', () => {
    expect(dailyChallengeRefId(new Date('2026-12-28T18:29:00Z'))).toBe('2026-12-28');
    expect(dailyChallengeRefId(new Date('2026-12-28T18:30:00Z'))).toBe('2026-12-29');
  });
});

describe('getStreakMilestone', () => {
  it('names the milestone days only', () => {
    expect(getStreakMilestone(7)).toContain('1-Week');
    expect(getStreakMilestone(30)).toContain('Monthly');
    expect(getStreakMilestone(8)).toBeNull();
    expect(getStreakMilestone(0)).toBeNull();
  });
});

describe('mergePracticeMoments', () => {
  const at = (iso: string) => new Date(iso);

  it('returns the answers unchanged when no challenge was finished', () => {
    const attempts = [{ createdAt: at('2026-12-28T10:00:00Z') }, { createdAt: at('2026-12-27T10:00:00Z') }];
    expect(mergePracticeMoments(attempts, [])).toEqual(attempts);
  });
  it('adds finished challenges and keeps newest first', () => {
    const merged = mergePracticeMoments(
      [{ createdAt: at('2026-12-28T10:00:00Z') }, { createdAt: at('2026-12-26T10:00:00Z') }],
      [{ completedAt: at('2026-12-28T12:00:00Z') }, { completedAt: at('2026-12-27T09:00:00Z') }, { completedAt: null }],
    );
    expect(merged.map((m) => m.createdAt.toISOString())).toEqual([
      '2026-12-28T12:00:00.000Z',
      '2026-12-28T10:00:00.000Z',
      '2026-12-27T09:00:00.000Z',
      '2026-12-26T10:00:00.000Z',
    ]);
  });
  it('makes a day with only a Daily Challenge count for the streak', () => {
    const now = at('2026-12-28T12:00:00Z');
    const attempts = [{ createdAt: at('2026-12-26T10:00:00Z') }, { createdAt: at('2026-12-25T10:00:00Z') }];
    // Without the challenges the run ended two days ago.
    expect(computeStreak(attempts, false, now)).toBe(0);
    const merged = mergePracticeMoments(attempts, [
      { completedAt: at('2026-12-28T11:00:00Z') },
      { completedAt: at('2026-12-27T11:00:00Z') },
    ]);
    expect(computeStreak(merged, false, now)).toBe(4);
  });
});
