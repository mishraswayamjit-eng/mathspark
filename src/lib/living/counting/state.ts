/**
 * The counting board after any move: pure, so the board can be drawn at any point (back a
 * step, after a pause) and the truth checks can walk it. Client-safe.
 */

import type { Cursor } from '../scene';
import type { CountScene } from './types';

export interface CountBoardState {
  /** The line being played. */
  current: number;
  /** Picture parts shown. */
  shown: Set<string>;
  rows: Set<string>;
  /** The jumps are drawn. */
  hops: boolean;
  /** Boxes whose choices have dropped in. */
  dropped: Set<string>;
  /** Boxes whose number of choices is written. */
  counted: Set<string>;
  /** The example path: box → the faint digit in it. */
  example: Map<string, number>;
  /** Greatest: box index → the digit placed in it. */
  placed: Map<number, number>;
  struck: Set<string>;
  /** Chips counted, with the number written under each (a list's latest count only). */
  tally: Map<string, number>;
  shaded: boolean;
  /** The fence-post card is up. */
  card: boolean;
  ringRows: Set<string>;
  ticks: Set<string>;
  /** Lit while the current phrase is said. */
  lit: Set<string>;
  /** Rows written by the current move. */
  fresh: Set<string>;
}

export function countBoardAt(scene: CountScene, cursor: Cursor): CountBoardState {
  const s: CountBoardState = {
    current: cursor.line,
    shown: new Set(),
    rows: new Set(),
    hops: false,
    dropped: new Set(),
    counted: new Set(),
    example: new Map(),
    placed: new Map(),
    struck: new Set(),
    tally: new Map(),
    shaded: false,
    card: false,
    ringRows: new Set(),
    ticks: new Set(),
    lit: new Set(),
    fresh: new Set(),
  };
  for (let l = 0; l <= cursor.line && l < scene.lines.length; l++) {
    const line = scene.lines[l];
    const last = l < cursor.line ? line.frames.length - 1 : Math.min(cursor.frame, line.frames.length - 1);
    for (let f = 0; f <= last; f++) {
      const fr = line.frames[f];
      for (const k of fr.show ?? []) s.shown.add(k);
      for (const r of fr.rows ?? []) s.rows.add(r);
      if (fr.hops) s.hops = true;
      for (const b of fr.drop ?? []) s.dropped.add(b);
      for (const b of fr.count ?? []) s.counted.add(b);
      if (fr.example) s.example.set(fr.example.slot, fr.example.digit);
      for (const p of fr.place ?? []) s.placed.set(p.box, p.digit);
      for (const c of fr.strike ?? []) s.struck.add(c);
      if (fr.tally) {
        // A new count replaces the old one in the lists it counts (the check counts both bands again).
        const lists = new Set(fr.tally.map((c) => c.split(':')[1]));
        Array.from(s.tally.keys()).forEach((c) => { if (lists.has(c.split(':')[1])) s.tally.delete(c); });
        fr.tally.forEach((c, i) => s.tally.set(c, i + 1));
      }
      if (fr.shade) s.shaded = true;
      if (fr.card !== undefined) s.card = fr.card;
      if (fr.ringRow) s.ringRows.add(fr.ringRow);
      if (fr.tick) s.ticks.add(fr.tick);
      if (l === cursor.line && f === last) {
        s.lit = new Set(fr.light ?? []);
        s.fresh = new Set(fr.rows ?? []);
      }
    }
  }
  return s;
}
