/**
 * Brute-force counts for the counting board: every case walked in code and the condition
 * tested directly, so a count on the board never rests on a formula alone. The generators
 * and the truth checks (checks.ts) both compare their formulas with these walks.
 *
 * Everything is a whole number and small: at most 100,000 cases are ever walked (the largest
 * in the bank is 9,000). Pure; client-safe.
 */

import type { RangeRule } from './types';

/** The most cases any walk may take; past it the board refuses. */
export const MAX_CASES = 100000;

export function fits(n: number, rule: RangeRule): boolean {
  if (rule.kind === 'odd') return n % 2 === 1;
  if (rule.kind === 'even') return n % 2 === 0;
  return rule.k > 0 && n % rule.k === 0;
}

/** Every number from `from` to `to` (both ends when inclusive, neither when not) that fits the rule. */
export function rangeTerms(from: number, to: number, inclusive: boolean, rule: RangeRule): number[] {
  if (!Number.isInteger(from) || !Number.isInteger(to) || to < from || to - from > MAX_CASES) return [];
  const out: number[] = [];
  const lo = inclusive ? from : from + 1;
  const hi = inclusive ? to : to - 1;
  for (let n = lo; n <= hi; n++) if (fits(n, rule)) out.push(n);
  return out;
}

export function digitsOf(n: number): number[] {
  return String(n).split('').map(Number);
}

/** What a number formed with digit boxes must satisfy. */
export interface SlotRules {
  length: number;
  repeat: boolean;
  pool?: number[];
  parity?: 'odd' | 'even';
  below?: number;
  /** place (0 = units) → parity its digit must have */
  perPlace?: Record<number, 'odd' | 'even'>;
}

/** Does this number (as digits, left to right) satisfy the rules? (Leading 0 never allowed.) */
export function satisfies(digits: number[], r: SlotRules): boolean {
  if (digits.length !== r.length || digits[0] === 0) return false;
  const n = Number(digits.join(''));
  const units = digits[digits.length - 1];
  if (r.parity === 'odd' && units % 2 !== 1) return false;
  if (r.parity === 'even' && units % 2 !== 0) return false;
  if (r.below !== undefined && !(n < r.below)) return false;
  for (const [p, par] of Object.entries(r.perPlace ?? {})) {
    const d = digits[digits.length - 1 - Number(p)];
    if (d === undefined || (par === 'odd' ? d % 2 !== 1 : d % 2 !== 0)) return false;
  }
  return true;
}

/** Every arrangement of `length` digits taken from the pool, each pool digit used at most once (by position, so repeated pool digits are allowed). */
export function arrangements(pool: number[], length: number): number[][] {
  const out: number[][] = [];
  const used = pool.map(() => false);
  const cur: number[] = [];
  const walk = () => {
    if (cur.length === length) { out.push([...cur]); return; }
    for (let i = 0; i < pool.length; i++) {
      if (used[i]) continue;
      used[i] = true;
      cur.push(pool[i]);
      walk();
      cur.pop();
      used[i] = false;
    }
  };
  if (length >= 1 && length <= pool.length && pool.length <= 6) walk();
  return out;
}

/** Every number the rules allow, smallest first (distinct numbers only). Null when there would be too many to walk. */
export function numbersFor(r: SlotRules): number[] | null {
  if (r.length < 1 || r.length > 5) return null;
  const out = new Set<number>();
  if (r.repeat) {
    const lo = 10 ** (r.length - 1);
    const hi = 10 ** r.length - 1;
    if (hi - lo + 1 > MAX_CASES) return null;
    for (let n = lo; n <= hi; n++) if (satisfies(digitsOf(n), r)) out.add(n);
  } else {
    if (!r.pool) return null;
    for (const a of arrangements(r.pool, r.length)) if (satisfies(a, r)) out.add(Number(a.join('')));
  }
  return Array.from(out).sort((a, b) => a - b);
}

/** Digits printed to number pages 1 to P. */
export function pageDigits(P: number): number {
  let t = 0;
  for (let p = 1; p <= P; p++) t += String(p).length;
  return t;
}

export function isPrime(n: number): boolean {
  if (!Number.isInteger(n) || n < 2) return false;
  for (let d = 2; d * d <= n; d++) if (n % d === 0) return false;
  return true;
}

/** How many times digit d is written when every prime from lo to hi is written out. */
export function digitInPrimes(d: number, lo: number, hi: number): number {
  let t = 0;
  for (let n = Math.max(2, lo); n <= hi; n++) {
    if (!isPrime(n)) continue;
    for (const c of String(n)) if (Number(c) === d) t++;
  }
  return t;
}

/** The greatest arrangement of every pool digit (each once, no leading 0) that fits the rule; null when none does. */
export function greatestOf(pool: number[], rule?: 'odd' | 'even'): number | null {
  let best: number | null = null;
  for (const a of arrangements(pool, pool.length)) {
    if (!satisfies(a, { length: pool.length, repeat: false, pool, parity: rule })) continue;
    const n = Number(a.join(''));
    if (best === null || n > best) best = n;
  }
  return best;
}

/**
 * The product rule for digits each used once: filling the boxes in `order` (box indices, 0 =
 * leftmost), every valid partial filling must leave exactly `counts[box]` digits for the next
 * box, where a digit "can go" when some complete number the rules allow starts that way.
 * True when it holds on every path.
 */
export function productRuleHolds(r: SlotRules, order: number[], counts: number[]): boolean {
  if (r.repeat || !r.pool) return false;
  const pool = r.pool;
  const valid = arrangements(pool, r.length).filter((a) => satisfies(a, r));
  const ok = (filled: Map<number, number>) => valid.filter((a) => Array.from(filled).every(([box, d]) => a[box] === d));
  const walk = (k: number, filled: Map<number, number>): boolean => {
    if (k === order.length) return true;
    const box = order[k];
    const rest = ok(filled);
    const options = Array.from(new Set(rest.map((a) => a[box])));
    if (options.length !== counts[box]) return false;
    for (const d of options) {
      const next = new Map(filled);
      next.set(box, d);
      if (!walk(k + 1, next)) return false;
    }
    return true;
  };
  return walk(0, new Map());
}
