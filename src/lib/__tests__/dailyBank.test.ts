import { describe, it, expect, vi, beforeEach } from 'vitest';
import * as path from 'path';

vi.mock('../db', () => import('../__mocks__/db'));

import { prisma } from '../db';
import { loadBank, bankQuestionToRow } from '../../../scripts/bank/bankRows.mjs';
import { loadBankDaily, bankAnswerKey, toChallengeQuestions, type DailyRow } from '../dailyBank';
import { bankChallengeId, chooseServable, dailyPlanIds, DAILY_QUESTIONS } from '../dailyPlan';
import { gradeDailyChallenge, indiaDayOfYear } from '../dailyChallenge';

// Serving and marking a Grade 3/4/5 Daily Challenge: the questions and the key come
// from the database rows, a question that cannot be served is replaced by the next
// reserve, and a day with too few left rests ("come back tomorrow").

const ROOT = path.resolve(__dirname, '..', '..', '..');
const bank = loadBank(ROOT);
const rowById = new Map<string, DailyRow>();
for (const q of bank.questions) {
  const r = bankQuestionToRow(q);
  rowById.set(r.id, { ...r, nodeId: r.nodeId } as unknown as DailyRow);
}

const findMany = prisma.question.findMany as unknown as ReturnType<typeof vi.fn>;
const NOW = new Date('2027-03-10T06:00:00Z'); // 10 March, India time
const DAY = indiaDayOfYear(NOW);

/** The database answers with these planned rows (any not listed is "not servable"). */
function databaseHolds(ids: string[], change?: (r: DailyRow) => DailyRow) {
  findMany.mockImplementation(async (args: { where: { id: { in: string[] } } }) => {
    const wanted = new Set(args.where.id.in);
    const out: DailyRow[] = [];
    for (const id of ids) {
      const r = rowById.get(id);
      if (r && wanted.has(id)) out.push(change ? change({ ...r }) : r);
    }
    return out.reverse(); // the database's order is not the plan's
  });
}

beforeEach(() => {
  findMany.mockReset();
});

describe('chooseServable', () => {
  it('keeps plan order and fills gaps from the reserves', () => {
    const m = new Map([['a', 1], ['c', 3], ['d', 4], ['f', 6], ['g', 7]]);
    expect(chooseServable(['a', 'b', 'c', 'd', 'e', 'f', 'g'], m, 4)).toEqual([1, 3, 4, 6]);
    expect(chooseServable(['x', 'y'], m, 4)).toEqual([]);
  });
});

describe('bankChallengeId', () => {
  it('is short, names the day and changes with the questions', () => {
    const a = bankChallengeId(4, 7, ['Q1', 'Q2']);
    expect(a).toMatch(/^DC_G4_D007_[0-9a-f]{8}$/);
    expect(a.length).toBeLessThanOrEqual(40);
    expect(bankChallengeId(4, 7, ['Q1', 'Q2'])).toBe(a);
    expect(bankChallengeId(4, 7, ['Q1', 'Q3'])).not.toBe(a);
  });
});

describe('loadBankDaily', () => {
  it('is not used for grades played from stored copies', async () => {
    expect(await loadBankDaily(6, NOW)).toBeNull();
    expect(findMany).not.toHaveBeenCalled();
  });

  for (const grade of [3, 4, 5]) {
    it(`Grade ${grade}: serves today's five planned questions, in plan order, from the database`, async () => {
      const planned = dailyPlanIds(grade, DAY)!;
      databaseHolds(planned);
      const got = await loadBankDaily(grade, NOW);
      expect(got && got.kind).toBe('ok');
      if (!got || got.kind !== 'ok') return;
      expect(got.rows.map((r) => r.id)).toEqual(planned.slice(0, DAILY_QUESTIONS));
      expect(got.challengeId).toBe(bankChallengeId(grade, DAY, planned.slice(0, DAILY_QUESTIONS)));

      // Only servable rows are asked for: not retired, four options, no past paper, no switched-off source.
      const where = findMany.mock.calls[0][0].where;
      expect(where.retired).toBe(false);
      expect(where.option1).toEqual({ not: '' });
      expect(where.NOT).toContainEqual({ source: { startsWith: 'g4_mse_final_' } });
      expect(where.source.notIn).toContain('ai_generated');
    });
  }

  it('a question that cannot be served is replaced by the next reserve', async () => {
    const planned = dailyPlanIds(4, DAY)!;
    const gone = planned[1];
    databaseHolds(planned.filter((id) => id !== gone));
    const got = await loadBankDaily(4, NOW);
    if (!got || got.kind !== 'ok') throw new Error('expected a challenge');
    const expected = planned.filter((id) => id !== gone).slice(0, DAILY_QUESTIONS);
    expect(got.rows.map((r) => r.id)).toEqual(expected);
    expect(got.rows.map((r) => r.id)).toContain(planned[DAILY_QUESTIONS]); // the first reserve
  });

  it('marks against the database key, whatever it is now', async () => {
    const planned = dailyPlanIds(4, DAY)!;
    // The database's keys, say after a correction: every key is now 'D'.
    databaseHolds(planned, (r) => ({ ...r, correctAnswer: 'D' }));
    const got = await loadBankDaily(4, NOW);
    if (!got || got.kind !== 'ok') throw new Error('expected a challenge');
    const key = bankAnswerKey(got.rows);
    expect(key.every((k) => k.correctAnswer === 'D')).toBe(true);
    const mark = gradeDailyChallenge(key, ['D', 'D', 'D', 'D', 'D']);
    expect(mark && mark.score).toBe(5);
  });

  it('rests ("come back tomorrow") when too few of the day\'s questions can be served', async () => {
    const planned = dailyPlanIds(5, DAY)!;
    databaseHolds(planned.slice(0, 2));
    const got = await loadBankDaily(5, NOW);
    expect(got).toEqual({ kind: 'rest', dayOfYear: DAY });
  });

  it('never serves a row whose key is not a letter', async () => {
    const planned = dailyPlanIds(4, DAY)!;
    databaseHolds(planned, (r) => (r.id === planned[0] ? { ...r, correctAnswer: '' } : r));
    const got = await loadBankDaily(4, NOW);
    if (!got || got.kind !== 'ok') throw new Error('expected a challenge');
    expect(got.rows.map((r) => r.id)).not.toContain(planned[0]);
    expect(got.rows.length).toBe(DAILY_QUESTIONS);
  });
});

describe('toChallengeQuestions', () => {
  it('builds the screen\'s question shape from the database row', () => {
    const planned = dailyPlanIds(4, DAY)!;
    const rows = planned.slice(0, 2).map((id) => rowById.get(id)!);
    const identity = (<T,>(q: T) => q) as unknown as Parameters<typeof toChallengeQuestions>[1];
    const qs = toChallengeQuestions(rows, identity);
    expect(qs.length).toBe(2);
    expect(qs[0].questionNumber).toBe(1);
    expect(qs[0].sourceId).toBe(rows[0].id);
    expect(qs[0].questionText).toBe(rows[0].questionText);
    expect(qs[0].options.map((o) => o.text)).toEqual([rows[0].option1, rows[0].option2, rows[0].option3, rows[0].option4]);
    expect(qs[0].correctAnswer).toBe(rows[0].correctAnswer);
    expect(Array.isArray(qs[0].stepByStep)).toBe(true);
    // The mistake notes travel with the question (the screen gates them through kindNote).
    expect(qs[0].misconceptions).toEqual({
      A: rows[0].misconceptionA, B: rows[0].misconceptionB, C: rows[0].misconceptionC, D: rows[0].misconceptionD,
    });
  });
});
