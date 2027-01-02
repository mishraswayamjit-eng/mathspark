import { describe, expect, it } from 'vitest';
import { drillQuestionHasHelp, hasWorkedSteps, isLetterOnlyStep, isPlaceholderHint, realHints, realSteps } from '../drillHelp';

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

  it('treats the templated topic-only hints as placeholders', () => {
    expect(isPlaceholderHint('Read the question carefully. This tests your understanding of BODMAS. Identify what information is given and what you need to find.')).toBe(true);
    expect(isPlaceholderHint('Write down the key formula or relationship for Fractions. Think step by step about how to connect the given values to the answer.')).toBe(true);
    expect(isPlaceholderHint('Try a simpler version of the problem first, then apply the same method to the actual numbers.')).toBe(true);
    expect(isPlaceholderHint('Try a simpler version with smaller numbers to check your method works, then apply it to the real question.')).toBe(true);
    // A hint that starts the same way but says something about the question is real.
    expect(isPlaceholderHint('Read the question carefully: the rice is in hectograms, the answer in grams.')).toBe(false);
  });

  it('treats a BODMAS recital and a bare "The answer is 48" as no worked solution', () => {
    // VAR_EXT_G6_FP_2022_009_01 (audit r41a): real hints, but its two steps carry no working.
    const recital = [
      { step: 1, text: 'Follow BODMAS: Brackets, Orders, Division/Multiplication, Addition/Subtraction', latex: '' },
      { step: 2, text: 'The answer is 48', latex: '\\boxed{48}' },
    ];
    expect(hasWorkedSteps(recital)).toBe(false);
    expect(
      drillQuestionHasHelp({
        hints: ['Remember BODMAS! Do multiplication and division BEFORE addition and subtraction.'],
        stepByStep: recital,
      }),
    ).toBe(false);
    expect(realSteps([{ text: 'So the final answer is 3/4.' }])).toEqual([]);
  });

  it('keeps the look-alikes that do have real working', () => {
    // EXT_G5_WS_B3_017: one templated hint, but two real ones, and real steps that
    // happen to start "The answer is ...".
    expect(
      drillQuestionHasHelp({
        hints: [
          'Find the smallest 4-digit multiple of 57.',
          '1000 ÷ 57 = 17.5..., so ceiling = 18. 18 × 57 = 1026.',
          'Try a simpler version with smaller numbers to check your method works, then apply it to the real question.',
        ],
        stepByStep: [
          { step: 1, text: 'The answer is the first multiple of 57 that is 1000 or more. 57 × 10 = 570, so try larger multiples.', latex: '' },
          { step: 2, text: '57 × 17 = 969, which has only three digits. The next multiple is 57 × 18 = 1026.', latex: '57 \\times 17 = 969' },
          { step: 3, text: 'So the smallest four-digit number divisible by 57 is 1026.', latex: '\\boxed{1026}' },
        ],
      }),
    ).toBe(true);
    // EXT_G4_FP_2025_034: its last step ends "So the answer is None of these." after working.
    expect(
      drillQuestionHasHelp({
        hints: ['Hecto means hundred, so 1 hectogram is 100 grams. Change 160 hectograms into grams.'],
        stepByStep: [
          { step: 1, text: '1 hectogram is 100 grams. Change 160 hectograms into grams.', latex: '160 \\times 100 = 16000' },
          { step: 2, text: 'Share 16000 grams equally among 25 people.', latex: '16000 \\div 25 = 640' },
          { step: 3, text: 'Each person gets 640 grams, which is not listed. So the answer is None of these.' },
        ],
      }),
    ).toBe(true);
  });
});
