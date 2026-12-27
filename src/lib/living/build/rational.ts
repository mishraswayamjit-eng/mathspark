/**
 * Exact fractions for the Living Maths generators, so a decimal or a fraction
 * never rounds on its way through a solution. Numbers stay small in school
 * equations; anything that would leave the safe integer range is refused.
 */

export interface Q {
  n: number;
  d: number;
}

function gcd(a: number, b: number): number {
  a = Math.abs(a);
  b = Math.abs(b);
  while (b) [a, b] = [b, a % b];
  return a || 1;
}

function make(n: number, d: number): Q {
  if (d === 0) throw new Error('Division by zero');
  if (!Number.isSafeInteger(n) || !Number.isSafeInteger(d)) throw new Error('Number too large');
  const g = gcd(n, d);
  const s = d < 0 ? -1 : 1;
  return { n: (s * n) / g, d: (s * d) / g };
}

export const q = (n: number, d = 1): Q => make(n, d);
export const ZERO = q(0);
export const ONE = q(1);

export const add = (a: Q, b: Q): Q => make(a.n * b.d + b.n * a.d, a.d * b.d);
export const sub = (a: Q, b: Q): Q => make(a.n * b.d - b.n * a.d, a.d * b.d);
export const mul = (a: Q, b: Q): Q => make(a.n * b.n, a.d * b.d);
export const div = (a: Q, b: Q): Q => make(a.n * b.d, a.d * b.n);
export const neg = (a: Q): Q => make(-a.n, a.d);
export const abs = (a: Q): Q => make(Math.abs(a.n), a.d);
export const isZero = (a: Q): boolean => a.n === 0;
export const isOne = (a: Q): boolean => a.n === 1 && a.d === 1;
export const sign = (a: Q): number => Math.sign(a.n);
export const cmp = (a: Q, b: Q): number => Math.sign(sub(a, b).n);
export const eq = (a: Q, b: Q): boolean => a.n === b.n && a.d === b.d;
export const toNumber = (a: Q): number => a.n / a.d;

/** "12", "0.25", "2.5" from a decimal string. */
export function parseDecimal(s: string): Q {
  if (!/^\d+(\.\d+)?$/.test(s)) throw new Error('Not a number: ' + s);
  const [whole, frac = ''] = s.split('.');
  return make(Number(whole + frac), 10 ** frac.length);
}

/**
 * The number written as a school decimal, or null when it is not one with at
 * most `places` decimal places (a third, say). Always without a sign.
 */
export function decimalText(a: Q, places = 3): string | null {
  const x = abs(a);
  let d = x.d;
  while (d % 2 === 0) d /= 2;
  while (d % 5 === 0) d /= 5;
  if (d !== 1) return null;
  for (let p = 0; p <= places; p++) {
    const scaled = (x.n * 10 ** p) / x.d;
    if (Number.isInteger(scaled)) {
      if (p === 0) return String(scaled);
      const s = String(scaled).padStart(p + 1, '0');
      return s.slice(0, -p) + '.' + s.slice(-p);
    }
  }
  return null;
}
