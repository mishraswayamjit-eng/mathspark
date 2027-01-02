/**
 * The bar board's phone layout: the picture as it is drawn in a narrow box, with every word at
 * reading size. Pure.
 *
 * What the board writes, and that it fits, comes from src/lib/living/bar/board.ts (the numbers
 * the truth rules check). On a phone this draws that board in its large type (labels 20px), with
 * each bar's name on a row of its own over the bar instead of in a column beside it, so the bars
 * run the whole width: a part is only ever drawn longer than the checked board draws it, never
 * shorter, so every label that fits there fits here. The strips at the top (card and note) and
 * the ladder are not part of the picture: the board writes them in a band under it.
 *
 * The first scenes were checked in their own 13px type. Most of them also pass every rule in
 * large type (src/lib/living/bar/checks.ts, run here on the large copy); a bar whose label still
 * does not fit its part at 20px, even with the longer bars, has its labels drawn at the largest
 * size that fits (`labelPx`).
 */

import { partBoxes } from '@/lib/living/tape/layout';
import {
  BAR_W, LARGE_TYPE, barBoardAt, barLayout, drawnUnits, framesOf, gapLabelIn, textPx,
  type BarGeom, type BarLayout, type BarType, type BraceGeom,
} from '@/lib/living/bar/board';
import type { BarScene } from '@/lib/living/bar/types';
import { workWidth } from '../tape/room';

export interface BarPhone {
  /** The picture's width, px (the box's). */
  W: number;
  /** Where the bars' parts begin, px. */
  x0: number;
  /** A bar name's row and its type size, px. */
  nameRow: number;
  namePx: number;
  /** The picture's type (large) and its geometry, every y in the picture. */
  t: BarType;
  bars: BarGeom[];
  braces: BraceGeom[];
  /** The geometry for the extras (rules, earn tags, chips), every y in the picture. */
  layout: BarLayout;
  /** Each bar's name row top. */
  nameY: Map<string, number>;
  /** The part labels' size for each bar, px (20, or less where a label does not fit at 20). */
  labelPx: Map<string, number>;
  height: number;
}

/** Room left and right of the bars, px. */
const SIDE = 6;
/** The least a part label is ever drawn at, px. */
const LABEL_MIN = 12;

/** Every text a part shows at some move: its values, its name, a gap's words. */
function partTexts(scene: BarScene): Map<string, string[]> {
  const out = new Map<string, string[]>();
  const add = (id: string, text: string) => out.set(id, [...(out.get(id) ?? []), text]);
  for (const f of framesOf(scene)) for (const w of f.write ?? []) if (w.at.startsWith('part:')) add(w.at.slice(5), w.text);
  const end = barBoardAt(scene, { line: scene.lines.length - 1, frame: Number.MAX_SAFE_INTEGER });
  for (const [id, text] of Array.from(end.partText.entries())) add(id, text);
  // A part's name is not counted: the board writes it only where it fits at the label size (fitsPartIn).
  return out;
}

export function barPhoneLayout(scene: BarScene, W: number): BarPhone {
  const t = LARGE_TYPE;
  // The checked board in large type: its rows (y) and its scale; the bars are then drawn longer.
  const big: BarScene = scene.large ? scene : { ...scene, large: true };
  const L = barLayout(big);
  const stripTop = t.stripH * (L.noteY !== undefined ? 2 : 1);
  const namePx = 21;
  const nameRow = Math.round(namePx * 1.35);
  const x0 = SIDE + 2;
  const sx = Math.max(1, (W - x0 - SIDE - 2) / BAR_W);

  // Where each bar's rows start in the checked board (its braces over it, its tags, the bar).
  const starts = scene.bars.map((b) => {
    const g = L.bars.find((x) => x.id === b.id);
    const over = L.braces.filter((br) => br.place === 'above' && scene.braces.find((d) => d.id === br.id)?.bar === b.id).map((br) => br.y);
    return Math.min(g?.y ?? Infinity, g?.tagsY ?? Infinity, ...over);
  });
  /** A y of the checked board in the picture: the strips taken off, a name row added over every bar from here up. */
  const mapY = (y: number): number => {
    let rows = 0;
    starts.forEach((s) => { if (y >= s) rows++; });
    return y - stripTop + 8 + rows * nameRow;
  };

  const nameY = new Map<string, number>();
  const bars: BarGeom[] = scene.bars.map((b, i) => {
    const at = L.bars.find((g) => g.id === b.id);
    const bpx = (at?.pxPerUnit ?? L.pxPerUnit) * sx;
    const boxes = partBoxes({ id: b.id, parts: b.parts.map((p) => ({ id: p.id, units: drawnUnits(p) })) }, bpx);
    nameY.set(b.id, mapY(starts[i]) - nameRow);
    return {
      id: b.id,
      y: mapY(at?.y ?? 0),
      pxPerUnit: bpx,
      ...(at?.tagsY !== undefined ? { tagsY: mapY(at.tagsY) } : {}),
      parts: boxes.map((bx, k) => ({ id: bx.id, x: x0 + bx.x, w: bx.w, ...(b.parts[k].drawn ? { short: true } : {}) })),
    };
  });
  const braces: BraceGeom[] = [];
  for (const g of L.braces) {
    const def = scene.braces.find((d) => d.id === g.id);
    const bar = def && bars.find((b) => b.id === def.bar);
    const ps = def && bar ? def.parts.map((id) => bar.parts.find((p) => p.id === id)).filter((p): p is BarGeom['parts'][number] => !!p) : [];
    if (ps.length === 0) continue;
    const x1 = Math.min(...ps.map((p) => p.x));
    const x2 = Math.max(...ps.map((p) => p.x + p.w));
    braces.push({ ...g, x: x1, w: x2 - x1, y: mapY(g.y) });
  }

  // Part labels: 20px where every text the bar's parts write fits, else the largest size that does.
  const texts = partTexts(scene);
  const labelPx = new Map<string, number>();
  for (const b of scene.bars) {
    const g = bars.find((x) => x.id === b.id);
    const fitsAt = (px: number) => b.parts.every((p) => {
      const pg = g?.parts.find((x) => x.id === p.id);
      if (!pg) return true;
      const words = [...(texts.get(p.id) ?? [])];
      if (p.gap !== undefined) words.push(gapLabelIn(p, pg.w, t));
      return words.every((w) => textPx(w, px) + 6 <= pg.w);
    });
    let px = t.label;
    while (px > LABEL_MIN && !fitsAt(px)) px--;
    labelPx.set(b.id, px);
  }

  const lastY = Math.max(
    ...bars.map((b) => b.y + 44),
    ...braces.map((b) => b.y + t.braceH),
    ...(L.chips ?? []).map((c) => mapY(c.y) + t.chipH),
  );
  const layout: BarLayout = {
    ...L,
    bars,
    braces,
    ...(L.rules ? { rules: L.rules.map(mapY) } : {}),
    ...(L.chips ? { chips: L.chips.map((c) => ({ ...c, y: mapY(c.y) })) } : {}),
  };
  return { W, x0, nameRow, namePx, t, bars, braces, layout, nameY, labelPx, height: Math.ceil(lastY + 6) };
}

/** The working note's box: its padding (px-3) and border (2px), both sides. */
const NOTE_EDGE = 2 * 12 + 2 * 2;

/**
 * The width the working note's slot asks for on a phone: the scene's widest note on one line at
 * `px`, in its box. The working row wraps, so when that does not fit beside the unit card the
 * slot takes a row of its own, rather than being squeezed beside the card until a sum breaks
 * over two lines ("21500 ÷" / "100") and its flying copy spills off the board.
 */
export function noteSlotBasis(scene: BarScene, px: number): number {
  const notes = framesOf(scene).flatMap((f) => (f.note ? [f.note.text] : []));
  return notes.length ? Math.max(...notes.map((t) => workWidth(t, px))) + NOTE_EDGE : 0;
}

/**
 * Where a flying copy of a value is drawn: at least as wide as its text (`textW`), centred on the
 * box it starts from (or lands on), and never past either edge of the board (`hostW`).
 */
export function flyerBox(from: { x: number; w: number }, textW: number, hostW: number): { x: number; w: number } {
  const w = Math.min(hostW, Math.max(from.w, textW));
  const x = Math.max(0, Math.min(hostW - w, from.x + from.w / 2 - w / 2));
  return { x, w };
}
