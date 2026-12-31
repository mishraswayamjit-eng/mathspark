/**
 * Living Maths generator for the prime-rows scene of the factor tree board (rowsTypes.ts):
 * the HCF or LCM of three or four numbers (or of two numbers too big for the Venn),
 * taught the way those lessons already teach it: each number as a product of primes,
 * smallest first, then what every number shares (HCF) or the most of each prime (LCM).
 *
 * Everything is worked out here in whole numbers; no model is called, ever. Narration
 * comes from fixed sentence templates. When the numbers do not fit a phone or a child
 * (more slots than a row holds, a split by a prime above 13, an HCF of 1, a long LCM
 * line), `buildRowsScene` returns null and the question keeps its ordinary lesson. Every
 * scene is checked by rowsChecks.ts. Nothing here grades a child or touches XP or mastery.
 */

import type { StepAsk } from '../types';
import type { RowNote, RowToken } from './types';
import type { PrimeColumn, PrimeTile, RowsFrame, RowsLine, RowsScene } from './rowsTypes';
import { factorise, gcd, lcm, product, sameMultiset } from './primes';

/** Slots across one row (every column's slots together): more do not fit a phone. */
export const MAX_SLOTS = 9;
/** The biggest prime split off a number (a bigger prime may only be what is left). */
export const MAX_SPLIT_PRIME = 13;
/** Most factors on the answer line: more do not fit one line on a phone at the board's type size. */
export const MAX_FACTORS = 6;
/** The numbers the scene takes. */
export const MAX_NUMBER = 2000;
export const MAX_VALUE = 10000;

export interface RowsSceneInput {
  /** The question id: names the scene and picks the phrasing (stable). */
  id: string;
  want: 'hcf' | 'lcm';
  numbers: number[];
  /** The lesson's own prime lines, keyed by the number itself (not its place). They must agree with ours, or nothing is made. */
  lessonPrimes?: Record<number, number[]>;
}

class Refuse extends Error {}

function refuse(why: string): never {
  throw new Refuse(why);
}

export function whyNotRows(input: RowsSceneInput): string | null {
  try {
    build(input);
    return null;
  } catch (e) {
    return e instanceof Error ? e.message : String(e);
  }
}

export function buildRowsScene(input: RowsSceneInput): RowsScene | null {
  try {
    return build(input);
  } catch (e) {
    if (e instanceof Refuse) return null;
    throw e;
  }
}

// ── Words ─────────────────────────────────────────────────────────────────────

const WORD = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];

function count(k: number): string {
  return WORD[k] ?? String(k);
}

/** "2s", "11s": the digits a child sees on the tiles. */
function plural(p: number): string {
  return p + 's';
}

/** "one 2", "three 2s". */
function some(k: number, p: number): string {
  return `${count(k)} ${k === 1 ? p : plural(p)}`;
}

function cap(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

function times(values: number[]): string {
  return values.join(' times ');
}

function listOf(parts: Array<string | number>, last = 'and'): string {
  const p = parts.map(String);
  if (p.length <= 1) return p.join('');
  return p.slice(0, -1).join(', ') + ` ${last} ` + p[p.length - 1];
}

function hash(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return Math.abs(h);
}

/** "both numbers", "all three numbers". */
function everyOne(n: number): string {
  return n === 2 ? 'both numbers' : `all ${count(n)} numbers`;
}

// ── The generator ─────────────────────────────────────────────────────────────

function build(input: RowsSceneInput): RowsScene {
  const { numbers, want } = input;
  const N = numbers.length;
  if (N < 2 || N > 4) refuse('two to four numbers only');
  for (const n of numbers) if (!Number.isInteger(n) || n < 2 || n > MAX_NUMBER) refuse(`${n} is not a whole number from 2 to ${MAX_NUMBER}`);
  if (new Set(numbers).size !== N) refuse('a number is given twice');
  const v = hash(input.id);

  const primesOf = numbers.map((n) => factorise(n));
  primesOf.forEach((ps, i) => {
    // Every split-off prime is one a child can spot; only the last (what is left) may be bigger.
    if (ps.slice(0, -1).some((p) => p > MAX_SPLIT_PRIME)) refuse(`${numbers[i]} splits by too big a prime to spot`);
  });
  for (const [num, primes] of Object.entries(input.lessonPrimes ?? {})) {
    const i = numbers.indexOf(Number(num));
    if (i >= 0 && !sameMultiset(primes, primesOf[i])) refuse(`the lesson's primes of ${num} are not ours`);
  }

  // Columns: each prime, as many slots as the most of it in one number.
  const allPrimes = Array.from(new Set(primesOf.flat())).sort((a, b) => a - b);
  const countIn = (i: number, p: number) => primesOf[i].filter((x) => x === p).length;
  const columns: PrimeColumn[] = [];
  let slot = 0;
  for (const p of allPrimes) {
    const slots = Math.max(...numbers.map((_, i) => countIn(i, p)));
    columns.push({ prime: p, first: slot, slots });
    slot += slots;
  }
  if (slot > MAX_SLOTS) refuse(`${slot} slots in a row, more than a phone shows`);

  const tiles: PrimeTile[] = [];
  const tileAt: Array<Map<number, string>> = numbers.map(() => new Map());
  numbers.forEach((_, i) => {
    for (const c of columns) {
      for (let k = 0; k < countIn(i, c.prime); k++) {
        const id = `t${i}_${c.first + k}`;
        tiles.push({ id, of: i, value: c.prime, slot: c.first + k });
        tileAt[i].set(c.first + k, id);
      }
    }
  });
  const rowTiles = (i: number) => tiles.filter((t) => t.of === i);

  const hcf = numbers.reduce((a, b) => gcd(a, b));
  const big = numbers.reduce((a, b) => lcm(a, b));
  const value = want === 'hcf' ? hcf : big;
  if (want === 'hcf' && hcf === 1) refuse('nothing shared: the HCF is 1');
  if (value > MAX_VALUE) refuse('too big an answer');
  const label = want === 'hcf' ? 'HCF' : 'LCM';
  const spoken = want === 'hcf' ? 'H C F' : 'L C M';

  const lines: RowsLine[] = [];
  let asks = 0;

  // ── Each number into its primes ──
  numbers.forEach((n, i) => {
    const frames: RowsFrame[] = [];
    if (i === 0) {
      frames.push({
        say: v % 2 === 0
          ? `Let's write ${listOf(numbers)} as products of primes, with equal primes lined up in columns.`
          : `We break ${listOf(numbers)} into primes, and line up equal primes in columns.`,
        numbers: numbers.map((_, k) => k),
      });
    }
    const ps = primesOf[i];
    const lead = i === 0 ? '' : i === N - 1 ? 'And ' : 'Next, ';
    const say = ps.length === 1
      ? `${lead}${n} is a prime number already, so it is one tile.`
      : `${lead}${n} is ${times(ps)}.`;
    frames.push({ say: cap(say), snap: rowTiles(i).map((t) => t.id), lift: ['row:' + i] });
    lines.push({ kind: 'number', of: i, frames });
  });

  // ── What is shared (HCF) or the most of each prime (LCM) ──
  const shareFrames: RowsFrame[] = [];
  const picked = new Set<string>();
  /** The answer's factors, in order, each with the tiles it is a copy of. */
  const makers: Array<{ value: number; from: string[] }> = [];
  const unequalAt = columns.findIndex((c) => {
    const cs = numbers.map((_, i) => countIn(i, c.prime));
    return want === 'hcf' ? Math.min(...cs) > 0 && Math.max(...cs) > Math.min(...cs) : cs.some((k) => k > 0 && k < Math.max(...cs));
  });
  columns.forEach((c, ci) => {
    const p = c.prime;
    const cs = numbers.map((_, i) => countIn(i, p));
    const frame: RowsFrame = { say: '', lift: ['col:' + p] };
    if (want === 'hcf') {
      const k = Math.min(...cs);
      if (k === 0) {
        const missing = numbers.filter((_, i) => cs[i] === 0);
        frame.say = `${p} is not in ${listOf(missing, 'or')}, so it stays out.`;
      } else {
        const ids: string[] = [];
        for (let j = 0; j < k; j++) {
          const from = numbers.map((_, i) => 't:' + tileAt[i].get(c.first + j));
          numbers.forEach((_, i) => ids.push(tileAt[i].get(c.first + j)!));
          makers.push({ value: p, from });
        }
        ids.forEach((id) => picked.add(id));
        frame.pick = ids;
        if (cs.every((x) => x === k)) {
          frame.say = `${N === 2 ? 'Both numbers have' : 'Every number has'} ${some(k, p)}, so ${some(k, p)} ${k === 1 ? 'is' : 'are'} shared.`;
        } else {
          const parts = numbers.map((n, i) => (i === 0 ? `${n} has ${some(cs[i], p)}` : `${n} has ${count(cs[i])}`));
          frame.say = `${cap(listOf(parts))}. Only ${some(k, p)} ${k === 1 ? 'is' : 'are'} in ${N === 2 ? 'both' : 'every number'}.`;
        }
        if (ci === unequalAt && asks < 2) {
          const most = Math.max(...cs);
          const fewest = numbers[cs.indexOf(k)];
          const choices = [some(k, p), some(most, p)];
          const order = v % 2 === 0 ? [0, 1] : [1, 0];
          frame.ask = {
            prompt: `How many ${plural(p)} can ${everyOne(N)} share?`,
            choices: order.map((x) => choices[x]),
            answer: order.indexOf(0),
            ifNot: `A shared prime has to be in every number. ${fewest} has only ${some(k, p)}, so only ${count(k)} can be shared.`,
          };
          asks++;
        }
      }
    } else {
      const K = Math.max(...cs);
      const r = cs.indexOf(K);
      const ids: string[] = [];
      for (let j = 0; j < K; j++) {
        const id = tileAt[r].get(c.first + j)!;
        ids.push(id);
        makers.push({ value: p, from: ['t:' + id] });
      }
      ids.forEach((id) => picked.add(id));
      frame.pick = ids;
      const having = numbers.filter((_, i) => cs[i] > 0);
      const tied = numbers.filter((_, i) => cs[i] === K);
      frame.say = K === 1
        ? having.length === 1
          ? `Only ${having[0]} has a ${p}. The ${spoken} takes it.`
          : `${listOf(having)} each have one ${p}. The ${spoken} needs it just once.`
        : tied.length > 1
        ? `${listOf(tied)} each have the most ${plural(p)}: ${count(K)}. The ${spoken} takes ${count(K)}, from ${numbers[r]}.`
        : `${numbers[r]} has the most ${plural(p)}: ${count(K)}. The ${spoken} takes ${K === 2 ? 'both' : 'all ' + count(K)}.`;
      if (ci === unequalAt && asks < 2) {
        const sum = cs.reduce((a, b) => a + b, 0);
        if (sum !== K) {
          const choices = [some(K, p), some(sum, p)];
          const order = v % 2 === 0 ? [0, 1] : [1, 0];
          frame.ask = {
            prompt: `How many ${plural(p)} must the ${spoken} have?`,
            choices: order.map((x) => choices[x]),
            answer: order.indexOf(0),
            ifNot: `The ${spoken} has to hold each number, not all of them added up. ${numbers[r]} needs ${some(K, p)}, and those ${count(K)} hold the ${plural(p)} of every other number too.`,
          };
          asks++;
        }
      }
    }
    shareFrames.push(frame);
  });
  lines.push({ kind: 'share', frames: shareFrames });
  if (makers.length === 0) refuse('nothing makes the answer');
  if (makers.length > MAX_FACTORS) refuse('too many factors for one line');
  if (product(makers.map((m) => m.value)) !== value) refuse('the picked primes do not make the answer');

  // ── The answer ──
  let resultFrom: string[];
  if (makers.length >= 2) {
    const l = lines.length;
    const tokens: RowToken[] = [];
    const first: Record<string, string[]> = {};
    makers.forEach((m, i) => {
      if (i > 0) tokens.push({ id: 'x' + i, text: '×', role: 'op' });
      tokens.push({ id: 'f' + i, text: String(m.value), role: 'num' });
      first['f' + i] = m.from;
    });
    const factorIds = makers.map((_, i) => 'f' + i);
    tokens.push({ id: 'eq', text: '=', role: 'op' }, { id: 'v', text: String(value), role: 'num' });
    const values = makers.map((m) => m.value);
    const f1: RowsFrame = {
      say: want === 'hcf'
        ? `The ${spoken} is what ${N === 2 ? 'both numbers share' : 'every number shares'}: ${times(values)}.`
        : `The ${spoken} takes the most of each prime: ${times(values)}.`,
      show: tokens.filter((t) => t.id !== 'eq' && t.id !== 'v').map((t) => t.id),
      from: first,
    };
    const f2: RowsFrame = { say: `That makes ${value}.`, show: ['eq', 'v'], from: { v: factorIds.map((id) => `L${l}:${id}`) } };
    if (asks < 2 && values.length <= 3 && value <= 100) {
      f2.ask = predictionAsk(values, value, v);
      asks++;
    }
    lines.push({ kind: 'product', text: tokens.map((t) => t.text).join(' '), tokens, frames: [f1, f2] });
    resultFrom = [`L${l}:v`];
  } else {
    resultFrom = makers[0].from;
  }

  const resultLine = lines.length;
  const resultTokens: RowToken[] = [
    { id: 'lab', text: label, role: 'label' },
    { id: 'eq', text: '=', role: 'op' },
    { id: 'v', text: String(value), role: 'num' },
  ];
  lines.push({
    kind: 'result',
    text: resultTokens.map((t) => t.text).join(' '),
    tokens: resultTokens,
    frames: [{
      say: makers.length >= 2
        ? `So the ${spoken} of ${listOf(numbers)} is ${value}.`
        : `Only one ${value} is in every number, so the ${spoken} of ${listOf(numbers)} is ${value}.`,
      show: resultTokens.map((t) => t.id),
      from: { v: resultFrom },
      ringRow: true,
    }],
  });

  // ── Checks: each number given back ──
  let checks = 0;
  numbers.forEach((n, i) => {
    // HCF: what this number has left over. LCM: what the LCM has that this number lacks.
    let part: PrimeTile[];
    if (want === 'hcf') {
      part = rowTiles(i).filter((t) => !picked.has(t.id));
    } else {
      part = [];
      for (const c of columns) {
        const mine = countIn(i, c.prime);
        const taken = tiles.filter((t) => picked.has(t.id) && t.value === c.prime).sort((a, b) => a.slot - b.slot);
        part.push(...taken.slice(mine));
      }
    }
    if (part.length === 0) return;
    const q = product(part.map((t) => t.value));
    const qFrom = part.length === 1 ? ['t:' + part[0].id] : ['note:k' + i];
    const notes: RowNote[] | undefined = part.length === 1
      ? undefined
      : [{ id: 'k' + i, text: part.map((t) => String(t.value)).join(' × '), at: 'q', from: part.map((t) => 't:' + t.id) }];
    let tokens: RowToken[];
    let from: Record<string, string[]>;
    let say: string;
    const what = part.length === 1 ? `a ${q}` : times(part.map((t) => t.value));
    if (want === 'hcf') {
      tokens = [
        { id: 'h', text: String(value), role: 'num' }, { id: 'x', text: '×', role: 'op' }, { id: 'q', text: String(q), role: 'num' },
        { id: 'eq', text: '=', role: 'op' }, { id: 'n', text: String(n), role: 'num' },
      ];
      from = { h: [`L${resultLine}:v`], q: qFrom, n: ['num:' + i] };
      say = checks === 0
        ? `Check: ${n} has ${what} left over. ${value} times ${q} is ${n}.`
        : `And ${n}: ${value} times ${q} is ${n}.`;
    } else {
      tokens = [
        { id: 'n', text: String(n), role: 'num' }, { id: 'x', text: '×', role: 'op' }, { id: 'q', text: String(q), role: 'num' },
        { id: 'eq', text: '=', role: 'op' }, { id: 'l', text: String(value), role: 'num' },
      ];
      from = { n: ['num:' + i], q: qFrom, l: [`L${resultLine}:v`] };
      say = checks === 0
        ? part.length === 1
          ? `Check: ${n} lacks ${what} of the ${spoken}. ${n} times ${q} is ${value}.`
          : `Check: ${n} lacks ${what} of the ${spoken}, which make ${q}. ${n} times ${q} is ${value}.`
        : `And ${n} times ${q} is ${value} too.`;
    }
    const frame: RowsFrame = { say, show: tokens.map((t) => t.id), from, tick: true, lift: ['row:' + i] };
    if (notes) frame.notes = notes;
    lines.push({ kind: 'check', of: i, text: tokens.map((t) => t.text).join(' '), tokens, frames: [frame] });
    checks++;
  });
  if (checks === 0) refuse('nothing to check');

  return {
    board: 'factors',
    goal: 'rows',
    want,
    id: input.id,
    title: `${label} of ${listOf(numbers)}`,
    numbers: [...numbers],
    expect: { hcf, lcm: big, value },
    columns,
    tiles,
    lines,
  };
}

/** "What is 2 times 2 times 3?" with the product and two near misses (the sum; one prime too many). */
function predictionAsk(values: number[], value: number, v: number): StepAsk {
  const sum = values.reduce((t, x) => t + x, 0);
  const extra = value * values[0];
  const candidates = [sum, extra, value + values[0], value * 2 + 1].filter((c, i, all) => c !== value && c > 0 && all.indexOf(c) === i);
  const choices = [value, ...candidates.slice(0, 2)];
  const shift = v % choices.length;
  const shown = choices.map((_, i) => choices[(i + shift) % choices.length]);
  const steps: string[] = [];
  let acc = values[0];
  for (const f of values.slice(1)) {
    steps.push(`${acc} times ${f} is ${acc * f}`);
    acc *= f;
  }
  return {
    prompt: `What is ${times(values)}?`,
    choices: shown.map(String),
    answer: shown.indexOf(value),
    ifNot: cap(listOf(steps)) + '.',
  };
}
