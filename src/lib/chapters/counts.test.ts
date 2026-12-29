import { readdirSync, readFileSync } from 'fs';
import path from 'path';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/lib/db', () => import('@/lib/__mocks__/db'));
vi.mock('@/lib/logger', () => ({ logError: vi.fn() }));

import { prisma } from '@/lib/__mocks__/db';
import { chapterCounts, chapterFor, chaptersForNode } from '@/lib/chapters';
import { chapterChoicesForNode, clearChapterCountCache } from '@/lib/chapters/counts';

interface BankRow {
  id: string;
  node?: string;
  subTopic?: string;
  questionText?: string;
  questionLatex?: string;
}

function bankTopic(nodeId: string) {
  const dir = path.join(process.cwd(), 'data', 'bank', 'grade5');
  const rows: BankRow[] = [];
  for (const file of readdirSync(dir)) {
    if (file.endsWith('.json')) rows.push(...(JSON.parse(readFileSync(path.join(dir, file), 'utf8')) as BankRow[]));
  }
  return rows
    .filter((r) => r.node === nodeId)
    .map((r) => ({ nodeId: r.node!, subTopic: r.subTopic ?? '', questionText: r.questionText ?? '', questionLatex: r.questionLatex ?? '' }));
}

const FRACTIONS = bankTopic('gr5_fractions');

beforeEach(() => {
  vi.clearAllMocks();
  prisma.question.findMany.mockReset();
  clearChapterCountCache();
});

describe('chapterChoicesForNode (topic page counts)', () => {
  it('counts the topic’s servable questions per chapter, in teaching order', async () => {
    prisma.question.findMany.mockResolvedValue(FRACTIONS);
    const rows = await chapterChoicesForNode('gr5_fractions');
    expect(rows).not.toBeNull();
    expect(rows!.map((r) => r.id)).toEqual(chaptersForNode('gr5_fractions').map((c) => c.id));
    const expected = chapterCounts('gr5_fractions', FRACTIONS).map((r) => r.count);
    expect(rows!.map((r) => r.count)).toEqual(expected);
    expect(rows!.reduce((n, r) => n + r.count, 0)).toBe(FRACTIONS.length);

    // One light read, of exactly what chapter practice draws from.
    expect(prisma.question.findMany).toHaveBeenCalledTimes(1);
    const args = prisma.question.findMany.mock.calls[0][0];
    expect(args.where).toMatchObject({ topicId: 'grade5', nodeId: 'gr5_fractions', retired: false });
    expect(args.select).toEqual({ nodeId: true, subTopic: true, questionText: true, questionLatex: true });
  });

  it('remembers a topic’s counts (one read per topic)', async () => {
    prisma.question.findMany.mockResolvedValue(FRACTIONS);
    await chapterChoicesForNode('gr5_fractions');
    await chapterChoicesForNode('gr5_fractions');
    expect(prisma.question.findMany).toHaveBeenCalledTimes(1);
  });

  it('shows no list, and reads nothing, for Grade 4, a one-chapter topic or an unknown topic', async () => {
    expect(await chapterChoicesForNode('gr4_fractions')).toBeNull();
    expect(await chapterChoicesForNode('gr5_triangles')).toBeNull();
    expect(await chapterChoicesForNode('nope')).toBeNull();
    expect(prisma.question.findMany).not.toHaveBeenCalled();
  });

  it('shows no list when fewer than two chapters have questions', async () => {
    const ofOnly = FRACTIONS.filter((q) => chapterFor(q)?.id === 'gr5_fractions.of');
    expect(ofOnly.length).toBeGreaterThan(0);
    prisma.question.findMany.mockResolvedValue(ofOnly);
    expect(await chapterChoicesForNode('gr5_fractions')).toBeNull();
  });

  it('a failed read gives no list and is not remembered', async () => {
    prisma.question.findMany.mockRejectedValueOnce(new Error('down'));
    expect(await chapterChoicesForNode('gr5_fractions')).toBeNull();
    prisma.question.findMany.mockResolvedValue(FRACTIONS);
    expect(await chapterChoicesForNode('gr5_fractions')).not.toBeNull();
    expect(prisma.question.findMany).toHaveBeenCalledTimes(2);
  });
});
