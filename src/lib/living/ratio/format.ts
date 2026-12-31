/**
 * How the ratio table and the unit ladder write and say exact values: "1.50" for rupees and
 * paise, "4.8" for litres, "½" for half a minute; said "1 rupee 50 paise", "4.8 litres".
 * Client-safe.
 */

import * as R from '../build/rational';
import type { Q } from '../build/rational';

/** A value as a school decimal with at most three places, or null (a third is never written). */
export function num(v: Q): string | null {
  if (R.sign(v) < 0) return null;
  return R.decimalText(v, 3);
}

/** Rupees: whole, or with exactly two places ("1.50"); null for anything finer than a paisa. */
export function money(v: Q): string | null {
  if (R.sign(v) < 0) return null;
  if (v.d === 1) return String(v.n);
  if (R.decimalText(R.mul(v, R.q(100)), 0) === null) return null;
  const t = R.decimalText(v, 2) as string;
  return /\.\d$/.test(t) ? t + '0' : t;
}

/** A value written in a cell of a row: money with two places, a half as "½". */
export function cellText(v: Q, opts: { money?: boolean; part?: boolean }): string | null {
  if (opts.part && R.eq(v, R.q(1, 2))) return '½';
  return opts.money ? money(v) : num(v);
}

/** A cell's text read back as a value ("½" → 1/2, "1.50" → 3/2). */
export function cellValue(text: string): Q | null {
  if (text === '½') return R.q(1, 2);
  if (!/^\d+(\.\d+)?$/.test(text)) return null;
  return R.parseDecimal(text);
}

/** Rupees said: "27 rupees", "1 rupee 50 paise", "30 paise". */
export function saidMoney(v: Q): string {
  const paise = R.mul(v, R.q(100));
  if (paise.d !== 1) return (num(v) ?? '') + ' rupees';
  const r = Math.floor(paise.n / 100);
  const p = paise.n % 100;
  if (p === 0) return `${r} ${r === 1 ? 'rupee' : 'rupees'}`;
  if (r === 0) return `${p} paise`;
  return `${r} ${r === 1 ? 'rupee' : 'rupees'} ${p} paise`;
}

/** A value said with its words: "27 rupees", "4.8 litres", "1 pencil". */
export function saidAs(v: Q, row: { money?: boolean; said: string; saidOne: string }): string {
  if (row.money) return saidMoney(v);
  if (R.eq(v, R.q(1, 2))) return `half a ${row.saidOne}`;
  const n = num(v) ?? '';
  return `${n} ${R.isOne(v) ? row.saidOne : row.said}`;
}

/** The rupee and paise parts of a money value, which a scene may say ("1 rupee 50 paise"). */
export function moneyParts(v: Q): number[] {
  const paise = R.mul(v, R.q(100));
  if (paise.d !== 1) return [];
  return [Math.floor(paise.n / 100), paise.n % 100];
}
