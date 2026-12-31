/**
 * Reading a lesson (written and checked offline, src/data/teach/scripts.json) for the ratio
 * table and the unit ladder: its maths lines, its story, where a scene should start, and
 * which numbers the child has already met.
 *
 * COPIED (lead's ruling 8, 29 Dec 2026) from the private helpers of the bar board's adapter
 * (src/lib/living/bar/fromLesson.ts): mathsLines, storyText, startFor, givensBefore, moneyIn,
 * N, re. Lift them into one shared module in the next clean-up pass (the bar tests guard the
 * move). Differences from the bar copies: startFor also accepts a table figure; and
 * questionText, numberWord and nounAfter are new.
 *
 * Nothing here grades, scores or saves, and nothing calls a model. Client-safe.
 */

import type { TeachBeat } from '@/lib/teach/types';
import { numbersOf, ratOf } from '../bar/arith';
import type { Q } from '../build/rational';

export interface Line {
  beat: number;
  op: number;
  text: string;
}

/** The lesson's maths lines (not label lines), tidied: no thousands commas, one space around signs. */
export function mathsLines(beats: TeachBeat[]): Line[] {
  const out: Line[] = [];
  beats.forEach((b, beat) => (b.board ?? []).forEach((op, i) => {
    if (op.op !== 'write' || op.label) return;
    out.push({ beat, op: i, text: tidy(op.text) });
  }));
  return out;
}

/** The lesson's label lines, tidied the same way. */
export function labelLines(beats: TeachBeat[]): Line[] {
  const out: Line[] = [];
  beats.forEach((b, beat) => (b.board ?? []).forEach((op, i) => {
    if (op.op !== 'write' || !op.label) return;
    out.push({ beat, op: i, text: tidy(op.text) });
  }));
  return out;
}

export function tidy(text: string): string {
  return text
    .replace(/(\d),(\d{3})\b/g, '$1$2')
    .replace(/(\d),(\d{3})\b/g, '$1$2')
    .replace(/−|–/g, '−')
    .replace(/\s+/g, ' ')
    .trim();
}

export const N = '(\\d+(?:\\.\\d+)?)';
export const re = (s: string) => new RegExp('^' + s.replace(/ /g, '\\s*') + '$');
/** A number as a pattern that matches only itself: "1.50" → "1\.50". */
export const lit = (s: string) => s.replace(/\./g, '\\.');

export function q(text: string): Q {
  return ratOf(text) as Q;
}

/** Every word the lesson says or writes before `upto` (its story). */
export function storyText(beats: TeachBeat[], upto: number): string {
  const parts: string[] = [];
  for (const b of beats.slice(0, upto)) {
    parts.push(b.say);
    for (const op of b.board ?? []) if (op.op === 'write') parts.push(op.text);
  }
  return tidy(parts.join(' \n '));
}

/**
 * The question as the lesson tells it: the first beat's words and every line it writes in the
 * 'given' tone. This is what "in the question" means for these boards (a board is handed the
 * lesson, not the question).
 */
export function questionText(beats: TeachBeat[]): string {
  const parts: string[] = [beats[0]?.say ?? ''];
  beats.forEach((b) => (b.board ?? []).forEach((op) => {
    if (op.op === 'write' && op.tone === 'given') parts.push(op.text);
  }));
  for (const op of beats[0]?.board ?? []) if (op.op === 'write' && op.tone !== 'given') parts.push(op.text);
  return tidy(parts.join(' \n '));
}

/**
 * Where the scene starts: the first table or bar picture after the last earlier maths line,
 * else the line itself.
 */
export function startFor(beats: TeachBeat[], lines: Line[], line: Line): { beat: number; op: number } {
  const before = lines.filter((l) => l.beat < line.beat || (l.beat === line.beat && l.op < line.op));
  const last = before.length > 0 ? before[before.length - 1].beat : -1;
  if (before.some((l) => l.beat === line.beat)) return { beat: line.beat, op: line.op };
  for (let i = last + 1; i < line.beat; i++) {
    if ((beats[i].board ?? []).some((op) => op.op === 'figure' && (op.spec.kind === 'barModel' || op.spec.kind === 'table'))) return { beat: i, op: 0 };
  }
  return { beat: line.beat, op: line.op };
}

/** Numbers the child has heard or seen before the scene starts. */
export function givensBefore(beats: TeachBeat[], start: { beat: number; op: number }): number[] {
  const nums = new Set<number>(numbersOf(storyText(beats, start.beat)));
  (beats[start.beat]?.board ?? []).forEach((op, i) => {
    if (i < start.op && op.op === 'write') numbersOf(op.text).forEach((n) => nums.add(n));
  });
  return Array.from(nums);
}

export function moneyIn(text: string): boolean {
  return /₹|\bRs\.?|rupee/i.test(text);
}

const NUMBER_WORDS: Record<string, number> = {
  one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
  eleven: 11, twelve: 12, fifteen: 15, twenty: 20, a: 1, an: 1,
};

/** "five" → 5, "12" → 12, else null. */
export function numberWord(w: string): number | null {
  if (/^\d+(\.\d+)?$/.test(w)) return Number(w);
  const v = NUMBER_WORDS[w.toLowerCase()];
  return v === undefined ? null : v;
}

/** Does this text mention the number on its own ("12", not "120" or "1.2")? */
export function mentions(text: string, n: string): boolean {
  return new RegExp(`(^|[^\\d.,])${lit(n)}(?![\\d]|\\.\\d)`).test(text);
}

/**
 * The noun after a number in a piece of text: "12 buckets" → "buckets", "₹504" → "rupees",
 * "3 dozen mangoes" → { noun: "mangoes", group: "dozen" }, "20 more days" → "days". Null when
 * the number is not there. The first place the number appears wins (see nounsAfter for all).
 */
export function nounAfter(text: string, n: string): { noun: string; group?: string } | null {
  return nounsAfter(text, n)[0] ?? null;
}

/** The noun after each place the number appears, in order. */
export function nounsAfter(text: string, n: string): Array<{ noun: string; group?: string }> {
  const out: Array<{ noun: string; group?: string }> = [];
  const r = new RegExp(`(₹ ?|\\bRs\\.? ?)?(?<![\\d,])(?<!\\d\\.)${lit(n)}(?![\\d]|\\.\\d) ?(dozens?|gross)? ?(?:of )?(?:more |extra )?([A-Za-z]+)?`, 'gi');
  let m: RegExpExecArray | null;
  while ((m = r.exec(text)) !== null) {
    if (m[0].length === 0) { r.lastIndex++; continue; }
    if (m[1]) out.push({ noun: 'rupees' });
    else if (m[3]) out.push(m[2] ? { noun: m[3].toLowerCase(), group: m[2].toLowerCase().replace(/s$/, '') } : { noun: m[3].toLowerCase() });
  }
  return out;
}
