import { EXAM_TIERS } from '@/data/examEmphasis';
import { describe, it, expect } from 'vitest';
import fs from 'fs';
import path from 'path';
import { PAST_PAPER_COUNTS, PAST_PAPER_GRADES } from '@/data/pastPaperCounts';
import { getTopicsForGrade } from '@/data/topicTree';
import { examWeightOf, examWeightTable, usesPastPapers } from '../brain/examWeight';

// Same patterns as scripts/bank/build_past_paper_counts.py.
const PAST_PAPER = /^(?:(?:g\d+_)?(?:final|mse_final|mega_final)_(\d{4})|previous_year_(\d{4})|official_ipm_(\d{4})|g\d+_past_papers)$/;

describe('past-paper counts (src/data/pastPaperCounts.ts)', () => {
  it('match the bank: re-run scripts/bank/build_past_paper_counts.py if this fails', () => {
    const bank = path.join(process.cwd(), 'data', 'bank');
    const counted: Record<string, { questions: number; papers: number }> = {};
    for (const dir of fs.readdirSync(bank)) {
      if (!/^grade\d+$/.test(dir)) continue;
      for (const file of fs.readdirSync(path.join(bank, dir))) {
        if (!file.endsWith('.json') || file.startsWith('_')) continue;
        const rows = JSON.parse(fs.readFileSync(path.join(bank, dir, file), 'utf8')) as Array<{ source?: string }>;
        const years: Record<string, boolean> = {};
        let n = 0;
        for (const row of rows) {
          const m = PAST_PAPER.exec(row.source || '');
          if (!m) continue;
          n += 1;
          const year = m[1] || m[2] || m[3];
          if (year) years[year] = true;
        }
        if (n > 0) counted[file.slice(0, -5)] = { questions: n, papers: Object.keys(years).length };
      }
    }
    expect(counted).toEqual(PAST_PAPER_COUNTS);
  });

  it('cover all ten Grade 5 finals, 2016 to 2025, every question filed under a topic', () => {
    expect(PAST_PAPER_GRADES[5].years).toHaveLength(10);
    expect(PAST_PAPER_GRADES[5].unfiled).toBe(0);
    expect(PAST_PAPER_GRADES[5].questions).toBe(347);
  });
});

describe('exam weights for recommendations', () => {
  it('weigh by past papers only where they are filed (Grades 4 and 5 today)', () => {
    expect([2, 3, 4, 5, 6, 7, 8, 9].filter(usesPastPapers)).toEqual([4, 5]);
  });

  it('add up to 1 over each grade\'s exam topics, with extra practice at 0', () => {
    for (const grade of [2, 3, 4, 5, 6, 7, 8, 9]) {
      const rows = examWeightTable(grade);
      let sum = 0;
      for (const r of rows) sum += r.weight;
      expect(sum).toBeCloseTo(1, 9);
      for (const n of getTopicsForGrade(grade)) if (n.extra) expect(examWeightOf(n.id)).toBe(0);
    }
  });

  it('by the figures alone, Grade 5 Numbers & Place Value is first and a topic with no filed question is never 0', () => {
    const row = (id: string) => examWeightTable(5).find((r) => r.nodeId === id)!;
    // 0.7 x past-paper share + 0.3 x worksheet share, e.g. Numbers & Place Value: 38/347 and 0.06.
    expect(row('gr5_placevalue').dataWeight).toBeCloseTo(0.7 * (38 / 347) + 0.3 * 0.06, 6);
    expect(row('gr5_divisibility').dataWeight).toBeCloseTo(0.3 * 0.04, 6);
    for (const r of examWeightTable(5)) expect(row('gr5_placevalue').dataWeight).toBeGreaterThanOrEqual(r.dataWeight);
  });

  it("follows the owner's Grade 5 tiers: core, then Divisibility/Triangles/Integers, then the Grade 4 overlap, then the basic operations", () => {
    const w = examWeightOf;
    const core = ['gr5_equations', 'gr5_squares', 'gr5_profitloss', 'gr5_hcflcm', 'gr5_interest', 'gr5_variation',
      'gr5_angles', 'gr5_speed', 'gr5_algebra', 'gr5_bodmas', 'gr5_sequences'];
    const nearCore = ['gr5_divisibility', 'gr5_triangles', 'gr5_integers'];
    const overlap = ['gr5_placevalue', 'gr5_fractions', 'gr5_decimals', 'gr5_percentage', 'gr5_area'];
    const min = (ids: string[]) => Math.min(...ids.map(w));
    const max = (ids: string[]) => Math.max(...ids.map(w));
    expect(min(core)).toBeGreaterThan(max(nearCore));
    expect(min(nearCore)).toBeGreaterThan(max(overlap));
    expect(min(overlap)).toBeGreaterThan(w('gr5_operations2'));
    expect(w('gr5_operations2')).toBeGreaterThan(w('gr5_operations1'));
    expect(w('gr5_operations1')).toBeGreaterThan(0);
    // "Slightly lower" than the core: within a fifth of the lightest core topic.
    expect(max(nearCore)).toBeGreaterThan(min(core) * 0.8);
    // Every Grade 5 exam topic has a tier, and the figures still order topics inside a tier.
    for (const r of examWeightTable(5)) if (r.dataWeight > 0) expect(EXAM_TIERS[5][r.nodeId], r.nodeId).toBeDefined();
    expect(w('gr5_equations')).toBeGreaterThan(w('gr5_algebra'));
    expect(w('gr5_placevalue')).toBeGreaterThan(w('gr5_decimals'));
  });
});
