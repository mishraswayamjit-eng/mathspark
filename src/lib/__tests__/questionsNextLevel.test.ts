import { readFileSync } from 'fs';
import path from 'path';
import { beforeEach, describe, expect, it, vi } from 'vitest';

// GET /api/questions/next with "Pick a level": the `level` parameter reaches the picker
// only when it is easy, medium or hard. Anything else is ignored: the call is exactly
// today's. A level that has run out answers 404 with `levelRunOut`.

const pick = vi.fn();
vi.mock('@/lib/adaptive', () => ({ getNextQuestionWithLadder: (...args: unknown[]) => pick(...args) }));
vi.mock('@/lib/studentAuth', () => ({ getAuthenticatedStudentId: () => Promise.resolve('s1') }));
vi.mock('@/lib/tierGate', () => ({ checkPracticeAccess: () => Promise.resolve(null), practiceBlockBody: () => ({}) }));
vi.mock('@/lib/figures/lookup', () => ({ withVisual: (q: unknown) => q }));
vi.mock('@/lib/logger', () => ({ logError: vi.fn() }));

import { GET } from '@/app/api/questions/next/route';
import { chapterById } from '@/lib/chapters';

function call(query: string) {
  return GET(new Request('http://localhost/api/questions/next?' + query));
}

beforeEach(() => {
  pick.mockReset();
  pick.mockResolvedValue({ question: { id: 'q1', stepByStep: '[]' }, ladder: null, servedAgain: false, levelRunOut: false });
});

describe('/api/questions/next: the level parameter', () => {
  it('passes a level to the picker', async () => {
    const res = await call('topicId=grade5&subTopic=fraction&level=hard&exclude=a');
    expect(res.status).toBe(200);
    expect(pick.mock.calls[0]).toEqual(['s1', 'grade5', ['a'], 'fraction', undefined, null, 'hard']);
  });

  it('combines with a chapter', async () => {
    await call('topicId=grade5&subTopic=fraction&chapter=gr5_fractions.of&level=easy');
    expect(pick.mock.calls[0]).toEqual(['s1', 'grade5', [], 'fraction', undefined, chapterById('gr5_fractions.of'), 'easy']);
  });

  it('works for a Grade 4 chapter topic (no topic key)', async () => {
    await call('topicId=ch11&level=medium');
    expect(pick.mock.calls[0]).toEqual(['s1', 'ch11', [], '', undefined, null, 'medium']);
  });

  it('ignores anything that is not a level: the call is exactly as before', async () => {
    for (const bad of ['mixed', 'Easy,Hard', 'expert', '', 'hard'.repeat(4)]) {
      pick.mockClear();
      const res = await call(`topicId=grade5&subTopic=fraction&level=${encodeURIComponent(bad)}`);
      expect(res.status, bad).toBe(200);
      expect(pick.mock.calls[0], bad).toEqual(['s1', 'grade5', [], 'fraction', undefined]);
    }
  });

  it('a level that has run out answers 404 with levelRunOut', async () => {
    pick.mockResolvedValue({ question: null, ladder: null, servedAgain: false, levelRunOut: true });
    const res = await call('topicId=grade5&subTopic=fraction&level=hard');
    expect(res.status).toBe(404);
    expect(await res.json()).toEqual({ error: 'No more questions available', levelRunOut: true, level: 'hard' });
  });

  it('without a level a used-up topic is the same 404 as before (no levelRunOut)', async () => {
    pick.mockResolvedValue({ question: null, ladder: null, servedAgain: false, levelRunOut: false });
    const res = await call('topicId=grade5&subTopic=fraction');
    expect(res.status).toBe(404);
    expect(await res.json()).toEqual({ error: 'No more questions available' });
  });
});

describe('grading, XP and mastery do not know about the level', () => {
  const root = process.cwd();
  it('the answer route never reads a level', () => {
    const src = readFileSync(path.join(root, 'src', 'app', 'api', 'attempts', 'route.ts'), 'utf8');
    expect(src).not.toMatch(/level=|levelForPractice|practice\/level/);
  });

  it('the practice screen does not send the level with an answer', () => {
    const src = readFileSync(path.join(root, 'src', 'app', '(app)', 'practice', '[topicId]', 'page.tsx'), 'utf8');
    // Every answer goes to /api/attempts as a JSON body built from the attempt payload.
    const payloadType = src.slice(src.indexOf('interface AttemptPayload'), src.indexOf('function readAttemptQueue'));
    expect(payloadType).not.toMatch(/level/i);
    // The level travels only in the question-fetch addresses.
    expect(src).not.toMatch(/\/api\/attempts[^\n]*level/);
  });
});
