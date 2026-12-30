import { describe, expect, it } from 'vitest';
import {
  countInBand,
  groupTopicsByBand,
  progressHero,
  readinessNote,
  readinessScore,
  rightPct,
} from '@/lib/student/progressView';
import type { ProgressTopic } from '@/lib/student/progressView';
import { MASTERY_BANDS, masteryBand } from '@/lib/masteryBand';

function topic(id: string, correct: number, attempted: number): ProgressTopic {
  return { id, name: `Topic ${id}`, attempted, correct, href: `/practice/${id}` };
}

describe('rightPct', () => {
  it('is a whole percentage, and 0 when nothing was tried', () => {
    expect(rightPct({ attempted: 0, correct: 0 })).toBe(0);
    expect(rightPct({ attempted: 3, correct: 2 })).toBe(67);
    expect(rightPct({ attempted: 10, correct: 10 })).toBe(100);
    expect(rightPct({ attempted: 4, correct: 9 })).toBe(100);
  });
});

describe('a topic is never "Mastered" from a handful of answers', () => {
  it('1 of 1 and 4 of 4 right show as Strong; 5 of 5 shows as Mastered', () => {
    expect(masteryBand(100, 1).id).toBe('strong');
    expect(masteryBand(100, 4).id).toBe('strong');
    expect(masteryBand(100, 5).id).toBe('mastered');
    expect(masteryBand(90, 10).id).toBe('mastered');
  });

  it('only the Mastered band waits for 5 answers; the others are unchanged', () => {
    expect(masteryBand(80, 1).id).toBe('strong');
    expect(masteryBand(60, 1).id).toBe('getting_there');
    expect(masteryBand(0, 1).id).toBe('keep_practising');
    expect(masteryBand(0, 0).id).toBe('not_started');
  });

  it('a whole score with no count (a finished test) keeps its band', () => {
    expect(masteryBand(100).id).toBe('mastered');
    expect(masteryBand(100, true).id).toBe('mastered');
  });

  it('the Progress page counts "mastered" topics by the same rule', () => {
    // Three topics answered once each (as after one mock test), all right: none mastered.
    const groups = groupTopicsByBand([topic('bodmas', 1, 1), topic('eq', 1, 1), topic('pct', 1, 1), topic('f', 5, 5)]);
    expect(countInBand(groups, 'mastered')).toBe(1);
    expect(countInBand(groups, 'strong')).toBe(3);
  });
});

describe('groupTopicsByBand', () => {
  const topics = [
    topic('a', 0, 0),
    topic('b', 2, 10),
    topic('c', 6, 10),
    topic('d', 8, 10),
    topic('e', 19, 20),
    topic('f', 10, 10),
    topic('g', 0, 0),
    topic('h', 0, 5),
  ];
  const groups = groupTopicsByBand(topics);

  it('lists the best band first and leaves empty bands out', () => {
    expect(groups.map((g) => g.band.id)).toEqual([
      'mastered', 'strong', 'getting_there', 'keep_practising', 'not_started',
    ]);
    expect(groupTopicsByBand([topic('x', 9, 10)]).map((g) => g.band.id)).toEqual(['mastered']);
    expect(groupTopicsByBand([])).toEqual([]);
  });

  it('puts every topic in exactly one band', () => {
    const ids = groups.flatMap((g) => g.topics.map((t) => t.id)).sort();
    expect(ids).toEqual(['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h']);
  });

  it('uses the band masteryBand gives, so the words always agree', () => {
    groups.forEach((g) => {
      g.topics.forEach((t) => {
        // The count, not just "tried or not": since Dec 2026 a topic needs at least 5
        // answers before it can be "Mastered" (src/lib/masteryRule.ts).
        expect(masteryBand(t.pct, t.attempted).id).toBe(g.band.id);
        expect(MASTERY_BANDS.map((b) => b.label)).toContain(g.band.label);
      });
    });
  });

  it('sorts a band by score, highest first', () => {
    expect(groups[0].topics.map((t) => t.id)).toEqual(['f', 'e']);
    expect(groups[3].topics.map((t) => t.id)).toEqual(['b', 'h']);
  });

  it('keeps topics not started in the order given, and tried-but-0% is not "not started"', () => {
    expect(groups[4].topics.map((t) => t.id)).toEqual(['a', 'g']);
    expect(groups[3].topics.some((t) => t.id === 'h')).toBe(true);
  });

  it('counts a band', () => {
    expect(countInBand(groups, 'mastered')).toBe(2);
    expect(countInBand(groups, 'strong')).toBe(1);
    expect(countInBand(groupTopicsByBand([topic('a', 0, 0)]), 'mastered')).toBe(0);
  });
});

describe('progressHero', () => {
  it('welcomes a child who has not practised', () => {
    const hero = progressHero(0, 0, 20);
    expect(hero.pct).toBe(0);
    expect(hero.title).not.toMatch(/0 of/);
  });

  it('says how many topics are mastered', () => {
    expect(progressHero(3, 8, 20).title).toBe('You have mastered 3 of 20 topics');
    expect(progressHero(3, 8, 20).pct).toBe(15);
    expect(progressHero(1, 1, 1).title).toBe('You have mastered 1 of 1 topic');
    expect(progressHero(20, 20, 20).pct).toBe(100);
  });

  it('cheers on a child with none mastered yet', () => {
    expect(progressHero(0, 1, 20).line).toMatch(/started 1 topic\./);
    expect(progressHero(0, 4, 20).line).toMatch(/started 4 topics/);
  });

  it('never tells a child off', () => {
    const lines = [progressHero(0, 0, 20), progressHero(0, 3, 20), progressHero(2, 3, 20), progressHero(20, 20, 20)]
      .map((h) => `${h.title} ${h.line}`)
      .concat([0, 45, 65, 80, 95].map((s) => readinessNote(s).text));
    lines.forEach((line) => expect(line).not.toMatch(/wrong|incorrect|fail|error|weak|poor|bad/i));
  });
});

describe('readinessScore', () => {
  it('is 0 until something has been practised', () => {
    expect(readinessScore({ rightPct: 0, streakDays: 3, topicsStarted: 0, topicsTotal: 20 })).toBe(0);
    expect(readinessScore({ rightPct: 80, streakDays: 3, topicsStarted: 2, topicsTotal: 0 })).toBe(0);
  });

  it('weighs right answers, days in a row and topics started', () => {
    expect(readinessScore({ rightPct: 100, streakDays: 7, topicsStarted: 20, topicsTotal: 20 })).toBe(100);
    // 80 * 0.6 + 43 * 0.25 + 50 * 0.15 = 48 + 10.75 + 7.5
    expect(readinessScore({ rightPct: 80, streakDays: 3, topicsStarted: 10, topicsTotal: 20 })).toBe(66);
    expect(readinessScore({ rightPct: 100, streakDays: 30, topicsStarted: 20, topicsTotal: 20 })).toBe(100);
  });
});
