import { describe, it, expect, vi } from 'vitest';

vi.mock('../db', () => import('../__mocks__/db'));

import { contentFingerprint, explanationCacheKey } from '../llm/cache';

describe('AI explanation cache key', () => {
  it('without a fingerprint, keeps the original key', () => {
    const a = explanationCacheKey('misconception', 'Q1', 'B', 5);
    const b = explanationCacheKey('misconception', 'Q1', 'B', 5, '');
    expect(a).toBe(b);
  });

  it('changes when the source content changes', () => {
    const before = contentFingerprint(['What is 2 + 2?', '3', '4', '5', '6', 'B', 'Added wrong']);
    const after = contentFingerprint(['What is 2 + 2?', '3', '4', '5', '6', 'B', 'Counted on from 2']);
    expect(before).not.toBe(after);
    expect(explanationCacheKey('misconception', 'Q1', 'A', 5, before))
      .not.toBe(explanationCacheKey('misconception', 'Q1', 'A', 5, after));
  });

  it('is stable for the same content and short', () => {
    const parts = ['Text', 'a', 'b', 'c', 'd'];
    expect(contentFingerprint(parts)).toBe(contentFingerprint(parts.slice()));
    expect(contentFingerprint(parts)).toHaveLength(16);
  });

  it('does not merge neighbouring parts', () => {
    expect(contentFingerprint(['ab', 'c'])).not.toBe(contentFingerprint(['a', 'bc']));
  });
});
