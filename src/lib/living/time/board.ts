/**
 * What the time board shows at a cursor, and where each part sits (one SVG view box).
 *
 * Frames change the board cumulatively (./types.ts): a dial moves on, a hop is added to the time
 * line, a month page turns (its lit dates are cleared), the weekday marker steps, a year joins the
 * row, a sum joins the ledger. The component (src/components/living/time/TimeBoard.tsx) draws
 * this state and animates only the move of the latest frame.
 *
 * Client-safe: no server imports.
 */

import type { Cursor } from '../scene';
import type { ClockFormat, TimeUnit } from './clock';
import type { DialId, Hop, TimeFrame, TimeRef, TimeScene } from './types';

export type DateTone = 'given' | 'hop' | 'answer' | 'count' | 'extra';

export interface TimeBoardState {
  /** The latest frame (undefined before the first). */
  frame?: TimeFrame;
  dials: Map<DialId, { at: number; format: ClockFormat; label?: string }>;
  /** Which clock each dial's read-out is written in. */
  readout: Map<DialId, ClockFormat>;
  start?: { at: number; tick: string };
  hops: Hop[];
  turns?: { unit: TimeUnit; turns: number; part: number; per: number; small: TimeUnit };
  page?: { year: number | null; month: number; first: number; length: number };
  dates: Map<number, DateTone>;
  weeks?: { total: number; weeks: number; left: number };
  wheel?: { from: number; at: number; steps: number; back?: boolean };
  years: Array<{ year: number; weekday: number; step: number; leap: boolean }>;
  note?: string;
  ledger: string[];
  card?: string;
  ring: Set<TimeRef>;
  /** The ledger line the check ticked (-1: the check ticked with no new sum), or null. */
  tick: number | null;
}

function emptyState(): TimeBoardState {
  return { dials: new Map(), readout: new Map(), hops: [], dates: new Map(), years: [], ledger: [], ring: new Set(), tick: null };
}

function applyFrame(s: TimeBoardState, f: TimeFrame): void {
  s.frame = f;
  if (f.dial) {
    s.dials.set(f.dial.id, { at: f.dial.at, format: f.dial.format, ...(f.dial.label ? { label: f.dial.label } : {}) });
    if (!s.readout.has(f.dial.id)) s.readout.set(f.dial.id, f.dial.format);
  }
  if (f.readout) s.readout.set(f.readout.id, f.readout.format);
  if (f.start) s.start = f.start;
  if (f.hop) s.hops.push(f.hop);
  if (f.turns) s.turns = f.turns;
  if (f.page) {
    const p = f.page;
    const same = s.page && s.page.year === p.year && s.page.month === p.month;
    s.page = p;
    if (!same) s.dates = new Map();
  }
  for (const d of f.dates ?? []) s.dates.set(d.day, d.tone);
  if (f.weeks) s.weeks = f.weeks;
  if (f.wheel) s.wheel = f.wheel;
  if (f.year) s.years.push(f.year);
  if (f.note !== undefined) s.note = f.note;
  if (f.ledger) s.ledger.push(f.ledger);
  if (f.card) s.card = f.card;
  for (const r of f.ring ?? []) s.ring.add(r);
  if (f.tick) s.tick = f.ledger ? s.ledger.length - 1 : -1;
}

export function timeBoardAt(scene: TimeScene, cursor: Cursor): TimeBoardState {
  const s = emptyState();
  scene.lines.forEach((line, l) => line.frames.forEach((f, i) => {
    if (l < cursor.line || (l === cursor.line && i <= cursor.frame)) applyFrame(s, f);
  }));
  if (cursor.frame < 0 && cursor.line === 0) s.frame = undefined;
  return s;
}

function framesOf(scene: TimeScene): TimeFrame[] {
  return scene.lines.flatMap((l) => l.frames);
}

// ── Layout (view-box units; the board is 340 wide) ───────────────────────────

export const VIEW_W = 340;
const PAD = 12;

/**
 * The least a label on the board is drawn at, in view-box units (the board is drawn about one
 * unit to a pixel on a phone): the `label` type token (design/tokens.json typography.label,
 * `text-label`, 15px). Every word and number on the board is at least this size; the layout
 * makes room rather than shrink a label under it.
 */
export const LABEL_PX = 15;
/** Width of a line of board text per character per unit of font size (a generous estimate). */
export const CHAR_W = 0.6;
/** The answer card and the note are estimated a little narrower (short words, no digits run). */
export const SIDE_CHAR_W = 0.56;
const SIDE_MIN_W = 200;
/** A ledger line's tick is drawn after two spaces: three characters more. */
const TICK_CHARS = 3;

/** Whether a ledger line (with its tick, if ticked) fits the ledger width at LABEL_PX. */
function ledgerFits(line: string, ticked: boolean, w: number): boolean {
  return (w - 8) / ((line.length + (ticked ? TICK_CHARS : 0)) * CHAR_W) >= LABEL_PX;
}

/**
 * The rows a ledger line takes: one, or, when it would not fit at LABEL_PX, two (broken before
 * its last " = ", the result on the second row: "30 min + 6 h + 15 min" / "= 6 h 45 min").
 */
export function ledgerRows(line: string, ticked: boolean, w: number): string[] {
  if (ledgerFits(line, ticked, w)) return [line];
  const at = line.lastIndexOf(' = ');
  if (at <= 0) return [line];
  return [line.slice(0, at), line.slice(at + 1)];
}

export interface Box { x: number; y: number; w: number; h: number }

/** The strip of whole weeks: the bar's height, one left-over day box, the gap between boxes. */
export const WEEKS_BAR_H = 36;
const WEEKS_CELL = 28;
const WEEKS_GAP = 3;
const WEEKS_FONT = 17;
/** The left-over day boxes sit this far under the bar when they go on a row of their own. */
const WEEKS_ROW_GAP = 6;

type WeeksSplit = { total: number; weeks: number; left: number };

/** What the whole-weeks bar says ("260 weeks = 1820 days"). */
export function weeksLabel(k: WeeksSplit): string {
  return `${k.weeks} ${k.weeks === 1 ? 'week' : 'weeks'} = ${k.weeks * 7} days`;
}

/** The width the whole-weeks bar needs to hold its label at `font`. */
function weeksNeed(k: WeeksSplit, font: number): number {
  return 12 + weeksLabel(k).length * CHAR_W * font;
}

/** Whether the left-over day boxes go on a row under the bar (the label would not fit beside them at LABEL_PX). */
export function weeksStacked(k: WeeksSplit, w: number): boolean {
  if (k.weeks === 0 || k.left === 0) return false;
  return w - k.left * (WEEKS_CELL + WEEKS_GAP) - 6 < weeksNeed(k, LABEL_PX);
}

/**
 * Where the strip's parts sit in its box: the bar with its label font, and each left-over day box.
 * Beside the bar when its label fits there at LABEL_PX, else (`stacked`, decided by the layout for
 * the whole scene so nothing jumps) on a row under a full-width bar.
 */
export function weeksParts(k: WeeksSplit, B: Box & { stacked: boolean }): { bar: Box | null; font: number; cells: Box[] } {
  const below = B.stacked && k.weeks > 0;
  const leftW = below ? 0 : k.left * (WEEKS_CELL + WEEKS_GAP);
  const barW = k.weeks > 0 ? B.w - leftW - (k.left > 0 && !below ? 6 : 0) : 0;
  const bar = k.weeks > 0 ? { x: B.x, y: B.y, w: barW, h: WEEKS_BAR_H } : null;
  const font = Math.max(LABEL_PX, Math.min(WEEKS_FONT, (barW - 12) / (weeksLabel(k).length * CHAR_W)));
  const cellX = below ? B.x : B.x + barW + (k.weeks > 0 ? 6 : 0);
  const cellY = below ? B.y + WEEKS_BAR_H + WEEKS_ROW_GAP : B.y + 2;
  const cells = Array.from({ length: k.left }, (_, i) => ({ x: cellX + i * (WEEKS_CELL + WEEKS_GAP), y: cellY, w: WEEKS_CELL, h: WEEKS_BAR_H - 4 }));
  return { bar, font, cells };
}

export interface TimeLayout {
  w: number;
  h: number;
  /** Clock faces: centre and radius, by dial id (the turns picture uses 'main'). */
  dials: Partial<Record<DialId, { cx: number; cy: number; r: number }>>;
  /** The read-out under each face. */
  readouts: Partial<Record<DialId, Box>>;
  /**
   * The time line: its box and the width of one hop (every hop is drawn the same width). When the
   * hops are too narrow for their labels at LABEL_PX, `stagger` puts every other label (above the
   * arcs and under the ticks) on a second row.
   */
  line: (Box & { hop: number; hops: number; stagger: boolean; baseline: number }) | null;
  /** The month page: its box, cell size, whether weekdays head it. */
  page: (Box & { cell: number; head: number }) | null;
  wheel: Box | null;
  /** The strip of whole weeks; `stacked`: the left-over days go on a row under the bar. */
  weeks: (Box & { stacked: boolean }) | null;
  /** The row of years: `perRow` chips a row, on one row or two. */
  years: (Box & { n: number; perRow: number; rowH: number }) | null;
  /** The card (the answer) and the note share the side slot. */
  side: Box;
  ledger: Box & { rows: number; rowH: number };
}

/** Where everything sits, from which parts the scene ever uses (so nothing jumps as it plays). */
export function timeLayout(scene: TimeScene): TimeLayout {
  const fs = framesOf(scene);
  const dialIds = Array.from(new Set(fs.flatMap((f) => (f.dial ? [f.dial.id] : []))));
  const turns = fs.some((f) => f.turns);
  const hops = fs.filter((f) => f.hop).length;
  const line = fs.some((f) => f.start) || hops > 0;
  const page = fs.find((f) => f.page)?.page ?? null;
  const rowsOf = (p: NonNullable<typeof page>) => {
    const lead = p.first < 0 ? 0 : p.first;
    return Math.ceil((lead + p.length) / 7);
  };
  const maxRows = Math.max(0, ...fs.flatMap((f) => (f.page ? [rowsOf(f.page)] : [])));
  const wheel = fs.some((f) => f.wheel);
  const weekSplits = fs.flatMap((f) => (f.weeks ? [f.weeks] : []));
  const yearCount = fs.filter((f) => f.year).length;
  const ledgerWidth = VIEW_W - 2 * PAD;
  const ledgerLines = fs.reduce((n, f) => n + (f.ledger ? ledgerRows(f.ledger, !!f.tick, ledgerWidth).length : 0), 0);
  // The side slot holds the answer card and every working note: wide enough for the longest at LABEL_PX.
  const sideTexts = [scene.answerText, ...fs.flatMap((f) => (f.note ? [f.note] : []))];
  const sideNeed = Math.ceil(14 + Math.max(...sideTexts.map((t) => t.length)) * SIDE_CHAR_W * LABEL_PX);

  let y = PAD;
  const dials: TimeLayout['dials'] = {};
  const readouts: TimeLayout['readouts'] = {};
  const SIDE_H = 50;
  let side: Box | null = null;

  if (scene.kind === 'clock') {
    const faces = turns ? ['main' as DialId] : dialIds.length ? dialIds : ['main' as DialId];
    const r = faces.length > 1 ? 58 : 66;
    const labelled = fs.some((f) => f.dial?.label);
    const top = y + (labelled ? 20 : 0);
    const faceW = 2 * r + 16;
    faces.forEach((id, i) => {
      const cx = PAD + r + 4 + i * faceW;
      dials[id] = { cx, cy: top + r + 2, r };
      readouts[id] = { x: cx - r, y: top + 2 * r + 10, w: 2 * r, h: 34 };
    });
    const facesRight = PAD + faces.length * faceW;
    const room = VIEW_W - PAD - facesRight;
    if (room >= 130 && room - 6 >= sideNeed) side = { x: facesRight + 6, y: top + r - SIDE_H / 2, w: room - 6, h: SIDE_H };
    y = top + 2 * r + 52;
  }

  let lineBox: TimeLayout['line'] = null;
  if (line) {
    const n = Math.max(1, hops);
    const w = VIEW_W - 2 * PAD - 20;
    const hop = w / n;
    const labels = fs.flatMap((f) => [f.start?.tick, f.hop?.tick, f.hop?.label]).filter((t): t is string => !!t);
    const longest = Math.max(0, ...labels.map((t) => t.length));
    // Neighbouring labels sit one hop apart (the start's tick reaches right from the start).
    const stagger = hop < longest * CHAR_W * LABEL_PX + 6;
    const extra = stagger ? 18 : 0;
    lineBox = { x: PAD + 10, y, w, h: 70 + 2 * extra, hop, hops: n, stagger, baseline: y + 44 + extra };
    y += 74 + 2 * extra;
  }

  let pageBox: TimeLayout['page'] = null;
  if (page) {
    const cell = Math.floor((VIEW_W - 2 * PAD) / 7);
    const head = fs.some((f) => f.page && f.page.first >= 0) ? 22 : 0;
    const title = 28;
    pageBox = { x: PAD + Math.floor((VIEW_W - 2 * PAD - 7 * cell) / 2), y, w: cell * 7, h: title + head + cell * maxRows, cell, head };
    y += pageBox.h + 10;
  }

  let wheelBox: Box | null = null;
  if (wheel) {
    wheelBox = { x: PAD, y, w: VIEW_W - 2 * PAD, h: 40 };
    y += 46;
  }
  let weeksBox: TimeLayout['weeks'] = null;
  if (weekSplits.length) {
    const w = VIEW_W - 2 * PAD;
    const stacked = weekSplits.some((k) => weeksStacked(k, w));
    const h = stacked ? WEEKS_BAR_H + WEEKS_ROW_GAP + WEEKS_BAR_H - 4 : WEEKS_BAR_H;
    weeksBox = { x: PAD, y, w, h, stacked };
    y += h + 6;
  }
  let yearsBox: TimeLayout['years'] = null;
  if (yearCount > 0) {
    const rows = yearCount > 6 ? 2 : 1;
    const perRow = Math.ceil(yearCount / rows);
    const rowH = 48 + 22;
    yearsBox = { x: PAD, y: y + 20, w: VIEW_W - 2 * PAD, h: rows * rowH - 22, n: yearCount, perRow, rowH };
    y += rows * rowH + 6;
  }
  if (!side) {
    const w = Math.min(VIEW_W - 2 * PAD, Math.max(SIDE_MIN_W, sideNeed));
    side = { x: VIEW_W - PAD - w, y, w, h: SIDE_H };
    y += SIDE_H + 8;
  }
  const rows = Math.min(3, Math.max(1, ledgerLines));
  const rowH = 28;
  const ledger = { x: PAD, y, w: ledgerWidth, h: rows * rowH, rows, rowH };
  y += rows * rowH + PAD;
  return { w: VIEW_W, h: Math.ceil(y), dials, readouts, line: lineBox, page: pageBox, wheel: wheelBox, weeks: weeksBox, years: yearsBox, side, ledger };
}

/** The angle of the hour and minute hands for running minutes (continuous, so hands sweep forward). */
export function handAngles(minutes: number): { hour: number; minute: number } {
  return { hour: (minutes / 60) * 30, minute: minutes * 6 };
}

/** The angle of the turning hand in the units picture. */
export function turnAngle(t: { turns: number; part: number; per: number }): number {
  return (t.turns + t.part / t.per) * 360;
}

/** Where a date sits on the page: column 0 = Sunday (or plain rows of seven with no weekdays). */
export function cellOf(page: { first: number }, day: number): { col: number; row: number } {
  const lead = page.first < 0 ? 0 : page.first;
  const i = lead + day - 1;
  return { col: i % 7, row: Math.floor(i / 7) };
}
