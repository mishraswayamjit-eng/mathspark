'use client';

/**
 * The fractions board ('fractions'): a fraction wall that grows down the page
 * (design/living-maths/boards/fractions.md, option B).
 *
 * Every row has its place from the start (rows not reached yet are invisible), so
 * nothing already on the board shifts. A picture row is a symbol on the left and the
 * shared tape on the right (src/components/living/tape/Tape.tsx); every whole is the
 * same width and starts at the same left edge, so lining up is the comparison.
 * Moves, one per spoken phrase:
 *   - a first row draws itself from the left;
 *   - a copy of an earlier row flies down (unchanged, then cut, glued or shared into
 *     groups, with the new cuts drawing in);
 *   - copies of coloured pieces fly into a new row, piece by piece;
 *   - pieces taken away turn yellow and lift, then go;
 *   - picked groups light up;
 *   - a working note drops in above the symbol, then the symbol appears;
 *   - a plumb line drops from the end of one row's shading through another;
 *   - the answer is ringed, the check is ticked.
 * When a written line compares rows too far apart to show with it (a check looking back
 * at the first rows), the camera keeps those rows in view and the line is pinned at the
 * foot of the board, so the child always sees the line being said.
 * After a choice that misses, a ghost row shows what that choice would draw (a bar
 * that comes up short) beside a plumb line, until the lesson moves on.
 * Only transform and opacity are animated. With reduced motion, each move simply
 * appears in place.
 *
 * Three layouts (the board sizing contract, src/components/living/LivingScene.tsx):
 *   column  phones and the practice sheet (`size` compact): drawn at phone size, as it
 *           always was.
 *   stack   the lesson stage (`size` tall) on a box narrower than SIDE_FROM: the same
 *           wall, laid out at about 420 board pixels wide and enlarged as a whole to fill
 *           the box (so labels on the strips are 17px and more), the written lines in
 *           text-board (44px) where they fit.
 *   side    the lesson stage on a wide box: the wall on the left (symbols and strips),
 *           the written working on the right (each row's working note and symbol, then
 *           the statements, the answer and the check), the newest line largest.
 * When a plumb line compares a bar of more than one whole, every bar is laid on one scale long
 * enough for the longest, a bar past one whole going on along the same line past its "1" mark
 * (src/lib/living/fractions/wall.ts); otherwise a second whole sits under the first.
 * In every layout pieces are placed in the board's own coordinates: whatever is measured
 * on screen is divided by the board's measured scale (`boxOf`), so moves land in the
 * right place at any size and after a resize. The line just written is marked with the
 * mint highlighter on the stage.
 */

import { useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import gsap from 'gsap';
import Tape, { TapeBrace, TAPE_HEIGHT_PX } from '@/components/living/tape/Tape';
import type { LivingBoardProps } from '@/components/living/boardViews';
import { cardClass } from '@/components/ui/Card';
import { topicFamilyClasses } from '@/data/topicColors';
import { fracBoardAt, pictureAt, pieceRuns } from '@/lib/living/fractions/board';
import { oneMark, shadingEnd, wallMode, wallReach, wallTapes, type WallMode } from '@/lib/living/fractions/wall';
import type { BarPicture, Breakage, FracAsk, FracLine, FractionsScene, Picture, SymToken } from '@/lib/living/fractions/types';
import { toNumber } from '@/lib/living/build/rational';

/** How long one move takes. */
const MOVE_S = 0.8;
const SYM_W = 52;
const GAP = 6;
const PAD = 8;
const TAPE_BORDER = 2;
/** The strip a written line is pinned in at the foot of the board, when the camera cannot show it in place. */
const PIN_H = 54;
/** Below the rows kept in view while a line is pinned: room for a plumb line's dot, then nothing. */
const PIN_CLEAR = 9;

// ── The stage layouts (screen px unless said otherwise) ──────────────────────
/** From this board width the written working sits beside the wall. */
const SIDE_FROM = 610;
/** The wall's width in board px on the stacked stage: wide enough for a long strip, enlarged to fill the box. */
const STACK_DESIGN_W = 420;
/** The wall's least width in board px beside the working. */
const SIDE_DESIGN_W = 290;
/** Enlargement of the wall on the stage: enough for 13px part labels to read at 17px, and never past this. */
const MIN_Z = 1.32;
const MAX_Z = 1.6;
/** The pinned line's strip on the stage, and its type (text-stage). */
const STAGE_PIN_H = 80;
const STAGE_PIN_PX = 30;
/** Written lines on the stage: text-board where they fit, never below this. */
const BOARD_PX = 44;
const STAGE_PX = 30;
const LEAST_PX = 20;
/** The "1" mark's label on a bar laid past one whole, on the stage (board px; enlarged by z on screen). */
const ONE_STAGE_PX = 16;
/** The working column beside the wall. */
const COL_PAD = 14;
const COL_GAP = 12;

const INK = {
  a: 'var(--color-action)',
  b: 'var(--color-strong)',
  taken: 'var(--color-hint-ink)',
} as const;

const PARTS = topicFamilyClasses('parts');

type Mode = 'column' | 'stack' | 'side';

interface Geo {
  mode: Mode;
  /** The board's own size on screen. */
  w: number;
  h: number;
  /** How much the wall is enlarged, and its width in board px. */
  z: number;
  designW: number;
  /** On screen: the wall's width, and the working column's (side). */
  wallW: number;
  colW: number;
  /** One whole, in board px (the same for every row). */
  wholePx: number;
}

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

/** Room in a row for the strip once the symbol and the gaps are taken off (board px). */
const tapeRoom = (designW: number) => Math.floor(designW - 2 * PAD - SYM_W - GAP - 2 * TAPE_BORDER - 2);

/** The height the box gives a board in column mode (BoardBox's compact height): never the stage. */
const COLUMN_H = 288;

/**
 * Which layout, from the board's own width and the box's --board-h. Column mode (the
 * practice sheet, the dev gallery) always gives a compact board 288px high; the lesson
 * stage gives a tall board, or from 1180px a height cut to the screen.
 */
function geometry(w: number, h: number, size: 'tall' | 'compact', boardH: number, reach: number): Geo {
  const onStage = size === 'tall' || (boardH > 0 && Math.round(boardH) !== COLUMN_H);
  // The scale's length is `reach` wholes (1, unless bars are laid on one line past a whole).
  if (!onStage || w < 480) {
    // Phone size, as it always was: one whole as wide as the screen allows, up to 300px.
    const line = reach > 1 ? Math.max(160, tapeRoom(w)) : Math.max(160, Math.min(300, tapeRoom(w)));
    return { mode: 'column', w, h, z: 1, designW: w, wallW: w, colW: 0, wholePx: line / reach };
  }
  if (w < SIDE_FROM) {
    const z = clamp(w / STACK_DESIGN_W, MIN_Z, MAX_Z);
    const designW = w / z;
    return { mode: 'stack', w, h, z, designW, wallW: w, colW: 0, wholePx: Math.max(160, tapeRoom(designW)) / reach };
  }
  const colW = Math.round(clamp(w * 0.38, 236, 420));
  const wallW = w - colW - COL_GAP - COL_PAD;
  const z = clamp(wallW / SIDE_DESIGN_W, MIN_Z, MAX_Z);
  const designW = wallW / z;
  return { mode: 'side', w, h, z, designW, wallW, colW, wholePx: Math.max(150, tapeRoom(designW)) / reach };
}

/** How wide a run of symbols is, in ems of its type (generous, so a line that is said to fit does). */
function tokensEm(tokens: SymToken[]): number {
  let em = 0;
  for (const t of tokens) {
    if (t.kind === 'frac') em += Math.max(String(t.n).length, String(t.d).length) * 0.62 + 0.24;
    else if (t.kind === 'num') em += String(t.v).length * 0.62;
    else if (t.kind === 'mixed') em += String(t.w).length * 0.62 + 0.2 + Math.max(String(t.n).length, String(t.d).length) * 0.62 + 0.24;
    else if (t.kind === 'name') em += t.name.length * 0.62;
    else em += t.op === 'of' ? 1.05 : 0.8;
  }
  return em + Math.max(0, tokens.length - 1) * 0.4;
}

/** Type for a line in `room` px: the largest step that fits, from text-board down, never below LEAST_PX. */
function fitPx(em: number, room: number, most: number): number {
  if (em <= 0) return most;
  if (em * BOARD_PX <= room && most >= BOARD_PX) return BOARD_PX;
  if (em * STAGE_PX <= room && most >= STAGE_PX) return STAGE_PX;
  return Math.round(clamp(room / em, LEAST_PX, Math.min(most, STAGE_PX)));
}

function Fraction({ n, d, size = 20, topRef }: { n: number | string; d: number | string; size?: number; topRef?: boolean }) {
  return (
    <span className="inline-flex flex-col items-center leading-none align-middle" style={{ fontSize: size }} aria-label={`${n} over ${d}`}>
      <span data-top={topRef ? '' : undefined} className="px-[0.12em]">{n}</span>
      <span aria-hidden="true" className="my-[0.08em] w-full rounded-full bg-current" style={{ height: Math.max(2, Math.round(size / 10)) }} />
      <span className="px-[0.12em]">{d}</span>
    </span>
  );
}

function SymView({ t, size = 20 }: { t: SymToken; size?: number }) {
  if (t.kind === 'frac') return <Fraction n={t.n} d={t.d} size={size} topRef />;
  if (t.kind === 'num') return <span style={{ fontSize: size }}>{t.v}</span>;
  if (t.kind === 'mixed') {
    return (
      <span className="inline-flex items-center gap-[0.15em]" aria-label={`${t.w} and ${t.n} over ${t.d}`}>
        <span aria-hidden="true" style={{ fontSize: size }}>{t.w}</span>
        <span aria-hidden="true"><Fraction n={t.n} d={t.d} size={size} /></span>
      </span>
    );
  }
  if (t.kind === 'name') return <span className="italic" style={{ fontSize: size }}>{t.name}</span>;
  return (
    <span className={t.op === 'of' ? 'italic font-bold text-ink-muted' : ''} style={{ fontSize: t.op === 'of' ? size * 0.8 : size }}>
      {t.op}
    </span>
  );
}

/** A working note: "3 × 2" over "4 × 2", or one line, "36 ÷ 4". */
function NoteView({ top, bottom }: { top: string; bottom?: string }) {
  return (
    <span className="inline-flex items-center rounded-[8px] bg-hint px-[6px] py-[1px] font-bold text-hint-ink whitespace-nowrap">
      {bottom !== undefined ? <Fraction n={top} d={bottom} size={12} /> : <span className="text-[13px]">{top}</span>}
    </span>
  );
}

interface Box { x: number; y: number; w: number; h: number }

/** The ghost a missed choice draws, and the row slot it is drawn in. */
function ghostOf(scene: FractionsScene, current: number, miss: LivingBoardProps['miss']): { slot: number; br: Breakage } | null {
  if (!miss) return null;
  const br = (miss.ask as FracAsk).breaks?.[miss.choice];
  if (!br) return null;
  // The next row is not reached yet: it has its place on the board already, and nothing is in it.
  const slot = current + 1;
  return slot < scene.lines.length ? { slot, br } : null;
}

export default function FractionsBoard({ scene, cursor, cursorKey, animate, reducedMotion, miss, size = 'tall' }: LivingBoardProps<FractionsScene>) {
  const stageRef = useRef<HTMLDivElement>(null);
  const wallRef = useRef<HTMLDivElement>(null);
  const boardRef = useRef<HTMLDivElement>(null);
  const overlayRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const pinRef = useRef<HTMLDivElement>(null);
  const workRef = useRef<HTMLDivElement>(null);
  const lastKeyRef = useRef<number | null>(null);
  const [room, setRoom] = useState({ w: 0, h: 0, boardH: 0 });
  const fitRef = useRef<(() => void) | null>(null);

  const state = useMemo(() => fracBoardAt(scene, cursor), [scene, cursor]);
  const ghost = useMemo(() => ghostOf(scene, state.current, miss), [scene, state.current, miss]);
  // Bars on one scale (a comparison past one whole) or a second whole stacked under the first.
  const laid = useMemo((): { mode: WallMode; reach: number } => {
    const m = wallMode(scene);
    return { mode: m, reach: toNumber(wallReach(scene, m)) };
  }, [scene]);
  const geo = useMemo(() => geometry(room.w, room.h, size, room.boardH, laid.reach), [room.w, room.h, room.boardH, size, laid.reach]);
  const { mode, z, wholePx } = geo;
  const stage = mode !== 'column';
  const side = mode === 'side';

  // ── The board's own size (its box's width, and on the stage the box's height) ──
  useLayoutEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const fit = () => {
      const w = el.clientWidth;
      const h = el.clientHeight;
      const boardH = parseFloat(getComputedStyle(el).getPropertyValue('--board-h')) || 0;
      setRoom((r) => (r.w === w && r.h === h && r.boardH === boardH ? r : { w, h, boardH }));
    };
    fitRef.current = fit;
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  // The box may change --board-h without changing the board's size (column mode): look again after every render.
  useLayoutEffect(() => { fitRef.current?.(); });

  // ── Moves, plumb lines and the camera ─────────────────────────────────────
  useLayoutEffect(() => {
    const root = stageRef.current;
    const board = boardRef.current;
    const overlay = overlayRef.current;
    const svg = svgRef.current;
    if (!root || !board || !overlay || !svg) return;
    const fresh = lastKeyRef.current !== cursorKey;
    lastKeyRef.current = cursorKey;
    const frame = scene.lines[cursor.line]?.frames[cursor.frame];
    const forward = animate && fresh && !reducedMotion && frame !== undefined;
    const tweens: gsap.core.Animation[] = [];
    const track = <T extends gsap.core.Animation>(t: T) => { tweens.push(t); return t; };
    overlay.innerHTML = '';
    svg.innerHTML = '';

    // Board coordinates: what the screen measures, divided by the board's own scale (it is
    // enlarged as a whole on the stage, and a page entrance may scale a parent too).
    const o0 = board.getBoundingClientRect();
    const k = board.offsetWidth > 0 ? o0.width / board.offsetWidth || 1 : 1;
    const boxOf = (el: Element): Box => {
      const o = board.getBoundingClientRect();
      const r = el.getBoundingClientRect();
      return { x: (r.left - o.left) / k, y: (r.top - o.top) / k, w: r.width / k, h: r.height / k };
    };
    const q = <T extends Element = HTMLElement>(sel: string) => board.querySelector<T>(sel);
    const qa = (sel: string) => Array.from(board.querySelectorAll<HTMLElement>(sel));
    // The written working beside the wall (side), else the wall itself.
    const work = side ? workRef.current : null;
    const qw = <T extends Element = HTMLElement>(sel: string) => (work ?? board).querySelector<T>(sel);
    const partEl = (row: number, piece: number, parts: number) =>
      q(`[data-part="L${row}w${Math.floor(piece / parts)}p${piece % parts}"]`);
    const svgEl = <K extends keyof SVGElementTagNameMap>(tag: K, attrs: Record<string, string | number>) => {
      const e = document.createElementNS('http://www.w3.org/2000/svg', tag);
      for (const [key, v] of Object.entries(attrs)) e.setAttribute(key, String(v));
      svg.appendChild(e);
      return e;
    };

    /** Where a bar's shading ends, as the wall lays it (wall.ts): the tape it ends on and the x there. */
    const reachAt = (sel: string, p: BarPicture): { x: number; tape: Box } | null => {
      const end = shadingEnd(p, laid.mode);
      const tape = qa(sel)[end.tape];
      if (!tape) return null;
      const inner = tape.querySelector<HTMLElement>('[data-part]')?.parentElement;
      const b = boxOf(inner ?? tape);
      return { x: b.x + TAPE_BORDER + toNumber(end.at) * wholePx, tape: b };
    };

    /** A plumb line from the end of `r1`'s shading down through `r2` (or a ghost row). */
    const plumb = (r1: number, r2: number, claim: 'same' | 'greater' | 'miss', pic2?: BarPicture, ghostRow?: boolean): SVGElement[] => {
      const p1 = state.lines[r1]?.picture;
      const p2 = pic2 ?? state.lines[r2]?.picture;
      if (!p1 || !p2 || p1.kind !== 'bar' || p2.kind !== 'bar') return [];
      // The line falls at the end of the first bar's shading; the second bar's shading ends where
      // its value is. Both on one scale (wall.ts: a comparison past one whole is laid on one line).
      const a = reachAt(`[data-pic="${r1}"] [data-tape]`, p1);
      const sel = ghostRow ? `[data-ghost] [data-tape]` : `[data-pic="${r2}"] [data-tape]`;
      const e2 = reachAt(sel, p2);
      if (!a || !e2) return [];
      const b2 = e2.tape;
      const colour = claim === 'same' ? 'var(--color-success)' : claim === 'greater' ? 'var(--color-action)' : 'var(--color-retry)';
      const out: SVGElement[] = [];
      if (claim !== 'same') {
        // The gap between where the second row's shading ends and the line.
        const end2 = e2.x;
        const x0 = Math.min(end2, a.x);
        const w = Math.abs(a.x - end2);
        if (w > 1) {
          out.push(svgEl('rect', {
            x: x0, y: b2.y + TAPE_BORDER, width: w, height: TAPE_HEIGHT_PX, rx: 4,
            fill: claim === 'greater' ? 'var(--color-success-soft)' : 'var(--color-retry-soft)', opacity: 0.9,
          }));
        }
      }
      // From the end of the first row's shading to the second row, whichever is lower down.
      const down = b2.y >= a.tape.y;
      const y1 = down ? a.tape.y - 4 : a.tape.y + a.tape.h + 4;
      const y2 = down ? b2.y + b2.h + 4 : b2.y - 4;
      out.push(svgEl('line', {
        x1: a.x, y1, x2: a.x, y2,
        stroke: colour, 'stroke-width': 3, 'stroke-dasharray': '5 4', 'stroke-linecap': 'round',
      }));
      out.push(svgEl('circle', { cx: a.x, cy: down ? y2 + 2 : y2 - 2, r: 4, fill: colour }));
      return out;
    };

    // A check on bars laid past one whole (taller rows) whose compared rows are too far apart to
    // show above the pinned line: the notes over the rows between them fold away for this move,
    // so both compared bars are in view. Done before anything is measured; back on the next move.
    qa('[data-note-row]').forEach((el) => { el.style.display = ''; });
    const luRows = frame?.lineUp?.rows;
    if (luRows && pinnable && !side && laid.mode === 'line') {
      const lo = Math.min(...luRows);
      const hi = Math.max(...luRows);
      const top = q(`[data-row="${lo}"]`);
      const end = q(`[data-row="${hi}"]`);
      const viewH = stage ? (wallRef.current?.clientHeight ?? root.clientHeight) / z : root.clientHeight;
      const footH = (stage ? (STAGE_PIN_H + 14) / z : PIN_H) - 2;
      if (top && end && boxOf(end).y + boxOf(end).h - boxOf(top).y > viewH - 22 - footH) {
        qa('[data-note-row]').forEach((el) => {
          const l = Number(el.dataset.noteRow);
          if (l >= lo && l <= hi) el.style.display = 'none';
        });
      }
    }

    // The board as it stands: plumb lines, the ghost's plumb line.
    const lineMarks: Array<{ els: SVGElement[]; isNew: boolean }> = [];
    state.lineUps.forEach((lu) => {
      const isNew = lu.line === cursor.line && !!frame?.lineUp && frame.lineUp.rows[0] === lu.rows[0] && frame.lineUp.rows[1] === lu.rows[1];
      // Older plumb lines fade with their rows; the newest stays bright.
      const els = plumb(lu.rows[0], lu.rows[1], lu.claim);
      if (!isNew && lu.line < cursor.line) els.forEach((e) => e.setAttribute('opacity', '0.45'));
      lineMarks.push({ els, isNew });
    });
    let ghostEls: SVGElement[] = [];
    if (ghost) ghostEls = plumb(ghost.br.against, ghost.slot, 'miss', ghost.br.picture, true);

    // ── The camera: the row being worked on in view, and the rows it looks back at ──
    const rowBox = (l: number) => {
      const el = q(`[data-row="${l}"]`);
      return el ? boxOf(el) : null;
    };
    const cur = rowBox(ghost ? ghost.slot : state.current);
    if (cur) {
      // The rows this move looks back at: a plumb line's rows, a ghost's row.
      const look = [frame?.lineUp?.rows ?? [], ghost ? [ghost.br.against] : []].flat()
        .map((l) => rowBox(l)).filter((b): b is Box => b !== null);
      // The height the wall is shown in, in board px.
      const stageH = stage ? (wallRef.current?.clientHeight ?? root.clientHeight) / z : root.clientHeight;
      const pinH = stage ? (STAGE_PIN_H + 14) / z : PIN_H;
      const from = Number(board.dataset.camY ?? 0);
      // Boxes are measured inside the board, so they do not depend on where the camera is.
      let top = Math.min(cur.y, ...look.map((b) => b.y));
      let bottom = cur.y + cur.h;
      // Room at the foot of the board for a pinned line (none when nothing is pinned).
      let foot = 0;
      if (bottom - top > stageH - 22 && look.length > 0) {
        // Too tall to show it all: keep the rows being compared in view, and pin the line
        // being said (a statement, the answer or the check) at the foot, so it is never lost.
        top = Math.min(...look.map((b) => b.y));
        bottom = Math.max(...look.map((b) => b.y + b.h));
        if (pinnable && !ghost) foot = pinH - 2;
      }
      let y = Math.min(0, stageH - 14 - foot - bottom);
      if (top + y < 8 && bottom - top <= stageH - 22 - foot) y = 8 - top;
      y = Math.min(0, y);
      // The rows compared still too tall to show above the pinned line (a bar laid past one
      // whole makes its row taller): on the stage the camera steps back, just enough for both
      // to be in view, never so far that a number in the wall reads under LEAST_PX on screen.
      const y0 = y;
      let s = 1;
      if (foot > 0 && stage && bottom - top > stageH - 22 - foot) {
        const room = stageH - foot - 8;
        // The smallest number in the wall on the stage is the "1" mark's (ONE_STAGE_PX board px).
        const least = LEAST_PX / (ONE_STAGE_PX * z);
        s = Math.min(1, Math.max(least, room / (bottom - top)));
        y = s * (bottom - top) <= room ? 4 - top * s : stageH - foot - 4 - bottom * s;
      }
      // Pin only if the line really is out of view where the camera stops.
      if (foot > 0 && cur.y * s + y >= 0 && (cur.y + cur.h) * s + y <= stageH) {
        foot = 0;
        s = 1;
        y = y0;
      }
      // While a line is pinned, nothing below the rows kept in view shows above the strip
      // (a sliver of the answer's ring, the next row's note): the rows after them are hidden
      // and the board stops just under them, so older plumb lines end there too.
      const keep = Math.max(...(frame?.lineUp?.rows ?? [state.current]));
      qa('[data-row]').forEach((el) => { el.style.clipPath = foot > 0 && Number(el.dataset.row) > keep ? 'inset(100%)' : ''; });
      const clipAt = Math.round(bottom + PIN_CLEAR);
      board.style.clipPath = foot > 0 ? `polygon(-100px -100px, calc(100% + 100px) -100px, calc(100% + 100px) ${clipAt}px, -100px ${clipAt}px)` : '';
      board.dataset.camY = String(y);
      const pin = pinRef.current;
      if (pin) {
        pin.style.visibility = foot > 0 ? 'visible' : 'hidden';
        if (foot > 0 && forward) {
          track(gsap.fromTo(pin, { opacity: 0, y: 12 }, { opacity: 1, y: 0, duration: 0.45, delay: 0.3, ease: 'power2.out' }));
          const tick = pin.querySelector('[data-tick]');
          if (tick && frame?.tick) track(gsap.fromTo(tick, { opacity: 0, scale: 0.3 }, { opacity: 1, scale: 1, duration: 0.5, delay: 0.9, ease: 'back.out(2.5)' }));
          const ring = pin.querySelector('[data-ellipse]');
          if (ring && frame?.ring) track(gsap.fromTo(ring, { opacity: 0, scale: 1.6 }, { opacity: 1, scale: 1, duration: 0.6, delay: 0.9, ease: 'back.out(1.8)' }));
        } else gsap.set(pin, { opacity: 1, y: 0 });
      }
      const fromS = Number(board.dataset.camS ?? 1);
      board.dataset.camS = String(s);
      if (forward && (Math.abs(from - y) > 1 || Math.abs(fromS - s) > 0.001)) {
        track(gsap.fromTo(board, { y: from, scale: fromS, transformOrigin: '50% 0' }, { y, scale: s, duration: 0.7, ease: 'power2.inOut' }));
      } else gsap.set(board, { y, scale: s, transformOrigin: '50% 0' });
    }

    // The written working beside the wall: the newest line in view.
    if (work) {
      // Scrolled to the top of a whole line, so no line is cut in half at the top edge: room
      // under the last line lets the scroll stop there.
      const spacer = work.querySelector<HTMLElement>('[data-wspacer]');
      if (spacer) spacer.style.height = '0px';
      const max = work.scrollHeight - work.clientHeight;
      let to = 0;
      if (max > 0) {
        const tops = Array.from(work.querySelectorAll<HTMLElement>('[data-wentry]')).map((e) => Math.max(0, e.offsetTop - 6));
        to = tops.find((t) => t >= max) ?? max;
        if (spacer) spacer.style.height = Math.ceil(to - max) + 'px';
      }
      if (forward && Math.abs(work.scrollTop - to) > 1) track(gsap.to(work, { scrollTop: to, duration: 0.5, ease: 'power2.inOut' }));
      else work.scrollTop = to;
    }

    // A missed choice's ghost: it slides in and the plumb line drops.
    if (ghost && !reducedMotion) {
      const g = q('[data-ghost]');
      if (g) track(gsap.fromTo(g, { opacity: 0, x: -16 }, { opacity: 1, x: 0, duration: 0.45, ease: 'power2.out' }));
      ghostEls.forEach((e) => track(gsap.fromTo(e, { opacity: 0 }, { opacity: 1, duration: 0.4, delay: 0.45 })));
    }

    if (!forward || !frame) return () => tweens.forEach((t) => t.progress(1).kill());

    // ── The move for this frame ─────────────────────────────────────────────
    const l = cursor.line;
    const line = scene.lines[l];
    const pic = frame.picture;
    const move = frame.move;
    const before = cursor.frame > 0 ? pictureAt(line, cursor.frame - 1) : null;
    const picEl = q(`[data-pic="${l}"]`);
    let t0 = 0; // when the next part of the move may start

    /** A copy of an earlier row's picture flies down onto this row, which then shows. */
    const flyRowDown = (from: number) => {
      const src = q(`[data-pic="${from}"]`);
      if (!src || !picEl) return;
      const a = boxOf(src);
      const b = boxOf(picEl);
      const copy = src.cloneNode(true) as HTMLElement;
      copy.removeAttribute('data-pic');
      copy.querySelectorAll('[data-part],[data-tape],[data-cut]').forEach((e) => {
        e.removeAttribute('data-part');
        e.removeAttribute('data-tape');
        e.removeAttribute('data-cut');
      });
      Object.assign(copy.style, { position: 'absolute', left: a.x + 'px', top: a.y + 'px', width: a.w + 'px', margin: '0' } as CSSProperties);
      overlay.appendChild(copy);
      track(gsap.fromTo(picEl, { opacity: 0 }, { opacity: 1, duration: 0.25, delay: MOVE_S * 0.85 }));
      track(gsap.to(copy, { y: b.y - a.y, duration: MOVE_S, ease: 'power2.inOut' }));
      track(gsap.to(copy, { opacity: 0, duration: 0.25, delay: MOVE_S * 0.85, onComplete: () => copy.remove() }));
      t0 = MOVE_S;
    };

    if (pic && move && picEl) {
      switch (move.kind) {
        case 'draw': {
          qa(`[data-pic="${l}"] [data-tape]`).forEach((t, i) => track(gsap.fromTo(t, { scaleX: 0, transformOrigin: '0% 50%' }, { scaleX: 1, duration: MOVE_S * 0.7, delay: i * 0.2, ease: 'power2.out' })));
          const brace = q(`[data-pic="${l}"] [data-brace]`);
          if (brace) track(gsap.fromTo(brace, { opacity: 0 }, { opacity: 1, duration: 0.4, delay: MOVE_S * 0.6 }));
          t0 = MOVE_S * 0.7;
          break;
        }
        case 'down':
        case 'count':
          flyRowDown(move.from);
          break;
        case 'cut':
        case 'group': {
          flyRowDown(move.from);
          const cuts = qa(`[data-pic="${l}"] [data-cut]`);
          cuts.forEach((c, i) => track(gsap.fromTo(c, { scaleY: 0 }, { scaleY: 1, duration: 0.3, delay: MOVE_S + Math.min(0.6, i * (0.6 / Math.max(1, cuts.length))) })));
          t0 = MOVE_S + 0.6;
          break;
        }
        case 'join': {
          flyRowDown(move.from);
          // The glue: the new, bigger pieces settle in.
          qa(`[data-pic="${l}"] [data-part]`).forEach((p, i) => track(gsap.fromTo(p, { scaleX: 0.9 }, { scaleX: 1, duration: 0.4, delay: MOVE_S + i * 0.04, ease: 'back.out(2)' })));
          t0 = MOVE_S + 0.4;
          break;
        }
        case 'gather': {
          if (pic.kind !== 'bar') break;
          // Copies of the pieces fly from their rows into their places here, one run after another.
          const runs = pieceRuns(pic.runs);
          let delay = 0;
          move.from.forEach((s) => {
            const srcPic = state.lines[s.line].picture;
            if (!srcPic || srcPic.kind !== 'bar') return;
            const srcIdx = pieceRuns(srcPic.runs).map((r, i) => (r.id === s.run ? i : -1)).filter((i) => i >= 0);
            const dstIdx = runs.map((r, i) => (r.id === s.run ? i : -1)).filter((i) => i >= 0);
            srcIdx.forEach((si, n) => {
              const se = partEl(s.line, si, srcPic.parts);
              const de = partEl(l, dstIdx[n], pic.parts);
              if (!se || !de) return;
              const a = boxOf(se);
              const b = boxOf(de);
              const copy = se.cloneNode(true) as HTMLElement;
              copy.removeAttribute('data-part');
              copy.querySelector('[data-cut]')?.remove();
              Object.assign(copy.style, { position: 'absolute', left: a.x + 'px', top: a.y + 'px', zIndex: '2', boxShadow: '0 2px 6px rgba(0,0,0,0.18)', borderRadius: '3px' } as CSSProperties);
              overlay.appendChild(copy);
              const d = delay + n * Math.min(0.08, 0.5 / srcIdx.length);
              track(gsap.fromTo(de, { opacity: 0 }, { opacity: 1, duration: 0.15, delay: d + MOVE_S * 0.8 }));
              track(gsap.to(copy, { x: b.x - a.x, y: b.y - a.y, duration: MOVE_S * 0.8, delay: d, ease: 'power2.inOut', onComplete: () => copy.remove() }));
            });
            // Pieces already in this row stay; only the new run's pieces start empty.
            delay += 0.2;
          });
          t0 = MOVE_S + delay;
          break;
        }
        case 'take': {
          if (pic.kind !== 'bar') break;
          const runs = pieceRuns(pic.runs);
          runs.forEach((r, i) => {
            if (r.ink !== 'taken') return;
            const el = partEl(l, i, pic.parts);
            if (el) track(gsap.fromTo(el, { y: -10, opacity: 0.4 }, { y: 0, opacity: 1, duration: 0.6, delay: (i % 12) * 0.03, ease: 'bounce.out' }));
          });
          t0 = 0.7;
          break;
        }
        case 'drop': {
          if (!before || before.kind !== 'bar') break;
          // The taken pieces float up and go.
          pieceRuns(before.runs).forEach((r, i) => {
            if (r.ink !== 'taken') return;
            const el = partEl(l, i, before.parts);
            if (!el) return;
            const b = boxOf(el);
            const g = document.createElement('div');
            Object.assign(g.style, {
              position: 'absolute', left: b.x + 'px', top: b.y + 'px', width: b.w + 'px', height: b.h + 'px',
              background: 'color-mix(in srgb, var(--color-star) 30%, var(--color-card))', borderRadius: '3px',
            } as CSSProperties);
            overlay.appendChild(g);
            track(gsap.to(g, { y: -24, opacity: 0, duration: 0.7, delay: (i % 12) * 0.03, ease: 'power1.in', onComplete: () => g.remove() }));
          });
          t0 = 0.6;
          break;
        }
        case 'pick': {
          if (pic.kind !== 'groups') break;
          if (move.from !== undefined) flyRowDown(move.from);
          const src = move.from !== undefined ? state.lines[move.from].picture : before;
          const had = src && src.kind === 'groups' ? pieceRuns(src.runs).length : 0;
          pieceRuns(pic.runs).forEach((_, i) => {
            if (i < had) return;
            const el = q(`[data-part="L${l}w0p${i}"]`);
            if (el) track(gsap.fromTo(el, { y: -8, opacity: 0.5 }, { y: 0, opacity: 1, duration: 0.5, delay: t0 + i * 0.12, ease: 'bounce.out' }));
          });
          t0 += 0.5;
          break;
        }
      }
    }

    // Runs that light up while this is said.
    for (const key of Array.from(state.glow)) {
      const [gl, run] = key.split(':');
      const row = Number(gl);
      const p = row === l ? pic ?? state.lines[row].picture : state.lines[row].picture;
      if (!p) continue;
      pieceRuns(p.runs).forEach((r, i) => {
        if (r.id !== run) return;
        const el = p.kind === 'bar' ? partEl(row, i, p.parts) : q(`[data-part="L${row}w0p${i}"]`);
        if (el && row !== l) track(gsap.fromTo(el, { y: -6 }, { y: 0, duration: 0.6, ease: 'bounce.out' }));
      });
    }

    // The working note drops in, then the symbol appears (beside the wall too, on a wide stage).
    if (frame.showNote) {
      const n = side ? work?.querySelector<HTMLElement>(`[data-wnote="${l}"]`) : q(`[data-note="${l}"]`);
      if (n) track(gsap.fromTo(n, { opacity: 0, y: -12, rotation: -5 }, { opacity: 1, y: 0, rotation: 0, duration: 0.5, delay: t0, ease: 'back.out(1.6)' }));
      t0 += 0.6;
    }
    if (frame.showSym) {
      const s = q(`[data-sym="${l}"]`);
      if (s) track(gsap.fromTo(s, { opacity: 0, scale: 0.6 }, { opacity: 1, scale: 1, duration: 0.45, delay: t0, ease: 'back.out(2)' }));
      const ws = work?.querySelector<HTMLElement>(`[data-wsym="${l}"]`);
      if (ws) track(gsap.fromTo(ws, { opacity: 0, scale: 0.7 }, { opacity: 1, scale: 1, duration: 0.45, delay: t0, ease: 'back.out(2)' }));
      t0 += 0.4;
    }
    for (const m of lineMarks) {
      if (!m.isNew) continue;
      m.els.forEach((e) => track(gsap.fromTo(e, { opacity: 0 }, { opacity: 1, duration: 0.5, delay: t0 })));
      t0 += 0.5;
    }
    if (frame.ring) {
      const e = qw(`[data-ring="${l}"] [data-ellipse]`);
      if (e) track(gsap.fromTo(e, { opacity: 0, scale: 1.6 }, { opacity: 1, scale: 1, duration: 0.6, delay: t0, ease: 'back.out(1.8)' }));
    }
    if (frame.tick) {
      const e = qw(`[data-tick="${l}"]`);
      if (e) track(gsap.fromTo(e, { opacity: 0, scale: 0.3 }, { opacity: 1, scale: 1, duration: 0.5, delay: t0, ease: 'back.out(2.5)' }));
    }
    return () => tweens.forEach((t) => t.progress(1).kill());
    // One run per move (and when the ghost or the board's size changes); the board is derived from the cursor.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cursorKey, wholePx, ghost, mode, z, room.h, geo.colW]);

  // ── Drawing ──────────────────────────────────────────────────────────────
  const pictureView = (p: Picture, l: number): ReactNode => {
    const bars = wallTapes(p, `L${l}`, laid.mode);
    const one = oneMark(p, laid.mode);
    return (
      <div className="relative flex flex-col gap-[4px]">
        {bars.map((b) => <Tape key={b.id} bar={b} pxPerUnit={wholePx} />)}
        {one && (
          // The "1" mark: where one whole ends on a bar that goes on past it.
          <div data-one="" aria-hidden="true" className="flex flex-col items-center" style={{ position: 'absolute', left: TAPE_BORDER + toNumber(one) * wholePx - 20, top: -4, width: 40 }}>
            <div className="rounded-full bg-ink" style={{ width: 3, height: TAPE_HEIGHT_PX + 2 * TAPE_BORDER + 8 }} />
            <span className="font-extrabold leading-none text-ink" style={{ fontSize: stage ? ONE_STAGE_PX : LEAST_PX, marginTop: 1 }}>1</span>
          </div>
        )}
        {one && <div aria-hidden="true" style={{ height: (stage ? ONE_STAGE_PX : LEAST_PX) + 2 }} />}
        {p.kind === 'groups' && p.brace && (
          <div className="pt-[2px]">
            <TapeBrace x={TAPE_BORDER} w={wholePx} label={p.brace} />
          </div>
        )}
      </div>
    );
  };

  const fade = (l: number): number => {
    if (l === state.current) return 1;
    const looked = state.lineUps.some((lu) => lu.line === state.current && lu.rows.includes(l)) || (ghost?.br.against === l);
    if (looked) return 1;
    // Older rows fade, but never below 0.6, so their symbols and labels stay readable.
    return l >= state.current - 2 ? 0.85 : 0.6;
  };

  /** On the stage, the line just written: marked with the mint highlighter. */
  const isNew = (l: number) => stage && l === state.current && state.lines[l]?.symShown && !(ghost && ghost.slot === l);
  const MINT = 'rounded-[8px] transition-colors duration-300 motion-reduce:transition-none';

  /** A written line's type in the wall on the stacked stage (board px): text-board on screen where it fits. */
  const wallWrittenPx = (line: FracLine): number => {
    const extra = line.kind === 'check' ? 2.6 : line.ringAt ? 1 : 0;
    const roomPx = (geo.designW - 2 * PAD - (SYM_W + GAP - 4) - 12) * z;
    return fitPx(tokensEm(line.tokens) + extra, roomPx, BOARD_PX) / z;
  };

  const rowView = (line: FracLine, l: number): ReactNode => {
    const s = state.lines[l];
    const showGhost = ghost && ghost.slot === l;
    const style: CSSProperties = { opacity: s.reached ? fade(l) : 0, visibility: s.reached || showGhost ? 'visible' : 'hidden', transition: 'opacity 500ms' };
    if (showGhost && ghost) {
      return (
        <div key={l} data-row={l} className="relative">
          <div data-ghost="" className="flex items-center" style={{ gap: GAP }} aria-label="What that choice would make">
            <div className="flex shrink-0 justify-end font-extrabold text-retry" style={{ width: SYM_W }}>
              {ghost.br.sym.map((t, i) => <SymView key={i} t={t} />)}
            </div>
            <div className="opacity-80">{pictureView(ghost.br.picture, -1)}</div>
          </div>
        </div>
      );
    }
    if (line.kind === 'picture') {
      const mint = isNew(l);
      return (
        <div key={l} data-row={l} style={style} aria-hidden={!s.reached}>
          {line.note && !side && (
            <div data-note-row={l} className="flex h-[28px] items-end pb-[2px]" style={{ width: SYM_W + GAP + wholePx }}>
              <div data-note={l} className="flex justify-end" style={{ width: SYM_W, visibility: s.noteShown ? 'visible' : 'hidden', opacity: l === state.current ? 1 : 0.75 }}>
                <NoteView top={line.note.top} bottom={line.note.bottom} />
              </div>
            </div>
          )}
          <div className="flex items-center" style={{ gap: GAP }}>
            <div data-sym={l} className="flex shrink-0 justify-end font-extrabold text-ink" style={{ width: SYM_W, visibility: s.symShown ? 'visible' : 'hidden' }}>
              {stage ? (
                <span className={`inline-flex px-[3px] ${MINT} ${mint ? 'bg-hl-mint' : ''}`}>
                  {line.tokens.map((t, i) => <SymView key={i} t={t} />)}
                </span>
              ) : (
                line.tokens.map((t, i) => <SymView key={i} t={t} />)
              )}
            </div>
            <div data-pic={l} style={{ minHeight: TAPE_HEIGHT_PX + 4 }}>
              {s.picture && pictureView(s.picture, l)}
            </div>
          </div>
        </div>
      );
    }
    // Beside the wall (side), a written line is written in the working column: its row here keeps its place, empty.
    if (side) {
      return <div key={l} data-row={l} aria-hidden="true" style={{ height: 0, marginTop: -10, overflow: 'hidden' }} />;
    }
    // A written line across the row: a statement, the answer (ringed) or the check (ticked).
    const px = stage ? wallWrittenPx(line) : 20;
    return (
      <div key={l} data-row={l} style={style} aria-hidden={!s.reached}>
        <div
          className={`flex min-h-[48px] items-center gap-[8px] font-extrabold ${line.kind === 'check' ? 'text-success' : 'text-ink'}`}
          style={{ paddingLeft: SYM_W + GAP - 4, visibility: s.symShown ? 'visible' : 'hidden' }}
          aria-label={line.text}
        >
          {stage ? (
            <span className={`inline-flex items-center gap-[8px] px-[6px] py-[2px] ${MINT} ${isNew(l) ? 'bg-hl-mint' : ''}`}>
              {writtenTokens(line, l, px)}
            </span>
          ) : (
            writtenTokens(line, l)
          )}
        </div>
      </div>
    );
  };

  /** The tokens of a written line, with the "Check" label, the ring and the tick as they stand. */
  const writtenTokens = (line: FracLine, l: number, px = 20): ReactNode => {
    const s = state.lines[l];
    const ring = line.ringAt;
    // On the stage the ring and the label grow with the type; at phone size they are as they always were.
    const g = stage ? px / 20 : 1;
    return (
      <>
        {line.kind === 'check' && (stage
          ? <span className="font-extrabold text-ink-muted" style={{ fontSize: Math.max(13, px * 0.5) }}>Check</span>
          : <span className="font-extrabold text-ink-muted" style={{ fontSize: LEAST_PX }}>Check</span>)}
        {line.tokens.map((t, i) => {
          const ringed = ring && ring.token === i;
          if (!ringed) return <SymView key={i} t={t} size={px} />;
          // Room either side, so the ring never touches the signs next to it.
          return (
            <span key={i} className="relative inline-flex items-center" style={{ margin: `0 ${stage ? 11 * g : 6}px` }} data-ring={s.ringed ? l : undefined}>
              <SymView t={t} size={px} />
              {s.ringed && (
                <span
                  data-ellipse=""
                  aria-hidden="true"
                  className="pointer-events-none absolute rounded-[50%] border-success"
                  style={{
                    borderWidth: Math.max(3, Math.round(3 * Math.min(g, 1.6))),
                    ...(ring.top && t.kind === 'frac'
                      ? { left: -9 * g, right: -9 * g, top: -5 * g, height: 27 * g }
                      : ring.bottom && t.kind === 'frac'
                        ? { left: -9 * g, right: -9 * g, bottom: -5 * g, height: 27 * g }
                        : { left: -11 * g, right: -11 * g, top: -6 * g, bottom: -6 * g }),
                  }}
                />
              )}
            </span>
          );
        })}
        {line.kind === 'check' && s.ticked && (
          <span data-tick={l} aria-label="checked" className="text-success" style={{ fontSize: px + 2 }}>✓</span>
        )}
      </>
    );
  };

  // The line being said, when it is a written line: pinned to the foot of the board if the
  // camera has to keep the rows it compares in view and the line itself would sit below them.
  // Beside the wall (side) it is always in view in the working column, so nothing is pinned.
  const pinLine = scene.lines[state.current];
  const pinnable = !side && !!pinLine && pinLine.kind !== 'picture' && state.lines[state.current]?.symShown;

  const pin = pinnable && pinLine && (
    // On the board's own canvas, so nothing behind it shows round its edges.
    <div ref={pinRef} data-pin="" aria-hidden="true" className={`absolute inset-x-0 bottom-0 pt-[6px] ${stage ? 'bg-canvas px-[10px] pb-[8px]' : 'bg-canvas'}`} style={{ visibility: 'hidden' }}>
      <div
        className={`flex items-center gap-[8px] rounded-[12px] border-2 px-[12px] font-display font-extrabold ${pinLine.kind === 'check' ? 'border-success/40 bg-success-soft text-success' : 'border-line bg-card text-ink'}`}
        style={{ height: stage ? STAGE_PIN_H : PIN_H }}
      >
        {writtenTokens(pinLine, state.current, stage ? fitPx(tokensEm(pinLine.tokens) + 2.6, geo.w - 60, STAGE_PIN_PX) : LEAST_PX)}
      </div>
    </div>
  );

  const wall = (
    <div ref={boardRef} className="relative font-display text-ink" style={{ padding: `12px ${PAD}px 28px` }}>
      <div className="flex flex-col gap-[10px]">
        {scene.lines.map((line, l) => rowView(line, l))}
      </div>
      <svg ref={svgRef} className="pointer-events-none absolute inset-0 h-full w-full overflow-visible" aria-hidden="true" />
      <div ref={overlayRef} className="pointer-events-none absolute inset-0" aria-hidden="true" />
    </div>
  );

  const summary = <span className="sr-only">{scene.lines.filter((_, i) => state.lines[i].reached).map((l) => l.text).join('. ')}</span>;

  if (!stage) {
    return (
      <div ref={stageRef} className={`relative overflow-hidden ${size === 'compact' ? 'h-[16.5rem] sm:h-[19rem]' : 'h-[20rem] sm:h-[24rem]'}`}>
        {wall}
        {pin}
        {summary}
      </div>
    );
  }

  return (
    <div
      ref={stageRef}
      data-board-fit="stage"
      data-layout={mode}
      className={`relative overflow-hidden bg-paper ${PARTS.scope}`}
      style={{ width: '100%', height: 'var(--board-h)' }}
    >
      {/* Keyed, so it is never the column layout's wall element reused (with that element's camera clip still on it). */}
      <div key="stage-wall" ref={wallRef} className="absolute inset-y-0 left-0 overflow-hidden" style={{ width: geo.wallW }}>
        {/* The wall, laid out in board px and enlarged as a whole. */}
        <div className="absolute left-0 top-0" style={{ width: geo.designW, transform: `scale(${z})`, transformOrigin: '0 0' }}>
          {wall}
        </div>
        {pin}
      </div>
      {side && (
        <div
          ref={workRef}
          aria-hidden="true"
          data-working=""
          className={cardClass({ family: 'parts', pad: 'none', className: 'absolute overflow-hidden' })}
          style={{ top: COL_PAD, bottom: COL_PAD, right: COL_PAD, width: geo.colW }}
        >
          {workingView()}
        </div>
      )}
      {summary}
    </div>
  );

  /** Beside the wall: each row's working note and symbol, then the written lines, the newest largest. */
  function workingView(): ReactNode {
    const inner = geo.colW - 2 * COL_PAD - 16;
    return (
      <div className="flex flex-col items-start gap-[10px] p-[14px] font-display font-extrabold text-ink">
        {scene.lines.map((line, l) => {
          const s = state.lines[l];
          if (!s.reached) return null;
          const current = l === state.current;
          const most = current ? BOARD_PX : STAGE_PX;
          const mint = isNew(l);
          if (line.kind === 'picture') {
            if (!s.symShown && !s.noteShown) return null;
            const note = line.note;
            const noteEm = note ? Math.max(note.top.length, (note.bottom ?? '').length) * 0.62 * (note.bottom !== undefined ? 0.72 : 0.8) + 1.6 : 0;
            const px = fitPx(tokensEm(line.tokens) + noteEm, inner, most);
            return (
              <div
                key={l}
                data-wentry={l}
                className={`flex items-center gap-[0.3em] px-[8px] py-[2px] ${MINT} ${mint ? 'bg-hl-mint' : ''}`}
                style={{ fontSize: px, opacity: fade(l) }}
              >
                {note && (
                  <>
                    <span data-wnote={l} className="inline-flex items-center rounded-[8px] bg-hint px-[0.25em] py-[0.05em] font-bold text-hint-ink whitespace-nowrap" style={{ visibility: s.noteShown ? 'visible' : 'hidden' }}>
                      {note.bottom !== undefined ? <Fraction n={note.top} d={note.bottom} size={px * 0.72} /> : <span style={{ fontSize: px * 0.8 }}>{note.top}</span>}
                    </span>
                    <span style={{ visibility: s.symShown ? 'visible' : 'hidden' }}>=</span>
                  </>
                )}
                <span data-wsym={l} className="inline-flex items-center" style={{ visibility: s.symShown ? 'visible' : 'hidden' }}>
                  {line.tokens.map((t, i) => <SymView key={i} t={t} size={px} />)}
                </span>
              </div>
            );
          }
          if (!s.symShown) return null;
          const extra = line.kind === 'check' ? 2.6 : line.ringAt ? 1 : 0;
          const px = fitPx(tokensEm(line.tokens) + extra, inner, most);
          return (
            <div
              key={l}
              data-wentry={l}
              data-wsym={l}
              className={`flex items-center gap-[8px] px-[8px] py-[4px] ${line.kind === 'check' ? 'text-success' : 'text-ink'} ${MINT} ${mint ? 'bg-hl-mint' : ''}`}
              style={{ opacity: fade(l) }}
            >
              {writtenTokens(line, l, px)}
            </div>
          );
        })}
        <div data-wspacer="" aria-hidden="true" className="shrink-0" />
      </div>
    );
  }
}
