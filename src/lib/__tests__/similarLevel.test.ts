import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../db', () => import('../__mocks__/db'));

import { findSimilarQuestion } from '../similarQuestion';
import { prisma } from '../__mocks__/db';

// "Try one like it" during a session kept to a level ("Pick a level"): the similar
// question is of that level only. Without a level: the same level or one step, as before.

interface Row { id: string; topicId: string; subTopic: string; difficulty: string; nodeId: string | null }

function mock(rows: Row[]) {
  prisma.question.findUnique.mockResolvedValue({ nodeId: null });
  prisma.question.findMany.mockImplementation((args: { where: { difficulty?: { in: string[] }; subTopic?: unknown } }) => {
    const allowed = args.where.difficulty ? args.where.difficulty.in : null;
    return Promise.resolve(rows.filter((r) => !allowed || allowed.indexOf(r.difficulty) !== -1));
  });
}

beforeEach(() => vi.clearAllMocks());

describe('findSimilarQuestion with a pinned level', () => {
  it('asks only for the pinned level, whatever the answer was', async () => {
    mock([{ id: 'h1', topicId: 'ch11', subTopic: 'Decimals', difficulty: 'Hard', nodeId: null }]);
    const q = await findSimilarQuestion(
      { questionId: 'x', subTopic: 'Decimals', topicId: 'ch11', difficulty: 'Hard', wasCorrect: false, level: 'hard' },
      [],
    );
    expect(q!.id).toBe('h1');
    for (const call of prisma.question.findMany.mock.calls) {
      const where = call[0].where;
      if (where.difficulty) expect(where.difficulty).toEqual({ in: ['Hard'] });
    }
  });

  it('never falls back to another level', async () => {
    // Only Medium questions of the topic are left.
    mock([{ id: 'm1', topicId: 'grade5', subTopic: 'Fractions', difficulty: 'Medium', nodeId: null }]);
    const q = await findSimilarQuestion(
      { questionId: 'x', subTopic: 'Fractions', topicId: 'grade5', difficulty: 'Hard', wasCorrect: true, level: 'hard' },
      [],
    );
    expect(q).toBeNull();
  });

  it('without a level: a miss on Hard may give Medium, as before', async () => {
    mock([{ id: 'm1', topicId: 'ch11', subTopic: 'Decimals', difficulty: 'Medium', nodeId: null }]);
    const q = await findSimilarQuestion(
      { questionId: 'x', subTopic: 'Decimals', topicId: 'ch11', difficulty: 'Hard', wasCorrect: false },
      [],
    );
    expect(q!.id).toBe('m1');
  });
});
