/**
 * Living Maths generator for the factor tree board: the HCF or LCM of two numbers,
 * taught the way the lessons already teach it (trees, then a Venn diagram).
 *
 *   trees     each number splits off its smallest prime, again and again, as every
 *             factor tree in the app does; primes get a ring
 *   primes    each tree's leaves fly down into its prime line, "56 = 2 × 2 × 2 × 7"
 *   venn      a prime both numbers have: one copy from each line meet in the middle;
 *             the rest stay on their own side
 *   answer    HCF: multiply the middle. LCM: multiply everything, once
 *   check     each number given back from its circle: "8 × 7 = 56"
 *
 * Everything is worked out here in whole numbers; no model is called, ever. Narration
 * comes from fixed sentence templates. When the numbers do not fit a phone or a child
 * (more than 6 primes in a tree, a split by a prime above 13, too many primes in a
 * region), `buildFactorScene` returns null and the question keeps its ordinary lesson.
 * Every scene is checked by checks.ts. Nothing here grades a child or touches XP or mastery.
 */

import type { Chip, FactorAsk, FactorFrame, FactorGoal, FactorLine, FactorMiss, FactorScene, Region, RowNote, RowToken, Side, TreeNode } from './types';
import { common, countOf, factorise, gcd, isPrime, lcm, minus, product, sameMultiset, smallestPrime } from './primes';

/** Most primes one tree may have: deeper trees do not fit a phone. */
export const MAX_LEAVES = 6;
/** Most primes in the middle of the Venn, and on one side of it. */
export const MAX_MIDDLE = 4;
export const MAX_SIDE = 6;
/** Most primes an LCM multiplies (one written line). */
export const MAX_LCM_FACTORS = 8;
/** The biggest prime a child is asked to split off (a bigger prime may only be what is left). */
export const MAX_SPLIT_PRIME = 13;

export interface FactorSceneInput {
  /** The question id: names the scene and picks the phrasing (stable). */
  id: string;
  goal: FactorGoal;
  numbers: [number, number];
  /** The lesson's own prime lines, by number. They must agree with ours, or nothing is made. */
  lessonPrimes?: Record<number, number[]>;
}

class Refuse extends Error {}

function refuse(why: string): never {
  throw new Refuse(why);
}

export function whyNotFactors(input: FactorSceneInput): string | null {
  try {
    build(input);
    return null;
  } catch (e) {
    return e instanceof Error ? e.message : String(e);
  }
}

export function buildFactorScene(input: FactorSceneInput): FactorScene | null {
  try {
    return build(input);
  } catch (e) {
    if (e instanceof Refuse) return null;
    throw e;
  }
}

// ── Words ─────────────────────────────────────────────────────────────────────

const WORD = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen'];

function count(k: number): string {
  return WORD[k] ?? String(k);
}

/** "twos", "sevens", "41s". */
function plural(p: number): string {
  return p < WORD.length ? WORD[p] + 's' : p + 's';
}

/** "a 2", "an 11", "an 83". */
function a(p: number): string {
  return (p === 11 || p === 8 || /^8/.test(String(p)) ? 'an ' : 'a ') + p;
}

function cap(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/** "2 times 2 times 7". */
function times(values: number[]): string {
  return values.join(' times ');
}

/** "7", "2 and 3", "2, 3 and 5". */
function listOf(parts: string[]): string {
  if (parts.length <= 1) return parts.join('');
  return parts.slice(0, -1).join(', ') + ' and ' + parts[parts.length - 1];
}

function hash(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return Math.abs(h);
}

function digitSum(n: number): number {
  return String(n).split('').reduce((t, d) => t + Number(d), 0);
}

/**
 * How a split is said: why this prime comes out, and the split itself. `again` counts the
 * splits by the same prime just before this one in the same tree: the reason is said once,
 * then kept short ("24 is even too: 2 times 12.", then just "12 is 2 times 6.").
 */
function splitSay(n: number, p: number, rest: number, v: number, again = 0): string {
  const split = `${n} is ${p} times ${rest}.`;
  if (again > 1) return split;
  if (again === 1) return p === 2 ? `${n} is even too: 2 times ${rest}.` : `${p} goes in again: ${split}`;
  if (p === 2) return (v % 2 === 0 ? `${n} is even, so 2 comes out. ` : `${n} is even, so we take out a 2. `) + split;
  if (p === 3) return n < 10 ? split : `The digits of ${n} add up to ${digitSum(n)}, so 3 goes in. ` + split;
  if (p === 5) return `${n} ends in 5, so 5 comes out. ` + split;
  if (p === 7) return `2, 3 and 5 do not go into ${n}, but 7 does. ` + split;
  return `${n} is not even, and 3, 5 and 7 do not go in. Try ${p}: ` + split;
}

// ── Trees ─────────────────────────────────────────────────────────────────────

interface Tree {
  side: Side;
  root: TreeNode;
  /** The splits in order: the node split, its prime child and its rest child. */
  splits: Array<{ parent: TreeNode; prime: TreeNode; rest: TreeNode }>;
  /** Leaves in tree order (smallest first). */
  leaves: TreeNode[];
}

function growTree(n: number, side: Side): Tree {
  const tag = side === 0 ? 'a' : 'b';
  const root: TreeNode = { id: tag + '0', value: n, of: side, kind: 'root', prime: isPrime(n) };
  const splits: Tree['splits'] = [];
  const leaves: TreeNode[] = [];
  let cur = root;
  let i = 0;
  while (!cur.prime) {
    const p = smallestPrime(cur.value);
    if (p > MAX_SPLIT_PRIME) refuse(`${cur.value} splits by ${p}, too big a prime to spot`);
    const prime: TreeNode = { id: `${tag}${i}p`, value: p, of: side, parent: cur.id, kind: 'prime', prime: true };
    const restValue = cur.value / p;
    const rest: TreeNode = { id: `${tag}${i + 1}`, value: restValue, of: side, parent: cur.id, kind: 'rest', prime: isPrime(restValue) };
    splits.push({ parent: cur, prime, rest });
    leaves.push(prime);
    cur = rest;
    i++;
  }
  leaves.push(cur);
  if (leaves.length > MAX_LEAVES) refuse(`${n} has ${leaves.length} prime factors, more than a phone shows`);
  return { side, root, splits, leaves };
}

function nodesOf(tree: Tree): TreeNode[] {
  return [tree.root, ...tree.splits.flatMap((s) => [s.prime, s.rest])];
}

// ── The generator ─────────────────────────────────────────────────────────────

function build(input: FactorSceneInput): FactorScene {
  const [x, y] = input.numbers;
  for (const n of input.numbers) {
    if (!Number.isInteger(n) || n < 2 || n > 1000) refuse(`${n} is not a whole number from 2 to 1000`);
  }
  if (x === y) refuse('the two numbers are the same');
  const v = hash(input.id);
  const trees: [Tree, Tree] = [growTree(x, 0), growTree(y, 1)];
  const primesOf = (s: Side) => trees[s].leaves.map((l) => l.value);

  // The lesson's own prime lines must say the same.
  for (const [num, primes] of Object.entries(input.lessonPrimes ?? {})) {
    const s = input.numbers.indexOf(Number(num));
    if (s < 0) continue;
    if (!sameMultiset(primes, primesOf(s as Side))) refuse(`the lesson's primes of ${num} are not ours`);
  }

  const both = common(primesOf(0), primesOf(1));
  const onlyA = minus(primesOf(0), both);
  const onlyB = minus(primesOf(1), both);
  if (both.length > MAX_MIDDLE) refuse('too many shared primes for the middle');
  if (onlyA.length > MAX_SIDE || onlyB.length > MAX_SIDE) refuse('too many primes on one side');
  if (input.goal === 'hcf' && both.length === 0) refuse('no shared primes: the HCF is 1');
  if (input.goal === 'lcm' && both.length + onlyA.length + onlyB.length > MAX_LCM_FACTORS) refuse('too many primes for one LCM line');

  const hcf = gcd(x, y);
  const big = lcm(x, y);
  const value = input.goal === 'hcf' ? hcf : big;
  const label = input.goal === 'hcf' ? 'HCF' : 'LCM';
  const spoken = input.goal === 'hcf' ? 'H C F' : 'L C M';

  const lines: FactorLine[] = [];
  const L = { primes: [1, 3] as const };
  let asks = 0;

  // ── 0–3: trees and prime lines ──
  let firstRing = true;
  for (const s of [0, 1] as Side[]) {
    const tree = trees[s];
    const frames: FactorFrame[] = [];
    if (s === 0) {
      frames.push({
        say: v % 2 === 0
          ? `Let's break ${x} and ${y} into prime factors, one split at a time.`
          : `First we split ${x} and ${y} into primes, the building blocks that cannot be split again.`,
        grow: [trees[0].root.id, trees[1].root.id],
      });
    }
    if (tree.root.prime) {
      frames.push({ say: `${tree.root.value} is a prime number already. It cannot be split, so it gets a ring.`, ring: [tree.root.id] });
      firstRing = false;
    }
    tree.splits.forEach((sp, i) => {
      let again = 0;
      while (again < i && tree.splits[i - 1 - again].prime.value === sp.prime.value) again++;
      let say = splitSay(sp.parent.value, sp.prime.value, sp.rest.value, v + i, again);
      if (firstRing && sp.rest.prime) say += sp.rest.value === sp.prime.value ? ' Both are prime, so they get rings.' : ` ${sp.prime.value} and ${sp.rest.value} are prime, so they get rings.`;
      else if (firstRing) say += ` ${sp.prime.value} is prime, so it gets a ring.`;
      else if (sp.rest.prime) say += ` ${sp.rest.value} is prime too, so it gets a ring.`;
      firstRing = false;
      frames.push({ say, grow: [sp.prime.id, sp.rest.id], ring: sp.rest.prime ? [sp.prime.id, sp.rest.id] : [sp.prime.id] });
    });
    lines.push({ kind: 'tree', of: s, frames });

    // The prime line, built from copies of the leaves.
    const n = tree.root.value;
    const tokens: RowToken[] = [{ id: 'n', text: String(n), role: 'num' }, { id: 'eq', text: '=', role: 'op' }];
    const from: Record<string, string[]> = { n: ['n:' + tree.root.id] };
    tree.leaves.forEach((leaf, i) => {
      if (i > 0) tokens.push({ id: 'x' + i, text: '×', role: 'op' });
      tokens.push({ id: 'p' + i, text: String(leaf.value), role: 'num' });
      from['p' + i] = ['n:' + leaf.id];
    });
    if (tree.leaves.length === 1) tokens.push({ id: 'pr', text: '(prime)', role: 'label' });
    const say = tree.leaves.length === 1
      ? `So ${n} stays as it is: it is prime.`
      : `So ${n} is ${times(tree.leaves.map((l) => l.value))}.`;
    lines.push({ kind: 'primes', of: s, text: tokens.map((t) => t.text).join(' '), tokens, frames: [{ say, show: tokens.map((t) => t.id), from }] });
  }

  // ── 4: the Venn ──
  const chips: Chip[] = [];
  const used: [Set<number>, Set<number>] = [new Set(), new Set()];
  /** The next unused leaf position of this value in a prime line. */
  const takeLeaf = (s: Side, value: number): number => {
    const i = trees[s].leaves.findIndex((l, k) => l.value === value && !used[s].has(k));
    used[s].add(i);
    return i;
  };
  const src = (s: Side, i: number) => `L${L.primes[s]}:p${i}`;
  const vennFrames: FactorFrame[] = [{
    say: `Now two circles: everything in ${x} goes in the left one, everything in ${y} in the right one.`,
    circles: true,
  }];
  const sharedValues = Array.from(new Set(both));
  // Turn 1 for an HCF: the shared prime whose counts differ, else a prime only one number has.
  const unequal = input.goal === 'hcf' ? sharedValues.find((p) => countOf(primesOf(0), p) !== countOf(primesOf(1), p)) : undefined;

  for (const p of sharedValues) {
    const c = countOf(both, p);
    const ids: string[] = [];
    for (let k = 0; k < c; k++) {
      const id = 'm' + chips.filter((ch) => ch.region === 'both').length;
      chips.push({ id, value: p, region: 'both', from: [src(0, takeLeaf(0, p)), src(1, takeLeaf(1, p))] });
      ids.push(id);
    }
    const ca = countOf(primesOf(0), p);
    const cb = countOf(primesOf(1), p);
    let say: string;
    if (ca === cb) {
      say = c === 1
        ? `Both have ${a(p)}. One ${p} from each meets in the middle, where the circles overlap.`
        : `Both have ${count(c)} ${plural(p)}. Each ${p} from ${x} meets a ${p} from ${y} in the middle.`;
    } else {
      say = `${x} has ${count(ca)} ${ca === 1 ? p : plural(p)} and ${y} has ${count(cb)}. ${cap(count(c))} ${c === 1 ? 'pair meets' : 'pairs meet'} in the middle.`;
    }
    const frame: FactorFrame = { say, place: ids };
    if (p === unequal) {
      const fewer: Side = ca < cb ? 0 : 1;
      const more = Math.max(ca, cb);
      const nFewer = input.numbers[fewer];
      const choices = [`${count(c)} ${c === 1 ? p : p + 's'}`, `${count(more)} ${p}s`];
      const order = v % 2 === 0 ? [0, 1] : [1, 0];
      const ask: FactorAsk = {
        prompt: `How many ${plural(p)} can both numbers share?`,
        choices: order.map((i) => choices[i]),
        answer: order.indexOf(0),
        ifNot: `The middle belongs to both circles. ${nFewer} has only ${count(c)} ${c === 1 ? p : plural(p)}, so only ${count(c)} can sit in the middle.`,
        shows: { [order.indexOf(1)]: { kind: 'overlapExtra', circle: fewer, prime: p, makes: nFewer * p } as FactorMiss },
      };
      frame.ask = ask;
      asks++;
    }
    vennFrames.push(frame);
  }
  if (sharedValues.length === 0) {
    vennFrames.push({ say: `${x} and ${y} share no primes, so the middle stays empty.`, lift: ['region:both'] });
  }

  for (const s of [0, 1] as Side[]) {
    const only = s === 0 ? onlyA : onlyB;
    if (only.length === 0) continue;
    const region: Region = s === 0 ? 'left' : 'right';
    const ids: string[] = [];
    for (const p of only) {
      const id = (s === 0 ? 'l' : 'r') + chips.filter((ch) => ch.region === region).length;
      chips.push({ id, value: p, region, from: [src(s, takeLeaf(s, p))] });
      ids.push(id);
    }
    const parts = Array.from(new Set(only)).map((p) => {
      const k = countOf(only, p);
      const more = both.includes(p);
      if (k === 1) return more ? `one more ${p}` : String(p);
      return `${count(k)}${more ? ' more' : ''} ${plural(p)}`;
    });
    const n = input.numbers[s];
    // The second side, just after the first: the same reason, said short.
    const second = s === 1 && onlyA.length > 0 && !(only.length === 1 && only[0] === n);
    const say = only.length === 1 && only[0] === n
      ? `${n} is not in ${input.numbers[s === 0 ? 1 : 0]}, so it stays on its own side.`
      : second
      ? `And ${listOf(parts)} ${only.length === 1 ? 'is' : 'are'} only in ${n}.`
      : only.length === 1
      ? `${cap(parts[0])} is only in ${n}, so it stays on its side.`
      : `${cap(listOf(parts))} are only in ${n}, so they stay on its side.`;
    const frame: FactorFrame = { say, place: ids };
    // Turn 1 for an HCF with equal shared counts: does a prime only one number has go in the middle?
    if (input.goal === 'hcf' && asks === 0) {
      const p = only[only.length - 1];
      const other: Side = s === 0 ? 1 : 0;
      if (!primesOf(other).includes(p)) {
        const nOther = input.numbers[other];
        const choices = [`No, only ${n} has it`, `Yes, in the middle`];
        const order = v % 3 === 0 ? [1, 0] : [0, 1];
        frame.ask = {
          prompt: `Does the ${p} go in the middle?`,
          choices: order.map((i) => choices[i]),
          answer: order.indexOf(0),
          ifNot: `In the middle, the ${p} would be inside ${nOther} too. But ${nOther} times ${p} is ${nOther * p}, not ${nOther}. So the ${p} stays with ${n}.`,
          shows: { [order.indexOf(1)]: { kind: 'overlapExtra', circle: other, prime: p, makes: nOther * p } },
        };
        asks++;
      }
    }
    vennFrames.push(frame);
  }
  lines.push({ kind: 'venn', frames: vennFrames });

  // ── The answer ──
  const middle = chips.filter((c) => c.region === 'both');
  const regionOrder: Record<Region, number> = { left: 0, both: 1, right: 2 };
  const makers = input.goal === 'hcf'
    ? middle
    : [...chips].sort((p, q) => p.value - q.value || regionOrder[p.region] - regionOrder[q.region]);
  let resultFrom: string[];
  if (makers.length >= 2) {
    const l = lines.length;
    const tokens: RowToken[] = [];
    const first: Record<string, string[]> = {};
    makers.forEach((c, i) => {
      if (i > 0) tokens.push({ id: 'x' + i, text: '×', role: 'op' });
      tokens.push({ id: 'f' + i, text: String(c.value), role: 'num' });
      first['f' + i] = ['c:' + c.id];
    });
    const factorIds = makers.map((_, i) => 'f' + i);
    tokens.push({ id: 'eq', text: '=', role: 'op' }, { id: 'v', text: String(value), role: 'num' });
    const values = makers.map((c) => c.value);
    const say1 = input.goal === 'hcf'
      ? `The H C F is what both share, the middle: ${times(values)}.`
      : `The L C M must hold all of ${x} and all of ${y}. So it takes everything in the picture, once: ${times(values)}.`;
    const f1: FactorFrame = { say: say1, show: tokens.filter((t) => t.id !== 'eq' && t.id !== 'v').map((t) => t.id), from: first };
    if (input.goal === 'lcm' && middle.length > 0 && asks < 2) {
      const choices = ['everything in the picture', 'only the middle'];
      const order = v % 2 === 0 ? [0, 1] : [1, 0];
      f1.ask = {
        prompt: 'Which primes make the L C M?',
        choices: order.map((i) => choices[i]),
        answer: order.indexOf(0),
        ifNot: `The middle alone is too small: ${x} and ${y} stick out of it. The L C M must hold all of both, so it takes everything, once.`,
        shows: { [order.indexOf(1)]: { kind: 'middleOnly' } },
      };
      asks++;
    }
    const f2: FactorFrame = { say: `That makes ${value}.`, show: ['eq', 'v'], from: { v: factorIds.map((id) => `L${l}:${id}`) } };
    if (asks < 2 && values.length <= 3 && value <= 100) {
      f2.ask = predictionAsk(values, value, v);
      asks++;
    }
    lines.push({ kind: 'product', text: tokens.map((t) => t.text).join(' '), tokens, frames: [f1, f2] });
    resultFrom = [`L${l}:v`];
  } else {
    resultFrom = ['c:' + makers[0].id];
  }

  const resultLine = lines.length;
  const resultTokens: RowToken[] = [
    { id: 'lab', text: label, role: 'label' },
    { id: 'eq', text: '=', role: 'op' },
    { id: 'v', text: String(value), role: 'num' },
  ];
  const resultSay = makers.length >= 2
    ? `So the ${spoken} of ${x} and ${y} is ${value}.`
    : `Only one ${value} is shared, so the ${spoken} of ${x} and ${y} is ${value}.`;
  lines.push({
    kind: 'result',
    text: resultTokens.map((t) => t.text).join(' '),
    tokens: resultTokens,
    frames: [{ say: resultSay, show: resultTokens.map((t) => t.id), from: { v: resultFrom }, ringRow: true }],
  });

  // ── Checks: each number given back from the circles ──
  let checks = 0;
  for (const s of [0, 1] as Side[]) {
    const n = input.numbers[s];
    const other: Side = s === 0 ? 1 : 0;
    // HCF: this number's circle is the middle and its own side. LCM: this number times the other side.
    const region: Region = input.goal === 'hcf' ? (s === 0 ? 'left' : 'right') : (other === 0 ? 'left' : 'right');
    const part = chips.filter((c) => c.region === region);
    if (part.length === 0) continue;
    const q = product(part.map((c) => c.value));
    const qFrom: string[] = part.length === 1 ? ['c:' + part[0].id] : ['note:k' + s];
    const notes: RowNote[] | undefined = part.length === 1
      ? undefined
      : [{ id: 'k' + s, text: part.map((c) => String(c.value)).join(' × '), at: 'q', from: part.map((c) => 'c:' + c.id) }];
    const lead = checks === 0 ? 'Check: ' : 'And ';
    let tokens: RowToken[];
    let from: Record<string, string[]>;
    let say: string;
    if (input.goal === 'hcf') {
      tokens = [
        { id: 'h', text: String(value), role: 'num' }, { id: 'x', text: '×', role: 'op' }, { id: 'q', text: String(q), role: 'num' },
        { id: 'eq', text: '=', role: 'op' }, { id: 'n', text: String(n), role: 'num' },
      ];
      from = { h: [`L${resultLine}:v`], q: qFrom, n: [`L${L.primes[s]}:n`] };
      const rest = part.length === 1 ? `the ${q}` : times(part.map((c) => c.value));
      say = checks === 0
        ? `${lead}${n}'s circle is the middle and ${rest}. ${value} times ${q} is ${n}.`
        : `${lead}${n}: the middle and ${rest}, so ${value} times ${q} is ${n}.`;
    } else {
      tokens = [
        { id: 'n', text: String(n), role: 'num' }, { id: 'x', text: '×', role: 'op' }, { id: 'q', text: String(q), role: 'num' },
        { id: 'eq', text: '=', role: 'op' }, { id: 'l', text: String(value), role: 'num' },
      ];
      from = { n: [`L${L.primes[s]}:n`], q: qFrom, l: [`L${resultLine}:v`] };
      const values = part.map((c) => c.value);
      const kinds = Array.from(new Set(values));
      const phrase = kinds.length === 1 && values.length > 1 ? `${count(values.length)} ${plural(kinds[0])}` : times(values);
      const o = input.numbers[other];
      // The second check follows the first one's pattern, so it is said short.
      say = checks > 0
        ? q === o
          ? `${lead}${n} times ${o} is ${value} too.`
          : part.length === 1
          ? `${lead}${n} times the ${q} is ${value} too.`
          : `${lead}${n} times the ${phrase}, ${n} times ${q}, is ${value} too.`
        : q === o
        ? `${lead}${n} and ${o} share nothing, so ${n} times ${o} is ${value}.`
        : part.length === 1
        ? `${lead}${n} times the ${q} only in ${o} is ${value}.`
        : `${lead}${n} times the ${phrase} only in ${o}, ${n} times ${q}, is ${value}.`;
    }
    const frame: FactorFrame = {
      say,
      show: tokens.map((t) => t.id),
      from,
      tick: true,
      lift: input.goal === 'hcf' ? ['region:both', 'region:' + region] : ['region:' + region],
    };
    if (notes) frame.notes = notes;
    lines.push({ kind: 'check', of: s, text: tokens.map((t) => t.text).join(' '), tokens, frames: [frame] });
    checks++;
  }
  if (checks === 0) refuse('nothing to check');

  const nodes = [...nodesOf(trees[0]), ...nodesOf(trees[1])];
  return {
    board: 'factors',
    id: input.id,
    title: `${label} of ${x} and ${y}`,
    goal: input.goal,
    numbers: [x, y],
    expect: { hcf, lcm: big, value },
    nodes,
    chips,
    lines,
  };
}

/** "What is 2 times 2 times 2?" with the product and two near misses (the sum; one prime too many). */
function predictionAsk(values: number[], value: number, v: number): FactorAsk {
  const sum = values.reduce((t, x) => t + x, 0);
  const extra = value * values[0];
  const candidates = [sum, extra, value + values[0], value * 2 + 1].filter((c, i, all) => c !== value && c > 0 && all.indexOf(c) === i);
  const wrong = candidates.slice(0, 2);
  const choices = [value, ...wrong];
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
