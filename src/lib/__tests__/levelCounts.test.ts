import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// The shared db mock stubs `aiSourceFilter` to {}; here the real rule is used (from the
// real switches), because the counts must follow the switches exactly as serving does.
vi.mock('../db', async () => {
  const mock = await import('../__mocks__/db');
  const flags = await import('../llm/featureFlags');
  return {
    ...mock,
    aiSourceFilter: () => {
      const excluded: string[] = [];
      if (!flags.isAiQuestionsServeEnabled()) excluded.push('ai_generated');
      if (!flags.isAiTextbookServeEnabled()) excluded.push('ipm_textbook');
      return excluded.length ? { source: { notIn: excluded } } : {};
    },
  };
});

import fs from 'node:fs';
import path from 'node:path';
import { prisma } from '../__mocks__/db';
import { clearLevelCountCache, levelCountsFor } from '../practice/levelCounts';
import { chaptersForNode } from '../chapters';

// Level availability: the counts are of the pool a pinned level draws from, with the
// generated-source switches applied exactly as serving applies them. The known cases:
// Grade 5 Operations (1) and Triangles had Easy questions only from switched-off sources
// (IPM textbook, AI-generated) until the G5C questions (Jan 2027) gave both their own Easy
// questions; the switches still add exactly the switched-off sources' Easy questions.

interface BankRow {
  id: string;
  node?: string;
  subTopic: string;
  difficulty: string;
  source: string;
  questionText: string;
  questionLatex?: string;
}

function bankRows(node: string): Array<BankRow & { topicId: string; nodeId: string }> {
  const file = path.join(process.cwd(), 'data', 'bank', 'grade5', `${node}.json`);
  const raw = JSON.parse(fs.readFileSync(file, 'utf8')) as BankRow[] | { questions: BankRow[] };
  const rows = Array.isArray(raw) ? raw : raw.questions;
  return rows.map((r) => ({ ...r, topicId: 'grade5', nodeId: node, questionLatex: r.questionLatex ?? '' }));
}

type Where = { source?: { notIn?: string[] } } & Record<string, unknown>;

/** The database read, as far as the counts depend on it: the source switches. */
function mockBank(rows: Array<{ source: string }>) {
  prisma.question.findMany.mockImplementation((args?: { where?: Where }) => {
    const notIn = args?.where?.source?.notIn ?? [];
    return Promise.resolve(rows.filter((r) => notIn.indexOf(r.source) === -1));
  });
}

const SWITCHES = ['AI_QUESTIONS_SERVE', 'AI_TEXTBOOK_SERVE'] as const;

beforeEach(() => {
  vi.clearAllMocks();
  clearLevelCountCache();
  for (const s of SWITCHES) delete process.env[s];
});

afterEach(() => {
  for (const s of SWITCHES) delete process.env[s];
});

/** Easy rows of a topic that are not from the given sources. */
function easyWithout(rows: Array<{ source: string; difficulty: string }>, sources: string[]): number {
  return rows.filter((r) => r.difficulty === 'Easy' && sources.indexOf(r.source) === -1).length;
}

describe('level counts for a topic page and the practice top bar', () => {
  it('Grade 5 Triangles: only the Easy questions of sources switched on', async () => {
    const rows = bankRows('gr5_triangles');
    mockBank(rows);
    const off = await levelCountsFor('grade5', 'triangle', false);
    expect(off).not.toBeNull();
    expect(off!.all.easy).toBe(easyWithout(rows, ['ai_generated', 'ipm_textbook']));
    expect(off!.all.medium).toBeGreaterThan(0);
    expect(off!.all.hard).toBeGreaterThan(0);

    process.env.AI_QUESTIONS_SERVE = 'on';
    clearLevelCountCache();
    const on = await levelCountsFor('grade5', 'triangle', false);
    expect(on!.all.easy).toBe(easyWithout(rows, ['ipm_textbook']));
    expect(on!.all.easy).toBeGreaterThan(off!.all.easy);
  });

  it('Grade 5 Operations (1): only the Easy questions of sources switched on', async () => {
    const rows = bankRows('gr5_operations1');
    mockBank(rows);
    const off = await levelCountsFor('grade5', 'addition', false);
    expect(off!.all.easy).toBe(easyWithout(rows, ['ai_generated', 'ipm_textbook']));

    process.env.AI_TEXTBOOK_SERVE = 'on';
    clearLevelCountCache();
    const on = await levelCountsFor('grade5', 'addition', false);
    expect(on!.all.easy).toBe(easyWithout(rows, ['ai_generated']));
    expect(on!.all.easy).toBeGreaterThan(off!.all.easy);
  });

  it('reads with the usable-row filter and the source switches, as serving does', async () => {
    mockBank([]);
    await levelCountsFor('grade5', 'fraction', false);
    const wheres = prisma.question.findMany.mock.calls.map((c) => (c[0] as { where: Where }).where);
    expect(wheres.length).toBeGreaterThan(0);
    for (const w of wheres) {
      expect(w.retired).toBe(false);
      expect(w.source).toEqual({ notIn: ['ai_generated', 'ipm_textbook'] });
    }
  });

  it('counts each chapter of a Grade 5 topic, and every chapter sums to at most the topic', async () => {
    mockBank(bankRows('gr5_fractions'));
    const counts = await levelCountsFor('grade5', 'fraction', true);
    expect(counts).not.toBeNull();
    const ids = chaptersForNode('gr5_fractions').map((c) => c.id);
    expect(Object.keys(counts!.chapters).length).toBeGreaterThan(0);
    for (const id of Object.keys(counts!.chapters)) expect(ids).toContain(id);
    for (const level of ['easy', 'medium', 'hard'] as const) {
      let sum = 0;
      for (const id of Object.keys(counts!.chapters)) sum += counts!.chapters[id][level];
      expect(sum).toBeLessThanOrEqual(counts!.all[level]);
    }
  });

  it('a failed read gives null (every level offered) and is not cached', async () => {
    prisma.question.findMany.mockRejectedValueOnce(new Error('down'));
    expect(await levelCountsFor('grade5', 'fraction', false)).toBeNull();
    mockBank([]);
    expect(await levelCountsFor('grade5', 'fraction', false)).toEqual({ all: { easy: 0, medium: 0, hard: 0 }, chapters: {} });
  });
});
