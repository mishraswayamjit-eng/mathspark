/**
 * Reading a lesson for the geometry board: where its first figure is, where its own working
 * starts, the numbers it states, and where it works out a value. Shared by ./fromLesson.ts
 * and ./fromLessonMore.ts. Client-safe.
 */

import type { FigureSpec } from '@/lib/figures/types';
import type { TeachBeat } from '@/lib/teach/types';
import { eq, type Q } from '../build/rational';
import { parseNumber } from './numbers';

/** The first figure the lesson draws, and where. */
export function firstFigure(beats: TeachBeat[]): { spec: FigureSpec; beat: number; op: number } | null {
  for (let b = 0; b < beats.length; b++) {
    const ops = beats[b].board ?? [];
    for (let i = 0; i < ops.length; i++) {
      const o = ops[i];
      if (o.op === 'figure') return { spec: o.spec, beat: b, op: i };
    }
  }
  return null;
}

/** Where the lesson's own working starts: its first line that is not the question, its first figure, or its first turn. */
export function workStarts(beats: TeachBeat[]): { beat: number; op: number } | null {
  for (let b = 0; b < beats.length; b++) {
    const ops = beats[b].board ?? [];
    for (let i = 0; i < ops.length; i++) {
      const o = ops[i];
      if (o.op === 'figure' || (o.op === 'write' && o.tone !== 'given') || o.op === 'clear') return { beat: b, op: i };
    }
    if (beats[b].ask) return { beat: b, op: ops.length };
  }
  return null;
}

/** All numbers in a piece of text, mixed numbers included ("98 1/4°" → 98.25). */
export function numbersOf(text: string): Q[] {
  const out: Q[] = [];
  const re = /\d[\d,]*(?:\.\d+)?(?:\s*[½¼¾]|\s+\d+\/\d+)?|[½¼¾]/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text)) !== null) {
    const v = parseNumber(m[0]);
    if (v) out.push(v);
  }
  return out;
}

/**
 * What a written line works out to: the number after its last "=", when nothing but a
 * unit follows it ("12 × 7 = 84", "Area = 84 sq. cm", "180° − 41° = 139°").
 */
export function resultOf(text: string): Q | null {
  const at = text.lastIndexOf('=');
  if (at < 0) return null;
  const m = /^\s*(\d[\d,]*(?:\.\d+)?(?:\s*[½¼¾]|\s+\d+\/\d+)?)\s*(°|degrees?|sq\.?\s*(?:mm|cm|m|km)|(?:mm|cm|m|km)²?|square \w+)?\s*\.?\s*$/i.exec(text.slice(at + 1));
  return m ? parseNumber(m[1]) : null;
}

/** The first beat, from `from` on, where the lesson works out this value (not where it states the question). */
export function beatReaching(beats: TeachBeat[], from: number, value: Q): number {
  for (let b = Math.max(0, from); b < beats.length; b++) {
    for (const o of beats[b].board ?? []) {
      if (o.op !== 'write' || o.tone === 'given') continue;
      const r = resultOf(o.text);
      if (r !== null && eq(r, value)) return b;
    }
  }
  return -1;
}
