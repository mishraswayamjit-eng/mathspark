import { describe, expect, it } from 'vitest';
import {
  PRACTICE_LEVELS,
  chapterLevelCounts,
  countLevels,
  difficultyForLevel,
  emptyLevelLine,
  levelIsEmpty,
  usableLevel,
  levelForPractice,
  levelOffers,
  levelStorageKey,
  nextLevelUp,
  parseStoredLevel,
  practiceHrefWithLevel,
} from '@/lib/practice/level';
import { practiceHrefWithChapter } from '@/lib/chapters/offer';

// "Pick a level": the resolver every server route uses, and the link helpers.

describe('levelForPractice', () => {
  it('accepts only easy, medium and hard', () => {
    expect(levelForPractice('easy')).toBe('easy');
    expect(levelForPractice('medium')).toBe('medium');
    expect(levelForPractice('hard')).toBe('hard');
    // Case and spaces around do not matter.
    expect(levelForPractice(' Hard ')).toBe('hard');
    expect(levelForPractice('EASY')).toBe('easy');
  });

  it('ignores anything else (Mixed)', () => {
    for (const raw of [null, undefined, '', 'mixed', 'Easy,Hard', 'harder', 'h', '2', 'exam', 'hard'.repeat(5), '<script>']) {
      expect(levelForPractice(raw), String(raw)).toBeNull();
    }
  });

  it('maps each level to the stored difficulty', () => {
    expect(PRACTICE_LEVELS.map(difficultyForLevel)).toEqual(['Easy', 'Medium', 'Hard']);
  });

  it('knows the next level up, and that nothing is above Hard', () => {
    expect(nextLevelUp('easy')).toBe('medium');
    expect(nextLevelUp('medium')).toBe('hard');
    expect(nextLevelUp('hard')).toBeNull();
  });
});

describe('practiceHrefWithLevel', () => {
  it('adds the level and keeps every other parameter', () => {
    expect(practiceHrefWithLevel('/practice/grade5?subTopic=fraction', 'hard')).toBe('/practice/grade5?subTopic=fraction&level=hard');
    expect(practiceHrefWithLevel('/practice/ch07-08', 'easy')).toBe('/practice/ch07-08?level=easy');
    expect(practiceHrefWithLevel('/practice/grade5?subTopic=fraction&sample=true', 'medium')).toBe(
      '/practice/grade5?subTopic=fraction&sample=true&level=medium',
    );
  });

  it('replaces a level already there, and Mixed takes it out', () => {
    expect(practiceHrefWithLevel('/practice/grade5?subTopic=fraction&level=easy&chapter=gr5_fractions.of', 'hard')).toBe(
      '/practice/grade5?subTopic=fraction&chapter=gr5_fractions.of&level=hard',
    );
    expect(practiceHrefWithLevel('/practice/grade5?subTopic=fraction&level=easy', null)).toBe('/practice/grade5?subTopic=fraction');
    expect(practiceHrefWithLevel('/practice/ch11?level=hard', null)).toBe('/practice/ch11');
    expect(practiceHrefWithLevel('/practice/grade5?subTopic=fraction', null)).toBe('/practice/grade5?subTopic=fraction');
  });

  it('combines with a chapter: the chapter link built from a level link keeps both', () => {
    const withBoth = practiceHrefWithChapter(practiceHrefWithLevel('/practice/grade5?subTopic=fraction', 'hard'), 'gr5_fractions.of');
    const q = new URLSearchParams(withBoth.split('?')[1]);
    expect(q.get('level')).toBe('hard');
    expect(q.get('chapter')).toBe('gr5_fractions.of');
    expect(q.get('subTopic')).toBe('fraction');
  });
});

describe('remembering the choice on the device', () => {
  it('keeps one key per child', () => {
    expect(levelStorageKey('abc')).toBe('mathspark_practice_level_abc');
    expect(levelStorageKey('abc')).not.toBe(levelStorageKey('xyz'));
    expect(levelStorageKey(null)).toBe('mathspark_practice_level_anon');
  });

  it('reads back only a real level', () => {
    expect(parseStoredLevel('medium')).toBe('medium');
    expect(parseStoredLevel('junk')).toBeNull();
    expect(parseStoredLevel(null)).toBeNull();
  });
});

describe('levelOffers (the end screen and a level that has run out)', () => {
  it('from Mixed: Try Hard next', () => {
    expect(levelOffers(null)).toEqual([{ level: 'hard', label: 'Try Hard next' }]);
  });

  it('from a level: the next one up, then Mixed; never the same level', () => {
    expect(levelOffers('easy')).toEqual([
      { level: 'medium', label: 'Try Medium next' },
      { level: null, label: 'Back to Mixed' },
    ]);
    expect(levelOffers('medium')).toEqual([
      { level: 'hard', label: 'Try Hard next' },
      { level: null, label: 'Back to Mixed' },
    ]);
    expect(levelOffers('hard')).toEqual([{ level: null, label: 'Back to Mixed' }]);
    for (const l of PRACTICE_LEVELS) expect(levelOffers(l).some((o) => o.level === l)).toBe(false);
  });
});

describe('level availability', () => {
  it('counts rows by stored difficulty', () => {
    expect(countLevels([{ difficulty: 'Easy' }, { difficulty: 'Hard' }, { difficulty: 'Hard' }, { difficulty: 'odd' }])).toEqual({ easy: 1, medium: 0, hard: 2 });
  });

  it('a level is empty only when the counts are known and it has none; Mixed never', () => {
    const c = { easy: 0, medium: 3, hard: 1 };
    expect(levelIsEmpty(c, 'easy')).toBe(true);
    expect(levelIsEmpty(c, 'medium')).toBe(false);
    expect(levelIsEmpty(c, null)).toBe(false);
    expect(levelIsEmpty(null, 'easy')).toBe(false);
    expect(usableLevel('easy', c)).toBeNull();
    expect(usableLevel('hard', c)).toBe('hard');
    expect(usableLevel('easy', null)).toBe('easy');
  });

  it('the offers skip an empty level', () => {
    expect(levelOffers(null, { easy: 1, medium: 1, hard: 0 })).toEqual([]);
    expect(levelOffers('easy', { easy: 4, medium: 0, hard: 2 })).toEqual([
      { level: 'hard', label: 'Try Hard next' },
      { level: null, label: 'Back to Mixed' },
    ]);
    expect(levelOffers('easy', { easy: 4, medium: 0, hard: 0 })).toEqual([{ level: null, label: 'Back to Mixed' }]);
  });

  it('a chapter with no row has no question at any level; the empty line is kind', () => {
    expect(chapterLevelCounts({ all: { easy: 1, medium: 1, hard: 1 }, chapters: {} }, 'x')).toEqual({ easy: 0, medium: 0, hard: 0 });
    expect(emptyLevelLine('easy', 'chapter')).toBe('No Easy questions in this chapter yet. Try another level.');
  });
});
