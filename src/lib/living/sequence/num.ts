/**
 * Numbers on the sequence strip: reading a printed term exactly, printing a value the
 * board works out, and saying a number aloud. Exact fractions throughout
 * (../build/rational.ts). Pure; client-safe.
 */

import { decimalText, parseDecimal, q, type Q } from '../build/rational';

/** Limits from the design (3.2): a term over 6 digits, more than 6 decimal places, a denominator over 12. */
export const MAX_DIGITS = 6;
export const MAX_PLACES = 6;
export const MAX_DEN = 12;

/** A printed term read exactly: "12", "0.001", "7/2", "2/4" (kept as one half). Null when it is not one of those. */
export function parseTerm(text: string): Q | null {
  const t = text.trim();
  let m = /^(\d+)\/(\d+)$/.exec(t);
  if (m) {
    const d = Number(m[2]);
    if (d === 0 || d > MAX_DEN || m[1].length > MAX_DIGITS) return null;
    return q(Number(m[1]), d);
  }
  m = /^(\d+)(?:\.(\d+))?$/.exec(t);
  if (!m) return null;
  if (m[1].replace(/^0+(?=\d)/, '').length > MAX_DIGITS || (m[2] ?? '').length > MAX_PLACES) return null;
  return parseDecimal(t);
}

/** How the question prints its terms, so filled boxes match: fractions, decimals or whole numbers. */
export function printStyle(texts: string[]): 'whole' | 'frac' | 'dec' {
  if (texts.some((t) => t.includes('/'))) return 'frac';
  if (texts.some((t) => t.includes('.'))) return 'dec';
  return 'whole';
}

/** A value printed the board's way, or null when it cannot be printed truthfully (negative, too long, a third as a decimal). */
export function printQ(v: Q, style: 'whole' | 'frac' | 'dec'): string | null {
  if (v.n < 0) return null;
  if (v.d === 1) return String(v.n).length > MAX_DIGITS ? null : String(v.n);
  if (style === 'frac') return v.d > MAX_DEN ? null : `${v.n}/${v.d}`;
  return decimalText(v, MAX_PLACES);
}

/** A whole amount for an arc or a row, printed: "17", "1/2", "0.5". */
export function amountText(v: Q, style: 'whole' | 'frac' | 'dec'): string | null {
  return printQ(v, style === 'whole' && v.d !== 1 ? 'frac' : style);
}

const ONES = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];
const PARTS: Record<number, [string, string]> = {
  2: ['half', 'halves'], 3: ['third', 'thirds'], 4: ['quarter', 'quarters'], 5: ['fifth', 'fifths'],
  6: ['sixth', 'sixths'], 7: ['seventh', 'sevenths'], 8: ['eighth', 'eighths'], 9: ['ninth', 'ninths'],
  10: ['tenth', 'tenths'], 11: ['eleventh', 'elevenths'], 12: ['twelfth', 'twelfths'],
};

/**
 * A printed number as Sparky says it: whole numbers and decimals as written (the voice
 * reads "0.001"), fractions by name ("seven halves", "one quarter", "two quarters").
 */
export function said(text: string): string {
  const m = /^(\d+)\/(\d+)$/.exec(text);
  if (!m) return text;
  const n = Number(m[1]);
  const part = PARTS[Number(m[2])];
  if (!part) return text.replace('/', ' over ');
  const top = n <= 12 ? ONES[n] : String(n);
  return `${top} ${n === 1 ? part[0] : part[1]}`;
}

/** "1st", "12th", "21st", "22nd" (the digit board's own `ordinal` says "21th", so this board keeps its own). */
export function ordinal(k: number): string {
  const t = k % 100;
  if (t >= 11 && t <= 13) return k + 'th';
  return k % 10 === 1 ? k + 'st' : k % 10 === 2 ? k + 'nd' : k % 10 === 3 ? k + 'rd' : k + 'th';
}

/** Generic helpers shared with the factor board's digit set. */
export { hash, listOf, Refuse, refuse } from '../factors/digitWords';
