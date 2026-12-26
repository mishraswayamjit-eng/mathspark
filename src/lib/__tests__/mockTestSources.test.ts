import { describe, it, expect, vi } from 'vitest';

vi.mock('../db', () => import('../__mocks__/db'));

import { PAST_PAPER_SOURCE_PREFIXES, isPastPaperSource, mockSourceWhere } from '../mockTest';

describe('generated tests leave every real past paper out', () => {
  it('knows the past-paper prefixes of every grade', () => {
    const expected = ['g3_mega_final_', 'previous_year_', 'g4_mse_final_', 'g5_final_', 'g6_final_', 'mega_final_', 'official_ipm_'];
    for (let i = 0; i < expected.length; i++) {
      expect(PAST_PAPER_SOURCE_PREFIXES).toContain(expected[i]);
    }
    // No duplicates (mega_final_ is shared by Grades 8 and 9).
    expect(new Set(PAST_PAPER_SOURCE_PREFIXES).size).toBe(PAST_PAPER_SOURCE_PREFIXES.length);
  });

  it('recognises past-paper sources of any year, including future ones', () => {
    expect(isPastPaperSource('g5_final_2019')).toBe(true);
    expect(isPastPaperSource('g6_final_2031')).toBe(true);
    expect(isPastPaperSource('g3_mega_final_2024')).toBe(true);
    expect(isPastPaperSource('mega_final_2018')).toBe(true);
    expect(isPastPaperSource('previous_year_2016')).toBe(true);
    expect(isPastPaperSource('g4_mse_final_2026')).toBe(true);
    expect(isPastPaperSource('official_ipm_2023')).toBe(true);
  });

  it('keeps practice sources', () => {
    expect(isPastPaperSource('hand_crafted')).toBe(false);
    expect(isPastPaperSource('variant_generator_phase1')).toBe(false);
    expect(isPastPaperSource('g5_authored')).toBe(false);
    expect(isPastPaperSource('auto_generated_v2')).toBe(false);
    expect(isPastPaperSource('')).toBe(false);
    expect(isPastPaperSource(null)).toBe(false);
  });

  it('builds a where clause that excludes each prefix', () => {
    const where = mockSourceWhere();
    expect(where.NOT.length).toBe(PAST_PAPER_SOURCE_PREFIXES.length);
    expect(where.NOT).toContainEqual({ source: { startsWith: 'g5_final_' } });
    expect(Array.isArray(where.source.notIn)).toBe(true);
  });
});
