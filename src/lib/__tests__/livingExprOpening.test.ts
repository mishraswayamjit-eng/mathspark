import { readFileSync } from 'fs';
import path from 'path';
import { describe, expect, it } from 'vitest';
import scripts from '@/data/teach/scripts.json';
import type { TeachBeat } from '@/lib/teach/types';
import { buildExpressionScene } from '@/lib/living/expr/build';
import { exprFromLesson, EXPR_NODES } from '@/lib/living/expr/fromLesson';

/**
 * The opening line of a substitution scene: when the lesson's intro has just said the
 * letters' values, the board does not say "Here x is 7" again, but it still says every
 * value the board shows.
 */

interface BankRow {
  id: string;
  options: Array<{ id: string; text: string }>;
  correctAnswer: string;
}

const LESSONS = scripts as unknown as Record<string, { beats: TeachBeat[] }>;

function keyed(row: BankRow): string {
  const opt = row.options.find((o) => o.id === row.correctAnswer) ?? row.options['ABCD'.indexOf(row.correctAnswer)];
  return opt ? opt.text : '';
}

describe('expressions board: the opening line after the intro', () => {
  it('says each value once, without repeating the intro', () => {
    let shorter = 0;
    let substitutions = 0;
    for (const node of Array.from(EXPR_NODES)) {
      const rows = JSON.parse(readFileSync(path.join(process.cwd(), 'data', 'bank', 'grade5', node + '.json'), 'utf8')) as BankRow[];
      for (const row of rows) {
        const lesson = LESSONS[row.id];
        if (!lesson) continue;
        const living = exprFromLesson(row.id, lesson.beats, keyed(row), node);
        if (!living?.scene.given) continue;
        substitutions += 1;
        const opening = living.scene.lines[0].frames[0].say;
        const intro = living.intro.map((b) => b.say).join(' ');
        // Every value on the board is said.
        for (const g of living.scene.given) expect(opening, row.id).toContain(g.value);
        const allSaid = living.scene.given.every((g) => intro.includes(`${g.letter} is ${g.value}`));
        if (allSaid) {
          shorter += 1;
          expect(opening.startsWith('Here'), row.id).toBe(false);
          for (const g of living.scene.given) expect(opening, row.id).toContain(`${g.value} in place of ${g.letter}`);
          expect(living.scene.lines[1].frames[0].say.startsWith('We put the values in.'), row.id).toBe(false);
        } else {
          expect(opening.startsWith('Here'), row.id).toBe(true);
        }
      }
    }
    expect(substitutions).toBeGreaterThan(0);
    expect(shorter).toBeGreaterThan(0);
  });

  it('keeps the full opening when nothing was said before', () => {
    const scene = buildExpressionScene({ id: 'q', start: '2 × 7 + 2 − 3', letters: '2x + 2 − 3', given: { x: '7' } });
    expect(scene?.lines[0].frames[0].say).toBe('Here x is 7. Let us put that value in and work it out.');
    expect(scene?.lines[1].frames[0].say.startsWith('We put the values in.')).toBe(true);
    const said = buildExpressionScene({ id: 'q', start: '2 × 7 + 2 − 3', letters: '2x + 2 − 3', given: { x: '7' }, givenSaid: true });
    expect(said?.lines[0].frames[0].say).toBe('Now we put 7 in place of x and work it out.');
  });
});
