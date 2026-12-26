import { describe, it, expect, vi } from 'vitest';

vi.mock('../db', () => import('../__mocks__/db'));

import { TEST_GRACE_MS, answerDeadlineMs, isPastAnswerDeadline, gradeResponses } from '../mockTest';

const startedAt = new Date('2026-12-01T10:00:00.000Z');
const timeLimitMs = 20 * 60_000;
const test = { startedAt, timeLimitMs };

describe('mock test time limit', () => {
  it('takes answers until the time limit plus the grace', () => {
    const deadline = answerDeadlineMs(test);
    expect(deadline).toBe(startedAt.getTime() + timeLimitMs + TEST_GRACE_MS);
    expect(isPastAnswerDeadline(test, deadline)).toBe(false);
    expect(isPastAnswerDeadline(test, deadline + 1)).toBe(true);
    expect(isPastAnswerDeadline(test, startedAt.getTime() + 60_000)).toBe(false);
  });
});

describe('gradeResponses', () => {
  const deadline = answerDeadlineMs(test);
  const inTime = new Date(startedAt.getTime() + 5 * 60_000);
  const late = new Date(deadline + 1000);

  it('scores only answers saved in time', () => {
    const out = gradeResponses([
      { id: 'a', selectedAnswer: 'A', answeredAt: inTime, correctAnswer: 'A' },
      { id: 'b', selectedAnswer: 'B', answeredAt: inTime, correctAnswer: 'C' },
      { id: 'c', selectedAnswer: null, answeredAt: null, correctAnswer: 'D' },
      { id: 'd', selectedAnswer: 'D', answeredAt: late, correctAnswer: 'D' },
    ], deadline);
    expect(out.correctIds).toEqual(['a']);
    expect(out.notCorrectIds).toEqual(['b', 'c']);
    expect(out.lateIds).toEqual(['d']);
  });

  it('counts an answer saved before answeredAt was recorded', () => {
    const out = gradeResponses([
      { id: 'a', selectedAnswer: 'B', answeredAt: null, correctAnswer: 'B' },
    ], deadline);
    expect(out.correctIds).toEqual(['a']);
  });
});
