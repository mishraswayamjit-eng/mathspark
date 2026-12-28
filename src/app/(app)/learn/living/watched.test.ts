import { describe, expect, it } from 'vitest';
import { addWatched, parseWatched, watchedKey } from './watched';

describe('Living Maths watched list', () => {
  it('keeps one list per child', () => {
    expect(watchedKey('abc')).toBe('mathspark_living_watched_abc');
    expect(watchedKey(null)).toBe('mathspark_living_watched_me');
    expect(watchedKey('abc')).not.toBe(watchedKey('xyz'));
  });

  it('reads what was stored and shrugs off anything else', () => {
    expect(parseWatched('["A","B"]')).toEqual(['A', 'B']);
    expect(parseWatched('["A","A",3,null,""]')).toEqual(['A']);
    expect(parseWatched('{"A":true}')).toEqual([]);
    expect(parseWatched('not json')).toEqual([]);
    expect(parseWatched(null)).toEqual([]);
  });

  it('adds a lesson once', () => {
    const one = addWatched([], 'A');
    expect(one).toEqual(['A']);
    expect(addWatched(one, 'A')).toBe(one);
    expect(addWatched(one, 'B')).toEqual(['A', 'B']);
    expect(addWatched(one, '')).toBe(one);
  });

  it('does not grow without end', () => {
    let list: string[] = [];
    for (let i = 0; i < 250; i++) list = addWatched(list, 'Q' + i);
    expect(list.length).toBe(200);
    expect(list[list.length - 1]).toBe('Q249');
  });
});
