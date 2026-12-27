/**
 * Living Maths generator for the 'solve' digit-test scene: hidden digits worked out with the
 * divisibility rules, not tried one by one.
 *
 *   "56✻8 is a multiple of 11"           two totals: 6 + 8 = 14; the other is 5 + ✻, so ✻ = 9
 *   "✻5✻0 is divisible by 11"            5 + 0 = 5; a digit doubled can't be 5; 5 + 11 = 16; 8 + 8 = 16
 *   "4P27Q is divisible by 5 and by 9"   last digit first: Q = 0 or 5, one case each; then the
 *                                        digit sum fixes P in each case; every number that fits
 *                                        is written, counted and divided exactly
 *   "4P8: divisible by 6, NOT by 9"      6 = 2 × 3; it ends in 8, so it is even; the digit sum
 *                                        allows P = 0, 3, 6 or 9; 468 ÷ 9 = 52 is crossed off
 *   "3P46Q is divisible by 8 and by 11"  the last three digits fix Q; the totals for 11 fix P
 *
 * Rules: a composite divisor is split into co-prime rules (6 = 2 × 3, 45 = 5 × 9); the rules
 * that look only at the end of the number (2, 5, 10: the last digit; 4: two; 8: three) go
 * first, then the digit sum (3, 9), then the two totals (11). Each rule must fix exactly one
 * hidden digit in each case; at most three cases and three numbers that fit.
 *
 * Every number here is worked out exactly in whole numbers; no model is called, ever. Words
 * come from fixed sentence templates. When a question does not fit, `buildSolve` throws
 * `Refuse` and the question keeps its ordinary lesson. Every scene is checked again, apart
 * from this file, by digitSolveChecks.ts. Nothing here grades a child.
 */

import type { StepAsk } from '../types';
import type { RowToken } from './types';
import { hash, listOf, ordinal, refuse, row, sumTokens, tok, WORD } from './digitWords';
import { STAR, tokenKey, type DigitFrame, type DigitLine, type DigitRow, type DigitScene } from './digitTypes';

export interface SolveInput {
  id: string;
  mode: 'solve';
  /** Digits and hidden digits: '56✻8', '4P27Q'. Every '✻' is the same digit; P and Q may differ. */
  pattern: string;
  /** The rules the question names ("by 5 and by 9" → [5, 9]; "a multiple of 11" → [11]). */
  rules: number[];
  /** The question names one composite divisor (6): it is split into co-prime rules on the board. */
  composite?: number;
  /** "but NOT by 9". */
  not?: number;
  want: 'digit' | 'count' | 'sum';
}

/** The rules a solve scene can use. */
export const SOLVE_RULES: ReadonlySet<number> = new Set([2, 3, 4, 5, 8, 9, 10, 11]);
/** Composite divisors and their co-prime split, the last-digit rule first. */
export const SOLVE_SPLIT: Readonly<Record<number, number[]>> = {
  6: [2, 3], 12: [4, 3], 15: [5, 3], 18: [2, 9], 22: [2, 11], 24: [8, 3], 30: [10, 3],
  33: [3, 11], 36: [4, 9], 44: [4, 11], 45: [5, 9], 55: [5, 11], 72: [8, 9], 88: [8, 11], 90: [10, 9], 99: [9, 11],
};
/** Most cases (Q = 0, Q = 5, …), and most numbers that fit (each gets a check). */
export const MAX_CASES = 4;
export const MAX_FOUND = 3;

/** How many digits from the end a rule looks at; 0 = all of them. */
export function windowOf(rule: number): number {
  return rule === 2 || rule === 5 || rule === 10 ? 1 : rule === 4 ? 2 : rule === 8 ? 3 : 0;
}

/** Rules that look at the end of the number go first, then the digit sum, then 11. */
function stage(rule: number): number {
  return windowOf(rule) > 0 ? 0 : rule === 11 ? 2 : 1;
}

export function gcd(a: number, b: number): number {
  return b === 0 ? a : gcd(b, a % b);
}

/** "0 or 5", "0, 3, 6 or 9". */
function listOr(ds: number[]): string {
  if (ds.length <= 1) return ds.join('');
  return ds.slice(0, -1).join(', ') + ' or ' + ds[ds.length - 1];
}

/** Option tokens: 'P', '=', '0,', '3', 'or', '9'. */
function optionTokens(hole: string, ds: number[]): RowToken[] {
  const out: RowToken[] = [tok('h', hole, 'label'), tok('eq', '=', 'op')];
  ds.forEach((d, i) => {
    if (i > 0 && i === ds.length - 1) out.push(tok('or', 'or', 'label'));
    out.push(tok('v' + i, i < ds.length - 2 ? `${d},` : String(d), 'num'));
  });
  return out;
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export function buildSolve(input: SolveInput): DigitScene {
  const chars = Array.from(input.pattern);
  const len = chars.length;
  if (len < 3 || len > 6) refuse('three to six places');
  const names: string[] = [];
  for (const c of chars) {
    if (/^\d$/.test(c)) continue;
    if (c !== STAR && !/^[A-Z]$/.test(c)) refuse(`${c} is not a digit or a hidden digit`);
    if (!names.includes(c)) names.push(c);
  }
  if (names.length === 0 || names.length > 2) refuse('one or two hidden digits');
  if (chars[0] === '0') refuse('a leading zero');
  const holes = names.map((name) => ({ name, at: chars.flatMap((c, j) => (c === name ? [j] : [])) }));
  const at = (h: string) => holes.find((x) => x.name === h)!.at;
  const lowest = (h: string) => (at(h).includes(0) ? 1 : 0);
  const word = (h: string) => (h === STAR ? 'the hidden digit' : h);

  let rules: number[];
  if (input.composite !== undefined) {
    const sp = SOLVE_SPLIT[input.composite];
    if (!sp) refuse(`no co-prime split for ${input.composite}`);
    rules = sp.slice();
  } else rules = input.rules.slice();
  if (rules.length === 0 || rules.length > 2) refuse('one or two rules');
  for (const r of rules) if (!SOLVE_RULES.has(r)) refuse(`no digit rule for ${r}`);
  if (rules.length === 2 && gcd(rules[0], rules[1]) !== 1) refuse('the rules share a factor');
  rules.sort((a, b) => stage(a) - stage(b));
  const D = rules.reduce((p, r) => p * r, 1);
  if (input.composite !== undefined && D !== input.composite) refuse('the split does not multiply back');
  const not = input.not;
  if (not !== undefined && not !== 3 && not !== 9) refuse('NOT only for a digit-sum rule');
  if (not !== undefined && D % not === 0) refuse('NOT would cross off everything');
  const v = hash(input.id);

  const value = (c: Record<string, number>) => Number(chars.map((ch) => (/^\d$/.test(ch) ? ch : String(c[ch] ?? 0))).join(''));
  const placeValue = (j: number, c: Record<string, number>) => (/^\d$/.test(chars[j]) ? Number(chars[j]) : c[chars[j]]);
  const tile = (j: number) => `d:n0:${j}`;

  const rows: DigitRow[] = [];
  const lines: DigitLine[] = [];
  /** Hidden digits shown in their tiles. */
  const shown = new Set<string>();
  /** Where each hidden digit's value can be copied from: `${hole}:${digit}` → a token key. */
  const digitFrom = new Map<string, string>();
  const placeFrom = (j: number, c: Record<string, number>): string => {
    const ch = chars[j];
    if (/^\d$/.test(ch) || shown.has(ch)) return tile(j);
    const s = digitFrom.get(`${ch}:${c[ch]}`);
    if (!s) refuse('a digit with nowhere to come from');
    return s;
  };
  let asks = 0;
  const offer = (frame: DigitFrame, ask: StepAsk) => {
    if (asks < 2 && !frame.ask) {
      frame.ask = ask;
      asks++;
    }
  };
  let rid = 0;
  const nextId = (p: string) => `${p}${rid++}`;

  // ── The number, and how its divisor splits ──
  const intro: DigitFrame[] = [];
  const many = holes.some((h) => h.at.length > 1);
  const hiddenWords = names.length === 2
    ? `${names[0]} and ${names[1]} are hidden digits`
    : names[0] === STAR
    ? many ? `the ${WORD[at(STAR).length]} stars hold one hidden digit, the same in each` : 'one digit is hidden under the star'
    : `${names[0]} is a hidden digit`;
  intro.push({ say: `Here is the number: ${hiddenWords}.`, numbers: ['n0'] });
  if (input.composite !== undefined) {
    const [a, b] = rules;
    rows.push(row('sp', 'split', 'n0', D, [tok('D', D, 'num'), tok('eq', '=', 'op'), tok('a', a, 'num'), tok('x', '×', 'op'), tok('b', b, 'num')]));
    intro.push({
      say: `${D} is ${a} times ${b}, and ${a} and ${b} share no factor. So the number must pass the test for ${a} and the test for ${b}.`,
      rows: ['sp'],
      from: { [tokenKey('sp', 'D')]: ['given'] },
    });
  } else if (rules.length === 2) {
    intro[0].say += ` It must pass the tests for ${rules[0]} and for ${rules[1]}. We start with ${rules[0]}, because it looks only at the end of the number.`;
  }
  lines.push({ kind: 'number', of: 'n0', frames: intro });

  // ── Each rule, in each case ──
  let cases: Array<Record<string, number>> = [{}];
  let elevenTold = false;
  /** The hidden digits in the order the rules fix them. */
  const fixedOrder: string[] = [];
  const fixed = (h: string) => { if (!fixedOrder.includes(h)) fixedOrder.push(h); };
  for (const r of rules) {
    const w = windowOf(r);
    const next: Array<Record<string, number>> = [];
    for (const c of cases) {
      const frames: DigitFrame[] = [];
      const inCase = Object.keys(c).length > 0 && cases.length > 1;
      const caseWords = inCase ? `When ${Object.entries(c).map(([h, d]) => `${word(h)} is ${d}`).join(' and ')}: ` : '';
      if (w > 0) {
        const win = Array.from({ length: w }, (_, k) => len - w + k);
        if (len <= w) refuse('too short for its tail rule');
        const free = names.filter((h) => !(h in c) && at(h).some((j) => win.includes(j)));
        if (free.length === 0) {
          // Every digit the rule looks at is known: only "even" is used this way.
          if (r !== 2 || !/^\d$/.test(chars[len - 1])) refuse('a known end for a rule other than 2');
          const last = Number(chars[len - 1]);
          if (last % 2 !== 0) refuse('it ends in an odd digit, so nothing fits');
          const id = nextId('e');
          rows.push(row(id, 'end', 'n0', 2, [tok('w', 'ends in', 'label'), tok('d', last, 'num'), tok('k', 'even', 'label')], { given: { ...c } }));
          frames.push({
            say: `${caseWords}For 2, the last digit must be even. It ends in ${last}, so it is even, whatever ${listOf(names.map(word))} ${names.length === 1 ? 'is' : 'are'}.`,
            rows: [id],
            from: { [tokenKey(id, 'd')]: [tile(len - 1)] },
            lift: [tile(len - 1)],
          });
          next.push(c);
          lines.push({ kind: 'rule', of: 'n0', frames });
          continue;
        }
        if (free.length > 1) refuse('a tail rule with two hidden digits');
        const H = free[0];
        if (win.filter((j) => chars[j] === H).length > 1) refuse('a hidden digit twice in the tail');
        if (placeValue(win[0], c) === 0 && chars[win[0]] !== H) refuse('the last digits start with 0');
        if (w > 1 && chars[win[0]] === H) refuse('the tail starts with the hidden digit');
        const opts: number[] = [];
        for (let d = lowest(H); d <= 9; d++) if (value({ ...c, [H]: d }) % r === 0) opts.push(d);
        if (opts.length === 0) refuse(`no digit passes the test for ${r}`);
        const oid = nextId('o');
        const frame: DigitFrame = { say: '', rows: [], from: {} };
        if (w === 1) {
          frame.say = `${caseWords}For ${r}, the last digit must be ${r === 5 ? '0 or 5' : r === 10 ? '0' : 'even'}. So ${word(H)} is ${listOr(opts)}.`;
          if (r === 5 && opts.length === 2) {
            offer(frame, {
              prompt: 'For 5, what can the last digit be?',
              choices: v % 2 === 0 ? ['0 or 5', 'Only 5'] : ['Only 5', '0 or 5'],
              answer: v % 2 === 0 ? 0 : 1,
              ifNot: '10 is in the 5 times table too, and it ends in 0. So the last digit can be 0 or 5.',
            });
          }
        } else {
          const lo = Number(win.map((j) => (chars[j] === H ? 0 : placeValue(j, c))).join(''));
          const hi = Number(win.map((j) => (chars[j] === H ? 9 : placeValue(j, c))).join(''));
          const facts: string[] = [];
          for (const d of opts) {
            const L = Number(win.map((j) => (chars[j] === H ? d : placeValue(j, c))).join(''));
            const lid = nextId('l');
            rows.push(row(lid, 'last', 'n0', r, [tok('L', L, 'num'), tok('eq', '=', 'op'), tok('k', r, 'num'), tok('x', '×', 'op'), tok('q', L / r, 'num')], { digit: d, hole: H, given: { ...c } }));
            frame.rows!.push(lid);
            frame.from![tokenKey(lid, 'L')] = win.map((j) => (chars[j] === H ? 'try:' + d : placeFrom(j, c)));
            facts.push(`${L} is ${r} times ${L / r}`);
          }
          const digitsWords = listOf(win.map((j) => (chars[j] === H ? word(H) : String(placeValue(j, c)))));
          frames.push({
            say: `${caseWords}For ${r}, the last ${WORD[w]} digits must make a number in the ${r} times table. They are ${digitsWords}, so they make a number from ${lo} to ${hi}.`,
            lift: win.map(tile),
          });
          frame.say = `${opts.length === 1 ? 'Only one of those is' : `Just ${WORD[opts.length]} are`} in the ${r} times table: ${listOf(facts)}. So ${word(H)} is ${listOr(opts)}.`;
          // A prediction: which number in the range is in the times table?
          if (opts.length === 1) {
            const L = Number(win.map((j) => (chars[j] === H ? opts[0] : placeValue(j, c))).join(''));
            const near = [] as number[];
            for (let x = lo; x <= hi; x++) if (x % r !== 0 && x % 2 === 0) near.push(x);
            const pickA = near.length > 0 ? near[v % near.length] : undefined;
            const pickB = near.length > 1 ? near[(v + Math.floor(near.length / 2)) % near.length] : undefined;
            const choices = [L, pickA, pickB].filter((x, i, all): x is number => x !== undefined && all.indexOf(x) === i).map(String);
            if (choices.length >= 2) {
              const shift = v % choices.length;
              const shown2 = choices.map((_, i) => choices[(i + shift) % choices.length]);
              offer(frame, {
                prompt: `Which number from ${lo} to ${hi} is in the ${r} times table?`,
                choices: shown2,
                answer: shown2.indexOf(String(L)),
                ifNot: `${r} times ${L / r} is ${L}.`,
              });
            }
          }
        }
        rows.push(row(oid, 'options', 'n0', r, optionTokens(H, opts), { hole: H, given: { ...c } }));
        frame.rows!.push(oid);
        opts.forEach((d, i) => {
          frame.from![tokenKey(oid, 'v' + i)] = ['try:' + d];
          digitFrom.set(`${H}:${d}`, tokenKey(oid, 'v' + i));
        });
        if (cases.length === 1 && opts.length === 1) {
          frame.set = { of: 'n0', hole: H, digit: opts[0] };
          frame.lift = [...(frame.lift ?? []), ...at(H).map(tile)];
        }
        frames.push(frame);
        if (frame.set) shown.add(H);
        for (const d of opts) next.push({ ...c, [H]: d });
        fixed(H);
        lines.push({ kind: 'rule', of: 'n0', frames });
        continue;
      }

      // Rules on every digit: one hidden digit left to find.
      const free = names.filter((h) => !(h in c));
      if (free.length !== 1) refuse(`the test for ${r} needs every other digit known`);
      const H = free[0];
      const m = at(H).length;
      const lo = lowest(H);

      if (r === 3 || r === 9) {
        const known = chars.map((_, j) => j).filter((j) => chars[j] !== H);
        if (known.length < 2) refuse('fewer than two digits to add');
        const vals = known.map((j) => placeValue(j, c));
        const K = vals.reduce((t, x) => t + x, 0);
        const opts: number[] = [];
        for (let d = lo; d <= 9; d++) if ((K + m * d) % r === 0) opts.push(d);
        if (opts.length === 0) refuse(`no digit makes the digit sum a multiple of ${r}`);
        for (const d of opts) if (value({ ...c, [H]: d }) % r !== 0) refuse('the rule and the division disagree');
        const kid = nextId('k');
        rows.push(row(kid, 'known', 'n0', r, sumTokens(vals), { hole: H, given: { ...c } }));
        const kFrom: Record<string, string[]> = {};
        known.forEach((j, i) => { kFrom[tokenKey(kid, 'd' + i)] = [placeFrom(j, c)]; });
        frames.push({
          say: `${inCase ? `${caseWords.slice(0, -2)}, the digits` : `For ${r}, the digits`} must add up to a number in the ${r} times table. The digits we know, ${listOf(vals)}, make ${K}.`,
          rows: [kid],
          from: kFrom,
          lift: known.filter((j) => /^\d$/.test(chars[j]) || shown.has(chars[j])).map(tile),
        });
        const tryFrame: DigitFrame = { say: '', rows: [], from: {} };
        const totals: number[] = [];
        for (const d of opts) {
          const S = K + m * d;
          totals.push(S);
          const tid = nextId('t');
          const tokens: RowToken[] = [tok('b', K, 'num')];
          for (let k = 0; k < m; k++) tokens.push(tok('p' + k, '+', 'op'), tok('g' + k, d, 'num'));
          tokens.push(tok('eq', '=', 'op'), tok('S', S, 'num'));
          rows.push(row(tid, 'try', 'n0', r, tokens, { digit: d, hole: H, given: { ...c } }));
          tryFrame.rows!.push(tid);
          tryFrame.from![tokenKey(tid, 'b')] = [tokenKey(kid, 'S')];
          for (let k = 0; k < m; k++) tryFrame.from![tokenKey(tid, 'g' + k)] = ['try:' + d];
        }
        const hw = word(H);
        const lots = m === 1 ? hw : `${WORD[m]} lots of ${hw}`;
        if (opts.length === 1) {
          const S = totals[0];
          tryFrame.say = S === K
            ? `${K} is already in the ${r} times table, so ${hw} is 0.`
            : m === 1
            ? `${K} plus ${hw} must land in the ${r} times table. The next one is ${S}, so ${hw} is ${opts[0]}.`
            : `${K} plus ${lots} must land in the ${r} times table. That happens when ${hw} is ${opts[0]}: the total is ${S}.`;
          const d = opts[0];
          const choices = [d, (d + 4) % 10, (d + 7) % 10].filter((x, i, all) => all.indexOf(x) === i && x >= lo).map(String);
          if (choices.length >= 2) {
            const shift = v % choices.length;
            const shown2 = choices.map((_, i) => choices[(i + shift) % choices.length]);
            offer(tryFrame, {
              prompt: `What must ${hw} be?`,
              choices: shown2,
              answer: shown2.indexOf(String(d)),
              ifNot: `${K} plus ${m === 1 ? d : Array(m).fill(d).join(' plus ')} is ${totals[0]}, and ${totals[0]} is ${r} times ${totals[0] / r}.`,
            });
          }
        } else {
          tryFrame.say = K % r === 0
            ? `${K} is already in the ${r} times table, so ${hw} must add 0 or a whole number of ${r}s. ${cap(hw)} can be ${listOr(opts)}: the totals are ${listOf(totals)}.`
            : `${K} plus ${lots} must land in the ${r} times table. ${cap(hw)} can be ${listOr(opts)}: the totals are ${listOf(totals)}.`;
          const without = opts[0] === 0 ? opts.slice(1) : opts.slice(0, -1);
          const right = listOr(opts);
          const other = without.length === 1 ? `Only ${without[0]}` : listOr(without);
          const order = v % 2 === 0 ? [right, other] : [other, right];
          offer(tryFrame, {
            prompt: `Which digits can ${hw} be?`,
            choices: order,
            answer: order.indexOf(right),
            ifNot: `${cap(hw)} can be ${right}. Each one lands the total in the ${r} times table${opts[0] === 0 ? `, even 0, which keeps it at ${K}` : ''}.`,
          });
        }
        frames.push(tryFrame);
        const oid = nextId('o');
        rows.push(row(oid, 'options', 'n0', r, optionTokens(H, opts), { hole: H, given: { ...c } }));
        const oFrame: DigitFrame = { say: `So ${hw} is ${listOr(opts)}.`, rows: [oid], from: {} };
        opts.forEach((d, i) => {
          oFrame.from![tokenKey(oid, 'v' + i)] = ['try:' + d];
          digitFrom.set(`${H}:${d}`, tokenKey(oid, 'v' + i));
        });
        if (cases.length === 1 && opts.length === 1) {
          oFrame.set = { of: 'n0', hole: H, digit: opts[0] };
          oFrame.lift = at(H).map(tile);
          oFrame.say = `So ${hw} is ${opts[0]}.`;
        }
        frames.push(oFrame);
        if (oFrame.set) shown.add(H);
        for (const d of opts) next.push({ ...c, [H]: d });
        fixed(H);
        lines.push({ kind: 'rule', of: 'n0', frames });
        continue;
      }

      // The test for 11: two totals of every other digit.
      const p = at(H)[0] % 2;
      if (at(H).some((j) => j % 2 !== p)) refuse('the hidden digit sits in both totals');
      const q = 1 - p;
      const otherPlaces = chars.map((_, j) => j).filter((j) => j % 2 === q);
      const minePlaces = chars.map((_, j) => j).filter((j) => j % 2 === p);
      const otherVals = otherPlaces.map((j) => placeValue(j, c));
      const T = otherVals.reduce((t, x) => t + x, 0);
      const b = minePlaces.filter((j) => chars[j] !== H).reduce((t, j) => t + placeValue(j, c), 0);
      const lowT = b + m * lo;
      const highT = b + 9 * m;
      const mod11 = (x: number) => ((x % 11) + 11) % 11;
      const opts: number[] = [];
      for (let d = lo; d <= 9; d++) if (mod11(b + m * d - T) === 0) opts.push(d);
      if (opts.length !== 1) refuse('not exactly one digit passes the test for 11');
      if (value({ ...c, [H]: opts[0] }) % 11 !== 0) refuse('the rule and the division disagree');
      const places = (par: number) => listOf(minePlaces.concat(otherPlaces).filter((j) => j % 2 === par).sort((x, y) => x - y).map((j) => ordinal(j + 1)));
      if (!elevenTold) {
        elevenTold = true;
        frames.push({
          say: `${caseWords}For 11, add the ${places(0)} digits, then the ${places(1)}. The two totals must be equal, or 11 apart.`,
          places: 'n0',
        });
      }
      const aid = nextId('a');
      rows.push(row(aid, 'alt', 'n0', 11, sumTokens(otherVals), { part: q as 0 | 1, given: { ...c } }));
      const aFrom: Record<string, string[]> = {};
      otherPlaces.forEach((j, i) => { aFrom[tokenKey(aid, 'd' + i)] = [placeFrom(j, c)]; });
      frames.push({
        say: `The ${places(q)} digits, ${listOf(otherVals)}, make ${T}.`,
        rows: [aid],
        from: aFrom,
        lift: otherPlaces.filter((j) => /^\d$/.test(chars[j]) || shown.has(chars[j])).map(tile),
      });
      const xid = nextId('x');
      const exprTokens: RowToken[] = [];
      const xFrom: Record<string, string[]> = {};
      minePlaces.forEach((j, i) => {
        if (i > 0) exprTokens.push(tok('p' + i, '+', 'op'));
        if (chars[j] === H) exprTokens.push(tok('e' + i, H, 'label'));
        else {
          exprTokens.push(tok('e' + i, placeValue(j, c), 'num'));
          xFrom[tokenKey(xid, 'e' + i)] = [placeFrom(j, c)];
        }
      });
      rows.push(row(xid, 'expr', 'n0', 11, exprTokens, { part: p as 0 | 1, hole: H, given: { ...c } }));
      const hw = word(H);
      const mineWords = minePlaces.every((j) => chars[j] === H)
        ? `${m === 2 ? 'both' : 'all'} ${hw}, so that total is the digit ${m === 2 ? 'doubled' : `taken ${WORD[m]} times`}`
        : listOf(minePlaces.map((j) => (chars[j] === H ? hw : String(placeValue(j, c)))));
      frames.push({ say: `The ${places(p)} are ${mineWords}.`, rows: [xid], from: xFrom, lift: minePlaces.map(tile) });

      const reach = (t: number): number | null => ((t - b) % m === 0 && (t - b) / m >= lo && (t - b) / m <= 9 ? (t - b) / m : null);
      const targets: number[] = [];
      for (let t = T - 11 * 2; t <= T + 11 * 2; t += 11) if (t >= lowT && t <= highT) targets.push(t);
      targets.sort((x, y) => (x === T ? -1 : y === T ? 1 : x - y));
      const rangeWords = minePlaces.every((j) => chars[j] === H)
        ? m === 2 ? 'a digit doubled' : `a digit taken ${WORD[m]} times`
        : `${b} plus ${m === 1 ? 'one digit' : `a digit taken ${WORD[m]} times`}`;
      for (const t of targets) {
        const d = reach(t);
        const tf: DigitFrame = { say: '', rows: [], from: {} };
        if (t !== T) {
          if (Math.abs(t - T) !== 11) refuse('a total more than 11 away');
          const pid = nextId('y');
          const up = t > T;
          rows.push(row(pid, 'apart', 'n0', 11, [tok('A', T, 'num'), tok('op', up ? '+' : '−', 'op'), tok('k', 11, 'num'), tok('eq', '=', 'op'), tok('t', t, 'num')], { given: { ...c } }));
          frames.push({
            say: `The other way is to be 11 apart: ${T} ${up ? 'plus' : 'take away'} 11 is ${t}.` + (d === null ? ` No digit makes that total ${t}.` : ''),
            rows: [pid],
            from: { [tokenKey(pid, 'A')]: [tokenKey(aid, 'S')] },
          });
        }
        if (d === null) {
          if (t === T) {
            frames.push({
              say: m === 2 && (T - b) % 2 !== 0 && minePlaces.every((j) => chars[j] === H)
                ? `Can a digit doubled be ${T}? No: a double is always even.`
                : `No single digit makes that total ${T}.`,
            });
          }
          continue;
        }
        const yid = nextId('t');
        const tTokens: RowToken[] = [];
        minePlaces.forEach((j, i) => {
          if (i > 0) tTokens.push(tok('p' + i, '+', 'op'));
          tTokens.push(tok('g' + i, chars[j] === H ? d : placeValue(j, c), 'num'));
          tf.from![tokenKey(yid, 'g' + i)] = [chars[j] === H ? 'try:' + d : placeFrom(j, c)];
        });
        tTokens.push(tok('eq', '=', 'op'), tok('S', t, 'num'));
        rows.push(row(yid, 'try', 'n0', 11, tTokens, { digit: d, hole: H, part: p as 0 | 1, given: { ...c } }));
        tf.rows!.push(yid);
        const sumWords = minePlaces.map((j) => (chars[j] === H ? d : placeValue(j, c))).join(' plus ');
        tf.say += t === T ? `${sumWords} is ${t}, so both totals are ${t}.` : `${sumWords} is ${t}.`;
        const choices = [d, (d + 3) % 10, (d + 6) % 10].filter((x, i, all) => all.indexOf(x) === i && x >= lo).map(String);
        const shift = v % choices.length;
        const shown2 = choices.map((_, i) => choices[(i + shift) % choices.length]);
        offer(tf, {
          prompt: m === 2 && minePlaces.every((j) => chars[j] === H)
            ? `Which digit doubled makes ${t}?`
            : `Which digit makes the ${places(p)} total ${t}?`,
          choices: shown2,
          answer: shown2.indexOf(String(d)),
          ifNot: `${sumWords} is ${t}.`,
        });
        frames.push(tf);
      }
      // When the totals are equal, show that 11 apart can't happen (as the lessons do).
      if (reach(T) !== null) {
        const nbrs = [T - 11, T + 11].filter((t) => t >= 0 && (t < lowT || t > highT));
        if (nbrs.length > 0) {
          const nf: DigitFrame = { say: `Could the totals be 11 apart instead? That needs ${listOr(nbrs)}, and ${rangeWords} can only make ${lowT} to ${highT}.`, rows: [], from: {} };
          for (const t of nbrs) {
            const pid = nextId('y');
            const up = t > T;
            rows.push(row(pid, 'apart', 'n0', 11, [tok('A', T, 'num'), tok('op', up ? '+' : '−', 'op'), tok('k', 11, 'num'), tok('eq', '=', 'op'), tok('t', t, 'num')], { given: { ...c } }));
            nf.rows!.push(pid);
            nf.from![tokenKey(pid, 'A')] = [tokenKey(aid, 'S')];
          }
          frames.push(nf);
        }
      }
      const oid = nextId('o');
      rows.push(row(oid, 'options', 'n0', 11, optionTokens(H, opts), { hole: H, given: { ...c } }));
      const oFrame: DigitFrame = { say: `So ${hw} is ${opts[0]}.`, rows: [oid], from: { [tokenKey(oid, 'v0')]: ['try:' + opts[0]] } };
      digitFrom.set(`${H}:${opts[0]}`, tokenKey(oid, 'v0'));
      if (cases.length === 1) {
        oFrame.set = { of: 'n0', hole: H, digit: opts[0] };
        oFrame.lift = at(H).map(tile);
        oFrame.say = `So ${hw} is ${opts[0]}, and the number is ${value({ ...c, [H]: opts[0] })}.`;
      }
      frames.push(oFrame);
      if (oFrame.set) shown.add(H);
      next.push({ ...c, [H]: opts[0] });
      fixed(H);
      lines.push({ kind: 'rule', of: 'n0', frames });
    }
    cases = next;
    if (cases.length > MAX_CASES) refuse('too many cases');
  }
  for (const c of cases) for (const h of names) if (!(h in c)) refuse(`${h} is never worked out`);

  // Agree with a plain search over every way of filling the digits.
  const fits = (c: Record<string, number>) => value(c) % D === 0 && (not === undefined || value(c) % not !== 0);
  const all: Array<Record<string, number>> = [{}];
  for (const h of names) {
    const grown: Array<Record<string, number>> = [];
    for (const c of all) for (let d = lowest(h); d <= 9; d++) grown.push({ ...c, [h]: d });
    all.splice(0, all.length, ...grown);
  }
  const truth = all.filter(fits).map(value).sort((x, y) => x - y);
  for (const c of cases) if (value(c) % D !== 0) refuse('a case does not divide exactly');
  const solutions = cases.filter((c) => not === undefined || value(c) % not !== 0);
  if (solutions.map(value).sort((x, y) => x - y).join() !== truth.join()) refuse('the rules and the search disagree');
  if (solutions.length === 0 || solutions.length > MAX_FOUND) refuse('one to three numbers fit');

  // ── The numbers that fit (count), NOT, the answer ──
  const foundAt = new Map<number, string>();
  if (input.want === 'count') {
    // One row per case of the digits fixed first (Q = 0, Q = 5), holding the numbers the last rule allows.
    const lastHole = fixedOrder[fixedOrder.length - 1];
    const keyOf = (c: Record<string, number>) => names.filter((h) => h !== lastHole).map((h) => `${h}${c[h]}`).join();
    const groups: Array<Array<Record<string, number>>> = [];
    for (const c of cases) {
      const g = groups.find((x) => keyOf(x[0]) === keyOf(c));
      if (g) g.push(c); else groups.push([c]);
    }
    const frames: DigitFrame[] = [];
    for (const g of groups) {
      const fid = nextId('f');
      const tokens = g.map((c, i) => tok('N' + i, i < g.length - 1 ? `${value(c)},` : String(value(c)), 'num'));
      rows.push(row(fid, 'found', 'n0', D, tokens));
      const from: Record<string, string[]> = {};
      g.forEach((c, i) => {
        from[tokenKey(fid, 'N' + i)] = Array.from(new Set(chars.map((_, j) => placeFrom(j, c))));
        foundAt.set(value(c), tokenKey(fid, 'N' + i));
      });
      frames.push({
        say: g.length === 1 ? `That makes one number: ${value(g[0])}.` : `That makes ${WORD[g.length] ?? g.length} numbers: ${listOf(g.map(value))}.`,
        rows: [fid],
        from,
      });
    }
    lines.push({ kind: 'result', of: 'n0', frames });
  }
  if (not !== undefined) {
    if (input.want !== 'count') refuse('NOT only when counting');
    const out = cases.filter((c) => value(c) % not === 0);
    if (out.length !== 1) refuse('exactly one number crossed off');
    const N = value(out[0]);
    const src = foundAt.get(N)!;
    const sums = cases.map((c) => String(value(c)).split('').reduce((t, x) => t + Number(x), 0));
    const oid = nextId('z');
    rows.push(row(oid, 'out', 'n0', not, [tok('N', N, 'num'), tok('dv', '÷', 'op'), tok('D', not, 'num'), tok('eq', '=', 'op'), tok('Q', N / not, 'num')]));
    lines.push({
      kind: 'result',
      of: 'n0',
      frames: [{
        say: `But NOT by ${not}. Their digit sums are ${listOf(sums)}, and only ${sums[cases.indexOf(out[0])]} is in the ${not} times table. So ${N} is out: ${N} divided by ${not} is ${N / not}.`,
        rows: [oid],
        from: { [tokenKey(oid, 'N')]: [src], [tokenKey(oid, 'D')]: ['given'] },
        strike: src,
      }],
    });
  }

  let answer: number;
  const resultFrames: DigitFrame[] = [];
  if (input.want === 'digit') {
    if (names.length !== 1 || solutions.length !== 1) refuse('one hidden digit, one way');
    answer = solutions[0][names[0]];
    // The last "✻ = 9" is the answer: ring it as it is written.
    const last = rows.filter((r) => r.kind === 'options' && r.hole === names[0]).pop()!;
    const writes = lines.flatMap((l) => l.frames).find((f) => f.rows?.includes(last.id))!;
    writes.ringRow = last.id;
  } else if (input.want === 'count') {
    answer = solutions.length;
    const label = names.length === 1 ? (answer === 1 ? 'digit' : 'digits') : answer === 1 ? 'number' : 'numbers';
    rows.push(row('res', 'result', 'n0', D, [tok('v', answer, 'num'), tok('w', label, 'label')]));
    resultFrames.push({
      say: names.length === 1
        ? `So ${word(names[0])} can be ${WORD[answer] ?? answer} different ${label}: ${listOr(solutions.map((c) => c[names[0]]))}.`
        : `So ${WORD[answer] ?? answer} ${label} fit.`,
      rows: ['res'],
      ringRow: 'res',
    });
  } else {
    if (solutions.length !== 1 || names.length !== 2) refuse('two hidden digits, one way');
    const s = solutions[0];
    answer = s[names[0]] + s[names[1]];
    rows.push(row('res', 'result', 'n0', D, [tok('a', s[names[0]], 'num'), tok('p', '+', 'op'), tok('b', s[names[1]], 'num'), tok('eq', '=', 'op'), tok('S', answer, 'num')]));
    resultFrames.push({
      say: `So ${names[0]} plus ${names[1]} is ${s[names[0]]} plus ${s[names[1]]}, which is ${answer}.`,
      rows: ['res'],
      from: { [tokenKey('res', 'a')]: [placeFrom(at(names[0])[0], s)], [tokenKey('res', 'b')]: [placeFrom(at(names[1])[0], s)] },
      ringRow: 'res',
    });
  }
  if (resultFrames.length > 0) lines.push({ kind: 'result', of: 'n0', frames: resultFrames });

  // ── Check: every number that fits, divided exactly ──
  const checks: DigitFrame[] = [];
  if (rules.length === 2 && input.composite === undefined) {
    const [a, b] = rules;
    rows.push(row('sp', 'split', 'n0', D, [tok('a', a, 'num'), tok('x', '×', 'op'), tok('b', b, 'num'), tok('eq', '=', 'op'), tok('D', D, 'num')]));
    checks.push({ say: `To check, ${a} and ${b} share no factor, so a number they both divide is in the ${D} times table: ${a} times ${b} is ${D}.`, rows: ['sp'] });
  }
  solutions.forEach((c, i) => {
    const N = value(c);
    const cid = 'c' + i;
    rows.push(row(cid, 'check', 'n0', D, [tok('N', N, 'num'), tok('dv', '÷', 'op'), tok('D', D, 'num'), tok('eq', '=', 'op'), tok('Q', N / D, 'num')]));
    const src = foundAt.get(N) ?? 'n:n0';
    checks.push({
      say: `${i === 0 ? 'Check: ' : 'And '}${N} divided by ${D} is ${N / D}, exactly.`,
      rows: [cid],
      from: { [tokenKey(cid, 'N')]: [src], [tokenKey(cid, 'D')]: ['given'] },
      tick: cid,
    });
  });
  lines.push({ kind: 'check', of: 'n0', frames: checks });

  return {
    board: 'factors',
    goal: 'digits',
    id: input.id,
    title: `${input.pattern}: ${input.composite !== undefined ? `divisible by ${D}` : `by ${rules.join(' and ')}`}${not ? `, not by ${not}` : ''}`,
    mode: 'solve',
    divisor: D,
    holes,
    split: rules,
    not,
    want: input.want,
    solutions,
    numbers: [{ id: 'n0', digits: chars }],
    rows,
    answer,
    lines,
  };
}
