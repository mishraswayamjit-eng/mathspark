/**
 * Where the one-trip journey picture is drawn on screen, with its words at reading size
 * (`px`, 20px or more), in a picture `W` px wide. Pure.
 *
 * The truth rules check the board's own geometry (src/lib/living/journey/board.ts: a 340px
 * board with 12px labels). That geometry decides what the board says and that it can be drawn;
 * this file only decides where it goes when the words are drawn big: the same strips in the same
 * proportions, the labels on as many levels as they need, and the road twice as tall, its
 * speed written in the top half and the token driving along the bottom half, so the token never
 * covers a word.
 */

import * as R from '@/lib/living/build/rational';
import type { Q } from '@/lib/living/build/rational';
import { framesOf } from '@/lib/living/journey/board';
import type { JourneyLeg, JourneyScene } from '@/lib/living/journey/types';

export interface BigSpan { x: number; w: number }

export interface BigLabel {
  slot: string;
  /** Which piece of a stepped leg (labels repeated per piece), else undefined. */
  piece?: number;
  x: number;
  w: number;
  /** 0 is the level nearest the strip. */
  level: number;
}

export interface BigJourney {
  W: number;
  px: number;
  /** A row of labels, and the gap between strips. */
  row: number;
  nameW: number;
  trackX: number;
  trackW: number;
  road: Map<string, BigSpan>;
  clock: Map<string, BigSpan>;
  roadPieces: BigSpan[];
  clockPieces: BigSpan[];
  braceH: number;
  roadBraceY: number | null;
  distLabels: BigLabel[];
  distLevels: number;
  distRowY: number;
  roadY: number;
  roadH: number;
  /** The top part of the road, where the speed is written. */
  speedH: number;
  /** The token's centre, from the road's top, and its size. */
  laneY: number;
  token: number;
  clockY: number;
  clockH: number;
  timeLabels: BigLabel[];
  timeLevels: number;
  timeRowY: number;
  clockBraceY: number | null;
  /** The picture's height. */
  height: number;
  speedFit: Map<string, 'full' | 'short' | 'none'>;
  /** Every label found a place. */
  ok: boolean;
}

/** A label's width at `px` (extra bold, kept generous, as the board's own CHAR_PX is). */
export function bigLabelWidth(text: string, px: number): number {
  return Math.ceil(text.length * px * 0.6 + px * 0.5);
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

function spans<T>(items: T[], size: (t: T) => Q, total: Q, x0: number, w: number): BigSpan[] {
  const out: BigSpan[] = [];
  let run = R.ZERO;
  const at = (v: Q) => Math.round((R.toNumber(v) / R.toNumber(total)) * w);
  for (const it of items) {
    const a = at(run);
    run = R.add(run, size(it));
    out.push({ x: x0 + a, w: at(run) - a });
  }
  return out;
}

type Item = { slot: string; piece?: number; cx: number; w: number; x?: number };

/** Labels centred on their pieces, each on the lowest level where it clears the others. */
function place(items: Item[], W: number, gap: number, maxLevels: number): { labels: BigLabel[]; ok: boolean } {
  const out: BigLabel[] = [];
  let ok = true;
  const sorted = [...items].sort((a, b) => a.cx - b.cx);
  for (const it of sorted) {
    const x = it.x ?? Math.max(0, Math.min(W - it.w, Math.round(it.cx - it.w / 2)));
    let level = 0;
    while (level < maxLevels && out.some((o) => o.level === level && x < o.x + o.w + gap && o.x < x + it.w + gap)) level++;
    if (level === maxLevels) { ok = false; level = maxLevels - 1; }
    out.push({ slot: it.slot, piece: it.piece, x, w: it.w, level });
  }
  return { labels: out, ok };
}

export function bigJourneyLayout(scene: JourneyScene, W: number, px: number): BigJourney {
  const legs = scene.legs;
  const texts = widest(scene);
  const lw = (t: string) => bigLabelWidth(t, px);
  const row = Math.round(px * 1.3);
  const gap = Math.round(px * 0.35);
  const nameW = Math.max(lw(scene.units.dist), lw(scene.units.time));
  const trackX = nameW + 4;
  const trackW = Math.max(120, W - trackX - 8);

  const D = legs.reduce((s, l) => R.add(s, l.dist), R.ZERO);
  const T = legs.reduce((s, l) => (l.excluded ? s : R.add(s, l.time)), R.ZERO);
  const road = new Map<string, BigSpan>();
  const clock = new Map<string, BigSpan>();
  if (R.sign(D) > 0 && R.sign(T) > 0) {
    spans(legs, (l) => l.dist, D, trackX, trackW).forEach((sp, i) => road.set(legs[i].id, sp));
    spans(legs, (l) => (l.excluded ? R.ZERO : l.time), T, trackX, trackW).forEach((sp, i) => clock.set(legs[i].id, sp));
  }
  const stepped: JourneyLeg | undefined = legs.find((l) => l.steps);
  let roadPieces: BigSpan[] = [];
  let clockPieces: BigSpan[] = [];
  if (stepped?.steps) {
    const parts = Array.from({ length: stepped.steps }, () => R.q(1, stepped.steps as number));
    roadPieces = spans(parts, (p) => p, R.ONE, trackX, trackW);
    clockPieces = spans(parts, (p) => p, R.ONE, trackX, trackW);
  }

  // The speed inside its leg of the road: the whole text, the number only, or nothing.
  const speedFit = new Map<string, 'full' | 'short' | 'none'>();
  for (const l of legs) {
    const t = texts.get(`speed:${l.id}`);
    const sp = road.get(l.id);
    if (!t || !sp) continue;
    const short = t.split(' ')[0];
    speedFit.set(`speed:${l.id}`, lw(t) <= sp.w - 4 ? 'full' : lw(short) <= sp.w - 4 ? 'short' : 'none');
  }

  const distItems: Item[] = [];
  const timeItems: Item[] = [];
  for (const l of legs) {
    const r = road.get(l.id);
    const c = clock.get(l.id);
    if (!r || !c) continue;
    if (l.steps) {
      const pt = texts.get(`piece:${l.id}`);
      if (pt) roadPieces.forEach((p, i) => distItems.push({ slot: `piece:${l.id}`, piece: i, cx: p.x + p.w / 2, w: lw(pt) }));
      const unit = `1 ${scene.units.time}`;
      clockPieces.forEach((p, i) => timeItems.push({ slot: `unit:${l.id}`, piece: i, cx: p.x + p.w / 2, w: lw(unit) }));
      continue;
    }
    const dt = texts.get(`dist:${l.id}`);
    if (dt && l.kind === 'move') distItems.push({ slot: `dist:${l.id}`, cx: r.x + r.w / 2, w: lw(dt) });
    const tt = texts.get(`time:${l.id}`);
    if (tt) timeItems.push({ slot: `time:${l.id}`, cx: c.x + c.w / 2, w: lw(tt) });
  }
  // A train: "pole" (or "man") at the right end of the row over the road.
  if (scene.train) {
    const w = lw(scene.train.past);
    distItems.push({ slot: 'past', cx: trackX + trackW - w / 2, w, x: trackX + trackW - w });
  }
  const dist = place(distItems, W, gap, 3);
  const time = place(timeItems, W, gap, 3);
  const distLevels = dist.labels.length > 0 ? Math.max(...dist.labels.map((p) => p.level)) + 1 : 0;
  const timeLevels = time.labels.length > 0 ? Math.max(...time.labels.map((p) => p.level)) + 1 : 0;

  const hasRoadBrace = texts.has('total:dist') || (!!stepped && texts.has(`dist:${stepped.id}`));
  const hasClockBrace = texts.has('total:time') || (!!stepped && texts.has(`time:${stepped.id}`));
  const braceH = row + 14;
  const speedH = speedFit.size > 0 ? row : 0;
  const token = Math.round(px * 0.9);
  const laneH = token + 10;
  // A little room at the top, so a ring round the top row is not cut off.
  let y = 8;
  const roadBraceY = hasRoadBrace ? y : null;
  if (hasRoadBrace) y += braceH;
  const distRowY = y;
  y += distLevels * row + 4;
  const roadY = y;
  const roadH = speedH + laneH;
  y += roadH + Math.round(px * 0.7);
  const clockY = y;
  const clockH = Math.round(px * 0.95);
  y += clockH + 5;
  const timeRowY = y;
  y += timeLevels * row;
  const clockBraceY = hasClockBrace ? y : null;
  if (hasClockBrace) y += braceH;
  return {
    W, px, row, nameW, trackX, trackW, road, clock, roadPieces, clockPieces, braceH, roadBraceY,
    distLabels: dist.labels, distLevels, distRowY, roadY, roadH, speedH, laneY: speedH + laneH / 2, token,
    clockY, clockH, timeLabels: time.labels, timeLevels, timeRowY, clockBraceY, height: y + 6, speedFit, ok: dist.ok && time.ok,
  };
}

/** The label's top: over the road, level 0 is the lowest row; under the clock strip, the highest. */
export function bigLabelTop(L: BigJourney, p: BigLabel, above: boolean): number {
  return above ? L.distRowY + (L.distLevels - 1 - p.level) * L.row : L.timeRowY + p.level * L.row;
}

/** Where the token (and the clock's "now") stands after `driven` legs, px from the picture's left. */
export function bigTokenX(L: BigJourney, scene: JourneyScene, driven: number, strip: 'road' | 'clock'): number {
  if (driven <= 0) return L.trackX;
  const l = scene.legs[Math.min(driven, scene.legs.length) - 1];
  const sp = (strip === 'road' ? L.road : L.clock).get(l.id);
  return sp ? sp.x + sp.w : L.trackX;
}

/** The layout at the biggest size from `px` down to `minPx` at which every label finds a place. */
export function fitBigJourney(scene: JourneyScene, W: number, px: number, minPx = 20): BigJourney {
  let L = bigJourneyLayout(scene, W, px);
  for (let p = px - 1; !L.ok && p >= minPx; p--) L = bigJourneyLayout(scene, W, p);
  return L;
}
