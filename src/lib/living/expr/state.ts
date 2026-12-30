/**
 * The expressions board after a cursor: what is showing, the notes, crossings-out,
 * lit tokens, ring and tick. Client-safe: no server imports.
 *
 * The equations board's `boardAt` (../flow.ts) reads only each line's token ids and
 * frames, which an expression scene has in exactly the same shape, so it is reused
 * as it is. (Proposed shared change: widen `boardAt` to a structural SceneLike type so
 * this cast is not needed.)
 */

import { allCursors, boardAt, type BoardState, type FlowScene } from '../flow';
import type { Cursor } from '../scene';
import type { ExprHop, ExprScene } from './types';

export function exprBoardAt(scene: ExprScene, cursor: Cursor): BoardState {
  return boardAt(scene as unknown as FlowScene, cursor);
}

export function exprCursors(scene: ExprScene): Cursor[] {
  return allCursors(scene as unknown as FlowScene);
}

/** The number-line strip (integer scenes) after a cursor: where the marker is, and the hops so far. */
export interface StripState {
  /** Where the marker is; null before it is put down. */
  at: number | null;
  /** Every hop made so far, oldest first, with the cursor of the frame that made it. */
  hops: Array<{ hop: ExprHop; line: number; frame: number }>;
  /** Gap scenes: the two ends pinned on the strip so far. */
  pins: number[];
}

/** Exact values as the scene writes them ("−6") as numbers for drawing. */
export function stripNumber(text: string): number {
  return Number(text.replace('−', '-'));
}

export function exprStripAt(scene: ExprScene, cursor: Cursor): StripState {
  const out: StripState = { at: null, hops: [], pins: [] };
  for (let l = 0; l <= cursor.line && l < scene.lines.length; l++) {
    const frames = scene.lines[l].frames;
    const last = l < cursor.line ? frames.length - 1 : Math.min(cursor.frame, frames.length - 1);
    for (let f = 0; f <= last; f++) {
      const frame = frames[f];
      if (frame.marker !== undefined) out.at = stripNumber(frame.marker);
      if (frame.pins) out.pins = frame.pins.map(stripNumber);
      if (frame.hop) {
        out.hops.push({ hop: frame.hop, line: l, frame: f });
        out.at = stripNumber(frame.hop.to);
      }
    }
  }
  return out;
}
