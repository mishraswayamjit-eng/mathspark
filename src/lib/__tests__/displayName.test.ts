import { describe, expect, it } from 'vitest';
import { displayName } from '../displayName';

describe('displayName', () => {
  it('capitalises a lower-case first name', () => {
    expect(displayName('swayamjit')).toBe('Swayamjit');
  });

  it('capitalises every word and keeps the rest as typed', () => {
    expect(displayName('anna maria')).toBe('Anna Maria');
    expect(displayName('mcDonald')).toBe('McDonald');
    expect(displayName('ARJUN')).toBe('ARJUN');
    expect(displayName('priya deSouza')).toBe('Priya DeSouza');
  });

  it('trims the ends and squeezes runs of spaces', () => {
    expect(displayName('  meera  ')).toBe('Meera');
    expect(displayName('ravi   kumar')).toBe('Ravi Kumar');
    expect(displayName('\tasha\n')).toBe('Asha');
  });

  it('is safe on empty input', () => {
    expect(displayName('')).toBe('');
    expect(displayName('   ')).toBe('');
    expect(displayName(null)).toBe('');
    expect(displayName(undefined)).toBe('');
  });

  it('leaves scripts without capitals unchanged', () => {
    expect(displayName('आरव')).toBe('आरव');
    expect(displayName('  அருண்  ')).toBe('அருண்');
    expect(displayName('آرش')).toBe('آرش');
  });

  it('capitalises other cased scripts and accented letters', () => {
    expect(displayName('élodie')).toBe('Élodie');
    expect(displayName('ñandu')).toBe('Ñandu');
    expect(displayName('дмитрий')).toBe('Дмитрий');
  });

  it('never splits a character made of two code units', () => {
    expect(displayName('𝒶nna')).toBe('𝒶nna');
  });

  it('does not grow a word whose first letter upper-cases to two letters', () => {
    expect(displayName('ßtefan')).toBe('ßtefan');
  });

  it('is locale-free (a dotted capital I is never produced)', () => {
    expect(displayName('ishaan')).toBe('Ishaan');
  });

  it('leaves digits and marks at the start alone', () => {
    expect(displayName('2nd kid')).toBe('2nd Kid');
  });
});
