/**
 * The bar board's stage layout: how the board is drawn when the lesson stage gives it a
 * wide box (src/components/living/tape/room.ts). Pure.
 *
 * The picture (bars and braces) is the phone board's own geometry (src/lib/living/bar/board.ts,
 * the numbers the truth rules check), in its own units, enlarged as a whole by `k` with CSS
 * zoom, so text is laid out again at the larger size and stays sharp. Its bars may also be
 * drawn longer (`sx`) to use a wide box: a longer part only gives its label more room, so
 * every "fits" the checks proved still holds. The written working (the unit card, the working
 * note, the finished sums) is not zoomed: it sits in a band under the picture, or in a column
 * beside it when that lets the picture be bigger, in the board type steps.
 */

import { partBoxes } from '@/lib/living/tape/layout';
import {
  BAR_W, BOARD_W, NAME_W, PARTS_X, STRIP_H, drawnUnits, textPx, typeOf, type BarGeom, type BarLayout, type BraceGeom,
} from '@/lib/living/bar/board';
import type { BarScene } from '@/lib/living/bar/types';
import type { StageRoom } from '../tape/room';
import { WORK_TYPE, fitType, ledgerBlock, workWidth } from '../tape/room';

/** Part labels are 13px in the picture's units: at most text-stage (30px) once enlarged. */
export const K_MAX = 30 / 13;
/** Bars drawn at most this much longer than on a phone. */
const SX_MAX = 2.4;
export const PAD = 16;
const GAP = 14;
/** The column beside the picture, from this board width (and only where the height is capped). */
const SIDE_FROM = 820;

export interface WorkType { px: number; cls: string }

export interface BarStageLayout {
  mode: 'band' | 'side';
  /** Zoom of the picture. */
  k: number;
  /** How much longer the bars are drawn than on a phone. */
  sx: number;
  /** The name column's width in the picture's units (wider than the phone's for long names in large type). */
  nameW: number;
  /** px per unit of size, in the picture's units. */
  px: number;
  /** The picture's size and top, in its own units (the phone board's y, less `top`). */
  picW: number;
  picH: number;
  top: number;
  bars: BarGeom[];
  braces: BraceGeom[];
  /** Where the picture and the working sit on the board, px. */
  pic: { x: number; y: number };
  work: { x: number; y: number; w: number };
  /** The board's height, px (capped boards: the box's height). */
  height: number;
  ledgerType: WorkType;
  cardType: WorkType;
  noteType: WorkType;
  /** Ledger columns (band) or 1 (side). */
  cols: number;
  /** Ladder lines that take a whole row (too long for one column). */
  spans: Set<number>;
  /**
   * The newer scenes (large type, scale groups) only: the phone layout with the widened bars,
   * for the rules, earn tags and chips drawn in the picture.
   */
  layout?: BarLayout;
}

/** The least size a label reads at on the stage, and the least working type, px. */
const READ_LABEL = 20;
const READ_MIN = 22;

/** Room above the first row (a ring, a break mark) and below the last. */
const TOP_ROOM = 8;

function widest(texts: string[]): string {
  return texts.reduce((m, t) => (t.length > m.length ? t : m), '');
}

/** The bars' geometry with the bars drawn `sx` times longer (y as on the phone board). */
function widened(scene: BarScene, layout: BarLayout, sx: number, dx: number): { px: number; bars: BarGeom[]; braces: BraceGeom[] } {
  const px = layout.pxPerUnit * sx;
  const grouped = !!(scene.large || scene.scales);
  const bars: BarGeom[] = scene.bars.map((b) => {
    const at = layout.bars.find((g) => g.id === b.id);
    // Scale groups: each bar keeps its own group's scale, all drawn the same factor longer.
    const bpx = grouped ? (at?.pxPerUnit ?? layout.pxPerUnit) * sx : px;
    const boxes = partBoxes({ id: b.id, parts: b.parts.map((p) => ({ id: p.id, units: drawnUnits(p) })) }, bpx);
    return {
      id: b.id,
      y: at?.y ?? 0,
      pxPerUnit: bpx,
      ...(grouped && at?.tagsY !== undefined ? { tagsY: at.tagsY } : {}),
      parts: boxes.map((bx, i) => ({ id: bx.id, x: PARTS_X + dx + bx.x, w: bx.w, ...(b.parts[i].drawn ? { short: true } : {}) })),
    };
  });
  const braces: BraceGeom[] = [];
  for (const g of layout.braces) {
    const def = scene.braces.find((d) => d.id === g.id);
    const bar = def && bars.find((b) => b.id === def.bar);
    const ps = def && bar ? def.parts.map((id) => bar.parts.find((p) => p.id === id)).filter((p): p is BarGeom['parts'][number] => !!p) : [];
    if (ps.length === 0) continue;
    const x1 = Math.min(...ps.map((p) => p.x));
    const x2 = Math.max(...ps.map((p) => p.x + p.w));
    braces.push({ ...g, x: x1, w: x2 - x1 });
  }
  return { px, bars, braces };
}

export function barStageLayout(scene: BarScene, layout: BarLayout, ledger: string[], room: StageRoom): BarStageLayout {
  const frames = scene.lines.flatMap((l) => l.frames);
  const cards = frames.flatMap((f) => (f.card ? [f.card.text] : []));
  const notes = frames.flatMap((f) => (f.note ? [f.note.text] : []));
  const card = widest(cards);
  const note = widest(notes);
  const longest = widest(ledger);
  // The newer scenes are in large type (20px labels), so they enlarge less to stay at text-stage size.
  const big = !!(scene.large || scene.scales);
  const lab = big ? typeOf(scene).label : 13;
  const kMax = big ? 30 / lab : K_MAX;
  const top = big ? typeOf(scene).stripH * (layout.noteY !== undefined ? 2 : 1) - TOP_ROOM : STRIP_H - TOP_ROOM;
  const picH = layout.ledgerY - top;
  const innerW = room.w - 2 * PAD;
  const innerH = room.h - 2 * PAD;
  // Never under text-heading (22px): a long line wraps instead.
  const ledgerSteps = WORK_TYPE.filter((t) => t.px <= 30 && t.px >= READ_MIN);
  const readable = (t: WorkType): WorkType => (t.px >= READ_MIN ? t : ledgerSteps[ledgerSteps.length - 1]);
  // The picture is never drawn smaller than its labels reading at READ_LABEL px.
  const kMin = READ_LABEL / lab;
  // Large type: the name column as wide as the longest name at READ_LABEL px (the picture is drawn at least that big).
  const nameW = big ? Math.max(NAME_W, ...scene.bars.map((b) => textPx(b.name, READ_LABEL) + 10)) : NAME_W;
  const dx = nameW - NAME_W;
  const baseW = BOARD_W + dx;

  // ── The working in a band under the picture ──
  type Try = { k: number; f: WorkType; cols: number; spans: Set<number>; bandH: number; cardType: WorkType; noteType: WorkType; score: number };
  let band: Try | null = null;
  for (const f of ledgerSteps) {
    const { cols, height: ledgerH, spans } = ledgerBlock(ledger, f.px, innerW);
    const cardW = card ? workWidth(card, f.px) + 40 : 0;
    const noteType = readable(fitType(note, innerW - cardW - 24, 44));
    // The rule and its padding, the card and note row (the note slot is noteType × 1.3 + 12), the gap, the ladder.
    const row1 = card || note ? Math.max(card ? f.px * 1.25 + 12 : 0, note ? noteType.px * 1.3 + 12 : 0) + Math.round(f.px * 0.5) : 0;
    const bandH = Math.ceil(14 + row1 + ledgerH);
    const kW = innerW / baseW;
    const k = room.capped ? Math.min(kMax, kW, (innerH - bandH - GAP) / picH) : Math.min(kMax, kW);
    const score = Math.min(lab * k, f.px);
    if (!band || score > band.score + 0.01 || (Math.abs(score - band.score) <= 0.01 && k > band.k)) {
      band = { k, f, cols, spans, bandH, cardType: f, noteType, score };
    }
  }
  const b = band as Try;

  // ── The working in a column beside the picture ──
  let side: (Try & { colW: number }) | null = null;
  if (room.capped && room.w >= SIDE_FROM) {
    const colW = Math.max(280, Math.min(420, Math.round(room.w * 0.36)));
    const colIn = colW - 20;
    const f = ledgerSteps.find((t) => workWidth(longest, t.px) + t.px + 16 <= colIn) ?? ledgerSteps[ledgerSteps.length - 1];
    const lineRows = ledger.reduce((n, l) => n + Math.max(1, Math.ceil((workWidth(l, f.px) + f.px + 16) / colIn)), 0);
    const noteType = readable(fitType(note, colIn, 44));
    const colH = (card ? f.px * 1.3 + 16 + GAP : 0) + (note ? noteType.px * 1.3 + 12 + GAP : 0) + lineRows * Math.round(f.px * 1.5);
    const k = Math.min(kMax, (room.w - colW - 3 * PAD) / baseW, innerH / picH);
    if (colH <= innerH && k >= kMin) side = { k, f, cols: 1, spans: new Set<number>(), bandH: colH, cardType: f, noteType, score: Math.min(lab * k, f.px), colW };
  }

  if (side && side.score > b.score + 1) {
    const picRoomW = room.w - side.colW - 3 * PAD;
    const sx = Math.max(1, Math.min(SX_MAX, (picRoomW / side.k - baseW) / BAR_W + 1));
    const g = widened(scene, layout, sx, dx);
    const picW = baseW + BAR_W * (sx - 1);
    return {
      mode: 'side', k: side.k, sx, nameW, px: g.px, picW, picH, top, bars: g.bars, braces: g.braces,
      pic: { x: PAD, y: PAD + Math.max(0, (innerH - picH * side.k) / 2) },
      work: { x: room.w - PAD - side.colW, y: PAD, w: side.colW },
      height: room.h, ledgerType: side.f, cardType: side.cardType, noteType: side.noteType, cols: 1, spans: new Set<number>(),
      ...(big ? { layout: { ...layout, bars: g.bars, braces: g.braces } } : {}),
    };
  }

  // Labels never read under READ_LABEL px: a board too tall for the box then scrolls a little.
  const k = Math.max(kMin, b.k);
  const sx = Math.max(1, Math.min(SX_MAX, (innerW / k - baseW) / BAR_W + 1));
  const g = widened(scene, layout, sx, dx);
  const picW = baseW + BAR_W * (sx - 1);
  const total = picH * k + GAP + b.bandH;
  // Taller than the cap only when even the smallest picture and type do not fit: the stage then scrolls.
  const height = Math.max(room.h, Math.ceil(total + 2 * PAD));
  const y0 = PAD + Math.max(0, (height - 2 * PAD - total) / 2);
  return {
    mode: 'band', k, sx, nameW, px: g.px, picW, picH, top, bars: g.bars, braces: g.braces,
    pic: { x: PAD + Math.max(0, (innerW - picW * k) / 2), y: y0 },
    work: { x: PAD, y: y0 + picH * k + GAP, w: innerW },
    height, ledgerType: b.f, cardType: b.cardType, noteType: b.noteType, cols: b.cols, spans: b.spans,
    ...(big ? { layout: { ...layout, bars: g.bars, braces: g.braces } } : {}),
  };
}
