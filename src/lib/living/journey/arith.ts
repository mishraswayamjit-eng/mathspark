/**
 * Exact arithmetic and writing for the journey board: the sums its ladder writes
 * ("90 ÷ 60 = 1.5", "6 × 1/3 = 2", "6 ÷ (4/5) = 7.5"), and how a distance, a time
 * and a speed are written on the board. Client-safe, pure.
 *
 * A fraction is written tight ("1/3") and read as one number; after "÷" it is put in
 * brackets so it never reads as two divisions.
 */

import * as R from '../build/rational';
import type { Q } from '../build/rational';
import type { JourneyUnits, TimeUnit } from './types';

// ── Numbers ──────────────────────────────────────────────────────────────────

/**
 * A value as a school number: a decimal with at most two places, else a fraction with a
 * denominator up to 12 ("2/3", "3/8", "5/3"). Null when it is neither (or negative).
 */
export function num(v: Q): string | null {
  if (R.sign(v) < 0) return null;
  const d = R.decimalText(v, 2);
  if (d !== null) return d;
  if (v.d <= 12) return `${v.n}/${v.d}`;
  return null;
}

/** A value as an operand: a fraction after "÷" goes in brackets. */
export function operand(v: Q, afterDivide: boolean): string | null {
  const s = num(v);
  if (s === null) return null;
  return afterDivide && s.includes('/') ? `(${s})` : s;
}

/** A plain number or a tight fraction: "12", "1.5", "2/3". */
export function parseNum(text: string): Q | null {
  const s = text.replace(/,/g, '').trim();
  const f = /^(\d+)\/(\d+)$/.exec(s);
  try {
    if (f) return Number(f[2]) === 0 ? null : R.q(Number(f[1]), Number(f[2]));
    if (/^\d+(\.\d+)?$/.test(s)) return R.parseDecimal(s);
  } catch {
    return null;
  }
  return null;
}

/** Every number in a piece of text, exactly; "2/3" is one number, "1,200" is 1200. */
export function numbersIn(text: string): Q[] {
  const out: Q[] = [];
  const re = /\d[\d,]*(?:\.\d+)?(?:\/\d+)?/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text)) !== null) {
    const v = parseNum(m[0]);
    if (v) out.push(v);
  }
  return out;
}

// ── Sums ─────────────────────────────────────────────────────────────────────

type Tok = { k: 'n'; v: Q } | { k: 'op'; v: '+' | '-' | '*' | '/' } | { k: '(' } | { k: ')' };

function tokens(text: string): Tok[] | null {
  const s = text.replace(/[−–]/g, '-').replace(/×/g, '*').replace(/÷/g, '/').replace(/\s+/g, ' ').trim();
  const out: Tok[] = [];
  let i = 0;
  while (i < s.length) {
    const c = s.charAt(i);
    if (c === ' ') { i++; continue; }
    // A tight fraction "2/3" (no spaces) is one number; "2 / 3" is a division.
    const m = /^\d+(\.\d+)?(\/\d+)?/.exec(s.slice(i));
    if (m) {
      const v = parseNum(m[0]);
      if (!v) return null;
      out.push({ k: 'n', v });
      i += m[0].length;
      continue;
    }
    if (c === '+' || c === '-' || c === '*' || c === '/') { out.push({ k: 'op', v: c }); i++; continue; }
    if (c === '(') { out.push({ k: '(' }); i++; continue; }
    if (c === ')') { out.push({ k: ')' }); i++; continue; }
    return null;
  }
  return out;
}

/** The exact value of a sum (brackets allowed, products first), or null when it is not one. */
export function evalExpr(text: string): Q | null {
  const t = tokens(text);
  if (!t || t.length === 0) return null;
  let i = 0;
  const peek = () => t[i];
  function factor(): Q | null {
    const tk = peek();
    if (!tk) return null;
    if (tk.k === 'n') { i++; return tk.v; }
    if (tk.k === '(') {
      i++;
      const v = expr();
      if (!v || peek()?.k !== ')') return null;
      i++;
      return v;
    }
    return null;
  }
  function term(): Q | null {
    let v = factor();
    while (v) {
      const tk = peek();
      if (!tk || tk.k !== 'op' || (tk.v !== '*' && tk.v !== '/')) break;
      i++;
      const r = factor();
      if (!r) return null;
      if (tk.v === '/' && R.isZero(r)) return null;
      v = tk.v === '*' ? R.mul(v, r) : R.div(v, r);
    }
    return v;
  }
  function expr(): Q | null {
    let v = term();
    while (v) {
      const tk = peek();
      if (!tk || tk.k !== 'op' || (tk.v !== '+' && tk.v !== '-')) break;
      i++;
      const r = term();
      if (!r) return null;
      v = tk.v === '+' ? R.add(v, r) : R.sub(v, r);
    }
    return v;
  }
  try {
    const v = expr();
    return v && i === t.length ? v : null;
  } catch {
    return null;
  }
}

/** A true ladder line "a op b = c" with one number on the right: its value, or null. */
export function ledgerValue(line: string): Q | null {
  const sides = line.split('=');
  if (sides.length !== 2) return null;
  const r = parseNum(sides[1]);
  const l = evalExpr(sides[0]);
  if (!l || !r || !R.eq(l, r)) return null;
  return r;
}

// ── Units ────────────────────────────────────────────────────────────────────

/** How many base time units make one minute (h: 1/60, min: 1, s: 60). */
export function perMinute(unit: TimeUnit): Q {
  return unit === 'h' ? R.q(1, 60) : unit === 'min' ? R.ONE : R.q(60);
}

/** A distance on the board: "90 km". */
export function distText(v: Q, units: JourneyUnits): string | null {
  const n = num(v);
  return n === null ? null : `${n} ${units.dist}`;
}

/** A speed on the board: "60 km/hr". */
export function speedText(v: Q, units: JourneyUnits): string | null {
  const n = num(v);
  return n === null ? null : `${n} ${units.speed}`;
}

/** Hours and minutes, for a time in hours that is a whole number of minutes: "4 h 30 min". */
function hoursMinutes(v: Q): string | null {
  const mins = R.mul(v, R.q(60));
  if (mins.d !== 1) return null;
  const h = Math.floor(mins.n / 60);
  const m = mins.n % 60;
  if (h === 0) return `${m} min`;
  return m === 0 ? `${h} h` : `${h} h ${m} min`;
}

/**
 * A leg's time on the board. In hours: "2 h", under an hour in minutes ("30 min",
 * "22.5 min"), else a short decimal ("1.5 h"), else hours and minutes.
 */
export function timeText(v: Q, units: JourneyUnits): string | null {
  if (R.sign(v) <= 0) return null;
  if (units.time === 'h') {
    if (v.d === 1) return `${v.n} h`;
    if (R.cmp(v, R.ONE) < 0) {
      const m = R.decimalText(R.mul(v, R.q(60)), 1);
      if (m !== null) return `${m} min`;
    }
    const d = R.decimalText(v, 2);
    if (d !== null) return `${d} h`;
    return hoursMinutes(v);
  }
  const n = num(v);
  if (n === null) return null;
  return units.time === 'min' ? `${n} min` : `${n} s`;
}

/** A total time on the board: over an hour and not whole, as hours and minutes ("6 h 30 min"). */
export function totalTimeText(v: Q, units: JourneyUnits): string | null {
  if (units.time === 'h' && v.d !== 1 && R.cmp(v, R.ONE) > 0) {
    const hm = hoursMinutes(v);
    if (hm !== null) return hm;
  }
  return timeText(v, units);
}

/**
 * The forms a time may be read in by a child on this board: the base value, and in
 * minutes (and hours and minutes) when the base is hours. Used to check that a number
 * said or summed is really on the board.
 */
export function timeForms(v: Q, unit: TimeUnit): Q[] {
  const out = [v];
  if (unit === 'h') {
    const mins = R.mul(v, R.q(60));
    out.push(mins);
    if (mins.d === 1) {
      out.push(R.q(Math.floor(mins.n / 60)));
      out.push(R.q(mins.n % 60));
    }
  } else if (unit === 's') {
    out.push(R.div(v, R.q(60)));
  }
  return out;
}

/** Equal as exact values. */
export function same(a: Q, b: Q): boolean {
  return R.eq(a, b);
}
