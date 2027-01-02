import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { quizLessonIndex } from '../lessonQuizMap';
import type { LessonTopic } from '@/types/lesson';

const LESSONS = [
  { title: 'Line Up the Places' },
  { title: 'Carrying Over' },
  { title: 'Numbers in Lakhs' },
];

describe('quiz question -> lesson ("See it again")', () => {
  it('goes back to the one lesson whose title is in the question or hint', () => {
    expect(quizLessonIndex({ question: 'What is 2,415 + 3,272?', hint: 'Line up the places. No column goes past 9 here.' }, LESSONS)).toBe(0);
    expect(quizLessonIndex({ question: 'What is 476 + 358?', hint: 'Carry over the 1 to the tens.' }, LESSONS)).toBe(1);
    // "Numbers" and "lakh" (a plural is the same word).
    expect(quizLessonIndex({ question: 'Add these numbers.', hint: 'Line up the lakh under the lakh.' }, LESSONS)).toBe(2);
  });

  it('gives null when no title matches, or more than one does', () => {
    expect(quizLessonIndex({ question: 'What is 6,789 + 2,345?', hint: 'Add the carried 1 each time.' }, LESSONS)).toBeNull();
    expect(
      quizLessonIndex({ question: 'Numbers in lakhs', hint: 'Line up the places, carrying over.' }, LESSONS),
    ).toBeNull();
    expect(quizLessonIndex({ question: 'Anything' }, [])).toBeNull();
  });

  it('maps a share of the real quiz questions, each to a lesson of its own level', () => {
    const dir = path.join(process.cwd(), 'data', 'lessons');
    let total = 0;
    let mapped = 0;
    for (const file of fs.readdirSync(dir).filter((f) => f.endsWith('.json'))) {
      const topic = JSON.parse(fs.readFileSync(path.join(dir, file), 'utf8')) as LessonTopic;
      for (const level of topic.levels) {
        for (const q of level.quiz) {
          total += 1;
          const i = quizLessonIndex(q, level.lessons);
          if (i === null) continue;
          expect(i).toBeGreaterThanOrEqual(0);
          expect(i).toBeLessThan(level.lessons.length);
          mapped += 1;
        }
      }
    }
    expect(total).toBeGreaterThan(0);
    // Measured on 2 Jan 2027: 217 of 840. The rest go back to the start of the level's lessons.
    expect(mapped).toBeGreaterThan(0);
    expect(mapped).toBeLessThanOrEqual(total);
  });
});
