/**
 * Finding a sequence's rule from its given terms, exactly (design 2.2, "Finding the
 * rule"). The board tries three rules, each only when the shown terms are enough to
 * establish it:
 *
 *   add       3 given terms (or fewer with a jump stated in the question); every given
 *             term is first + (position − 1) × d, d not 0
 *   multiply  3 given terms including two neighbours, none zero; every given term is
 *             first × r^(position − 1), r positive and not 1
 *   growing   4 given terms in a row from the 1st, and only when the lesson teaches with a
 *             row of jumps; the jumps change by the same step, not 0, and never change sign
 *   primes    (number round three) 5 given terms in a row from the 1st, tried only by name
 *             (tryPrimes) when no other rule fits and the lesson calls its jumps primes; the
 *             jumps are prime numbers in order with none left out, all one way
 *
 * When none fits the board refuses, and when two fit with different answers it refuses
 * too. Pure; client-safe.
 */

import { add, div, eq, isOne, isZero, mul, q, sign, sub, ZERO, type Q } from '../build/rational';
import type { SeqRule } from './types';

export interface Term {
  pos: number;
  value: Q;
}

/** A whole number with exactly two factors, 1 and itself. */
export function isPrime(n: number): boolean {
  if (!Number.isInteger(n) || n < 2) return false;
  for (let k = 2; k * k <= n; k++) if (n % k === 0) return false;
  return true;
}

/** The first prime after n. */
export function nextPrime(n: number): number {
  let k = Math.floor(n) + 1;
  while (!isPrime(k)) k++;
  return k;
}

/** The jump from place p to p + 1 under a primes rule (signed): the first jump's prime, moved on p − 1 primes. */
function primeJump(rule: SeqRule, p: number): Q {
  const s = sign(rule.step);
  if (rule.step.d !== 1 || !isPrime(Math.abs(rule.step.n))) throw new Error('No such place: a primes rule must start on a prime');
  let j = Math.abs(rule.step.n);
  for (let k = 1; k < p; k++) j = nextPrime(j);
  return q(s * j);
}

/** The rule's value at a place: add a + (p − 1)d; multiply a·r^(p − 1); growing a + the jumps up to p. */
export function valueAt(rule: SeqRule, first: Q, p: number): Q {
  if (p < 1 || !Number.isInteger(p)) throw new Error('No such place: ' + p);
  if (rule.kind === 'add') return add(first, mul(q(p - 1), rule.step));
  if (rule.kind === 'primes') {
    let v = first;
    for (let k = 1; k < p; k++) v = add(v, primeJump(rule, k));
    return v;
  }
  if (rule.kind === 'multiply') {
    let v = first;
    for (let k = 1; k < p; k++) v = mul(v, rule.step);
    return v;
  }
  let v = first;
  let jump = rule.step;
  for (let k = 1; k < p; k++) {
    v = add(v, jump);
    jump = add(jump, rule.second ?? ZERO);
  }
  return v;
}

/** The jump from place p to p + 1 under a growing rule (signed). */
export function jumpAt(rule: SeqRule, p: number): Q {
  if (rule.kind === 'add') return rule.step;
  if (rule.kind === 'primes') return primeJump(rule, p);
  if (rule.kind !== 'growing') throw new Error('Only add and growing rules have jumps');
  return add(rule.step, mul(q(p - 1), rule.second ?? ZERO));
}

export interface FoundRule {
  rule: SeqRule;
  /** The value at place 1. */
  first: Q;
}

function fits(found: FoundRule, terms: Term[]): boolean {
  return terms.every((t) => eq(valueAt(found.rule, found.first, t.pos), t.value));
}

export function tryAdd(terms: Term[], stated?: Q): FoundRule | null {
  const sorted = [...terms].sort((a, b) => a.pos - b.pos);
  let d: Q | null = stated ?? null;
  if (sorted.length < (stated ? 1 : 3)) return null;
  if (!d) {
    const [a, b] = sorted;
    d = div(sub(b.value, a.value), q(b.pos - a.pos));
  }
  if (isZero(d)) return null;
  const first = sub(sorted[0].value, mul(q(sorted[0].pos - 1), d));
  const found: FoundRule = { rule: { kind: 'add', step: d }, first };
  return fits(found, sorted) ? found : null;
}

export function tryMultiply(terms: Term[]): FoundRule | null {
  const sorted = [...terms].sort((a, b) => a.pos - b.pos);
  if (sorted.length < 3 || sorted.some((t) => isZero(t.value) || sign(t.value) < 0)) return null;
  const k = sorted.findIndex((t, i) => i > 0 && t.pos === sorted[i - 1].pos + 1);
  if (k < 0) return null;
  const r = div(sorted[k].value, sorted[k - 1].value);
  if (isOne(r) || sign(r) <= 0) return null;
  let first = sorted[0].value;
  for (let p = sorted[0].pos; p > 1; p--) first = div(first, r);
  const found: FoundRule = { rule: { kind: 'multiply', step: r }, first };
  return fits(found, sorted) ? found : null;
}

export function tryGrowing(terms: Term[]): FoundRule | null {
  const sorted = [...terms].sort((a, b) => a.pos - b.pos);
  // Four or more in a row from the 1st.
  let run = 0;
  while (run < sorted.length && sorted[run].pos === run + 1) run++;
  if (run < 4) return null;
  const jumps: Q[] = [];
  for (let i = 1; i < run; i++) jumps.push(sub(sorted[i].value, sorted[i - 1].value));
  const s = sub(jumps[1], jumps[0]);
  if (isZero(s)) return null;
  for (let i = 2; i < jumps.length; i++) if (!eq(sub(jumps[i], jumps[i - 1]), s)) return null;
  const found: FoundRule = { rule: { kind: 'growing', step: jumps[0], second: s }, first: sorted[0].value };
  return fits(found, sorted) ? found : null;
}

/**
 * primes (number round three): five or more terms in a row from the 1st; every jump goes the
 * same way and is a whole number; the first is a prime and each next one is the next prime, so
 * no prime is left out. Never part of rulesFitting: the reader tries it by name, only when no
 * other rule fits and the lesson itself calls the jumps primes, so nothing served before changes.
 */
export function tryPrimes(terms: Term[]): FoundRule | null {
  const sorted = [...terms].sort((a, b) => a.pos - b.pos);
  let run = 0;
  while (run < sorted.length && sorted[run].pos === run + 1) run++;
  if (run < 5) return null;
  const jumps: Q[] = [];
  for (let i = 1; i < run; i++) jumps.push(sub(sorted[i].value, sorted[i - 1].value));
  const s = sign(jumps[0]);
  if (s === 0 || jumps.some((j) => j.d !== 1 || sign(j) !== s)) return null;
  const sizes = jumps.map((j) => Math.abs(j.n));
  if (!isPrime(sizes[0])) return null;
  for (let i = 1; i < sizes.length; i++) if (sizes[i] !== nextPrime(sizes[i - 1])) return null;
  const found: FoundRule = { rule: { kind: 'primes', step: jumps[0] }, first: sorted[0].value };
  return fits(found, sorted) ? found : null;
}

/**
 * Every rule that fits the given terms with enough of them to count. `growingTaught`:
 * the lesson teaches with a row of jumps (growing is tried only then). `stated`: a jump
 * the question states in words.
 */
export function rulesFitting(terms: Term[], opts: { growingTaught: boolean; stated?: Q }): FoundRule[] {
  const out: FoundRule[] = [];
  const a = tryAdd(terms, opts.stated);
  if (a) out.push(a);
  if (!opts.stated) {
    const m = tryMultiply(terms);
    if (m) out.push(m);
    if (opts.growingTaught) {
      const g = tryGrowing(terms);
      if (g) out.push(g);
    }
  }
  return out;
}

/** The one rule, or null when none fits or two fit with different values at the places asked. */
export function theRule(terms: Term[], asked: number[], opts: { growingTaught: boolean; stated?: Q }): FoundRule | null {
  const found = rulesFitting(terms, opts);
  if (found.length === 0) return null;
  const [one, ...rest] = found;
  for (const other of rest) {
    if (asked.some((p) => !eq(valueAt(one.rule, one.first, p), valueAt(other.rule, other.first, p)))) return null;
  }
  return one;
}
