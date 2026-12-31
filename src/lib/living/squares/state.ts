/**
 * The square and root board after any move: pure, like the factor board's state, so the
 * board can be drawn at any point (back a step, after a pause) and the checks can walk it.
 * Client-safe.
 */

import type { Cursor } from '../scene';
import type { GrowPiece, SquareFrame, SquareNote, SquareScene, Verdict } from './types';

export interface PictureState {
  fill: number;
  count?: string;
  cut: boolean;
  labels: Record<number, string>;
  whole?: string;
  trimmed: boolean;
  total?: string;
  marks: string[];
  pinned: boolean;
  hop?: { to: string; label: string };
  landed: boolean;
  pieces: GrowPiece[];
  lifted: boolean;
  split: boolean;
  verdicts: Record<number, Verdict>;
  side?: string;
  last: boolean;
  digits: number[];
  layers: number;
}

export interface SquareBoardState {
  /** The line being played. */
  current: number;
  /** The large picture, and the faded thin strip above it (a fence that was large). */
  main: string | null;
  strip: string | null;
  /** The options row, once shown: it stays as a band along the top. */
  band: string | null;
  /** Every picture shown so far (in the order first shown), with what has happened to it. */
  shown: string[];
  pics: Record<string, PictureState>;
  /** For each row line reached, the tokens showing. */
  visible: Map<number, Set<string>>;
  /** Working notes on the board, not yet used up, with the line each sits on. */
  notes: Map<string, { line: number; note: SquareNote }>;
  ringRows: Set<number>;
  ticks: Set<number>;
  /** Lit while the current phrase is said. */
  lifts: Set<string>;
}

export function emptyPicture(): PictureState {
  return {
    fill: 0, cut: false, labels: {}, trimmed: false, marks: [], pinned: false, landed: false,
    pieces: [], lifted: false, split: false, verdicts: {}, last: false, digits: [], layers: 0,
  };
}

export function emptyBoard(): SquareBoardState {
  return {
    current: 0, main: null, strip: null, band: null, shown: [], pics: {}, visible: new Map(), notes: new Map(),
    ringRows: new Set(), ticks: new Set(), lifts: new Set(),
  };
}

function pic(state: SquareBoardState, id: string): PictureState {
  if (!state.pics[id]) state.pics[id] = emptyPicture();
  return state.pics[id];
}

/** Play one frame of line `l` onto the board (mutates `state`). `kinds` tells which pictures are fences. */
export function applyFrame(state: SquareBoardState, scene: SquareScene, l: number, frame: SquareFrame): void {
  const fenceIds = new Set(scene.pictures.filter((p) => p.kind === 'fence').map((p) => p.id));
  const optionIds = new Set(scene.pictures.filter((p) => p.kind === 'options').map((p) => p.id));
  for (const op of frame.stage ?? []) {
    const p = pic(state, op.picture);
    switch (op.op) {
      case 'show':
        if (!state.shown.includes(op.picture)) state.shown.push(op.picture);
        if (optionIds.has(op.picture)) {
          state.band = op.picture;
          break;
        }
        if (state.main && state.main !== op.picture && fenceIds.has(state.main)) state.strip = state.main;
        if (state.strip === op.picture) state.strip = null;
        state.main = op.picture;
        break;
      case 'fill': p.fill = op.rows; break;
      case 'count': p.count = op.text; break;
      case 'cut': p.cut = true; break;
      case 'label': p.labels[op.part] = op.text; break;
      case 'whole': p.whole = op.text; break;
      case 'trim': p.trimmed = true; break;
      case 'total': p.total = op.text; break;
      case 'mark': if (!p.marks.includes(op.mark)) p.marks.push(op.mark); break;
      case 'pin': p.pinned = true; break;
      case 'hop': p.hop = { to: op.to, label: op.label }; break;
      case 'land': p.landed = true; break;
      case 'grow': if (!p.pieces.includes(op.piece)) p.pieces.push(op.piece); break;
      case 'lift': p.lifted = true; break;
      case 'split': p.split = true; break;
      case 'verdict': p.verdicts[op.option] = op.as; break;
      case 'side': p.side = op.text; break;
      case 'last': p.last = true; break;
      case 'digit': if (!p.digits.includes(op.row)) p.digits.push(op.row); break;
      case 'layer': p.layers = Math.max(p.layers, op.layer); break;
    }
  }
  for (const note of frame.notes ?? []) state.notes.set(note.id, { line: l, note });
  for (const sources of Object.values(frame.from ?? {})) {
    for (const s of sources) if (s.startsWith('note:')) state.notes.delete(s.slice(5));
  }
  for (const id of frame.show ?? []) state.visible.get(l)?.add(id);
  if (frame.ringRow) state.ringRows.add(l);
  if (frame.tick) state.ticks.add(l);
}

export function squareBoardAt(scene: SquareScene, cursor: Cursor): SquareBoardState {
  const state = emptyBoard();
  state.current = cursor.line;
  for (let l = 0; l <= cursor.line && l < scene.lines.length; l++) {
    const line = scene.lines[l];
    if (line.tokens) state.visible.set(l, new Set());
    const last = l < cursor.line ? line.frames.length - 1 : Math.min(cursor.frame, line.frames.length - 1);
    for (let f = 0; f <= last; f++) {
      const frame = line.frames[f];
      applyFrame(state, scene, l, frame);
      if (l === cursor.line && f === last) state.lifts = new Set(frame.lift ?? []);
    }
  }
  return state;
}
