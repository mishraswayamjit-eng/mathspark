/**
 * The journey boards' stage layout (one trip and two movers): how the board is drawn when the
 * lesson stage gives it a wide box (src/components/living/tape/room.ts). Pure.
 *
 * The two-mover picture (the road, the clock strip, their labels and braces) is the phone
 * board's geometry (src/lib/living/journey/pair.ts, the strips the truth rules check, laid out in
 * READ_PAIR_TYPE so every word is at least 15px), in its own units, enlarged as a whole by `k`
 * with CSS zoom: every move is already in those units, so it lands in the right place at any
 * size. The written working (the change-of-unit card, the
 * average or gap card, and the ladder of finished sums) is not zoomed: it sits in a band under
 * the picture, or in a column beside it when that lets the picture be bigger, in the board
 * type steps.
 */

import { BOARD_W } from '@/lib/living/journey/board';
import type { StageRoom } from '../tape/room';
import { WORK_TYPE, fitType, ledgerBlock, workWidth } from '../tape/room';

export const PAD = 16;
const GAP = 14;
const SIDE_FROM = 820;

export interface WorkType { px: number; cls: string }

export interface JourneyStage {
  mode: 'band' | 'side';
  k: number;
  /** The picture's height in its own units (it is BOARD_W wide). */
  picH: number;
  pic: { x: number; y: number };
  work: { x: number; y: number; w: number };
  height: number;
  ledgerType: WorkType;
  cardType: WorkType;
  cols: number;
  /** Ladder lines that take a whole row (too long for one column). */
  spans: Set<number>;
}

function widest(texts: string[]): string {
  return texts.reduce((m, t) => (t.length > m.length ? t : m), '');
}

/**
 * `cards`: every row of text the cards under the picture will show (their longest forms);
 * `cardRows`: how many rows they take stacked. `ledger`: the ladder's lines. `labelPx`: the
 * picture's label size in its own units (the two-mover picture draws 15px labels), so it is
 * enlarged to at most about text-stage (30px).
 */
export function journeyStageLayout(picH: number, cards: string[], cardRows: number, ledger: string[], room: StageRoom, labelPx = 12): JourneyStage {
  const kMax = 30 / labelPx;
  const innerW = room.w - 2 * PAD;
  const innerH = room.h - 2 * PAD;
  const longest = widest(ledger);
  const card = widest(cards);
  const steps = WORK_TYPE.filter((t) => t.px <= 30);

  type Try = { k: number; f: WorkType; cols: number; spans: Set<number>; bandH: number; cardType: WorkType; score: number };
  let band: Try | null = null;
  for (const f of steps) {
    const { cols, height: ledgerH, spans } = ledgerBlock(ledger, f.px, innerW);
    const cardType = fitType(card, innerW - 40, f.px);
    // The rule and its padding, the cards (leading-snug, padded, outlined), the gap, the ladder.
    const cardsH = cardRows > 0 ? cardRows * Math.round(cardType.px * 1.375) + 12 + Math.round(f.px * 0.5) : 0;
    const bandH = Math.ceil(14 + cardsH + ledgerH);
    const kW = innerW / BOARD_W;
    const k = room.capped ? Math.min(kMax, kW, (innerH - bandH - GAP) / picH) : Math.min(kMax, kW);
    const score = Math.min(labelPx * k, f.px);
    if (!band || score > band.score + 0.01 || (Math.abs(score - band.score) <= 0.01 && k > band.k)) band = { k, f, cols, spans, bandH, cardType, score };
  }
  const b = band as Try;

  let side: (Try & { colW: number }) | null = null;
  if (room.capped && room.w >= SIDE_FROM) {
    const colW = Math.max(280, Math.min(420, Math.round(room.w * 0.36)));
    const colIn = colW - 20;
    const f = steps.find((t) => workWidth(longest, t.px) + t.px + 16 <= colIn) ?? steps[steps.length - 1];
    const lineRows = ledger.reduce((n, l) => n + Math.max(1, Math.ceil((workWidth(l, f.px) + f.px + 16) / colIn)), 0);
    const cardType = fitType(card, colIn - 30, f.px);
    const cardsH = cardRows > 0 ? cardRows * Math.round(cardType.px * 1.375) + 12 + Math.round(f.px * 0.5) : 0;
    const colH = cardsH + lineRows * Math.round(f.px * 1.5);
    const k = Math.min(kMax, (room.w - colW - 3 * PAD) / BOARD_W, innerH / picH);
    if (colH <= innerH) side = { k, f, cols: 1, spans: new Set<number>(), bandH: colH, cardType, score: Math.min(labelPx * k, f.px), colW };
  }

  if (side && side.score > b.score + 1) {
    const picRoomW = room.w - side.colW - 3 * PAD;
    return {
      mode: 'side', k: side.k, picH,
      pic: { x: PAD + Math.max(0, (picRoomW - BOARD_W * side.k) / 2), y: PAD + Math.max(0, (innerH - picH * side.k) / 2) },
      work: { x: room.w - PAD - side.colW, y: PAD, w: side.colW },
      height: room.h, ledgerType: side.f, cardType: side.cardType, cols: 1, spans: new Set<number>(),
    };
  }
  const k = Math.max(1, b.k);
  const total = picH * k + GAP + b.bandH;
  // Taller than the cap only when even the smallest picture and type do not fit: the stage then scrolls.
  const height = Math.max(room.h, Math.ceil(total + 2 * PAD));
  const y0 = PAD + Math.max(0, (height - 2 * PAD - total) / 2);
  return {
    mode: 'band', k, picH,
    pic: { x: PAD + Math.max(0, (innerW - BOARD_W * k) / 2), y: y0 },
    work: { x: PAD, y: y0 + picH * k + GAP, w: innerW },
    height, ledgerType: b.f, cardType: b.cardType, cols: b.cols, spans: b.spans,
  };
}

/** The one-trip picture drawn at reading size (./bigLayout.ts): its height at a width and label size. */
export type TripPicture = (w: number, px: number) => { height: number; ok: boolean };

export interface TripStage extends Omit<JourneyStage, 'k'> {
  /** The picture's width and its labels' size, px (drawn unscaled). */
  picW: number;
  px: number;
}

/** Label sizes to try for the picture on the stage, largest first. */
const TRIP_PX = [30, 27, 24, 22, 21];
/** The least working type on the one-trip stage, px. */
const READ_MIN = 22;

/**
 * The one-trip board's stage layout: as journeyStageLayout, but the picture is laid out again at
 * the size it is drawn (its labels 21 to 30px) instead of being enlarged from the phone board.
 */
export function tripStageLayout(pic: TripPicture, cards: string[], cardRows: number, ledger: string[], room: StageRoom): TripStage {
  const innerW = room.w - 2 * PAD;
  const innerH = room.h - 2 * PAD;
  const longest = widest(ledger);
  const card = widest(cards);
  // Never smaller than text-heading (22px): a long card wraps instead.
  const steps = WORK_TYPE.filter((t) => t.px <= 30 && t.px >= READ_MIN);
  const readable = (t: WorkType): WorkType => (t.px >= READ_MIN ? t : steps[steps.length - 1]);

  type Try = { px: number; picW: number; picH: number; f: WorkType; cols: number; spans: Set<number>; bandH: number; cardType: WorkType; score: number };
  let band: Try | null = null;
  for (const f of steps) {
    const { cols, height: ledgerH, spans } = ledgerBlock(ledger, f.px, innerW);
    const cardType = readable(fitType(card, innerW - 40, f.px));
    const cardsH = cardRows > 0 ? cardRows * Math.round(cardType.px * 1.375) + 12 + Math.round(f.px * 0.5) : 0;
    const bandH = Math.ceil(14 + cardsH + ledgerH);
    for (const px of TRIP_PX) {
      const p = pic(innerW, px);
      const fits = !room.capped || p.height + GAP + bandH <= innerH;
      // Nothing fits the cap: the shortest board (the stage then scrolls a little).
      const score = fits && p.ok ? Math.min(px, f.px) + px / 1000 : -100 - (p.height + bandH) / 1000;
      if (!band || score > band.score) band = { px, picW: innerW, picH: p.height, f, cols, spans, bandH, cardType, score };
    }
  }
  const b = band as Try;

  let side: (Try & { colW: number }) | null = null;
  if (room.capped && room.w >= SIDE_FROM) {
    const colW = Math.max(280, Math.min(420, Math.round(room.w * 0.36)));
    const colIn = colW - 20;
    const f = steps.find((t) => workWidth(longest, t.px) + t.px + 16 <= colIn) ?? steps[steps.length - 1];
    const lineRows = ledger.reduce((n, l) => n + Math.max(1, Math.ceil((workWidth(l, f.px) + f.px + 16) / colIn)), 0);
    const cardType = readable(fitType(card, colIn - 30, f.px));
    const cardsH = cardRows > 0 ? cardRows * Math.round(cardType.px * 1.375) + 12 + Math.round(f.px * 0.5) : 0;
    const colH = cardsH + lineRows * Math.round(f.px * 1.5);
    const picW = room.w - colW - 3 * PAD;
    if (colH <= innerH) {
      for (const px of TRIP_PX) {
        const p = pic(picW, px);
        if (p.height > innerH || !p.ok) continue;
        side = { px, picW, picH: p.height, f, cols: 1, spans: new Set<number>(), bandH: colH, cardType, score: Math.min(px, f.px), colW };
        break;
      }
    }
  }

  if (side && side.score > b.score + 1) {
    return {
      mode: 'side', picW: side.picW, px: side.px, picH: side.picH,
      pic: { x: PAD, y: PAD + Math.max(0, (innerH - side.picH) / 2) },
      work: { x: room.w - PAD - side.colW, y: PAD, w: side.colW },
      height: room.h, ledgerType: side.f, cardType: side.cardType, cols: 1, spans: new Set<number>(),
    };
  }
  const total = b.picH + GAP + b.bandH;
  // Taller than the cap only when even the smallest picture and type do not fit: the stage then scrolls.
  const height = Math.max(room.h, Math.ceil(total + 2 * PAD));
  const y0 = PAD + Math.max(0, (height - 2 * PAD - total) / 2);
  return {
    mode: 'band', picW: b.picW, px: b.px, picH: b.picH,
    pic: { x: PAD, y: y0 },
    work: { x: PAD, y: y0 + b.picH + GAP, w: innerW },
    height, ledgerType: b.f, cardType: b.cardType, cols: b.cols, spans: b.spans,
  };
}
