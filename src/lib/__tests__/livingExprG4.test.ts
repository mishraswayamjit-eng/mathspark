/**
 * Grade 4 on the expressions board (design/living-maths/G4-PLAN.md, Phase 2, section 3).
 *
 * The board learned one Grade 4 lesson shape: values put in for letters and the expression
 * worked out part by part ("a = 5, b = 3: 2a + 3b = ?"). It is tried only for Grade 4 bank
 * questions (src/lib/living/expr/grade4.ts), so every Grade 5 scene stays as it was.
 *
 * Checks here:
 *   - the Grade 4 id test matches every Grade 4 bank id and no id of any other grade;
 *   - over every Grade 4 question of the topics this work touched, each served expressions
 *     scene passes the board's truth checks and ends on the keyed answer (or hands back);
 *   - the Grade 4 shape serves the measured questions, and the same lesson under a
 *     non-Grade 4 id is refused.
 *
 * No database, no model.
 */

import { readFileSync, readdirSync } from 'fs';
import path from 'path';
import { beforeAll, describe, expect, it } from 'vitest';
import { exprFromLesson } from '@/lib/living/expr/fromLesson';
import { isGrade4Question } from '@/lib/living/expr/grade4';
import { MOVED_TO_GRADE_4_IDS } from '@/lib/living/movedToGrade4';
import { exprProblems } from '@/lib/living/expr/checks';
import type { ExprScene } from '@/lib/living/expr/types';
import { numbersIn } from '@/lib/living/lessonParts';
import { livingLessonFor } from '@/lib/living/registry';
import { censusQuestions, type CensusQuestion } from '../../../scripts/living/census';

const OPEN = [4, 5] as const;
/** The id forms of src/lib/living/expr/grade4.ts, without the moved list. */
const GRADE4_ID_PATTERN_ONLY = (id: string) => /(^|_)G4[A-Z]?_|^Q_CH\d|^Q_DH_|^PYQ_\d/.test(id);
const TOPICS = ['gr4_algebra', 'gr4_puzzles', 'gr4_numbers', 'gr4_operations', 'gr4_decimals'];

function bankIds(grade: number): string[] {
  const dir = path.join(process.cwd(), 'data', 'bank', `grade${grade}`);
  const ids: string[] = [];
  for (const f of readdirSync(dir)) {
    if (!f.endsWith('.json')) continue;
    for (const r of JSON.parse(readFileSync(path.join(dir, f), 'utf8')) as Array<{ id: string }>) ids.push(r.id);
  }
  return ids;
}

describe('Grade 4 question ids', () => {
  it('matches every Grade 4 bank id and no Grade 5 bank id', () => {
    const g4 = bankIds(4);
    const g5 = bankIds(5);
    expect(g4.length).toBeGreaterThan(1000);
    expect(g5.length).toBeGreaterThan(1000);
    expect(g4.filter((id) => !isGrade4Question(id))).toEqual([]);
    expect(g5.filter((id) => isGrade4Question(id))).toEqual([]);
  });

  it('lets through exactly the Grade 5 questions moved to Grade 4, and only by the moved list', () => {
    // A moved question keeps its G5 id (scripts/fixes/g5_below_grade.py); the list is the one exception.
    const g4 = bankIds(4);
    const g5 = new Set(bankIds(5));
    const namesG5 = g4.filter((id) => /G5|grade5/i.test(id)).sort();
    expect(namesG5).toEqual([...MOVED_TO_GRADE_4_IDS].sort());
    expect(MOVED_TO_GRADE_4_IDS.filter((id) => g5.has(id))).toEqual([]);
    for (const id of namesG5) expect(GRADE4_ID_PATTERN_ONLY(id), id).toBe(false);
  });

  it('matches no id of any other grade in the bank', () => {
    const grades = readdirSync(path.join(process.cwd(), 'data', 'bank'))
      .map((d) => /^grade(\d+)$/.exec(d))
      .filter((m): m is RegExpExecArray => m !== null)
      .map((m) => Number(m[1]))
      .filter((g) => g !== 4);
    expect(grades).toEqual(expect.arrayContaining([2, 3, 5, 6, 7, 8, 9]));
    for (const g of grades) {
      const ids = bankIds(g);
      expect(ids.length, `grade ${g}`).toBeGreaterThan(0);
      expect(ids.filter((id) => isGrade4Question(id)), `grade ${g}`).toEqual([]);
    }
  });
});

describe('Grade 4 on the expressions board', () => {
  let qs: CensusQuestion[] = [];
  beforeAll(() => {
    qs = censusQuestions(4, { grades: OPEN }).filter((q) => TOPICS.includes(q.node));
  }, 120000);

  it('every served expressions scene passes the truth checks and ends on the keyed answer or hands back', () => {
    let checked = 0;
    for (const q of qs) {
      if (q.board !== 'expr' || !q.beats) continue;
      const lesson = livingLessonFor(q.node, q.id, q.beats, q.keyed, OPEN);
      expect(lesson, q.id).not.toBeNull();
      if (!lesson) continue;
      const scene = lesson.scene as unknown as ExprScene;
      expect(exprProblems(scene), q.id).toEqual([]);
      // A scene whose keyed answer names its start line (signs to fill in, a statement to
      // check) is held to that by the board's rule 14; every other one ends on the key's number.
      if (lesson.after.length === 0 && !scene.claim) {
        const value = numbersIn(scene.value);
        expect(value.length, q.id).toBeGreaterThan(0);
        expect(numbersIn(q.keyed), `${q.id}: ${scene.value} vs ${q.keyed}`).toContain(value[value.length - 1]);
      }
      checked++;
    }
    expect(checked).toBeGreaterThan(0);
  });

  it('the values-put-in shape serves the measured Grade 4 questions, and only under a Grade 4 id', () => {
    const grade4Only: string[] = [];
    let n = 0;
    for (const q of qs) {
      if (q.board !== 'expr' || !q.beats) continue;
      const chapter = q.persona as string;
      expect(exprFromLesson(q.id, q.beats, q.keyed, chapter), q.id).not.toBeNull();
      if (exprFromLesson(`G5CHECK_${n++}`, q.beats, q.keyed, chapter) === null) grade4Only.push(q.id);
    }
    // Measured 31 Dec 2026: 8 algebra questions (raise when it grows; never lower).
    for (const id of ['Q_CH13_003', 'Q_CH13_004', 'Q_CH13_009', 'Q_CH13_011', 'PYQ_2016_Q39', 'PYQ_2019_Q27']) {
      expect(grade4Only, id).toContain(id);
    }
    expect(grade4Only.length).toBeGreaterThanOrEqual(8);
  });
});
