/**
 * The ratio table after a move, and where everything sits on it at any board size. Both the
 * view (src/components/living/ratio/RatioBoard.tsx) and the truth rules (checks.ts) use these,
 * so what is checked is what is drawn: the checks lay the scene out on the phone board
 * (PHONE_W wide, base type) and refuse anything that does not fit there.
 *
 * One layout function for every size. On a phone the type is the base size (cells 22px,
 * factors, notes, ledger and badges 20px, words 15px, captions 13px) and the board is as tall
 * as it needs, at most PHONE_MAX_H. On the lesson stage the whole layout is worked out again
 * at a larger type scale, the largest at which it fits the box (--board-w × --board-h):
 * the working in a band above and below the table, or, on a wide box, in a column beside it.
 * Pure, client-safe.
 */

import type { Cursor } from '../scene';
import { num } from './format';
import type { RatioFrame, RatioScene, RatioTable } from './types';

// ── State ────────────────────────────────────────────────────────────────────

export interface RatioBoardState {
  /** 'table:<t>' and 'col:<t>:<col>' shown. */
  shown: Set<string>;
  /** Cell text by cell ref ("?" until worked out). */
  cells: Map<string, string>;
  /** Captions under cells a chip rewrote. */
  captions: Map<string, string>;
  arrows: Set<string>;
  same: Set<string>;
  /** The slot above the table: the latest unit chip, hint line or product strip. */
  side: { kind: 'chip' | 'hint' | 'strip'; text: string } | null;
  /** The working note on show (the latest). */
  note: string | null;
  /** Which of the two was written last (a shared slot shows that one). */
  latest: 'side' | 'note' | null;
  badges: Map<string, string>;
  ledger: string[];
  ring: string | null;
  /** The ledger line that is ticked, or −1. */
  tick: number;
  /** The table the camera frames (bridges on a small board). */
  focus: string | null;
  frame: RatioFrame | undefined;
}

export function emptyState(): RatioBoardState {
  return {
    shown: new Set(), cells: new Map(), captions: new Map(), arrows: new Set(), same: new Set(),
    side: null, note: null, latest: null, badges: new Map(), ledger: [], ring: null, tick: -1, focus: null, frame: undefined,
  };
}

/** Apply one frame to a state (in place). */
export function applyFrame(s: RatioBoardState, f: RatioFrame): void {
  for (const r of f.show ?? []) s.shown.add(r);
  if (f.hint) s.side = { kind: 'hint', text: f.hint };
  if (f.chip) {
    s.side = { kind: 'chip', text: f.chip.text };
    s.captions.set(f.chip.into, f.chip.caption);
  }
  for (const w of f.write ?? []) s.cells.set(w.at, w.text);
  if (f.carry) s.cells.set(f.carry.to, s.cells.get(f.carry.from) ?? '');
  for (const a of f.arrows ?? []) s.arrows.add(a);
  for (const a of f.same ?? []) s.same.add(a);
  if (f.strip) s.side = { kind: 'strip', text: f.strip.text };
  if (f.hint || f.chip || f.strip) s.latest = 'side';
  if (f.note) { s.note = f.note.text; s.latest = 'note'; }
  for (const b of f.badges ?? []) s.badges.set(b.at, b.text);
  if (f.ledger) s.ledger.push(f.ledger);
  if (f.ring) s.ring = f.ring;
  if (f.tick) s.tick = s.ledger.length - 1;
  if (f.focus) s.focus = f.focus;
  s.frame = f;
}

export function framesOf(scene: RatioScene): RatioFrame[] {
  return scene.lines.flatMap((l) => l.frames);
}

/** The board after the frame at `cursor` (frame −1: before the stage's first frame). */
export function ratioBoardAt(scene: RatioScene, cursor: Cursor): RatioBoardState {
  const s = emptyState();
  scene.lines.forEach((line, l) => line.frames.forEach((f, i) => {
    if (l < cursor.line || (l === cursor.line && i <= cursor.frame)) applyFrame(s, f);
  }));
  if (cursor.frame < 0) s.frame = undefined;
  return s;
}

export function ledgerLines(scene: RatioScene): string[] {
  return framesOf(scene).flatMap((f) => (f.ledger ? [f.ledger] : []));
}

export const cellRef = (t: string, row: string, col: string) => `cell:${t}:${row}:${col}`;
export const colRef = (t: string, col: string) => `col:${t}:${col}`;
export const badgeRef = (t: string, col: string) => `badge:${t}:${col}`;

export function parseCell(ref: string): { table: string; row: string; col: string } | null {
  const m = /^cell:([^:]+):([^:]+):([^:]+)$/.exec(ref);
  return m ? { table: m[1], row: m[2], col: m[3] } : null;
}

// ── Geometry ─────────────────────────────────────────────────────────────────

/** The phone board the checks lay a scene out on. */
export const PHONE_W = 340;
/** The tallest a phone board may be. */
export const PHONE_MAX_H = 300;

/** Base type sizes (px) on a phone. */
export const BASE = {
  cell: 22,
  factor: 20,
  note: 20,
  ledger: 20,
  badge: 20,
  chip: 20,
  title: 20,
  head: 15,
  label: 15,
  hint: 15,
  caption: 13,
} as const;

export type Fonts = { -readonly [K in keyof typeof BASE]: number };

/** Estimated width of bold digits and signs at `px` (kept generous). */
export function numW(text: string, px: number): number {
  return Math.ceil(text.length * px * 0.6);
}
/** Estimated width of words at `px`. */
export function wordW(text: string, px: number): number {
  return Math.ceil(text.length * px * 0.56);
}

export interface Box { x: number; y: number; w: number; h: number }

export interface ColGeom { id: string; x: number; w: number }
export interface RowGeom { id: string; y: number; h: number }

export interface TableGeom {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  title?: Box;
  labelW: number;
  cols: ColGeom[];
  head: { y: number; h: number; lines: 1 | 2 };
  arrowsTop: { y: number; h: number };
  rows: RowGeom[];
  arrowsBottom: { y: number; h: number };
  badges: { y: number; h: number };
  /** Three-row tables: the gap between two columns where a factor tag sits. */
  tagW: number;
}

export interface RatioGeom {
  w: number;
  h: number;
  mode: 'band' | 'side';
  /** Type scale against BASE. */
  f: number;
  fonts: Fonts;
  /** The slot for the chip, hint or strip; the slot for the working note (the same box when they share). */
  sideSlot: Box | null;
  noteSlot: Box | null;
  /** Where the tables sit, and the visible part of it (a bridge may need the camera). */
  picture: Box;
  /** Height of everything in the picture; more than picture.h means the camera moves. */
  pictureContentH: number;
  tables: TableGeom[];
  /** The ledger's slots; `keep` is how many of the latest lines it shows (a phone keeps two rows). */
  ledger: { x: number; y: number; w: number; cols: number; rowH: number; spans: Set<number>; lines: Box[]; keep: number };
  /** The camera offset (px up) for each table in focus. */
  camera: Record<string, number>;
  /** Anything that does not fit, in words (empty when it all fits). */
  misfits: string[];
}

function fontsAt(f: number): Fonts {
  const out = {} as Fonts;
  (Object.keys(BASE) as Array<keyof typeof BASE>).forEach((k) => { out[k] = Math.round(BASE[k] * f); });
  return out;
}

interface Needs {
  chip: string[];
  notes: string[];
  ledger: string[];
}

function needs(scene: RatioScene): Needs {
  const frames = framesOf(scene);
  return {
    chip: frames.flatMap((x) => [x.chip?.text, x.hint, x.strip?.text].filter((t): t is string => !!t)),
    notes: frames.flatMap((x) => (x.note ? [x.note.text] : [])),
    ledger: frames.flatMap((x) => (x.ledger ? [x.ledger] : [])),
  };
}

/** The final text of every cell (numbers, or "?" for one never worked out). */
export function finalCells(scene: RatioScene): Map<string, string> {
  const end = ratioBoardAt(scene, { line: scene.lines.length - 1, frame: Number.MAX_SAFE_INTEGER });
  return end.cells;
}

function badgeTexts(scene: RatioScene): Map<string, string> {
  return ratioBoardAt(scene, { line: scene.lines.length - 1, frame: Number.MAX_SAFE_INTEGER }).badges;
}

function captionOf(scene: RatioScene, t: RatioTable, row: string): boolean {
  return framesOf(scene).some((f) => f.chip && f.chip.into.startsWith(`cell:${t.id}:${row}:`));
}

/** Lay one table out at type `fo`, `w` wide, from (x, y). */
function tableAt(scene: RatioScene, t: RatioTable, fo: Fonts, f: number, x: number, y: number, w: number, cells: Map<string, string>, badges: Map<string, string>, mis: string[]): TableGeom {
  const labelW = Math.max(...t.rows.map((r) => Math.max(wordW(r.name, fo.label), r.unit ? wordW(r.unit, fo.caption) : 0))) + Math.round(10 * f);
  const three = t.kind === 'three';
  const tags = three ? [...t.arrows.map((a) => `${a.op}${num(a.factor)}`), '='] : [];
  const tagW = three ? Math.max(...tags.map((s) => numW(s, fo.factor))) + Math.round(8 * f) : 0;
  const n = t.cols.length;
  const colW = Math.floor((w - labelW - tagW * (n - 1)) / n);
  const cols: ColGeom[] = t.cols.map((c, i) => ({ id: c.id, x: x + labelW + i * (colW + tagW), w: colW }));
  // Cells fit.
  for (const r of t.rows) for (const c of t.cols) {
    const text = cells.get(cellRef(t.id, r.id, c.id)) ?? '';
    if (numW(text, fo.cell) > colW - Math.round(8 * f)) mis.push(`cell ${r.id}/${c.id} "${text}" does not fit its column (${colW} px)`);
  }
  // Heads fit, on one line or two.
  let lines: 1 | 2 = 1;
  for (const c of t.cols) {
    if (wordW(c.head, fo.head) <= colW + tagW - 4) continue;
    lines = 2;
    const longest = c.head.split(' ').reduce((m, wd) => Math.max(m, wordW(wd, fo.head)), 0);
    const halves = splitHead(c.head);
    if (longest > colW + tagW - 4 || halves.some((h) => wordW(h, fo.head) > colW + tagW - 4)) mis.push(`head "${c.head}" does not fit`);
  }
  // Arrow labels on one row never overlap and stay inside their span.
  if (!three) {
    for (const a of t.arrows) {
      const ci = t.cols.findIndex((c) => c.id === a.from);
      const cj = t.cols.findIndex((c) => c.id === a.to);
      const span = Math.abs(cj - ci) * colW;
      if (numW(`${a.op} ${num(a.factor)}`, fo.factor) + 6 > span) mis.push(`arrow ${a.id}: its factor does not fit between the columns`);
    }
    t.rows.forEach((r) => {
      const mine = t.arrows.filter((a) => a.row === r.id).map((a) => {
        const ci = t.cols.findIndex((c) => c.id === a.from);
        const cj = t.cols.findIndex((c) => c.id === a.to);
        return [Math.min(ci, cj), Math.max(ci, cj)] as const;
      });
      mine.forEach((p, i) => mine.slice(i + 1).forEach((o) => {
        if (p[0] < o[1] && o[0] < p[1]) mis.push(`arrows on row ${r.id} overlap`);
      }));
    });
  }
  // Badges fit under their columns.
  for (const c of t.cols) {
    const b = badges.get(badgeRef(t.id, c.id));
    if (b && numW(b, fo.badge) > colW + tagW - 4) mis.push(`badge "${b}" does not fit under its column`);
  }
  let cy = y;
  let title: Box | undefined;
  if (t.title) {
    const th = Math.round(fo.title * 1.4);
    title = { x, y: cy, w, h: th };
    if (numW(t.title, fo.title) > w) mis.push(`title "${t.title}" does not fit`);
    cy += th;
  }
  const headH = Math.round(fo.head * 1.3) * lines;
  const head = { y: cy, h: headH, lines };
  cy += headH;
  const arrowH = three ? 0 : Math.round(fo.factor * 1.4);
  const arrowsTop = { y: cy, h: arrowH };
  cy += arrowH;
  const rows: RowGeom[] = t.rows.map((r) => {
    const rh = Math.round(fo.cell * (three ? 1.7 : 1.8)) + (captionOf(scene, t, r.id) ? Math.round(fo.caption * 0.95) : 0);
    const g = { id: r.id, y: cy, h: rh };
    cy += rh;
    return g;
  });
  const arrowsBottom = { y: cy, h: arrowH };
  cy += arrowH;
  // The check's badges sit in the band of the bottom arrows (which fade back for them); a
  // three-row table, with no arrow bands, gives them a band of their own.
  const hasBadges = t.cols.some((c) => badges.has(badgeRef(t.id, c.id)));
  let badgesG = { y: arrowsBottom.y, h: arrowH };
  if (three || arrowH === 0) {
    badgesG = { y: cy, h: hasBadges ? Math.round(fo.badge * 1.4) : 0 };
    cy += badgesG.h;
  }
  return { id: t.id, x, y, w, h: cy - y, title, labelW, cols, head, arrowsTop, rows, arrowsBottom, badges: badgesG, tagW };
}

/** A two-word-or-more head split in two lines, as evenly as the words allow. */
export function splitHead(head: string): string[] {
  const words = head.split(' ');
  if (words.length < 2) return [head];
  let best = [head, ''];
  let diff = Infinity;
  for (let i = 1; i < words.length; i++) {
    const a = words.slice(0, i).join(' ');
    const b = words.slice(i).join(' ');
    if (Math.abs(a.length - b.length) < diff) { diff = Math.abs(a.length - b.length); best = [a, b]; }
  }
  return best;
}

function ledgerCols(lines: string[], px: number, w: number, gap: number): { cols: number; spans: Set<number> } {
  if (lines.length === 0) return { cols: 1, spans: new Set() };
  const need = (l: string) => numW(l, px) + px + 6;
  const half = (w - gap) / 2;
  if (lines.length > 1 && lines.every((l) => need(l) <= half)) return { cols: 2, spans: new Set() };
  return { cols: 1, spans: new Set() };
}

function tryLayout(scene: RatioScene, W: number, f: number, mode: 'band' | 'side', capH: number | null): RatioGeom {
  const fo = fontsAt(f);
  const mis: string[] = [];
  const nd = needs(scene);
  const cells = finalCells(scene);
  const badges = badgeTexts(scene);
  const pad = Math.max(6, Math.round(8 * f));
  const gap = Math.round(6 * f);
  const slotH = (px: number) => Math.round(px * 1.3) + Math.round(4 * f);
  const chipW = nd.chip.length ? Math.max(...nd.chip.map((t) => numW(t, /\d/.test(t) ? fo.chip : fo.hint))) + Math.round(22 * f) : 0;
  const noteW = nd.notes.length ? Math.max(...nd.notes.map((t) => numW(t, fo.note))) + Math.round(20 * f) : 0;

  if (mode === 'band') {
    const inner = W - 2 * pad;
    let y = pad;
    let sideSlot: Box | null = null;
    let noteSlot: Box | null = null;
    if (chipW || noteW) {
      const h = Math.max(chipW ? slotH(fo.chip) : 0, noteW ? slotH(fo.note) : 0);
      if (chipW && noteW && chipW + noteW + gap > inner) {
        // Too wide side by side: one shared slot, the latest of the two showing.
        sideSlot = { x: pad, y, w: inner, h };
        noteSlot = sideSlot;
        y += h;
      } else {
        if (chipW) sideSlot = { x: pad, y, w: chipW, h };
        if (noteW) noteSlot = { x: chipW ? pad + chipW + gap : pad, y, w: inner - (chipW ? chipW + gap : 0), h };
        y += h;
      }
      if (chipW > inner) mis.push('the chip does not fit');
      if (noteW > inner) mis.push('the note does not fit');
      y += gap;
    }
    const top = y;
    const tables: TableGeom[] = [];
    for (const t of scene.tables) {
      const g = tableAt(scene, t, fo, f, pad, y, inner, cells, badges, mis);
      tables.push(g);
      y += g.h + gap;
    }
    const contentH = y - gap - top;
    const lc = ledgerCols(nd.ledger, fo.ledger, inner, Math.round(16 * f));
    const rowH = Math.round(fo.ledger * 1.3);
    // On a phone the ledger keeps its latest lines (older ones slide away); on a stage, all of them.
    const rows = Math.min(Math.ceil(nd.ledger.length / lc.cols), W < STAGE_FROM ? PHONE_LEDGER_ROWS : 99);
    const ledgerH = rows * rowH;
    // How tall the picture may be: everything, unless a cap forces a bridge's camera.
    let picH = contentH;
    const camera: Record<string, number> = {};
    const fixed = top + gap + ledgerH + pad;
    if (capH !== null && fixed + contentH > capH && scene.tables.length > 1) {
      picH = Math.max(...tables.map((g) => g.h));
      for (const g of tables) camera[g.id] = g.y - top;
    } else for (const g of tables) camera[g.id] = 0;
    const ly = top + picH + gap;
    const colW = lc.cols === 2 ? (inner - Math.round(16 * f)) / 2 : inner;
    const lines = Array.from({ length: rows * lc.cols }, (_, i) => ({
      x: pad + (i % lc.cols) * (colW + Math.round(16 * f)),
      y: ly + Math.floor(i / lc.cols) * rowH,
      w: colW,
      h: rowH,
    }));
    for (const l of nd.ledger) if (numW(l, fo.ledger) + fo.ledger > colW + 2) mis.push(`ledger line "${l}" is too long`);
    return {
      w: W, h: ly + ledgerH + pad, mode, f, fonts: fo, sideSlot, noteSlot,
      picture: { x: 0, y: top, w: W, h: picH }, pictureContentH: contentH, tables,
      ledger: { x: pad, y: ly, w: inner, cols: lc.cols, rowH, spans: lc.spans, lines, keep: rows * lc.cols }, camera, misfits: mis,
    };
  }

  // Side: the tables on the left, the working in a column on the right.
  const colW = Math.max(240, Math.min(420, Math.round(W * 0.34)));
  const picW = W - colW - 3 * pad;
  let y = pad;
  const tables: TableGeom[] = [];
  for (const t of scene.tables) {
    const g = tableAt(scene, t, fo, f, pad, y, picW, cells, badges, mis);
    tables.push(g);
    y += g.h + gap;
  }
  const contentH = y - gap - pad;
  const wx = W - pad - colW;
  let wy = pad;
  let sideSlot: Box | null = null;
  let noteSlot: Box | null = null;
  if (chipW) {
    sideSlot = { x: wx, y: wy, w: Math.min(colW, chipW), h: slotH(fo.chip) };
    wy += sideSlot.h + gap;
    if (chipW > colW) mis.push('the chip does not fit');
  }
  if (noteW) {
    noteSlot = { x: wx, y: wy, w: colW, h: slotH(fo.note) };
    wy += noteSlot.h + gap;
    if (noteW > colW) mis.push('the note does not fit');
  }
  const rowH = Math.round(fo.ledger * 1.3);
  const lines = nd.ledger.map((l, i) => ({ x: wx, y: wy + i * rowH, w: colW, h: rowH }));
  for (const l of nd.ledger) if (numW(l, fo.ledger) + fo.ledger > colW + 2) mis.push(`ledger line "${l}" is too long`);
  const workH = wy + nd.ledger.length * rowH + pad;
  const camera: Record<string, number> = {};
  for (const g of tables) camera[g.id] = 0;
  const h = Math.max(contentH + 2 * pad, workH);
  // Centre the picture in the height.
  const dy = capH !== null ? Math.max(0, Math.floor((Math.max(h, capH) - (contentH + 2 * pad)) / 2)) : 0;
  if (dy > 0) for (const g of tables) shiftTable(g, dy);
  return {
    w: W, h, mode, f, fonts: fo, sideSlot, noteSlot,
    picture: { x: 0, y: pad + dy, w: picW + 2 * pad, h: contentH }, pictureContentH: contentH, tables,
    ledger: { x: wx, y: wy, w: colW, cols: 1, rowH, spans: new Set(), lines, keep: nd.ledger.length }, camera, misfits: mis,
  };
}

function shiftTable(g: TableGeom, dy: number): void {
  g.y += dy;
  if (g.title) g.title.y += dy;
  g.head.y += dy;
  g.arrowsTop.y += dy;
  g.rows.forEach((r) => { r.y += dy; });
  g.arrowsBottom.y += dy;
  g.badges.y += dy;
}

/** The phone layout: base type, PHONE_W wide unless the board is wider, as tall as it needs. */
export function phoneLayout(scene: RatioScene, w = PHONE_W): RatioGeom {
  return tryLayout(scene, Math.max(PHONE_W, Math.min(w, 559)), 1, 'band', PHONE_MAX_H);
}

/** Below this width the board keeps its phone layout. */
export const STAGE_FROM = 560;
/** Ledger rows a phone board keeps. */
const PHONE_LEDGER_ROWS = 2;
/** The column beside the tables from this width. */
const SIDE_FROM = 760;
const F_MAX = 2.2;

/**
 * The layout for a board W × H (the stage) or the phone layout when W is narrow. On the stage,
 * the largest type scale at which everything fits the box; the side column when it lets the
 * type be bigger.
 */
export function ratioLayout(scene: RatioScene, W: number, H: number): RatioGeom {
  if (W < STAGE_FROM) return phoneLayout(scene, W);
  let best: RatioGeom | null = null;
  for (const mode of ['band', 'side'] as const) {
    if (mode === 'side' && W < SIDE_FROM) continue;
    for (let f = F_MAX; f >= 1; f -= 0.05) {
      const g = tryLayout(scene, W, Math.round(f * 100) / 100, mode, H);
      if (g.misfits.length === 0 && g.h <= H) {
        if (!best || g.f > best.f + 0.04) best = g;
        break;
      }
    }
  }
  if (best) {
    // Spread the band layout over the height it was given: the spare room goes above and between.
    if (best.mode === 'band' && best.h < H) centreBand(best, H);
    return best;
  }
  const g = tryLayout(scene, W, 1, 'band', H);
  return g;
}

function centreBand(g: RatioGeom, H: number): void {
  const dy = Math.floor((H - g.h) / 2);
  if (dy <= 0) return;
  if (g.sideSlot) g.sideSlot.y += dy;
  if (g.noteSlot) g.noteSlot.y += dy;
  g.picture.y += dy;
  g.tables.forEach((t) => shiftTable(t, dy));
  g.ledger.y += dy;
  g.ledger.lines.forEach((l) => { l.y += dy; });
  g.h = H;
}
