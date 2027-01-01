import { describe, expect, it } from 'vitest';
import { chapterProgressRows, weekTopicLines } from './topics';
import { bandMoves, weekNumbers } from './decide';
import { countAnswersByNode } from '@/lib/student/nodeTopics';

const NOW = new Date('2026-12-27T12:30:00Z');
const at = (minutesAgo: number) => new Date(NOW.getTime() - minutesAgo * 60_000);

describe('the weekly email topic lines', () => {
  it('splits a Grade 5 week by chapter, from the question\'s own node', () => {
    const lines = weekTopicLines(5);
    expect(lines.byChapter).toBe(true);
    expect(lines.lineFor({ topicId: 'grade5', subTopic: 'Fractions', nodeId: 'gr5_fractions' })).toBe('gr5_fractions');
    // The node wins over the sub-topic label.
    expect(lines.lineFor({ topicId: 'grade5', subTopic: 'Decimal fractions', nodeId: 'gr5_decimals' })).toBe('gr5_decimals');
    // No node: the sub-topic label places it, as in the parent report.
    expect(lines.lineFor({ topicId: 'grade5', subTopic: 'HCF and LCM', nodeId: null })).toBe('gr5_hcflcm');
    // Nothing places it: no line (it still counts in the totals).
    expect(lines.lineFor({ topicId: 'grade5', subTopic: 'something else', nodeId: null })).toBeNull();
    expect(lines.chapterName('gr5_fractions')).toBe('Fractions');
    expect(lines.chapterName('grade5')).toBeUndefined();
  });

  it('splits Grade 4 by chapter too, as its report does (a chapter per database topic there)', () => {
    const lines = weekTopicLines(4);
    expect(lines.byChapter).toBe(true);
    expect(lines.lineFor({ topicId: 'ch06', subTopic: 'Factors', nodeId: null })).toBe('gr4_factors');
    expect(lines.chapterName('gr4_factors')).toBe('Factors & Multiples');
  });

  it('keeps one line per database topic for a grade with no topic tree', () => {
    const lines = weekTopicLines(1);
    expect(lines.byChapter).toBe(false);
    expect(lines.lineFor({ topicId: 'ch06', subTopic: 'Factors', nodeId: null })).toBe('ch06');
    expect(lines.chapterName('ch06')).toBeUndefined();
  });

  it('places every answer on the same chapter as the parent report does', () => {
    const questions = [
      { topicId: 'grade5', subTopic: 'Fractions', nodeId: 'gr5_fractions' },
      { topicId: 'grade5', subTopic: 'Decimal fractions', nodeId: 'gr5_decimals' },
      { topicId: 'grade5', subTopic: 'Profit and loss', nodeId: null },
      { topicId: 'grade5', subTopic: 'something else', nodeId: null },
    ];
    const lines = weekTopicLines(5);
    const week = weekNumbers(
      questions.map((q, i) => ({ topicId: lines.lineFor(q), isCorrect: i % 2 === 0, createdAt: at(i + 1) })),
      NOW,
    );
    const report = countAnswersByNode(
      questions.map((q, i) => ({ question: q, attempted: 1, correct: i % 2 === 0 ? 1 : 0 })),
      5,
    );
    expect(week.questionsAnswered).toBe(report.overall.attempted);
    expect(week.questionsCorrect).toBe(report.overall.correct);
    const fromWeek: Record<string, { attempted: number; correct: number }> = {};
    week.topics.forEach((t) => { fromWeek[t.topicId] = { attempted: t.answered, correct: t.correct }; });
    expect(fromWeek).toEqual(report.byNode);
  });
});

describe('weekNumbers with answers no line takes', () => {
  it('counts them in the totals and days, never as a topic line', () => {
    const n = weekNumbers([
      { topicId: 'gr5_fractions', isCorrect: true, createdAt: at(10) },
      { topicId: null, isCorrect: true, createdAt: at(20) },
      { topicId: null, isCorrect: false, createdAt: at(30) },
    ], NOW);
    expect(n.questionsAnswered).toBe(3);
    expect(n.questionsCorrect).toBe(2);
    expect(n.topics).toEqual([{ topicId: 'gr5_fractions', answered: 1, correct: 1 }]);
  });
});

describe('chapter band moves', () => {
  it('reads all-time answers per chapter from the report\'s counts', () => {
    expect(chapterProgressRows(null)).toEqual([]);
    expect(chapterProgressRows({ gr5_fractions: { attempted: 18, correct: 11 } }))
      .toEqual([{ topicId: 'gr5_fractions', attempted: 18, correct: 11 }]);
  });

  it('finds a chapter that moved up a band this week', () => {
    // 10 answers, 3 right before the week; 8 of 8 right this week.
    const rows = chapterProgressRows({ gr5_fractions: { attempted: 18, correct: 11 } });
    const moves = bandMoves(rows, [{ topicId: 'gr5_fractions', answered: 8, correct: 8 }]);
    expect(moves.map((m) => m.topicId)).toEqual(['gr5_fractions']);
  });
});
