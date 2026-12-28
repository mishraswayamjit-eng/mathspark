/**
 * The bar board after a move, and where everything sits on it. Both the view
 * (src/components/living/bar/BarBoard.tsx) and the truth rules (checks.ts) use these,
 * so what is checked is what is drawn. Pure, client-safe.
 */

import * as R from '../build/rational';
import { partBoxes, type TapeBar, type TapeTone } from '../tape/layout';
import type { Cursor } from '../scene';
import type { Q } from '../build/rational';
import type { BarFrame, BarPart, BarScene, BraceDef } from './types';

// ── State ────────────────────────────────────────────────────────────────────

export interface BarBoardState {
  shown: Set<string>;
  cut: Set<string>;
  tones: Map<string, TapeTone>;
  /** Labels written in parts, by part id. */
  partText: Map<string, string>;
  /** Labels written on braces, by brace id. A brace shows once it has a label. */
  braceText: Map<string, string>;
  card: string | null;
  ledger: string[];
  rings: Set<string>;
  /** The ledger line that is ticked, or −1. */
  tick: number;
  /** The frame at the cursor (undefined before the first move). */
  frame: BarFrame | undefined;
}

export function emptyState(): BarBoardState {
  return {
    shown: new Set(), cut: new Set(), tones: new Map(), partText: new Map(), braceText: new Map(),
    card: null, ledger: [], rings: new Set(), tick: -1, frame: undefined,
  };
}

/** Apply one frame to a state (in place). */
export function applyFrame(s: BarBoardState, f: BarFrame): void {
  for (const id of f.show ?? []) s.shown.add(id);
  for (const id of f.cut ?? []) s.cut.add(id);
  for (const sh of f.shade ?? []) for (const p of sh.parts) s.tones.set(p, sh.tone);
  if (f.card) s.card = f.card.text;
  for (const w of f.write ?? []) {
    if (w.at.startsWith('part:')) s.partText.set(w.at.slice(5), w.text);
    else if (w.at.startsWith('brace:')) s.braceText.set(w.at.slice(6), w.text);
  }
  if (f.ledger) s.ledger.push(f.ledger);
  if (f.ring) s.rings.add(f.ring);
  if (f.tick) s.tick = s.ledger.length - 1;
  s.frame = f;
}

/** Every frame in order. */
export function framesOf(scene: BarScene): BarFrame[] {
  return scene.lines.flatMap((l) => l.frames);
}

/** The board after the frame at `cursor` (frame −1: before the stage's first frame). */
export function barBoardAt(scene: BarScene, cursor: Cursor): BarBoardState {
  const s = emptyState();
  scene.lines.forEach((line, l) => {
    line.frames.forEach((f, i) => {
      if (l < cursor.line || (l === cursor.line && i <= cursor.frame)) applyFrame(s, f);
    });
  });
  if (cursor.frame < 0) s.frame = undefined;
  return s;
}

// ── Geometry ─────────────────────────────────────────────────────────────────

/** The board's width on a phone (390 px less the player's margins), in px. */
export const BOARD_W = 340;
/** The column for bar names. */
export const NAME_W = 70;
/** The longest bar's length. */
export const BAR_W = 250;
/** The strip at the top for the working note and the unit card. */
export const STRIP_H = 42;
/** A bar with its 2 px outline (Tape: 36 px + 4). */
export const BAR_H = 40;
/** A brace with its label. */
export const BRACE_H = 30;
export const ROW_GAP = 8;
export const LEDGER_ROW = 20;
/** Estimated width of one character of a label (13 px, extra bold), kept generous. */
export const CHAR_PX = 8;
/** Of the note and card (15 px). */
export const STRIP_CHAR_PX = 9;
/** A part's label must leave this much room inside it. */
const LABEL_PAD = 4;
/** Where the bar's parts begin: the name column, then the bar's 2 px outline. */
export const PARTS_X = NAME_W + 2;

export interface PartGeom {
  id: string;
  x: number;
  w: number;
  /** Drawn shorter than its size (BarPart.drawn): the board draws a break mark across it. */
  short?: boolean;
}
export interface BraceGeom {
  id: string;
  x: number;
  w: number;
  /** Top of the brace (svg and label together). */
  y: number;
  place: BraceDef['place'];
}
export interface BarGeom {
  id: string;
  y: number;
  parts: PartGeom[];
  /** The px each unit of size takes (the same for every bar). */
  pxPerUnit: number;
}
export interface BarLayout {
  bars: BarGeom[];
  braces: BraceGeom[];
  ledgerY: number;
  ledgerCols: 1 | 2;
  ledgerRows: number;
  height: number;
  pxPerUnit: number;
}

export function tapeOf(scene: BarScene, barId: string): TapeBar | undefined {
  const b = scene.bars.find((x) => x.id === barId);
  return b ? { id: b.id, name: b.name, parts: b.parts.map((p) => ({ id: p.id, units: drawnUnits(p) })) } : undefined;
}

/** How long a part is drawn, in units of the scale: its size, or shorter when it is drawn short. */
export function drawnUnits(p: BarPart): Q {
  return p.drawn ?? p.units;
}

/** What a gap shows once its bar is cut: "20 more" when that fits, else "…". */
export function gapLabel(p: BarPart, w: number): string {
  const t = `${p.gap} more`;
  return p.gap !== undefined && fitsPart(t, w) ? t : '…';
}

/** Room a break mark needs: its two strokes and a little space either side. */
const BREAK_W = 14;

/**
 * Where the break mark across a part drawn short sits, in px from the part's left edge: just
 * right of the part's label (centred), or null when the part has no room for both.
 */
export function breakMarkX(w: number, label: string | undefined): number | null {
  const lw = label ? labelWidth(label) : 0;
  const x = Math.round(w / 2 + lw / 2 + BREAK_W / 2 + 2);
  return x + BREAK_W / 2 <= w - 2 ? x : null;
}

/** Every ledger line the scene writes, in order. */
export function ledgerLines(scene: BarScene): string[] {
  return framesOf(scene).flatMap((f) => (f.ledger ? [f.ledger] : []));
}

/** Where everything sits, in px from the board's top left. */
export function barLayout(scene: BarScene): BarLayout {
  const longest = scene.bars.reduce((m, b) => Math.max(m, R.toNumber(b.parts.reduce((s, p) => R.add(s, drawnUnits(p)), R.ZERO))), 0);
  const px = longest > 0 ? BAR_W / longest : 0;
  const bars: BarGeom[] = [];
  const braces: BraceGeom[] = [];
  let y = STRIP_H;
  for (const b of scene.bars) {
    const mine = scene.braces.filter((br) => br.bar === b.id);
    const boxes = partBoxes({ id: b.id, parts: b.parts.map((p) => ({ id: p.id, units: drawnUnits(p) })) }, px);
    const parts = boxes.map((bx, i): PartGeom => ({ id: bx.id, x: PARTS_X + bx.x, w: bx.w, ...(b.parts[i].drawn ? { short: true } : {}) }));
    const geomOf = (br: BraceDef, top: number): BraceGeom | null => {
      const ps = br.parts.map((id) => parts.find((p) => p.id === id)).filter((p): p is PartGeom => !!p);
      if (ps.length === 0) return null;
      const x1 = Math.min(...ps.map((p) => p.x));
      const x2 = Math.max(...ps.map((p) => p.x + p.w));
      return { id: br.id, x: x1, w: x2 - x1, y: top, place: br.place };
    };
    if (mine.some((br) => br.place === 'above')) {
      for (const br of mine.filter((x) => x.place === 'above')) {
        const g = geomOf(br, y);
        if (g) braces.push(g);
      }
      y += BRACE_H;
    }
    bars.push({ id: b.id, y, parts, pxPerUnit: px });
    y += BAR_H;
    for (const level of ['below', 'below2'] as const) {
      if (!mine.some((br) => br.place === level)) continue;
      for (const br of mine.filter((x) => x.place === level)) {
        const g = geomOf(br, y);
        if (g) braces.push(g);
      }
      y += BRACE_H;
    }
    y += ROW_GAP;
  }
  const lines = ledgerLines(scene);
  const cols: 1 | 2 = lines.every((l) => ledgerWidth(l) <= BOARD_W / 2 - 8) ? 2 : 1;
  const rows = Math.ceil(lines.length / cols);
  const ledgerY = y + 2;
  return { bars, braces, ledgerY, ledgerCols: cols, ledgerRows: rows, height: ledgerY + rows * LEDGER_ROW + 8, pxPerUnit: px };
}

/** Estimated width of a label (13 px type). */
export function labelWidth(text: string): number {
  return text.length * CHAR_PX + LABEL_PAD;
}

/** Estimated width of a ledger line, with room for the tick. */
export function ledgerWidth(text: string): number {
  return text.length * CHAR_PX + 22;
}

/** Estimated width of the note or card in the top strip (15 px type, padded). */
export function stripWidth(text: string): number {
  return text.length * STRIP_CHAR_PX + 20;
}

/** Does this label fit inside this part? */
export function fitsPart(text: string, w: number): boolean {
  return labelWidth(text) <= w;
}

/** A brace label's left edge: centred on the brace, kept on the board. */
export function braceLabelX(g: BraceGeom, text: string): number {
  const w = labelWidth(text);
  return Math.max(0, Math.min(BOARD_W - w, g.x + g.w / 2 - w / 2));
}
