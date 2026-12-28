import { describe, expect, it } from 'vitest';
import {
  canRetry,
  retryAfterFirstAnswer,
  resultStage,
  resultView,
  sessionScore,
  sessionEndLine,
  RETRY_LINES,
  type RetryState,
} from '@/components/practice/helpLadder';

const BANNED = /\b(wrong|incorrect|failed|error)\b/i;

describe('second go after a first answer', () => {
  it('is offered after a miss on an ordinary question', () => {
    expect(canRetry({ correct: false, interactive: false, timedOut: false })).toBe(true);
    expect(retryAfterFirstAnswer({ correct: false, interactive: false, timedOut: false })).toBe('open');
  });

  it('is not offered after a right answer', () => {
    expect(retryAfterFirstAnswer({ correct: true, interactive: false, timedOut: false })).toBe('none');
  });

  it('is not offered when the speed drill ran out of time, or on tap and drag questions', () => {
    expect(retryAfterFirstAnswer({ correct: false, interactive: false, timedOut: true })).toBe('none');
    expect(retryAfterFirstAnswer({ correct: false, interactive: true, timedOut: false })).toBe('none');
  });
});

describe('resultStage', () => {
  it('a right first answer is always "right"', () => {
    const all: RetryState[] = ['none', 'open', 'right', 'missed', 'skipped'];
    for (const r of all) expect(resultStage(true, r)).toBe('right');
  });

  it('follows the second go after a miss', () => {
    expect(resultStage(false, 'open')).toBe('retry');
    expect(resultStage(false, 'right')).toBe('retryRight');
    expect(resultStage(false, 'missed')).toBe('retryMissed');
    expect(resultStage(false, 'skipped')).toBe('shown');
    expect(resultStage(false, 'none')).toBe('shown');
  });
});

describe('resultView', () => {
  const both = { lesson: true, steps: true };
  const neither = { lesson: false, steps: false };

  it('first miss: no answer, the hint and one more go, nothing else', () => {
    const v = resultView(false, 'open', both);
    expect(v.answerShown).toBe(false);
    expect(v.tryAgain).toBe(true);
    expect(v.lesson).toBe('none');
    expect(v.next).toBe('none');
    expect(v.steps).toBe('none');
    expect(v.line).toBe(RETRY_LINES.retry);
  });

  it('after the second go, the answer shows with the lesson as the one main action', () => {
    for (const r of ['right', 'missed', 'skipped'] as RetryState[]) {
      const v = resultView(false, r, both);
      expect(v.answerShown).toBe(true);
      expect(v.tryAgain).toBe(false);
      expect(v.lesson).toBe('primary');
      expect(v.next).toBe('secondary');
      expect(v.steps).toBe('open');
    }
  });

  it('with no lesson, "Next" is the main action', () => {
    const v = resultView(false, 'missed', neither);
    expect(v.lesson).toBe('none');
    expect(v.next).toBe('primary');
    expect(v.steps).toBe('none');
  });

  it('a right second go gets its own warm line and the good colour', () => {
    const v = resultView(false, 'right', both);
    expect(v.line).toBe('You got it this time! ⭐');
    expect(v.tone).toBe('good');
    expect(resultView(false, 'missed', both).tone).toBe('kind');
  });

  it('a miss with no second go (time ran out, tap question) shows the answer straight away', () => {
    const v = resultView(false, 'none', both);
    expect(v.stage).toBe('shown');
    expect(v.answerShown).toBe(true);
    expect(v.lesson).toBe('primary');
  });

  it('right first answer: "Next" in green, the lesson beside it, steps under More', () => {
    const v = resultView(true, 'none', both);
    expect(v.tone).toBe('good');
    expect(v.next).toBe('good');
    expect(v.lesson).toBe('secondary');
    expect(v.steps).toBe('more');
    expect(resultView(true, 'none', neither).lesson).toBe('none');
  });

  it('never has two primary buttons', () => {
    const states: RetryState[] = ['none', 'open', 'right', 'missed', 'skipped'];
    for (const first of [true, false]) {
      for (const r of states) {
        for (const lesson of [true, false]) {
          const v = resultView(first, r, { lesson, steps: true });
          const primaries = [v.lesson, v.next].filter((b) => b === 'primary').length;
          expect(primaries).toBeLessThanOrEqual(1);
          // Once the answer shows there is always a way on.
          if (v.answerShown) expect(v.next).not.toBe('none');
        }
      }
    }
  });

  it('never uses a harsh word', () => {
    for (const line of Object.values(RETRY_LINES)) expect(line).not.toMatch(BANNED);
  });
});

describe('session end', () => {
  it('counts right answers and the best run', () => {
    const r = [true, true, false, true, true, true, false].map((wasCorrect) => ({ wasCorrect }));
    expect(sessionScore(r)).toEqual({ correct: 5, total: 7, bestRun: 3 });
    expect(sessionScore([])).toEqual({ correct: 0, total: 0, bestRun: 0 });
  });

  it('always has a kind line', () => {
    for (let total = 0; total <= 10; total++) {
      for (let correct = 0; correct <= total; correct++) {
        const line = sessionEndLine(correct, total);
        expect(line.length).toBeGreaterThan(0);
        expect(line).not.toMatch(BANNED);
      }
    }
    expect(sessionEndLine(10, 10)).toMatch(/Amazing/);
    expect(sessionEndLine(1, 10)).toMatch(/stronger/);
  });
});
