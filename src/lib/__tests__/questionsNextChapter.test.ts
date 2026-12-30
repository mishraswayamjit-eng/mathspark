import { beforeEach, describe, expect, it, vi } from 'vitest';

// GET /api/questions/next with "Pick a chapter": the `chapter` parameter reaches the
// picker only when it is a known chapter of the very topic being practised, in a grade
// that offers chapters (Grade 5). Anything else is ignored: the call is exactly today's.

const pick = vi.fn();
vi.mock('@/lib/adaptive', () => ({ getNextQuestionWithLadder: (...args: unknown[]) => pick(...args) }));
vi.mock('@/lib/studentAuth', () => ({ getAuthenticatedStudentId: () => Promise.resolve('s1') }));
vi.mock('@/lib/tierGate', () => ({ checkPracticeAccess: () => Promise.resolve(null), practiceBlockBody: () => ({}) }));
vi.mock('@/lib/figures/lookup', () => ({ withVisual: (q: unknown) => q }));
vi.mock('@/lib/logger', () => ({ logError: vi.fn() }));

import { GET } from '@/app/api/questions/next/route';
import { chapterById, chaptersForNode } from '@/lib/chapters';

function call(query: string) {
  return GET(new Request('http://localhost/api/questions/next?' + query));
}

beforeEach(() => {
  pick.mockReset();
  pick.mockResolvedValue({ question: { id: 'q1', stepByStep: '[]' }, ladder: null });
});

describe('/api/questions/next: the chapter parameter', () => {
  it('passes a chapter of this topic to the picker', async () => {
    const res = await call('topicId=grade5&subTopic=fraction&chapter=gr5_fractions.of&exclude=a,b');
    expect(res.status).toBe(200);
    expect(pick).toHaveBeenCalledTimes(1);
    expect(pick.mock.calls[0]).toEqual(['s1', 'grade5', ['a', 'b'], 'fraction', undefined, chapterById('gr5_fractions.of')]);
  });

  it('without a chapter, calls the picker exactly as before', async () => {
    await call('topicId=grade5&subTopic=fraction&confidence=low');
    expect(pick.mock.calls[0]).toEqual(['s1', 'grade5', [], 'fraction', 'low']);
  });

  it('ignores an unknown chapter, another topic’s chapter, whole-grade practice, Grade 4 and a one-chapter topic', async () => {
    const g4 = chaptersForNode('gr4_fractions')[0].id;
    const single = chaptersForNode('gr5_triangles')[0].id;
    const queries = [
      'topicId=grade5&subTopic=fraction&chapter=gr5_fractions.nope',
      'topicId=grade5&subTopic=fraction&chapter=gr5_decimals.basics',
      'topicId=grade5&chapter=gr5_fractions.of',
      `topicId=ch07-08&chapter=${g4}`,
      `topicId=grade5&subTopic=triangle&chapter=${single}`,
    ];
    for (const q of queries) {
      pick.mockClear();
      const res = await call(q);
      expect(res.status, q).toBe(200);
      expect(pick.mock.calls[0].length, q).toBe(5);
    }
  });

  it('a used-up chapter ends the lesson the same way a used-up topic does (404)', async () => {
    pick.mockResolvedValue({ question: null, ladder: null });
    const res = await call('topicId=grade5&subTopic=fraction&chapter=gr5_fractions.of');
    expect(res.status).toBe(404);
  });

  it('says once the chapter is all seen (chapterAllSeen), only for a chapter', async () => {
    pick.mockResolvedValue({ question: { id: 'q1', stepByStep: '[]' }, ladder: null, servedAgain: true });
    const inChapter = await call('topicId=grade5&subTopic=fraction&chapter=gr5_fractions.of');
    expect(((await inChapter.json()) as { chapterAllSeen?: boolean }).chapterAllSeen).toBe(true);

    // The whole topic served again: no chapter, so no chapter message.
    const topic = await call('topicId=grade5&subTopic=fraction');
    expect(await topic.json()).not.toHaveProperty('chapterAllSeen');
  });

  it('says nothing while the chapter still has unseen questions', async () => {
    pick.mockResolvedValue({ question: { id: 'q1', stepByStep: '[]' }, ladder: null, servedAgain: false });
    const res = await call('topicId=grade5&subTopic=fraction&chapter=gr5_fractions.of');
    expect(await res.json()).not.toHaveProperty('chapterAllSeen');
  });
});
