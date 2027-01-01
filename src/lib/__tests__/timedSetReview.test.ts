import { describe, expect, it, vi } from 'vitest';
import * as React from 'react';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

// The review at the end of a timed set (the test results screen, src/lib/timedSet.ts):
// kind score words, opened on every question, titled with its topic, ways on back to the
// topic, and each question's verified steps or the "no worked solution yet" note with
// Ask Sparky. Mock test results keep their own words and links.

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn() }),
  usePathname: () => '/test/t1/results',
}));

import ResultsView, { reviewHasSolution } from '@/app/(app)/test/[testId]/results/ResultsView';
import { PastPapersSetting } from '@/components/pastPapers/PastPapersSetting';
import type { MockTestDetail, MockTestResponse, Question } from '@/types';

Object.assign(globalThis, { React });

function question(i: number, steps: unknown[]): Question {
  return {
    id: `q${i}`,
    topicId: 'grade5',
    subTopic: 'Grade 5 — Equations (equation)',
    nodeId: 'gr5_equations',
    difficulty: i < 6 ? 'Medium' : 'Hard',
    questionText: `Solve question ${i}`,
    questionLatex: '',
    option1: '1', option2: '2', option3: '3', option4: '4',
    correctAnswer: 'B',
    hint1: '', hint2: '', hint3: '',
    stepByStep: steps,
    misconceptionA: '', misconceptionB: '', misconceptionC: '', misconceptionD: '',
    source: 'pdf_extracted',
  } as unknown as Question;
}

function timedTest(type = 'timed'): MockTestDetail {
  const responses: MockTestResponse[] = Array.from({ length: 10 }, (_, i) => ({
    id: `r${i}`,
    mockTestId: 't1',
    questionId: `q${i}`,
    question: question(i, i % 2 === 0 ? [{ text: 'Take 25 from both sides: 9x = 108.' }, { text: 'Divide by 9: x = 12.' }] : []),
    questionNumber: i + 1,
    selectedAnswer: i < 7 ? 'B' : i < 9 ? 'A' : null,
    isCorrect: i < 7,
    timeTakenMs: 60_000,
    flagged: false,
  }));
  return {
    id: 't1',
    studentId: 's1',
    type: type as MockTestDetail['type'],
    totalQuestions: 10,
    timeLimitMs: 900_000,
    startedAt: '2027-01-01T10:00:00.000Z',
    completedAt: '2027-01-01T10:12:00.000Z',
    score: 7,
    accuracy: 0.7,
    status: 'completed',
    responses,
  };
}

function render(test: MockTestDetail, pastPapersOn = true): string {
  return renderToStaticMarkup(
    createElement(PastPapersSetting, {
      enabled: pastPapersOn,
      children: createElement(ResultsView, {
        test,
        shareInfo: { studentId: '', studentName: '' },
        showShare: false,
        onOpenShare: () => undefined,
        onCloseShare: () => undefined,
      }),
    }),
  );
}

describe('the review of a timed set', () => {
  it('is titled with its topic, opens on every question and leads back to the topic', () => {
    for (const on of [true, false]) {
      const html = render(timedTest(), on);
      expect(html).toContain('Timed set · Equations');
      expect(html).toContain('All questions');
      expect(html.match(/aria-expanded="false"/g)?.length).toBe(10);
      expect(html).toContain('href="/topic/gr5_equations"');
      expect(html).toContain('Another timed set');
      expect(html.toLowerCase()).not.toContain('past paper');
    }
  });

  it('gives the score in kind words', () => {
    const html = render(timedTest());
    expect(html).toContain('7/10');
    expect(html).toContain('You got 7 of 10 right.');
    expect(html).not.toMatch(/\b(wrong|incorrect|failed|error)\b/i);
  });

  it('a mock keeps its own title and links', () => {
    const html = render(timedTest('quick'));
    expect(html).toContain('Quick test');
    expect(html).not.toContain('Timed set');
    expect(html).toContain('How each topic went');
    expect(html).toContain('href="/test"');
  });
});

describe('which reviewed questions show a worked solution', () => {
  it('real steps do; none, a bare letter or filler get the note with Ask Sparky', () => {
    expect(reviewHasSolution(question(0, [{ text: 'Take 25 from both sides: 9x = 108.' }, { text: 'x = 12.' }]))).toBe(true);
    expect(reviewHasSolution(question(1, []))).toBe(false);
    expect(reviewHasSolution(question(2, [{ text: 'The answer is C.' }]))).toBe(false);
  });
});
