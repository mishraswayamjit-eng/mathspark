/**
 * Living Maths generator for the digit-test scene of the factor tree board: which number
 * passes a divisibility rule, or which digit in the stars makes a number pass.
 *
 *   which    each number shows its digit tiles; the rule is worked on them, one row per
 *            move (last digit, last two or three digits divided, digit sum against the times
 *            table, two totals for 11); the number that passes is ringed, the rest fade; the
 *            check divides the one that passed
 *   missing  the digits we can see are added; digits are tried in order until the digit sum
 *            lands in the 3 or 9 times table; the digit drops into the stars; the answer is
 *            ringed; the check divides the whole number
 *
 * Every number here is worked out exactly in whole numbers; no model is called, ever.
 * Narration comes from fixed sentence templates. When a question does not fit (a divisor
 * with no rule here, more than one number passing, too many tries), `buildDigitScene`
 * returns null and the question keeps its ordinary lesson. Every scene is checked by
 * digitChecks.ts. Nothing here grades a child or touches XP or mastery.
 */

import type { StepAsk } from '../types';
import type { RowToken } from './types';
import { STAR, tokenKey, type DigitFrame, type DigitLine, type DigitNum, type DigitRow, type DigitScene } from './digitTypes';

/** The divisors this scene has a digit rule for. */
export const DIGIT_DIVISORS: ReadonlySet<number> = new Set([2, 3, 4, 6, 8, 9, 11, 12, 18]);
/** Divisors a missing-digit scene can try digits for (the digit-sum rules). */
export const MISSING_DIVISORS: ReadonlySet<number> = new Set([3, 9]);
/** Most digits tried in a missing-digit scene, and most numbers in a which scene. */
export const MAX_TRIES = 6;
export const MAX_NUMBERS = 4;

type Part = 'even' | 'four' | 'eight' | 'sum3' | 'sum9' | 'alt';

/** The tests for each divisor, in the order the lessons run them. */
const RULE: Record<number, Part[]> = {
  2: ['even'],
  3: ['sum3'],
  4: ['four'],
  6: ['even', 'sum3'],
  8: ['eight'],
  9: ['sum9'],
  11: ['alt'],
  12: ['four', 'sum3'],
  18: ['even', 'sum9'],
};

/** Divisors a nudge scene counts to (the last-digit rules). */
export const NUDGE_DIVISORS: ReadonlySet<number> = new Set([5, 10]);

export type DigitSceneInput =
  | { id: string; mode: 'which'; divisor: number; numbers: number[] }
  | { id: string; mode: 'missing'; divisor: number; pattern: string; pick: 'smallest' | 'largest' }
  | { id: string; mode: 'nudge'; divisor: number; factors: [number, number]; direction: 'add' | 'take' };

class Refuse extends Error {}

function refuse(why: string): never {
  throw new Refuse(why);
}

export function whyNotDigits(input: DigitSceneInput): string | null {
  try {
    build(input);
    return null;
  } catch (e) {
    return e instanceof Error ? e.message : String(e);
  }
}

export function buildDigitScene(input: DigitSceneInput): DigitScene | null {
  try {
    return build(input);
  } catch (e) {
    if (e instanceof Refuse) return null;
    throw e;
  }
}

function build(input: DigitSceneInput): DigitScene {
  if (input.mode === 'which') return buildWhich(input);
  if (input.mode === 'missing') return buildMissing(input);
  return buildNudge(input);
}

// ── Words and tokens ──────────────────────────────────────────────────────────

const WORD = ['zero', 'one', 'two', 'three', 'four', 'five', 'six'];

function hash(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return Math.abs(h);
}

/** "7", "2 and 3", "2, 3 and 5". */
function listOf(parts: Array<string | number>): string {
  const p = parts.map(String);
  if (p.length <= 1) return p.join('');
  return p.slice(0, -1).join(', ') + ' and ' + p[p.length - 1];
}

function ordinal(k: number): string {
  return k === 1 ? '1st' : k === 2 ? '2nd' : k === 3 ? '3rd' : k + 'th';
}

/** "9 and 4 more" (one lot), "3 times 7, and 2 more". */
function lotsAndMore(k: number, q: number, r: number): string {
  if (r === 0) return `${k} times ${q}`;
  return q === 1 ? `${k} and ${r} more` : `${k} times ${q}, and ${r} more`;
}

function tok(id: string, text: string | number, role: RowToken['role']): RowToken {
  return { id, text: String(text), role };
}

function row(id: string, kind: DigitRow['kind'], of: string, by: number, tokens: RowToken[], extra: Partial<DigitRow> = {}): DigitRow {
  return { id, kind, of, by, ...extra, tokens, text: tokens.map((t) => t.text).join(' ') };
}

/** "a + b + c = s" tokens for digits, each from its tile; the total is 'S'. */
function sumTokens(values: number[], prefix = 'd'): RowToken[] {
  const out: RowToken[] = [];
  values.forEach((v, i) => {
    if (i > 0) out.push(tok('p' + i, '+', 'op'));
    out.push(tok(prefix + i, v, 'num'));
  });
  out.push(tok('eq', '=', 'op'), tok('S', values.reduce((t, v) => t + v, 0), 'num'));
  return out;
}

/** "S = k × q + r" tokens, the S from `sFrom`. */
function factTokens(s: number, k: number): RowToken[] {
  const q = Math.floor(s / k);
  const r = s % k;
  const out = [tok('S', s, 'num'), tok('eq', '=', 'op'), tok('k', k, 'num'), tok('x', '×', 'op'), tok('q', q, 'num')];
  if (r > 0) out.push(tok('pl', '+', 'op'), tok('r', r, 'num'));
  return out;
}

/** The running sum, said: "7 plus 8 is 15, plus 3 is 18, plus 0 is still 18." */
function runningSum(values: number[]): string {
  let acc = values[0];
  const parts: string[] = [];
  values.slice(1).forEach((v, i) => {
    const before = acc;
    acc += v;
    if (i === 0) parts.push(`${before} plus ${v} is ${acc}`);
    else parts.push(v === 0 ? `plus 0 is still ${acc}` : `plus ${v} is ${acc}`);
  });
  return parts.join(', ') + '.';
}

/** A yes-or-no turn: is this number in the k times table? */
function fitAsk(x: number, k: number, q: number, v: number, lead = ''): StepAsk {
  const choices = [`Yes, ${k} times ${q}`, 'No, some are left over'];
  const order = v % 2 === 0 ? [0, 1] : [1, 0];
  return {
    prompt: `${lead}Is ${x} in the ${k} times table?`,
    choices: order.map((i) => choices[i]),
    answer: order.indexOf(0),
    ifNot: `${k} times ${q} is ${x}, so ${x} is in the ${k} times table.`,
  };
}

// ── Which number passes ───────────────────────────────────────────────────────

function buildWhich(input: { id: string; divisor: number; numbers: number[] }): DigitScene {
  const D = input.divisor;
  const parts = RULE[D];
  if (!parts) refuse(`no digit rule for ${D}`);
  const values = input.numbers;
  if (values.length < 2 || values.length > MAX_NUMBERS) refuse('two to four numbers to test');
  if (new Set(values).size !== values.length) refuse('a number is listed twice');
  for (const n of values) if (!Number.isInteger(n) || n < 10 || n > 999999) refuse(`${n} is not a whole number from 10 to 999999`);
  if (values.filter((n) => n % D === 0).length !== 1) refuse(`not exactly one number divides by ${D}`);
  const v = hash(input.id);

  const numbers: DigitNum[] = values.map((n, i) => ({ id: 'n' + i, digits: String(n).split('') }));
  const rows: DigitRow[] = [];
  const lines: DigitLine[] = [];
  let asks = 0;
  let passing = -1;

  values.forEach((n, i) => {
    const id = 'n' + i;
    const ds = String(n).split('').map(Number);
    const len = ds.length;
    const last = ds[len - 1];
    const tile = (j: number) => `d:${id}:${j}`;
    const lead = i === 0 ? `First, ${n}.` : i === values.length - 1 ? `Last one: ${n}.` : (v + i) % 2 === 0 ? `Next, ${n}.` : `Now ${n}.`;
    const frames: DigitFrame[] = [{ say: lead, numbers: [id] }];
    let pass = true;
    let done = 0;
    let lastFrame: DigitFrame = frames[0];
    /** The final row of a passing number, for the turn: what it tests, and how. */
    let fit: { frame: DigitFrame; ask: StepAsk } | null = null;

    for (const part of parts) {
      const shortcut = (part === 'four' || part === 'eight') && last % 2 === 1;
      if (part === 'even' || shortcut) {
        const even = last % 2 === 0;
        const rid = 'e' + i;
        rows.push(row(rid, 'end', id, 2, [tok('w', 'ends in', 'label'), tok('d', last, 'num'), tok('k', even ? 'even' : 'odd', 'label')]));
        const k = part === 'four' ? 4 : part === 'eight' ? 8 : 2;
        const say = even
          ? `${n} ends in ${last}, so it is even.`
          : `${n} ends in ${last}, so it is odd. ${k} never goes into an odd number.`;
        const frame: DigitFrame = { say, rows: [rid], from: { [tokenKey(rid, 'd')]: [tile(len - 1)] }, lift: [tile(len - 1)] };
        frames.push(frame);
        lastFrame = frame;
        if (!even) { pass = false; break; }
        done++;
        continue;
      }
      if (part === 'four' || part === 'eight') {
        const k = part === 'four' ? 4 : 8;
        const m = k === 4 ? 2 : 3;
        if (len <= m) refuse(`${n} is too short for the test for ${k}`);
        const tail = ds.slice(len - m);
        if (tail[0] === 0) refuse(`the last digits of ${n} start with 0`);
        const L = Number(tail.join(''));
        const q = Math.floor(L / k);
        const r = L % k;
        const rid = 'l' + i;
        const tokens = [tok('L', tail.join(''), 'num'), tok('eq', '=', 'op'), tok('k', k, 'num'), tok('x', '×', 'op'), tok('q', q, 'num')];
        if (r > 0) tokens.push(tok('pl', '+', 'op'), tok('r', r, 'num'));
        rows.push(row(rid, 'last', id, k, tokens));
        const tiles = tail.map((_, j) => tile(len - m + j));
        const say = r === 0
          ? `Its last ${WORD[m]} digits make ${L}, and ${L} is ${k} times ${q}.`
          : `Its last ${WORD[m]} digits make ${L}. ${L} is ${lotsAndMore(k, q, r)}.`;
        const frame: DigitFrame = { say, rows: [rid], from: { [tokenKey(rid, 'L')]: tiles }, lift: tiles };
        frames.push(frame);
        lastFrame = frame;
        if (r === 0) fit = { frame, ask: fitAsk(L, k, q, v, `Its last ${WORD[m]} digits make ${L}. `) };
        if (r !== 0) { pass = false; break; }
        done++;
        continue;
      }
      if (part === 'sum3' || part === 'sum9') {
        const k = part === 'sum3' ? 3 : 9;
        const s = ds.reduce((t, x) => t + x, 0);
        const q = Math.floor(s / k);
        const r = s % k;
        if (q === 0) refuse(`the digit sum of ${n} is below ${k}`);
        const sid = 's' + i;
        const fid = 'f' + i;
        rows.push(row(sid, 'sum', id, k, sumTokens(ds)));
        rows.push(row(fid, 'fact', id, k, factTokens(s, k)));
        const from: Record<string, string[]> = {};
        ds.forEach((_, j) => { from[tokenKey(sid, 'd' + j)] = [tile(j)]; });
        const sumFrame: DigitFrame = {
          say: (done > 0 ? `Now the test for ${k}: ` : '') + `${ds.join(' plus ')} makes ${s}.`,
          rows: [sid],
          from,
          lift: ds.map((_, j) => tile(j)),
        };
        if (asks === 0) {
          // A prediction on the first digit sum: the sum, the sum without its last digit, one more.
          const options = [s, s - last, s + 1].filter((c, j, all) => c > 0 && all.indexOf(c) === j);
          const shift = v % options.length;
          const shown = options.map((_, j) => options[(j + shift) % options.length]);
          sumFrame.ask = {
            prompt: `What do the digits of ${n} add up to?`,
            choices: shown.map(String),
            answer: shown.indexOf(s),
            ifNot: runningSum(ds).replace(/^./, (c) => c.toUpperCase()),
          };
          asks++;
        }
        const factFrame: DigitFrame = {
          say: `${s} is ${lotsAndMore(k, q, r)}.`,
          rows: [fid],
          from: { [tokenKey(fid, 'S')]: [tokenKey(sid, 'S')] },
          lift: [tokenKey(sid, 'S')],
        };
        frames.push(sumFrame, factFrame);
        lastFrame = factFrame;
        if (r === 0) fit = { frame: factFrame, ask: fitAsk(s, k, q, v) };
        if (r !== 0) { pass = false; break; }
        done++;
        continue;
      }
      // The test for 11: two totals, every other digit.
      if (len < 4) refuse(`${n} is too short for the test for 11`);
      const groups: [number[], number[]] = [[], []];
      ds.forEach((_, j) => groups[j % 2].push(j));
      const totals = groups.map((g) => g.reduce((t, j) => t + ds[j], 0));
      const ids = ['a' + i, 'b' + i];
      groups.forEach((g, p) => {
        const from: Record<string, string[]> = {};
        g.forEach((j, k) => { from[tokenKey(ids[p], 'd' + k)] = [tile(j)]; });
        rows.push(row(ids[p], 'alt', id, 11, sumTokens(g.map((j) => ds[j])), { part: p as 0 | 1 }));
        const places = listOf(g.map((j) => ordinal(j + 1)));
        const say = p === 0
          ? `Add the ${places} digits: ${listOf(g.map((j) => ds[j]))} make ${totals[0]}.`
          : `And the ${places}: ${listOf(g.map((j) => ds[j]))} make ${totals[1]}.`;
        const frame: DigitFrame = { say, rows: [ids[p]], from, lift: g.map((j) => tile(j)) };
        if (p === 0) frame.places = id;
        frames.push(frame);
      });
      const big = totals[0] >= totals[1] ? 0 : 1;
      const A = totals[big];
      const B = totals[1 - big];
      const d = A - B;
      const xid = 'x' + i;
      rows.push(row(xid, 'diff', id, 11, [tok('A', A, 'num'), tok('mi', '−', 'op'), tok('B', B, 'num'), tok('eq', '=', 'op'), tok('d', d, 'num')]));
      const say = d === 0
        ? 'The two totals are equal.'
        : d % 11 === 0
        ? `The two totals are ${d} apart, ${d === 11 ? 'exactly 11' : 'a multiple of 11'}.`
        : `${A} and ${B} are ${d} apart: not equal, and not 11 apart.`;
      const frame: DigitFrame = {
        say,
        rows: [xid],
        from: { [tokenKey(xid, 'A')]: [tokenKey(ids[big], 'S')], [tokenKey(xid, 'B')]: [tokenKey(ids[1 - big], 'S')] },
        lift: [tokenKey(ids[0], 'S'), tokenKey(ids[1], 'S')],
      };
      frames.push(frame);
      lastFrame = frame;
      if (d % 11 === 0) {
        const choices = [d === 0 ? 'Yes, they are equal' : `Yes, they are ${d} apart`, 'No, they are not'];
        const order = v % 2 === 0 ? [0, 1] : [1, 0];
        fit = {
          frame,
          ask: {
            prompt: 'Do the two totals pass the test for 11?',
            choices: order.map((j) => choices[j]),
            answer: order.indexOf(0),
            ifNot: `${totals[0]} and ${totals[1]} are ${d === 0 ? 'equal' : d + ' apart'}, and that passes the test for 11.`,
          },
        };
      }
      if (d % 11 !== 0) { pass = false; break; }
      done++;
    }

    if (pass !== (n % D === 0)) refuse(`the rule and the division disagree about ${n}`);
    lastFrame.verdict = { of: id, pass };
    lastFrame.say += pass
      ? parts.length === 1 ? ` So ${D} divides ${n} exactly.` : ` ${n} passes both tests, so ${D} divides it exactly.`
      : ` So ${D} doesn't divide ${n} exactly.`;
    if (pass) {
      passing = i;
      if (fit && asks < 2 && !fit.frame.ask) {
        fit.frame.ask = fit.ask;
        asks++;
      }
    }
    lines.push({ kind: 'number', of: id, frames });
  });

  const n = values[passing];
  const Q = n / D;
  rows.push(row('c', 'check', 'n' + passing, D, [tok('N', n, 'num'), tok('dv', '÷', 'op'), tok('D', D, 'num'), tok('eq', '=', 'op'), tok('Q', Q, 'num')]));
  lines.push({
    kind: 'check',
    of: 'n' + passing,
    frames: [{
      say: `Check by dividing: ${n} divided by ${D} is ${Q}, with nothing left over.`,
      rows: ['c'],
      from: { [tokenKey('c', 'N')]: ['n:n' + passing], [tokenKey('c', 'D')]: ['given'] },
      tick: 'c',
    }],
  });

  return {
    board: 'factors',
    goal: 'digits',
    id: input.id,
    title: `Which number does ${D} divide?`,
    mode: 'which',
    divisor: D,
    numbers,
    rows,
    answer: n,
    lines,
  };
}

// ── The digit in the stars ────────────────────────────────────────────────────

function buildMissing(input: { id: string; divisor: number; pattern: string; pick: 'smallest' | 'largest' }): DigitScene {
  const D = input.divisor;
  if (!MISSING_DIVISORS.has(D)) refuse(`no digit-sum rule for ${D}`);
  const chars = Array.from(input.pattern);
  if (chars.length < 3 || chars.length > 6 || chars.some((c) => c !== STAR && !/^\d$/.test(c))) refuse(`${input.pattern} is not a pattern of digits and stars`);
  const stars = chars.map((c, j) => (c === STAR ? j : -1)).filter((j) => j >= 0);
  const seen = chars.map((c, j) => (c === STAR ? -1 : j)).filter((j) => j >= 0);
  if (stars.length === 0 || stars.length > 3) refuse('one to three stars');
  if (seen.length === 0) refuse('no digit to see');
  if (chars[0] === '0') refuse('a leading zero');
  const v = hash(input.id);
  const id = 'n0';
  const tile = (j: number) => `d:${id}:${j}`;
  const lowest = stars.includes(0) ? 1 : 0;
  const filled = (d: number) => Number(chars.map((c) => (c === STAR ? String(d) : c)).join(''));

  // Try digits in order until one works.
  const order: number[] = [];
  if (input.pick === 'smallest') for (let d = lowest; d <= 9; d++) order.push(d);
  else for (let d = 9; d >= lowest; d--) order.push(d);
  const seenValues = seen.map((j) => Number(chars[j]));
  const K = seenValues.reduce((t, x) => t + x, 0);
  const tries: number[] = [];
  for (const d of order) {
    tries.push(d);
    const s = K + stars.length * d;
    const pass = s % D === 0;
    if (pass !== (filled(d) % D === 0)) refuse('the rule and the division disagree');
    if (pass) break;
  }
  const found = tries[tries.length - 1];
  if ((K + stars.length * found) % D !== 0) refuse(`no digit makes ${input.pattern} divide by ${D}`);
  if (tries.length > MAX_TRIES) refuse('too many digits to try');
  if (Math.floor((K + stars.length * tries[0]) / D) === 0) refuse('a digit sum below the divisor');

  const rows: DigitRow[] = [];
  const lines: DigitLine[] = [];
  const many = stars.length > 1;
  const first: DigitFrame[] = [{
    say: many
      ? `Here are its digits. The ${WORD[stars.length]} stars hold one hidden digit, the same in each.`
      : 'Here are its digits, with one digit hidden under the star.',
    numbers: [id],
  }];
  let base: { text: number; from: string };
  if (seen.length >= 2) {
    rows.push(row('k', 'known', id, D, sumTokens(seenValues)));
    const from: Record<string, string[]> = {};
    seen.forEach((j, k) => { from[tokenKey('k', 'd' + k)] = [tile(j)]; });
    first.push({
      say: `For ${D}, we add up the digits. The ones we can see, ${listOf(seenValues)}, make ${K}.`,
      rows: ['k'],
      from,
      lift: seen.map(tile),
    });
    base = { text: K, from: tokenKey('k', 'S') };
  } else {
    base = { text: K, from: tile(seen[0]) };
  }
  lines.push({ kind: 'number', of: id, frames: first });

  let asks = 0;
  tries.forEach((d, i) => {
    const s = K + stars.length * d;
    const q = Math.floor(s / D);
    const r = s % D;
    const tid = 't' + d;
    const uid = 'u' + d;
    const tokens: RowToken[] = [tok('b', base.text, 'num')];
    stars.forEach((_, k) => tokens.push(tok('p' + k, '+', 'op'), tok('g' + k, d, 'num')));
    tokens.push(tok('eq', '=', 'op'), tok('S', s, 'num'));
    rows.push(row(tid, 'try', id, D, tokens, { digit: d }));
    rows.push(row(uid, 'fact', id, D, factTokens(s, D), { digit: d }));
    const from: Record<string, string[]> = { [tokenKey(tid, 'b')]: [base.from] };
    stars.forEach((_, k) => { from[tokenKey(tid, 'g' + k)] = ['try:' + d]; });
    const lead = i === 0
      ? (seen.length < 2 ? `For ${D}, we add up the digits. ` : '') + `Start with ${d}${d === 9 ? ', the biggest digit' : d === 0 ? ', the smallest digit' : ''}`
      : `Try ${d}`;
    const sum = `${base.text} plus ${stars.map(() => d).join(' plus ')} is ${s}`;
    const pass = r === 0;
    const tryFrame: DigitFrame = { say: `${lead}: ${sum}.`, rows: [tid], from, lift: [tokenKey(tid, 'b')] };
    if (i === 0) {
      const choices = input.pick === 'smallest'
        ? [`${lowest}, the smallest`, '9, the biggest']
        : ['9, the biggest', `${lowest}, the smallest`];
      const shuffle = v % 2 === 0 ? [0, 1] : [1, 0];
      tryFrame.ask = {
        prompt: 'Which digit do we try first?',
        choices: shuffle.map((j) => choices[j]),
        answer: shuffle.indexOf(0),
        ifNot: input.pick === 'smallest'
          ? `We want the smallest digit that works. So we start at ${lowest} and go up, and the first one that works is the smallest.`
          : 'We want the largest digit that works. So we start at 9 and come down, and the first one that works is the largest.',
      };
      asks++;
    }
    const factFrom = { [tokenKey(uid, 'S')]: [tokenKey(tid, 'S')] };
    if (pass) {
      const factFrame: DigitFrame = { say: `${s} is ${D} times ${q}, so ${d} works!`, rows: [uid], from: factFrom, lift: [tokenKey(tid, 'S')] };
      if (asks < 2) {
        factFrame.ask = fitAsk(s, D, q, v);
        asks++;
      }
      lines.push({ kind: 'try', of: id, frames: [tryFrame, factFrame] });
    } else {
      tryFrame.rows = [tid, uid];
      tryFrame.from = { ...from, ...factFrom };
      tryFrame.say = `${lead}: ${sum}. That is ${lotsAndMore(D, q, r)}, so not ${d}.`;
      lines.push({ kind: 'try', of: id, frames: [tryFrame] });
    }
  });

  const N = filled(found);
  rows.push(row('res', 'result', id, D, [tok('st', STAR, 'label'), tok('eq', '=', 'op'), tok('v', found, 'num')]));
  lines.push({
    kind: 'fill',
    of: id,
    frames: [
      {
        say: many
          ? `So ${stars.length === 2 ? 'both' : 'all three'} stars are ${found}, and the number is ${N}.`
          : `So the hidden digit is ${found}, and the number is ${N}.`,
        fill: { of: id, digit: found },
        lift: stars.map(tile),
      },
      {
        say: input.pick === 'smallest'
          ? `We went up from ${lowest}, and ${found} is the first digit that works. So the smallest digit is ${found}.`
          : `We came down from 9, and ${found} is the first digit that works. So the largest digit is ${found}.`,
        rows: ['res'],
        from: { [tokenKey('res', 'v')]: [tile(stars[0])] },
        ringRow: 'res',
      },
    ],
  });

  const Q = N / D;
  rows.push(row('c', 'check', id, D, [tok('N', N, 'num'), tok('dv', '÷', 'op'), tok('D', D, 'num'), tok('eq', '=', 'op'), tok('Q', Q, 'num')]));
  lines.push({
    kind: 'check',
    of: id,
    frames: [{
      say: `Check: ${N} divided by ${D} is ${Q} exactly.`,
      rows: ['c'],
      from: { [tokenKey('c', 'N')]: ['n:' + id], [tokenKey('c', 'D')]: ['given'] },
      tick: 'c',
    }],
  });

  return {
    board: 'factors',
    goal: 'digits',
    id: input.id,
    title: `${input.pattern} divides by ${D}`,
    mode: 'missing',
    divisor: D,
    pick: input.pick,
    numbers: [{ id, digits: chars }],
    rows,
    answer: found,
    lines,
  };
}

// ── The least number to add or take away ─────────────────────────────────────

function buildNudge(input: { id: string; divisor: number; factors: [number, number]; direction: 'add' | 'take' }): DigitScene {
  const D = input.divisor;
  if (!NUDGE_DIVISORS.has(D)) refuse(`no last-digit rule for ${D}`);
  const [a, b] = input.factors;
  for (const n of input.factors) if (!Number.isInteger(n) || n < 10 || n > 9999) refuse(`${n} is not a whole number from 10 to 9999`);
  const v = hash(input.id);
  const add = input.direction === 'add';
  const endings = D === 5 ? [0, 5] : [0];
  const ends = D === 5 ? '0 or 5' : '0';
  const x = a % 10;
  const y = b % 10;
  const p = x * y;
  const u = p % 10;
  let k = 0;
  while (!endings.includes(((add ? u + k : u - k) % 10 + 10) % 10)) k++;
  if (k === 0) refuse('the product already ends the right way');
  const t = add ? u + k : u - k;
  const P = a * b;
  const P2 = add ? P + k : P - k;
  if (P % 10 !== u || P2 % D !== 0) refuse('the last digit and the product disagree');
  const Q = P2 / D;

  const da = String(a).split('');
  const db = String(b).split('');
  const numbers: DigitNum[] = [{ id: 'n0', digits: da }, { id: 'n1', digits: db }];
  const lastA = `d:n0:${da.length - 1}`;
  const lastB = `d:n1:${db.length - 1}`;
  const rows: DigitRow[] = [
    row('m', 'unit', 'n0', D, [tok('x', x, 'num'), tok('t', '×', 'op'), tok('y', y, 'num'), tok('eq', '=', 'op'), tok('p', p, 'num')]),
    row('k', 'count', 'n0', D, [tok('u', u, 'num'), tok('op', add ? '+' : '−', 'op'), tok('k', k, 'num'), tok('eq', '=', 'op'), tok('t', t, 'num')]),
    row('res', 'result', 'n0', D, [tok('w', add ? 'add' : 'take away', 'label'), tok('v', k, 'num')]),
    row('pr', 'prod', 'n0', D, [tok('a', a, 'num'), tok('t', '×', 'op'), tok('b', b, 'num'), tok('eq', '=', 'op'), tok('P', P, 'num')]),
    row('ad', 'adj', 'n0', D, [tok('P', P, 'num'), tok('op', add ? '+' : '−', 'op'), tok('k', k, 'num'), tok('eq', '=', 'op'), tok('S', P2, 'num')]),
    row('c', 'check', 'n0', D, [tok('N', P2, 'num'), tok('dv', '÷', 'op'), tok('D', D, 'num'), tok('eq', '=', 'op'), tok('Q', Q, 'num')]),
  ];

  // Counting, said: "7, 8, 9, 10".
  const steps: number[] = [];
  for (let j = 1; j <= k; j++) steps.push(add ? u + j : u - j);
  const alt = D === 5 ? k + 5 : 10 - k;
  const choices = [String(k), String(alt)].filter((c, j, all) => all.indexOf(c) === j);
  const order = v % 2 === 0 ? choices.map((_, j) => j) : choices.map((_, j) => choices.length - 1 - j);
  const countAsk: StepAsk = {
    prompt: add ? `What must we add to ${u} to reach an ending of ${ends}?` : `What must we take away from ${u} to reach an ending of ${ends}?`,
    choices: order.map((j) => choices[j]),
    answer: order.indexOf(0),
    ifNot: `From ${u} we count ${add ? '' : 'down '}${listOf(steps)}: that is ${k} ${k === 1 ? 'step' : 'steps'}.`,
  };

  const lines: DigitLine[] = [
    {
      kind: 'number',
      of: 'n0',
      frames: [
        { say: `Only the last digit decides whether ${D} goes in. So we need the last digit of ${a} times ${b}.`, numbers: ['n0', 'n1'] },
        {
          say: `That comes from the last digits alone: ${x} times ${y} is ${p}. So ${a} times ${b} ends in ${u}.`,
          rows: ['m'],
          from: { 'r:m:x': [lastA], 'r:m:y': [lastB] },
          lift: [lastA, lastB],
        },
      ],
    },
    {
      kind: 'count',
      of: 'n0',
      frames: [{
        say: add
          ? `Count up from ${u} to the next ending of ${ends}: ${u} plus ${k} makes ${t}.`
          : `Count down from ${u} to the nearest ending of ${ends}: ${u} take away ${k} makes ${t}.`,
        rows: ['k'],
        from: { 'r:k:u': ['r:m:p'] },
        lift: ['r:m:p'],
        ask: countAsk,
      }],
    },
    {
      kind: 'result',
      of: 'n0',
      frames: [{
        say: add ? `So the least number to add is ${k}.` : `So we take away ${k}.`,
        rows: ['res'],
        from: { 'r:res:v': ['r:k:k'] },
        ringRow: 'res',
      }],
    },
    {
      kind: 'check',
      of: 'n0',
      frames: [
        { say: `Check with the whole product: ${a} times ${b} is ${P}.`, rows: ['pr'], from: { 'r:pr:a': ['n:n0'], 'r:pr:b': ['n:n1'] } },
        {
          say: `${P} ${add ? 'plus' : 'take away'} ${k} is ${P2}, which ends in ${P2 % 10}.`,
          rows: ['ad'],
          from: { 'r:ad:P': ['r:pr:P'], 'r:ad:k': ['r:res:v'] },
        },
        {
          say: `And ${P2} divided by ${D} is ${Q} exactly.`,
          rows: ['c'],
          from: { 'r:c:N': ['r:ad:S'], 'r:c:D': ['given'] },
          tick: 'c',
        },
      ],
    },
  ];

  return {
    board: 'factors',
    goal: 'digits',
    id: input.id,
    title: `${a} × ${b} ${add ? '+' : '−'} ? divides by ${D}`,
    mode: 'nudge',
    divisor: D,
    direction: input.direction,
    numbers,
    rows,
    answer: k,
    lines,
  };
}
