/**
 * Shared pieces for the strip and sieve generators (stripBuild.ts, sieveBuild.ts): written
 * rows built from parts, and the words the narration uses. Pure and client-safe.
 */

import type { DivFrame, DivLine, DivLineKind, DivToken } from './divTypes';

/** One part of a row: a number (with where it comes from), a sign, or a word. */
export type Part =
  | { n: number; from?: string[]; pick?: boolean; id?: string }
  | { op: '+' | '−' | '×' | '÷' | '=' }
  | { label: string };

export const num = (n: number, from?: string | string[], id?: string): Part => ({ n, from: from === undefined ? undefined : Array.isArray(from) ? from : [from], id });
export const pick = (n: number, id?: string): Part => ({ n, pick: true, id });
export const op = (o: '+' | '−' | '×' | '÷' | '='): Part => ({ op: o });
export const label = (s: string): Part => ({ label: s });

/** A row's tokens and where its numbers come from. The last number is named 'v' unless given an id. */
export function rowOf(parts: Part[]): { tokens: DivToken[]; from: Record<string, string[]> } {
  const tokens: DivToken[] = [];
  const from: Record<string, string[]> = {};
  const nums = parts.filter((p) => 'n' in p).length;
  let k = 0;
  let seen = 0;
  for (const p of parts) {
    if ('n' in p) {
      seen++;
      const id = p.id ?? (seen === nums ? 'v' : 'n' + k);
      k++;
      const t: DivToken = { id, text: String(p.n), role: 'num' };
      if (p.pick) t.pick = true;
      tokens.push(t);
      if (p.from && p.from.length > 0) from[id] = p.from;
    } else if ('op' in p) {
      tokens.push({ id: 'o' + tokens.length, text: p.op, role: 'op' });
    } else {
      tokens.push({ id: 'w' + tokens.length, text: p.label, role: 'label' });
    }
  }
  return { tokens, from };
}

/** Lines of a scene, built in order. */
export class Lines {
  lines: DivLine[] = [];

  get length(): number {
    return this.lines.length;
  }

  /** A picture move line (no row). */
  pic(frames: DivFrame[]): number {
    this.lines.push({ kind: 'pic', frames });
    return this.lines.length - 1;
  }

  /** A written row shown all at once in one frame (with any picture move in that frame). */
  row(kind: Exclude<DivLineKind, 'pic'>, parts: Part[], frame: Omit<DivFrame, 'show' | 'from'>, group?: string): number {
    const { tokens, from } = rowOf(parts);
    const f: DivFrame = { ...frame, show: tokens.map((t) => t.id) };
    if (Object.keys(from).length > 0) f.from = from;
    if (kind === 'result') f.ringRow = true;
    if (kind === 'check') f.tick = true;
    const line: DivLine = { kind, text: tokens.map((t) => t.text).join(' '), tokens, frames: [f] };
    if (group) line.group = group;
    this.lines.push(line);
    return this.lines.length - 1;
  }
}

// ── Words ─────────────────────────────────────────────────────────────────────

const WORD = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];

export function count(k: number): string {
  return WORD[k] ?? String(k);
}

export function cap(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

export function listOf(parts: Array<string | number>, last = 'and'): string {
  const p = parts.map(String);
  if (p.length <= 1) return p.join('');
  return p.slice(0, -1).join(', ') + ` ${last} ` + p[p.length - 1];
}

/** Stable phrasing choice from the question id. */
export function hash(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return Math.abs(h);
}

/** Three different choices with the right one first, rotated by the id: the shown choices and the right index. */
export function choicesOf(right: string, others: string[], v: number): { choices: string[]; answer: number } {
  const all = [right, ...others.filter((o, i) => o !== right && others.indexOf(o) === i)].slice(0, 3);
  const shift = v % all.length;
  const choices = all.map((_, i) => all[(i + shift) % all.length]);
  return { choices, answer: choices.indexOf(right) };
}

export class Refuse extends Error {}

export function refuse(why: string): never {
  throw new Refuse(why);
}

export function gcd(a: number, b: number): number {
  let x = Math.abs(a);
  let y = Math.abs(b);
  while (y !== 0) [x, y] = [y, x % y];
  return x;
}

export function lcmOf(ns: number[]): number {
  return ns.reduce((a, b) => (a / gcd(a, b)) * b);
}

export function isPrime(n: number): boolean {
  if (!Number.isInteger(n) || n < 2) return false;
  for (let d = 2; d * d <= n; d++) if (n % d === 0) return false;
  return true;
}
