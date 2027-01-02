/**
 * What a lesson on screen tells Sparky (the chat's screen note, src/lib/sparkyContext.ts):
 * the line being said now, and the working already shown. Built only from the lesson's
 * own beats, which are written and checked offline (scripts/teach/validate.py) or built
 * by the Living Maths code: nothing new, nothing from a model.
 *
 * Pure: safe to import anywhere.
 */

import type { TeachBeat } from './types';
import { SCREEN_LINES_MAX } from '@/lib/screenLinesMax';

export interface TeachScreenLines {
  /** What the lesson is saying now ('' before it starts). */
  stepText: string;
  /**
   * The working already on the board, oldest first, at most SCREEN_LINES_MAX: the
   * lines written on the board up to now, or (a board with no written lines, such as
   * a Living Maths scene) what was said before the line now.
   */
  shownLines: string[];
}

/** The screen-note lines for a lesson at beat `index` (-1: not started). */
export function teachScreenLines(beats: readonly TeachBeat[], index: number): TeachScreenLines {
  if (index < 0 || beats.length === 0) return { stepText: '', shownLines: [] };
  const at = Math.min(index, beats.length - 1);
  const written: string[] = [];
  for (let i = 0; i <= at; i++) {
    const ops = beats[i].board;
    if (!ops) continue;
    for (const op of ops) {
      if (op.op === 'write' && op.text.trim()) written.push(op.text.trim());
    }
  }
  let shownLines = written;
  if (shownLines.length === 0) {
    shownLines = [];
    for (let i = 0; i < at; i++) if (beats[i].say.trim()) shownLines.push(beats[i].say.trim());
  }
  return { stepText: beats[at].say.trim(), shownLines: shownLines.slice(-SCREEN_LINES_MAX) };
}
