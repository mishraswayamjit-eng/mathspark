import { describe, it, expect } from 'vitest';
import { passwordProblem, PASSWORD_MAX_LENGTH } from '../passwordRules';
import {
  checkRateLimit, isRateLimited, recordRateLimitHit, clientIpFromForwardedFor,
} from '../rateLimit';

describe('passwordProblem', () => {
  it('accepts 8+ characters with a letter and a digit', () => {
    expect(passwordProblem('abcdefg1')).toBeNull();
  });

  it('rejects non-strings and empty values', () => {
    expect(passwordProblem(undefined)).not.toBeNull();
    expect(passwordProblem(12345678)).not.toBeNull();
    expect(passwordProblem('')).not.toBeNull();
  });

  it('rejects short, over-long, letter-only and digit-only passwords', () => {
    expect(passwordProblem('abc1')).not.toBeNull();
    expect(passwordProblem('a1' + 'x'.repeat(PASSWORD_MAX_LENGTH))).not.toBeNull();
    expect(passwordProblem('abcdefgh')).not.toBeNull();
    expect(passwordProblem('12345678')).not.toBeNull();
  });
});

describe('failure-only rate limit helpers', () => {
  it('isRateLimited does not count a hit; recordRateLimitHit does', () => {
    const key = 'test-fail:' + Math.random();
    expect(isRateLimited(key, 2)).toBe(false);
    expect(isRateLimited(key, 2)).toBe(false);
    recordRateLimitHit(key, 60_000);
    expect(isRateLimited(key, 2)).toBe(false);
    recordRateLimitHit(key, 60_000);
    expect(isRateLimited(key, 2)).toBe(true);
  });

  it('shares the store with checkRateLimit', () => {
    const key = 'test-shared:' + Math.random();
    expect(checkRateLimit(key, 1, 60_000)).toBe(true);
    expect(isRateLimited(key, 1)).toBe(true);
  });
});

describe('clientIpFromForwardedFor', () => {
  it('takes the first hop', () => {
    expect(clientIpFromForwardedFor('1.2.3.4, 5.6.7.8')).toBe('1.2.3.4');
    expect(clientIpFromForwardedFor(['9.9.9.9'])).toBe('9.9.9.9');
  });

  it('falls back to unknown', () => {
    expect(clientIpFromForwardedFor(undefined)).toBe('unknown');
    expect(clientIpFromForwardedFor('')).toBe('unknown');
    expect(clientIpFromForwardedFor(42)).toBe('unknown');
  });
});
