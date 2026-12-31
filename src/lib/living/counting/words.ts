/**
 * Small shared pieces for the counting board's generators: refusing, number words, lists
 * said aloud, and row tokens. (The factor board has its own copies of a few of these in
 * factors/digitWords.ts; they are small, so the counting board keeps its own rather than
 * reach into another board.) Pure; client-safe.
 */

import type { CountRow, CountRowKind, CountToken } from './types';

export class Refuse extends Error {}

export function refuse(why: string): never {
  throw new Refuse(why);
}

export const WORD = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];

/** A small number as a word ("four"), a larger one as digits. */
export function word(n: number): string {
  return n >= 0 && n < WORD.length ? WORD[n] : String(n);
}

/** The same, with a capital letter, to start a sentence. */
export function Word(n: number): string {
  return cap(word(n));
}

export function cap(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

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
  const tens = k % 100;
  if (tens >= 11 && tens <= 13) return k + 'th';
  const u = k % 10;
  return k + (u === 1 ? 'st' : u === 2 ? 'nd' : u === 3 ? 'rd' : 'th');
}

export function tok(id: string, text: string | number, role: CountToken['role']): CountToken {
  return { id, text: String(text), role };
}

export function row(id: string, kind: CountRowKind, tokens: CountToken[], pair = false): CountRow {
  const r: CountRow = { id, kind, tokens, text: tokens.map((t) => t.text).join(' ') };
  if (pair) r.pair = true;
  return r;
}

/** "a op b = c" tokens: ids a, op, b, eq, v. */
export function binary(a: number, op: string, b: number, v: number): CountToken[] {
  return [tok('a', a, 'num'), tok('op', op, 'op'), tok('b', b, 'num'), tok('eq', '=', 'op'), tok('v', v, 'num')];
}

/**
 * The choices for a turn, the right one first, rotated by the question id so the right one is
 * not always in the same place. Null when two choices would be the same.
 */
export function rotated(id: string, salt: string, right: string, others: string[]): { choices: string[]; answer: number } | null {
  const all = [right, ...others];
  if (new Set(all).size !== all.length) return null;
  const shift = hash(id + ':' + salt) % all.length;
  const choices = all.map((_, i) => all[(i + shift) % all.length]);
  return { choices, answer: choices.indexOf(right) };
}
