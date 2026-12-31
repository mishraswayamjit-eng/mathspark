/**
 * What the ledger board shows at a moment: every frame up to the cursor, added up. The view
 * draws this; the truth rules walk it frame by frame. Pure, client-safe.
 */

import type { Cursor } from '../scene';
import type { BarRow, ChipGeom, LayoutState } from './layout';
import type { LedgerFrame, LedgerScene } from './types';

export interface LedgerState {
  stage: 'solve' | 'check';
  note?: string;
  /** Bars drawn (outline and name). */
  shown: Set<string>;
  /** Items in their bars. */
  added: Set<string>;
  /** Bars whose totals are written. */
  totals: Set<string>;
  chips: Set<string>;
  drop: boolean;
  gap: boolean;
  cut: boolean;
  slide: boolean;
  card: boolean;
  /** Book entries written, in order. */
  book: string[];
  /** Highlighted in this frame only. */
  hl: Set<string>;
  ring: boolean;
  ticks: Set<string>;
  /** The per cent has started (its panel replaces the book in a column). */
  percentStarted: boolean;
  /** The column being worked on now. */
  active: 'out' | 'in' | 'work';
  /** The frame at the cursor, if any. */
  frame?: LedgerFrame;
}

/** The board at a cursor (frame −1: before anything is drawn). */
export function ledgerStateAt(scene: LedgerScene, cursor: Cursor): LedgerState {
  const st: LedgerState = {
    stage: 'solve', shown: new Set(), added: new Set(), totals: new Set(), chips: new Set(),
    drop: false, gap: false, cut: false, slide: false, card: false, book: [], hl: new Set(),
    ring: false, ticks: new Set(), percentStarted: false, active: 'out',
  };
  const itemBar = new Map<string, string>();
  for (const b of scene.bars) for (const it of b.items) itemBar.set(it.id, b.id);
  const entryCol = new Map(scene.book.map((e) => [e.id, e.col]));
  scene.lines.forEach((stage, l) => {
    if (l > cursor.line) return;
    stage.frames.forEach((f, i) => {
      if (l === cursor.line && i > cursor.frame) return;
      st.stage = stage.kind;
      if (f.note !== undefined) st.note = f.note;
      for (const id of f.show ?? []) st.shown.add(id);
      for (const id of f.add ?? []) {
        st.added.add(id);
        const bar = itemBar.get(id);
        if (bar) st.shown.add(bar);
      }
      for (const id of f.total ?? []) { st.totals.add(id); st.shown.add(id); }
      for (const id of f.chip ?? []) st.chips.add(id);
      if (f.drop) st.drop = true;
      if (f.gap) st.gap = true;
      if (f.cut) st.cut = true;
      if (f.slide) st.slide = true;
      if (f.card) st.card = true;
      for (const id of f.book ?? []) if (!st.book.includes(id)) st.book.push(id);
      if (f.ring) st.ring = true;
      if (f.tick) st.ticks.add(f.tick);
      if (scene.percent && stage.kind === 'solve' && l > 0) st.percentStarted = true;
      const last = (f.book ?? [])[(f.book ?? []).length - 1];
      if (last) st.active = (entryCol.get(last) ?? st.active) as LedgerState['active'];
      if (l === cursor.line && i === cursor.frame) {
        st.hl = new Set(f.hl ?? []);
        st.frame = f;
      }
    });
  });
  return st;
}

/** The board with every frame played. */
export function ledgerFinal(scene: LedgerScene): LedgerState {
  const line = scene.lines.length - 1;
  return ledgerStateAt(scene, { line, frame: scene.lines[line].frames.length - 1 });
}

/** The chips drawn on a bar row now: written by a frame, and their part already in its bar. */
export function chipsDrawn(st: LedgerState, row: BarRow): ChipGeom[] {
  return row.chips.filter((g) => st.chips.has(g.chip) && st.added.has(g.item));
}

/** What layout needs from a state. */
export function layoutState(scene: LedgerScene, st: LedgerState): LayoutState {
  return { book: st.book, percentStarted: st.percentStarted, hasNote: scene.lines.some((s) => s.frames.some((f) => f.note !== undefined)), active: st.active };
}

/** Every cursor of the scene, in order, with the empty board first. */
export function everyCursor(scene: LedgerScene): Cursor[] {
  const out: Cursor[] = [{ line: 0, frame: -1 }];
  scene.lines.forEach((s, l) => s.frames.forEach((_, f) => out.push({ line: l, frame: f })));
  return out;
}
