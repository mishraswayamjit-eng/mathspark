import { readdirSync, readFileSync } from 'fs';
import path from 'path';
import { describe, expect, it } from 'vitest';
import { getTopicsForGrade } from '@/data/topicTree';
import {
  CHAPTERS,
  chapterById,
  chapterCounts,
  chapterFor,
  chapterPickFor,
  chaptersForNode,
  type ChapterQuestion,
} from '@/lib/chapters';
import { CLASSIFIED_NODES, slugsUsed } from '@/lib/chapters/classify';

interface BankRow extends ChapterQuestion {
  id: string;
}

/** Every Grade 4 and Grade 5 bank question (the whole bank, not a sample: about 5,400 rows). */
function loadBank(): BankRow[] {
  const root = path.join(process.cwd(), 'data', 'bank');
  const rows: BankRow[] = [];
  for (const dir of ['grade4', 'grade5']) {
    for (const file of readdirSync(path.join(root, dir))) {
      if (!file.endsWith('.json')) continue;
      rows.push(...(JSON.parse(readFileSync(path.join(root, dir, file), 'utf8')) as BankRow[]));
    }
  }
  return rows;
}

const BANK = loadBank();
const BY_ID = new Map(BANK.map((r) => [r.id, r]));
const NODES = [...getTopicsForGrade(4), ...getTopicsForGrade(5)].map((t) => t.id);

describe('chapter map: shape', () => {
  it('covers every Grade 4 and Grade 5 topic node', () => {
    for (const nodeId of NODES) {
      expect(chaptersForNode(nodeId).length, nodeId).toBeGreaterThan(0);
      expect(CLASSIFIED_NODES, nodeId).toContain(nodeId);
    }
  });

  it('has unique ids, 1 to 8 chapters a node, teaching order 1..n', () => {
    const ids = CHAPTERS.map((c) => c.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const nodeId of NODES) {
      const list = chaptersForNode(nodeId);
      expect(list.length, nodeId).toBeLessThanOrEqual(8);
      expect(list.map((c) => c.order)).toEqual(list.map((_, i) => i + 1));
      for (const c of list) {
        expect(c.id.startsWith(`${nodeId}.`)).toBe(true);
        expect(chapterById(c.id)).toBe(c);
        expect(c.name.trim().length).toBeGreaterThan(0);
        expect(c.blurb.trim().length).toBeGreaterThan(0);
      }
    }
  });

  it('only sends questions to chapters that exist, and every chapter has a way in', () => {
    for (const nodeId of NODES) {
      const slugs = chaptersForNode(nodeId).map((c) => c.id.slice(nodeId.length + 1));
      const used = slugsUsed(nodeId);
      for (const s of used) expect(slugs, `${nodeId} rule names ${s}`).toContain(s);
      for (const s of slugs) expect(used, `${nodeId} has no rule for ${s}`).toContain(s);
    }
  });
});

describe('chapter map: the bank', () => {
  it('loads the bank', () => {
    expect(BANK.length).toBeGreaterThan(5000);
  });

  it('puts every question in one chapter of its own topic', () => {
    const misses: string[] = [];
    for (const q of BANK) {
      const c = chapterFor(q);
      if (!c || c.nodeId !== q.node) misses.push(`${q.id} → ${c?.id ?? 'none'}`);
    }
    expect(misses).toEqual([]);
  });

  it('is deterministic', () => {
    const first = BANK.map((q) => chapterFor(q)?.id);
    const again = BANK.map((q) => chapterFor({ ...q })?.id);
    expect(again).toEqual(first);
  });

  it('counts a node by the questions passed in, every chapter listed', () => {
    const counts = chapterCounts('gr5_fractions', BANK);
    expect(counts.map((r) => r.chapter.id)).toEqual(chaptersForNode('gr5_fractions').map((c) => c.id));
    const inNode = BANK.filter((q) => q.node === 'gr5_fractions').length;
    expect(counts.reduce((n, r) => n + r.count, 0)).toBe(inNode);
    expect(counts.every((r) => r.count >= 8)).toBe(true);
  });

  it('returns null for a question with no node or an unmapped node', () => {
    expect(chapterFor({ questionText: 'What is 3/4 of 36?' })).toBeNull();
    expect(chapterFor({ nodeId: 'gr7_unknown', questionText: 'What is 3/4 of 36?' })).toBeNull();
  });

  it('reads nodeId (database row) as well as node (bank row)', () => {
    const q = BY_ID.get('BOOST_EXT_G5_WS_B7_001_05');
    expect(q).toBeDefined();
    const dbRow: ChapterQuestion = { nodeId: q!.node, subTopic: q!.subTopic, questionText: q!.questionText, questionLatex: q!.questionLatex };
    expect(chapterFor(dbRow)?.id).toBe('gr5_fractions.of');
  });
});

/** Hand-picked bank questions, read by eye, with the chapter they belong in. */
const EXAMPLES: Record<string, string[]> = {
  // Fractions (Grade 5)
  'gr5_fractions.basics': ['BOOST_EXT_G5_WS_B7_015_06', 'EXT_G5_WS_B7_008', 'VAR2_EXT_G5_WS_B7_017_04'],
  'gr5_fractions.compare': ['BOOST_EXT_G5_WS_B7_005_06', 'EXT_G5_FP_2019_019', 'VAR2_EXT_G5_WS_B7_035_01'],
  'gr5_fractions.addsub': ['BOOST_EXT_G5_WS_B7_002_05', 'EXT_G5_WS_B7_015', 'VAR_G5_vary_fraction_arithmetic_V96'],
  'gr5_fractions.of': ['BOOST_EXT_G5_WS_B7_001_05', 'BOOST_EXT_G5_WS_B7_030_06', 'VAR2_EXT_G5_WS_B7_035_04_p2b'],
  'gr5_fractions.word': ['EXT_G5_WS_B7_029', 'EXT_G5_WS_B7_036', 'G5A_FRACTIONS_006'],
  // Equations (Grade 5). VAR_EXT_G5_WS_B7_025_04_b2 is the drill "Solve: 8x + 15 = 103", labelled
  // "Fraction equations" in the bank: the drill rule must win over that label.
  'gr5_equations.solve': ['BOOST_EXT_G5_WS_B6_013_07', 'VAR_EXT_G5_WS_B6_013_05_b2', 'VAR_G5_vary_equation_V149', 'VAR_EXT_G5_WS_B7_025_04_b2'],
  'gr5_equations.both': ['EXT_G5_FP_2018_026', 'EXT_G5_FP_2022_006', 'EXT_G5_WS_B7_007', 'IPMTB_grade5_ch08_q013'],
  'gr5_equations.formulas': ['EXT_G5_FP_2018_038', 'EXT_G5_WS_B6_013', 'IPMTB_grade5_ch09_q013'],
  'gr5_equations.word': ['AIGEN_grade5_022a9095-cfdb-448f-9ce7-7f8eda5033ac', 'AIGEN_grade5_d884593d-612a-4e2e-b9ac-63db18bfd033', 'IPMTB_grade5_ch08_q016'],
  // Decimals (Grade 5)
  'gr5_decimals.basics': ['EXT_G5_FP_2019_027', 'G5A_DECIMALS_007', 'G5A_DECIMALS_010'],
  'gr5_decimals.calc': ['EXT_G5_FP_2018_003', 'EXT_G5_FP_2023_030', 'G5A_DECIMALS_014'],
  'gr5_decimals.word': ['AIGEN_grade5_0b77d2b3-2d89-4cf1-8cc5-ebe943c09e6b', 'AIGEN_grade5_a8e8a44e-4ac3-4998-a958-00b714d76500', 'IPMTB_grade5_ch05_q016'],
  // Percentage (Grade 5)
  'gr5_percentage.of': ['EXT_G5_FP_2019_025', 'VAR_G5_vary_percentage_V162', 'VAR_G5_vary_percentage_V65'],
  'gr5_percentage.money': ['BOOST_EXT_G5_WS_B2_006_06', 'VAR2_EXT_G5_WS_B2_025_04', 'VAR2_EXT_G5_WS_B7_031_04'],
  'gr5_percentage.profit': ['EXT_G5_FP_2016_032', 'VAR2_EXT_G5_WS_B2_028_02', 'VAR2_EXT_G5_WS_B6_011_03'],
  'gr5_percentage.word': ['AIGEN_grade5_1ebecdc8-3435-454c-ba91-055ce493faa5', 'AIGEN_grade5_a58d41ac-0ce9-4c99-b2a2-0705016115e8', 'EXT_G5_FP_2024_026'],
  // Ratio and proportion (Grade 5)
  'gr5_variation.ratio': ['BOOST_EXT_G5_WS_B3_040_07', 'VAR_EXT_G5_WS_B3_037_02', 'VAR_EXT_G5_WS_B4_024_02'],
  'gr5_variation.share': ['AIGEN_grade5_0fd1ade1-501d-4851-85f2-615fbd2d6d11', 'G5A_VARIATION_005', 'VAR_EXT_G5_WS_B4_024_03'],
  'gr5_variation.unitary': ['EXT_G5_FP_2019_015', 'EXT_G5_FP_2025_003', 'G5A_VARIATION_009'],
  'gr5_variation.changing': ['G5A_VARIATION_003', 'G5A_VARIATION_010', 'G5A_VARIATION_013', 'G5A_VARIATION_015'],
  // Triangles (Grade 4)
  'gr4_triangles.anglesum': ['PH3_EXT_G4_FP_2018_040_03_b', 'Q_CH18_004_V09', 'Q_CH19_014'],
  'gr4_triangles.kinds': ['EXT_G4_WS2_CH19_003', 'G4A_TRIANGLES_003', 'Q_CH19_004'],
  'gr4_triangles.sides': ['EXT_G4_FP_2022_018', 'G4A_TRIANGLES_016', 'Q_CH19_024'],
};

describe('chapter map: hand-picked examples', () => {
  for (const [chapterId, ids] of Object.entries(EXAMPLES)) {
    it(chapterId, () => {
      expect(chapterById(chapterId), chapterId).not.toBeNull();
      for (const id of ids) {
        const q = BY_ID.get(id);
        expect(q, id).toBeDefined();
        expect(chapterFor(q!)?.id, `${id}: ${q!.questionText?.slice(0, 80)} (${chapterPickFor(q!)?.why})`).toBe(chapterId);
      }
    });
  }

  it('covers every chapter of the six example topics', () => {
    for (const nodeId of ['gr5_fractions', 'gr5_equations', 'gr5_decimals', 'gr5_percentage', 'gr5_variation', 'gr4_triangles']) {
      for (const c of chaptersForNode(nodeId)) expect(EXAMPLES[c.id], c.id).toBeDefined();
    }
  });
});
