/**
 * The strip and sieve boards after any move: pure, like rowsState.ts, so the board can be
 * drawn at any point (back a step, after a pause) and the checks can walk it.
 * Client-safe.
 */

import type { Cursor } from '../scene';
import type { DivScene, SieveRule } from './divTypes';

export interface DivBoardState {
  /** The line being played. */
  current: number;
  /** For each written row reached, the tokens showing. */
  visible: Map<number, Set<string>>;
  ringRows: Set<number>;
  ticks: Set<number>;
  /** Lit while the current phrase is said. */
  lifts: Set<string>;
  // strip
  dots: Set<string>;
  meet: boolean;
  points: Set<string>;
  hops: Set<string>;
  out: Set<string>;
  but: Set<string>;
  // sieve
  grids: Set<number>;
  /** Crossed cells, with the rule that crossed them. */
  crossed: Map<string, SieveRule>;
  kept: Set<string>;
  spawned: Set<string>;
}

export function divBoardAt(scene: DivScene, cursor: Cursor): DivBoardState {
  const state: DivBoardState = {
    current: cursor.line,
    visible: new Map(),
    ringRows: new Set(),
    ticks: new Set(),
    lifts: new Set(),
    dots: new Set(),
    meet: false,
    points: new Set(),
    hops: new Set(),
    out: new Set(),
    but: new Set(),
    grids: new Set(),
    crossed: new Map(),
    kept: new Set(),
    spawned: new Set(),
  };
  for (let l = 0; l <= cursor.line && l < scene.lines.length; l++) {
    const line = scene.lines[l];
    if (line.tokens) state.visible.set(l, new Set());
    const last = l < cursor.line ? line.frames.length - 1 : Math.min(cursor.frame, line.frames.length - 1);
    for (let f = 0; f <= last; f++) {
      const frame = line.frames[f];
      for (const id of frame.show ?? []) state.visible.get(l)?.add(id);
      if (frame.ringRow) state.ringRows.add(l);
      if (frame.tick) state.ticks.add(l);
      for (const id of frame.dots ?? []) state.dots.add(id);
      if (frame.meet) state.meet = true;
      for (const id of frame.points ?? []) state.points.add(id);
      for (const id of frame.hops ?? []) state.hops.add(id);
      for (const id of frame.out ?? []) state.out.add(id);
      for (const id of frame.but ?? []) state.but.add(id);
      if (frame.grid !== undefined) state.grids.add(frame.grid);
      if (frame.cross) for (const id of frame.cross.cells) state.crossed.set(id, frame.cross.rule);
      for (const id of frame.keep ?? []) state.kept.add(id);
      // A clue can cross a ringed cell (a prime that leaves the wrong remainder): its ring goes.
      if (frame.cross) for (const id of frame.cross.cells) state.kept.delete(id);
      for (const id of frame.spawn ?? []) state.spawned.add(id);
      if (l === cursor.line && f === last) state.lifts = new Set(frame.lift ?? []);
    }
  }
  return state;
}
