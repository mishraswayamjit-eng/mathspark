import { readdirSync, readFileSync } from 'fs';
import path from 'path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../db', () => import('../__mocks__/db'));

import { getNextQuestionWithLadder } from '../adaptive';
import { prisma } from '../__mocks__/db';
import { STRONG_START_READ } from '../practice/ladder';
import { chapterById, chapterFor, type Chapter } from '../chapters';

// "Pick a chapter": the chapter limits the topic's pool before the picker decides
// anything, on the ladder path and on the scoped path (TOPIC_LADDER=off).

interface BankRow {
  id: string;
  node?: string;
  subTopic?: string;
  questionText?: string;
  questionLatex?: string;
}

const BANK = new Map<string, BankRow>();
for (const file of readdirSync(path.join(process.cwd(), 'data', 'bank', 'grade5'))) {
  if (!file.endsWith('.json')) continue;
  const rows = JSON.parse(readFileSync(path.join(process.cwd(), 'data', 'bank', 'grade5', file), 'utf8')) as BankRow[];
  for (const r of rows) BANK.set(r.id, r);
}

const GEN = 'variant_generator_phase1';

/** A real Grade 5 Fractions question, as a database row, with a chosen difficulty. */
function row(id: string, difficulty = 'Easy') {
  const b = BANK.get(id);
  if (!b) throw new Error('not in the bank: ' + id);
  return {
    id,
    topicId: 'grade5',
    nodeId: 'gr5_fractions',
    subTopic: b.subTopic ?? '',
    questionText: b.questionText ?? '',
    questionLatex: b.questionLatex ?? '',
    difficulty,
    source: GEN,
  };
}

// Read by eye in src/lib/chapters/chapters.test.ts.
const OF = ['BOOST_EXT_G5_WS_B7_001_05', 'BOOST_EXT_G5_WS_B7_030_06', 'VAR2_EXT_G5_WS_B7_035_04_p2b'];
const BASICS = ['BOOST_EXT_G5_WS_B7_015_06', 'EXT_G5_WS_B7_008', 'VAR2_EXT_G5_WS_B7_017_04'];
const COMPARE = ['BOOST_EXT_G5_WS_B7_005_06', 'EXT_G5_FP_2019_019', 'VAR2_EXT_G5_WS_B7_035_01'];

type Row = ReturnType<typeof row>;

function pool(): Row[] {
  return [...OF, ...BASICS, ...COMPARE].map((id) => row(id));
}

const OF_CHAPTER = chapterById('gr5_fractions.of') as Chapter;

interface Answer {
  questionId: string;
  isCorrect: boolean;
  question: { subTopic: string; difficulty: string; source: string; nodeId: string };
}

function answer(r: Row, isCorrect: boolean): Answer {
  return { questionId: r.id, isCorrect, question: { subTopic: r.subTopic, difficulty: r.difficulty, source: r.source, nodeId: r.nodeId } };
}

/** Ladder reads: light pool, the child's answers on the topic, the earlier answers in the grade (`take: STRONG_START_READ`), the chosen row. */
function mockReads(rows: Row[], answers: Answer[] = []) {
  // The full-row read asks for ids (`id: { in: [...] }`): answer it as the database would.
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

beforeEach(() => {
  vi.clearAllMocks();
});

afterEach(() => {
  delete process.env.TOPIC_LADDER;
});

describe('the fixtures', () => {
  it('are in the chapters the test says', () => {
    for (const id of OF) expect(chapterFor(row(id))?.id).toBe('gr5_fractions.of');
    for (const id of BASICS) expect(chapterFor(row(id))?.id).toBe('gr5_fractions.basics');
    for (const id of COMPARE) expect(chapterFor(row(id))?.id).toBe('gr5_fractions.compare');
  });
});

describe('practice kept to a chapter (topic ladder)', () => {
  it('serves only the chapter’s questions', async () => {
    mockReads(pool());
    for (let i = 0; i < 25; i++) {
      const picked = await getNextQuestionWithLadder('s1', 'grade5', [], 'fraction', undefined, OF_CHAPTER);
      expect(OF).toContain(picked.question!.id);
      expect(picked.ladder).not.toBeNull();
    }
  });

  it('without a chapter, the whole topic is served as before', async () => {
    mockReads(pool());
    const seen = new Set<string>();
    for (let i = 0; i < 40; i++) {
      const picked = await getNextQuestionWithLadder('s1', 'grade5', [], 'fraction');
      seen.add(picked.question!.id);
    }
    expect(Array.from(seen).some((id) => OF.indexOf(id) === -1)).toBe(true);
  });

  it('reads the text columns only on the chapter path; the normal read is unchanged', async () => {
    mockReads(pool());
    await getNextQuestionWithLadder('s1', 'grade5', [], 'fraction');
    const plain = prisma.question.findMany.mock.calls[0][0];
    expect(plain.select).toEqual({ id: true, subTopic: true, difficulty: true, source: true, nodeId: true });

    vi.clearAllMocks();
    mockReads(pool());
    await getNextQuestionWithLadder('s1', 'grade5', [], 'fraction', undefined, OF_CHAPTER);
    const chapter = prisma.question.findMany.mock.calls[0][0];
    expect(chapter.select).toEqual({
      id: true, subTopic: true, difficulty: true, source: true, nodeId: true, questionText: true, questionLatex: true,
    });
    // The same `where`: the chapter is applied in code, after the read.
    expect(chapter.where).toEqual(plain.where);
  });

  it('still leaves out questions seen recently', async () => {
    const rows = pool();
    const byId = new Map(rows.map((r) => [r.id, r]));
    mockReads(rows, [answer(byId.get(OF[0])!, true), answer(byId.get(OF[1])!, false)]);
    for (let i = 0; i < 10; i++) {
      const picked = await getNextQuestionWithLadder('s1', 'grade5', [], 'fraction', undefined, OF_CHAPTER);
      expect(picked.question!.id).toBe(OF[2]);
      // One unseen question is left: nothing is being served again.
      expect(picked.servedAgain).toBe(false);
    }
  });

  it('when the chapter is used up it serves a chapter question again, then stops: never another chapter', async () => {
    const rows = pool();
    const byId = new Map(rows.map((r) => [r.id, r]));
    mockReads(rows, OF.map((id) => answer(byId.get(id)!, true)));

    // All seen in the window, one already in this lesson: one of the other two again.
    const again = await getNextQuestionWithLadder('s1', 'grade5', [OF[0]], 'fraction', undefined, OF_CHAPTER);
    expect([OF[1], OF[2]]).toContain(again.question!.id);
    // ...and the picker says it is serving one again (the child is told once).
    expect(again.servedAgain).toBe(true);

    // Every chapter question is in this lesson: nothing more, though other chapters have unseen questions.
    const none = await getNextQuestionWithLadder('s1', 'grade5', OF, 'fraction', undefined, OF_CHAPTER);
    expect(none.question).toBeNull();
  });

  it('places the child on the chapter’s ladder by their answers in the chapter only', async () => {
    const rows = [...OF.slice(0, 2).map((id) => row(id, 'Easy')), row(OF[2], 'Medium'), ...BASICS.map((id) => row(id, 'Easy'))];
    const byId = new Map(rows.map((r) => [r.id, r]));
    // Three right Warm-up answers, all in another chapter.
    const answers = BASICS.map((id) => answer(byId.get(id)!, true));

    mockReads(rows, answers);
    const topic = await getNextQuestionWithLadder('s1', 'grade5', [], 'fraction');
    expect(topic.ladder!.current).toBe(1); // the whole topic: on to Build

    mockReads(rows, answers);
    const chapter = await getNextQuestionWithLadder('s1', 'grade5', [], 'fraction', undefined, OF_CHAPTER);
    expect(chapter.ladder!.current).toBe(0); // the chapter: still Warm-up
    expect(OF.slice(0, 2)).toContain(chapter.question!.id);
  });

  it('a chapter is never used for whole-grade practice (no topic key)', async () => {
    mockReads(pool());
    const picked = await getNextQuestionWithLadder('s1', 'grade5', [], '', undefined, OF_CHAPTER);
    const plain = prisma.question.findMany.mock.calls[0][0];
    expect(plain.select).not.toHaveProperty('questionText');
    expect(picked.ladder).toBeNull();
  });
});

describe('practice kept to a chapter (TOPIC_LADDER=off, the scoped pick)', () => {
  it('serves only the chapter’s questions and reads the text columns only then', async () => {
    process.env.TOPIC_LADDER = 'off';
    mockReads(pool());
    for (let i = 0; i < 25; i++) {
      const picked = await getNextQuestionWithLadder('s1', 'grade5', [], 'fraction', undefined, OF_CHAPTER);
      expect(OF).toContain(picked.question!.id);
    }
    const chapterRead = prisma.question.findMany.mock.calls[0][0];
    expect(chapterRead.select).toEqual({ id: true, subTopic: true, nodeId: true, questionText: true, questionLatex: true });

    vi.clearAllMocks();
    mockReads(pool());
    await getNextQuestionWithLadder('s1', 'grade5', [], 'fraction');
    const plainRead = prisma.question.findMany.mock.calls[0][0];
    expect(plainRead.select).toEqual({ id: true, subTopic: true, nodeId: true });
    expect(plainRead.where).toEqual(chapterRead.where);
  });

  it('still leaves out seen questions, and stops when the chapter is all in this lesson', async () => {
    process.env.TOPIC_LADDER = 'off';
    const rows = pool();
    const byId = new Map(rows.map((r) => [r.id, r]));
    mockReads(rows, [answer(byId.get(OF[0])!, true), answer(byId.get(OF[1])!, true)]);
    const picked = await getNextQuestionWithLadder('s1', 'grade5', [], 'fraction', undefined, OF_CHAPTER);
    expect(picked.question!.id).toBe(OF[2]);

    const none = await getNextQuestionWithLadder('s1', 'grade5', OF, 'fraction', undefined, OF_CHAPTER);
    expect(none.question).toBeNull();
    expect(none.servedAgain).toBe(false);
  });

  it('says when the scoped pick serves a chapter question again (all seen), and not before', async () => {
    process.env.TOPIC_LADDER = 'off';
    const rows = pool();
    const byId = new Map(rows.map((r) => [r.id, r]));
    mockReads(rows, OF.map((id) => answer(byId.get(id)!, true)));
    const again = await getNextQuestionWithLadder('s1', 'grade5', [OF[0]], 'fraction', undefined, OF_CHAPTER);
    expect([OF[1], OF[2]]).toContain(again.question!.id);
    expect(again.servedAgain).toBe(true);

    mockReads(rows, [answer(byId.get(OF[0])!, true)]);
    const fresh = await getNextQuestionWithLadder('s1', 'grade5', [], 'fraction', undefined, OF_CHAPTER);
    expect(fresh.servedAgain).toBe(false);
  });
});
