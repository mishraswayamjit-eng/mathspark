/**
 * Exact money for the ledger board: reading the lesson's lines as exact sums, writing
 * rupees and paise, per cents with a third or a half, and reading a keyed answer.
 *
 * Copied from the bar board and widened (to tidy later, when the two boards share a
 * money module): evalExpr and ledgerValue (src/lib/living/bar/arith.ts) become evalSeg
 * and readLine here, which also read "20% of 10" and "1/3 of 300"; numbersOf likewise;
 * numbersIn and keyedIs (src/lib/living/lessonParts.ts) become keyedValue, which also
 * reads "33⅓%". Client-safe, pure.
 */

import * as R from '../build/rational';
import type { Q } from '../build/rational';

const VULGAR: Record<string, [number, number]> = { '⅓': [1, 3], '⅔': [2, 3], '½': [1, 2], '¼': [1, 4], '¾': [3, 4] };

/** A lesson's line with money marks and thousands commas taken out, and one kind of minus. */
export function tidy(text: string): string {
  return text
    .replace(/₹\s*/g, '')
    .replace(/\bRs\.?\s*/g, '')
    .replace(/(\d),(?=\d)/g, '$1')
    .replace(/[−–]/g, '−')
    .replace(/\s+/g, ' ')
    .trim();
}

type Tok =
  | { k: 'n'; v: Q; text: string }
  | { k: 'op'; v: '+' | '−' | '×' | '÷' | '/' }
  | { k: 'pct' }
  | { k: 'of' };

function tokens(text: string): Tok[] | null {
  const s = tidy(text);
  const out: Tok[] = [];
  let i = 0;
  while (i < s.length) {
    const c = s.charAt(i);
    if (c === ' ') { i++; continue; }
    const m = /^\d+(\.\d+)?/.exec(s.slice(i));
    if (m) {
      let v: Q;
      try { v = R.parseDecimal(m[0]); } catch { return null; }
      i += m[0].length;
      const vg = VULGAR[s.charAt(i)];
      if (vg) {
        if (m[1]) return null;
        v = R.add(v, R.q(vg[0], vg[1]));
        i++;
      }
      out.push({ k: 'n', v, text: m[0] });
      continue;
    }
    if (c === '+' || c === '−' || c === '×' || c === '÷' || c === '/') { out.push({ k: 'op', v: c }); i++; continue; }
    if (c === '-') { out.push({ k: 'op', v: '−' }); i++; continue; }
    if (c === '%') { out.push({ k: 'pct' }); i++; continue; }
    if (s.slice(i, i + 2) === 'of' && !/[a-z]/i.test(s.charAt(i + 2))) { out.push({ k: 'of' }); i += 2; continue; }
    return null;
  }
  return out;
}

/** atom := n ('/' n)? ('%')?   factor := atom ('of' factor)?   term := factor ((×|÷) factor)*   expr := term ((+|−) term)* */
function parseExpr(t: Tok[]): Q | null {
  let i = 0;
  const atom = (): Q | null => {
    const a = t[i];
    if (!a || a.k !== 'n') return null;
    i++;
    let v = a.v;
    const slash = t[i];
    if (slash && slash.k === 'op' && slash.v === '/' && t[i + 1]?.k === 'n') {
      const d = (t[i + 1] as { v: Q }).v;
      if (R.isZero(d)) return null;
      v = R.div(v, d);
      i += 2;
    }
    if (t[i]?.k === 'pct') { v = R.div(v, R.q(100)); i++; }
    return v;
  };
  const factor = (): Q | null => {
    const a = atom();
    if (!a) return null;
    if (t[i]?.k === 'of') {
      i++;
      const b = factor();
      return b ? R.mul(a, b) : null;
    }
    return a;
  };
  const term = (): Q | null => {
    let v = factor();
    while (v) {
      const o = t[i];
      if (!o || o.k !== 'op' || (o.v !== '×' && o.v !== '÷')) break;
      i++;
      const b = factor();
      if (!b) return null;
      if (o.v === '÷' && R.isZero(b)) return null;
      v = o.v === '×' ? R.mul(v, b) : R.div(v, b);
    }
    return v;
  };
  try {
    let v = term();
    while (v) {
      const o = t[i];
      if (!o || o.k !== 'op' || (o.v !== '+' && o.v !== '−')) break;
      i++;
      const b = term();
      if (!b) return null;
      v = o.v === '+' ? R.add(v, b) : R.sub(v, b);
    }
    return v && i === t.length ? v : null;
  } catch {
    // A number too large for exact arithmetic: not a sum this board writes.
    return null;
  }
}

/** The exact value of one side of a line ("104 ÷ 8", "20% of 10", "1/3 of 300"), or null. */
export function evalSeg(text: string): Q | null {
  const t = tokens(text);
  return t && t.length > 0 ? parseExpr(t) : null;
}

/** A plain number as written ("1,560", "1.50", "33⅓"), exactly. */
export function ratOf(text: string): Q | null {
  const t = tokens(text);
  return t && t.length === 1 && t[0].k === 'n' ? t[0].v : null;
}

/** What one line of working says, read as one exact operation. */
export type Shape =
  | { k: 'bin'; op: '+' | '−' | '×' | '÷'; a: Q; b: Q; r: Q }
  | { k: 'sum'; terms: Q[]; r: Q }
  | { k: 'pctOf'; p: Q; of: Q; r: Q }
  | { k: 'fracOf'; n: number; d: number; of: Q; r: Q }
  | { k: 'frac'; chain: Array<[number, number]> };

/**
 * A true line of working, read as one operation: "a op b = c", "a + b + c = s",
 * "p% of x = v", "1/3 of x = v", or a chain of fractions "100/400 = 1/4 = 25/100". A line
 * with more than one "=" is a chain: every link must be equal, and the result is the last.
 * Null when the line is not true or not one of these.
 */
export function readLine(text: string): Shape | null {
  const segs = tidy(text).split('=').map((s) => s.trim());
  if (segs.length < 2 || segs.some((s) => s.length === 0)) return null;
  const toks = segs.map(tokens);
  if (toks.some((t) => !t || t.length === 0)) return null;
  const vals = toks.map((t) => parseExpr(t as Tok[]));
  if (vals.some((v) => !v)) return null;
  const v0 = vals[0] as Q;
  if (vals.some((v) => !R.eq(v as Q, v0))) return null;
  const first = toks[0] as Tok[];
  const nums = (t: Tok[]) => t.filter((x): x is Extract<Tok, { k: 'n' }> => x.k === 'n');
  const isFrac = (t: Tok[]) => t.length === 3 && t[0].k === 'n' && t[1].k === 'op' && t[1].v === '/' && t[2].k === 'n';
  if (toks.every((t) => isFrac(t as Tok[]))) {
    const chain = toks.map((t) => nums(t as Tok[]).map((x) => x.v)) as Q[][];
    if (chain.some((c) => c.some((x) => x.d !== 1))) return null;
    return { k: 'frac', chain: chain.map((c) => [c[0].n, c[1].n] as [number, number]) };
  }
  const last = toks[toks.length - 1] as Tok[];
  if (last.length !== 1 || last[0].k !== 'n') return null;
  const r = last[0].v;
  if (first.length === 3 && first[0].k === 'n' && first[1].k === 'op' && first[2].k === 'n' && first[1].v !== '/') {
    return { k: 'bin', op: first[1].v as '+' | '−' | '×' | '÷', a: first[0].v, b: first[2].v, r };
  }
  if (first.length >= 5 && first.every((x, i) => (i % 2 === 0 ? x.k === 'n' : x.k === 'op' && x.v === '+'))) {
    return { k: 'sum', terms: nums(first).map((x) => x.v), r };
  }
  if (first.length === 4 && first[0].k === 'n' && first[1].k === 'pct' && first[2].k === 'of' && first[3].k === 'n') {
    return { k: 'pctOf', p: first[0].v, of: first[3].v, r };
  }
  if (first.length === 5 && isFrac(first.slice(0, 3)) && first[3].k === 'of' && first[4].k === 'n') {
    const [n, d] = nums(first).map((x) => x.v);
    if (n.d !== 1 || d.d !== 1) return null;
    return { k: 'fracOf', n: n.n, d: d.n, of: first[4].v, r };
  }
  return null;
}

/** A whole number with Indian grouping: 1560 → "1,560", 1234567 → "12,34,567". */
export function indian(n: number): string {
  const s = String(Math.abs(Math.trunc(n)));
  if (s.length <= 3) return (n < 0 ? '-' : '') + s;
  const last = s.slice(-3);
  const rest = s.slice(0, -3).replace(/\B(?=(\d{2})+(?!\d))/g, ',');
  return (n < 0 ? '-' : '') + rest + ',' + last;
}

/** An amount as it is said and written without the rupee sign: "1,560", "1.50". Null when it is not whole paise. */
export function plain(v: Q): string | null {
  if (R.sign(v) < 0) return null;
  const t = R.decimalText(v, 2);
  if (t === null) return null;
  const [whole, frac] = t.split('.');
  const w = indian(Number(whole));
  return frac === undefined ? w : `${w}.${frac.padEnd(2, '0')}`;
}

/** An amount of money: "₹1,560", "₹1.50". Null when it is not whole paise (rupees and paise only). */
export function money(v: Q): string | null {
  const p = plain(v);
  return p === null ? null : '₹' + p;
}

/** Whole paise: a denominator that divides 100. */
export function isMoney(v: Q): boolean {
  return R.sign(v) >= 0 && 100 % v.d === 0;
}

const FRACTION_GLYPH: Record<string, string> = { '1/3': '⅓', '2/3': '⅔', '1/2': '½', '1/4': '¼', '3/4': '¾' };
const FRACTION_WORDS: Record<string, string> = { '1/3': 'a third', '2/3': 'two thirds', '1/2': 'a half', '1/4': 'a quarter', '3/4': 'three quarters' };

function splitWhole(v: Q): { whole: number; part: string | null } | null {
  if (R.sign(v) < 0) return null;
  const whole = Math.floor(v.n / v.d);
  const rest = R.sub(v, R.q(whole));
  if (R.isZero(rest)) return { whole, part: null };
  const key = `${rest.n}/${rest.d}`;
  return FRACTION_GLYPH[key] ? { whole, part: key } : null;
}

/** A per cent as written: 25 → "25%", 100/3 → "33⅓%". Null when it needs more than a third, a half or a quarter. */
export function percentText(v: Q): string | null {
  const s = splitWhole(v);
  if (!s) return null;
  return `${s.whole}${s.part ? FRACTION_GLYPH[s.part] : ''}%`;
}

/** A per cent's number as said: 25 → "25", 100/3 → "33 and a third". */
export function percentSaid(v: Q): string | null {
  const s = splitWhole(v);
  if (!s) return null;
  return s.part ? `${s.whole} and ${FRACTION_WORDS[s.part]}` : String(s.whole);
}

/** A fraction's name as said: 1/4 → "one quarter", 3/5 → "3 fifths"; null for an unusual one. */
export function fractionSaid(m: number, k: number): string | null {
  const one: Record<number, string> = { 2: 'one half', 3: 'one third', 4: 'one quarter', 5: 'one fifth', 6: 'one sixth', 8: 'one eighth', 10: 'one tenth', 12: 'one twelfth' };
  const many: Record<number, string> = { 3: 'thirds', 4: 'quarters', 5: 'fifths', 6: 'sixths', 8: 'eighths', 10: 'tenths', 12: 'twelfths' };
  if (m === 1) return one[k] ?? null;
  return many[k] ? `${m} ${many[k]}` : null;
}

/** Every number written in a piece of text: "₹1,560" → 1560, "12.5" → 12.5, "33⅓%" → 33. */
export function numbersOf(text: string): number[] {
  const out: number[] = [];
  const re = /\d[\d,]*(\.\d+)?/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text)) !== null) {
    const v = Number(m[0].replace(/,/g, ''));
    if (Number.isFinite(v)) out.push(v);
  }
  return out;
}

/**
 * The one number a keyed answer gives, exactly ("₹1,450 profit" → 1450, "33⅓%" → 100/3),
 * whether it is a per cent, and whether it says profit or loss. Null unless there is exactly
 * one number ("none of these" has none).
 */
export function keyedValue(text: string): { value: Q; percent: boolean; kind: 'profit' | 'loss' | null } | null {
  const s = text.replace(/₹\s*/g, '').replace(/\bRs\.?\s*/g, '').replace(/(\d),(?=\d)/g, '$1');
  const found: Q[] = [];
  const re = /(\d+(?:\.\d+)?)([⅓⅔½¼¾])?/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(s)) !== null) {
    let v: Q;
    try { v = R.parseDecimal(m[1]); } catch { return null; }
    if (m[2]) {
      if (m[1].includes('.')) return null;
      const [n, d] = VULGAR[m[2]];
      v = R.add(v, R.q(n, d));
    }
    found.push(v);
  }
  if (found.length !== 1) return null;
  const profit = /\bprofit\b/i.test(s);
  const loss = /\bloss\b/i.test(s);
  return { value: found[0], percent: /%/.test(s), kind: profit && !loss ? 'profit' : loss && !profit ? 'loss' : null };
}
