/**
 * Whole-number helpers for the factor tree board: primes, the smallest-prime-first
 * split every factor tree in the app uses, and HCF and LCM worked out by Euclid
 * (never from a tree, so the truth checks have a second, independent route).
 *
 * Pure and exact: small whole numbers only. Client-safe.
 */

export function isPrime(n: number): boolean {
  if (!Number.isInteger(n) || n < 2) return false;
  for (let d = 2; d * d <= n; d++) if (n % d === 0) return false;
  return true;
}

/** The smallest prime that divides n (n itself when n is prime). n ≥ 2. */
export function smallestPrime(n: number): number {
  for (let d = 2; d * d <= n; d++) if (n % d === 0) return d;
  return n;
}

/** The prime factors of n, smallest first, with repeats: 56 → [2, 2, 2, 7]. */
export function factorise(n: number): number[] {
  const out: number[] = [];
  let cur = n;
  while (cur > 1) {
    const p = smallestPrime(cur);
    out.push(p);
    cur /= p;
  }
  return out;
}

export function gcd(a: number, b: number): number {
  let x = Math.abs(a);
  let y = Math.abs(b);
  while (y !== 0) [x, y] = [y, x % y];
  return x;
}

export function lcm(a: number, b: number): number {
  return (a / gcd(a, b)) * b;
}

export function product(values: number[]): number {
  return values.reduce((p, v) => p * v, 1);
}

/** Sorted copy, smallest first. */
export function sorted(values: number[]): number[] {
  return [...values].sort((x, y) => x - y);
}

export function sameMultiset(a: number[], b: number[]): boolean {
  const x = sorted(a);
  const y = sorted(b);
  return x.length === y.length && x.every((v, i) => v === y[i]);
}

/** What both have, counted the fewer number of times: [2,2,2,7] ∩ [2,2,2,2,3] = [2,2,2]. */
export function common(a: number[], b: number[]): number[] {
  const rest = [...b];
  const out: number[] = [];
  for (const v of sorted(a)) {
    const i = rest.indexOf(v);
    if (i >= 0) {
      out.push(v);
      rest.splice(i, 1);
    }
  }
  return out;
}

/** a with b taken out once per value: [2,2,2,2,3] − [2,2,2] = [2,3]. */
export function minus(a: number[], b: number[]): number[] {
  const rest = [...a];
  for (const v of b) {
    const i = rest.indexOf(v);
    if (i >= 0) rest.splice(i, 1);
  }
  return sorted(rest);
}

export function countOf(values: number[], v: number): number {
  return values.filter((x) => x === v).length;
}
