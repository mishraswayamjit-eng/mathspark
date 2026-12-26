import { describe, it, expect } from 'vitest';
import { toSpeech, hintsToSpeech, splitAlgebraS } from '../speech/mathToSpeech';

describe('toSpeech', () => {
  it('reads plain fractions', () => {
    expect(toSpeech('3/8')).toBe('3 over 8');
    expect(toSpeech('1/2')).toBe('one half');
    expect(toSpeech('3/4')).toBe('three quarters');
  });

  it('reads a LaTeX equation with fractions', () => {
    expect(toSpeech('\\frac{1}{2}m + 1 = \\frac{1}{4}m - 3'))
      .toBe('one half m plus 1 equals one quarter m minus 3');
  });

  it('reads powers, roots and rupees', () => {
    expect(toSpeech('x^2 + 5')).toBe('x squared plus 5');
    expect(toSpeech('\\sqrt{9}')).toBe('the square root of 9');
    expect(toSpeech('Her total bill is ₹133.')).toBe('Her total bill is 133 rupees.');
  });

  it('reads operators', () => {
    expect(toSpeech('6 × 7 = 42')).toBe('6 times 7 equals 42');
    expect(toSpeech('12 ÷ 4')).toBe('12 divided by 4');
    expect(toSpeech('9 - 4')).toBe('9 minus 4');
  });

  it('reads a climbing number-hyphen-number as a range, not a subtraction', () => {
    expect(toSpeech('even numbers 1-100')).toBe('even numbers 1 to 100');
    expect(toSpeech('9-4')).toBe('9 minus 4');
    expect(toSpeech('3-5 = ?')).toBe('3 minus 5 equals?');
    expect(toSpeech('12-05-2024')).toBe('12-05-2024');
  });

  it('leaves hyphenated words alone', () => {
    expect(toSpeech('a 3-digit number')).toBe('a 3-digit number');
  });

  it('never reads emoji', () => {
    expect(toSpeech('Great job! ⭐')).toBe('Great job!');
    expect(toSpeech('You got it! 🎯')).toBe('You got it!');
  });

  it('returns an empty string for missing text', () => {
    expect(toSpeech('')).toBe('');
    expect(toSpeech(undefined)).toBe('');
  });
});

describe('hintsToSpeech', () => {
  it('joins hints as separate sentences', () => {
    expect(hintsToSpeech(['Count the parts', 'Then shade 3.'])).toBe('Count the parts. Then shade 3.');
  });
});

describe('splitAlgebraS', () => {
  it('splits a term next to a maths sign, or when s stands alone', () => {
    expect(splitAlgebraS('5s − 3s + 4s = 6s')).toBe('5 s − 3 s + 4 s = 6 s');
    expect(splitAlgebraS('12s − 120 = 168; s = 24')).toBe('12 s − 120 = 168; s = 24');
    expect(splitAlgebraS('selling s samosas at 12 each is 12s')).toBe('selling s samosas at 12 each is 12 s');
  });

  it('leaves plurals alone', () => {
    expect(splitAlgebraS('Count up in 20s: 20, 40.')).toBe('Count up in 20s: 20, 40.');
    expect(splitAlgebraS('Take three 2s and one 3: 2 × 2 × 2 × 3')).toBe('Take three 2s and one 3: 2 × 2 × 2 × 3');
    expect(splitAlgebraS('digit sum = 4 × (number of 4s)')).toBe('digit sum = 4 × (number of 4s)');
    expect(splitAlgebraS("Let's count the 1s")).toBe("Let's count the 1s");
  });
});
