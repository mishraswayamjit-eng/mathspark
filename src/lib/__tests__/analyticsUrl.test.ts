import { describe, expect, it } from 'vitest';
import { analyticsSafeUrl } from '../analyticsUrl';

describe('analyticsSafeUrl', () => {
  it('drops the one-time secrets from /auth/ addresses', () => {
    expect(analyticsSafeUrl('https://mathspark.app/auth/reset-password?token=abc123'))
      .toBe('https://mathspark.app/auth/reset-password');
    expect(analyticsSafeUrl('https://mathspark.app/auth/parent-link?token=abc#x'))
      .toBe('https://mathspark.app/auth/parent-link');
    expect(analyticsSafeUrl('https://mathspark.app/auth/login?verify=abc&callbackUrl=%2Fparent'))
      .toBe('https://mathspark.app/auth/login');
    expect(analyticsSafeUrl('https://mathspark.app/auth/unsubscribe?token=abc'))
      .toBe('https://mathspark.app/auth/unsubscribe');
  });

  it('leaves every other page as it is', () => {
    const url = 'https://mathspark.app/practice/ch11?chapter=ch11';
    expect(analyticsSafeUrl(url)).toBe(url);
    expect(analyticsSafeUrl('https://mathspark.app/authors?x=1')).toBe('https://mathspark.app/authors?x=1');
  });

  it('keeps only the path of an address it cannot read', () => {
    expect(analyticsSafeUrl('/auth/reset-password?token=abc')).toBe('/auth/reset-password');
  });
});
