import { describe, expect, it } from 'vitest';
import { noSolutionLine } from '@/components/practice/NoSolutionNote';

// After a miss with no worked solution: when the question has a lesson, the line points
// to it instead of saying there is nothing to see (the lesson button sits beside it).

describe('the no-worked-solution line', () => {
  it('points to the lesson when there is one', () => {
    expect(noSolutionLine(true)).toContain('the lesson shows it worked out');
    expect(noSolutionLine(true)).not.toContain('no worked solution yet');
  });

  it('without a lesson, says so kindly and offers Sparky', () => {
    expect(noSolutionLine(false)).toContain('no worked solution yet');
    expect(noSolutionLine(false)).toContain('Sparky');
  });

  it('never uses a word the app does not say to a child', () => {
    for (const has of [true, false]) expect(noSolutionLine(has)).not.toMatch(/wrong|incorrect|failed|error/i);
  });
});
