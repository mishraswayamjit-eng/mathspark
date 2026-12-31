'use client';

import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import gsap from 'gsap';
import { signShown } from '@/lib/living/equation';
import { boardAt, earlierSource, splitSides, type BoardState, type Cursor, type FlowScene, type Ink, type Note } from '@/lib/living/flow';
import type { Token } from '@/lib/living/types';
import BalanceScale, { type ScaleMotion } from './BalanceScale';
import { phoneCamera, type Band } from './phoneCamera';

/**
 * The flow-down board (Living Maths, version 2).
 *
 * Every line of the solution has its place from the start (lines not reached
 * yet are invisible), so nothing on the board ever shifts: each animation is a
 * single journey from where something was to where it belongs.
 *   - A part that doesn't change drops straight down from the line above.
 *   - A working note ("4 × 3x") is built from copies of the terms it uses,
 *     flying in from the line above; then it drops into its slot as the answer.
 *   - "Do the same to both sides" puts the same sticky note into both zones.
 *   - Cancelled terms are crossed out; arcs and the answer ring are drawn on.
 *   - The check copies the first line down with the answer flying into every x,
 *     works each side out, and ticks the line where both sides match.
 * The left and right sides sit in two tinted zones with the equals sign between.
 * Only transform and opacity are animated. With reduced motion, each move simply
 * appears in place, with nothing flying.
 *
 * On the lesson stage (the board sizing contract: src/components/living/LivingScene.tsx)
 * the board draws itself at stage size once its box is wide enough (STAGE_CSS below):
 * it fills the box's height (--board-h), the balance scale stands beside the working,
 * the maths is up to text-board (44px) or text-board-lg (60px), lines two or more back
 * shrink a little (never under 17px), and what the move just made is marked in mint.
 * In a narrow box, and in a player that is not the stage (practice, the gallery), it is
 * the phone board, exactly as before.
 */

/** How long one move takes. */
export const FLOW_MOVE_MS = 850;
/** How long a working note stays up before it drops into place as the answer. */
export const NOTE_HOLD_MS = 1400;

const INK: Record<Ink, string> = {
  a: 'var(--color-action)',
  b: 'var(--color-strong)',
  op: 'var(--color-hint-ink)',
};
const TINT_LEFT = 'color-mix(in srgb, var(--color-action) 8%, var(--color-card))';
const TINT_RIGHT = 'var(--color-strong-soft)';
const BASE_PX = 40;
/** Numbers a child reads on a phone are 20 px or more. */
const MIN_PX = 20;
/**
 * A line too long for a phone even at MIN_PX (with the side heads shortened) goes smaller,
 * down to this, rather than run out of the window.
 */
const PHONE_FLOOR_PX = 15;

// ── Stage size (shared with the expressions board, ./expr/ExprBoard.tsx) ──────────

/** The maths on the stage: text-board, or text-board-lg when the lines are short and the box is tall. */
export const STAGE_PX = 44;
export const STAGE_LG_PX = 60;
/** A stage box at least this tall may use STAGE_LG_PX. */
export const STAGE_LG_FROM_H = 420;
/** Nothing a child reads on the stage is smaller than this. */
export const STAGE_MIN_PX = 20;
/** Lines two or more back are drawn at this share of the line size (but never under STAGE_MIN_PX). */
const EARLIER_SHARE = 0.74;

/**
 * Stage layout, decided by CSS alone. The board's root is an inline-size container; on
 * the lesson stage ([data-stage="stage"], src/components/ui/Stage.tsx) and from 480px
 * of board width, the frame fills the box's height and sets --lm-stage: 1, which the
 * board reads to size its maths. From 560px the picture stands beside the working;
 * between 480 and 560 it sits above it (.lm-band: a short band above, as tall as it
 * needs). Anywhere else (a narrow box, the practice sheet,
 * the gallery) none of this applies and the phone board is drawn as before.
 */
export const STAGE_CSS = `
.lm-board{container-type:inline-size;width:100%}
.lm-pic{display:none}
@container (min-width:480px){
  [data-stage="stage"] .lm-frame{--lm-stage:1;height:var(--board-h);display:grid;grid-template-columns:minmax(0,1fr);grid-template-rows:minmax(0,1fr);gap:12px;padding:12px}
  [data-stage="stage"] .lm-frame.lm-has-pic{grid-template-rows:minmax(0,36fr) minmax(0,64fr)}
  [data-stage="stage"] .lm-pic{display:flex}
}
@container (min-width:560px){
  [data-stage="stage"] .lm-frame.lm-has-pic{grid-template-columns:minmax(0,37fr) minmax(0,63fr);grid-template-rows:minmax(0,1fr);gap:16px;padding:16px}
  [data-stage="stage"] .lm-frame.lm-has-pic.lm-stack{grid-template-columns:minmax(0,1fr);grid-template-rows:minmax(0,33fr) minmax(0,67fr);gap:12px}
}
@container (min-width:480px){
  [data-stage="stage"] .lm-frame.lm-has-pic.lm-band{grid-template-columns:minmax(0,1fr);grid-template-rows:auto minmax(0,1fr);gap:12px;padding:12px}
  [data-stage="stage"] .lm-frame.lm-has-pic.lm-nopic{grid-template-columns:minmax(0,1fr);grid-template-rows:minmax(0,1fr)}
  [data-stage="stage"] .lm-frame.lm-nopic .lm-pic{display:none}
}
.lm-measure,.lm-measure *{transition:none!important}
.lm-head-short{display:none}
.lm-short .lm-head-short{display:inline}
.lm-short .lm-head-full{display:none}
.lm-mint{position:relative;isolation:isolate}
.lm-mint::before{content:"";position:absolute;z-index:-1;left:-0.12em;right:-0.12em;top:14%;bottom:4%;background:var(--color-hl-mint);border-radius:36% 64% 52% 48%/58% 44% 56% 42%;transform:rotate(-1.5deg)}
@media (prefers-reduced-motion:no-preference){
  .lm-mint::before{transform-origin:left center;animation:lm-wipe 300ms ease-out both;animation-delay:var(--lm-wipe-delay,0ms)}
}
@keyframes lm-wipe{from{transform:rotate(-1.5deg) scaleX(0)}to{transform:rotate(-1.5deg) scaleX(1)}}
`;

/** The working fades out at its top edge on the stage, so a line the camera has moved past is never cut in half. */
export const STAGE_FADE = 'linear-gradient(to bottom, transparent 0, black 22px)';

/** Is the stage layout on? STAGE_CSS sets --lm-stage on the frame. */
export function stageIsOn(frame: HTMLElement | null): boolean {
  return !!frame && getComputedStyle(frame).getPropertyValue('--lm-stage').trim() === '1';
}

/** Below this, lines beside the picture are too small: the picture goes above instead (when that helps enough). */
const SIDE_MIN_PX = 30;

/** A frame at least this tall has room for the picture above the working. */
const STACK_FROM_H = 460;

/**
 * Where the picture goes: beside the working (from 560px), or, when the widest line
 * (`natural` px wide at text-board) would be under `sideMin` beside it and a fifth
 * bigger or more across the whole width, above it in a tall frame and left out in a
 * short one (the working is what must be read). Read from the frame's size and the lines
 * alone, so it never flips back and forth.
 */
export function pictureFor(frame: HTMLElement | null, natural: number, sideMin = SIDE_MIN_PX): 'side' | 'above' | 'none' {
  if (!frame || frame.clientWidth < 560) return 'side';
  const full = frame.clientWidth - 32 - 4 - 16;
  const side = (frame.clientWidth - 32 - 16) * 0.63 - 4 - 16;
  const pxSide = (STAGE_PX * side) / Math.max(1, natural);
  const pxFull = (STAGE_PX * full) / Math.max(1, natural);
  if (pxSide >= sideMin || pxFull < pxSide * 1.2) return 'side';
  return frame.clientHeight >= STACK_FROM_H ? 'above' : 'none';
}

/** The size lines two or more back are drawn at, as a share of the line size. */
export function earlierShare(fontPx: number): number {
  return Math.min(1, Math.max(EARLIER_SHARE, STAGE_MIN_PX / Math.max(1, fontPx)));
}

interface Pt { x: number; y: number }

/**
 * Lines two or more back, smaller: each such line (its cells and every mark drawn on
 * it) is scaled about one point of that line, so nothing on the board moves in layout
 * and nothing drawn on a line leaves it. Board coordinates throughout.
 *
 * `rows(line)` gives the line's cells, `pivot(line)` the point it shrinks towards (both
 * measured with the cells unscaled), `marks(line)` the HTML and SVG marks drawn on it.
 * Call `clear()` before measuring anything, and `apply()` once everything is placed.
 */
export function earlierRows(opts: {
  board: HTMLElement;
  lines: number;
  rows: (line: number) => HTMLElement[];
  pivot: (line: number) => Pt | null;
  marks: (line: number) => Element[];
}) {
  const origin = () => opts.board.getBoundingClientRect();
  const topLeft = (el: Element, o: DOMRect): Pt => {
    const r = el.getBoundingClientRect();
    return { x: r.left - o.left, y: r.top - o.top };
  };
  const all = () => {
    const out: HTMLElement[] = [];
    for (let l = 0; l < opts.lines; l++) out.push(...opts.rows(l));
    return out;
  };
  return {
    clear() {
      const cells = all();
      if (cells.length) gsap.set(cells, { clearProps: 'transform' });
    },
    /** Scale each line to `share(line)`, tweening from `was(line)` when `track` is given. */
    apply(share: (line: number) => number, was: (line: number) => number, track?: (t: gsap.core.Animation) => void) {
      const o = origin();
      for (let l = 0; l < opts.lines; l++) {
        const s1 = share(l);
        const s0 = was(l);
        if (s1 === 1 && s0 === 1) continue;
        const p = opts.pivot(l);
        if (!p) continue;
        const htmlAt = (el: HTMLElement, s: number, at: Pt) => ({ x: (1 - s) * (p.x - at.x), y: (1 - s) * (p.y - at.y), scale: s, transformOrigin: '0 0' });
        for (const cell of opts.rows(l)) {
          const at = topLeft(cell, o);
          if (track && s0 !== s1) track(gsap.fromTo(cell, htmlAt(cell, s0, at), { ...htmlAt(cell, s1, at), duration: 0.6, ease: 'power2.inOut' }));
          else gsap.set(cell, htmlAt(cell, s1, at));
        }
        for (const m of opts.marks(l)) {
          if (m instanceof SVGElement) {
            const to = { scale: s1, svgOrigin: `${p.x} ${p.y}` };
            if (track && s0 !== s1) track(gsap.to(m, { ...to, duration: 0.6, ease: 'power2.inOut' }));
            else gsap.set(m, to);
          } else if (m instanceof HTMLElement) {
            // Placed with left/top in board coordinates.
            const at = { x: parseFloat(m.style.left) || 0, y: parseFloat(m.style.top) || 0 };
            if (track && s0 !== s1) track(gsap.to(m, { ...htmlAt(m, s1, at), duration: 0.6, ease: 'power2.inOut' }));
            else gsap.set(m, htmlAt(m, s1, at));
          }
        }
      }
    },
  };
}

/** Where a box on a line shrunk by `s` about `p` is seen. */
export function seenBox(b: { x: number; y: number; w: number; h: number }, p: Pt, s: number) {
  return { x: p.x + s * (b.x - p.x), y: p.y + s * (b.y - p.y), w: b.w * s, h: b.h * s };
}

/** The ids of the tokens this frame makes (built from others, not come straight down), for the mint highlighter. */
export function madeNow(frame: { show?: string[]; from?: Record<string, string[]> } | undefined): Set<string> {
  const out = new Set<string>();
  if (!frame?.from) return out;
  for (const id of frame.show ?? []) if (frame.from[id]) out.add(id);
  return out;
}

/** How long the move for this frame takes, so the player can wait for it. */
export function frameMs(scene: FlowScene, cursor: Cursor): number {
  const frame = scene.lines[cursor.line]?.frames[cursor.frame];
  if (!frame) return 0;
  return holdsNote(frame.notes, frame.from) ? NOTE_HOLD_MS + FLOW_MOVE_MS : FLOW_MOVE_MS;
}

/** Does this frame write a working note and then use it up? Then the note is held before it drops. */
function holdsNote(notes: Note[] | undefined, from: Record<string, string[]> | undefined): boolean {
  const made = new Set((notes ?? []).filter((n) => n.place === 'slot').map((n) => 'note:' + n.id));
  return Object.values(from ?? {}).some((sources) => sources.some((s) => made.has(s)));
}

function body(text: string): ReactNode {
  const parts: ReactNode[] = [];
  let run = '';
  for (let i = 0; i < text.length; i++) {
    const ch = text.charAt(i);
    if (/[a-z]/.test(ch)) {
      if (run) { parts.push(run); run = ''; }
      parts.push(<i key={i} className="font-serif pr-[0.04em]">{ch}</i>);
    } else {
      run += ch;
    }
  }
  if (run) parts.push(run);
  return parts;
}

interface Box { x: number; y: number; w: number; h: number }

export interface Lopsided {
  /** The line whose sides stop being equal. */
  line: number;
  /** The token the one-sided note sits over. */
  at: string;
  text: string;
  key: number;
}

interface Props {
  scene: FlowScene;
  cursor: Cursor;
  /** Changes on every move. */
  cursorKey: number;
  /** True when the cursor moved forward by one frame: play the move. Otherwise just show the board. */
  animate: boolean;
  reducedMotion: boolean;
  lopsided: Lopsided | null;
  /** compact: a shorter board, for inside a lesson where the child's choices must stay in view. */
  size?: 'tall' | 'compact';
}

export default function FlowBoard({ scene, cursor, cursorKey, animate, reducedMotion, lopsided, size = 'tall' }: Props) {
  const stageRef = useRef<HTMLDivElement>(null);
  const boardRef = useRef<HTMLDivElement>(null);
  const overlayRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const prevRef = useRef<BoardState | null>(null);
  const lastKeyRef = useRef<number | null>(null);
  const notesRef = useRef<Map<string, HTMLElement>>(new Map());
  const [fontPx, setFontPx] = useState(BASE_PX);
  const frameRef = useRef<HTMLDivElement>(null);
  const picRef = useRef<HTMLDivElement>(null);
  /** The stage layout is on (STAGE_CSS decides; the board reads it when it fits itself). */
  const [stageOn, setStageOn] = useState(false);
  const stageOnRef = useRef(false);
  /** Stage: where the balance scale goes (lines too long to share the width put it above, or leave it out). */
  const [picture, setPicture] = useState<'side' | 'above' | 'none'>('side');
  /** The room the balance scale has beside the working, in px (stage only). */
  const [picBox, setPicBox] = useState<{ w: number; h: number } | null>(null);
  /** The line each line was drawn at, as a share of the line size, when the last move ran. */
  const sharesRef = useRef<number[]>([]);

  const state = useMemo(() => boardAt(scene, cursor), [scene, cursor]);

  // ── Fit the whole solution's width to the screen, once and on resize ──────
  useLayoutEffect(() => {
    const stage = stageRef.current;
    const board = boardRef.current;
    if (!stage || !board) return;
    const fit = () => {
      const on = stageIsOn(frameRef.current);
      stageOnRef.current = on;
      setStageOn(on);
      // On the stage: up to text-board-lg when the lines are short and the box is tall, else text-board.
      const top = on ? (stage.clientHeight >= STAGE_LG_FROM_H ? STAGE_LG_PX : STAGE_PX) : BASE_PX;
      const least = on ? STAGE_MIN_PX : MIN_PX;
      // Measure at once: with reduced motion the app gives every element a tiny transition,
      // which would hand back the old size.
      board.classList.add('lm-measure');
      board.style.fontSize = top + 'px';
      const natural = board.scrollWidth;
      if (on) setPicture(pictureFor(frameRef.current, (natural * STAGE_PX) / top));
      const avail = stage.clientWidth - 16;
      let px = Math.max(least, Math.min(top, Math.floor((top * avail) / Math.max(1, natural))));
      // text-board-lg only when the whole solution fits at it; otherwise text-board at most.
      if (on && top === STAGE_LG_PX && px < STAGE_LG_PX) px = Math.min(px, STAGE_PX);
      board.style.fontSize = px + 'px';
      // Too wide even so: the side heads say just "Left" and "Right".
      board.classList.remove('lm-short');
      if (board.scrollWidth > avail + 1) board.classList.add('lm-short');
      // The side headers keep their size, so check the width and step down until it fits
      // (on a phone, below MIN_PX only for a line that cannot fit otherwise).
      const floor = on ? least : PHONE_FLOOR_PX;
      while (px > floor && board.scrollWidth > avail + 1) {
        px -= 1;
        board.style.fontSize = px + 'px';
      }
      board.classList.remove('lm-measure');
      setFontPx(px);
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(stage);
    return () => ro.disconnect();
  }, [scene]);

  // ── The picture's room (stage only) ───────────────────────────────────────
  useLayoutEffect(() => {
    const pic = picRef.current;
    if (!pic) return;
    const measure = () => {
      const w = pic.clientWidth;
      const h = pic.clientHeight;
      setPicBox((b) => (w <= 0 || h <= 0 ? null : b && b.w === w && b.h === h ? b : { w, h }));
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(pic);
    return () => ro.disconnect();
  }, []);

  // ── Moves ─────────────────────────────────────────────────────────────────
  useLayoutEffect(() => {
    const stage = stageRef.current;
    const board = boardRef.current;
    const overlay = overlayRef.current;
    const svg = svgRef.current;
    if (!stage || !board || !overlay || !svg) return;

    // Measured fresh each time: the board itself moves with the camera.
    const boxOf = (el: Element): Box => {
      const origin = board.getBoundingClientRect();
      const r = el.getBoundingClientRect();
      return { x: r.left - origin.left, y: r.top - origin.top, w: r.width, h: r.height };
    };
    const tokenEl = (line: number, id: string) => board.querySelector<HTMLElement>(`[data-k="${line}:${id}"]`);
    const zoneEl = (line: number, side: 'left' | 'right') => board.querySelector<HTMLElement>(`[data-zone="${line}:${side}"]`);
    const notes = notesRef.current;
    // Mounted on the first move (after a story told on the ordinary board): play it from an empty board.
    const prev = prevRef.current ?? (cursor.line === 0 && cursor.frame === 0 ? boardAt(scene, { line: 0, frame: -1 }) : null);
    // A re-run for the same move (the text was re-fitted) redraws without playing it again.
    const fresh = lastKeyRef.current !== cursorKey;
    lastKeyRef.current = cursorKey;
    // Story beats before the first line (frame −1) have no move to play.
    const playing = scene.lines[cursor.line]?.frames[cursor.frame];
    const forward = animate && fresh && prev !== null && !reducedMotion && playing !== undefined;
    const move = FLOW_MOVE_MS / 1000;
    const tweens: gsap.core.Animation[] = [];
    const track = <T extends gsap.core.Animation>(t: T) => { tweens.push(t); return t; };

    // On the stage, lines two or more back are smaller. Everything below is measured with
    // every line at full size; the lines are shrunk again at the end of this move.
    const onStage = stageOnRef.current;
    const share = earlierShare(fontPx);
    const shareOf = (l: number, current: number) => (onStage && l <= current - 2 ? share : 1);
    const wasShares = sharesRef.current;
    const pivotOf = (l: number): Pt | null => {
      const gate = board.querySelector<HTMLElement>(`[data-gate="${l}"]`);
      if (!gate) return null;
      const b = boxOf(gate);
      return { x: b.x + b.w / 2, y: b.y + b.h / 2 };
    };
    const rows = earlierRows({
      board,
      lines: scene.lines.length,
      rows: (l) => Array.from(board.querySelectorAll<HTMLElement>(`[data-zone="${l}:left"], [data-gate="${l}"], [data-zone="${l}:right"]`)),
      pivot: pivotOf,
      marks: (l) => [
        ...Array.from(overlay.querySelectorAll(`[data-line="${l}"], [data-tick="${l}"]`)),
        ...Array.from(svg.querySelectorAll(`[data-line="${l}"]`)),
      ],
    });
    const scaling = onStage || wasShares.some((s) => s !== 1);
    if (scaling) rows.clear();
    const finishRows = (smooth: boolean) => {
      if (!scaling) { sharesRef.current = []; return; }
      const now = scene.lines.map((_, l) => shareOf(l, state.current));
      rows.apply((l) => now[l], (l) => wasShares[l] ?? 1, smooth ? track : undefined);
      sharesRef.current = now;
    };

    /** The box around the terms showing on one side of a line (not the whole zone). */
    const contentBox = (line: number, side: 'left' | 'right'): Box | null => {
      const zone = zoneEl(line, side);
      if (!zone) return null;
      const boxes = Array.from(zone.querySelectorAll<HTMLElement>('[data-k]'))
        .filter((el) => el.style.visibility !== 'hidden')
        .map(boxOf);
      if (boxes.length === 0) return null;
      const x1 = Math.min(...boxes.map((b) => b.x));
      const y1 = Math.min(...boxes.map((b) => b.y));
      const x2 = Math.max(...boxes.map((b) => b.x + b.w));
      const y2 = Math.max(...boxes.map((b) => b.y + b.h));
      return { x: x1, y: y1, w: x2 - x1, h: y2 - y1 };
    };

    /**
     * Arcs belong to the line being built: once it is done they go. Notes and crossings-out on
     * older lines fade with their line, so the eye stays on the working.
     */
    const settle = (smooth: boolean) => {
      svg.querySelectorAll<SVGElement>('[data-arc-line]').forEach((p) => {
        if (Number(p.dataset.arcLine) === state.current - 1) return;
        if (smooth) track(gsap.to(p, { opacity: 0, duration: 0.4, onComplete: () => p.remove() }));
        else p.remove();
      });
      const marks = [
        ...Array.from(overlay.querySelectorAll<HTMLElement>('[data-line]')),
        ...Array.from(svg.querySelectorAll<SVGElement>('[data-line]')),
      ];
      marks.forEach((m) => {
        const opacity = Number(m.dataset.line) >= state.current - 1 ? 1 : 0.4;
        // Moving forward, lines only ever fade (new notes run their own entrance).
        if (!smooth) gsap.set(m, { opacity });
        else if (opacity < 1) track(gsap.to(m, { opacity, duration: 0.6 }));
      });
    };

    // Notes are 20 px or more, also once their line is drawn smaller on the stage.
    const noteMin = onStage ? Math.ceil(MIN_PX / share) : MIN_PX;
    // A note as an element, placed on the board.
    const placeNote = (note: Note, line: number): HTMLElement | null => {
      const el = document.createElement('div');
      el.dataset.note = note.id;
      el.setAttribute('aria-hidden', 'true');
      const ink = INK[note.ink ?? (note.kind === 'op' ? 'op' : 'a')];
      Object.assign(el.style, {
        position: 'absolute', left: '0px', top: '0px', whiteSpace: 'nowrap', lineHeight: '1.1',
        color: ink, fontWeight: '600',
      } as CSSProperties);
      if (note.place === 'under') {
        const z = contentBox(line, note.at as 'left' | 'right');
        if (!z) return null;
        Object.assign(el.style, { width: z.w + 'px', textAlign: 'center', fontSize: `max(${noteMin}px, 0.72em)` });
        el.innerHTML = `<div style="height:0.1em;margin:0 0 0.08em;border-radius:9px;background:${ink}"></div>`;
        const t = document.createElement('div');
        t.textContent = note.text;
        el.appendChild(t);
        overlay.appendChild(el);
        el.style.left = z.x + 'px';
        el.style.top = z.y + z.h + 2 + 'px';
        el.dataset.line = String(line);
        return el;
      }
      el.textContent = note.text;
      Object.assign(el.style, {
        fontSize: `max(${noteMin}px, ${note.place === 'slot' ? '0.74em' : '0.64em'})`,
        padding: '0.05em 0.3em',
        borderRadius: '0.35em',
        background: note.kind === 'op' ? 'var(--color-hint)' : `color-mix(in srgb, ${ink} 10%, var(--color-card))`,
        border: `1.5px solid color-mix(in srgb, ${ink} 35%, transparent)`,
      } as CSSProperties);
      const anchor = tokenEl(line, note.at);
      if (!anchor) return null;
      overlay.appendChild(el);
      const a = boxOf(anchor);
      el.style.left = a.x + a.w / 2 - el.offsetWidth / 2 + 'px';
      el.style.top = (note.place === 'slot' ? a.y - el.offsetHeight - 3 : a.y - el.offsetHeight * 0.8) + 'px';
      el.dataset.line = String(line);
      return el;
    };

    const strikeLine = (key: string): SVGLineElement | null => {
      const onNote = key.startsWith('note:');
      const el = onNote ? notes.get(key.slice(5)) : (() => {
        const [line, id] = key.split(':');
        return tokenEl(Number(line), id);
      })();
      if (!el) return null;
      const strikeOn = onNote ? el.dataset.line ?? '' : key.split(':')[0];
      // A bracket crossed out keeps the sign before it ("+ (" → "+"): cross out the bracket alone.
      const b = boxOf(el.querySelector<HTMLElement>('[data-glyph]') ?? el);
      const l = document.createElementNS('http://www.w3.org/2000/svg', 'line');
      l.setAttribute('x1', String(b.x - 3));
      l.setAttribute('y1', String(b.y + b.h * 0.62));
      l.setAttribute('x2', String(b.x + b.w + 3));
      l.setAttribute('y2', String(b.y + b.h * 0.38));
      l.setAttribute('stroke', 'var(--color-ink)');
      l.setAttribute('stroke-width', String(Math.max(2, fontPx * 0.07)));
      l.setAttribute('stroke-linecap', 'round');
      l.setAttribute('pathLength', '1');
      l.style.strokeDasharray = '1';
      l.dataset.strike = key;
      l.dataset.line = strikeOn;
      svg.appendChild(l);
      return l;
    };

    const arcPaths = (arc: BoardState['arcs'][number]): SVGPathElement[] => {
      const src = tokenEl(arc.line, arc.from);
      if (!src) return [];
      const a = boxOf(src);
      return arc.to.flatMap((id, i) => {
        const el = tokenEl(arc.line, id);
        if (!el) return [];
        const b = boxOf(el);
        const x1 = a.x + a.w / 2;
        const x2 = b.x + b.w / 2;
        const y = Math.min(a.y, b.y) + a.h * 0.08;
        const lift = a.h * (0.45 + i * 0.22);
        const p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
        p.setAttribute('d', `M ${x1} ${y} Q ${(x1 + x2) / 2} ${y - lift * 1.5} ${x2} ${y}`);
        p.setAttribute('fill', 'none');
        p.setAttribute('stroke', INK[arc.ink ?? 'a']);
        p.setAttribute('stroke-width', String(Math.max(2, fontPx * 0.07)));
        p.setAttribute('stroke-linecap', 'round');
        p.setAttribute('pathLength', '1');
        p.style.strokeDasharray = '1';
        p.dataset.arc = arc.key;
        p.dataset.arcLine = String(arc.line);
        svg.appendChild(p);
        return [p];
      });
    };

    /** Something that flies: a note, a token on an earlier line ('L<n>:<id>') or a token on the line above. */
    const sourceEl = (s: string, above: number): HTMLElement | null | undefined => {
      if (s.startsWith('note:')) return notes.get(s.slice(5));
      const earlier = earlierSource(s);
      return earlier ? tokenEl(earlier.line, earlier.id) : tokenEl(above, s);
    };

    const tickEl = (line: number): HTMLElement | null => {
      const b = contentBox(line, 'right');
      if (!b) return null;
      const el = document.createElement('div');
      el.textContent = '✓';
      el.setAttribute('aria-hidden', 'true');
      Object.assign(el.style, {
        position: 'absolute', left: b.x + b.w + fontPx * 0.35 + 'px', top: b.y + 'px', height: b.h + 'px',
        display: 'flex', alignItems: 'center', color: 'var(--color-success)', fontWeight: '800', fontSize: '1.1em',
      } as CSSProperties);
      el.dataset.tick = String(line);
      overlay.appendChild(el);
      // No room after the line inside the window (a long line on a phone): under its end instead.
      const roomRight = stage.clientWidth - board.offsetLeft - 4;
      if (b.x + b.w + fontPx * 0.35 + el.offsetWidth > roomRight) {
        Object.assign(el.style, { left: Math.max(0, Math.min(b.x + b.w, roomRight) - el.offsetWidth) + 'px', top: b.y + b.h + 'px' });
      }
      return el;
    };

    const ringEl = (line: number): SVGEllipseElement | null => {
      const a = contentBox(line, 'left');
      const b = contentBox(line, 'right');
      if (!a || !b) return null;
      const x1 = Math.min(a.x, b.x);
      const x2 = Math.max(a.x + a.w, b.x + b.w);
      const y1 = Math.min(a.y, b.y);
      const y2 = Math.max(a.y + a.h, b.y + b.h);
      const e = document.createElementNS('http://www.w3.org/2000/svg', 'ellipse');
      e.setAttribute('cx', String((x1 + x2) / 2));
      e.setAttribute('cy', String((y1 + y2) / 2));
      e.setAttribute('rx', String((x2 - x1) / 2 + fontPx * 0.9));
      e.setAttribute('ry', String((y2 - y1) / 2 + fontPx * 0.3));
      e.setAttribute('fill', 'none');
      e.setAttribute('stroke', 'var(--color-success)');
      e.setAttribute('stroke-width', String(Math.max(3, fontPx * 0.09)));
      e.setAttribute('pathLength', '1');
      e.style.strokeDasharray = '1';
      e.dataset.ring = '1';
      e.dataset.line = String(line);
      svg.appendChild(e);
      return e;
    };

    // A line's band on the board: its cells, the chips written over it and the notes under it.
    const lineBand = (l: number, core = false): Band | null => {
      const els = [zoneEl(l, 'left'), board.querySelector<HTMLElement>(`[data-gate="${l}"]`), zoneEl(l, 'right')].filter((e): e is HTMLElement => !!e);
      if (!els.length) return null;
      const bs = els.map(boxOf);
      const zTop = Math.min(...bs.map((b) => b.y));
      const zBottom = Math.max(...bs.map((b) => b.y + b.h));
      let top = zTop;
      let bottom = zBottom;
      if (core) return { top, bottom };
      const notePx = Math.max(MIN_PX, fontPx * 0.74);
      state.notes.forEach(({ line, note }) => {
        if (line !== l) return;
        if (note.place === 'under') bottom = Math.max(bottom, zBottom + Math.max(MIN_PX, fontPx * 0.72) * 1.3 + 4);
        else top = Math.min(top, zTop - notePx * 1.25 - 3);
      });
      return { top, bottom };
    };
    // On a phone: the line being worked on (with its chips and notes) is always in view, the
    // line it is made from too when there is room (always while nothing is written on the
    // new line yet), and no line is cut in half at the top.
    const phoneTarget = (viewH: number, want: number) => {
      const cur = lineBand(state.current);
      if (!cur) return want;
      const written = !!(contentBox(state.current, 'left') || contentBox(state.current, 'right'));
      const before = state.current > 0 ? lineBand(state.current - 1) : null;
      const must = written || !before ? cur : before;
      const wish = written ? (before ? [before] : []) : [cur];
      const bands: Band[] = [];
      const whole: Band[] = [];
      for (let l = 0; l <= state.current; l++) {
        // The lines themselves; their chips and notes too where there is a place for that.
        const b = lineBand(l, true);
        if (b) bands.push(b);
        const w = lineBand(l);
        if (w) whole.push(w);
      }
      const head = board.querySelector<HTMLElement>('[data-side-head]');
      if (head) { const b = boxOf(head); bands.push({ top: b.y, bottom: b.y + b.h }); }
      return phoneCamera({ want, viewH, must, wish, rows: bands, whole });
    };

    // The camera: keep the line being worked on a little below the middle.
    const row = zoneEl(state.current, 'left');
    if (row) {
      const rb = boxOf(row);
      const stageH = stage.clientHeight;
      const boardH = board.offsetHeight;
      // On the stage the line being worked on sits near the middle from the start, so the
      // working never huddles at the top of a tall box.
      let target = onStage
        ? Math.min(stageH * 0.3, Math.max(stageH - boardH - 8, stageH * 0.5 - (rb.y + rb.h / 2)))
        : phoneTarget(stageH, Math.max(Math.min(0, stageH - boardH - 8), Math.min(0, stageH * 0.55 - (rb.y + rb.h / 2))));
      if (onStage) {
        // Everything shown so far, or else the line before, is kept whole under the top fade;
        // the line being worked on always is.
        const bottom = rb.y + rb.h;
        const before = zoneEl(state.current - 1, 'left');
        for (const el of [board.firstElementChild, before]) {
          if (!el) continue;
          const top = boxOf(el).y;
          if (bottom - top <= stageH - 40) { target = Math.max(target, 24 - top); break; }
        }
        target = Math.max(target, 24 - rb.y);
      }
      const from = Number(board.dataset.camY ?? target);
      board.dataset.camY = String(target);
      gsap.set(board, { y: from });
      if (forward && from !== target) track(gsap.to(board, { y: target, duration: 0.8, ease: 'power2.inOut' }));
      else gsap.set(board, { y: target });
    }

    if (!forward) {
      // Draw the board as it stands, with no movement.
      overlay.innerHTML = '';
      svg.innerHTML = '';
      notes.clear();
      state.notes.forEach(({ line, note }, id) => {
        const el = placeNote(note, line);
        if (el) notes.set(id, el);
      });
      if (reducedMotion) {
        // Nothing flies, so keep this move's working ("4 × 3x") on show above the term it made.
        const now = scene.lines[cursor.line]?.frames[cursor.frame];
        for (const n of now?.notes ?? []) {
          if (n.place === 'slot' && !state.notes.has(n.id)) placeNote(n, cursor.line);
        }
      }
      state.strikes.forEach((k) => strikeLine(k));
      state.arcs.filter((a) => a.line === state.current - 1).forEach((a) => arcPaths(a));
      state.rings.forEach((l) => ringEl(l));
      state.ticks.forEach((l) => tickEl(l));
      settle(false);
      finishRows(false);
      prevRef.current = state;
      return () => tweens.forEach((t) => t.kill());
    }

    const frame = scene.lines[cursor.line].frames[cursor.frame];
    const line = cursor.line;
    const above = line - 1;
    const hold = holdsNote(frame.notes, frame.from) ? NOTE_HOLD_MS / 1000 : 0;

    /** A copy of an element, left where it is, ready to fly. */
    const ghostOf = (el: HTMLElement): HTMLElement => {
      let b = boxOf(el);
      // A term on a line drawn smaller (stage) starts from where it is seen, at its size.
      const onLine = Number((el.dataset.k ?? el.dataset.line ?? '').split(':')[0]);
      const seen = Number.isFinite(onLine) ? wasShares[onLine] ?? 1 : 1;
      const p = seen !== 1 ? pivotOf(onLine) : null;
      if (p) b = seenBox(b, p, seen);
      const g = el.cloneNode(true) as HTMLElement;
      g.removeAttribute('data-k');
      g.removeAttribute('data-note');
      g.removeAttribute('data-line');
      g.classList.remove('lm-mint');
      Object.assign(g.style, {
        position: 'absolute', left: b.x + 'px', top: b.y + 'px', margin: '0', visibility: 'visible', opacity: '1',
      } as CSSProperties);
      overlay.appendChild(g);
      if (p) gsap.set(g, { scale: seen, transformOrigin: '0 0' });
      return g;
    };
    const flyInto = (srcEl: HTMLElement, target: Box, delay: number, removeSource: boolean) => {
      const g = removeSource ? srcEl : ghostOf(srcEl);
      const s = boxOf(g);
      track(gsap.to(g, {
        x: target.x + target.w / 2 - (s.x + s.w / 2),
        y: target.y + target.h / 2 - (s.y + s.h / 2),
        scale: 0.7, opacity: 0, duration: move * 0.8, delay, ease: 'power2.inOut',
        onComplete: () => g.remove(),
      }));
    };

    // 1. New notes: built from flying copies of what they use, or dropped in like a card.
    for (const n of frame.notes ?? []) {
      const nLine = n.place === 'slot' ? line : above;
      const el = placeNote(n, nLine);
      if (!el) continue;
      notes.set(n.id, el);
      const target = boxOf(el);
      const sources = (n.from ?? [])
        .map((s) => sourceEl(s, above))
        .filter((e): e is HTMLElement => !!e);
      if (sources.length > 0) {
        sources.forEach((s) => flyInto(s, target, 0, false));
        track(gsap.fromTo(el, { opacity: 0, scale: 0.6 }, { opacity: 1, scale: 1, duration: move * 0.5, delay: move * 0.55, ease: 'back.out(1.8)' }));
      } else if (n.place === 'under') {
        track(gsap.fromTo(el, { opacity: 0, scaleX: 0.2, transformOrigin: '50% 0%' }, { opacity: 1, scaleX: 1, duration: move * 0.7, ease: 'power2.out' }));
      } else {
        track(gsap.fromTo(el, { opacity: 0, y: -fontPx * 0.9, rotation: -6 }, { opacity: 1, y: 0, rotation: 0, duration: move * 0.7, ease: 'back.out(1.6)' }));
      }
    }

    // 2. Crossings-out and arcs, drawn like a pen.
    for (const k of Array.from(state.strikes)) {
      if (prev.strikes.has(k)) continue;
      const l = strikeLine(k);
      if (l) track(gsap.fromTo(l, { strokeDashoffset: 1 }, { strokeDashoffset: 0, duration: 0.4, ease: 'power1.inOut' }));
    }
    const oldArcs = new Set(prev.arcs.map((a) => a.key));
    for (const a of state.arcs) {
      if (oldArcs.has(a.key) || a.line !== line - 1) continue;
      arcPaths(a).forEach((p, i) => track(gsap.fromTo(p, { strokeDashoffset: 1 }, { strokeDashoffset: 0, duration: 0.45, delay: 0.15 + i * 0.35, ease: 'power2.out' })));
    }

    // 3. New terms on the line being built.
    const before = prev.current === line ? prev.visible[line] ?? new Set<string>() : new Set<string>();
    for (const id of Array.from(state.visible[line] ?? [])) {
      if (before.has(id)) continue;
      const el = tokenEl(line, id);
      if (!el) continue;
      const me = boxOf(el);
      const sources = frame.from?.[id];
      const aboveEl = tokenEl(above, id);

      if (!sources && aboveEl) {
        // Unchanged: straight down.
        const a = boxOf(aboveEl);
        track(gsap.fromTo(el, { x: a.x - me.x, y: a.y - me.y }, { x: 0, y: 0, duration: move, ease: 'power2.inOut' }));
        continue;
      }
      if (!sources) {
        track(gsap.fromTo(el, { opacity: 0 }, { opacity: 1, duration: move * 0.6 }));
        continue;
      }
      const noteSource = sources.find((s) => s.startsWith('note:') && notes.get(s.slice(5)) && state.notes.get(s.slice(5)) === undefined);
      if (noteSource) {
        // A working note drops into its slot and becomes the answer.
        const id2 = noteSource.slice(5);
        const noteEl = notes.get(id2);
        notes.delete(id2);
        if (noteEl) {
          const nb = boxOf(noteEl);
          track(gsap.to(noteEl, {
            x: me.x + me.w / 2 - (nb.x + nb.w / 2), y: me.y + me.h / 2 - (nb.y + nb.h / 2),
            scale: 1.4, opacity: 0, duration: move * 0.7, delay: hold, ease: 'power2.in',
            onComplete: () => noteEl.remove(),
          }));
        }
        track(gsap.fromTo(el, { opacity: 0, scale: 0.55, transformOrigin: '50% 50%' }, { opacity: 1, scale: 1, duration: move * 0.55, delay: hold + move * 0.5, ease: 'back.out(2)' }));
        continue;
      }
      // Built from terms and notes on the line above: copies fly down and merge into it.
      sources.forEach((s) => {
        const src = sourceEl(s, above);
        if (src) flyInto(src, me, 0, false);
      });
      track(gsap.fromTo(el, { opacity: 0, scale: 0.55, transformOrigin: '50% 50%' }, { opacity: 1, scale: 1, duration: move * 0.55, delay: move * 0.55, ease: 'back.out(2)' }));
    }

    // 4. The answer ring and the check's tick.
    state.rings.forEach((l) => {
      if (prev.rings.has(l)) return;
      const e = ringEl(l);
      if (e) track(gsap.fromTo(e, { strokeDashoffset: 1 }, { strokeDashoffset: 0, duration: 0.9, ease: 'power2.inOut' }));
    });
    state.ticks.forEach((l) => {
      if (prev.ticks.has(l)) return;
      const t = tickEl(l);
      if (t) track(gsap.fromTo(t, { opacity: 0, scale: 0.3 }, { opacity: 1, scale: 1, duration: 0.5, ease: 'back.out(2.5)' }));
    });

    settle(true);
    finishRows(true);
    prevRef.current = state;
    return () => tweens.forEach((t) => t.progress(1).kill());
    // One run per move; the board state is derived from the cursor.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cursorKey, fontPx, stageOn]);

  // ── A move that changes one side only: the sides stop being equal ─────────
  useLayoutEffect(() => {
    const board = boardRef.current;
    const overlay = overlayRef.current;
    if (!board || !overlay || !lopsided) return;
    const origin = board.getBoundingClientRect();
    const anchor = board.querySelector(`[data-k="${lopsided.line}:${lopsided.at}"]`);
    const gate = board.querySelector(`[data-gate="${lopsided.line}"]`);
    if (!anchor || !gate) return;
    const a = anchor.getBoundingClientRect();
    const g = gate.getBoundingClientRect();

    const note = document.createElement('div');
    note.textContent = lopsided.text;
    Object.assign(note.style, {
      position: 'absolute', whiteSpace: 'nowrap', fontSize: '0.5em', fontWeight: '600', padding: '0.05em 0.3em',
      borderRadius: '0.35em', background: 'var(--color-hint)', color: 'var(--color-hint-ink)',
    } as CSSProperties);
    overlay.appendChild(note);
    note.style.left = a.left - origin.left + a.width / 2 - note.offsetWidth / 2 + 'px';
    note.style.top = a.top - origin.top - note.offsetHeight * 0.75 + 'px';

    const neq = document.createElement('div');
    neq.textContent = '≠';
    Object.assign(neq.style, {
      position: 'absolute', left: g.left - origin.left + 'px', top: g.top - origin.top + 'px', width: g.width + 'px',
      height: g.height + 'px', display: 'flex', alignItems: 'center', justifyContent: 'center',
      color: 'var(--color-retry)', background: 'var(--color-retry-soft)', borderRadius: '0.3em', fontWeight: '700',
    } as CSSProperties);
    overlay.appendChild(neq);

    const tl = gsap.timeline();
    if (reducedMotion) {
      tl.set([note, neq], { opacity: 1 });
    } else {
      tl.fromTo(note, { opacity: 0, y: -fontPx * 0.9 }, { opacity: 1, y: 0, duration: 0.5, ease: 'back.out(1.6)' })
        .fromTo(neq, { opacity: 0, scale: 0.6 }, { opacity: 1, scale: 1, duration: 0.3, ease: 'back.out(2)' }, 0.45)
        .to(neq, { keyframes: { x: [0, -5, 5, -4, 4, 0] }, duration: 0.5 }, 0.8);
    }
    return () => {
      tl.kill();
      note.remove();
      neq.remove();
    };
  }, [lopsided, fontPx, reducedMotion]);

  // ── The balance scale beside the working (stage only) ────────────────────
  // It holds the last line written out in full: it settles when a new line arrives, and
  // tips when a choice changes one side only (the side that gains goes down).
  const scaleLine = (() => {
    const now = scene.lines[state.current];
    const full = now && (state.visible[state.current]?.size ?? 0) === now.tokens.length;
    return full ? state.current : Math.max(0, state.current - 1);
  })();
  const [scaleLeft, scaleRight] = (() => {
    const [l, r] = (scene.lines[scaleLine]?.text ?? '').split('=');
    return [(l ?? '').trim(), (r ?? '').trim()];
  })();
  const [scaleMotion, setScaleMotion] = useState<{ motion: ScaleMotion; key: number }>({ motion: { kind: 'still' }, key: 0 });
  const scaleSeen = useRef<{ line: number; lop: number | null }>({ line: scaleLine, lop: null });
  useEffect(() => {
    const seen = scaleSeen.current;
    const lop = lopsided ? lopsided.key : null;
    let motion: ScaleMotion | null = null;
    if (lopsided && lop !== seen.lop) {
      const side = splitSides(scene.lines[lopsided.line]?.tokens ?? []).left.some((t) => t.id === lopsided.at) ? 'left' : 'right';
      // Taking away or sharing makes that side lighter; adding or multiplying makes it heavier.
      const lighter = /^[\s]*[−\-÷/]/.test(lopsided.text);
      motion = { kind: 'tip', drops: lighter ? (side === 'left' ? 'right' : 'left') : side };
    } else if (!lopsided && seen.lop !== null) {
      motion = { kind: 'level' };
    } else if (scaleLine > seen.line && animate) {
      motion = { kind: 'settle' };
    } else if (scaleLine !== seen.line) {
      motion = { kind: 'level' };
    }
    scaleSeen.current = { line: scaleLine, lop };
    if (motion) {
      const m = motion;
      setScaleMotion((s) => ({ motion: m, key: s.key + 1 }));
    }
    // Reacts to the line on the scale and to a one-sided choice.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scaleLine, lopsided?.key ?? null]);

  // What this move made, in mint (stage only, for the line being built).
  const mint = stageOn ? madeNow(scene.lines[cursor.line]?.frames[cursor.frame]) : new Set<string>();
  const nowFrame = scene.lines[cursor.line]?.frames[cursor.frame];
  const wipeDelay = animate && !reducedMotion && nowFrame
    ? Math.round((holdsNote(nowFrame.notes, nowFrame.from) ? NOTE_HOLD_MS : 0) + FLOW_MOVE_MS * 0.9)
    : 0;

  const tokenView = (tokens: Token[], l: number): ReactNode =>
    tokens.map((t, i) => {
      const prevTok = i > 0 ? tokens[i - 1] : undefined;
      const shown = state.visible[l]?.has(t.id) ?? false;
      const lifted = state.lifts.has(l + ':' + t.id);
      const lit = l === state.current && state.focus.has(t.id);
      const style: CSSProperties = {
        transition: 'color 300ms, transform 300ms',
        color: lifted ? INK[state.liftInk] : lit ? INK[state.focusInk] : undefined,
        transform: lifted ? 'scale(1.12)' : undefined,
        display: 'inline-flex',
        alignItems: 'center',
      };
      let inner: ReactNode;
      if (t.kind === 'term' || t.kind === 'frac') {
        const sign = signShown(prevTok, t.sign);
        inner = (
          <>
            {sign.trim() && <span className={sign.startsWith(' ') ? 'mx-[0.2em]' : 'mr-[0.04em]'}>{sign.trim()}</span>}
            <span>{t.kind === 'term' ? body(t.body) : body(t.num + '/' + t.den)}</span>
          </>
        );
      } else if (t.kind === 'open' && t.sign) {
        // A bracket with no number in front keeps the sign before it: "x + (x + 5)".
        const sign = signShown(prevTok, t.sign);
        inner = (
          <>
            {sign.trim() && <span className={sign.startsWith(' ') ? 'mx-[0.2em]' : 'mr-[0.04em]'}>{sign.trim()}</span>}
            <span data-glyph="">(</span>
          </>
        );
      } else {
        inner = t.kind === 'open' ? '(' : t.kind === 'close' ? ')' : '=';
      }
      const minted = l === state.current && cursor.line === l && mint.has(t.id);
      return (
        <span
          key={t.id}
          data-k={l + ':' + t.id}
          className={minted ? 'lm-mint inline-flex items-center' : 'inline-flex items-center'}
          style={minted ? ({ visibility: shown ? 'visible' : 'hidden', '--lm-wipe-delay': wipeDelay + 'ms' } as CSSProperties) : { visibility: shown ? 'visible' : 'hidden' }}
        >
          <span style={style}>{inner}</span>
        </span>
      );
    });

  const sideHead = (text: string, short: string, tone: string) => {
    const words = (
      <>
        <span className="lm-head-full">{text}</span>
        <span className="lm-head-short">{short}</span>
      </>
    );
    return stageOn ? (
      <div className={`whitespace-nowrap text-center font-sans text-heading font-bold ${tone}`}>{words}</div>
    ) : (
      <div data-side-head="" className={`whitespace-nowrap text-center font-sans font-bold ${tone}`} style={{ fontSize: `max(${MIN_PX}px, 0.4em)` }}>{words}</div>
    );
  };

  return (
    <div className="lm-board" data-board-fit="stage">
      <style>{STAGE_CSS}</style>
      <div
        ref={frameRef}
        className={`lm-frame lm-has-pic ${picture === 'above' ? 'lm-stack' : picture === 'none' ? 'lm-nopic' : ''} relative ${stageOn ? 'bg-paper' : ''}`}
        style={{ height: `var(--board-h, ${size === 'compact' ? '14rem' : '20rem'})` }}
      >
        <div ref={picRef} className="lm-pic min-h-0 min-w-0 items-center justify-center overflow-hidden">
          {stageOn && picBox && picture !== 'none' && (
            <div className="rounded-card border-2 border-topic-algebra-deep bg-topic-algebra-wash px-3 pt-3 pb-2">
              <BalanceScale
                left={scaleLeft}
                right={scaleRight}
                motion={scaleMotion.motion}
                motionKey={scaleMotion.key}
                reducedMotion={reducedMotion}
                box={{ w: picBox.w - 28, h: picBox.h - 26 }}
                tints={{ left: TINT_LEFT, right: TINT_RIGHT }}
              />
            </div>
          )}
        </div>
        <div
          ref={stageRef}
          className={`relative h-full min-h-0 min-w-0 overflow-hidden ${stageOn ? 'rounded-card border-2 border-ink bg-card shadow-[4px_4px_0_var(--color-topic-algebra)]' : ''}`}
          style={stageOn ? { maskImage: STAGE_FADE, WebkitMaskImage: STAGE_FADE } : undefined}
        >
          <div ref={boardRef} className={`relative mx-auto w-max pt-3 pb-[2.2em] font-display text-ink ${stageOn ? 'px-[1em]' : 'px-2'}`} style={{ fontSize: fontPx }}>
            <div className="grid items-center" style={{ gridTemplateColumns: 'max-content max-content max-content', columnGap: '0.25em', rowGap: '1.75em' }}>
              {sideHead('Left side', 'Left', 'text-action')}
              <div />
              {sideHead('Right side', 'Right', 'text-strong')}
              {scene.lines.map((line, l) => {
                const { left, eq, right } = splitSides(line.tokens);
                const reached = l <= state.current;
                const fade = l === state.current ? 1 : l === state.current - 1 ? 0.85 : 0.45;
                const cell: CSSProperties = {
                  visibility: reached ? 'visible' : 'hidden',
                  opacity: reached ? fade : 0,
                  transition: 'opacity 600ms',
                };
                return (
                  <div key={l} className="contents">
                    <div data-zone={l + ':left'} className="flex justify-end rounded-[0.3em] px-[0.35em] py-[0.05em]" style={{ ...cell, background: TINT_LEFT }}>
                      {tokenView(left, l)}
                    </div>
                    <div
                      data-gate={l}
                      className="flex justify-center px-[0.1em]"
                      style={{ ...cell, color: state.ticks.has(l) ? 'var(--color-success)' : undefined, transition: 'opacity 600ms, color 400ms' }}
                    >
                      {eq ? tokenView([eq], l) : null}
                    </div>
                    <div data-zone={l + ':right'} className="flex justify-start rounded-[0.3em] px-[0.35em] py-[0.05em]" style={{ ...cell, background: TINT_RIGHT }}>
                      {tokenView(right, l)}
                    </div>
                  </div>
                );
              })}
            </div>
            <div ref={overlayRef} className="pointer-events-none absolute inset-0" />
            <svg ref={svgRef} className="pointer-events-none absolute inset-0 h-full w-full overflow-visible" aria-hidden="true" />
          </div>
        </div>
      </div>
    </div>
  );
}
