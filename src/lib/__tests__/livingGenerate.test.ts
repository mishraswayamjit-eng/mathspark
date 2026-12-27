import { readFileSync } from 'fs';
import path from 'path';
import { describe, expect, it } from 'vitest';
import { buildLinearScene } from '@/lib/living/build/linear';
import { livingFromLesson, numbersIn } from '@/lib/living/fromLesson';
import { sceneProblems } from '@/lib/living/sceneChecks';
import { allCursors } from '@/lib/living/flow';
import scripts from '@/data/teach/scripts.json';
import type { TeachBeat } from '@/lib/teach/types';
import { LIVING_SHOWCASE } from '@/lib/living/showcase';
import { livingPlan, livingSpokenLines } from '@/lib/living/beats';

const SHAPES: Array<[string, number]> = [
  ['9x + 25 = 133', 12],
  ['4x − 5 = 63', 17],
  ['45 + 7x = 136', 13],
  ['3x = 360', 120],
  ['x + 5 = 12', 7],
  ['12x + 33 − 9 = 120', 8],
  ['x + 2x + 7 = 43', 12],
  ['4x + 18 = 7x − 12', 10],
  ['5x + 45 = 3x + 129', 42],
  ['3(x + 4) = 30', 6],
  ['4(3x − 5) − 2(x + 7) = 3x + 15', 7],
  ['3x − 4(x + 6) = 0', -24],
  ['50 − 3x = 20', 10],
  ['2x + 10 = 4x', 5],
  ['0.5x + 3 = 8', 10],
  ['4a − 5 = 2a + 3', 4],
];

describe('linear generator: common shapes', () => {
  for (const [equation, answer] of SHAPES) {
    it(equation + ' → ' + answer, () => {
      const scene = buildLinearScene({ id: 'shape-' + equation, equation });
      expect(scene, 'the generator teaches ' + equation).not.toBeNull();
      if (!scene) return;
      expect(scene.check.value).toBeCloseTo(answer, 9);
      expect(sceneProblems(scene)).toEqual([]);
      // At most two turns for the child.
      const asks = scene.lines.flatMap((l) => l.frames).filter((f) => f.ask);
      expect(asks.length).toBeLessThanOrEqual(2);
      expect(allCursors(scene).length).toBeLessThan(45);
    });
  }

  it('refuses what it cannot teach', () => {
    for (const equation of ['x + y = 5', '2x = 2x', 'x × x = 9', '(x + 3) + (2x − 1) = 20', '3x = 10', '5x + 4 × 3 = 47']) {
      expect(buildLinearScene({ id: 'r', equation }), equation).toBeNull();
    }
  });

  it('reads the numbers in an answer choice', () => {
    expect(numbersIn('₹12')).toEqual([12]);
    expect(numbersIn('x = 12')).toEqual([12]);
    expect(numbersIn('1,200 rupees')).toEqual([1200]);
    expect(numbersIn('3 and 4')).toEqual([3, 4]);
    expect(numbersIn('−3')).toEqual([-3]);
  });
});

interface BankQuestion {
  id: string;
  source?: string;
  node?: string;
  options: Array<{ id: string; text: string }>;
  correctAnswer: string;
}

const LESSONS = scripts as unknown as Record<string, { beats: TeachBeat[] }>;

function bank(file: string): BankQuestion[] {
  return JSON.parse(readFileSync(path.join(process.cwd(), 'data', 'bank', file), 'utf8')) as BankQuestion[];
}

function correctText(q: BankQuestion): string {
  const opt = q.options.find((o) => o.id === q.correctAnswer) ?? q.options['ABCD'.indexOf(q.correctAnswer)];
  return opt ? opt.text : '';
}

describe('Grade 5 equations: every question with a lesson', () => {
  const questions = bank('grade5/gr5_equations.json');
  let made = 0;
  for (const q of questions) {
    const lesson = LESSONS[q.id];
    if (!lesson) continue;
    const living = livingFromLesson(q.id, lesson.beats, correctText(q));
    if (!living) continue;
    made++;
    it(q.id + ': ' + living.scene.title, () => {
      expect(sceneProblems(living.scene)).toEqual([]);
      expect(numbersIn(correctText(q))).toEqual([living.scene.check.value]);
    });
  }

  it('every showcase question makes a Living scene, from a past paper or worksheet', () => {
    for (const item of LIVING_SHOWCASE) {
      const q = questions.find((x) => x.id === item.questionId);
      expect(q, item.questionId + ' is in the Grade 5 equations bank').toBeDefined();
      if (!q) continue;
      expect(q.source).not.toMatch(/ai_generated|ipm_textbook/);
      const living = livingFromLesson(q.id, LESSONS[q.id].beats, correctText(q));
      expect(living, item.questionId).not.toBeNull();
      expect(living?.scene.title).toBe(item.equation);
    }
  });

  it('plays as lesson beats: one per move, turns asked with the board as it stands', () => {
    const q = questions.find((x) => x.id === LIVING_SHOWCASE[3].questionId) as BankQuestion;
    const living = livingFromLesson(q.id, LESSONS[q.id].beats, correctText(q));
    if (!living) throw new Error('no scene');
    const plan = livingPlan(living);
    expect(plan.beats.length).toBe(living.intro.length + allCursors(living.scene).length);
    expect(plan.cursors.length).toBe(plan.beats.length);
    // Each Living turn sits on the beat before the move it asks about.
    plan.asks.forEach((ask, i) => {
      if (!ask) return;
      const next = plan.cursors[i + 1];
      expect(living.scene.lines[next.line].frames[next.frame].ask).toBe(ask);
      expect(plan.beats[i].ask).toMatchObject({ kind: 'choose', answer: ask.answer });
    });
    for (const line of livingSpokenLines(plan)) expect(line).not.toMatch(/\b(wrong|incorrect|failed|error)\b/i);
  });

  it('covers most of the chapter', () => {
    // 307 questions, 260 of them with an equation line in their lesson.
    expect(made).toBeGreaterThanOrEqual(150);
  });
});
