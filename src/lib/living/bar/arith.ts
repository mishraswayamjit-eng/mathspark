/**
 * Exact arithmetic on the short sums a bar scene writes: working notes ("104 ÷ 8",
 * "10 × 1000 + 750") and ledger lines ("104 ÷ 8 = 13"). Multiplication and division
 * before addition and subtraction, left to right. Client-safe.
 */

import * as R from '../build/rational';
import type { Q } from '../build/rational';
import type { BarUnit } from './types';

type Tok = { k: 'n'; v: Q } | { k: 'op'; v: '+' | '-' | '*' | '/' };

function tokens(text: string): Tok[] | null {
  const s = text.replace(/[−–]/g, '-').replace(/×/g, '*').replace(/÷/g, '/').replace(/\s+/g, '');
  const out: Tok[] = [];
  let i = 0;
  while (i < s.length) {
    const m = /^\d+(\.\d+)?/.exec(s.slice(i));
    if (m) {
      out.push({ k: 'n', v: R.parseDecimal(m[0]) });
      i += m[0].length;
      continue;
    }
    const c = s.charAt(i);
    if (c === '+' || c === '-' || c === '*' || c === '/') {
      out.push({ k: 'op', v: c });
      i++;
      continue;
    }
    return null;
  }
  return out;
}

/** The exact value of a sum with no brackets, or null when it is not one. */
export function evalExpr(text: string): Q | null {
  const t = tokens(text);
  if (!t || t.length === 0 || t.length % 2 === 0) return null;
  for (let i = 0; i < t.length; i++) if ((i % 2 === 0) !== (t[i].k === 'n')) return null;
  try {
    // Products first.
    const terms: Q[] = [];
    const signs: Array<'+' | '-'> = ['+'];
    let cur = (t[0] as { v: Q }).v;
    for (let i = 1; i < t.length; i += 2) {
      const op = (t[i] as { v: string }).v;
      const n = (t[i + 1] as { v: Q }).v;
      if (op === '*') cur = R.mul(cur, n);
      else if (op === '/') {
        if (R.isZero(n)) return null;
        cur = R.div(cur, n);
      } else {
        terms.push(cur);
        signs.push(op as '+' | '-');
        cur = n;
      }
    }
    terms.push(cur);
    let v = R.ZERO;
    terms.forEach((x, i) => { v = signs[i] === '+' ? R.add(v, x) : R.sub(v, x); });
    return v;
  } catch {
    // A number too large for exact arithmetic: not a sum this board writes.
    return null;
  }
}

/** A true ledger line "a op b = c": its value, or null when it is not true (or not a sum). */
export function ledgerValue(line: string): Q | null {
  const sides = line.split('=');
  if (sides.length !== 2) return null;
  const l = evalExpr(sides[0]);
  const r = evalExpr(sides[1]);
  if (!l || !r || !R.eq(l, r)) return null;
  // The right side is the result, written as one number.
  if (!/^\s*\d+(\.\d+)?\s*$/.test(sides[1])) return null;
  return r;
}

/** A value as a school decimal with at most two places, or null (a third is never written). */
export function num(v: Q): string | null {
  if (R.sign(v) < 0) return null;
  return R.decimalText(v, 2);
}

/** A value with its unit: "₹15", "10750 g". */
export function withUnit(v: Q, unit: BarUnit): string | null {
  const n = num(v);
  return n === null ? null : unit.prefix + n + unit.suffix;
}

/** Every number written in a piece of text: "₹1,500" → 1500, "12.5" → 12.5. */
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

/** A number the lesson wrote, exactly: "1,500" → 1500, "0.30" → 3/10. Null when it is not a plain number. */
export function ratOf(text: string): Q | null {
  const s = text.replace(/,/g, '').trim();
  if (!/^\d+(\.\d+)?$/.test(s)) return null;
  try {
    return R.parseDecimal(s);
  } catch {
    return null;
  }
}
