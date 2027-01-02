/**
 * The unit ladder after a move, and where everything sits on it at any board size. Both the
 * view (src/components/living/ladder/LadderBoard.tsx) and the truth rules (checks.ts) use
 * these, so what is checked is what is drawn: the checks lay the scene out on the phone board
 * (PHONE_W wide, base type) and refuse anything that does not fit there.
 *
 * One layout function for every size. Top to bottom: the card slots (fact, chip, note,
 * answer card; side by side, or one shared slot showing the latest), the ladder (rungs big to
 * small, the rungs the scene uses full size, the others quiet and tight), the strip with its
 * label row, and the ledger. On a phone the type is the base size (tokens 22px; rung names,
 * step labels, cards, strip labels and ledger 20px; quiet names and "more" labels 15px) and
 * the ledger keeps its latest two lines. On the lesson stage the layout is worked out again
 * at the largest type scale that fits the box; on a wide box the cards and the whole ledger
 * move to a column beside the ladder. Pure, client-safe.
 */

import * as R from '../build/rational';
import type { Q } from '../build/rational';
import type { Cursor } from '../scene';
import { LADDERS, rungIndex, rungOf, type UnitId } from '../units';
import { num } from '../ratio/format';
import type { LadderFrame, LadderScene } from './types';

// ── State ────────────────────────────────────────────────────────────────────

export interface TokenView {
  id: string;
  rung: UnitId;
  value: Q;
  text: string;
  col: number;
  /** The check's copy. */
  check?: boolean;
}

export interface LadderBoardState {
  ladder: boolean;
  strip: boolean;
  tokens: Map<string, TokenView>;
  /** Where the first moved token started (a dashed outline). */
  ghost: { rung: UnitId; col: number; text: string } | null;
  /** Step indexes lit by a fact or a move. */
  lit: Set<number>;
  chip: string | null;
  fact: string | null;
  note: string | null;
  card: string | null;
  /** The card slot written last (a shared slot shows that one). */
  latest: 'chip' | 'fact' | 'card' | null;
  /** Which of the side slot and the note was written last. */
  latestSlot: 'side' | 'note' | null;
  /** The grouping strip is cut into blocks. */
  cut: boolean;
  glasses: number;
  open: boolean;
  perLitre: boolean;
  left: boolean;
  ghostGlass: boolean;
  count: string | null;
  ledger: string[];
  ring: Set<string>;
  /** The ledger line that is ticked, or −1. */
  tick: number;
  frame: LadderFrame | undefined;
}

export function emptyState(): LadderBoardState {
  return {
    ladder: false, strip: false, tokens: new Map(), ghost: null, lit: new Set(), chip: null, fact: null, note: null, card: null,
    latest: null, latestSlot: null, cut: false, glasses: 0, open: false, perLitre: false, left: false, ghostGlass: false,
    count: null, ledger: [], ring: new Set(), tick: -1, frame: undefined,
  };
}

const text = (v: Q) => num(v) ?? '?';

/** The step between two adjacent rungs (the index of the bigger one). */
export function stepBetween(a: UnitId, b: UnitId): number {
  return Math.min(rungIndex(a), rungIndex(b));
}

/** Apply one frame to a state (in place). */
export function applyFrame(s: LadderBoardState, f: LadderFrame): void {
  for (const r of f.show ?? []) {
    if (r === 'ladder') s.ladder = true;
    if (r === 'strip') s.strip = true;
  }
  for (const t of f.place ?? []) s.tokens.set(t.id, { id: t.id, rung: t.rung, value: t.value, text: text(t.value), col: t.col });
  if (f.chip) { s.chip = f.chip; s.latest = 'chip'; s.latestSlot = 'side'; }
  if (f.fact) { s.fact = f.fact.text; s.lit.add(f.fact.step); s.latest = 'fact'; s.latestSlot = 'side'; }
  if (f.note) { s.note = f.note; s.latestSlot = 'note'; }
  if (f.move) {
    const t = s.tokens.get(f.move.token);
    if (t) {
      if (!s.ghost) s.ghost = { rung: t.rung, col: t.col, text: t.text };
      s.lit.add(stepBetween(t.rung, f.move.to));
      s.tokens.set(t.id, { ...t, rung: f.move.to, value: f.move.value, text: text(f.move.value) });
    }
  }
  if (f.back) {
    const t = s.tokens.get(f.back.token);
    if (t) s.tokens.set(f.back.id, { id: f.back.id, rung: f.back.to, value: f.back.value, text: text(f.back.value), col: t.col, check: true });
  }
  if (f.join) {
    for (const id of f.join.tokens) s.tokens.delete(id);
    const t = f.join.into;
    s.tokens.set(t.id, { id: t.id, rung: t.rung, value: t.value, text: text(t.value), col: t.col });
  }
  if (f.split) {
    s.tokens.delete(f.split.token);
    for (const t of f.split.into) s.tokens.set(t.id, { id: t.id, rung: t.rung, value: t.value, text: text(t.value), col: t.col });
  }
  if (f.group) s.cut = true;
  if (f.fill) {
    if (f.fill.glasses !== undefined) s.glasses = f.fill.glasses;
    if (f.fill.open) s.open = true;
    if (f.fill.perLitre) s.perLitre = true;
    if (f.fill.left) s.left = true;
    if (f.fill.ghost) s.ghostGlass = true;
  }
  if (f.card) { s.card = f.card.text; s.latest = 'card'; s.latestSlot = 'side'; }
  if (f.count) s.count = f.count.text;
  if (f.ledger) s.ledger.push(f.ledger);
  for (const r of f.ring ?? []) s.ring.add(r);
  if (f.tick) s.tick = s.ledger.length - 1;
  s.frame = f;
}

export function framesOf(scene: LadderScene): LadderFrame[] {
  return scene.lines.flatMap((l) => l.frames);
}

/** The board after the frame at `cursor` (frame −1: before the scene's first frame). */
export function ladderBoardAt(scene: LadderScene, cursor: Cursor): LadderBoardState {
  const s = emptyState();
  scene.lines.forEach((line, l) => line.frames.forEach((f, i) => {
    if (l < cursor.line || (l === cursor.line && i <= cursor.frame)) applyFrame(s, f);
  }));
  if (cursor.frame < 0) s.frame = undefined;
  return s;
}

export function ledgerLines(scene: LadderScene): string[] {
  return framesOf(scene).flatMap((f) => (f.ledger ? [f.ledger] : []));
}

/** The text on the right of the strip's label row. */
export function stripRight(scene: LadderScene, s: Pick<LadderBoardState, 'left' | 'ghostGlass'>): string | null {
  if (scene.group) return `${text(scene.group.whole)} ${rungOf(scene.group.unit).short}`;
  const fl = scene.fill;
  if (!fl) return null;
  if (s.ghostGlass) return `needs ${text(R.mul(fl.glass, R.q(fl.glasses + 1)))} ml`;
  if (s.left) return `${text(fl.left)} ml left`;
  return `${text(fl.whole)} ml`;
}

/** The text on the left of the strip's label row. */
export function stripLeft(scene: LadderScene, s: Pick<LadderBoardState, 'cut' | 'count'>): string | null {
  if (scene.group) return s.cut ? `${scene.group.count} lots of ${text(scene.group.block)} ${rungOf(scene.group.unit).short}` : null;
  return s.count;
}

// ── Geometry ─────────────────────────────────────────────────────────────────

export const PHONE_W = 340;
export const PHONE_MAX_H = 300;
/** Boards at least this wide are the lesson stage (larger type); below, the phone layout. */
export const STAGE_FROM = 560;
/** Boards at least this wide put the cards and ledger in a column beside the ladder. */
export const SIDE_FROM = 760;
const F_MAX = 2.2;
/** The thinnest a strip part may be drawn (the tape primitive's MIN_PART_PX). */
export const MIN_PART = 6;

export const BASE = {
  token: 22,
  name: 20,
  quiet: 15,
  step: 20,
  card: 20,
  ledger: 20,
  label: 20,
  strip: 20,
  more: 20,
} as const;

export type Fonts = { -readonly [K in keyof typeof BASE]: number };

export function numW(t: string, px: number): number {
  return Math.ceil(t.length * px * 0.6);
}
export function wordW(t: string, px: number): number {
  return Math.ceil(t.length * px * 0.56);
}

export interface Box { x: number; y: number; w: number; h: number }

export interface RungGeom { unit: UnitId; short: string; y: number; h: number; used: boolean }
export interface StepGeom { i: number; y: number; h: number; used: boolean; factor: number }

export interface StripPart {
  kind: 'block' | 'gap' | 'glass' | 'litre' | 'left' | 'ghost';
  x: number;
  w: number;
  /** The index of this block, glass or litre in the whole run (the last is count − 1). */
  index: number;
  label?: string;
  /** Drawn short (a break mark): the leftover sliver. */
  short?: boolean;
}

export interface LadderLayout {
  w: number;
  h: number;
  f: number;
  fonts: Fonts;
  mode: 'band' | 'side';
  pad: number;
  rungs: RungGeom[];
  steps: StepGeom[];
  ladder: Box;
  nameW: number;
  railX: number;
  /** x of the up and down step labels. */
  upX: number;
  downX: number;
  /** Centre x of each token column, and the token pill size. */
  cols: number[];
  tokW: number;
  tokH: number;
  /** The card slots: 'side' (chip, fact, card) and 'note'; `shared` when one slot shows the latest. */
  side: Box | null;
  note: Box | null;
  shared: boolean;
  strip: Box | null;
  parts: StripPart[];
  labelRow: Box | null;
  ledger: Box;
  ledgerRowH: number;
  /** How many ledger lines are on show (the latest). */
  keep: number;
  misfits: string[];
}

interface Texts {
  tokens: string[];
  side: string[];
  notes: string[];
  ledger: string[];
  labels: string[];
}

function textsOf(scene: LadderScene): Texts {
  const out: Texts = { tokens: [], side: [], notes: [], ledger: [], labels: [] };
  for (const f of framesOf(scene)) {
    for (const t of f.place ?? []) out.tokens.push(text(t.value));
    if (f.move) out.tokens.push(text(f.move.value));
    if (f.back) out.tokens.push(text(f.back.value));
    if (f.join) out.tokens.push(text(f.join.into.value));
    for (const t of f.split?.into ?? []) out.tokens.push(text(t.value));
    for (const l of Object.values(f.ask?.lopsided ?? {})) if (l.token) out.tokens.push(l.token.text);
    if (f.chip) out.side.push(f.chip);
    if (f.fact) out.side.push(f.fact.text);
    if (f.card) out.side.push(f.card.text);
    if (f.note) out.notes.push(f.note);
    if (f.ledger) out.ledger.push(f.ledger + ' ✓');
    if (f.count) out.labels.push(f.count.text);
  }
  return out;
}

/** Steps the scene lights or crosses. */
export function usedSteps(scene: LadderScene): Set<number> {
  const used = new Set<number>();
  const at = new Map<string, UnitId>();
  for (const f of framesOf(scene)) {
    for (const t of f.place ?? []) at.set(t.id, t.rung);
    if (f.fact) used.add(f.fact.step);
    if (f.move) { const r = at.get(f.move.token); if (r) used.add(stepBetween(r, f.move.to)); at.set(f.move.token, f.move.to); }
    if (f.join) at.set(f.join.into.id, f.join.into.rung);
    for (const t of f.split?.into ?? []) at.set(t.id, t.rung);
  }
  return used;
}

function scaled(f: number): Fonts {
  const o = {} as Fonts;
  for (const k of Object.keys(BASE) as Array<keyof Fonts>) o[k] = Math.round(BASE[k] * f);
  return o;
}

function tryLayout(scene: LadderScene, W: number, H: number, f: number, side: boolean, phone: boolean): LadderLayout {
  const fonts = scaled(f);
  const misfits: string[] = [];
  const pad = Math.round(6 * f);
  const gap = Math.round(6 * f);
  const T = textsOf(scene);
  const lad = LADDERS[scene.family];
  const used = usedSteps(scene);
  const usedRung = (i: number) => used.has(i) || used.has(i - 1);

  // Ladder, horizontally.
  const nameW = Math.max(...lad.rungs.map((r) => wordW(r.short, fonts.name)));
  const railX = pad + nameW + Math.round(10 * f);
  const labelTexts = lad.steps.map((s) => [`↑ ÷ ${s}`, `↓ × ${s}`]);
  const upW = Math.max(...labelTexts.filter((_, i) => used.has(i)).map(([u]) => numW(u, fonts.step)), 0);
  const downW = Math.max(...labelTexts.filter((_, i) => used.has(i)).map(([, d]) => numW(d, fonts.step)), 0);
  const upX = railX + Math.round(12 * f);
  const downX = upX + upW + Math.round(12 * f);
  const tokW = Math.max(...T.tokens.map((t) => numW(t, fonts.token)), numW('00', fonts.token)) + Math.round(20 * f);
  const tokH = Math.round(fonts.token * 1.3);
  const nCols = Math.max(1, ...framesOf(scene).flatMap((fr) => [...(fr.place ?? []), ...(fr.split?.into ?? [])].map((t) => t.col + 1)));
  const colGap = Math.round(10 * f);
  const cols = Array.from({ length: nCols }, (_, c) => railX + Math.round(14 * f) + tokW / 2 + c * (tokW + colGap));
  const ladderRight = Math.max(downX + downW, cols[cols.length - 1] + tokW / 2) + pad;

  // Card slots.
  const slotPadX = Math.round(10 * f);
  const sideW = T.side.length ? Math.max(...T.side.map((t) => wordW(t, fonts.card))) + 2 * slotPadX : 0;
  const noteW = T.notes.length ? Math.max(...T.notes.map((t) => numW(t, fonts.card))) + 2 * slotPadX : 0;
  const slotH = Math.round(fonts.card * 1.2 + 6 * f);
  const ledgerRowH = Math.round(fonts.ledger * 1.25);
  const ledgerW = T.ledger.length ? Math.max(...T.ledger.map((t) => numW(t, fonts.ledger))) : 0;

  let y = pad;
  let sideBox: Box | null = null;
  let noteBox: Box | null = null;
  let shared = false;
  let colX = 0;
  let colW = 0;
  if (side) {
    colW = Math.max(sideW, noteW, ledgerW + 2 * slotPadX);
    colX = W - pad - colW;
    if (colX < ladderRight + gap) misfits.push('the card column overlaps the ladder');
  } else if (sideW + noteW > 0) {
    if (sideW && noteW && sideW + noteW + gap <= W - 2 * pad) {
      sideBox = { x: pad, y, w: sideW, h: slotH };
      noteBox = { x: W - pad - noteW, y, w: noteW, h: slotH };
    } else {
      const w = Math.max(sideW, noteW);
      if (w > W - 2 * pad) misfits.push('a card is wider than the board');
      sideBox = { x: pad, y, w, h: slotH };
      noteBox = noteW ? sideBox : null;
      shared = !!(sideW && noteW);
      if (!sideW) { noteBox = sideBox; sideBox = null; }
    }
    y += slotH + gap;
  }

  // Ladder, vertically.
  const rungs: RungGeom[] = [];
  const steps: StepGeom[] = [];
  const top = y;
  lad.rungs.forEach((r, i) => {
    const full = usedRung(i);
    const h = full ? tokH : Math.round(fonts.quiet * 1.2);
    rungs.push({ unit: r.unit, short: r.short, y, h, used: full });
    y += h;
    if (i < lad.steps.length) {
      const su = used.has(i);
      const sh = su ? Math.round(fonts.step * 1.25) : Math.round(6 * f);
      steps.push({ i, y, h: sh, used: su, factor: lad.steps[i] });
      y += sh;
    }
  });
  const ladderBox: Box = { x: pad, y: top, w: ladderRight - pad, h: y - top };
  y += gap;

  // Strip.
  const stripW = (side ? colX - gap : W) - 2 * pad;
  let strip: Box | null = null;
  let labelRow: Box | null = null;
  let parts: StripPart[] = [];
  if (scene.group || scene.fill) {
    const h = Math.round(fonts.strip * 1.4);
    strip = { x: pad, y, w: stripW, h };
    parts = scene.group ? groupParts(scene, stripW, fonts, f, misfits) : fillParts(scene, stripW, fonts, f, misfits);
    y += h + Math.round(4 * f);
    const lh = Math.round(fonts.label * 1.25);
    labelRow = { x: pad, y, w: stripW, h: lh };
    const lefts = scene.group ? [stripLeft(scene, { cut: true, count: null }) ?? ''] : T.labels;
    const rights = [stripRight(scene, { left: false, ghostGlass: false }), stripRight(scene, { left: true, ghostGlass: false }), stripRight(scene, { left: true, ghostGlass: true })].filter((t): t is string => !!t);
    const lw = Math.max(0, ...lefts.map((t) => wordW(t, fonts.label)));
    const rw = Math.max(0, ...rights.map((t) => wordW(t, fonts.label)));
    if (lw + rw + gap > stripW) misfits.push('the strip labels do not fit side by side');
    y += lh + gap;
  }

  // Ledger.
  let keep = T.ledger.length;
  let ledger: Box;
  if (side) {
    let cy = pad;
    const slots: Box[] = [];
    if (sideW) { sideBox = { x: colX, y: cy, w: colW, h: slotH }; slots.push(sideBox); cy += slotH + gap; }
    if (noteW) { noteBox = { x: colX, y: cy, w: colW, h: slotH }; slots.push(noteBox); cy += slotH + gap; }
    ledger = { x: colX + slotPadX, y: cy, w: colW - slotPadX, h: keep * ledgerRowH };
    if (cy + ledger.h + pad > H) misfits.push('the card column is taller than the board');
    if (ledgerW > colW) misfits.push('a ledger line is wider than the column');
  } else {
    if (phone) keep = Math.min(keep, 2);
    else {
      const room = Math.floor((H - y - pad) / ledgerRowH);
      keep = Math.min(keep, Math.max(2, room));
    }
    ledger = { x: pad, y, w: W - 2 * pad, h: keep * ledgerRowH };
    if (ledgerW > W - 2 * pad) misfits.push('a ledger line is wider than the board');
    y += ledger.h;
  }
  const h = Math.max(y + pad, side ? ledger.y + ledger.h + pad : 0);
  if (ladderRight > (side ? colX : W)) misfits.push('the ladder is wider than the board');
  return {
    w: W, h, f, fonts, mode: side ? 'side' : 'band', pad, rungs, steps, ladder: ladderBox, nameW, railX, upX, downX, cols, tokW, tokH,
    side: sideBox, note: noteBox, shared, strip, parts, labelRow, ledger, ledgerRowH, keep, misfits,
  };
}

function groupParts(scene: LadderScene, W: number, fonts: Fonts, f: number, misfits: string[]): StripPart[] {
  const g = scene.group as NonNullable<LadderScene['group']>;
  const label = text(g.block);
  const minW = numW(label, fonts.strip) + Math.round(8 * f);
  const parts: StripPart[] = [];
  if (g.count * minW <= W && g.count <= 12) {
    const w = W / g.count;
    for (let i = 0; i < g.count; i++) parts.push({ kind: 'block', x: i * w, w, index: i, label });
    return parts;
  }
  const more = `${g.count - 4} more`;
  const gapW = wordW(more, fonts.more) + Math.round(12 * f);
  const w = (W - gapW) / 4;
  if (w < minW) misfits.push(`the strip's blocks are too thin for their labels (${Math.floor(w)} px)`);
  for (let i = 0; i < 3; i++) parts.push({ kind: 'block', x: i * w, w, index: i, label });
  parts.push({ kind: 'gap', x: 3 * w, w: gapW, index: -1, label: more });
  parts.push({ kind: 'block', x: 3 * w + gapW, w, index: g.count - 1, label });
  return parts;
}

function fillParts(scene: LadderScene, W: number, fonts: Fonts, f: number, misfits: string[]): StripPart[] {
  const fl = scene.fill as NonNullable<LadderScene['fill']>;
  const parts: StripPart[] = [];
  if (fl.route === 'perLitre') {
    const L = fl.litres ?? 0;
    const k = fl.perLitre ?? 1;
    const minW = Math.max(k * MIN_PART + 4, numW(String(k), fonts.strip) + Math.round(10 * f));
    if (L * minW <= W && L <= 10) {
      const w = W / L;
      for (let i = 0; i < L; i++) parts.push({ kind: 'litre', x: i * w, w, index: i, label: String(k) });
      return parts;
    }
    const more = `${L - 4} more`;
    const gapW = wordW(more, fonts.more) + Math.round(12 * f);
    const w = (W - gapW) / 4;
    if (w < minW) misfits.push(`the litres are too thin for their glasses (${Math.floor(w)} px)`);
    for (let i = 0; i < 3; i++) parts.push({ kind: 'litre', x: i * w, w, index: i, label: String(k) });
    parts.push({ kind: 'gap', x: 3 * w, w: gapW, index: -1, label: more });
    parts.push({ kind: 'litre', x: 3 * w + gapW, w, index: L - 1, label: String(k) });
    return parts;
  }
  const q = fl.glasses;
  const leftover = fl.route === 'leftover';
  const sliver = leftover ? Math.round(14 * f) : 0;
  const ghostGap = leftover ? Math.round(6 * f) : 0;
  const minW = Math.round(14 * f);
  let x = 0;
  let glassW: number;
  if (q <= 12 && (q + (leftover ? 1 : 0)) * minW + sliver + ghostGap <= W) {
    glassW = (W - sliver - ghostGap) / (q + (leftover ? 1 : 0));
    for (let i = 0; i < q; i++) { parts.push({ kind: 'glass', x, w: glassW, index: i }); x += glassW; }
  } else {
    const more = `${q - 4} more`;
    const gapW = wordW(more, fonts.more) + Math.round(12 * f);
    glassW = (W - sliver - ghostGap - gapW) / (4 + (leftover ? 1 : 0));
    if (glassW < minW) misfits.push(`the glasses are too thin (${Math.floor(glassW)} px)`);
    for (let i = 0; i < 3; i++) { parts.push({ kind: 'glass', x, w: glassW, index: i }); x += glassW; }
    parts.push({ kind: 'gap', x, w: gapW, index: -1, label: more });
    x += gapW;
    parts.push({ kind: 'glass', x, w: glassW, index: q - 1 });
    x += glassW;
  }
  if (leftover) {
    parts.push({ kind: 'left', x, w: sliver, index: q, short: true });
    x += sliver + ghostGap;
    parts.push({ kind: 'ghost', x, w: glassW, index: q });
  }
  for (const p of parts) if (p.w < MIN_PART && !p.short) misfits.push(`a strip part is too thin to see (${Math.floor(p.w)} px)`);
  return parts;
}

/**
 * Where everything sits on a board w × h. Phone (w < STAGE_FROM): base type, PHONE_W wide.
 * Stage: the largest type scale at which the whole board fits.
 */
export function ladderLayout(scene: LadderScene, w: number, h: number): LadderLayout {
  if (w < STAGE_FROM) {
    const l = tryLayout(scene, PHONE_W, PHONE_MAX_H, 1, false, true);
    if (l.h > PHONE_MAX_H) l.misfits.push(`the board is ${l.h} px tall on a phone (most ${PHONE_MAX_H})`);
    return l;
  }
  const side = w >= SIDE_FROM;
  let best: LadderLayout | null = null;
  for (let f = 1; f <= F_MAX + 1e-9; f += 0.05) {
    const l = tryLayout(scene, w, h, Math.round(f * 100) / 100, side, false);
    if (l.misfits.length > 0 || l.h > h) break;
    best = l;
  }
  if (best) return best;
  if (side) {
    const band = tryLayout(scene, w, h, 1, false, false);
    if (band.misfits.length === 0 && band.h <= h) return band;
  }
  return tryLayout(scene, w, h, 1, false, false);
}

/** What the truth rules refuse about the phone layout. */
export function phoneMisfits(scene: LadderScene): string[] {
  return ladderLayout(scene, PHONE_W, PHONE_MAX_H).misfits;
}
