import { describe, it, expect, afterEach } from 'vitest';
import {
  AI_REST_MESSAGE,
  DEFAULT_AI_BOARD_COACH_DAILY_CAP,
  DEFAULT_AI_CHAT_DAILY_CAP,
  MAX_DAILY_CAP,
  aiBoardCoachDailyCap,
  aiChatDailyCap,
  decideDailyCap,
  effectiveChatLimit,
  readDailyCap,
} from '../llm/dailyCaps';

describe('readDailyCap', () => {
  it('uses the default when the setting is missing or not a whole number', () => {
    expect(readDailyCap(undefined, 30)).toBe(30);
    expect(readDailyCap('', 30)).toBe(30);
    expect(readDailyCap('   ', 30)).toBe(30);
    expect(readDailyCap('lots', 30)).toBe(30);
    expect(readDailyCap('-5', 30)).toBe(30);
    expect(readDailyCap('12.5', 30)).toBe(30);
    expect(readDailyCap('1e3', 30)).toBe(30);
  });
  it('reads a whole number, with spaces around it', () => {
    expect(readDailyCap('45', 30)).toBe(45);
    expect(readDailyCap(' 10 ', 30)).toBe(10);
  });
  it('lets 0 switch the feature off for the day', () => {
    expect(readDailyCap('0', 30)).toBe(0);
  });
  it('never goes past the ceiling', () => {
    expect(readDailyCap('999999', 30)).toBe(MAX_DAILY_CAP);
  });
});

describe('the two caps', () => {
  const chat = process.env.AI_CHAT_DAILY_CAP;
  const coach = process.env.AI_BOARD_COACH_DAILY_CAP;
  afterEach(() => {
    if (chat === undefined) delete process.env.AI_CHAT_DAILY_CAP;
    else process.env.AI_CHAT_DAILY_CAP = chat;
    if (coach === undefined) delete process.env.AI_BOARD_COACH_DAILY_CAP;
    else process.env.AI_BOARD_COACH_DAILY_CAP = coach;
  });

  it('default to 30 chat messages and 20 board-coach looks', () => {
    delete process.env.AI_CHAT_DAILY_CAP;
    delete process.env.AI_BOARD_COACH_DAILY_CAP;
    expect(DEFAULT_AI_CHAT_DAILY_CAP).toBe(30);
    expect(DEFAULT_AI_BOARD_COACH_DAILY_CAP).toBe(20);
    expect(aiChatDailyCap()).toBe(30);
    expect(aiBoardCoachDailyCap()).toBe(20);
  });
  it('follow their env settings', () => {
    process.env.AI_CHAT_DAILY_CAP = '12';
    process.env.AI_BOARD_COACH_DAILY_CAP = '7';
    expect(aiChatDailyCap()).toBe(12);
    expect(aiBoardCoachDailyCap()).toBe(7);
  });
});

describe('effectiveChatLimit', () => {
  it('is the cap when the plan allows more (monetisation off: 100)', () => {
    expect(effectiveChatLimit(100, 30)).toBe(30);
  });
  it('is the plan limit when that is lower (free plan: 5)', () => {
    expect(effectiveChatLimit(5, 30)).toBe(5);
  });
  it('is 0 when either side is 0 or not a number', () => {
    expect(effectiveChatLimit(0, 30)).toBe(0);
    expect(effectiveChatLimit(100, 0)).toBe(0);
    expect(effectiveChatLimit(NaN, 30)).toBe(0);
    expect(effectiveChatLimit(-3, 30)).toBe(0);
  });
});

describe('decideDailyCap', () => {
  it('allows the first use and says how many are left after it', () => {
    expect(decideDailyCap(0, 20)).toEqual({ allowed: true, remaining: 19 });
  });
  it('allows the last use under the cap', () => {
    expect(decideDailyCap(19, 20)).toEqual({ allowed: true, remaining: 0 });
  });
  it('stops at the cap and beyond it', () => {
    expect(decideDailyCap(20, 20)).toEqual({ allowed: false, remaining: 0 });
    expect(decideDailyCap(57, 20)).toEqual({ allowed: false, remaining: 0 });
  });
  it('allows nothing when the cap is 0', () => {
    expect(decideDailyCap(0, 0)).toEqual({ allowed: false, remaining: 0 });
  });
  it('treats an odd count as none used, and an odd cap as none allowed', () => {
    expect(decideDailyCap(NaN, 2)).toEqual({ allowed: true, remaining: 1 });
    expect(decideDailyCap(-4, 2)).toEqual({ allowed: true, remaining: 1 });
    expect(decideDailyCap(0, NaN)).toEqual({ allowed: false, remaining: 0 });
  });
});

describe('the message at the cap', () => {
  it('is kind and never sounds like a fault', () => {
    expect(AI_REST_MESSAGE).toContain('Sparky needs a rest for today');
    expect(AI_REST_MESSAGE).toContain('hints and lessons');
    expect(AI_REST_MESSAGE).not.toMatch(/wrong|incorrect|failed|error|limit/i);
  });
});
