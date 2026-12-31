/**
 * Reading a lesson for the bar board: its maths lines, its story, where a scene starts and
 * what the child has heard before it. Shared by the board's lesson adapters (fromLesson.ts and
 * fromLessonMore.ts). Pure, client-safe.
 */

import type { Q } from '../build/rational';
import type { TeachBeat } from '@/lib/teach/types';
import { numbersOf, ratOf } from './arith';
import type { BarScene } from './types';

// ── Reading the lesson ───────────────────────────────────────────────────────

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
    const text = op.text
      .replace(/(\d),(\d{3})\b/g, '$1$2')
      .replace(/(\d),(\d{3})\b/g, '$1$2')
      .replace(/−|–/g, '−')
      .replace(/\s+/g, ' ')
      .trim();
    out.push({ beat, op: i, text });
  }));
  return out;
}

export const N = '(\\d+(?:\\.\\d+)?)';
export const re = (s: string) => new RegExp('^' + s.replace(/ /g, '\\s*') + '$');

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
  return parts.join(' \n ');
}

/** Where the scene starts: the first bar picture after the last earlier maths line, else the line itself. */
export function startFor(beats: TeachBeat[], lines: Line[], line: Line): { beat: number; op: number } {
  const before = lines.filter((l) => l.beat < line.beat || (l.beat === line.beat && l.op < line.op));
  const last = before.length > 0 ? before[before.length - 1].beat : -1;
  if (before.some((l) => l.beat === line.beat)) return { beat: line.beat, op: line.op };
  for (let i = last + 1; i < line.beat; i++) {
    if ((beats[i].board ?? []).some((op) => op.op === 'figure' && op.spec.kind === 'barModel')) return { beat: i, op: 0 };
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

/** Bar names from the lesson's own picture, when it draws these two bars. Short enough for a phone. */
export function barNames(beats: TeachBeat[], upto: number, counts: [number, number]): [string, string] | null {
  for (const b of beats.slice(0, upto + 1)) {
    for (const op of b.board ?? []) {
      if (op.op !== 'figure' || op.spec.kind !== 'barModel') continue;
      const bars = op.spec.bars;
      if (bars.length !== 2) continue;
      if (bars[0].segments.length !== counts[0] || bars[1].segments.length !== counts[1]) continue;
      const names = bars.map((x) => shortName(x.label ?? ''));
      if (names[0] && names[1] && names[0] !== names[1]) return [names[0], names[1]];
    }
  }
  return null;
}

export function shortName(label: string): string | null {
  const t = label.replace(/[^A-Za-z ']/g, ' ').replace(/\s+/g, ' ').trim();
  if (!t) return null;
  const pick = t.length <= 8 ? t : t.split(' ')[0];
  if (pick.length < 2 || pick.length > 8) return null;
  return pick.charAt(0).toUpperCase() + pick.slice(1);
}

export function moneyIn(text: string): boolean {
  return /₹|\bRs\.?|rupee/i.test(text);
}

export interface Match {
  scene: BarScene | null;
  /** The maths line the scene starts from. */
  line: Line;
  /** The line where the lesson writes what the scene worked out (for a hand-back). */
  reached: Line;
  /** What the scene rings. */
  value: Q;
  /** Where the scene starts, when not where startFor puts it (a picture drawn in the question's own beat). */
  start?: { beat: number; op: number };
}

export type Recipe = (beats: TeachBeat[], lines: Line[], id: string, keyed: string) => Match[];

