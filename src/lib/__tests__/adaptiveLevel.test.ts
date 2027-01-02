import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../db', () => import('../__mocks__/db'));

import { getNextQuestionWithLadder } from '../adaptive';
import { prisma } from '../__mocks__/db';
import { STRONG_START_READ } from '../practice/ladder';
import { chapterById, chaptersForNode, type Chapter } from '../chapters';

// "Pick a level": with a level the picker serves only that difficulty, inside the same
// pool (topic, chapter, seen window), without the ladder, and never repeats. Without a
// level nothing changes. The picker only reads: grading, XP and mastery are not its work.

const GEN = 'variant_generator_phase1';

interface Row {
  id: string;
  topicId: string;
  nodeId: string;
  subTopic: string;
  questionText: string;
  questionLatex: string;
  difficulty: string;
  source: string;
}

function row(id: string, difficulty: string, nodeId = 'gr5_fractions', subTopic = 'Fractions'): Row {
  return { id, topicId: 'grade5', nodeId, subTopic, questionText: 'q ' + id, questionLatex: '', difficulty, source: GEN };
}

/** Four of each level in Fractions. */
function pool(): Row[] {
  const rows: Row[] = [];
  for (const d of ['Easy', 'Medium', 'Hard']) for (let i = 1; i <= 4; i++) rows.push(row(`${d[0]}${i}`, d));
  return rows;
}

interface Answer {
  questionId: string;
  isCorrect: boolean;
  question: { subTopic: string; difficulty: string; source: string; nodeId: string };
}

function answer(r: Row, isCorrect: boolean): Answer {
  return { questionId: r.id, isCorrect, question: { subTopic: r.subTopic, difficulty: r.difficulty, source: r.source, nodeId: r.nodeId } };
}

function mockReads(rows: Row[], answers: Answer[] = []) {
  prisma.question.findMany.mockImplementation((args?: { where?: { id?: { in?: string[] } } }) => {
    const ids = args && args.where && args.where.id && args.where.id.in;
    return Promise.resolve(ids ? rows.filter((r) => ids.indexOf(r.id) !== -1) : rows);
  });
  prisma.question.findUnique.mockImplementation((args: { where: { id: string } }) =>
    Promise.resolve(rows.filter((r) => r.id === args.where.id)[0] ?? null),
  );
  prisma.attempt.findMany.mockImplementation((args?: { take?: number; where?: { misconceptionType?: unknown } }) => {
    if (args && args.take === STRONG_START_READ) return Promise.resolve([]);
    if (args && args.where && args.where.misconceptionType) return Promise.resolve([]);
    return Promise.resolve(answers);
  });
  prisma.progress.findUnique.mockResolvedValue(null);
}

/** The picker never writes: no attempt, progress, XP or student change. */
function expectNoWrites() {
  expect(prisma.attempt.create).not.toHaveBeenCalled();
  expect(prisma.progress.upsert).not.toHaveBeenCalled();
  expect(prisma.student.update).not.toHaveBeenCalled();
  expect(prisma.student.updateMany).not.toHaveBeenCalled();
}

beforeEach(() => {
  vi.clearAllMocks();
});

afterEach(() => {
  delete process.env.TOPIC_LADDER;
});

describe('a pinned level on the topic ladder path (keyed grade, one topic)', () => {
  it('serves only that level, with no ladder, for every level', async () => {
    for (const [level, d] of [['easy', 'Easy'], ['medium', 'Medium'], ['hard', 'Hard']] as const) {
      mockReads(pool());
      for (let i = 0; i < 15; i++) {
        const picked = await getNextQuestionWithLadder('s1', 'grade5', [], 'fraction', undefined, null, level);
        expect(picked.question!.difficulty).toBe(d);
        expect(picked.ladder).toBeNull();
        expect(picked.levelRunOut).toBe(false);
      }
    }
    expectNoWrites();
  });

  it('a new child asking for Hard gets Hard straight away (the ladder would start at Easy)', async () => {
    mockReads(pool());
    const mixed = await getNextQuestionWithLadder('s1', 'grade5', [], 'fraction');
    expect(mixed.question!.difficulty).toBe('Easy');
    expect(mixed.ladder!.current).toBe(0);

    mockReads(pool());
    const hard = await getNextQuestionWithLadder('s1', 'grade5', [], 'fraction', undefined, null, 'hard');
    expect(hard.question!.difficulty).toBe('Hard');
  });

  it('is not moved by a run of misses or of right answers (no streak rule)', async () => {
    const rows = pool();
    const byId = new Map(rows.map((r) => [r.id, r]));
    // Three Hard misses in a row: Mixed would step back; a pinned Hard stays Hard.
    mockReads(rows, ['H1', 'H2', 'H3'].map((id) => answer(byId.get(id)!, false)));
    const afterMisses = await getNextQuestionWithLadder('s1', 'grade5', [], 'fraction', undefined, null, 'hard');
    expect(afterMisses.question!.id).toBe('H4');

    // Easy right answers in a row: a pinned Easy stays Easy.
    mockReads(rows, ['E1', 'E2', 'E3'].map((id) => answer(byId.get(id)!, true)));
    const afterRights = await getNextQuestionWithLadder('s1', 'grade5', [], 'fraction', undefined, null, 'easy');
    expect(afterRights.question!.id).toBe('E4');
  });

  it('serves unseen questions first: seen in the window or in this lesson are left out', async () => {
    const rows = pool();
    const byId = new Map(rows.map((r) => [r.id, r]));
    mockReads(rows, [answer(byId.get('M1')!, true), answer(byId.get('M2')!, false)]);
    for (let i = 0; i < 10; i++) {
      const picked = await getNextQuestionWithLadder('s1', 'grade5', ['M3'], 'fraction', undefined, null, 'medium');
      expect(picked.question!.id).toBe('M4');
    }
  });

  it('when the level runs out it stops and says so: no repeat, no other level', async () => {
    const rows = pool();
    const byId = new Map(rows.map((r) => [r.id, r]));
    mockReads(rows, ['H1', 'H2', 'H3'].map((id) => answer(byId.get(id)!, true)));
    const out = await getNextQuestionWithLadder('s1', 'grade5', ['H4'], 'fraction', undefined, null, 'hard');
    expect(out.question).toBeNull();
    expect(out.levelRunOut).toBe(true);
    expect(out.servedAgain).toBe(false);
    expectNoWrites();
  });

  it('a level the topic has no questions at is a run-out too', async () => {
    mockReads(pool().filter((r) => r.difficulty !== 'Hard'));
    const out = await getNextQuestionWithLadder('s1', 'grade5', [], 'fraction', undefined, null, 'hard');
    expect(out.question).toBeNull();
    expect(out.levelRunOut).toBe(true);
  });

  it('without a level nothing changes: the ladder still decides', async () => {
    mockReads(pool());
    const picked = await getNextQuestionWithLadder('s1', 'grade5', [], 'fraction');
    expect(picked.ladder).not.toBeNull();
    expect(picked.levelRunOut).toBe(false);
  });
});

describe('a pinned level with a chapter ("Pick a chapter" and "Pick a level" combine)', () => {
  // Real Grade 5 Fractions questions whose chapter the classifier knows (see adaptiveChapter.test.ts).
  const OF = ['BOOST_EXT_G5_WS_B7_001_05', 'BOOST_EXT_G5_WS_B7_030_06', 'VAR2_EXT_G5_WS_B7_035_04_p2b'];
  const BASICS = ['BOOST_EXT_G5_WS_B7_015_06', 'EXT_G5_WS_B7_008', 'VAR2_EXT_G5_WS_B7_017_04'];
  const OF_CHAPTER = chapterById('gr5_fractions.of') as Chapter;

  // The chapter classifier reads the real text, so the rows carry it from the bank.
  async function bankRow(id: string, difficulty: string): Promise<Row> {
    const { readdirSync, readFileSync } = await import('fs');
    const path = await import('path');
    const dir = path.join(process.cwd(), 'data', 'bank', 'grade5');
    for (const file of readdirSync(dir)) {
      if (!file.endsWith('.json')) continue;
      const rows = JSON.parse(readFileSync(path.join(dir, file), 'utf8')) as Array<{ id: string; subTopic?: string; questionText?: string; questionLatex?: string }>;
      const b = rows.find((r) => r.id === id);
      if (b) {
        return { ...row(id, difficulty), subTopic: b.subTopic ?? '', questionText: b.questionText ?? '', questionLatex: b.questionLatex ?? '' };
      }
    }
    throw new Error('not in the bank: ' + id);
  }

  it('serves only questions that are both in the chapter and at the level', async () => {
    expect(chaptersForNode('gr5_fractions').length).toBeGreaterThan(1);
    const rows = [
      await bankRow(OF[0], 'Hard'),
      await bankRow(OF[1], 'Easy'),
      await bankRow(OF[2], 'Hard'),
      ...(await Promise.all(BASICS.map((id) => bankRow(id, 'Hard')))),
    ];
    mockReads(rows);
    for (let i = 0; i < 20; i++) {
      const picked = await getNextQuestionWithLadder('s1', 'grade5', [], 'fraction', undefined, OF_CHAPTER, 'hard');
      expect([OF[0], OF[2]]).toContain(picked.question!.id);
    }
    // Both Hard chapter questions in this lesson: the level has run out in the chapter,
    // though other chapters still have Hard questions.
    mockReads(rows);
    const out = await getNextQuestionWithLadder('s1', 'grade5', [OF[0], OF[2]], 'fraction', undefined, OF_CHAPTER, 'hard');
    expect(out.question).toBeNull();
    expect(out.levelRunOut).toBe(true);
  });
});

describe('a pinned level on the scoped pick (TOPIC_LADDER=off, and chapter topics such as Grade 4)', () => {
  it('reads and serves only that level, ignoring mastery', async () => {
    process.env.TOPIC_LADDER = 'off';
    mockReads(pool());
    // "Mastered" would mostly pick Hard; a pinned Easy is Easy every time.
    prisma.progress.findUnique.mockResolvedValue({ mastery: 'Mastered' });
    for (let i = 0; i < 15; i++) {
      const picked = await getNextQuestionWithLadder('s1', 'grade5', [], 'fraction', 'high', null, 'easy');
      expect(picked.question!.difficulty).toBe('Easy');
    }
    // The light read asks the database for that difficulty only.
    const light = prisma.question.findMany.mock.calls[0][0];
    expect(light.where.difficulty).toBe('Easy');
    expectNoWrites();
  });

  it('without a level the read is exactly as before', async () => {
    process.env.TOPIC_LADDER = 'off';
    mockReads(pool());
    await getNextQuestionWithLadder('s1', 'grade5', [], 'fraction');
    const light = prisma.question.findMany.mock.calls[0][0];
    expect(light.where).not.toHaveProperty('difficulty');
  });

  it('runs out instead of serving a seen question again', async () => {
    process.env.TOPIC_LADDER = 'off';
    const rows = pool();
    const byId = new Map(rows.map((r) => [r.id, r]));
    mockReads(rows, ['M1', 'M2', 'M3', 'M4'].map((id) => answer(byId.get(id)!, true)));
    const out = await getNextQuestionWithLadder('s1', 'grade5', [], 'fraction', undefined, null, 'medium');
    expect(out.question).toBeNull();
    expect(out.levelRunOut).toBe(true);

    // Mixed, with the same answers, serves something (Medium used up, others left).
    mockReads(rows, ['M1', 'M2', 'M3', 'M4'].map((id) => answer(byId.get(id)!, true)));
    const mixed = await getNextQuestionWithLadder('s1', 'grade5', [], 'fraction');
    expect(mixed.question).not.toBeNull();
    expect(mixed.levelRunOut).toBe(false);
  });

  it('works on a Grade 4 chapter topic (no topic key)', async () => {
    const rows = pool().map((r) => ({ ...r, topicId: 'ch11', nodeId: '', subTopic: 'Decimals' }));
    mockReads(rows);
    for (let i = 0; i < 10; i++) {
      const picked = await getNextQuestionWithLadder('s1', 'ch11', [], '', undefined, null, 'hard');
      expect(picked.question!.difficulty).toBe('Hard');
      expect(picked.ladder).toBeNull();
    }
  });
});
