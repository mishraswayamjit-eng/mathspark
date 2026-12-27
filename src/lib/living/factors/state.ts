/**
 * The factor tree board after any move: pure, like flow.ts's boardAt, so the board
 * can be drawn at any point (back a step, after a pause) and the checks can walk it.
 * Client-safe.
 */

import type { Cursor } from '../scene';
import type { FactorScene, RowNote } from './types';

export interface FactorBoardState {
  /** The line being played. */
  current: number;
  grown: Set<string>;
  ringed: Set<string>;
  circles: boolean;
  placed: Set<string>;
  /** For each row line reached, the tokens showing. */
  visible: Map<number, Set<string>>;
  /** Working notes on the board, not yet used up, with the line each sits on. */
  notes: Map<string, { line: number; note: RowNote }>;
  ringRows: Set<number>;
  ticks: Set<number>;
  /** Lit while the current phrase is said. */
  lifts: Set<string>;
}

export function factorBoardAt(scene: FactorScene, cursor: Cursor): FactorBoardState {
  const state: FactorBoardState = {
    current: cursor.line,
    grown: new Set(),
    ringed: new Set(),
    circles: false,
    placed: new Set(),
    visible: new Map(),
    notes: new Map(),
    ringRows: new Set(),
    ticks: new Set(),
    lifts: new Set(),
  };
  for (let l = 0; l <= cursor.line && l < scene.lines.length; l++) {
    const line = scene.lines[l];
    if (line.tokens) state.visible.set(l, new Set());
    const last = l < cursor.line ? line.frames.length - 1 : Math.min(cursor.frame, line.frames.length - 1);
    for (let f = 0; f <= last; f++) {
      const frame = line.frames[f];
      for (const id of frame.grow ?? []) state.grown.add(id);
      for (const id of frame.ring ?? []) state.ringed.add(id);
      if (frame.circles) state.circles = true;
      for (const id of frame.place ?? []) state.placed.add(id);
      for (const note of frame.notes ?? []) state.notes.set(note.id, { line: l, note });
      for (const sources of Object.values(frame.from ?? {})) {
        for (const s of sources) if (s.startsWith('note:')) state.notes.delete(s.slice(5));
      }
      for (const id of frame.show ?? []) state.visible.get(l)?.add(id);
      if (frame.ringRow) state.ringRows.add(l);
      if (frame.tick) state.ticks.add(l);
      if (l === cursor.line && f === last) state.lifts = new Set(frame.lift ?? []);
    }
  }
  return state;
}
