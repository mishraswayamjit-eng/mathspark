/**
 * Small shared pieces for the digit-test generators (digitBuild.ts, digitSolve.ts,
 * digitPairs.ts): number words, lists said aloud, and row tokens. Pure; client-safe.
 */

import type { RowToken } from './types';
import type { DigitRow } from './digitTypes';

export class Refuse extends Error {}

export function refuse(why: string): never {
  throw new Refuse(why);
}

export const WORD = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];

export function hash(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return Math.abs(h);
}

/** "7", "2 and 3", "2, 3 and 5". */
export function listOf(parts: Array<string | number>): string {
  const p = parts.map(String);
  if (p.length <= 1) return p.join('');
  return p.slice(0, -1).join(', ') + ' and ' + p[p.length - 1];
}

export function ordinal(k: number): string {
  return k === 1 ? '1st' : k === 2 ? '2nd' : k === 3 ? '3rd' : k + 'th';
}

/** "9 and 4 more" (one lot), "3 times 7, and 2 more". */
export function lotsAndMore(k: number, q: number, r: number): string {
  if (r === 0) return `${k} times ${q}`;
  return q === 1 ? `${k} and ${r} more` : `${k} times ${q}, and ${r} more`;
}

export function tok(id: string, text: string | number, role: RowToken['role']): RowToken {
  return { id, text: String(text), role };
}

export function row(id: string, kind: DigitRow['kind'], of: string, by: number, tokens: RowToken[], extra: Partial<DigitRow> = {}): DigitRow {
  return { id, kind, of, by, ...extra, tokens, text: tokens.map((t) => t.text).join(' ') };
}

/** "a + b + c = s" tokens for digits, each from its tile; the total is 'S'. */
export function sumTokens(values: number[], prefix = 'd'): RowToken[] {
  const out: RowToken[] = [];
  values.forEach((v, i) => {
    if (i > 0) out.push(tok('p' + i, '+', 'op'));
    out.push(tok(prefix + i, v, 'num'));
  });
  out.push(tok('eq', '=', 'op'), tok('S', values.reduce((t, v) => t + v, 0), 'num'));
  return out;
}

/** "S = k × q + r" tokens, the S from `sFrom`. */
export function factTokens(s: number, k: number): RowToken[] {
  const q = Math.floor(s / k);
  const r = s % k;
  const out = [tok('S', s, 'num'), tok('eq', '=', 'op'), tok('k', k, 'num'), tok('x', '×', 'op'), tok('q', q, 'num')];
  if (r > 0) out.push(tok('pl', '+', 'op'), tok('r', r, 'num'));
  return out;
}
