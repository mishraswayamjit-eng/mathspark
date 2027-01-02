import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';

// Timed sets (src/lib/timedSet.ts, src/lib/timedSetPaper.ts): ten Medium/Hard questions of
// one topic at the exam's pace. The selection is pure and tested here without a database;
// the database read is checked against a mocked prisma.

const findMany = vi.fn();
const mockTestFindMany = vi.fn();
vi.mock('../db', () => ({
  prisma: {
    question: { findMany: (...a: unknown[]) => findMany(...a) },
    mockTest: { findMany: (...a: unknown[]) => mockTestFindMany(...a) },
  },
  USABLE_QUESTION_FILTER: { retired: false, questionText: { not: '' } },
}));
vi.mock('../logger', () => ({ logError: vi.fn() }));

import {
  TIMED_SET_SIZE,
  TIMED_SET_TYPE,
  pickTimedSet,
  timedSetAvailable,
  timedSetMinutes,
  timedSetNode,
  timedSetPool,
  timedSetSplit,
  timedSetTimeLimitMs,
  timedSetTopic,
  type TimedSetCandidate,
} from '../timedSet';
import {
  timedSetTimeLimit,
  clearTimedSetOfferCache,
  generateTimedSet,
  timedSetOfferFor,
} from '../timedSetPaper';
import { EXAM_PACE_MS_PER_QUESTION, TEST_CONFIG, examHardShare, isMockEligibleSource } from '../mockTest';
import { testTypeLabel } from '../testTypeLabel';

/** A Grade 5 question filed under `node` (its own nodeId), Medium by default. */
function q(id: string, over: Partial<TimedSetCandidate> = {}): TimedSetCandidate {
  return {
    id,
    topicId: 'grade5',
    subTopic: 'Grade 5 — Equations (equation)',
    nodeId: 'gr5_equations',
    difficulty: 'Medium',
    source: 'pdf_extracted',
    ...over,
  };
}

function many(n: number, prefix: string, over: Partial<TimedSetCandidate> = {}): TimedSetCandidate[] {
  return Array.from({ length: n }, (_, i) => q(`${prefix}${i}`, over));
}

/** Rows as the database gives them, each with a worked solution (a timed set, like a mock, needs one). */
function solved(rows: TimedSetCandidate[], steps: unknown[] = [{ text: 'Take 25 from both sides: 9x = 108.' }, { text: 'x = 12.' }]) {
  return rows.map((r) => ({ ...r, stepByStep: JSON.stringify(steps) }));
}

const EQUATIONS = { id: 'gr5_equations', grade: 5 };
const everySource = () => true;

afterEach(() => {
  vi.unstubAllEnvs();
});

describe('which topics can have a timed set', () => {
  it('a Grade 5 exam chapter can', () => {
    expect(timedSetNode('gr5_equations')?.id).toBe('gr5_equations');
    expect(timedSetNode(' gr5_fractions ')?.id).toBe('gr5_fractions');
  });

  it('an extra-practice topic, another grade, an unknown id or garbage cannot', () => {
    for (const bad of ['gr5_counting', 'gr5_mixed', 'gr4_fractions', 'gr6_percentages', 'nope', '', 'x'.repeat(65)]) {
      expect(timedSetNode(bad), bad).toBeNull();
    }
    for (const bad of [undefined, null, 5, {}, ['gr5_equations']]) {
      expect(timedSetNode(bad)).toBeNull();
    }
  });
});

describe('the questions a timed set may use', () => {
  it('keeps Medium and Hard only', () => {
    const rows = [q('m'), q('h', { difficulty: 'Hard' }), q('e', { difficulty: 'Easy' })];
    expect(timedSetPool(rows, EQUATIONS, everySource).map((r) => r.id)).toEqual(['m', 'h']);
  });

  it('keeps to the topic: a question filed under another topic is left out', () => {
    const rows = [
      q('own'),
      q('other', { nodeId: 'gr5_fractions', subTopic: 'Grade 5 — Fractions (fraction)' }),
      // No nodeId: its label decides (the same rule every per-topic count uses)
      q('label', { nodeId: null }),
      q('label-other', { nodeId: null, subTopic: 'Grade 5 — Decimals (decimal)' }),
      q('g4', { topicId: 'ch14', nodeId: null }),
    ];
    expect(timedSetPool(rows, EQUATIONS, everySource).map((r) => r.id)).toEqual(['own', 'label']);
  });

  it('leaves out every source a generated mock may not use', () => {
    const rows = [
      q('ok'),
      q('paper', { source: 'g5_final_2019' }),
      q('paper2', { source: 'official_ipm_2023' }),
      q('ai', { source: 'ai_generated' }),
      q('book', { source: 'ipm_textbook' }),
    ];
    // Serve flags off: past papers, AI-authored and textbook rows are all out.
    expect(timedSetPool(rows, EQUATIONS, isMockEligibleSource).map((r) => r.id)).toEqual(['ok']);

    // AI_TEXTBOOK_SERVE on: textbook rows come in; past papers never do.
    vi.stubEnv('AI_TEXTBOOK_SERVE', 'true');
    expect(timedSetPool(rows, EQUATIONS, isMockEligibleSource).map((r) => r.id)).toEqual(['ok', 'book']);

    // AI-authored rows need both EQUAL_SURFACING and AI_QUESTIONS_SERVE, as for a mock.
    vi.stubEnv('AI_QUESTIONS_SERVE', 'true');
    expect(timedSetPool(rows, EQUATIONS, isMockEligibleSource).map((r) => r.id)).toEqual(['ok', 'book']);
    vi.stubEnv('EQUAL_SURFACING', 'true');
    expect(timedSetPool(rows, EQUATIONS, isMockEligibleSource).map((r) => r.id)).toEqual(['ok', 'ai', 'book']);
  });

  it('counts each question once', () => {
    const rows = [q('a'), q('a'), q('b')];
    expect(timedSetPool(rows, EQUATIONS, everySource).map((r) => r.id)).toEqual(['a', 'b']);
  });
});

describe('a topic with fewer than ten eligible questions is not offered', () => {
  it('needs a whole set', () => {
    expect(TIMED_SET_SIZE).toBe(10);
    expect(timedSetAvailable(9)).toBe(false);
    expect(timedSetAvailable(10)).toBe(true);
  });

  it('never makes a short set', () => {
    expect(pickTimedSet(many(9, 'm'), { medium: 6, hard: 4 })).toEqual([]);
  });
});

describe('picking one set', () => {
  it('takes ten, never the same question twice, Medium first then Hard', () => {
    const pool = [...many(20, 'm'), ...many(20, 'h', { difficulty: 'Hard' })];
    for (let run = 0; run < 20; run++) {
      const set = pickTimedSet(pool, { medium: 6, hard: 4 });
      expect(set.length).toBe(10);
      expect(new Set(set.map((r) => r.id)).size).toBe(10);
      expect(set.filter((r) => r.difficulty === 'Medium').length).toBe(6);
      expect(set.filter((r) => r.difficulty === 'Hard').length).toBe(4);
      const firstHard = set.findIndex((r) => r.difficulty === 'Hard');
      expect(set.slice(firstHard).every((r) => r.difficulty === 'Hard')).toBe(true);
    }
  });

  it('a duplicate in the pool is still used once', () => {
    const pool = [...many(9, 'm'), q('m0')];
    expect(pickTimedSet(pool, { medium: 6, hard: 4 })).toEqual([]);
  });

  it('when one level runs short, the other fills the set', () => {
    const fewHard = pickTimedSet([...many(12, 'm'), ...many(2, 'h', { difficulty: 'Hard' })], { medium: 6, hard: 4 });
    expect(fewHard.length).toBe(10);
    expect(fewHard.filter((r) => r.difficulty === 'Hard').length).toBe(2);
    const fewMedium = pickTimedSet([...many(1, 'm'), ...many(15, 'h', { difficulty: 'Hard' })], { medium: 6, hard: 4 });
    expect(fewMedium.length).toBe(10);
    expect(fewMedium.filter((r) => r.difficulty === 'Medium').length).toBe(1);
  });

  it('puts questions the child has not met in a recent test first', () => {
    const pool = many(14, 'm');
    const seen = new Map<string, number>();
    for (let i = 0; i < 4; i++) seen.set(`m${i}`, 0);
    const set = pickTimedSet(pool, { medium: 10, hard: 0 }, seen);
    expect(set.map((r) => r.id).some((id) => seen.has(id))).toBe(false);
  });

  it('keeps the exam balance: about a third Hard in Grade 5', () => {
    expect(timedSetSplit(10, examHardShare(5))).toEqual({ medium: 6, hard: 4 });
    expect(timedSetSplit(10, 7)).toEqual({ medium: 5, hard: 5 });
  });
});

describe('the time rule', () => {
  it('is the exam pace the mocks use: 90 seconds a question, 15 minutes for ten', () => {
    expect(EXAM_PACE_MS_PER_QUESTION).toBe(90_000);
    expect(EXAM_PACE_MS_PER_QUESTION).toBe(TEST_CONFIG.ipm.timeLimitMs / TEST_CONFIG.ipm.totalQuestions);
    expect(timedSetTimeLimit()).toBe(15 * 60_000);
    expect(timedSetTimeLimitMs(10, EXAM_PACE_MS_PER_QUESTION)).toBe(900_000);
    expect(timedSetMinutes(timedSetTimeLimit())).toBe(15);
  });
});

describe('the topic of a finished set, and its name', () => {
  it('is the topic every question shares', () => {
    expect(timedSetTopic([q('a'), q('b', { nodeId: null })])?.id).toBe('gr5_equations');
  });

  it('is none when the questions are on different topics, or there are none', () => {
    expect(timedSetTopic([q('a'), q('b', { nodeId: 'gr5_fractions', subTopic: 'fraction' })])).toBeNull();
    expect(timedSetTopic([])).toBeNull();
  });

  it('is called a timed set, with or without past papers', () => {
    expect(TIMED_SET_TYPE).toBe('timed');
    expect(testTypeLabel('timed')).toBe('Timed set');
    expect(testTypeLabel('timed', false)).toBe('Timed set');
    expect(testTypeLabel('timed', false).toLowerCase()).not.toContain('past paper');
  });
});

describe('the database side', () => {
  beforeEach(() => {
    findMany.mockReset();
    mockTestFindMany.mockReset();
    clearTimedSetOfferCache();
  });

  it('reads Medium and Hard, usable rows, the mock sources only, of the topic\'s pool', async () => {
    findMany.mockResolvedValue(solved(many(12, 'm')));
    await timedSetOfferFor('gr5_equations');
    const where = findMany.mock.calls[0][0].where;
    expect(where.topicId).toBe('grade5');
    expect(where.difficulty).toEqual({ in: ['Medium', 'Hard'] });
    expect(where.retired).toBe(false);
    expect(where.source.notIn).toContain('ai_generated');
    expect(where.NOT).toContainEqual({ source: { startsWith: 'g5_final_' } });
  });

  it('offers a set only where the topic has ten', async () => {
    findMany.mockResolvedValueOnce(solved(many(10, 'm')));
    expect(await timedSetOfferFor('gr5_equations')).toEqual({ nodeId: 'gr5_equations', questions: 10, minutes: 15 });
    findMany.mockResolvedValueOnce(solved(many(9, 'm')));
    expect(await timedSetOfferFor('gr5_fractions')).toBeNull();
    // Not a timed-set topic: no read at all
    findMany.mockClear();
    expect(await timedSetOfferFor('gr5_mixed')).toBeNull();
    expect(findMany).not.toHaveBeenCalled();
  });

  it('leaves out questions with no worked solution, as a generated mock does', async () => {
    findMany.mockResolvedValueOnce([...solved(many(9, 'm')), ...solved(many(3, 'x'), [{ text: 'The answer is C.' }]), ...solved(many(2, 'y'), [])]);
    expect(await timedSetOfferFor('gr5_equations')).toBeNull();
  });

  it('a failed read offers nothing and is not cached', async () => {
    findMany.mockRejectedValueOnce(new Error('down'));
    expect(await timedSetOfferFor('gr5_equations')).toBeNull();
    findMany.mockResolvedValueOnce(solved(many(10, 'm')));
    expect(await timedSetOfferFor('gr5_equations')).not.toBeNull();
  });

  it('builds a set of ten from the pool, avoiding the recent tests', async () => {
    findMany.mockResolvedValue(solved([...many(12, 'm'), ...many(6, 'h', { difficulty: 'Hard' })]));
    mockTestFindMany.mockResolvedValue([{ responses: [{ questionId: 'm0' }, { questionId: 'm1' }] }]);
    const set = await generateTimedSet('s1', timedSetNode('gr5_equations')!);
    expect(set.totalQuestions).toBe(10);
    expect(set.timeLimitMs).toBe(15 * 60_000);
    const ids = set.questions.map((x) => x.id);
    expect(new Set(ids).size).toBe(10);
    expect(ids).not.toContain('m0');
    expect(ids).not.toContain('m1');
  });

  it('builds nothing for a topic that cannot fill a set', async () => {
    findMany.mockResolvedValue(solved(many(7, 'm')));
    mockTestFindMany.mockResolvedValue([]);
    const set = await generateTimedSet('s1', timedSetNode('gr5_equations')!);
    expect(set.totalQuestions).toBe(0);
    expect(set.questions).toEqual([]);
  });
});
