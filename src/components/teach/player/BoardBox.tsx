'use client';

import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';

/**
 * The box a lesson board is drawn in (the board sizing contract; the summary is at
 * the top of src/components/living/LivingScene.tsx).
 *
 * The box is as wide as the place it is put in. It tells the board how much room
 * it has in ONE way: two CSS variables on the box element,
 *
 *   --board-w   the width the board may fill, in px (the box's own width)
 *   --board-h   the height the board may fill, in px: on the lesson stage from
 *               1180px wide, what is left of the screen under the header and above
 *               the controls; in the phone lesson sheet, the height the sheet has left
 *               for the board (`fillHeight`); otherwise 288px for a compact board,
 *               384px for a tall one
 *
 * and the `size` it hands to the render function ('compact' on a phone and in the
 * practice sheet, 'tall' on the wider lesson stage), which every board view takes.
 *
 * Today's boards were drawn for a phone (about 340 to 360px wide). On the stage the
 * box is far wider, so:
 *
 *   - a board whose moves are measured in its own units (SCALE_SAFE below) is laid
 *     out at its phone width and enlarged as a whole with CSS `zoom`, which lays the
 *     text out again at the larger size, so it stays sharp. `data-board-fit="scale"`.
 *   - every other board is given the whole box, unscaled, and fits itself into it
 *     as it always has. `data-board-fit="native"`. (Their moves measure the screen
 *     with getBoundingClientRect and place things in board pixels, so scaling them
 *     would send the moving pieces to the wrong place.)
 *
 * A board redrawn at stage size opts out of the scaling by putting
 * `data-board-fit="stage"` on its own root element. The box then gives it the whole
 * box unscaled (native), whatever list it is on, and the board sizes itself from
 * --board-w and --board-h (for example `style={{ height: 'var(--board-h)' }}`).
 * Nothing else needs changing: not this file, not boardViews.tsx.
 *
 * The box also says which layout it is in, `data-board-mode="stage"` or
 * `data-board-mode="column"` (the `layout` prop). The ordinary board
 * (src/components/teach/WorkingBoard.tsx) reads it: on the stage its writing and
 * figures grow with the box; in a column they keep their phone sizes. Living
 * boards ignore it.
 */

export type BoardSize = 'tall' | 'compact';

// The server has no layout to measure, and React warns about useLayoutEffect there.
const useIsoLayoutEffect = typeof window !== 'undefined' ? useLayoutEffect : useEffect;
export type BoardFit = 'native' | 'scale';

/**
 * Boards that stay right when enlarged as a whole, with the width each was drawn at.
 * place: moves measured with offsetLeft/offsetTop (its own units); journey: no
 * screen measuring; factors: reads its scale off its own camera before measuring.
 */
const SCALE_SAFE: Readonly<Record<string, number>> = { place: 360, journey: 340, factors: 360 };

/** Enlarge only when it makes a real difference, and never past this. */
const MIN_SCALE = 1.1;
const MAX_SCALE = 2.4;

/** Below this width a board is compact, as on a phone. */
const TALL_FROM = 560;

/** The wide layout, where the side pane sits beside the board (as in src/components/ui/Stage.tsx). */
const WIDE_QUERY = '(min-width: 1180px)';

const COMPACT_H = 288;
const TALL_H = 384;
/** The least height a capped board is given, so a very short window still shows something useful. */
const MIN_CAP_H = 240;

export interface BoardBoxProps {
  /** The scene's board name (src/lib/living/registry.ts), or null for the ordinary board. */
  board: string | null;
  /**
   * 'stage': the lesson stage (taller boards from TALL_FROM, scaled boards, the
   * height cap from 1180px). 'column': a narrow player (practice), always compact
   * and never scaled, exactly as before.
   */
  layout: 'stage' | 'column';
  /**
   * On the stage from 1180px: how much must stay visible under the box (the step
   * dots, the card's padding, the controls), so the board is never taller than the
   * screen minus the controls.
   */
  reserveBelow?: number;
  /**
   * The height the place has for the board, in px, worked out by the player (the phone
   * lesson sheet: what is left of the sheet once everything else is in). When given,
   * --board-h is this height and the box is at least this tall, with a board drawn at a
   * fixed height in its middle (cut off at its own edge, as before); a board taller than
   * this makes the box taller (the sheet then scrolls) and is never cut off. The size stays as `layout` says. 0 or left out:
   * the usual heights.
   */
  fillHeight?: number;
  children: (size: BoardSize) => ReactNode;
  className?: string;
}

interface Fit {
  w: number;
  h: number;
  fit: BoardFit;
  scale: number;
  size: BoardSize;
}

const START: Fit = { w: 0, h: COMPACT_H, fit: 'native', scale: 1, size: 'compact' };

export default function BoardBox({ board, layout, reserveBelow = 0, fillHeight = 0, children, className = '' }: BoardBoxProps) {
  const boxRef = useRef<HTMLDivElement>(null);
  const innerRef = useRef<HTMLDivElement>(null);
  const [fit, setFit] = useState<Fit>(START);
  const fitRef = useRef<Fit>(START);

  useIsoLayoutEffect(() => {
    const box = boxRef.current;
    const inner = innerRef.current;
    if (!box || !inner) return undefined;
    const design = board ? SCALE_SAFE[board] : undefined;
    const wide = typeof window !== 'undefined' && window.matchMedia ? window.matchMedia(WIDE_QUERY) : null;

    const measure = () => {
      const w = box.clientWidth;
      if (w <= 0) return;
      const stage = layout === 'stage';

      // From 1180px on the stage: the board may not be taller than the screen minus
      // what sits above it (header, question) and what must stay visible below it.
      let cap = Infinity;
      if (stage && wide && wide.matches) {
        const top = box.getBoundingClientRect().top + window.scrollY;
        cap = Math.max(MIN_CAP_H, Math.floor(window.innerHeight - top - reserveBelow));
      }

      // A board redrawn at stage size says so on its root, and is never scaled.
      const ownSize = inner.querySelector('[data-board-fit="stage"]') !== null;
      const scalable = stage && design !== undefined && !ownSize;
      // Tall where there is room for it. A board that is enlarged stays compact: its
      // shape is wider than tall, so it can be enlarged more before it meets the cap.
      const size: BoardSize = stage && !scalable && w >= TALL_FROM && cap >= TALL_H ? 'tall' : 'compact';
      const prev = fitRef.current;
      let mode: BoardFit = 'native';
      let scale = 1;
      if (scalable && design) {
        // The board's height at its drawn width, whatever it is scaled by now.
        const natural = inner.getBoundingClientRect().height / (prev.fit === 'scale' ? prev.scale : 1);
        const byHeight = natural > 0 && cap !== Infinity ? cap / natural : Infinity;
        const s = Math.min(MAX_SCALE, w / design, byHeight);
        if (s >= MIN_SCALE) {
          mode = 'scale';
          scale = Math.floor(s * 100) / 100;
        }
      }
      const h = fillHeight > 0 ? Math.floor(fillHeight) : cap !== Infinity ? cap : size === 'tall' ? TALL_H : COMPACT_H;
      const next: Fit = { w, h, fit: mode, scale, size };
      if (prev.w === w && prev.h === h && prev.fit === mode && prev.scale === scale && prev.size === size) return;
      fitRef.current = next;
      setFit(next);
    };

    measure();
    const ro = new ResizeObserver(() => measure());
    ro.observe(box);
    // The board's own height (a board loaded on demand arrives after the box).
    ro.observe(inner);
    const onResize = () => measure();
    window.addEventListener('resize', onResize);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', onResize);
    };
  }, [board, layout, reserveBelow, fillHeight]);

  const design = board ? SCALE_SAFE[board] : undefined;
  const scaled = fit.fit === 'scale' && design !== undefined;
  const vars = {
    '--board-w': (fit.w > 0 ? fit.w : 0) + 'px',
    '--board-h': fit.h + 'px',
  } as CSSProperties;

  return (
    <div
      ref={boxRef}
      data-board-box=""
      data-board-mode={layout}
      data-board-fit={scaled ? 'scale' : 'native'}
      className={`relative w-full flex justify-center ${fillHeight > 0 ? 'items-center' : ''} ${className}`}
      style={fillHeight > 0 ? { ...vars, minHeight: Math.floor(fillHeight) } : vars}
    >
      <div
        ref={innerRef}
        // With a fill height, a board drawn shorter than the box is still cut off at its own
        // edge, as it was when the box was only as tall as the board.
        className={scaled ? 'shrink-0' : fillHeight > 0 ? 'w-full min-w-0 overflow-hidden' : 'w-full min-w-0'}
        style={scaled ? { width: design, zoom: fit.scale } : undefined}
      >
        {children(fit.size)}
      </div>
    </div>
  );
}
