/**
 * The sequence strip after any move: pure, like factors/state.ts, so the board can be
 * drawn at any point (back a step, after a pause) and the checks can walk it.
 * Client-safe.
 */

import type { Cursor } from '../scene';
import type { SequenceScene } from './types';

export interface SequenceBoardState {
  /** The line being played. */
  current: number;
  boxes: Set<string>;
  /** Boxes whose number is known now (given, or filled). */
  known: Set<string>;
  tags: Set<string>;
  arcs: Set<string>;
  chips: Set<string>;
  run: boolean;
  /** The long arc's label: "? jumps", "11 jumps of +4", then "+44". */
  runLabel: 'none' | 'count' | 'total';
  pairs: Set<string>;
  faint: boolean;
  struck: string | null;
  fix: { box: string; text: string } | null;
  /** For each row line reached, the tokens showing. */
  visible: Map<number, Set<string>>;
  ringBoxes: Set<string>;
  ringRows: Set<number>;
  ticks: Set<number>;
  /** Lit while the current phrase is said. */
  lifts: Set<string>;
}

export function sequenceBoardAt(scene: SequenceScene, cursor: Cursor): SequenceBoardState {
  const state: SequenceBoardState = {
    current: cursor.line,
    boxes: new Set(),
    known: new Set(scene.boxes.filter((b) => b.given).map((b) => b.id)),
    tags: new Set(),
    arcs: new Set(),
    chips: new Set(),
    run: false,
    runLabel: 'none',
    pairs: new Set(),
    faint: false,
    struck: null,
    fix: null,
    visible: new Map(),
    ringBoxes: new Set(),
    ringRows: new Set(),
    ticks: new Set(),
    lifts: new Set(),
  };
  for (let l = 0; l <= cursor.line && l < scene.lines.length; l++) {
    const line = scene.lines[l];
    const last = l < cursor.line ? line.frames.length - 1 : Math.min(cursor.frame, line.frames.length - 1);
    if (line.tokens && last >= 0) state.visible.set(l, new Set());
    for (let f = 0; f <= last; f++) {
      const frame = line.frames[f];
      for (const id of frame.boxes ?? []) state.boxes.add(id);
      for (const id of frame.tags ?? []) state.tags.add(id);
      for (const id of frame.arcs ?? []) state.arcs.add(id);
      for (const id of frame.chips ?? []) state.chips.add(id);
      if (frame.run) state.run = true;
      if (frame.runLabel) state.runLabel = frame.runLabel;
      for (const fl of frame.fill ?? []) state.known.add(fl.box);
      for (const id of frame.pairs ?? []) state.pairs.add(id);
      if (frame.faint) state.faint = true;
      if (frame.strike) state.struck = frame.strike;
      if (frame.fix) state.fix = { box: frame.fix.box, text: frame.fix.text };
      for (const id of frame.show ?? []) state.visible.get(l)?.add(id);
      for (const id of frame.ringBoxes ?? []) state.ringBoxes.add(id);
      if (frame.ringRow) state.ringRows.add(l);
      if (frame.tick) state.ticks.add(l);
      if (l === cursor.line && f === last) state.lifts = new Set(frame.lift ?? []);
    }
  }
  return state;
}
