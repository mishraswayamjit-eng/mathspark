/**
 * Small shared pieces for the time board's scene builders: a child's turn with its choices in a
 * fixed order (chosen by the question id, so a scene is always the same), and ledger sums written
 * the one way the truth rules read them back.
 *
 * Nothing here grades, scores or saves, and nothing calls a model. Client-safe.
 */

import type { StepAsk } from '../types';
import type { TimeStage } from './types';

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h;
}

/**
 * A turn: the choice that works and a few that do not, in an order fixed by the question id.
 * Null when there are not at least two different choices.
 */
export function makeAsk(id: string, salt: string, prompt: string, right: string, wrong: string[], ifNot: string): StepAsk | undefined {
  const opts = [right];
  for (const w of wrong) if (w && opts.indexOf(w) === -1) opts.push(w);
  if (opts.length < 2) return undefined;
  const k = hash(id + '|' + salt) % opts.length;
  const choices = opts.slice(k).concat(opts.slice(0, k));
  return { prompt, choices, answer: choices.indexOf(right), ifNot };
}

/** "a + b + c = total", grouped four at a time when long: every line is a true sum. */
export function sumLines(terms: number[]): { lines: string[]; total: number } {
  if (terms.length === 0) return { lines: [], total: 0 };
  if (terms.length === 1) return { lines: [], total: terms[0] };
  const lines: string[] = [];
  let parts = terms.slice();
  while (parts.length > 4) {
    const head = parts.slice(0, 4);
    const s = head.reduce((a, b) => a + b, 0);
    lines.push(`${head.join(' + ')} = ${s}`);
    parts = [s, ...parts.slice(4)];
  }
  const total = parts.reduce((a, b) => a + b, 0);
  lines.push(`${parts.join(' + ')} = ${total}`);
  return { lines, total };
}

/** "27 = 3 × 7 + 6": whole weeks and the days left. */
export function weeksLine(n: number): { line: string; weeks: number; left: number } {
  const weeks = Math.floor(n / 7);
  const left = n % 7;
  return { line: `${n} = ${weeks} × 7 + ${left}`, weeks, left };
}

/** Words for small counts in spoken lines. */
export function plural(n: number, one: string, many: string): string {
  return `${n} ${n === 1 ? one : many}`;
}

/**
 * Tidy what is said: a sentence that ends on "p.m." or "a.m." takes no second full stop
 * ("We start at 9:30 p.m.", never "9:30 p.m.."). Applied to every frame and turn of a scene.
 */
export function tidyWords(stages: TimeStage[]): TimeStage[] {
  const fix = (t: string) => t.replace(/\.\.(?=\s|$)/g, '.');
  return stages.map((st) => ({
    ...st,
    frames: st.frames.map((f) => ({
      ...f,
      say: fix(f.say),
      ...(f.ask ? { ask: { ...f.ask, prompt: fix(f.ask.prompt), ifNot: fix(f.ask.ifNot) } } : {}),
    })),
  }));
}
