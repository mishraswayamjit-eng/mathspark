import { describe, expect, it } from 'vitest';
import { optionLayout, bigOptionsGridCls } from './optionLayout';

describe('optionLayout', () => {
  it('puts short answers two to a row everywhere', () => {
    expect(optionLayout(['10', '18', '27', '9'])).toBe('pairs');
    expect(optionLayout(['6/8', '4/5', '9/16', '3/8'])).toBe('pairs');
  });

  it('stacks a little longer answers on a phone and pairs them only from tab', () => {
    expect(optionLayout(['70,000', '7,000', '₹1,250', '700'])).toBe('pairs-from-tab');
    expect(optionLayout(['70,000', '7,000', '7,00,000', '700'])).toBe('stack');
  });

  it('keeps answers too long for half a row big but one to a row', () => {
    expect(optionLayout(['800 seconds', '80 seconds', '8 minutes', '48 minutes'])).toBe('stack');
    expect(optionLayout(['8+5x=3x+18', '5x=10', 'x=5', 'x=2'])).toBe('stack');
  });

  it('lists long answers and maths one to a row', () => {
    expect(optionLayout(['Yes, because the bag costs less', 'No', 'Yes', 'No'])).toBe('list');
    expect(optionLayout(['\\frac{1}{2}', '2', '3', '4'])).toBe('list');
    expect(optionLayout([null, '2', '3', '4'])).toBe('list');
  });

  it('gives a one-column phone grid for pairs-from-tab', () => {
    expect(bigOptionsGridCls('pairs')).toContain('grid-cols-2');
    expect(bigOptionsGridCls('pairs-from-tab')).toMatch(/^grid-cols-1 .*tab:grid-cols-2/);
    expect(bigOptionsGridCls('stack')).not.toContain('grid-cols-2');
  });
});
