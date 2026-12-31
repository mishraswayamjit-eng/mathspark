/**
 * Where everything sits on the ratio board as it is drawn, with every word at reading size.
 * Pure, client-safe.
 *
 * The truth rules lay a scene out on the phone board in src/lib/living/ratio/board.ts (base
 * type: words 15px, captions 13px) and refuse anything that does not fit there; that decides
 * what is served. This is the same layout, copied from there, with two changes: no word is
 * drawn under READ_PX, and on a phone the board is laid out as wide as it is drawn, so it is
 * never scaled down. Keep the two in step when the layout changes.
 */

import {
  BASE, PHONE_MAX_H, PHONE_W, STAGE_FROM, badgeRef, cellRef, finalCells, framesOf, numW, ratioBoardAt, splitHead, wordW,
  type Box, type ColGeom, type Fonts, type RatioGeom, type RowGeom, type TableGeom,
} from '@/lib/living/ratio/board';
import { num } from '@/lib/living/ratio/format';
import type { RatioScene, RatioTable } from '@/lib/living/ratio/types';

/** The least size of any word on the board, px (BASE's 15px and 13px words are drawn this big). */
export const READ_PX = 21;
/** The narrowest phone board laid out (a narrower box scales it down). */
const PHONE_MIN_W = 300;

function fontsAt(f: number, minPx: number): Fonts {
  const out = {} as Fonts;
  // READ_PX: no word under minPx.
  (Object.keys(BASE) as Array<keyof typeof BASE>).forEach((k) => { out[k] = Math.max(minPx, Math.round(BASE[k] * f)); });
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

function ledgerCols(lines: string[], px: number, w: number, gap: number): { cols: number; spans: Set<number> } {
  if (lines.length === 0) return { cols: 1, spans: new Set() };
  const need = (l: string) => numW(l, px) + px + 6;
  const half = (w - gap) / 2;
  if (lines.length > 1 && lines.every((l) => need(l) <= half)) return { cols: 2, spans: new Set() };
  return { cols: 1, spans: new Set() };
}

function tryLayout(scene: RatioScene, W: number, f: number, mode: 'band' | 'side', capH: number | null, minPx: number): RatioGeom {
  const fo = fontsAt(f, minPx);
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

/**
 * The phone layout: base type with every word at least READ_PX (one less when that does not fit),
 * as wide as the board (so it is never scaled down), as tall as it needs.
 */
export function readPhoneLayout(scene: RatioScene, w = PHONE_W): RatioGeom {
  const W = Math.max(PHONE_MIN_W, Math.min(w, 559));
  const g = tryLayout(scene, W, 1, 'band', PHONE_MAX_H, READ_PX);
  return g.misfits.length === 0 ? g : tryLayout(scene, W, 1, 'band', PHONE_MAX_H, READ_PX - 1);
}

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
export function readRatioLayout(scene: RatioScene, W: number, H: number): RatioGeom {
  if (W < STAGE_FROM) return readPhoneLayout(scene, W);
  let best: RatioGeom | null = null;
  for (const mode of ['band', 'side'] as const) {
    if (mode === 'side' && W < SIDE_FROM) continue;
    for (let f = F_MAX; f >= 1; f -= 0.05) {
      const g = tryLayout(scene, W, Math.round(f * 100) / 100, mode, H, READ_PX);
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
  return tryLayout(scene, W, 1, 'band', H, READ_PX);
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
