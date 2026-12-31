import { describe, expect, it } from 'vitest';
import * as React from 'react';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { isExamReadinessShown } from '@/lib/examReadiness';
import { groupTopicsByBand, progressFacts, showsReadiness } from '@/lib/student/progressView';
import type { ProgressTopic } from '@/lib/student/progressView';
import ProgressView, { type ProgressData } from '@/app/(app)/progress/ProgressView';
import ReportView from '@/app/(app)/progress/report/ReportView';

// Vitest compiles JSX with the classic runtime (see components/ui/__tests__/icon.test.ts).
Object.assign(globalThis, { React });

function topic(id: string, correct: number, attempted: number): ProgressTopic {
  return { id, name: `Topic ${id}`, attempted, correct, href: `/practice/${id}` };
}

describe('isExamReadinessShown', () => {
  it('is off unless EXAM_READINESS is exactly "on" (any case, spaces ignored)', () => {
    expect(isExamReadinessShown({})).toBe(false);
    expect(isExamReadinessShown({ EXAM_READINESS: '' })).toBe(false);
    expect(isExamReadinessShown({ EXAM_READINESS: 'off' })).toBe(false);
    expect(isExamReadinessShown({ EXAM_READINESS: 'true' })).toBe(false);
    expect(isExamReadinessShown({ EXAM_READINESS: '1' })).toBe(false);
    expect(isExamReadinessShown({ EXAM_READINESS: 'on' })).toBe(true);
    expect(isExamReadinessShown({ EXAM_READINESS: ' ON ' })).toBe(true);
  });
});

describe('showsReadiness', () => {
  it('needs the server to say true; a missing or odd field keeps the score hidden', () => {
    expect(showsReadiness({})).toBe(false);
    expect(showsReadiness({ examReadinessShown: false })).toBe(false);
    expect(showsReadiness({ examReadinessShown: 'true' })).toBe(false);
    expect(showsReadiness({ examReadinessShown: 1 })).toBe(false);
    expect(showsReadiness({ examReadinessShown: true })).toBe(true);
  });
});

describe('progressFacts', () => {
  // 1 Mastered (20 answers, all right), 1 Strong-ish, 1 started weakly, 21 not started.
  const topics: ProgressTopic[] = [
    topic('a', 20, 20),
    topic('b', 17, 20),
    topic('c', 1, 4),
    ...Array.from({ length: 21 }, (_, i) => topic(`n${i}`, 0, 0)),
  ];
  const groups = groupTopicsByBand(topics);

  it('counts topics started out of all, topics Strong or Mastered, and says when there is no test', () => {
    const facts = progressFacts(groups, null);
    expect(facts.map((f) => f.id)).toEqual(['started', 'strong', 'test']);
    expect(facts[0].text).toBe('3 of 24 topics started');
    expect(facts[1].text).toMatch(/^[12] topics? Strong or Mastered$/);
    expect(facts[2].text).toBe('No practice test yet');
  });

  it('shows the last test as right answers out of its questions', () => {
    expect(progressFacts(groups, { score: 23, totalQuestions: 40 })[2].text).toBe('Last test: 23 of 40 right');
  });

  it('never shows a nonsense test line', () => {
    expect(progressFacts(groups, { score: 5, totalQuestions: 0 })[2].text).toBe('No practice test yet');
    expect(progressFacts(groups, { score: -1, totalQuestions: 10 })[2].text).toBe('No practice test yet');
    expect(progressFacts(groups, { score: 50, totalQuestions: 40 })[2].text).toBe('Last test: 40 of 40 right');
  });

  it('uses the singular for one topic, and works with nothing at all', () => {
    const one = groupTopicsByBand([topic('a', 0, 1)]);
    expect(progressFacts(one, undefined)[0].text).toBe('1 of 1 topic started');
    expect(progressFacts(one, undefined)[1].text).toBe('0 topics Strong or Mastered');
    expect(progressFacts([], null)[0].text).toBe('0 of 0 topics started');
  });

  it('is plain facts: never a score out of 100 or a readiness word', () => {
    progressFacts(groups, { score: 30, totalQuestions: 40 }).forEach((f) => {
      expect(f.text).not.toMatch(/out of 100|ready|readiness/i);
    });
  });
});

// ── The two screens ─────────────────────────────────────────────────────────

function sampleData(extra: Partial<ProgressData> = {}): ProgressData {
  return {
    student: { id: 's1', name: 'Asha', grade: 4 } as ProgressData['student'],
    stats: { totalSolved: 12, topicsMastered: 0, streakDays: 3, totalLifetimeXP: 0 },
    topics: [
      { id: 'ch01-05', name: 'Numbers', attempted: 10, correct: 8, mastery: 'Practicing' },
      { id: 'ch06', name: 'Factors', attempted: 0, correct: 0, mastery: 'NotStarted' },
    ] as unknown as ProgressData['topics'],
    weeklyData: [{ date: 'Mon', count: 3 }],
    weakestTopicId: null,
    weakestTopicName: null,
    recentActivity: [],
    subscriptionTier: 3,
    ...extra,
  };
}

function progressHtml(data: ProgressData): string {
  return renderToStaticMarkup(createElement(ProgressView, { data, lately: [] }));
}

function reportHtml(data: ProgressData): string {
  const noop = () => {};
  return renderToStaticMarkup(
    createElement(ReportView, {
      data, dateStr: '31 December 2026', shareUrl: '', copied: false, copyFailed: false, onCopy: noop, onBack: noop,
    }),
  );
}

describe('Progress screen and report: the readiness score is hidden by default', () => {
  it('Progress shows the facts, not the score, when the server does not allow it', () => {
    const html = progressHtml(sampleData({ lastMockTest: { score: 7, totalQuestions: 10 } }));
    expect(html).toContain('data-testid="progress-facts"');
    expect(html).toContain('1 of 2 topics started');
    expect(html).toContain('Last test: 7 of 10 right');
    expect(html).not.toContain('How ready am I for the exam?');
    expect(html).not.toMatch(/out of 100/);
  });

  it('Progress shows the old score again only with examReadinessShown: true', () => {
    const html = progressHtml(sampleData({ examReadinessShown: true }));
    expect(html).toContain('How ready am I for the exam?');
    expect(html).toMatch(/\d+ out of 100/);
    expect(html).not.toContain('data-testid="progress-facts"');
  });

  it('the report shows topics and tests, not the score, by default', () => {
    const html = reportHtml(sampleData());
    expect(html).toContain('Topics and tests');
    expect(html).toContain('data-testid="report-facts"');
    expect(html).toContain('No practice test yet');
    expect(html).not.toContain('Exam readiness');
    expect(html).not.toMatch(/out of 100/);
  });

  it('the report shows the old score again only with examReadinessShown: true', () => {
    const html = reportHtml(sampleData({ examReadinessShown: true }));
    expect(html).toContain('Exam readiness');
    expect(html).toMatch(/\d+ out of 100/);
    expect(html).not.toContain('Topics and tests');
  });
});
