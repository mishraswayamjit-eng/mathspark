/**
 * The prime-rows board after any move: pure, like state.ts for the trees, so the board can
 * be drawn at any point (back a step, after a pause) and the checks can walk it.
 * Client-safe.
 */

import type { Cursor } from '../scene';
import type { RowNote } from './types';
import type { RowsScene } from './rowsTypes';

export interface RowsBoardState {
  /** The line being played. */
  current: number;
  /** Numbers whose labels are showing. */
  labels: Set<number>;
  snapped: Set<string>;
  picked: Set<string>;
  /** For each row line reached, the tokens showing. */
  visible: Map<number, Set<string>>;
  /** Working notes on the board, not yet used up, with the line each sits on. */
  notes: Map<string, { line: number; note: RowNote }>;
  ringRows: Set<number>;
  ticks: Set<number>;
  /** Lit while the current phrase is said. */
  lifts: Set<string>;
}

export function rowsBoardAt(scene: RowsScene, cursor: Cursor): RowsBoardState {
  const state: RowsBoardState = {
    current: cursor.line,
    labels: new Set(),
    snapped: new Set(),
    picked: new Set(),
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
      for (const i of frame.numbers ?? []) state.labels.add(i);
      for (const id of frame.snap ?? []) state.snapped.add(id);
      for (const id of frame.pick ?? []) state.picked.add(id);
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
