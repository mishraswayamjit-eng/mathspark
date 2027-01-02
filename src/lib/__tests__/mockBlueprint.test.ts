import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { readdirSync, readFileSync } from 'fs';
import path from 'path';

// The generator reads the database; here the database is the question bank on disk.
vi.mock('../db', () => import('../__mocks__/db'));

import { prisma } from '../db';
import { getTopicsForGrade } from '../../data/topicTree';
import { paperShape } from '../../data/mockPaperShape';
import {
  TEST_CONFIG, paperConfig, buildGradeSlots, buildGradeBlueprint, shapeCounts, spreadDifficulty,
  generateMockPaper, hasServedWorkedSolution, isMockEligibleSource, isPastPaperSource, pickFresh, isExtraPracticeQuestion, mockQuestionsPer40,
  type BlueprintSlot, type GeneratedTestType, type SlotSupply,
} from '../mockTest';
import { matchesSubTopicKey } from '../sharedUtils';
import { realStepCount } from '../workedSolution';
import { extraTopicKeys } from '../../data/topicTree';

// ── The bank as question rows ────────────────────────────────────────────────

interface BankRow {
  id: string; node: string; topicId: string; subTopic: string; difficulty: string; source: string;
  questionText: string; correctAnswer: string; options: Array<{ text: string }>;
  stepByStep?: unknown[];
}
interface QRow {
  id: string; node: string; topicId: string; subTopic: string; difficulty: string; source: string;
  questionText: string; questionLatex: string; correctAnswer: string;
  option1: string; option2: string; option3: string; option4: string;
  hint1: string; hint2: string; hint3: string; stepByStep: string;
  misconceptionA: string; misconceptionB: string; misconceptionC: string; misconceptionD: string;
}

function loadBank(grade: number): QRow[] {
  const dir = path.join(process.cwd(), 'data', 'bank', `grade${grade}`);
  const out: QRow[] = [];
  for (const file of readdirSync(dir)) {
    if (!file.endsWith('.json')) continue;
    const rows = JSON.parse(readFileSync(path.join(dir, file), 'utf8')) as BankRow[];
    for (const r of rows) {
      out.push({
        id: r.id, node: r.node, topicId: r.topicId, subTopic: r.subTopic, difficulty: r.difficulty, source: r.source,
        questionText: r.questionText, questionLatex: '', correctAnswer: r.correctAnswer,
        option1: r.options[0]?.text ?? '', option2: r.options[1]?.text ?? '',
        option3: r.options[2]?.text ?? '', option4: r.options[3]?.text ?? '',
        hint1: '', hint2: '', hint3: '', stepByStep: JSON.stringify(r.stepByStep ?? []),
        misconceptionA: '', misconceptionB: '', misconceptionC: '', misconceptionD: '',
      });
    }
  }
  return out;
}

const BANK: Record<number, QRow[]> = { 4: loadBank(4), 5: loadBank(5) };
const ALL_ROWS = [...BANK[4], ...BANK[5]];

interface Where {
  topicId?: { in: string[] };
  source?: { notIn: string[] };
  NOT?: Array<{ source: { startsWith: string } }>;
}

/** The part of Prisma's `where` the generator uses, applied to bank rows. */
function applyWhere(rows: QRow[], where: Where): QRow[] {
  return rows.filter((q) => {
    if (where.topicId && where.topicId.in.indexOf(q.topicId) === -1) return false;
    if (where.source && where.source.notIn.indexOf(q.source) !== -1) return false;
    if (where.NOT && where.NOT.some((n) => q.source.indexOf(n.source.startsWith) === 0)) return false;
    return q.questionText !== '' && q.correctAnswer !== '';
  });
}

type SeenTests = Array<{ responses: Array<{ questionId: string }> }>;
let seenTests: SeenTests = [];

beforeEach(() => {
  seenTests = [];
  vi.mocked(prisma.question.findMany).mockImplementation(
    ((args: { where: Where }) => Promise.resolve(applyWhere(ALL_ROWS, args.where))) as never,
  );
  vi.mocked(prisma.mockTest.findMany).mockImplementation((() => Promise.resolve(seenTests)) as never);
});

afterEach(() => {
  vi.unstubAllEnvs();
});

/** Questions a slot draws from: its topic (and key), eligible sources, no extra practice. */
function slotPool(grade: number, slot: { topicId: string; subTopicKey?: string }): QRow[] {
  const extra = extraTopicKeys(grade);
  return BANK[grade].filter((q) =>
    q.topicId === slot.topicId
    && (!slot.subTopicKey || matchesSubTopicKey(q.subTopic, slot.subTopicKey))
    && isMockEligibleSource(q.source)
    && !isExtraPracticeQuestion(q.subTopic, extra)
    && hasServedWorkedSolution(q));
}

const TYPES: GeneratedTestType[] = ['quick', 'half', 'full', 'ipm'];
const nodeOf = (grade: number, id: string) => getTopicsForGrade(grade).find((t) => t.id === id)!;

// ── Paper shapes ─────────────────────────────────────────────────────────────

describe('paper shapes for Grades 4 and 5', () => {
  it('name only exam topics of their grade, blueprint and audited', () => {
    for (const grade of [4, 5]) {
      for (const audited of [false, true]) {
        const shape = paperShape(grade, audited)!;
        expect(shape).not.toBeNull();
        for (const row of shape) {
          const node = nodeOf(grade, row.node);
          expect(node, row.node).toBeDefined();
          expect(node.extra, row.node).not.toBe(true);
          expect(row.node).not.toBe('gr4_data');
          expect(row.weight).toBeGreaterThan(0);
        }
        expect(new Set(shape.map((r) => r.node)).size).toBe(shape.length);
      }
    }
  });

  it('blueprint shapes add up to a 40-question paper; audited shares add up to 1', () => {
    for (const grade of [4, 5]) {
      expect(paperShape(grade, false)!.reduce((s, r) => s + r.weight, 0)).toBe(40);
      const audited = paperShape(grade, true)!.reduce((s, r) => s + r.weight, 0);
      expect(audited).toBeGreaterThan(0.98);
      expect(audited).toBeLessThan(1.02);
    }
  });

  it('use the audited shapes unless MOCK_AUDITED_WEIGHTS is off', () => {
    for (const v of ['', 'on', 'true', 'anything']) {
      vi.stubEnv('MOCK_AUDITED_WEIGHTS', v);
      expect(paperShape(4), v).toEqual(paperShape(4, true));
      expect(paperShape(5), v).toEqual(paperShape(5, true));
    }
    for (const v of ['off', 'OFF', 'false', '0', 'no', ' off ']) {
      vi.stubEnv('MOCK_AUDITED_WEIGHTS', v);
      expect(paperShape(4), v).toEqual(paperShape(4, false));
      expect(paperShape(5), v).toEqual(paperShape(5, false));
    }
    expect(paperShape(6)).toBeNull();
  });

  it('keeps the blueprint Grade 5 paper (switch off) as it was (topic keys and counts)', () => {
    const before: Array<[string, number]> = [
      ['place value', 4], ['sequence', 2], ['square', 2], ['addition', 2], ['multiplication', 2],
      ['bodmas', 2], ['equation', 2], ['algebra', 2], ['hcf', 2], ['fraction', 2],
      ['decimal', 2], ['ratio', 2], ['money', 2], ['profit', 2], ['interest', 2],
      ['speed', 2], ['angle', 2], ['area', 4],
    ];
    const now = paperShape(5, false)!.map((r) => [nodeOf(5, r.node).subTopicKey, r.weight]);
    expect(now).toEqual(before);
  });

  it('builds the default (audited) Grade 4 paper with Factors as the biggest topic and no Ratio or Data Handling', () => {
    const totals: Record<string, number> = {};
    const runs = 400;
    for (let run = 0; run < runs; run++) {
      for (const s of buildGradeSlots(4, 40)) totals[s.node!] = (totals[s.node!] ?? 0) + s.count;
    }
    expect(totals.gr4_ratio).toBeUndefined();
    expect(totals.gr4_data).toBeUndefined();
    expect(totals.gr4_factors / runs).toBeGreaterThan(5.4);
    expect(totals.gr4_factors / runs).toBeLessThan(6.1);
    expect(totals.gr4_ages / runs).toBeGreaterThan(0.3); // about every other paper
  });
});

describe('questions per 40-question mock (the topic audit route reads this)', () => {
  const sum = (m: Record<string, number>) => Object.values(m).reduce((s, v) => s + v, 0);

  it('follows the default (audited) shape for Grade 4: no Ratio, no Data Handling', () => {
    const m = mockQuestionsPer40(4);
    expect(sum(m)).toBeCloseTo(40, 6);
    expect(m.gr4_ratio).toBe(0);
    expect(m.gr4_data).toBe(0);
    expect(m.gr4_factors).toBeGreaterThan(5.6);
    expect(m.gr4_factors).toBeLessThan(5.8);
  });

  it('follows the blueprint shape with the switch off', () => {
    vi.stubEnv('MOCK_AUDITED_WEIGHTS', 'off');
    const m = mockQuestionsPer40(4);
    expect(m.gr4_ratio).toBe(0.5);
    expect(m.gr4_numbers).toBe(3);
    expect(mockQuestionsPer40(5).gr5_area).toBe(4);
  });

  it('gives Grade 5 extra-practice topics nothing, and other grades their exam weight', () => {
    const m5 = mockQuestionsPer40(5);
    for (const id of ['gr5_counting', 'gr5_measurement', 'gr5_mixed', 'gr5_integers']) expect(m5[id], id).toBe(0);
    expect(mockQuestionsPer40(6).gr6_percentages).toBeCloseTo(10, 6);
  });
});

// ── Sharing questions out ────────────────────────────────────────────────────

describe('shapeCounts', () => {
  const rows = [
    { key: 'a', weight: 4 }, { key: 'b', weight: 2 }, { key: 'c', weight: 0.5 },
    { key: 'd', weight: 0.5 }, { key: 'e', weight: 3 }, { key: 'none', weight: 0 },
  ];
  const sum = 10;

  it('always hands out exactly the paper size, each row within one of its share', () => {
    for (const total of [1, 7, 15, 30, 40, 50]) {
      for (let run = 0; run < 50; run++) {
        const out = shapeCounts(rows, total);
        expect(out.reduce((s, r) => s + r.count, 0)).toBe(total);
        for (const r of out) {
          const exact = (rows.find((x) => x.key === r.key)!.weight * total) / sum;
          expect(r.count).toBeGreaterThanOrEqual(Math.floor(exact));
          expect(r.count).toBeLessThanOrEqual(Math.ceil(exact));
        }
        expect(out.find((r) => r.key === 'none')).toBeUndefined();
      }
    }
  });

  it('gives each row its share on average', () => {
    const runs = 4000;
    const got: Record<string, number> = {};
    for (let run = 0; run < runs; run++) {
      for (const r of shapeCounts(rows, 15)) got[r.key] = (got[r.key] ?? 0) + r.count;
    }
    for (const r of rows.filter((x) => x.weight > 0)) {
      const mean = got[r.key] / runs;
      const exact = (r.weight * 15) / sum;
      expect(Math.abs(mean - exact), r.key).toBeLessThan(0.05);
    }
  });

  it('gives a whole-number share exactly, every time', () => {
    const whole = [{ key: 'a', weight: 4 }, { key: 'b', weight: 2 }, { key: 'c', weight: 2 }];
    for (let run = 0; run < 20; run++) {
      expect(shapeCounts(whole, 40).sort((x, y) => x.key.localeCompare(y.key)))
        .toEqual([{ key: 'a', count: 20 }, { key: 'b', count: 10 }, { key: 'c', count: 10 }]);
    }
  });
});

// ── Every Grade 4 exam topic can be on a test ────────────────────────────────

describe('Grade 4 tests cover the exam topics', () => {
  const examTopics = getTopicsForGrade(4).filter((t) => !t.extra && t.id !== 'gr4_data').map((t) => t.id);
  // The default (audited) shape gives Ratio no slot: no paper question is filed
  // under it (owner decision, Jan 2027). Data Handling has no slot in either shape.
  const auditedTopics = examTopics.filter((id) => id !== 'gr4_ratio');

  it('has 19 exam topics besides Data Handling, including the grade4-pool four', () => {
    expect(examTopics.length).toBe(19);
    for (const id of ['gr4_squares', 'gr4_ratio', 'gr4_ages', 'gr4_counting']) expect(examTopics).toContain(id);
    expect(auditedTopics.length).toBe(18);
  });

  /** The topics a run of many tests of one type puts on the paper. */
  function topicsOver(type: GeneratedTestType, want: number): string[] {
    const cfg = paperConfig(type, 4);
    const seen = new Set<string>();
    for (let run = 0; run < 800 && seen.size < want; run++) {
      const slots = buildGradeBlueprint(4, cfg);
      let total = 0;
      for (const s of slots) {
        seen.add(s.node!);
        total += s.count;
        expect(s.topicId).not.toBe('dh');
        expect(s.count).toBe(s.easy + s.medium + s.hard);
      }
      expect(total).toBe(cfg.totalQuestions);
    }
    return Array.from(seen).sort();
  }

  for (const type of TYPES) {
    it(`default: puts every exam topic but Ratio on a ${type} test sooner or later, never Ratio or Data Handling`, () => {
      expect(topicsOver(type, auditedTopics.length + 1)).toEqual(auditedTopics.slice().sort());
    });

    it(`switch off: puts all 19 exam topics on a ${type} test sooner or later, never Data Handling`, () => {
      vi.stubEnv('MOCK_AUDITED_WEIGHTS', 'off');
      expect(topicsOver(type, examTopics.length)).toEqual(examTopics.slice().sort());
    });
  }

  it('default: about 6 Factors, 2 Squares and 1 Counting per 40-question mock on average', () => {
    const totals: Record<string, number> = {};
    const runs = 400;
    for (let run = 0; run < runs; run++) {
      for (const s of buildGradeSlots(4, 40)) totals[s.node!] = (totals[s.node!] ?? 0) + s.count;
    }
    expect(totals.gr4_squares / runs).toBeGreaterThan(1.6);
    expect(totals.gr4_squares / runs).toBeLessThan(2.0);
    expect(totals.gr4_counting / runs).toBeGreaterThan(0.9);
  });

  it('switch off: gives Squares two questions and Counting one on every 40-question mock', () => {
    vi.stubEnv('MOCK_AUDITED_WEIGHTS', 'off');
    for (let run = 0; run < 20; run++) {
      const slots = buildGradeSlots(4, 40);
      expect(slots.find((s) => s.node === 'gr4_squares')!.count).toBe(2);
      expect(slots.find((s) => s.node === 'gr4_counting')!.count).toBe(1);
      const agesOrRatio = slots.filter((s) => s.node === 'gr4_ages' || s.node === 'gr4_ratio');
      expect(agesOrRatio.length).toBe(1);
      expect(agesOrRatio[0].count).toBe(1);
    }
  });

  it('draws the grade4-pool topics by their own label', () => {
    for (const id of ['gr4_squares', 'gr4_ratio', 'gr4_ages', 'gr4_counting']) {
      const node = nodeOf(4, id);
      expect(node.dbTopicId).toBe('grade4');
      const own = BANK[4].filter((q) => q.node === id);
      expect(own.length).toBeGreaterThan(0);
      for (const q of own) expect(matchesSubTopicKey(q.subTopic, node.subTopicKey!), q.id).toBe(true);
    }
  });
});

// ── Difficulty ───────────────────────────────────────────────────────────────

describe('difficulty mix', () => {
  it('is close to the real Grade 4 paper: at most 10% Easy, 40-50% Hard', () => {
    for (const type of TYPES) {
      const c = paperConfig(type, 4);
      expect(c.easy + c.medium + c.hard).toBe(c.totalQuestions);
      expect(c.easy / c.totalQuestions, type).toBeLessThanOrEqual(0.1);
      expect(c.hard / c.totalQuestions, type).toBeGreaterThanOrEqual(0.4);
      expect(c.hard / c.totalQuestions, type).toBeLessThanOrEqual(0.5);
      expect(c.easy, type).toBeGreaterThanOrEqual(1);
    }
    expect(paperConfig('ipm', 4)).toMatchObject({ totalQuestions: 40, easy: 2, medium: 20, hard: 18 });
  });

  it('is close to the real Grade 5 paper: at most 10% Easy, about a third Hard', () => {
    for (const type of TYPES) {
      const c = paperConfig(type, 5);
      expect(c.easy + c.medium + c.hard).toBe(c.totalQuestions);
      expect(c.easy / c.totalQuestions, type).toBeLessThanOrEqual(0.1);
      expect(c.hard / c.totalQuestions, type).toBeGreaterThanOrEqual(0.3);
      expect(c.hard / c.totalQuestions, type).toBeLessThanOrEqual(0.4);
    }
    expect(paperConfig('ipm', 5)).toMatchObject({ totalQuestions: 40, easy: 2, medium: 24, hard: 14 });
  });

  it('leaves the other grades on the old mix', () => {
    for (const grade of [2, 3, 6, 7, 8, 9]) {
      for (const type of TYPES) expect(paperConfig(type, grade)).toEqual({ ...TEST_CONFIG[type] });
    }
  });

  it('never gives a slot a level it has no questions for, and passes that budget on', () => {
    const slots: BlueprintSlot[] = [
      { topicId: 'a', count: 3, easy: 0, medium: 0, hard: 0 },
      { topicId: 'b', count: 3, easy: 0, medium: 0, hard: 0 },
    ];
    // Topic a has no Hard questions; topic b has plenty of everything.
    const supply: SlotSupply = (slot, d) => (slot.topicId === 'a' && d === 'hard' ? 0 : 50);
    spreadDifficulty(slots, { totalQuestions: 6, timeLimitMs: 1, easy: 0, medium: 3, hard: 3 }, supply);
    expect(slots[0].hard).toBe(0);
    expect(slots[0].medium).toBe(3);
    expect(slots[1].hard).toBe(3);
  });

  for (const grade of [4, 5]) for (const switchOff of [false, true]) {
    it(`Grade ${grade}, ${switchOff ? 'switch off' : 'default'}: generated mocks from the bank hold the mix within bounds`, async () => {
      if (switchOff) vi.stubEnv('MOCK_AUDITED_WEIGHTS', 'off');
      const cfg = paperConfig('ipm', grade);
      for (let run = 0; run < 15; run++) {
        const paper = await generateMockPaper(`s${run}`, 'ipm', undefined, grade);
        const qs = paper.questions;
        expect(qs.length).toBe(40);
        expect(new Set(qs.map((q) => q.id)).size).toBe(40);
        const n = (d: string) => qs.filter((q) => q.difficulty === d).length;
        // Where a topic has no question at a level, that question moves to another
        // level; the Grade 5 bank has topics with no Hard questions, so a little room.
        expect(n('Easy')).toBeLessThanOrEqual(cfg.easy + 1);
        expect(n('Hard')).toBeGreaterThanOrEqual(cfg.hard - (grade === 5 ? 3 : 1));
        // Easy questions open the paper, Hard ones close it.
        const order = qs.map((q) => ['Easy', 'Medium', 'Hard'].indexOf(q.difficulty));
        expect(order.slice().sort((a, b) => a - b)).toEqual(order);
      }
    });
  }
});

// ── Pools ────────────────────────────────────────────────────────────────────

describe('every slot has enough questions to draw from', () => {
  // A slot's pool: every question it may draw at any level, with the default
  // switches. At least 8 per question the slot puts on a 40-question mock, and
  // never under 15, so a week of daily mocks does not repeat a question.
  //
  // Known gaps in the bank (topic audit: under-supplied for their marks), held to a
  // lower floor of 10 until the bank grows. Remove a topic from this list once it
  // clears the normal floor: the last test below fails until then.
  // Empty since Jan 2027: Speed (15) and Profit & loss (10) were listed here until the
  // exam-level G5B questions (scripts/authoring/build_g5_exam.py) took both pools past
  // their normal floors (16 and 15).
  const KNOWN_THIN: Record<string, true> = {};
  const floorFor = (node: string, per40: number) => (KNOWN_THIN[node] ? 10 : Math.max(15, Math.ceil(8 * per40)));
  const poolOf = (grade: number, id: string) => {
    const node = nodeOf(grade, id);
    return slotPool(grade, { topicId: node.dbTopicId, subTopicKey: node.subTopicKey }).length;
  };

  for (const grade of [4, 5]) {
    for (const audited of [false, true]) {
      it(`Grade ${grade}, ${audited ? 'audited (default)' : 'blueprint (switch off)'} shape`, () => {
        for (const row of paperShape(grade, audited)!) {
          const per40 = audited ? row.weight * 40 : row.weight;
          const size = poolOf(grade, row.node);
          const floor = floorFor(row.node, per40);
          expect(size, `${row.node}: ${size} < ${floor}`).toBeGreaterThanOrEqual(floor);
        }
      });
    }
  }

  it('lists as thin only the topics that still are under the default shape', () => {
    for (const id of Object.keys(KNOWN_THIN)) {
      const per40 = paperShape(5, true)!.find((r) => r.node === id)!.weight * 40;
      expect(poolOf(5, id), id).toBeLessThan(Math.max(15, Math.ceil(8 * per40)));
    }
  });

  it('can draw the exam-level G5B questions (Speed, Profit & loss, Interest, Area), Hard ones included', async () => {
    const g5b = BANK[5].filter((q) => q.id.startsWith('G5B_'));
    const NODES = ['gr5_speed', 'gr5_profitloss', 'gr5_interest', 'gr5_area'];
    expect(g5b.length).toBeGreaterThanOrEqual(250);
    for (const q of g5b) {
      expect(NODES, q.id).toContain(q.node);
      // Mocks may use them, they are not past papers, and practice's serve filter keeps them.
      expect(isMockEligibleSource(q.source), q.id).toBe(true);
      expect(isPastPaperSource(q.source), q.id).toBe(false);
      expect(q.difficulty === 'Medium' || q.difficulty === 'Hard', q.id).toBe(true);
    }
    for (const id of NODES) {
      const node = nodeOf(5, id);
      const pool = slotPool(5, { topicId: node.dbTopicId, subTopicKey: node.subTopicKey });
      expect(pool.filter((q) => q.id.startsWith('G5B_') && q.difficulty === 'Hard').length, id).toBeGreaterThanOrEqual(25);
    }
    const drawn = new Set<string>();
    for (let run = 0; run < 15; run++) {
      const paper = await generateMockPaper(`g5b${run}`, 'ipm', undefined, 5);
      for (const q of paper.questions) if (q.id.startsWith('G5B_')) drawn.add(q.id.split('_')[1]);
    }
    expect(Array.from(drawn).sort()).toEqual(['AREA', 'INTEREST', 'PROFITLOSS', 'SPEED']);
  });

  it('draws Easy and Medium from every eligible source, not only hand-crafted ones', async () => {
    const sources = new Set<string>();
    for (let run = 0; run < 10; run++) {
      const paper = await generateMockPaper(`s${run}`, 'ipm', undefined, 4);
      for (const q of paper.questions) if (q.difficulty !== 'Hard') sources.add(q.source);
    }
    expect(sources.has('hand_crafted')).toBe(true);
    expect(Array.from(sources).some((s) => s !== 'hand_crafted')).toBe(true);
  });
});

// ── Exclusions ───────────────────────────────────────────────────────────────

describe('generated tests keep their exclusions', () => {
  it('leaves out AI-written and textbook questions by default, and past papers always', () => {
    expect(isMockEligibleSource('hand_crafted')).toBe(true);
    expect(isMockEligibleSource('g4_authored')).toBe(true);
    expect(isMockEligibleSource('variant_generator_phase2')).toBe(true);
    expect(isMockEligibleSource('ai_generated')).toBe(false);
    expect(isMockEligibleSource('ipm_textbook')).toBe(false);
    expect(isMockEligibleSource('g5_final_2019')).toBe(false);
    expect(isMockEligibleSource('previous_year_2016')).toBe(false);
    expect(isMockEligibleSource('g4_mse_final_2022')).toBe(false);
  });

  it('lets textbook questions in only with AI_TEXTBOOK_SERVE, AI-written only with both of their switches', () => {
    vi.stubEnv('AI_TEXTBOOK_SERVE', 'on');
    expect(isMockEligibleSource('ipm_textbook')).toBe(true);
    expect(isMockEligibleSource('ai_generated')).toBe(false);
    vi.stubEnv('AI_QUESTIONS_SERVE', 'on');
    expect(isMockEligibleSource('ai_generated')).toBe(false);
    vi.stubEnv('EQUAL_SURFACING', 'on');
    expect(isMockEligibleSource('ai_generated')).toBe(true);
    // Past papers stay reserved for the past-paper sittings whatever the switches.
    expect(isMockEligibleSource('g5_final_2019')).toBe(false);
    expect(isMockEligibleSource('g4_mse_final_2022')).toBe(false);
  });

  for (const grade of [4, 5]) {
    for (const type of ['quick', 'ipm'] as const) {
      it(`Grade ${grade} ${type}: no past-paper, AI-written, textbook, Data Handling or extra-practice question`, async () => {
        const extra = extraTopicKeys(grade);
        for (let run = 0; run < 10; run++) {
          const paper = await generateMockPaper(`s${run}`, type, undefined, grade);
          expect(paper.questions.length).toBe(TEST_CONFIG[type].totalQuestions);
          for (const q of paper.questions) {
            expect(isPastPaperSource(q.source), q.id).toBe(false);
            expect(q.source).not.toBe('ai_generated');
            expect(q.source).not.toBe('ipm_textbook');
            expect(q.topicId).not.toBe('dh');
            expect(isExtraPracticeQuestion(q.subTopic, extra), q.id).toBe(false);
            // The results review must have a worked solution to show (audit B8).
            expect(realStepCount(q.stepByStep), `${q.id} has no worked solution`).toBeGreaterThan(0);
          }
        }
      });
    }
  }

  it('never draws a question with no real worked solution (a step that only names the letter does not count)', async () => {
    const fake = { ...BANK[4][0], id: 'FAKE_NO_STEPS', stepByStep: JSON.stringify([{ step: 1, text: 'The answer is C.' }]) };
    expect(hasServedWorkedSolution(fake)).toBe(false);
    expect(hasServedWorkedSolution({ ...fake, stepByStep: '[]' })).toBe(false);
    expect(hasServedWorkedSolution({ ...fake, stepByStep: JSON.stringify([{ step: 1, text: '6 x 7 = 42' }]) })).toBe(true);
    // Served alongside the whole Grade 4 bank, it never reaches a paper.
    vi.mocked(prisma.question.findMany).mockImplementation(
      ((args: { where: Where }) => Promise.resolve(applyWhere([fake, ...ALL_ROWS], args.where))) as never,
    );
    for (let run = 0; run < 10; run++) {
      const paper = await generateMockPaper(`s${run}`, 'ipm', undefined, 4);
      expect(paper.questions.map((q) => q.id)).not.toContain('FAKE_NO_STEPS');
    }
  });
});

// ── Recent tests ─────────────────────────────────────────────────────────────

describe('a new test avoids the child\'s recent tests', () => {
  it('picks an unseen question first, then the one seen longest ago', () => {
    const pool = [{ id: 'a' }, { id: 'b' }, { id: 'c' }];
    const seen = new Map([['a', 0], ['b', 3]]);
    expect(pickFresh(pool, new Set(), seen)).toEqual({ question: { id: 'c' }, unseen: true });
    expect(pickFresh(pool, new Set(['c']), seen)).toEqual({ question: { id: 'b' }, unseen: false });
    expect(pickFresh(pool, new Set(['b', 'c']), seen)).toEqual({ question: { id: 'a' }, unseen: false });
    expect(pickFresh(pool, new Set(['a', 'b', 'c']), seen)).toBeNull();
  });

  it('repeats nothing from the last mock when the bank has enough (Grade 4)', async () => {
    const first = await generateMockPaper('s', 'ipm', undefined, 4);
    seenTests = [{ responses: first.questions.map((q) => ({ questionId: q.id })) }];
    const second = await generateMockPaper('s', 'ipm', undefined, 4);
    const before = new Set(first.questions.map((q) => q.id));
    expect(second.questions.filter((q) => before.has(q.id))).toEqual([]);
  });

  it('asks for recent generated tests of any status, past papers left out', async () => {
    await generateMockPaper('kid', 'quick', undefined, 4);
    const args = vi.mocked(prisma.mockTest.findMany).mock.calls.at(-1)![0] as unknown as {
      where: { studentId: string; status?: unknown; type: { not: string } }; take: number;
    };
    expect(args.where.studentId).toBe('kid');
    expect(args.where.status).toBeUndefined();
    expect(args.where.type).toEqual({ not: 'pyq' });
    expect(args.take).toBeGreaterThanOrEqual(10);
  });
});
