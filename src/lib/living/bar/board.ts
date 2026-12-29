/**
 * The bar board after a move, and where everything sits on it. Both the view
 * (src/components/living/bar/BarBoard.tsx) and the truth rules (checks.ts) use these,
 * so what is checked is what is drawn. Pure, client-safe.
 */

import * as R from '../build/rational';
import { partBoxes, type TapeBar, type TapeTone } from '../tape/layout';
import type { Cursor } from '../scene';
import type { Q } from '../build/rational';
import type { BarFrame, BarPart, BarScene, BarUnit, BraceDef } from './types';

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
  /** Bars whose earn tags are showing. */
  tagged: Set<string>;
  /** Chip texts written, by chip id. */
  chipText: Map<string, string>;
  /** The frame at the cursor (undefined before the first move). */
  frame: BarFrame | undefined;
}

export function emptyState(): BarBoardState {
  return {
    shown: new Set(), cut: new Set(), tones: new Map(), partText: new Map(), braceText: new Map(),
    card: null, ledger: [], rings: new Set(), tick: -1, tagged: new Set(), chipText: new Map(), frame: undefined,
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
  for (const id of f.tags ?? []) s.tagged.add(id);
  if (f.chip) s.chipText.set(f.chip.id, f.chip.text);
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
  /** The px each unit of size takes (the same for every bar of one scale group). */
  pxPerUnit: number;
  /** Top of the row of earn tags over the bar (a bar with tags). */
  tagsY?: number;
}
/** A count chip's place: a pill in the row under the bars. */
export interface ChipGeom {
  id: string;
  x: number;
  y: number;
  w: number;
}
export interface BarLayout {
  bars: BarGeom[];
  braces: BraceGeom[];
  ledgerY: number;
  ledgerCols: 1 | 2;
  ledgerRows: number;
  height: number;
  pxPerUnit: number;
  /** Rules drawn between scale groups (their y). */
  rules?: number[];
  chips?: ChipGeom[];
  /**
   * Large type only: the top of a second strip row for the working note, when some note and the
   * card it sits beside are too wide to share one row (the card keeps the first, on the right).
   */
  noteY?: number;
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
  if (scene.large || scene.scales) return groupedLayout(scene);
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

// ── Large type and scale groups (the money and mixed recipes) ────────────────

/**
 * The type a scene is drawn in on a phone. FIRST is the board's own (13px labels, 15px card);
 * LARGE puts every number a child reads at 20px at least (design/living-maths/boards/money.md,
 * the phone type floor). Names stay quiet (14px).
 */
export interface BarType {
  /** Part, brace, tag and chip labels, px. */
  label: number;
  /** The card and the working note, px. */
  strip: number;
  /** Ledger lines, px. */
  ledger: number;
  braceH: number;
  stripH: number;
  ledgerRow: number;
  /** The row of earn tags over a tagged bar. */
  tagH: number;
  /** The row of count chips under the bars. */
  chipH: number;
}

export const FIRST_TYPE: BarType = { label: 13, strip: 15, ledger: 13, braceH: BRACE_H, stripH: STRIP_H, ledgerRow: LEDGER_ROW, tagH: 0, chipH: 0 };
export const LARGE_TYPE: BarType = { label: 20, strip: 20, ledger: 20, braceH: 36, stripH: 48, ledgerRow: 28, tagH: 26, chipH: 40 };

export function typeOf(scene: BarScene): BarType {
  return scene.large ? LARGE_TYPE : FIRST_TYPE;
}

/** Width of one character of the board's extra-bold type, in em (kept generous). */
function charEm(c: string): number {
  if (c === ' ') return 0.3;
  if (c === ',' || c === '.' || c === ':' || c === "'") return 0.32;
  if (/[0-9]/.test(c)) return 0.6;
  if (c === '%') return 0.86;
  if (c === '…') return 0.9;
  if (/[A-Z]/.test(c)) return 0.7;
  if (/[a-z]/.test(c)) return 0.58;
  return 0.64; // ₹ + − × ÷ = ? and the rest
}

/** Estimated width of a text at `px` in the board's extra-bold type. */
export function textPx(text: string, px: number): number {
  let em = 0;
  for (const c of Array.from(text)) em += charEm(c);
  return Math.ceil(em * px);
}

/**
 * A bar name longer than 8 letters ("Siddharth") is drawn at this size in large type, using the
 * name column's padding too, so the whole name fits. Never shortened: a name that does not fit
 * even so is refused (checks.ts).
 */
export const LONG_NAME_PX = 12;
/** Room kept between a long name and the bar's outline, px. */
const LONG_NAME_PAD = 4;

/** The size a bar's name is drawn at, when not the column's own 14px. */
export function namePxOf(name: string): number | undefined {
  return name.length > 8 ? LONG_NAME_PX : undefined;
}

/** Does a bar's name fit its column: 8 letters or fewer, or (large type only) a longer name at LONG_NAME_PX. */
export function nameFits(scene: BarScene, name: string): boolean {
  if (name.length <= 8) return true;
  return !!scene.large && textPx(name, LONG_NAME_PX) <= NAME_W - LONG_NAME_PAD;
}

/** Width of a label in this type: in a part, on a brace, a tag or a chip. */
export function labelWidthIn(text: string, t: BarType): number {
  return t === FIRST_TYPE ? labelWidth(text) : textPx(text, t.label) + 6;
}

/** Does this label fit in a part this wide, in this type? */
export function fitsPartIn(text: string, w: number, t: BarType): boolean {
  return labelWidthIn(text, t) <= w;
}

/** Width of a ledger line in this type, with room for the tick. */
export function ledgerWidthIn(text: string, t: BarType): number {
  return t === FIRST_TYPE ? ledgerWidth(text) : textPx(text, t.ledger) + 30;
}

/** Width of the card or the note in this type. */
export function stripWidthIn(text: string, t: BarType): number {
  return t === FIRST_TYPE ? stripWidth(text) : textPx(text, t.strip) + 26;
}

/** A gap's label in this type: "20 more" when it fits, else "…". */
export function gapLabelIn(p: BarPart, w: number, t: BarType): string {
  if (t === FIRST_TYPE) return gapLabel(p, w);
  const text = `${p.gap} more`;
  // A run drawn short keeps room for its break mark beside the words, else it shows "…".
  const fits = p.gap !== undefined && fitsPartIn(text, w, t) && (!p.drawn || breakMarkXIn(w, text, t) !== null);
  return fits ? text : '…';
}

/** Where a break mark goes beside a label in this type (as breakMarkX). */
export function breakMarkXIn(w: number, label: string | undefined, t: BarType): number | null {
  if (t === FIRST_TYPE) return breakMarkX(w, label);
  const lw = label ? labelWidthIn(label, t) : 0;
  const x = Math.round(w / 2 + lw / 2 + BREAK_W / 2 + 2);
  return x + BREAK_W / 2 <= w - 2 ? x : null;
}

/** A brace label's left edge in this type, kept on a board `boardW` wide. */
export function braceLabelXIn(g: BraceGeom, text: string, t: BarType, boardW = BOARD_W): number {
  const w = labelWidthIn(text, t);
  return Math.max(0, Math.min(boardW - w, g.x + g.w / 2 - w / 2));
}

/** The scale group of a bar (a scene without groups has one, ''). */
export function scaleOf(scene: BarScene, barId: string): string {
  return scene.bars.find((b) => b.id === barId)?.scale ?? '';
}

/** The value of one unit of size on a bar's scale. */
export function perUnitOf(scene: BarScene, barId: string): Q {
  const id = scaleOf(scene, barId);
  return scene.scales?.find((g) => g.id === id)?.perUnit ?? scene.perUnit;
}

/** How values on a bar's scale are written. */
export function unitOf(scene: BarScene, barId: string): BarUnit {
  const id = scaleOf(scene, barId);
  return scene.scales?.find((g) => g.id === id)?.unit ?? scene.unit;
}

/** The value per unit for a card on a scale group (absent: the scene's). */
export function cardPerUnit(scene: BarScene, scale: string | undefined): Q {
  return (scale !== undefined ? scene.scales?.find((g) => g.id === scale)?.perUnit : undefined) ?? scene.perUnit;
}

/** Room between two scale groups, with the rule across its middle. */
export const RULE_GAP = 14;
/** Room between two chips. */
const CHIP_GAP = 10;
/** Every text a chip is written with in the scene. */
function chipTexts(scene: BarScene, id: string): string[] {
  return framesOf(scene).flatMap((f) => (f.chip && f.chip.id === id ? [f.chip.text] : []));
}

/** A chip's width: its longest text, padded. */
export function chipWidth(scene: BarScene, id: string): number {
  const t = typeOf(scene);
  const longest = chipTexts(scene, id).reduce((m, x) => Math.max(m, textPx(x, t.label)), 0);
  return longest + 28;
}

/** The layout of a scene drawn in large type or with scale groups. */
function groupedLayout(scene: BarScene): BarLayout {
  const t = typeOf(scene);
  const groups: string[] = [];
  for (const b of scene.bars) {
    const g = b.scale ?? '';
    if (groups[groups.length - 1] !== g) groups.push(g);
  }
  const pxOf = new Map<string, number>();
  for (const g of groups) {
    const longest = scene.bars.filter((b) => (b.scale ?? '') === g)
      .reduce((m, b) => Math.max(m, R.toNumber(b.parts.reduce((s2, p) => R.add(s2, drawnUnits(p)), R.ZERO))), 0);
    pxOf.set(g, longest > 0 ? BAR_W / longest : 0);
  }
  const bars: BarGeom[] = [];
  const braces: BraceGeom[] = [];
  const rules: number[] = [];
  const twoRows = !noteBesideCard(scene, t);
  let y = t.stripH * (twoRows ? 2 : 1);
  let prev: string | null = null;
  for (const b of scene.bars) {
    const g = b.scale ?? '';
    if (prev !== null && g !== prev) {
      rules.push(y + Math.round(RULE_GAP / 2) - ROW_GAP / 2);
      y += RULE_GAP;
    }
    prev = g;
    const px = pxOf.get(g) ?? 0;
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
        const gg = geomOf(br, y);
        if (gg) braces.push(gg);
      }
      y += t.braceH;
    }
    let tagsY: number | undefined;
    if (b.tags) {
      tagsY = y;
      y += t.tagH;
    }
    bars.push({ id: b.id, y, parts, pxPerUnit: px, ...(tagsY !== undefined ? { tagsY } : {}) });
    y += BAR_H;
    for (const level of ['below', 'below2'] as const) {
      if (!mine.some((br) => br.place === level)) continue;
      for (const br of mine.filter((x) => x.place === level)) {
        const gg = geomOf(br, y);
        if (gg) braces.push(gg);
      }
      y += t.braceH;
    }
    y += ROW_GAP;
  }
  const chips: ChipGeom[] = [];
  if (scene.chips && scene.chips.length > 0) {
    let x = 6;
    for (const c of scene.chips) {
      const w = chipWidth(scene, c.id);
      chips.push({ id: c.id, x, y, w });
      x += w + CHIP_GAP;
    }
    y += t.chipH;
  }
  const lines = ledgerLines(scene);
  const cols: 1 | 2 = lines.every((l) => ledgerWidthIn(l, t) <= BOARD_W / 2 - 4) ? 2 : 1;
  const rows = Math.ceil(lines.length / cols);
  const ledgerY = y + 2;
  const first = bars[0]?.pxPerUnit ?? 0;
  return {
    bars, braces, ledgerY, ledgerCols: cols, ledgerRows: rows, height: ledgerY + rows * t.ledgerRow + 8, pxPerUnit: first,
    ...(rules.length > 0 ? { rules } : {}), ...(chips.length > 0 ? { chips } : {}),
    ...(twoRows ? { noteY: t.stripH } : {}),
  };
}

/** Room left and right of the strip, and between a note and the card. */
export const STRIP_PAD = 6;

/** Every working note fits on the strip row beside the card showing when it is written. */
export function noteBesideCard(scene: BarScene, t: BarType): boolean {
  let card: string | undefined;
  for (const l of scene.lines) {
    for (const f of l.frames) {
      if (f.card) card = f.card.text;
      if (!f.note) continue;
      const cw = card ? stripWidthIn(card, t) : 0;
      if (stripWidthIn(f.note.text, t) + cw + STRIP_PAD * (card ? 3 : 2) > BOARD_W) return false;
    }
  }
  return true;
}

/**
 * Where a bar's earn tags sit: one over each drawn part (not the gap of a run drawn short),
 * centred; when they would touch, one only, over the first part. Empty for a bar without tags.
 */
export function tagSpots(scene: BarScene, layout: BarLayout, barId: string, boardW = BOARD_W): Array<{ part: string; x: number; w: number }> {
  const bar = scene.bars.find((b) => b.id === barId);
  const g = layout.bars.find((b) => b.id === barId);
  if (!bar?.tags || !g) return [];
  const w = labelWidthIn(bar.tags.text, typeOf(scene));
  const spots = bar.parts.flatMap((p) => {
    if (p.gap !== undefined) return [];
    const pg = g.parts.find((x) => x.id === p.id);
    return pg ? [{ part: p.id, x: Math.round(pg.x + pg.w / 2 - w / 2), w }] : [];
  });
  const touch = spots.some((a, i) => i > 0 && spots[i - 1].x + spots[i - 1].w + 2 > a.x);
  const out = touch ? spots.slice(0, 1) : spots;
  return out.map((s) => ({ ...s, x: Math.max(0, Math.min(boardW - s.w, s.x)) }));
}
