/**
 * The counting board's layout, in board units (the board sizing contract: the top of
 * src/components/living/LivingScene.tsx). Pure: no React, no DOM.
 *
 * Everything the scene will ever show is laid out from the start (picture, every row,
 * the check), so nothing shifts as the lesson plays. One unit `u` is the size of a number
 * a child reads in a row; the board picks the largest u (20 to 44 px) at which the whole
 * scene fits its box, so a phone gets 20 to 24 px numbers and a laptop about twice that.
 *
 * Two arrangements:
 *   phone   (box under 560 px wide): picture, then the rows under it. A card (the fence
 *           post, or the check's list) is laid over the picture when it shows.
 *   stage   (560 px and wider): picture across the top; rows on the left and the card on
 *           the right. The page tower sits to the left of its rows.
 */

import type { CountRow, CountScene } from '@/lib/living/counting/types';

/** Measures a text's width at a size; an estimate is used until the page can measure. */
export type Measure = (text: string, px: number) => number;

/** A generous estimate for bold display digits, before the real font is measured. */
export const estimate: Measure = (text, px) => Math.ceil(text.length * px * 0.62) + 2;

export const STAGE_FROM = 560;
export const MIN_U = 20;
export const MAX_U = 44;

export interface Fonts {
  /** Numbers in rows and on the picture. */
  num: number;
  /** Choice chips, list chips, the tiny fence strip. */
  chip: number;
  /** Quiet labels: first, last, Th H T O, tally marks. */
  label: number;
  /** The number of choices written in a box. */
  count: number;
}

export function fontsFor(u: number): Fonts {
  return {
    num: u,
    chip: Math.max(20, Math.round(u * 0.92)),
    // Words a child reads (first, last, Th H T O) are 20 px or more, like the numbers.
    label: Math.max(20, Math.round(u * 0.64)),
    count: Math.round(u * 1.3),
  };
}

export function padOf(u: number): number {
  return Math.max(8, Math.round(u * 0.45));
}

// ── Rows ────────────────────────────────────────────────────────────────────

/** Gap between tokens in a row, and between two rows on one line. */
export const TOKEN_GAP = 0.3;
export const PAIR_GAP = 1.2;

export function rowWidth(r: CountRow, u: number, f: Fonts, measure: Measure): number {
  let w = 0;
  r.tokens.forEach((t, i) => {
    if (i > 0) w += u * TOKEN_GAP;
    w += measure(t.text, t.role === 'label' ? f.label : f.num);
  });
  // Room for the ring round the answer and the tick after a check.
  return w + u * 1.6;
}

/** The rows as visual lines: a row marked `pair` joins the line before it when both fit. */
export function ledgerLines(rows: CountRow[], width: number, u: number, f: Fonts, measure: Measure): string[][] {
  const lines: string[][] = [];
  let lineW = 0;
  for (const r of rows) {
    const w = rowWidth(r, u, f, measure);
    const last = lines[lines.length - 1];
    if (r.pair && last && lineW + u * PAIR_GAP + w <= width) {
      last.push(r.id);
      lineW += u * PAIR_GAP + w;
    } else {
      lines.push([r.id]);
      lineW = w;
    }
  }
  return lines;
}

export function lineHeightOf(u: number): number {
  return Math.round(u * 1.42);
}

// ── Chip grids (lists) ──────────────────────────────────────────────────────

export interface GridGeom {
  chipW: number;
  chipH: number;
  /** Room under a chip for its tally number or struck note. */
  noteH: number;
  perRow: number;
  gap: number;
  rows: number;
  width: number;
  height: number;
}

/** A struck chip's note in the digit hunt: "7 × 11" (thin spaces, one line). */
export function huntNote(a: number, b: number): string {
  return `${a}\u2009×\u2009${b}`;
}

export function gridGeom(numbers: number[], width: number, u: number, f: Fonts, measure: Measure, notes: boolean, noteTexts: string[] = []): GridGeom {
  const widest = Math.max(...numbers.map((n) => measure(String(n), f.chip)));
  // A chip is at least as wide as the widest note under it, so notes side by side never meet.
  const noteW = noteTexts.length ? Math.max(...noteTexts.map((t) => measure(t, f.label))) : 0;
  const chipW = Math.round(Math.max(widest + u * 0.7, noteW + 2));
  const chipH = Math.round(f.chip * 1.45);
  // Room for a 20 px note ("3 × 9") under its chip, clear of the next row.
  const noteH = notes ? Math.round(f.label * 1.6) : 0;
  const gap = Math.round(u * 0.3);
  const perRow = Math.max(1, Math.min(6, Math.floor((width + gap) / (chipW + gap))));
  const rows = Math.ceil(numbers.length / perRow);
  return {
    chipW, chipH, noteH, perRow, gap, rows,
    width: Math.min(numbers.length, perRow) * (chipW + gap) - gap,
    height: rows * (chipH + noteH) + (rows - 1) * gap,
  };
}

// ── The range strip ─────────────────────────────────────────────────────────

export interface StripGeom {
  width: number;
  height: number;
  m: number;
  xOf: (v: number) => number;
  /** The dots drawn: value and x. A short run has a break after the fourth dot. */
  dots: Array<{ v: number; x: number }>;
  breakAfter: number | null;
  yLabel: number;
  yNum: number;
  yStep: number;
  yLine: number;
  arcH: number;
  postH: number;
  yPostNum: number;
}

export function stripGeom(scene: CountScene, width: number, u: number, f: Fonts): StripGeom {
  const r = scene.range!;
  const m = Math.round(u * 1.4);
  const span = Math.max(1, r.to - r.from);
  const xOf = (v: number) => m + ((v - r.from) / span) * (width - 2 * m);
  let dots: Array<{ v: number; x: number }>;
  let breakAfter: number | null = null;
  if (r.drawn === 'all') {
    dots = [];
    for (let v = r.first; v <= r.last; v += r.step) dots.push({ v, x: xOf(v) });
  } else {
    const a = xOf(r.first);
    const b = xOf(r.last);
    const s = Math.min(u * 1.6, (b - a) / 6);
    dots = [0, 1, 2, 3].map((i) => ({ v: r.first + i * r.step, x: a + i * s }));
    dots.push({ v: r.last - r.step, x: b - s }, { v: r.last, x: b });
    breakAfter = 3;
  }
  const spacing = dots.length > 1 ? dots[1].x - dots[0].x : u;
  const arcH = Math.max(6, Math.min(u * 0.6, spacing * 0.45));
  const yLabel = Math.round(f.label * 1.05);
  const yNum = yLabel + Math.round(u * 1.12);
  const yStep = yNum + Math.round(f.chip * 1.12);
  const yLine = yStep + Math.round(u * 0.25 + arcH);
  const postH = Math.round(u * 0.55);
  const yPostNum = yLine + postH + Math.round(u * 1.02);
  return { width, height: yPostNum + Math.round(u * 0.3), m, xOf, dots, breakAfter, yLabel, yNum, yStep, yLine, arcH, postH, yPostNum };
}

/** The fence-post card: three dots, two jumps, and "2 jumps, 3 numbers". */
export function cardGeom(scene: CountScene, u: number, f: Fonts, measure: Measure): { width: number; height: number } {
  const r = scene.range!;
  const caption = measure('2 jumps, 3 numbers', f.chip);
  const nums = r.fence.reduce((t, n) => t + measure(String(n), f.chip), 0) + u * 2.4;
  const width = Math.round(Math.max(caption, nums) + u * 1.2);
  const height = Math.round(f.chip * 1.2 + u * 1.0 + f.chip * 1.3 + u * 0.9);
  return { width, height };
}

// ── Digit slots and the greatest number ─────────────────────────────────────

export interface SlotsGeom {
  colW: number;
  gapC: number;
  box: number;
  poolH: number;
  /** Under the pool: "not first" under the 0. */
  poolNoteH: number;
  tile: number;
  headH: number;
  choicesH: number;
  /** The whole run of n-digit numbers (the halving check). */
  runH: number;
  height: number;
  rowW: number;
}

export function chipsPerRow(colW: number, u: number, f: Fonts): number {
  const chipW = f.chip * 0.62 + u * 0.55;
  const g = u * 0.2;
  return Math.max(1, Math.floor((colW + g) / (chipW + g)));
}

export function slotsGeom(scene: CountScene, width: number, u: number, f: Fonts, measure: Measure): SlotsGeom {
  const L = scene.slots ? scene.slots.length : scene.greatest!.digits.length;
  const gapC = Math.round(u * 0.35);
  const colW = Math.floor(Math.min((width - (L - 1) * gapC) / L, u * 4.4));
  const box = Math.round(Math.min(colW, u * 2.2));
  const pool = scene.slots?.pool ?? scene.greatest?.pool;
  const tile = Math.round(u * 1.3);
  const poolH = pool ? tile + Math.round(u * 0.3) : 0;
  const poolNoteH = scene.slots?.pool?.includes(0) ? Math.round(f.label * 1.25) : 0;
  const headH = Math.round(f.label * 1.35);
  let choicesH = 0;
  if (scene.slots) {
    const per = chipsPerRow(colW, u, f);
    const lines = Math.max(...scene.slots.slots.map((s) => (s.choices.kind === 'digits' ? Math.ceil(s.choices.digits.length / per) : 1)));
    choicesH = Math.round(u * 0.25 + lines * f.chip * 1.32);
  }
  let runH = 0;
  if (scene.slots?.check.kind === 'halve') runH = Math.round(u * 0.4 + f.num * 1.6);
  const rowW = L * colW + (L - 1) * gapC;
  void measure;
  return { colW, gapC, box, poolH, poolNoteH, tile, headH, choicesH, runH, rowW, height: poolH + poolNoteH + headH + box + choicesH + runH };
}

// ── Page bands ──────────────────────────────────────────────────────────────

export interface BandsGeom {
  blockW: number;
  blockH: number;
  digitBox: number;
  width: number;
  height: number;
}

export function bandsGeom(scene: CountScene, u: number, f: Fonts, measure: Measure): BandsGeom {
  const p = scene.pages!;
  const blockW = Math.round(Math.max(...p.bands.map((b) => measure(`${b.lo} to ${b.hi}`, f.num))) + u * 0.9);
  const blockH = Math.round(u * 1.5);
  const digitBox = Math.round(f.chip * 1.25);
  const width = blockW + Math.round(u * 0.5) + 3 * digitBox + 4;
  return { blockW, blockH, digitBox, width, height: p.bands.length * blockH };
}

// ── The digit hunt ──────────────────────────────────────────────────────────

export function huntHeight(scene: CountScene, width: number, u: number, f: Fonts, measure: Measure): number {
  let h = 0;
  for (const b of scene.hunt!.bands) {
    h += Math.round(f.label * 1.4);
    h += gridGeom(b.chips, width, u, f, measure, true, b.struck.map((s) => huntNote(s.factors[0], s.factors[1]))).height + Math.round(u * 0.35);
  }
  return h;
}

// ── Pairs: dots on a ring ───────────────────────────────────────────────────

export interface PairsGeom {
  width: number;
  height: number;
  /** The ring's centre and radius. */
  cx: number;
  cy: number;
  r: number;
  dot: number;
  /** Each dot's place, the first at the top, going round clockwise. */
  pts: Array<{ x: number; y: number }>;
  /** Where each dot's letter (or, the other way round, its number) sits, outside the ring. */
  labels: Array<{ x: number; y: number }>;
}

export function pairsGeom(scene: CountScene, width: number, u: number, f: Fonts): PairsGeom {
  const p = scene.pairs!;
  // Named dots carry their letter; dots that arrive one at a time carry their number.
  const named = !!p.names || !!p.grow;
  // Room round the ring for the letters (a label font high) or just the dots.
  const margin = named ? Math.round(f.label * 1.3) : Math.round(u * 0.4);
  const side = Math.round(Math.min(width, u * 7.5));
  const r = Math.max(u * 1.5, side / 2 - margin);
  const cx = width / 2;
  const cy = margin + r;
  const pts: Array<{ x: number; y: number }> = [];
  const labels: Array<{ x: number; y: number }> = [];
  for (let i = 0; i < p.n; i++) {
    const a = -Math.PI / 2 + (2 * Math.PI * i) / p.n;
    pts.push({ x: cx + r * Math.cos(a), y: cy + r * Math.sin(a) });
    const lr = r + f.label * 0.75;
    labels.push({ x: cx + lr * Math.cos(a), y: cy + lr * Math.sin(a) + f.label * 0.35 });
  }
  return { width, height: Math.round(cy + r + margin), cx, cy, r, dot: Math.max(5, Math.round(u * 0.24)), pts, labels };
}

// ── The whole board ─────────────────────────────────────────────────────────

/** What the card beside the rows (or over the picture on a phone) holds. */
export type SideKind = 'list' | 'card';

export interface BoardLayout {
  u: number;
  f: Fonts;
  pad: number;
  wide: boolean;
  /** The picture's box (inside the padding). */
  pictureW: number;
  pictureH: number;
  /** The rows. */
  ledgerX: number;
  ledgerY: number;
  ledgerW: number;
  lines: string[][];
  lineH: number;
  /** The card: on the stage beside the rows; on a phone over the picture. */
  side: { x: number; y: number; w: number; h: number } | null;
  /** The check's list, if the scene has one (range list, slots group or all). */
  checkList: { id: string; numbers: number[] } | null;
  /** The page tower, to the left of its rows on the stage. */
  towerW: number;
  /** Everything fits the box at this u. */
  fits: boolean;
  height: number;
}

export function checkListOf(scene: CountScene): { id: string; numbers: number[] } | null {
  const rc = scene.range?.check;
  if (rc?.kind === 'list') return { id: 'terms', numbers: rc.terms };
  const sc = scene.slots?.check;
  if (sc?.kind === 'group') return { id: 'group', numbers: sc.group };
  if (sc?.kind === 'list') return { id: 'all', numbers: sc.numbers };
  return null;
}

function layoutAt(scene: CountScene, W: number, H: number, u: number, measure: Measure, towerBeside = true): BoardLayout {
  const f = fontsFor(u);
  const pad = padOf(u);
  const wide = W >= STAGE_FROM;
  const innerW = W - 2 * pad;
  const gap = Math.round(u * 0.45);
  const lineH = lineHeightOf(u);
  const checkList = checkListOf(scene);
  const hasCard = scene.shape === 'range';
  let pictureH = 0;
  let towerW = 0;
  let ledgerX = pad;
  let ledgerW = innerW;
  let side: BoardLayout['side'] = null;
  let sideH = 0;
  let sideW = 0;

  // The card's size: the fence card and/or the check's list (they never show together).
  if (hasCard || checkList) {
    const listW = wide ? innerW * 0.42 : innerW;
    if (checkList) {
      const g = gridGeom(checkList.numbers, listW - u, u, f, measure, true);
      sideW = Math.max(sideW, g.width + u);
      sideH = Math.max(sideH, g.height + u);
    }
    if (hasCard) {
      const c = cardGeom(scene, u, f, measure);
      sideW = Math.max(sideW, c.width);
      sideH = Math.max(sideH, c.height);
    }
  }

  if (scene.shape === 'range') pictureH = stripGeom(scene, innerW, u, f).height;
  else if (scene.shape === 'slots' || scene.shape === 'greatest') pictureH = slotsGeom(scene, innerW, u, f, measure).height;
  else if (scene.shape === 'hunt') pictureH = huntHeight(scene, innerW, u, f, measure);
  else if (scene.shape === 'pages') pictureH = bandsGeom(scene, u, f, measure).height;
  else if (scene.shape === 'pairs') pictureH = pairsGeom(scene, innerW, u, f).height;

  let lines: string[][];
  let ledgerY: number;
  let height: number;
  if (scene.shape === 'pages' && wide && towerBeside) {
    const g = bandsGeom(scene, u, f, measure);
    towerW = g.width;
    ledgerX = pad + towerW + Math.round(u * 1.2);
    ledgerW = W - pad - ledgerX;
    lines = ledgerLines(scene.rows, ledgerW, u, f, measure);
    ledgerY = pad;
    height = pad * 2 + Math.max(pictureH, lines.length * lineH);
  } else if (wide && sideW > 0) {
    ledgerW = Math.max(innerW - sideW - u, innerW * 0.5);
    lines = ledgerLines(scene.rows, ledgerW, u, f, measure);
    ledgerY = pad + pictureH + gap;
    side = { x: W - pad - sideW, y: ledgerY, w: sideW, h: sideH };
    height = ledgerY + Math.max(lines.length * lineH, sideH) + pad;
  } else {
    // Phone: the card lies over the picture (it shows once the picture's part is done).
    const zone = sideW > 0 ? Math.max(pictureH, sideH) : pictureH;
    if (sideW > 0) side = { x: pad, y: pad, w: innerW, h: zone };
    lines = ledgerLines(scene.rows, ledgerW, u, f, measure);
    ledgerY = pad + zone + gap;
    height = ledgerY + lines.length * lineH + pad;
    pictureH = zone;
  }
  const widest = Math.max(...scene.rows.map((r) => rowWidth(r, u, f, measure)));
  const fitsW = widest <= ledgerW && (scene.shape !== 'slots' && scene.shape !== 'greatest' ? true : slotsGeom(scene, innerW, u, f, measure).rowW <= innerW);
  return {
    u, f, pad, wide, pictureW: innerW, pictureH, ledgerX, ledgerY, ledgerW, lines, lineH, side, checkList, towerW,
    fits: height <= H && fitsW && sideW <= innerW, height,
  };
}

/** The largest u at which the scene fits its box (the smallest, 20, when nothing fits: flagged). */
export function boardLayout(scene: CountScene, W: number, H: number, measure: Measure): BoardLayout {
  const best = (towerBeside: boolean): BoardLayout => {
    const top = Math.max(MIN_U, Math.min(MAX_U, Math.floor(W / 11)));
    for (let u = top; u > MIN_U; u--) {
      const L = layoutAt(scene, W, H, u, measure, towerBeside);
      if (L.fits) return L;
    }
    return layoutAt(scene, W, H, MIN_U, measure, towerBeside);
  };
  const beside = best(true);
  // The page tower on the stage: beside its rows, or over them when that gives bigger numbers.
  if (scene.shape === 'pages' && beside.wide) {
    const over = best(false);
    if (over.fits && (!beside.fits || over.u > beside.u)) return over;
  }
  return beside;
}
