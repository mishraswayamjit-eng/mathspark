import { readFileSync } from 'fs';
import path from 'path';
import { describe, expect, it } from 'vitest';
import { HELD_BACK_QUESTION_IDS, isHeldBackQuestion, storedChallengeWithoutHeldBack } from '@/lib/heldBack';
import { USABLE_QUESTION_FILTER } from '@/lib/db';
import { drillSessionsForGrade, type DrillData } from '@/lib/drillBand';
import dailyPlan from '@/data/dailyChallenge/plan.json';

/**
 * The one list of bank questions held back until a person resolves them (src/lib/heldBack.ts).
 * src/lib/__tests__/contentIntegrity.test.ts works the list out again from the bank; here: every
 * place a child is served from leaves them out.
 */

const ROOT = process.cwd();

describe('held-back questions (audit B3 and B4)', () => {
  it('holds the 25 Grade 3 rows whose notes contradict their key and the 6 with two options the same', () => {
    expect(HELD_BACK_QUESTION_IDS).toContain('EXT_G3_MF_2014_004');
    expect(HELD_BACK_QUESTION_IDS).toContain('EXT_G2_PP_01_032');
    expect(HELD_BACK_QUESTION_IDS).toContain('EXT_G6_FP_2016_007');
    expect(HELD_BACK_QUESTION_IDS.length).toBe(31);
    expect(isHeldBackQuestion('EXT_G3_MF_2014_004')).toBe(true);
    expect(isHeldBackQuestion('Q_CH11_001')).toBe(false);
    expect(isHeldBackQuestion(undefined)).toBe(false);
  });

  it('every database read of servable questions leaves them out, under AND so a caller\u2019s own id is kept', () => {
    const filter = USABLE_QUESTION_FILTER as unknown as { AND: Array<{ id: { notIn: string[] } }> };
    expect(filter.AND).toHaveLength(1);
    expect([...filter.AND[0].id.notIn].sort()).toEqual([...HELD_BACK_QUESTION_IDS].sort());
    const where = { id: 'Q1', ...USABLE_QUESTION_FILTER } as Record<string, unknown>;
    expect(where.id).toBe('Q1');
  });

  it('no skill drill of any grade serves one', () => {
    const drills = JSON.parse(readFileSync(path.join(ROOT, 'data', 'skill-drills.json'), 'utf8')) as DrillData;
    const inData = new Set(drills.sessions.flatMap((s) => s.questions.map((q) => q.sourceId)));
    // The drill data does hold some (a Grade 3 row in Grade 4 and 5 drills): the band must drop them.
    expect(HELD_BACK_QUESTION_IDS.filter((id) => inData.has(id)).length).toBeGreaterThan(0);
    for (let grade = 2; grade <= 9; grade++) {
      for (const topicId of Object.keys(drills.topics)) {
        for (const levelId of Object.keys(drills.topics[topicId].levels ?? {})) {
          for (const s of drillSessionsForGrade(drills, topicId, levelId, grade)) {
            for (const q of s.questions) expect(isHeldBackQuestion(q.sourceId), `${q.sourceId} in a Grade ${grade} drill`).toBe(false);
          }
        }
      }
    }
  });

  it('the Daily Challenge plan never plans one', () => {
    const grades = (dailyPlan as unknown as { grades: Record<string, string[][]> }).grades;
    for (const g of Object.keys(grades)) {
      for (const id of grades[g].flat()) expect(isHeldBackQuestion(id), `${id} in the Grade ${g} plan`).toBe(false);
    }
  });

  it('a stored daily copy loses them, renumbered with its key rebuilt, and no day is left empty', () => {
    const stored = JSON.parse(readFileSync(path.join(ROOT, 'data', 'daily-challenges.json'), 'utf8')) as {
      challenges: Record<string, Array<{ challengeId: string; questions: Array<{ sourceId: string; correctAnswer: string; questionNumber: number }>; answerKey: Record<string, string> }>>;
    };
    let touched = 0;
    for (const g of Object.keys(stored.challenges)) {
      for (const c of stored.challenges[g]) {
        const out = storedChallengeWithoutHeldBack(c);
        if (out === c) continue;
        touched++;
        expect(out.questions.length, c.challengeId).toBeGreaterThan(0);
        out.questions.forEach((q, i) => {
          expect(isHeldBackQuestion(q.sourceId)).toBe(false);
          expect(q.questionNumber).toBe(i + 1);
          expect(out.answerKey[String(i + 1)]).toBe(q.correctAnswer);
        });
        expect(Object.keys(out.answerKey)).toHaveLength(out.questions.length);
      }
    }
    // 26 Grade 2 slots on 1 Jan 2027 (copies of the Grade 3 rows and one Grade 2 row).
    expect(touched).toBeGreaterThan(0);
  });

  it('a stored copy with nothing held back comes back as the same object', () => {
    const c = { challengeId: 'X', questions: [{ sourceId: 'Q_CH11_001', correctAnswer: 'A', questionNumber: 1 }], answerKey: { 1: 'A' } };
    expect(storedChallengeWithoutHeldBack(c)).toBe(c);
  });
});
