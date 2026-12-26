import { describe, expect, it } from 'vitest';
import { evaluate, solveLinear, tokensToText } from '@/lib/living/equation';
import { REFERENCE_EQUATION } from '@/lib/living/scenes/referenceEquation';
import type { Scene } from '@/lib/living/types';

const SCENES: Scene[] = [REFERENCE_EQUATION];

describe('living equation helpers', () => {
  it('evaluates brackets, implicit multiplication and fractions', () => {
    expect(evaluate('4(3x − 5) − 2(x + 7)', 'x', 7)).toBe(36);
    expect(evaluate('7x/7', 'x', 7)).toBe(7);
    expect(evaluate('−3 + 2(−x)', 'x', 4)).toBe(-11);
  });

  it('solves a linear equation and refuses others', () => {
    expect(solveLinear('10x − 34 = 3x + 15', 'x')).toBe(7);
    expect(solveLinear('x = x', 'x')).toBeNull();
    expect(solveLinear('x(x) = 4', 'x')).toBeNull();
    expect(solveLinear('x + 1', 'x')).toBeNull();
  });
});

for (const scene of SCENES) {
  describe('scene ' + scene.id, () => {
    const { variable, value } = scene.check;

    scene.steps.forEach((step, i) => {
      it('step ' + i + ' is written exactly as its tokens', () => {
        expect(tokensToText(step.tokens)).toBe(step.text);
      });

      it('step ' + i + ' is true at the answer and has it as its only solution', () => {
        const [left, right] = step.text.split('=');
        expect(evaluate(left, variable, value)).toBeCloseTo(evaluate(right, variable, value), 9);
        expect(solveLinear(step.text, variable)).toBeCloseTo(value, 9);
      });

      it('step ' + i + ' has unique token ids and links that point at real tokens', () => {
        const ids = step.tokens.map((t) => t.id);
        expect(new Set(ids).size).toBe(ids.length);
        const now = new Set(ids);
        const before = new Set(i > 0 ? scene.steps[i - 1].tokens.map((t) => t.id) : []);

        for (const [born, sources] of Object.entries(step.from ?? {})) {
          expect(now.has(born) && !before.has(born), born + ' is new in this step').toBe(true);
          for (const s of sources) expect(before.has(s), s + ' exists in the step before').toBe(true);
        }
        for (const [gone, target] of Object.entries(step.into ?? {})) {
          expect(before.has(gone) && !now.has(gone), gone + ' leaves in this step').toBe(true);
          expect(now.has(target), target + ' exists in this step').toBe(true);
        }
        for (const id of step.flips ?? []) {
          expect(before.has(id) && now.has(id), id + ' stays, so its sign can turn over').toBe(true);
        }
        for (const id of step.focus ?? []) expect(now.has(id), id + ' can be lit').toBe(true);
        if (step.arc) {
          for (const id of [step.arc.from, ...step.arc.to]) expect(before.has(id), id + ' is on the line the arc is drawn over').toBe(true);
        }
        if (step.ask) {
          expect(step.ask.answer).toBeGreaterThanOrEqual(0);
          expect(step.ask.answer).toBeLessThan(step.ask.choices.length);
          for (const line of [step.ask.ifNot, ...Object.values(step.ask.replies ?? {})]) {
            expect(line).not.toMatch(/\b(wrong|incorrect|failed|error)\b/i);
          }
          for (const c of Object.keys({ ...step.ask.replies, ...step.ask.tips }).map(Number)) {
            expect(c !== step.ask.answer && c >= 0 && c < step.ask.choices.length, 'choice ' + c + ' is a real choice that does not work').toBe(true);
          }
        }
      });
    });

    it('ends on the answer, ringed', () => {
      const last = scene.steps[scene.steps.length - 1];
      expect(last.ring).toBe(true);
      expect(last.text).toBe(variable + ' = ' + value);
    });
  });
}
