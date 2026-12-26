import { describe, it, expect } from 'vitest';
import { positionLetter, seededShuffle, stepShuffleKey } from './shuffleChoices';

describe('seededShuffle', () => {
  it('gives the same order for the same key', () => {
    const items = ['A', 'B', 'C'];
    const key = stepShuffleKey('m1', 'm1-1', 0, 'What is the whole?');
    expect(seededShuffle(items, key)).toEqual(seededShuffle(items, key));
  });

  it('keeps every item and leaves the input alone', () => {
    const items = ['A', 'B', 'C', 'D'];
    const out = seededShuffle(items, 'any key');
    expect(out.slice().sort()).toEqual(['A', 'B', 'C', 'D']);
    expect(items).toEqual(['A', 'B', 'C', 'D']);
  });

  it('does not leave the first item first every time', () => {
    // The trainer data always stores the correct choice first.
    const firstPositions = new Set<number>();
    for (let step = 0; step < 30; step++) {
      const out = seededShuffle(['right', 'x', 'y'], stepShuffleKey('m1', `m1-${step}`, step % 3, 'prompt'));
      firstPositions.add(out.indexOf('right'));
    }
    expect(firstPositions.size).toBe(3);
  });

  it('handles empty and single lists', () => {
    expect(seededShuffle([], 'k')).toEqual([]);
    expect(seededShuffle(['only'], 'k')).toEqual(['only']);
  });
});

describe('positionLetter', () => {
  it('letters by position', () => {
    expect(positionLetter(0)).toBe('A');
    expect(positionLetter(1)).toBe('B');
    expect(positionLetter(2)).toBe('C');
  });
});
