import { describe, expect, it } from 'vitest';
import { drillQuestionHasHelp, hasWorkedSteps, isLetterOnlyStep, isPlaceholderHint, realHints } from '../drillHelp';

const PLACEHOLDER_HINTS = [
  'Read the question carefully. What is it asking?',
  'Think about which method or formula to use.',
  'Check your answer by working backwards!',
];

describe('drill help rule', () => {
  it('knows the placeholder hints, whatever their spacing and end mark', () => {
    for (const h of PLACEHOLDER_HINTS) expect(isPlaceholderHint(h)).toBe(true);
    expect(isPlaceholderHint('  read the question   carefully ')).toBe(true);
    expect(isPlaceholderHint('')).toBe(true);
    expect(isPlaceholderHint(undefined)).toBe(true);
    expect(isPlaceholderHint('Each handshake is between two people, so count the pairs.')).toBe(false);
    expect(realHints(PLACEHOLDER_HINTS)).toEqual([]);
  });

  it('treats a step that only names a letter as no solution', () => {
    expect(isLetterOnlyStep({ step: 1, text: 'The answer is C.' })).toBe(true);
    expect(isLetterOnlyStep({ text: 'Answer: A' })).toBe(true);
    expect(isLetterOnlyStep({ text: 'The correct answer is option (B).' })).toBe(true);
    expect(isLetterOnlyStep({ text: 'The answer is 105.' })).toBe(false);
    expect(hasWorkedSteps([{ text: 'The answer is C.' }])).toBe(false);
    expect(hasWorkedSteps([{ text: 'Apply the relevant formula or method to compute the answer.' }, { text: 'Answer: B' }])).toBe(false);
    expect(hasWorkedSteps([{ text: 'Each of 15 people shakes 14 hands.', latex: '15 \\times 14 = 210' }, { text: 'Halve it.', latex: '210 \\div 2 = 105' }])).toBe(true);
  });

  it('needs a real hint and a worked solution', () => {
    const worked = [{ text: 'One.' }, { text: 'Two.' }];
    expect(drillQuestionHasHelp({ hints: ['Count the pairs.'], stepByStep: worked })).toBe(true);
    expect(drillQuestionHasHelp({ hints: PLACEHOLDER_HINTS, stepByStep: worked })).toBe(false);
    expect(drillQuestionHasHelp({ hints: ['Count the pairs.'], stepByStep: [{ text: 'The answer is C.' }] })).toBe(false);
    expect(drillQuestionHasHelp({})).toBe(false);
  });
});
