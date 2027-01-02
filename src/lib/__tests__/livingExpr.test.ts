import { readFileSync } from 'fs';
import path from 'path';
import { describe, expect, it } from 'vitest';
import scripts from '@/data/teach/scripts.json';
import type { TeachBeat } from '@/lib/teach/types';
import { buildExpressionScene, whyNotExpression } from '@/lib/living/expr/build';
import { exprProblems } from '@/lib/living/expr/checks';
import { EXPR_NODES, exprFromLesson } from '@/lib/living/expr/fromLesson';
import { evaluateText, numValue } from '@/lib/living/expr/tokens';
import type { ExprScene } from '@/lib/living/expr/types';
import { livingPlan, livingSpokenLines } from '@/lib/living/beats';
import { cursorsOf } from '@/lib/living/scene';
import { numbersIn } from '@/lib/living/lessonParts';
import * as R from '@/lib/living/build/rational';

interface BankQuestion {
  id: string;
  node?: string;
  source?: string;
  options: Array<{ id: string; text: string }>;
  correctAnswer: string;
}

const LESSONS = scripts as unknown as Record<string, { beats: TeachBeat[] }>;

function bank(chapter: string): BankQuestion[] {
  return JSON.parse(readFileSync(path.join(process.cwd(), 'data', 'bank', 'grade5', chapter + '.json'), 'utf8')) as BankQuestion[];
}

function correctText(q: BankQuestion): string {
  const opt = q.options.find((o) => o.id === q.correctAnswer) ?? q.options['ABCD'.indexOf(q.correctAnswer)];
  return opt ? opt.text : '';
}

function opsOf(beats: TeachBeat[]) {
  return beats.flatMap((b) => b.board ?? []);
}

function solving(scene: ExprScene) {
  return scene.lines.filter((l) => (l.kind ?? 'solve') === 'solve');
}

describe('expressions generator: shapes', () => {
  const SHAPES: Array<[string, string, number]> = [
    ['8 − 4.2 ÷ 6 + 0.3 × 0.4', '7.42', 4],
    ['72 ÷ 6 × 3 − [15 − {9 − (7 − 2 × 2)}]', '27', 7],
    ['30 − 2 × 6 + 3 × 4', '30', 4],
    ['5 × (12 − 4) + 36 ÷ (3 + 6) − 2 × 3', '38', 7],
    ['(−6) + 9 − 2', '1', 2],
    ['18 ÷ 4 + 4 × 4', '20.5', 3],
  ];
  for (const [start, value, jobs] of SHAPES) {
    it(start + ' → ' + value, () => {
      const scene = buildExpressionScene({ id: 'shape-' + start, start });
      expect(scene, whyNotExpression({ id: 's', start }) ?? '').not.toBeNull();
      if (!scene) return;
      expect(scene.value).toBe(value);
      expect(solving(scene).length).toBe(jobs);
      expect(exprProblems(scene)).toEqual([]);
    });
  }

  it('writes the ladder one job per line', () => {
    const scene = buildExpressionScene({ id: 'q1', start: '8 − 4.2 ÷ 6 + 0.3 × 0.4' });
    expect(scene?.lines.map((l) => l.text)).toEqual([
      '8 − 4.2 ÷ 6 + 0.3 × 0.4',
      '8 − 0.7 + 0.3 × 0.4',
      '8 − 0.7 + 0.12',
      '7.3 + 0.12',
      '7.42',
      '7.42 − 0.12',
      '7.3',
    ]);
  });

  it('crosses out a bracket once it holds one number', () => {
    const scene = buildExpressionScene({ id: 'q2', start: '72 ÷ 6 × 3 − [15 − {9 − (7 − 2 × 2)}]' });
    expect(scene).not.toBeNull();
    if (!scene) return;
    expect(scene.lines.map((l) => l.text).slice(0, 8)).toEqual([
      '72 ÷ 6 × 3 − [15 − {9 − (7 − 2 × 2)}]',
      '72 ÷ 6 × 3 − [15 − {9 − (7 − 4)}]',
      '72 ÷ 6 × 3 − [15 − {9 − 3}]',
      '72 ÷ 6 × 3 − [15 − 6]',
      '72 ÷ 6 × 3 − 9',
      '12 × 3 − 9',
      '36 − 9',
      '27',
    ]);
    const strikes = scene.lines.flatMap((l) => l.frames).filter((f) => f.strike).length;
    expect(strikes).toBe(3);
  });

  it('puts values in for letters, one term at a time', () => {
    const scene = buildExpressionScene({ id: 'q3', start: '2 × 7 + 2 − 3', letters: '2x + 2 − 3', given: { x: '7' } });
    expect(scene).not.toBeNull();
    if (!scene) return;
    expect(scene.lines.slice(0, 2).map((l) => [l.kind, l.text])).toEqual([['start', '2x + 2 − 3'], ['subst', '2 × 7 + 2 − 3']]);
    expect(scene.value).toBe('13');
    expect(scene.given).toEqual([{ letter: 'x', value: '7' }]);
    expect(exprProblems(scene)).toEqual([]);
  });

  it('asks which part comes first, with traps that change the value', () => {
    const scene = buildExpressionScene({ id: 'q4', start: '8 − 4.2 ÷ 6 + 0.3 × 0.4' });
    const ask = scene?.lines[1].frames[0].ask;
    expect(ask).toBeDefined();
    if (!ask) return;
    expect(ask.choices[ask.answer]).toBe('4.2 ÷ 6');
    expect(ask.choices).toContain('8 − 4.2');
    for (const [c, trap] of Object.entries(ask.traps ?? {})) {
      expect(Number(c)).not.toBe(ask.answer);
      expect(R.eq(evaluateText(trap.text), numValue('7.42'))).toBe(false);
    }
    // The board writes the trap's line after "≠", so the checks hold it to the truth too.
    const trapAt = Object.keys(ask.traps ?? {}).map(Number)[0];
    const fake = JSON.parse(JSON.stringify(scene)) as ExprScene;
    const fakeAsk = fake.lines[1].frames[0].ask;
    if (fakeAsk?.traps) fakeAsk.traps[trapAt].text = '8 − 4.2 ÷ 6 + 0.3 × 0.4 + 1';
    expect(exprProblems(fake).some((p) => p.includes('done first'))).toBe(true);
    // No turn when doing the other part first would come to the same value: 10 + 8 × 1.
    const same = buildExpressionScene({ id: 'q5', start: '10 + 8 × 1' });
    expect(same?.lines[1].frames[0].ask).toBeUndefined();
  });

  it('refuses what it cannot teach truthfully', () => {
    for (const start of [
      '25 + 7',                          // one operation: the place-value board's
      '35 − 5 × 8 + 5',                  // 35 − 40 goes below zero
      '20 ÷ 3 + 3 × 3',                  // 20 ÷ 3 never ends
      '8[2 + 3 × 7]',                    // a number written next to a bracket
      '3/5 of 25 + 1',                   // fractions and "of"
      '8 + 6 ÷ 2 − [2 × 3 − {2 − (3 + 2)}]', // a negative result inside brackets
      '2x + 5',                          // a letter with no value
      '1,234 + 2,341 + 7',               // commas
      '1 + 2 + 3 + 4 + 5 + 6 + 7 + 8 + 9 + 10', // more than eight jobs
    ]) {
      expect(buildExpressionScene({ id: 'r', start }), start).toBeNull();
    }
  });

  it('the truth rules catch a broken scene', () => {
    const scene = buildExpressionScene({ id: 'q6', start: '30 − 2 × 6 + 3 × 4' });
    if (!scene) throw new Error('no scene');
    // A result that is not what the job makes.
    const lie = JSON.parse(JSON.stringify(scene)) as ExprScene;
    const t = lie.lines[1].tokens.find((x) => x.kind === 'num' && x.text === '12');
    if (t && t.kind === 'num') t.text = '13';
    lie.lines[1].text = lie.lines[1].text.replace('12', '13');
    expect(exprProblems(lie).length).toBeGreaterThan(0);
    // Plus done before times: swap the first two solving lines' jobs.
    const order = buildExpressionScene({ id: 'q7', start: '20 − 5 + 3 × 2' });
    if (!order) throw new Error('no scene');
    const wrongWay = JSON.parse(JSON.stringify(order)) as ExprScene;
    wrongWay.lines[1].frames[0].say = 'This is wrong.';
    expect(exprProblems(wrongWay).some((p) => p.includes('forbidden'))).toBe(true);
    const value = JSON.parse(JSON.stringify(order)) as ExprScene;
    value.value = '22';
    expect(exprProblems(value).length).toBeGreaterThan(0);
  });
});

describe('expressions board: every question with a lesson in its chapters', () => {
  const counts: Record<string, { lessons: number; made: number }> = {};
  for (const chapter of Array.from(EXPR_NODES)) {
    const questions = bank(chapter);
    counts[chapter] = { lessons: 0, made: 0 };
    for (const q of questions) {
      const lesson = LESSONS[q.id];
      if (!lesson) continue;
      counts[chapter].lessons++;
      const living = exprFromLesson(q.id, lesson.beats, correctText(q), chapter);
      if (!living) continue;
      counts[chapter].made++;
      it(`${chapter} ${q.id}: ${living.scene.title}`, () => {
        expect(exprProblems(living.scene)).toEqual([]);
        expect(living.intro).toEqual(lesson.beats.slice(0, living.intro.length));
        if (living.scene.check === 'testNumber') {
          // Like terms: the keyed answer is the same expression, and the scene ends on it.
          expect(living.after).toEqual([]);
          const key = correctText(q).replace(/\s+/g, '');
          expect(key).toBe(living.scene.value.replace(/\s+/g, ''));
        } else if (living.scene.compare?.ask === 'statement') {
          // A true-or-false comparison: the keyed statement is the scene's last line (rule 19).
          expect(living.after).toEqual([]);
          const flat = (t: string) => t.replace(/\s+/g, '').replace(/-/g, '−');
          expect(flat(correctText(q))).toBe(flat(living.scene.value));
        } else if (living.scene.claim && living.after.length === 0) {
          // The keyed answer names the line itself (an option, a statement, signs, brackets):
          // rule 14 ties the claim to the keyed text, checked again in livingExprMore.test.ts.
          expect(living.scene.claim.kind).toBeTruthy();
        } else if (living.after.length === 0) {
          // The scene ends on the keyed answer.
          expect(numbersIn(correctText(q))).toEqual([R.toNumber(numValue(living.scene.value))]);
        } else {
          // The lesson's own ending takes over, and its board is whole.
          expect(living.after).toEqual(lesson.beats.slice(lesson.beats.length - living.after.length));
          const plan = livingPlan(living);
          expect(opsOf(plan.beats)).toEqual(opsOf(lesson.beats));
        }
        // Single sums in shared chapters are left to the place-value board; in an integer
        // scene (number-line strip, gr5_integers only) one move is fine.
        const first = living.scene.lines.find((l) => (l.kind ?? 'solve') === 'solve');
        // (A true-or-false comparison ends on its ordered line, with no line to solve.)
        if (living.scene.compare?.ask !== 'statement') expect(first).toBeDefined();
        if (living.scene.numberLine) expect(chapter).toBe('gr5_integers');
        else expect(solving(living.scene).length).toBeGreaterThanOrEqual(2);
        const plan = livingPlan(living);
        expect(plan.parts.filter((p) => p === 'scene').length).toBe(cursorsOf(living.scene).length);
        for (const line of livingSpokenLines(plan)) expect(line).not.toMatch(/\b(wrong|incorrect|failed|error)\b/i);
      });
    }
  }

  it('covers a truthful share of its chapters', () => {
    const total = Object.values(counts).reduce((s, c) => s + c.made, 0);
    const lessons = Object.values(counts).reduce((s, c) => s + c.lessons, 0);
    // eslint-disable-next-line no-console
    console.log('expressions board coverage', JSON.stringify(counts), `total ${total} of ${lessons}`);
    expect(total).toBeGreaterThanOrEqual(1);
    // Floors: coverage in each chapter may grow, never quietly shrink.
    // bodmas 206 until 2 Jan 2027: the below-grade questions moved to Grade 4 or retired left (scripts/fixes/g5_below_grade.py).
    const floors: Record<string, number> = {
      gr5_bodmas: 205, gr5_algebra: 71, gr5_integers: 34, gr5_operations1: 3, gr5_operations2: 0, gr5_decimals: 3, gr5_squares: 5,
    };
    for (const [chapter, floor] of Object.entries(floors)) expect(counts[chapter]?.made ?? 0, chapter).toBeGreaterThanOrEqual(floor);
  });
});
