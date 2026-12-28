import { describe, expect, it } from 'vitest';
import { chosenLabel, chosenNames, chosenTopics } from '@/lib/student/profileView';

const GRADE = [
  { id: 'a', name: 'Fractions' },
  { id: 'b', name: 'Decimals' },
  { id: 'c', name: 'Angles' },
  { id: 'd', name: 'Time' },
  { id: 'e', name: 'Circles' },
];

describe('chosenTopics', () => {
  it('keeps only ids of this grade, in the order of the book', () => {
    expect(chosenTopics(['d', 'old_grade_topic', 'a'], GRADE).map((t) => t.id)).toEqual(['a', 'd']);
  });

  it('counts a doubled id once and copes with nothing chosen', () => {
    expect(chosenTopics(['a', 'a'], GRADE)).toHaveLength(1);
    expect(chosenTopics([], GRADE)).toEqual([]);
    expect(chosenTopics(null as unknown as string[], GRADE)).toEqual([]);
  });
});

describe('chosenLabel', () => {
  it('says how many are chosen', () => {
    expect(chosenLabel(0)).toBe('None chosen yet');
    expect(chosenLabel(1)).toBe('1 chosen');
    expect(chosenLabel(3)).toBe('3 chosen');
  });
});

describe('chosenNames', () => {
  it('lists a few names and counts the rest', () => {
    expect(chosenNames([])).toBe('');
    expect(chosenNames(GRADE.slice(0, 2))).toBe('Fractions, Decimals');
    expect(chosenNames(GRADE)).toBe('Fractions, Decimals, Angles and 2 more');
    expect(chosenNames(GRADE, 1)).toBe('Fractions and 4 more');
  });
});
