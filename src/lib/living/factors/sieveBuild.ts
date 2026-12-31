/**
 * Living Maths generator for the sieve of the factor tree board (divTypes.ts): a grid of
 * numbers crossed out rule by rule, what is left ringed. For primes, the multiples of 2, 3,
 * 5 and 7 (the primes up to the square root of the largest number) are crossed out in turn,
 * as the lessons do it ("cross out the even ones; 95 ends in 5; always try 7"); a clue
 * ("1 left over in 3s") or a divisor test ("does 11 go into 2023?") writes one row per number
 * it tests, with the remainder, then crosses out the ones that fail.
 *
 * Everything is worked out here in whole numbers; no model is called, ever. Narration comes
 * from fixed sentence templates. When the numbers do not fit a phone (more than ten to a row,
 * three-digit cells, more than six rows for a clue) or the question has no single answer,
 * `buildSieveScene` returns null and the question keeps its ordinary lesson. Every scene is
 * checked by sieveChecks.ts. Nothing here grades a child or touches XP or mastery.
 */

import type { DivFrame, SieveCell, SieveGrid, SieveRule, SieveScene, SieveShape, SieveSource } from './divTypes';
import { Lines, Refuse, choicesOf, hash, isPrime, label, listOf, num, op, pick, refuse, type Part } from './divKit';

/** The most rows a clue or divisor test writes. */
export const MAX_TEST_ROWS = 6;
/** The most cells in one row of a grid. */
const MAX_COLS = 10;

export interface SieveInput {
  /** The question id: names the scene and picks the phrasing (stable). */
  id: string;
  shape: SieveShape;
  source: SieveSource;
  /** Run the sieve for primes on grid 0 first. */
  primes: boolean;
  clues: SieveRule[];
  givens: number[];
  /** Words for the result row (from the lesson's answer line): before or after the number. */
  words?: { text: string; at: 'before' | 'after'; eq: boolean };
}

export function whyNotSieve(input: SieveInput): string | null {
  try {
    build(input);
    return null;
  } catch (e) {
    return e instanceof Error ? e.message : String(e);
  }
}

export function buildSieveScene(input: SieveInput): SieveScene | null {
  try {
    return build(input);
  } catch (e) {
    if (e instanceof Refuse) return null;
    throw e;
  }
}

/** The cells and grid a source makes. */
export function gridOf(source: SieveSource): { grid: SieveGrid; cells: SieveCell[] } {
  const cells: SieveCell[] = [];
  if (source.kind === 'range') {
    const { lo, hi } = source;
    if (!Number.isInteger(lo) || !Number.isInteger(hi) || lo < 1 || hi > 99 || hi < lo) refuse('a range from 1 to 99 only');
    const first = Math.floor((lo - 1) / 10);
    for (let n = lo; n <= hi; n++) cells.push({ id: 'c' + n, value: n, grid: 0, row: Math.floor((n - 1) / 10) - first, col: (n - 1) % 10 });
    return { grid: { rows: Math.floor((hi - 1) / 10) - first + 1, cols: 10 }, cells };
  }
  if (source.kind === 'digits') {
    const ds = source.digits;
    if (ds.length < 2 || ds.length > 5 || ds.some((d) => !Number.isInteger(d) || d < 1 || d > 9) || new Set(ds).size !== ds.length) refuse('two to five different digits');
    ds.forEach((t, row) => ds.forEach((u, col) => cells.push({ id: 'c' + (10 * t + u), value: 10 * t + u, grid: 0, row, col })));
    return { grid: { rows: ds.length, cols: ds.length, rowHeads: ds.map(String), colHeads: ds.map(String) }, cells };
  }
  const values = source.kind === 'list' ? source.values : (() => {
    const out: number[] = [];
    for (let n = source.step; n < source.below; n += source.step) out.push(n);
    return out;
  })();
  if (values.length < 2 || values.length > MAX_COLS) refuse('two to ten numbers in a row');
  if (values.some((n) => !Number.isInteger(n) || n < 1 || n > 99) || new Set(values).size !== values.length) refuse('different whole numbers from 1 to 99');
  values.forEach((n, col) => cells.push({ id: 'c' + n, value: n, grid: 0, row: 0, col }));
  return { grid: { rows: 1, cols: values.length }, cells };
}

function reverse(n: number): number {
  return Number(String(n).split('').reverse().join(''));
}

function build(input: SieveInput): SieveScene {
  const v = hash(input.id);
  const { grid, cells } = gridOf(input.source);
  const grids: SieveGrid[] = [grid];
  const L = new Lines();
  const crossed = new Set<string>();
  const kept = new Set<string>();
  let asks = 0;
  const shape = input.shape;
  const standing = (g: number) => cells.filter((c) => c.grid === g && !crossed.has(c.id));

  const src = input.source;
  L.pic([{
    say: src.kind === 'range' ? `Here are the numbers from ${src.lo} to ${src.hi}.`
      : src.kind === 'digits' ? `Each digit must be ${listOf(src.digits, 'or')}: the tens down the side, the units along the top.`
      : src.kind === 'multiples' ? `None left over in ${src.step}s: here are the multiples of ${src.step} below ${src.below}.`
      : shape === 'outlier' ? 'Here are the numbers. Let us test each one.'
      : shape === 'three' ? `Here are the square numbers up to ${Math.max(...input.givens)}.` : 'Here are the numbers to test.',
    grid: 0,
  }]);

  const cross = (g: number, rule: SieveRule, ids: string[], say: string, extra: Partial<DivFrame> = {}) => {
    for (const id of ids) { crossed.add(id); kept.delete(id); }
    L.pic([{ say, cross: { rule, cells: ids }, ...extra }]);
    void g;
  };

  /** The sieve for primes on grid g: 1, then the multiples of each prime up to the square root of the largest. */
  const sieve = (g: number, only2 = false) => {
    const mine = cells.filter((c) => c.grid === g);
    const max = Math.max(...mine.map((c) => c.value));
    const one = mine.find((c) => c.value === 1);
    if (one) cross(g, { kind: 'one' }, [one.id], '1 is not a prime number: it has only one factor.');
    const ps: number[] = [];
    for (let p = 2; p * p <= max; p++) if (isPrime(p)) ps.push(p);
    for (const p of only2 ? [2] : ps) {
      const hit = standing(g).filter((c) => c.value % p === 0 && c.value !== p);
      const hasP = mine.some((c) => c.value === p);
      const vals = hit.map((c) => c.value);
      const say = hit.length === 0
        ? p === 2 ? 'None of them is even, so 2 goes into none of them.' : `${p} goes into none of the numbers left.`
        : p === 2 ? (hasP ? 'Keep 2, and cross out the other even numbers: 2 goes into each of them.' : 'Cross out the even numbers: 2 goes into each of them.')
        : hasP ? `Keep ${p}, and cross out the other multiples of ${p}.`
        : `Cross out the multiples of ${p}${hit.length <= 3 ? ': ' + listOf(vals) : ''}.`;
      const extra: Partial<DivFrame> = {};
      const late = p >= 7 && hit.length >= 1 && hit.length <= 4;
      if (late && asks < 2) {
        const others = standing(g).filter((c) => !hit.includes(c) && c.value !== p).map((c) => c.value);
        const target = vals[vals.length - 1];
        const near = [...others].sort((a, b) => Math.abs(a - target) - Math.abs(b - target)).slice(0, 2);
        if (near.length >= 1) {
          extra.ask = {
            prompt: `Which of these does ${p} go into?`,
            ...choicesOf(String(target), near.map(String), v),
            ifNot: `${p} times ${target / p} is ${target}, so ${p} goes into ${target}.`,
          };
          asks++;
        }
      }
      cross(g, { kind: 'multiples', p }, hit.map((c) => c.id), say, extra);
      if (late) {
        for (const c of hit) {
          L.row('work', [num(c.value, 'cell:' + c.id), op('='), pick(p), op('×'), pick(c.value / p)], {
            say: `${p} times ${c.value / p} is ${c.value}.`,
            lift: ['cell:' + c.id],
          }, 'ev');
        }
      }
    }
    const left = standing(g).filter((c) => !only2 || c.value % 2 === 0);
    for (const c of left) kept.add(c.id);
    L.pic([{
      say: only2
        ? `What is even and still standing is ${listOf(left.map((c) => c.value))} alone: its only factors are 1 and itself.`
        : `What is left is prime: only 1 and itself go into ${left.length === 1 ? 'it' : 'each one'}.`,
      keep: left.map((c) => c.id),
    }]);
  };

  if (input.primes) sieve(0, shape === 'even');

  let g1Cells: SieveCell[] = [];
  if (shape === 'reverse') {
    const primes = cells.filter((c) => c.grid === 0 && kept.has(c.id));
    if (primes.length < 2 || primes.length > MAX_COLS) refuse('two to ten primes to reverse');
    if (primes.some((c) => c.value < 10 || c.value % 10 === 0)) refuse('only two-digit primes reverse');
    g1Cells = primes.map((c, col) => ({ id: 'r' + c.value, value: reverse(c.value), grid: 1, row: 0, col, from: c.id }));
    cells.push(...g1Cells);
    grids.push({ rows: 1, cols: g1Cells.length });
    L.pic([{ say: 'Now reverse the digits of each prime.', grid: 1, spawn: g1Cells.map((c) => c.id) }]);
    sieve(1);
    const stay = g1Cells.filter((c) => kept.has(c.id)).map((c) => cells.find((x) => x.id === c.from)!);
    L.pic([{ say: `So ${listOf(stay.map((c) => c.value))} stay prime when reversed.`, lift: stay.map((c) => 'cell:' + c.id) }]);
  }

  for (const rule of input.clues) {
    if (rule.kind === 'remainder' && rule.d === 2) {
      const hit = standing(0).filter((c) => c.value % 2 !== rule.r);
      cross(0, rule, hit.map((c) => c.id), rule.r === 1
        ? '1 left over in 2s means the number is odd: cross out the even ones.'
        : 'None left over in 2s means the number is even: cross out the odd ones.');
      continue;
    }
    if (rule.kind === 'three') {
      // Count each number's factors; cross out the ones without exactly three.
      const factorsOf = (n: number) => Array.from({ length: n }, (_, i) => i + 1).filter((d) => n % d === 0);
      const hit = standing(0).filter((c) => factorsOf(c.value).length !== 3);
      const said = hit.map((c) => {
        const fs = factorsOf(c.value);
        if (fs.length === 1) return `${c.value} has only one factor`;
        return fs.length <= 5 ? `${c.value} has ${fs.length}: ${listOf(fs)}` : `${c.value} has ${fs.length}`;
      });
      const extra: Partial<DivFrame> = {};
      const target = hit.find((c) => c.value > 1);
      const others = standing(0).filter((c) => !hit.includes(c));
      if (target && others.length >= 2 && asks < 2) {
        const near = [...others].sort((a, b) => Math.abs(a.value - target.value) - Math.abs(b.value - target.value)).slice(0, 2);
        extra.ask = {
          prompt: 'Which of these does not have exactly three factors?',
          ...choicesOf(String(target.value), near.map((c) => String(c.value)), v),
          ifNot: `${target.value} has ${factorsOf(target.value).length} factors: ${listOf(factorsOf(target.value))}.`,
        };
        asks++;
      }
      cross(0, rule, hit.map((c) => c.id), hit.length === 0
        ? 'Every one of them has exactly three factors.'
        : `Cross out ${listOf(hit.map((c) => c.value))}. ${said.map((x) => x.charAt(0).toUpperCase() + x.slice(1)).join('. ')}.`, extra);
      continue;
    }
    if (rule.kind !== 'remainder' && rule.kind !== 'divides') refuse('a clue must be a remainder or a divisor test');
    const tested = standing(0);
    if (tested.length > MAX_TEST_ROWS) refuse(`${tested.length} rows to test`);
    const fails: SieveCell[] = [];
    for (const c of tested) {
      if (rule.kind === 'remainder') {
        const q = Math.floor(c.value / rule.d);
        const rr = c.value % rule.d;
        const parts: Part[] = [num(c.value, 'cell:' + c.id), op('='), num(rule.d, 'given'), op('×'), pick(q)];
        if (rr > 0) parts.push(op('+'), pick(rr));
        L.row('work', parts, {
          say: rr > 0 ? `${c.value} is ${q} ${rule.d}s and ${rr} more.` : `${c.value} is exactly ${q} ${rule.d}s.`,
          lift: ['cell:' + c.id],
        }, 'ev');
        if (rr !== rule.r) fails.push(c);
      } else {
        const q = Math.floor(rule.n / c.value);
        const rr = rule.n % c.value;
        const parts: Part[] = [num(rule.n, 'given'), op('='), num(c.value, 'cell:' + c.id), op('×'), pick(q)];
        if (rr > 0) parts.push(op('+'), pick(rr));
        L.row('work', parts, {
          say: rr === 0 ? `${c.value} goes into ${rule.n} exactly: ${c.value} times ${q} is ${rule.n}.` : `${c.value} goes into ${rule.n} ${q} times, with ${rr} left over.`,
          lift: ['cell:' + c.id],
        }, 'ev');
        if (rr !== 0) fails.push(c);
      }
    }
    const vals = fails.map((c) => c.value);
    const say = rule.kind === 'remainder'
      ? fails.length === 0 ? `Every one of them leaves ${rule.r} over.` : rule.r === 0 ? `Cross out ${listOf(vals)}: ${fails.length === 1 ? 'it leaves' : 'they leave'} some over.` : `Cross out ${listOf(vals)}: ${fails.length === 1 ? 'it does' : 'they do'} not leave ${rule.r} over.`
      : fails.length === 0 ? `Every one of them goes into ${rule.n} exactly.` : `Cross out ${listOf(vals)}: ${fails.length === 1 ? 'it does' : 'they do'} not go into ${rule.n} exactly.`;
    cross(0, rule, fails.map((c) => c.id), say);
  }
  if (input.clues.length > 0) {
    const left = standing(0);
    for (const c of left) kept.add(c.id);
    const each = shape === 'three' && left.length > 0
      ? ` ${left[0].value} has 1, ${Math.round(Math.sqrt(left[0].value))} and ${left[0].value}${left.length > 1 ? ', and each of the others has exactly three factors too' : ''}.`
      : '';
    L.pic([{
      say: (left.length === 1 ? `Only ${left[0].value} is left.` : `${listOf(left.map((c) => c.value))} are left.`) + each,
      keep: left.map((c) => c.id),
    }]);
  }

  // ── The answer ──
  let answer: number;
  const resultParts = (value: number, from: string): Part[] => {
    const w = input.words;
    if (w?.at === 'before') return [label(w.text), ...(w.eq ? [op('=')] : []), num(value, from)];
    if (w?.at === 'after') return [num(value, from), label(w.text)];
    return [label('Answer'), op('='), num(value, from)];
  };
  if (shape === 'count' || shape === 'odd' || shape === 'digits' || shape === 'reverse') {
    const g = shape === 'reverse' ? 1 : 0;
    const gr = grids[g];
    const total = cells.filter((c) => c.grid === g && kept.has(c.id)).length;
    let totalFrom = 'kept:' + g;
    if (gr.rows > 1) {
      const terms = Array.from({ length: gr.rows }, (_, r) => cells.filter((c) => c.grid === g && c.row === r && kept.has(c.id)).length);
      const groups: number[][] = [];
      for (let i = 0; i < terms.length; i += 5) groups.push(Array.from({ length: Math.min(5, terms.length - i) }, (_, k) => i + k));
      const sumRows: Array<{ line: number; value: number }> = [];
      groups.forEach((rows, gi) => {
        const parts: Part[] = [];
        rows.forEach((r, k) => {
          if (k > 0) parts.push(op('+'));
          parts.push(num(terms[r], `count:${g}:${r}`));
        });
        const s = rows.reduce((t, r) => t + terms[r], 0);
        parts.push(op('='), num(s));
        const line = L.row('work', parts, {
          say: gi === 0 ? `Count what is ringed in each row: ${listOf(rows.map((r) => terms[r]))} make ${s}.` : `Then ${listOf(rows.map((r) => terms[r]))} make ${s}.`,
          lift: rows.map((r) => `row:${g}:${r}`),
        });
        sumRows.push({ line, value: s });
      });
      if (sumRows.length === 1) totalFrom = `L${sumRows[0].line}:v`;
      else {
        const parts: Part[] = [];
        sumRows.forEach((s, k) => {
          if (k > 0) parts.push(op('+'));
          parts.push(num(s.value, `L${s.line}:v`));
        });
        parts.push(op('='), num(total));
        const line = L.row('work', parts, { say: `${listOf(sumRows.map((s) => s.value))} make ${total}.` });
        totalFrom = `L${line}:v`;
      }
    }
    if (shape === 'odd') {
      const two = cells.find((c) => c.grid === 0 && c.value === 2 && kept.has(c.id));
      if (!two) refuse('no 2 to take away');
      answer = total - 1;
      L.row('result', [num(total, totalFrom), op('−'), pick(1), op('='), num(answer)], {
        say: `Take away 2, the only even prime: ${total} take away 1 is ${answer}.`,
        lift: ['cell:' + two.id],
      });
    } else {
      answer = total;
      L.row('result', [num(total, totalFrom), label(total === 1 ? 'prime' : 'primes')], {
        say: shape === 'reverse' ? `So ${total} of them stay prime.` : `So there ${total === 1 ? 'is 1 prime' : `are ${total} primes`}.`,
      });
    }
  } else if (shape === 'even') {
    const evens = cells.filter((c) => kept.has(c.id));
    answer = evens.length;
    L.row('result', [num(answer, 'kept:0'), label(answer === 1 ? 'even prime' : 'even primes')], {
      say: answer === 1 ? `So there is just 1 even prime: the number ${evens[0].value}.` : `So there are ${answer} even primes.`,
    });
  } else if (shape === 'outlier') {
    const out = cells.filter((c) => crossed.has(c.id));
    if (out.length !== 1) refuse(`${out.length} numbers are not prime, not one`);
    const x = out[0];
    const p = Array.from({ length: x.value }, (_, i) => i + 2).find((d) => x.value % d === 0)!;
    answer = x.value;
    L.row('result', [pick(p), op('×'), pick(x.value / p), op('='), num(x.value, 'cell:' + x.id)], {
      say: `${x.value} is the one that is not prime: ${p} times ${x.value / p} is ${x.value}.`,
      lift: ['cell:' + x.id],
    });
  } else if (shape === 'clue') {
    const left = standing(0);
    if (left.length !== 1) refuse(`${left.length} numbers fit every clue, not one`);
    answer = left[0].value;
    L.row('result', resultParts(answer, 'cell:' + left[0].id), { say: `So the answer is ${answer}.` });
  } else if (shape === 'three') {
    if (input.clues.length !== 1 || input.clues[0].kind !== 'three' || input.primes) refuse('three factors is one clue, with no prime sieve');
    answer = standing(0).length;
    if (answer === 0) refuse('no number with exactly three factors');
    L.row('result', [num(answer, 'kept:0'), label(answer === 1 ? 'number' : 'numbers')], {
      say: `So ${answer === 1 ? '1 number has' : `${answer} numbers have`} exactly three factors.`,
    });
  } else if (shape === 'divides') {
    answer = standing(0).length;
    L.row('result', resultParts(answer, 'kept:0'), { say: `${answer === 1 ? 'One of them goes' : `${answer} of them go`} in exactly, so the answer is ${answer}.` });
  } else {
    const out = cells.filter((c) => crossed.has(c.id));
    if (out.length !== 1) refuse(`${out.length} numbers do not go in, not one`);
    answer = out[0].value;
    L.row('result', resultParts(answer, 'cell:' + out[0].id), { say: `So it cannot be ${answer}.`, lift: ['cell:' + out[0].id] });
  }

  return {
    board: 'factors',
    goal: 'sieve',
    shape,
    id: input.id,
    title: titleOf(input),
    source: JSON.parse(JSON.stringify(input.source)) as SieveSource,
    clues: input.clues.map((c) => ({ ...c })),
    primes: input.primes,
    givens: [...input.givens],
    grids,
    cells,
    answer,
    lines: L.lines,
  };
}

function titleOf(input: SieveInput): string {
  const s = input.source;
  const what = s.kind === 'range' ? `from ${s.lo} to ${s.hi}` : s.kind === 'digits' ? `made of ${listOf(s.digits)}` : s.kind === 'multiples' ? `multiples of ${s.step} below ${s.below}` : listOf(s.values);
  switch (input.shape) {
    case 'count': return `Primes ${what}`;
    case 'odd': return `Odd primes ${what}`;
    case 'even': return `Even primes ${what}`;
    case 'outlier': return `The odd one out: ${what}`;
    case 'digits': return `Primes ${what}`;
    case 'reverse': return `Primes ${what}, reversed`;
    case 'clue': return `Clues: ${what}`;
    case 'divides': return `Which of ${what} go in`;
    case 'cannot': return `Which of ${what} cannot`;
    case 'three': return `Exactly three factors: ${what}`;
  }
}
