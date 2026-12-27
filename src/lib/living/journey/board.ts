/**
 * The journey board after a move, and where everything sits on it. Both the view
 * (src/components/living/journey/JourneyBoard.tsx) and the truth rules (checks.ts)
 * use these, so what is checked is what is drawn. Pure, client-safe.
 */

import * as R from '../build/rational';
import type { Q } from '../build/rational';
import type { Cursor } from '../scene';
import type { JourneyFrame, JourneyLeg, JourneyScene } from './types';

// ── State ────────────────────────────────────────────────────────────────────

export interface JourneyBoardState {
  shown: boolean;
  cut: Set<string>;
  /** What each slot shows ("90 km", "?"). */
  text: Map<string, string>;
  /** Its value (null while it shows "?"). */
  value: Map<string, Q | null>;
  ledger: string[];
  /** How many legs the token has travelled, from the start. */
  driven: number;
  replayed: boolean;
  rings: Set<string>;
  /** The ladder line that is ticked, or −1. */
  tick: number;
  frame: JourneyFrame | undefined;
}

export function emptyState(): JourneyBoardState {
  return {
    shown: false, cut: new Set(), text: new Map(), value: new Map(), ledger: [], driven: 0, replayed: false,
    rings: new Set(), tick: -1, frame: undefined,
  };
}

/** Apply one frame to a state (in place). */
export function applyFrame(s: JourneyBoardState, f: JourneyFrame, scene: JourneyScene): void {
  if (f.show) s.shown = true;
  if (f.cut) s.cut.add(f.cut);
  for (const w of f.write ?? []) {
    s.text.set(w.at, w.text);
    s.value.set(w.at, w.value);
  }
  if (f.ledger) s.ledger.push(f.ledger);
  if (f.drive) {
    for (const id of f.drive) {
      const i = scene.legs.findIndex((l) => l.id === id);
      if (i === s.driven) s.driven = i + 1;
    }
  }
  if (f.run && scene.pair) {
    for (const id of f.run) {
      const i = scene.pair.phases.findIndex((p) => p.id === id);
      if (i === s.driven) s.driven = i + 1;
    }
  }
  if (f.replay) { s.replayed = true; s.driven = scene.pair ? scene.pair.phases.length : scene.legs.length; }
  if (f.ring) s.rings.add(f.ring);
  if (f.tick) s.tick = s.ledger.length - 1;
  s.frame = f;
}

export function framesOf(scene: JourneyScene): JourneyFrame[] {
  return scene.lines.flatMap((l) => l.frames);
}

/** The board after the frame at `cursor` (frame −1: before the stage's first frame). */
export function journeyBoardAt(scene: JourneyScene, cursor: Cursor): JourneyBoardState {
  const s = emptyState();
  scene.lines.forEach((line, l) => {
    line.frames.forEach((f, i) => {
      if (l < cursor.line || (l === cursor.line && i <= cursor.frame)) applyFrame(s, f, scene);
    });
  });
  if (cursor.frame < 0) s.frame = undefined;
  return s;
}

/** Every ladder line the scene writes, in order. */
export function ledgerLines(scene: JourneyScene): string[] {
  return framesOf(scene).flatMap((f) => (f.ledger ? [f.ledger] : []));
}

// ── Geometry ─────────────────────────────────────────────────────────────────

/** The board's width on a phone (390 px less the player's margins), in px. */
export const BOARD_W = 340;
/** The column for the strips' names ("km", "h"). */
export const NAME_W = 36;
/** Where both strips begin, and how long they are. */
export const TRACK_X = 40;
export const TRACK_W = 286;
export const ROAD_H = 30;
export const CLOCK_H = 20;
/** The gap between the road and the clock strip. */
export const STRIP_GAP = 12;
export const LABEL_ROW = 17;
export const BRACE_H = 28;
export const CARD_H = 36;
export const LEDGER_ROW = 20;
/** A label's width: 12 px extra bold, kept generous. */
export const CHAR_PX = 7.2;
/** A ladder line's width (13 px bold), with room for the tick. */
export const LEDGER_CHAR_PX = 8;
/** The narrowest leg the road may draw, and the narrowest piece of the clock strip. */
export const MIN_ROAD_PX = 16;
export const MIN_CLOCK_PX = 8;
/** The narrowest piece of a stepped leg. */
export const MIN_PIECE_PX = 28;

/** The change-of-unit card: a row's height, a character's width (14 px extra bold), and the room for "pole". */
export const CONV_ROW = 18;
export const TOP_PAD = 6;
export const CONV_CHAR_PX = 8;
export const PAST_W = 40;

/** The change-of-unit card's rows as they read on the board (before anything is worked out: "?"). */
export function convLines(scene: JourneyScene, text: (slot: string) => string | undefined): string[] {
  if (!scene.convert) return [];
  const leg = scene.legs[0];
  const from = text('conv:from') ?? '';
  const to = leg ? text(`speed:${leg.id}`) ?? '?' : '?';
  if (text('conv:mid') === undefined) return [`${from} = ${to}`];
  return [`${from} = ${text('conv:mid')}`, `= ${to}`];
}

export function labelWidth(text: string): number {
  return Math.ceil(text.length * CHAR_PX) + 6;
}

export function ledgerWidth(text: string): number {
  return Math.ceil(text.length * LEDGER_CHAR_PX) + 22;
}

export interface Span { x: number; w: number }

export interface PlacedLabel {
  slot: string;
  /** Which piece of a stepped leg (labels repeated per piece), else undefined. */
  piece?: number;
  x: number;
  w: number;
  level: 0 | 1;
}

export interface JourneyLayout {
  /** Each leg's piece of the road (a stop has width 0) and of the clock strip. */
  road: Map<string, Span>;
  clock: Map<string, Span>;
  /** Pieces of a stepped leg, on the road and clock strip. */
  roadPieces: Span[];
  clockPieces: Span[];
  roadBraceY: number | null;
  distLabels: PlacedLabel[];
  distRowY: number;
  roadY: number;
  clockY: number;
  timeLabels: PlacedLabel[];
  timeRowY: number;
  clockBraceY: number | null;
  cardY: number | null;
  /** The change-of-unit card ("36 km/hr = 36000 m in 1 h", "= 10 m/s"), and how many rows it has. */
  convY: number | null;
  convRows: 1 | 2;
  ledgerY: number;
  ledgerCols: 1 | 2;
  ledgerRows: number;
  height: number;
  /** What a speed label inside its leg shows: the whole text, the number only, or nothing (too narrow). */
  speedFit: Map<string, 'full' | 'short' | 'none'>;
  problems: string[];
}

/** px for an exact running total along a strip of TRACK_W. */
function spans<T>(items: T[], size: (t: T) => Q, total: Q): Span[] {
  const out: Span[] = [];
  let run = R.ZERO;
  const px = (v: Q) => Math.round((R.toNumber(v) / R.toNumber(total)) * TRACK_W);
  for (const it of items) {
    const x0 = px(run);
    run = R.add(run, size(it));
    out.push({ x: TRACK_X + x0, w: px(run) - x0 });
  }
  return out;
}

/** The longest text a slot ever shows, so its place never shifts. */
function widest(scene: JourneyScene): Map<string, string> {
  const out = new Map<string, string>();
  for (const f of framesOf(scene)) {
    for (const w of f.write ?? []) {
      const prev = out.get(w.at);
      if (!prev || w.text.length > prev.length) out.set(w.at, w.text);
    }
  }
  return out;
}

/** Place labels centred on their pieces, on one of two levels, so none overlap. */
export function place(items: Array<{ slot: string; piece?: number; cx: number; w: number }>, problems: string[], row: string): PlacedLabel[] {
  const out: PlacedLabel[] = [];
  const sorted = [...items].sort((a, b) => a.cx - b.cx);
  for (const it of sorted) {
    const x = Math.max(0, Math.min(BOARD_W - it.w, Math.round(it.cx - it.w / 2)));
    let placed = false;
    for (const level of [0, 1] as const) {
      const clash = out.some((o) => o.level === level && x < o.x + o.w + 4 && o.x < x + it.w + 4);
      if (!clash) {
        out.push({ slot: it.slot, piece: it.piece, x, w: it.w, level });
        placed = true;
        break;
      }
    }
    if (!placed) problems.push(`${row}: no room for the label of ${it.slot}`);
  }
  return out;
}

export function journeyLayout(scene: JourneyScene): JourneyLayout {
  const problems: string[] = [];
  const legs = scene.legs;
  const D = legs.reduce((s, l) => R.add(s, l.dist), R.ZERO);
  // A stop left out of the time takes no room on the clock strip (a grey pin there instead).
  const T = legs.reduce((s, l) => (l.excluded ? s : R.add(s, l.time)), R.ZERO);
  const road = new Map<string, Span>();
  const clock = new Map<string, Span>();
  if (R.sign(D) > 0 && R.sign(T) > 0) {
    spans(legs, (l) => l.dist, D).forEach((sp, i) => road.set(legs[i].id, sp));
    spans(legs, (l) => (l.excluded ? R.ZERO : l.time), T).forEach((sp, i) => clock.set(legs[i].id, sp));
  } else problems.push('the trip has no distance or no time');
  const texts = widest(scene);
  const stepped: JourneyLeg | undefined = legs.find((l) => l.steps);
  let roadPieces: Span[] = [];
  let clockPieces: Span[] = [];
  if (stepped?.steps) {
    const k = stepped.steps;
    const parts = Array.from({ length: k }, () => R.q(1, k));
    roadPieces = spans(parts, (p) => p, R.ONE);
    clockPieces = spans(parts, (p) => p, R.ONE);
    if (roadPieces.some((p) => p.w < MIN_PIECE_PX)) problems.push('the pieces of the stepped leg are too thin');
  }

  // Speed labels inside the road.
  const speedFit = new Map<string, 'full' | 'short' | 'none'>();
  for (const l of legs) {
    const t = texts.get(`speed:${l.id}`);
    const sp = road.get(l.id);
    if (!t || !sp) continue;
    const short = t.split(' ')[0];
    speedFit.set(`speed:${l.id}`, labelWidth(t) <= sp.w - 2 ? 'full' : labelWidth(short) <= sp.w - 2 ? 'short' : 'none');
  }

  // Labels over the road and under the clock strip.
  const distItems: Array<{ slot: string; piece?: number; cx: number; w: number }> = [];
  const timeItems: Array<{ slot: string; piece?: number; cx: number; w: number }> = [];
  for (const l of legs) {
    const r = road.get(l.id);
    const c = clock.get(l.id);
    if (!r || !c) continue;
    if (l.steps) {
      const pt = texts.get(`piece:${l.id}`);
      if (pt) roadPieces.forEach((p, i) => distItems.push({ slot: `piece:${l.id}`, piece: i, cx: p.x + p.w / 2, w: labelWidth(pt) }));
      const unit = `1 ${scene.units.time}`;
      clockPieces.forEach((p, i) => timeItems.push({ slot: `unit:${l.id}`, piece: i, cx: p.x + p.w / 2, w: labelWidth(unit) }));
      continue;
    }
    const dt = texts.get(`dist:${l.id}`);
    if (dt && l.kind === 'move') distItems.push({ slot: `dist:${l.id}`, cx: r.x + r.w / 2, w: labelWidth(dt) });
    const tt = texts.get(`time:${l.id}`);
    if (tt) timeItems.push({ slot: `time:${l.id}`, cx: c.x + c.w / 2, w: labelWidth(tt) });
  }
  const distLabels = place(distItems, problems, 'over the road');
  const timeLabels = place(timeItems, problems, 'under the clock strip');
  // Stepped pieces must sit side by side on one level.
  if (stepped && [...distLabels, ...timeLabels].some((p) => p.piece !== undefined && p.level !== 0)) {
    problems.push('the labels of the stepped pieces do not fit side by side');
  }

  const hasRoadBrace = texts.has('total:dist') || (!!stepped && texts.has(`dist:${stepped.id}`));
  const hasClockBrace = texts.has('total:time') || (!!stepped && texts.has(`time:${stepped.id}`));
  // A little room at the top, so a ring round the top row is not cut off.
  let y = TOP_PAD;
  const roadBraceY = hasRoadBrace ? y : null;
  if (hasRoadBrace) y += BRACE_H;
  const distLevels = distLabels.some((p) => p.level === 1) ? 2 : distLabels.length > 0 ? 1 : 0;
  const distRowY = y;
  y += distLevels * LABEL_ROW + 2;
  const roadY = y;
  y += ROAD_H + STRIP_GAP;
  const clockY = y;
  y += CLOCK_H + 3;
  const timeRowY = y;
  const timeLevels = timeLabels.some((p) => p.level === 1) ? 2 : timeLabels.length > 0 ? 1 : 0;
  y += timeLevels * LABEL_ROW;
  const clockBraceY = hasClockBrace ? y : null;
  if (hasClockBrace) y += BRACE_H;
  const convRows: 1 | 2 = texts.has('conv:mid') ? 2 : 1;
  const convY = texts.has('conv:from') ? y + 4 : null;
  if (convY !== null) {
    y += convRows * CONV_ROW + 12;
    for (const row of convLines(scene, (slot) => texts.get(slot))) {
      if (Math.ceil(row.length * CONV_CHAR_PX) + 28 > BOARD_W) problems.push(`the unit card "${row}" is too long for a phone`);
    }
  }
  const cardY = texts.has('avg') ? y + 4 : null;
  if (cardY !== null) y += CARD_H + 4;
  // A train: "pole" or "man" sits at the right end of the row over the road.
  if (scene.train && distLabels.some((p) => p.x + p.w > BOARD_W - PAST_W - 10)) problems.push('over the road: no room for the pole');
  const lines = ledgerLines(scene);
  const cols: 1 | 2 = lines.every((l) => ledgerWidth(l) <= BOARD_W / 2 - 6) ? 2 : 1;
  const rows = Math.ceil(lines.length / cols);
  const ledgerY = y + 6;
  for (const l of lines) if (ledgerWidth(l) > BOARD_W - 8) problems.push(`the ladder line "${l}" is too long for a phone`);

  for (const l of legs) {
    const r = road.get(l.id);
    const c = clock.get(l.id);
    if (l.kind === 'move' && r && r.w < MIN_ROAD_PX) problems.push(`leg ${l.id} is too short to see on the road (${r.w} px)`);
    if (c && c.w < MIN_CLOCK_PX && !l.excluded) problems.push(`leg ${l.id} is too short to see on the clock strip (${c.w} px)`);
  }
  return {
    road, clock, roadPieces, clockPieces, roadBraceY, distLabels, distRowY, roadY, clockY, timeLabels, timeRowY,
    clockBraceY, cardY, convY, convRows, ledgerY, ledgerCols: cols, ledgerRows: rows, height: ledgerY + rows * LEDGER_ROW + 6, speedFit, problems,
  };
}

/** The label's top, by its level, in a row that starts at `rowY` (the level nearest the strip is 0). */
export function labelTop(rowY: number, level: 0 | 1, levels: number, above: boolean): number {
  if (above) return rowY + (levels === 2 ? (level === 0 ? LABEL_ROW : 0) : 0);
  return rowY + level * LABEL_ROW;
}

/** Where the token stands (px from the board's left) after `driven` legs. */
export function tokenX(layout: JourneyLayout, scene: JourneyScene, driven: number): number {
  if (driven <= 0) return TRACK_X;
  const l = scene.legs[Math.min(driven, scene.legs.length) - 1];
  const sp = layout.road.get(l.id);
  return sp ? sp.x + sp.w : TRACK_X;
}

/** Where the clock's "now" marker stands after `driven` legs. */
export function clockX(layout: JourneyLayout, scene: JourneyScene, driven: number): number {
  if (driven <= 0) return TRACK_X;
  const l = scene.legs[Math.min(driven, scene.legs.length) - 1];
  const sp = layout.clock.get(l.id);
  return sp ? sp.x + sp.w : TRACK_X;
}
