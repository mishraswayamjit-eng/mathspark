import { readFileSync } from 'fs';
import path from 'path';
import { describe, expect, it } from 'vitest';
import {
  DRILL_SESSION_SIZE,
  drillSessionsForGrade,
  drillTopicsForGrade,
  inDrillBand,
  servableDrillQuestion,
  type DrillData,
} from '../drillBand';
import { gradeInRange } from '../sharedUtils';

const DATA = JSON.parse(
  readFileSync(path.join(process.cwd(), 'data', 'skill-drills.json'), 'utf8'),
) as DrillData;

/** Every session a child of `grade` can open, as the API builds them. */
function offered(grade: number) {
  const topics = drillTopicsForGrade(DATA, grade);
  const out: ReturnType<typeof drillSessionsForGrade> = [];
  for (const topicId of Object.keys(topics)) {
    for (const levelId of Object.keys(topics[topicId].levels || {})) {
      out.push(...drillSessionsForGrade(DATA, topicId, levelId, grade));
    }
  }
  return out;
}

describe('the drill band rule', () => {
  it('takes the child\'s grade, one grade below and one grade above (owner decision, 1 Jan 2027)', () => {
    expect(inDrillBand(2, 4)).toBe(false);
    expect(inDrillBand(3, 4)).toBe(true);
    expect(inDrillBand(3, 5)).toBe(false);
    expect(inDrillBand(4, 5)).toBe(true);
    expect(inDrillBand(4, 4)).toBe(true);
    expect(inDrillBand(5, 4)).toBe(true);
    expect(inDrillBand(6, 4)).toBe(false);
    expect(inDrillBand(6, 5)).toBe(true);
    expect(inDrillBand(7, 5)).toBe(false);
    expect(inDrillBand(undefined, 5)).toBe(false);
  });
});

describe.each([2, 3, 4, 5, 6, 7, 8, 9])('drills offered to Grade %i', (grade) => {
  const sessions = offered(grade);

  it('come only from the child\'s band', () => {
    for (const s of sessions) {
      for (const q of s.questions) expect(inDrillBand(q.originalGrade, grade), `${s.sessionId} ${q.sourceId}`).toBe(true);
    }
  });

  it('are whole sessions of ten, numbered from 1 with a matching answer key, and never repeat a question', () => {
    const byLevel = new Map<string, typeof sessions>();
    for (const s of sessions) {
      const key = `${s.topicId}/${s.levelId}`;
      byLevel.set(key, [...(byLevel.get(key) || []), s]);
    }
    for (const [key, list] of Array.from(byLevel.entries())) {
      list.forEach((s, i) => {
        expect(s.sessionNumber, key).toBe(i + 1);
        expect(s.questions).toHaveLength(DRILL_SESSION_SIZE);
        expect(s.totalQuestions).toBe(DRILL_SESSION_SIZE);
        s.questions.forEach((q, k) => {
          expect(q.questionNumber).toBe(k + 1);
          expect(s.answerKey[String(k + 1)]).toBe(q.correctAnswer);
        });
        expect(new Set(s.questions.map((q) => q.sourceId)).size).toBe(DRILL_SESSION_SIZE);
      });
    }
  });

  it('list the session count the level page will find, only for levels made for the grade', () => {
    const topics = drillTopicsForGrade(DATA, grade);
    for (const topicId of Object.keys(topics)) {
      const levels = topics[topicId].levels || {};
      expect(Object.keys(levels).length).toBeGreaterThan(0);
      for (const levelId of Object.keys(levels)) {
        expect(gradeInRange(levels[levelId].gradeRange, grade)).toBe(true);
        expect(levels[levelId].sessionsAvailable).toBe(drillSessionsForGrade(DATA, topicId, levelId, grade).length);
        expect(levels[levelId].sessionsAvailable).toBeGreaterThan(0);
      }
    }
  });
});

describe('Grades 4 and 5 (numbers reported with the change)', () => {
  function count(grade: number) {
    const sessions = offered(grade);
    return { sessions: sessions.length, questions: sessions.reduce((n, s) => n + s.questions.length, 0) };
  }

  it('Grade 4: no percentage, speed or average drills (nothing in band)', () => {
    const topics = drillTopicsForGrade(DATA, 4);
    expect(topics.percentage_profit_loss).toBeUndefined();
    expect(topics.speed_time_distance).toBeUndefined();
    expect(topics.average_statistics).toBeUndefined();
  });

  it('pins the session counts so a change to the bank or the rule is seen', () => {
    // Before the help rule (src/lib/drillHelp.ts, Jan 2027): 27 and 55 sessions.
    // Before the one-grade-below floor (1 Jan 2027): 19 and 44 sessions.
    expect(count(4)).toEqual({ sessions: 17, questions: 170 });
    expect(count(5)).toEqual({ sessions: 40, questions: 400 });
  });

  it('leaves a level where every question can be given exactly as the bank has it', () => {
    // Grade 9: no question is above Grade 10, so only unverified copies change a level.
    const topics = drillTopicsForGrade(DATA, 9);
    let unchanged = 0;
    for (const topicId of Object.keys(topics)) {
      for (const levelId of Object.keys(topics[topicId].levels || {})) {
        const bank = DATA.sessions.filter((s) => s.topicId === topicId && s.levelId === levelId && gradeInRange(s.gradeRange, 9));
        if (!bank.every((s) => s.questions.every((q) => servableDrillQuestion(q, 9)))) continue;
        unchanged += 1;
        expect(drillSessionsForGrade(DATA, topicId, levelId, 9).map((s) => s.sessionId)).toEqual(bank.map((s) => s.sessionId));
      }
    }
    expect(unchanged).toBeGreaterThan(0);
  });
});
