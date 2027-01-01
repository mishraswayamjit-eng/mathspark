import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as React from 'react';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { readFileSync } from 'fs';
import path from 'path';

// The PAST_PAPERS_ENABLED switch (src/lib/pastPapers.ts), in both states: default ON is
// today's behaviour; OFF hides the Tests screen's "Past papers" section and its labels and
// refuses to start a past-paper test with a kind line. Nothing else changes, and what
// practice and the mock tests serve is never touched. No database: prisma and the rest of
// the route's helpers are mocked.

Object.assign(globalThis, { React });

const findMany = vi.fn();
const findUnique = vi.fn();
const countResponses = vi.fn();
vi.mock('@/lib/db', () => ({
  prisma: {
    mockTest: { findMany: (...a: unknown[]) => findMany(...a), updateMany: vi.fn() },
    student: { findUnique: (...a: unknown[]) => findUnique(...a) },
    mockTestResponse: { count: (...a: unknown[]) => countResponses(...a) },
    $transaction: async (fn: (tx: unknown) => unknown) =>
      fn({
        mockTest: {
          findFirst: async () => null,
          create: async () => ({ id: 'test-new' }),
        },
      }),
  },
}));
const listPastPapers = vi.fn();
const generateMockPaper = vi.fn();
vi.mock('@/lib/mockTest', () => ({
  listPastPapers: (...a: unknown[]) => listPastPapers(...a),
  generateMockPaper: (...a: unknown[]) => generateMockPaper(...a),
  completeMockTest: vi.fn(),
  isPastAnswerDeadline: () => false,
  MOCK_TEST_XP_PER_CORRECT: 2,
}));
vi.mock('@/lib/leaderboard', () => ({ addWeeklyXP: vi.fn() }));
vi.mock('@/lib/logger', () => ({ logError: vi.fn() }));
const studentId = vi.fn();
vi.mock('@/lib/studentAuth', () => ({ getAuthenticatedStudentId: () => studentId() }));
vi.mock('@/lib/rateLimit', () => ({ checkRateLimit: () => true }));

import { GET, POST } from '@/app/api/mock-tests/route';
import {
  PAST_PAPERS_OFF_MESSAGE,
  PAST_PAPER_NEUTRAL_LABEL,
  isPastPapersEnabled,
  ladderWording,
  testsRowLine,
} from '../pastPapers';
import { testTypeLabel } from '../testTypeLabel';
import { EXAM_LABEL_LIKE, EXAM_LABEL_REAL } from '../practice/ladder';
import type { LadderInfo } from '../practice/ladderTypes';
import { practiceSummary } from '@/app/(app)/topic/[nodeId]/topicContent';
import TestHubView, { testLabel } from '@/app/(app)/test/TestHubView';
import { testTitle } from '@/app/(app)/test/[testId]/TestSessionView';
import { TOPIC_TREE } from '@/data/topicTree';
import { isExtraTopic } from '@/components/topics/TopicList';

const PAPERS = [{ year: 2019, questions: 40, fullSize: 40, minutes: 60 }];

afterEach(() => {
  vi.unstubAllEnvs();
});

describe('PAST_PAPERS_ENABLED', () => {
  it('is on when unset, empty or anything but an off word (today\'s behaviour)', () => {
    expect(isPastPapersEnabled({})).toBe(true);
    for (const v of ['', 'on', 'true', '1', 'yes', 'ON', 'maybe']) expect(isPastPapersEnabled({ PAST_PAPERS_ENABLED: v })).toBe(true);
  });

  it('is off for off, false, 0 or no, in any case and with spaces', () => {
    for (const v of ['off', 'OFF', ' Off ', 'false', 'FALSE', '0', 'no', ' No\n']) {
      expect(isPastPapersEnabled({ PAST_PAPERS_ENABLED: v })).toBe(false);
    }
  });

  it('reads process.env by default', () => {
    vi.stubEnv('PAST_PAPERS_ENABLED', 'off');
    expect(isPastPapersEnabled()).toBe(false);
    vi.stubEnv('PAST_PAPERS_ENABLED', 'on');
    expect(isPastPapersEnabled()).toBe(true);
  });

  it('the off message is kind (never Wrong, Incorrect, Failed or Error) and names no past paper', () => {
    expect(PAST_PAPERS_OFF_MESSAGE).not.toMatch(/wrong|incorrect|fail|error/i);
    expect(PAST_PAPERS_OFF_MESSAGE).not.toMatch(/past|paper|real|actual|year/i);
  });
});

describe('labels', () => {
  it('on: "Past paper" as today; off: a past-paper test is not called one', () => {
    expect(testTypeLabel('pyq')).toBe('Past paper');
    expect(testTypeLabel('pyq', true)).toBe('Past paper');
    expect(testTypeLabel('pyq', false)).toBe(PAST_PAPER_NEUTRAL_LABEL);
    expect(PAST_PAPER_NEUTRAL_LABEL).not.toMatch(/past|real|actual|ipm/i);
    expect(testLabel('pyq')).toBe('past paper');
    expect(testLabel('pyq', false)).toBe('test');
    expect(testTitle('pyq')).toBe('Past paper');
    expect(testTitle('pyq', false)).toBe('Test');
  });

  it('the other kinds of test keep their names in both states', () => {
    for (const on of [true, false]) {
      expect(testTypeLabel('quick', on)).toBe('Quick test');
      expect(testTypeLabel('ipm', on)).toBe('Full mock');
      expect(testLabel('ipm', on)).toBe('full mock');
      expect(testTitle('quick', on)).toBe('Quick test');
    }
  });

  it('the practice screen\'s Tests row', () => {
    expect(testsRowLine(true)).toBe('Quick test, full mock and past papers');
    expect(testsRowLine(false)).toBe('Quick test and full mock');
  });

  const ladder: LadderInfo = {
    topicLabel: 'Fractions',
    steps: [
      { id: 'warmup', label: 'Warm-up', done: true },
      { id: 'build', label: 'Build', done: true },
      { id: 'challenge', label: 'Challenge', done: true },
      { id: 'exam', label: EXAM_LABEL_REAL, done: false },
    ],
    current: 3,
    got: 1,
    needed: 3,
    complete: false,
  };

  it('the topic ladder: "Real exam" only while the switch is on; nothing else moves', () => {
    expect(ladderWording(ladder, true)).toBe(ladder);
    const off = ladderWording(ladder, false);
    expect(off.steps.map((s) => s.label)).toEqual(['Warm-up', 'Build', 'Challenge', EXAM_LABEL_LIKE]);
    expect({ ...off, steps: [] }).toEqual({ ...ladder, steps: [] });
    expect(off.steps.map((s) => s.done)).toEqual(ladder.steps.map((s) => s.done));
  });

  it('the topic page\'s practice line', () => {
    const node = TOPIC_TREE.find((n) => n.subTopicKey && !isExtraTopic(n));
    const extra = TOPIC_TREE.find((n) => n.subTopicKey && isExtraTopic(n));
    if (!node) throw new Error('the topic tree has no chapter topic');
    expect(practiceSummary(node)).toBe('Warm-up → Build → Challenge → Real exam questions');
    expect(practiceSummary(node, true)).toBe('Warm-up → Build → Challenge → Real exam questions');
    expect(practiceSummary(node, false)).toBe('Warm-up → Build → Challenge → Exam-style questions');
    if (extra) {
      expect(practiceSummary(extra, true)).toBe('Warm-up → Build → Challenge');
      expect(practiceSummary(extra, false)).toBe('Warm-up → Build → Challenge');
    }
  });
});

describe('the Tests screen', () => {
  const hub = (pastPapersOn?: boolean) =>
    renderToStaticMarkup(
      createElement(TestHubView, {
        grade: 5,
        ...(pastPapersOn === undefined ? {} : { pastPapersOn }),
        pastPapers: PAPERS,
        openTest: { testId: 't1', type: 'pyq', totalQuestions: 40, answered: 3 },
        pendingStart: null,
        busy: null,
        ending: false,
        error: '',
        onStart: () => undefined,
        onCarryOn: () => undefined,
        onEndOpenTest: () => undefined,
        onEndAndStartPending: () => undefined,
        onCancelPending: () => undefined,
      }),
    );

  it('on (the default): the past papers section is there, as today', () => {
    for (const html of [hub(), hub(true)]) {
      expect(html).toContain('Past papers');
      expect(html).toContain('IPM 2019');
      expect(html).toContain('You have a past paper open');
    }
  });

  it('off: no past papers section, no past-paper words; quick test and full mock unchanged', () => {
    const html = hub(false);
    expect(html).not.toMatch(/past paper|IPM 2019|actual IPM/i);
    expect(html).toContain('Start quick test');
    expect(html).toContain('Start full mock');
    expect(html).toContain('You have a test open');
  });
});

describe('GET and POST /api/mock-tests', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    studentId.mockResolvedValue('kid-1');
    findMany.mockResolvedValue([]);
    findUnique.mockResolvedValue({ id: 'kid-1', grade: 5 });
    countResponses.mockResolvedValue(0);
    listPastPapers.mockResolvedValue(PAPERS);
    generateMockPaper.mockResolvedValue({ questions: [{ id: 'q1' }], timeLimitMs: 60_000, totalQuestions: 1 });
  });

  const post = (body: unknown) =>
    POST(new Request('http://localhost/api/mock-tests', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
    }));

  it('on (the default): GET lists the past papers, as today', async () => {
    const res = await GET();
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ inProgress: null, grade: 5, pastPapersEnabled: true, pastPapers: PAPERS });
    expect(listPastPapers).toHaveBeenCalledWith(5);
  });

  it('off: GET says so and lists none, without reading the past papers', async () => {
    vi.stubEnv('PAST_PAPERS_ENABLED', 'off');
    const res = await GET();
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ inProgress: null, grade: 5, pastPapersEnabled: false, pastPapers: [] });
    expect(listPastPapers).not.toHaveBeenCalled();
  });

  it('on: a past paper this grade has is started', async () => {
    const res = await post({ type: 'pyq', year: 2019 });
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ testId: 'test-new', resumed: false });
    expect(generateMockPaper).toHaveBeenCalledWith('kid-1', 'pyq', undefined, 2019, 5);
  });

  it('off: starting a past paper gets the kind line (403), and nothing is read or created', async () => {
    vi.stubEnv('PAST_PAPERS_ENABLED', 'off');
    const res = await post({ type: 'pyq', year: 2019 });
    expect(res.status).toBe(403);
    expect(await res.json()).toEqual({ error: PAST_PAPERS_OFF_MESSAGE, unavailable: true });
    expect(findUnique).not.toHaveBeenCalled();
    expect(listPastPapers).not.toHaveBeenCalled();
    expect(generateMockPaper).not.toHaveBeenCalled();
  });

  it('off: a quick test and a full mock start exactly as before', async () => {
    vi.stubEnv('PAST_PAPERS_ENABLED', 'off');
    for (const type of ['quick', 'ipm']) {
      generateMockPaper.mockClear();
      const res = await post({ type });
      expect(res.status).toBe(200);
      expect(generateMockPaper).toHaveBeenCalledWith('kid-1', type, undefined, undefined, 5);
    }
  });
});

describe('wiring', () => {
  const code = (rel: string) => readFileSync(path.join(process.cwd(), rel), 'utf8');

  it('the app\'s layout hands the switch to the screens', () => {
    expect(code('src/app/(app)/layout.tsx')).toContain('<PastPapersSetting enabled={isPastPapersEnabled()}>');
  });

  it('the Tests screen passes the switch on and shows the 403 kind line as it is', () => {
    const page = code('src/app/(app)/test/page.tsx');
    expect(page).toContain('pastPapersOn={pastPapersOn}');
    expect(page).toContain('const plain = res.status === 400 || res.status === 403;');
  });

  it('every other place that names past papers follows the switch', () => {
    expect(code('src/app/(app)/practice/page.tsx')).toContain('sub={testsRowLine(pastPapersOn)}');
    expect(code('src/components/practice/TopicLadder.tsx')).toContain('ladderWording(given, pastPapersOn)');
    expect(code('src/app/(app)/topic/[nodeId]/page.tsx')).toContain('practiceSummary(node, isPastPapersEnabled())');
    expect(code('src/app/(app)/test/history/TestHistoryView.tsx')).toContain('testTypeLabel(type, pastPapersOn)');
    expect(code('src/app/(app)/test/[testId]/results/ResultsView.tsx')).toContain('testTypeLabel(test.type, pastPapersOn)');
    expect(code('src/app/(app)/test/[testId]/TestSessionView.tsx')).toContain('testTitle(type, pastPapersOn)');
    expect(code('src/lib/parentReport/buildReport.ts')).toContain('testTypeLabel(t.type, pastPapersOn)');
  });
});
