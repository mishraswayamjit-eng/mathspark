import { describe, expect, it } from 'vitest';
import {
  DAILY_XP_ALL_EARNED_LINE,
  DAILY_XP_NOW_ALL_EARNED_LINE,
  dailyXpCapLine,
  heldBackByDailyCap,
} from '../xpCapNote';

describe('heldBackByDailyCap', () => {
  it('is true when XP was asked for and less was credited', () => {
    expect(heldBackByDailyCap(20, 0)).toBe(true);
    expect(heldBackByDailyCap(20, 5)).toBe(true);
  });

  it('is false when everything asked for was credited', () => {
    expect(heldBackByDailyCap(20, 20)).toBe(false);
  });

  it('is false when there was nothing to credit (a miss, a quick tap)', () => {
    expect(heldBackByDailyCap(0, 0)).toBe(false);
  });
});

describe('dailyXpCapLine', () => {
  it('says nothing when the cap played no part', () => {
    expect(dailyXpCapLine(false, 0)).toBe('');
    expect(dailyXpCapLine(false, 120)).toBe('');
  });

  it('explains a +0 the same way as the daily challenge', () => {
    expect(dailyXpCapLine(true, 0)).toBe(DAILY_XP_ALL_EARNED_LINE);
    expect(DAILY_XP_ALL_EARNED_LINE).toBe("You have earned all of today's XP already. Brilliant work!");
  });

  it('says the day is now complete when some XP came first', () => {
    expect(dailyXpCapLine(true, 40)).toBe(DAILY_XP_NOW_ALL_EARNED_LINE);
  });

  it('uses kind words only', () => {
    for (const line of [DAILY_XP_ALL_EARNED_LINE, DAILY_XP_NOW_ALL_EARNED_LINE]) {
      expect(line).not.toMatch(/wrong|incorrect|fail|error/i);
    }
  });
});
