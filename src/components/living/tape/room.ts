'use client';

/**
 * How much room a board has on the lesson stage, for the boards drawn at stage size by
 * their own layout (the bar board and the journey board; the sizing contract is at the
 * top of src/components/living/LivingScene.tsx).
 *
 * The board box sets --board-w and --board-h and hands the board a `size`. The board
 * reads its own root's width (a ResizeObserver on that element, never the window) and
 * --board-h, and draws its stage layout only when the room is wide: a 'tall' board, or a
 * wide box whose height is not the column player's fixed 288px. Anywhere else (a phone,
 * the practice sheet, the developer gallery's column) it returns null and the board
 * draws exactly as it always has.
 *
 * `capped`: from 1180px the box's height is the screen's height less the chrome around
 * it, so the board must fit inside it. Below that the stage scrolls, and --board-h is a
 * starting height the board may grow past to keep its maths big.
 */

import { useEffect, useLayoutEffect, useState, type RefObject } from 'react';

export interface StageRoom {
  /** The board's width, px. */
  w: number;
  /** --board-h, px. */
  h: number;
  /** True when the board must fit inside h (the stage from 1180px). */
  capped: boolean;
}

/** Below this width a board keeps its phone layout. */
export const STAGE_FROM = 560;
/** The column player's fixed board height (BoardBox COMPACT_H). */
const COLUMN_H = 288;
/** Where the stage caps the board's height (BoardBox WIDE_QUERY). */
const WIDE_QUERY = '(min-width: 1180px)';

const useIsoLayoutEffect = typeof window !== 'undefined' ? useLayoutEffect : useEffect;

/**
 * The stage room, null for the phone layout, or undefined until the board has been
 * measured once (a board waits for that before it plays a move, so the first move is not
 * played on a layout that is about to change).
 */
export function useStageRoom(ref: RefObject<HTMLElement>, size: 'tall' | 'compact' | undefined): StageRoom | null | undefined {
  const [room, setRoom] = useState<StageRoom | null | undefined>(undefined);
  useIsoLayoutEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    const wide = window.matchMedia ? window.matchMedia(WIDE_QUERY) : null;
    const read = () => {
      const w = el.clientWidth;
      const h = parseFloat(getComputedStyle(el).getPropertyValue('--board-h'));
      const stage = w >= STAGE_FROM && Number.isFinite(h) && h > 0 && (size === 'tall' || h !== COLUMN_H);
      const next: StageRoom | null = stage ? { w, h, capped: !!wide?.matches } : null;
      setRoom((prev) => {
        if (prev === null && next === null) return prev;
        if (prev === undefined) return next;
        if (prev && next && prev.w === next.w && prev.h === next.h && prev.capped === next.capped) return prev;
        return next;
      });
    };
    read();
    const ro = new ResizeObserver(read);
    ro.observe(el);
    // --board-h can change without the root changing size: watch the box's style.
    const box = el.closest('[data-board-box]');
    const mo = new MutationObserver(read);
    if (box) mo.observe(box, { attributes: true, attributeFilter: ['style'] });
    wide?.addEventListener?.('change', read);
    return () => {
      ro.disconnect();
      mo.disconnect();
      wide?.removeEventListener?.('change', read);
    };
  }, [ref, size]);
  return room;
}

/**
 * Type steps for the written working on a stage board, largest first: text-board (44),
 * text-stage (30), text-heading (22), text-question (19), text-body (17). Written out
 * whole so Tailwind generates them.
 */
export const WORK_TYPE: ReadonlyArray<{ px: number; cls: string }> = [
  { px: 44, cls: 'text-board' },
  { px: 30, cls: 'text-stage' },
  { px: 22, cls: 'text-heading' },
  { px: 19, cls: 'text-question' },
  { px: 17, cls: 'text-body' },
];

/** Estimated width of a line of maths in the board's extra-bold type at `px` (generous). */
export function workWidth(text: string, px: number): number {
  return Math.ceil(text.length * px * 0.62);
}

/** The largest working type step (at most `maxPx`) at which `text` fits in `room` px, else the smallest. */
export function fitType(text: string, room: number, maxPx = 44): { px: number; cls: string } {
  const steps = WORK_TYPE.filter((t) => t.px <= maxPx);
  return steps.find((t) => workWidth(text, t.px) <= room) ?? steps[steps.length - 1];
}

/** Space between ladder columns, px. */
export const LEDGER_COL_GAP = 28;

/**
 * The ladder of finished sums laid out in `width` px at type `px`: the number of columns that
 * makes it shortest, and its height. A line too long for one column takes a whole row
 * (`spans`); a line too long even for that wraps. Lines keep their places from the start, so
 * this is worked out once for the scene's whole ladder.
 */
export function ledgerBlock(lines: string[], px: number, width: number): { cols: number; height: number; spans: Set<number> } {
  const row = Math.round(px * 1.4);
  const gap = Math.round(px * 0.2);
  if (lines.length === 0) return { cols: 1, height: 0, spans: new Set() };
  // The tick after the check line, and a little slack for the highlighter.
  const need = (l: string) => workWidth(l, px) + px + 14;
  let best = { cols: 1, height: Infinity, spans: new Set<number>() };
  for (let cols = 1; cols <= Math.min(4, lines.length); cols++) {
    const colW = (width - (cols - 1) * LEDGER_COL_GAP) / cols;
    if (colW < px * 5) break;
    const spans = new Set<number>();
    let rows = 0;
    let rowsUsed = 0;
    let col = 0;
    lines.forEach((l, i) => {
      if (cols > 1 && need(l) > colW) {
        spans.add(i);
        if (col > 0) { rowsUsed++; col = 0; }
        rows += Math.max(1, Math.ceil(need(l) / width));
        rowsUsed++;
        return;
      }
      if (col === 0) rows += Math.max(1, Math.ceil(need(l) / colW));
      col++;
      if (col === cols) { col = 0; rowsUsed++; }
    });
    if (col > 0) rowsUsed++;
    const height = rows * row + Math.max(0, rowsUsed - 1) * gap;
    // A shorter ladder wins; at the same height, fewer columns read more easily.
    if (height < best.height - 1) best = { cols, height, spans };
  }
  return best;
}
