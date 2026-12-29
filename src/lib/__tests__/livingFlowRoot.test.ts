import { describe, expect, it } from 'vitest';
import { buildLinearScene, whyNot } from '@/lib/living/build/linear';
import { evaluate, tokensToText } from '@/lib/living/equation';
import { sceneProblems } from '@/lib/living/sceneChecks';
import { allCursors, type FlowScene } from '@/lib/living/flow';
import type { Token } from '@/lib/living/types';

/**
 * The equations board's square-root shape (29 Dec 2026): "√x + 10 = 22" is solved with √x
 * as the unknown, then both sides are squared (√x = 12 → x = 144), and the check puts
 * √144 back into the first line. The truth rules for it live in sceneChecks.ts; each one
 * has a mutation test below that proves it bites.
 */

const SHAPES: Array<[string, number]> = [
  ['√x + 10 = 22', 144],
  ['√x + 4 = 9', 25],
  ['√x − 3 = 4', 49],
  ['22 = √x + 10', 144],
  ['6 + √x = 20', 196],
  ['√x = 9', 81],
  ['√y + 12 = 25', 169],
  ['√x + 1.5 = 4', 6.25],
];

function scene(equation: string): FlowScene {
  const s = buildLinearScene({ id: 'root-' + equation, equation });
  if (!s) throw new Error('refused ' + equation + ': ' + whyNot({ id: 'r', equation }));
  return s;
}

/** A copy of the scene with one line's tokens changed (its text rewritten to match). */
function withLine(s: FlowScene, line: number, edit: (tokens: Token[]) => Token[]): FlowScene {
  const copy = JSON.parse(JSON.stringify(s)) as FlowScene;
  copy.lines[line].tokens = edit(copy.lines[line].tokens);
  copy.lines[line].text = tokensToText(copy.lines[line].tokens);
  return copy;
}

function setBody(tokens: Token[], from: string, to: string): Token[] {
  let done = false;
  const out = tokens.map((t) => {
    if (!done && t.kind === 'term' && t.body === from) { done = true; return { ...t, body: to }; }
    return t;
  });
  if (!done) throw new Error('no term ' + from);
  return out;
}

describe('evaluate: square roots', () => {
  it('takes the square root of the number, letter or bracket after it', () => {
    expect(evaluate('√144 + 10', 'x', 0)).toBe(22);
    expect(evaluate('√x + 10', 'x', 144)).toBe(22);
    expect(evaluate('2√x', 'x', 9)).toBe(6);
    expect(evaluate('√(9 + 16)', 'x', 0)).toBe(5);
    expect(evaluate('√x × √x', 'x', 2)).toBeCloseTo(2, 12);
  });

  it('gives no number for the square root of a negative', () => {
    expect(evaluate('√(0 − 4)', 'x', 0)).toBeNaN();
    expect(evaluate('√x', 'x', -1)).toBeNaN();
  });
});

describe('linear generator: the square root of the unknown', () => {
  for (const [equation, answer] of SHAPES) {
    it(equation + ' → ' + answer, () => {
      const s = scene(equation);
      expect(s.check.value).toBeCloseTo(answer, 9);
      expect(sceneProblems(s)).toEqual([]);
      const asks = s.lines.flatMap((l) => l.frames).filter((f) => f.ask);
      expect(asks.length).toBeLessThanOrEqual(2);
      expect(allCursors(s).length).toBeLessThan(45);
      // Nothing said uses the root sign: the voice says "the square root of".
      for (const f of s.lines.flatMap((l) => l.frames)) expect(f.say).not.toContain('√');
    });
  }

  it('writes it the way the lessons do', () => {
    expect(scene('√x + 10 = 22').lines.map((l) => l.text)).toEqual([
      '√x + 10 = 22', '√x = 12', 'x = 144', '√144 + 10 = 22', '12 + 10 = 22', '22 = 22',
    ]);
    const s = scene('√x + 10 = 22');
    // √x is squared to x and 12 to 144, each from its own working note (no letter beside a
    // × sign: in the board's font the two look alike).
    const square = s.lines[2];
    expect(square.frames[0].ask?.choices[square.frames[0].ask.answer]).toBe('Square both sides');
    expect(square.frames.flatMap((f) => f.notes ?? []).filter((n) => n.kind === 'value').map((n) => n.text)).toEqual(['(√x)(√x)', '12 × 12']);
    expect(square.frames[square.frames.length - 1].ring).toBe(true);
    expect(s.lines[1].frames.some((f) => f.ring)).toBe(false);
  });

  it('refuses what it cannot teach', () => {
    for (const equation of [
      '2√x + 1 = 9', // a number times the root
      '√x + x = 12', // the unknown outside its root
      '√x + √x = 8', // two roots
      '√(x + 1) = 3', // a root of more than the unknown
      '√2 + x = 5', // a root of a number
      '√x + 10 = 5', // √x would be negative
      '√x + 10 = 10', // √x would be 0
      '√x + y = 4', // two letters
    ]) {
      expect(buildLinearScene({ id: 'r', equation }), equation).toBeNull();
    }
    // No finish after a square root (what is asked for is worked out by the lesson).
    expect(buildLinearScene({ id: 'r', equation: '√x + 1 = 4', target: '2x' })).toBeNull();
  });
});

describe('truth rules for the square-root shape bite', () => {
  const base = scene('√x + 10 = 22');

  it('the unknown must be only under its square root', () => {
    const bad = withLine(base, 1, (t) => setBody(t, '12', 'x')); // √x = x
    expect(sceneProblems(bad)).toContain('line 1 (√x = x): the unknown is not only under its square root');
  });

  it('a root line must be true at the square root of the answer', () => {
    const bad = withLine(base, 1, (t) => setBody(t, '12', '13')); // √x = 13
    expect(sceneProblems(bad)).toContain('line 1 (√x = 13): not true at the answer');
  });

  it('the answer must be a root line\'s only solution', () => {
    // √x + 10 = √x + 10: true at the answer, and at every other value too.
    const bad = withLine(base, 0, (t) => {
      const i = t.findIndex((k) => k.kind === 'equals');
      return [...t.slice(0, i + 1), { kind: 'term', id: 'm1', sign: '+', body: '√x' }, { kind: 'term', id: 'm2', sign: '+', body: '10' }];
    });
    expect(bad.lines[0].text).toBe('√x + 10 = √x + 10');
    expect(sceneProblems(bad)).toContain('line 0 (√x + 10 = √x + 10): the answer is not its only solution');
  });

  it('an answer under a square root cannot be negative', () => {
    const bad = JSON.parse(JSON.stringify(base)) as FlowScene;
    bad.check.value = -144;
    expect(sceneProblems(bad)).toContain('line 0 (√x + 10 = 22): the answer is negative, so it has no square root');
  });

  it('a root line takes the root of the unknown only', () => {
    const bad = withLine(base, 1, (t) => setBody(t, '12', '√144')); // √x = √144
    expect(sceneProblems(bad)).toContain('line 1 (√x = √144): a square root of something other than the unknown');
  });

  it('a square root of a number on the board must come out tidy', () => {
    const bad = withLine(base, 3, (t) => setBody(t, '√144', '√145'));
    expect(sceneProblems(bad)).toContain('line 3 (√145 + 10 = 22): the square root of 145 is not whole or a tidy decimal');
    // In a working note too.
    const note = JSON.parse(JSON.stringify(base)) as FlowScene;
    const n = note.lines[4].frames.flatMap((f) => f.notes ?? []).find((x) => x.text === '√144');
    expect(n).toBeDefined();
    n!.text = '√145';
    expect(sceneProblems(note).some((p) => p.includes('the square root of 145 is not whole or a tidy decimal'))).toBe(true);
  });

  it('the check really works the square root out', () => {
    // √121 is a tidy root, but not what the first line's left side is worth at 144.
    const bad = withLine(base, 3, (t) => setBody(t, '√144', '√121'));
    expect(sceneProblems(bad)).toContain('line 3 (√121 + 10 = 22): left side is not worth the first line\'s left side');
    // A squaring note that does not come to x.
    const note = JSON.parse(JSON.stringify(base)) as FlowScene;
    const n = note.lines[2].frames.flatMap((f) => f.notes ?? []).find((x) => x.text === '(√x)(√x)');
    n!.text = '(√x)(2)';
    expect(sceneProblems(note).some((p) => p.includes('note "(√x)(2)" is not +x'))).toBe(true);
  });

  it('the scene must end on the squared answer, ringed', () => {
    // Stop at √x = 12: the last solving line is not "x = 144".
    const bad = JSON.parse(JSON.stringify(base)) as FlowScene;
    bad.lines.splice(2, 1);
    expect(sceneProblems(bad)).toContain('the last solving line is not the answer');
  });
});
