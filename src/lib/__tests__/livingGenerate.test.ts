import { readFileSync } from 'fs';
import path from 'path';
import { describe, expect, it } from 'vitest';
import { buildLinearScene } from '@/lib/living/build/linear';
import { livingFromLesson, numbersIn, tidyEquation } from '@/lib/living/fromLesson';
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
  // Brackets with nothing in front.
  ['x + (x + 5) = 25', 10],
  ['(n − 1) + n + (n + 1) = 60', 20],
  ['(3x + 5) + (2x + 7) = 62', 10],
  ['50n + 25(84 − n) = 3150', 42],
  // A capital letter.
  ['70 = 10S', 7],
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
    for (const equation of ['x + y = 5', '2x = 2x', 'x × x = 9', '20 − (x + 3) = 5', '3x = 10', '5x + 4 × 3 = 47']) {
      expect(buildLinearScene({ id: 'r', equation }), equation).toBeNull();
    }
  });

  it('works out what the question asks for, after the check', () => {
    const scene = buildLinearScene({ id: 'finish', equation: '2x + 1 = 8', target: '4x + 1' });
    expect(scene).not.toBeNull();
    if (!scene) return;
    expect(scene.check.value).toBe(3.5);
    expect(scene.finish).toEqual({ expression: '4x + 1', value: 15 });
    expect(sceneProblems(scene)).toEqual([]);
    expect(scene.lines.filter((l) => l.kind === 'finish').map((l) => l.text)).toEqual(['4x + 1 = 4×3.5 + 1', '4x + 1 = 14 + 1', '4x + 1 = 15']);
    // A finish that does not come to its value is caught.
    const broken = { ...scene, finish: { expression: '4x + 1', value: 16 } };
    expect(sceneProblems(broken).length).toBeGreaterThan(0);
    // What is asked for must use the same letter, with no brackets.
    expect(buildLinearScene({ id: 'f2', equation: '2x + 1 = 8', target: '4y + 1' })).toBeNull();
    expect(buildLinearScene({ id: 'f3', equation: '2x + 1 = 8', target: '2(x + 1)' })).toBeNull();
  });

  it('writes a number times the letter the usual way', () => {
    expect(tidyEquation('15 = 5 × c')).toBe('15 = 5c');
    expect(tidyEquation('70 = S × 10')).toBe('70 = 10S');
    expect(tidyEquation('y × 6 = 6')).toBe('6y = 6');
    expect(tidyEquation('5x + 4 × 3 = 47')).toBe('5x + 4 × 3 = 47');
    expect(tidyEquation('7 × 4x + 20 = 216')).toBe('7 × 4x + 20 = 216');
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

function opsOf(beats: TeachBeat[]) {
  return beats.flatMap((b) => b.board ?? []);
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
      // The intro is the lesson's own opening, as written.
      expect(living.intro).toEqual(lesson.beats.slice(0, living.intro.length));
      if (living.after.length === 0) {
        // The scene ends on the keyed answer: the unknown, or what the finish works out.
        expect(numbersIn(correctText(q))).toEqual([living.scene.finish ? living.scene.finish.value : living.scene.check.value]);
      } else {
        // The lesson's own ending takes over, and its board is whole: every op the lesson draws,
        // in order, so whatever an ending beat points at is there.
        expect(living.after).toEqual(lesson.beats.slice(lesson.beats.length - living.after.length));
        const plan = livingPlan(living);
        expect(opsOf(plan.beats)).toEqual(opsOf(lesson.beats));
        expect(plan.parts.filter((p) => p === 'after').length).toBe(living.after.length);
      }
    });
  }

  it('keeps out a lesson that answers before the algebra (the equation is only a side note)', () => {
    const id = 'AIGEN_grade5_4b0b023c-00b6-4c17-aff8-a1633e5d53e6';
    const q = questions.find((x) => x.id === id) as BankQuestion;
    expect(q).toBeDefined();
    expect(livingFromLesson(id, LESSONS[id].beats, correctText(q))).toBeNull();
  });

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
    expect(plan.beats.length).toBe(living.intro.length + allCursors(living.scene).length + living.after.length);
    expect(plan.parts.slice(0, living.intro.length).every((p) => p === 'intro')).toBe(true);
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
    // 307 questions. The rest are not one linear equation to solve: systems, puzzles,
    // writing the equation from words, an unknown under a fraction bar.
    expect(made).toBeGreaterThanOrEqual(280);
  });
});
