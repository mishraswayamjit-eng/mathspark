/**
 * The geometry board after a move: what the stage shows and which tokens of the working are
 * written. Used by the truth rules (./checks.ts) and by the view
 * (src/components/living/geometry/GeometryBoard.tsx), so both always agree. Client-safe.
 */

import type { Cursor } from '../scene';
import type { GeoFrame, GeoScene, Measure, StageItem } from './types';

export interface GeoState {
  /** The line being worked on. */
  line: number;
  /** Items and measures on show. */
  shown: Set<string>;
  /** Mystery or hidden measures that have their value, with the token it flew from. */
  revealed: Map<string, string>;
  /** Grid → how many rows of squares are in. */
  rows: Map<string, number>;
  /** Grids coloured by columns. */
  columns: Set<string>;
  /** Walker → edges walked, in order. */
  walked: Map<string, number[]>;
  /** Pieces turned over. */
  turned: Set<string>;
  /** Corners torn off and laid on the protractor. */
  torn: Set<string>;
  /** Protractors filled by the check. */
  filled: Set<string>;
  /** Hinged sides that have swung to where they end. */
  swung: Set<string>;
  /** Segments marked into their equal parts (the circle stage). */
  cut: Set<string>;
  /** Lit while this phrase is said. */
  lights: Set<string>;
  /** Per line, the tokens written. */
  tokens: Set<string>[];
  rings: Set<number>;
  ticks: Set<number>;
}

/** The board after the frame at `cursor` has played (frame −1: before the line's first move). */
export function geoStateAt(scene: GeoScene, cursor: Cursor): GeoState {
  const s: GeoState = {
    line: cursor.line,
    shown: new Set(),
    revealed: new Map(),
    rows: new Map(),
    columns: new Set(),
    walked: new Map(),
    turned: new Set(),
    torn: new Set(),
    filled: new Set(),
    swung: new Set(),
    cut: new Set(),
    lights: new Set(),
    tokens: [],
    rings: new Set(),
    ticks: new Set(),
  };
  for (let l = 0; l <= cursor.line && l < scene.lines.length; l++) {
    s.tokens[l] = new Set();
    const frames = scene.lines[l].frames;
    const last = l < cursor.line ? frames.length - 1 : Math.min(cursor.frame, frames.length - 1);
    for (let f = 0; f <= last; f++) {
      applyFrame(scene, s, frames[f], l);
      if (l === cursor.line && f === last) {
        s.lights = new Set((frames[f].stage ?? []).flatMap((op) => (op.op === 'light' ? op.ids : [])));
      }
    }
  }
  return s;
}

function applyFrame(scene: GeoScene, s: GeoState, frame: GeoFrame, line: number): void {
  for (const op of frame.stage ?? []) {
    switch (op.op) {
      case 'show': op.ids.forEach((id) => s.shown.add(id)); break;
      case 'light': break;
      case 'sweep': {
        // The protractor appears with its label (90°, 180°, 360°).
        s.shown.add(op.meter);
        const meter = scene.stage.items.find((i) => i.id === op.meter);
        if (meter && meter.kind === 'meter') s.shown.add(meter.measure);
        break;
      }
      case 'rows': s.rows.set(op.grid, Math.max(s.rows.get(op.grid) ?? 0, op.upTo)); s.shown.add(op.grid); break;
      case 'columns': s.columns.add(op.grid); break;
      case 'walk': {
        const done = s.walked.get(op.walker) ?? [];
        s.walked.set(op.walker, [...done, ...op.edges]);
        s.shown.add(op.walker);
        break;
      }
      case 'turn': op.ids.forEach((id) => s.turned.add(id)); break;
      case 'tear': op.ids.forEach((id) => s.torn.add(id)); break;
      case 'reveal': s.revealed.set(op.measure, op.from); s.shown.add(op.measure); break;
      case 'fill': s.filled.add(op.meter); break;
      case 'swing': op.ids.forEach((id) => s.swung.add(id)); break;
      case 'unroll': s.shown.add(op.seg); break;
      case 'cut': s.cut.add(op.seg); break;
    }
  }
  for (const id of frame.show ?? []) s.tokens[line].add(id);
  if (frame.ring) s.rings.add(line);
  if (frame.tick) s.ticks.add(line);
}

/** A measure's label is drawn with its value (not "?"). */
export function measureKnown(m: Measure, s: GeoState): boolean {
  return s.shown.has(m.id) && (!m.unknown || s.revealed.has(m.id));
}

export function itemById(scene: GeoScene, id: string): StageItem | undefined {
  return scene.stage.items.find((i) => i.id === id);
}

export function measureById(scene: GeoScene, id: string): Measure | undefined {
  return scene.stage.measures.find((m) => m.id === id);
}

/** A polygon's points in pixels. */
export function toPx(scene: GeoScene, p: [number, number]): [number, number] {
  const { ox, oy, sx, sy } = scene.stage.map;
  return [ox + p[0] * sx, oy + p[1] * sy];
}
