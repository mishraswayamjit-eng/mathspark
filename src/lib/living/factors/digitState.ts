/**
 * The digit-test board after any move: pure, like state.ts's factorBoardAt, so the board
 * can be drawn at any point (back a step, after a pause) and the checks can walk it.
 * Client-safe.
 */

import type { Cursor } from '../scene';
import type { DigitScene } from './digitTypes';

export interface DigitBoardState {
  /** The line being played. */
  current: number;
  numbers: Set<string>;
  rows: Set<string>;
  /** Numbers whose tiles are coloured by place (the test for 11). */
  places: Set<string>;
  /** Each number's verdict so far: true = it passes (ringed), false = it doesn't (faded). */
  verdicts: Map<string, boolean>;
  /** Patterns whose stars hold the digit found. */
  filled: Map<string, number>;
  /** solve: hidden digits shown in their tiles, keyed '<number>:<letter>'. */
  set: Map<string, number>;
  /** solve: row tokens crossed off ('r:<row>:<token>'). */
  strikes: Set<string>;
  ringRows: Set<string>;
  ticks: Set<string>;
  /** Lit while the current phrase is said. */
  lifts: Set<string>;
}

export function digitBoardAt(scene: DigitScene, cursor: Cursor): DigitBoardState {
  const state: DigitBoardState = {
    current: cursor.line,
    numbers: new Set(),
    rows: new Set(),
    places: new Set(),
    verdicts: new Map(),
    filled: new Map(),
    set: new Map(),
    strikes: new Set(),
    ringRows: new Set(),
    ticks: new Set(),
    lifts: new Set(),
  };
  for (let l = 0; l <= cursor.line && l < scene.lines.length; l++) {
    const line = scene.lines[l];
    const last = l < cursor.line ? line.frames.length - 1 : Math.min(cursor.frame, line.frames.length - 1);
    for (let f = 0; f <= last; f++) {
      const frame = line.frames[f];
      for (const id of frame.numbers ?? []) state.numbers.add(id);
      if (frame.places) state.places.add(frame.places);
      for (const id of frame.rows ?? []) state.rows.add(id);
      if (frame.verdict) state.verdicts.set(frame.verdict.of, frame.verdict.pass);
      if (frame.fill) state.filled.set(frame.fill.of, frame.fill.digit);
      if (frame.set) state.set.set(`${frame.set.of}:${frame.set.hole}`, frame.set.digit);
      if (frame.strike) state.strikes.add(frame.strike);
      if (frame.ringRow) state.ringRows.add(frame.ringRow);
      if (frame.tick) state.ticks.add(frame.tick);
      if (l === cursor.line && f === last) state.lifts = new Set(frame.lift ?? []);
    }
  }
  return state;
}
