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
 */

import { useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import gsap from 'gsap';
import Tape, { TapeBrace, TAPE_HEIGHT_PX } from '@/components/living/tape/Tape';
import type { LivingBoardProps } from '@/components/living/boardViews';
import { fracBoardAt, pictureAt, pictureValue, pieceRuns, tapeBarsOf } from '@/lib/living/fractions/board';
import type { BarPicture, Breakage, FracAsk, FracLine, FractionsScene, Picture, SymToken } from '@/lib/living/fractions/types';
import { toNumber } from '@/lib/living/build/rational';

/** How long one move takes. */
const MOVE_S = 0.8;
const SYM_W = 52;
const GAP = 6;
const PAD = 8;
const TAPE_BORDER = 2;
/** The strip a written line is pinned in at the foot of the board, when the camera cannot show it in place. */
const PIN_H = 42;
/** Below the rows kept in view while a line is pinned: room for a plumb line's dot, then nothing. */
const PIN_CLEAR = 9;

const INK = {
  a: 'var(--color-action)',
  b: 'var(--color-strong)',
  taken: 'var(--color-hint-ink)',
} as const;

function Fraction({ n, d, size = 20, topRef }: { n: number | string; d: number | string; size?: number; topRef?: boolean }) {
  return (
    <span className="inline-flex flex-col items-center leading-none align-middle" style={{ fontSize: size }} aria-label={`${n} over ${d}`}>
      <span data-top={topRef ? '' : undefined} className="px-[0.12em]">{n}</span>
      <span aria-hidden="true" className="my-[0.08em] h-[2px] w-full rounded-full bg-current" />
      <span className="px-[0.12em]">{d}</span>
    </span>
  );
}

function SymView({ t, size = 20 }: { t: SymToken; size?: number }) {
  if (t.kind === 'frac') return <Fraction n={t.n} d={t.d} size={size} topRef />;
  if (t.kind === 'num') return <span style={{ fontSize: size }}>{t.v}</span>;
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
  const boardRef = useRef<HTMLDivElement>(null);
  const overlayRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const pinRef = useRef<HTMLDivElement>(null);
  const lastKeyRef = useRef<number | null>(null);
  const [wholePx, setWholePx] = useState(260);

  const state = useMemo(() => fracBoardAt(scene, cursor), [scene, cursor]);
  const ghost = useMemo(() => ghostOf(scene, state.current, miss), [scene, state.current, miss]);

  // ── One whole as wide as the screen allows (the same for every row) ───────
  useLayoutEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    const fit = () => setWholePx(Math.max(160, Math.min(300, Math.floor(stage.clientWidth - 2 * PAD - SYM_W - GAP - 2 * TAPE_BORDER - 2))));
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(stage);
    return () => ro.disconnect();
  }, []);

  // ── Moves, plumb lines and the camera ─────────────────────────────────────
  useLayoutEffect(() => {
    const stage = stageRef.current;
    const board = boardRef.current;
    const overlay = overlayRef.current;
    const svg = svgRef.current;
    if (!stage || !board || !overlay || !svg) return;
    const fresh = lastKeyRef.current !== cursorKey;
    lastKeyRef.current = cursorKey;
    const frame = scene.lines[cursor.line]?.frames[cursor.frame];
    const forward = animate && fresh && !reducedMotion && frame !== undefined;
    const tweens: gsap.core.Animation[] = [];
    const track = <T extends gsap.core.Animation>(t: T) => { tweens.push(t); return t; };
    overlay.innerHTML = '';
    svg.innerHTML = '';

    const boxOf = (el: Element): Box => {
      const o = board.getBoundingClientRect();
      const r = el.getBoundingClientRect();
      return { x: r.left - o.left, y: r.top - o.top, w: r.width, h: r.height };
    };
    const q = <T extends Element = HTMLElement>(sel: string) => board.querySelector<T>(sel);
    const qa = (sel: string) => Array.from(board.querySelectorAll<HTMLElement>(sel));
    const partEl = (row: number, piece: number, parts: number) =>
      q(`[data-part="L${row}w${Math.floor(piece / parts)}p${piece % parts}"]`);
    const svgEl = <K extends keyof SVGElementTagNameMap>(tag: K, attrs: Record<string, string | number>) => {
      const e = document.createElementNS('http://www.w3.org/2000/svg', tag);
      for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, String(v));
      svg.appendChild(e);
      return e;
    };

    /** Where a bar's shading ends: the tape (whole) it ends on and the x there. */
    const reachAt = (row: number, value: number): { x: number; tape: Box } | null => {
      const tapes = qa(`[data-pic="${row}"] [data-tape]`);
      const w = value > 1 && tapes.length > 1 ? 1 : 0;
      const tape = tapes[w];
      if (!tape) return null;
      const inner = tape.querySelector<HTMLElement>('[data-part]')?.parentElement;
      const b = boxOf(inner ?? tape);
      const frac = value - w;
      return { x: b.x + TAPE_BORDER + frac * wholePx, tape: b };
    };

    /** A plumb line from the end of `r1`'s shading down through `r2` (or a ghost row). */
    const plumb = (r1: number, r2: number, claim: 'same' | 'greater' | 'miss', pic2?: BarPicture, ghostRow?: boolean): SVGElement[] => {
      const p1 = state.lines[r1]?.picture;
      const p2 = pic2 ?? state.lines[r2]?.picture;
      if (!p1 || !p2 || p1.kind !== 'bar' || p2.kind !== 'bar') return [];
      const v1 = toNumber(pictureValue(p1));
      const v2 = toNumber(pictureValue(p2));
      const a = reachAt(r1, v1);
      const sel = ghostRow ? `[data-ghost] [data-tape]` : `[data-pic="${r2}"] [data-tape]`;
      const tapes2 = qa(sel);
      const t2 = tapes2[v1 > 1 && tapes2.length > 1 ? 1 : 0];
      if (!a || !t2) return [];
      const b2 = boxOf(t2);
      const colour = claim === 'same' ? 'var(--color-success)' : claim === 'greater' ? 'var(--color-action)' : 'var(--color-retry)';
      const out: SVGElement[] = [];
      if (claim !== 'same') {
        // The gap between where the second row's shading ends and the line.
        const end2 = b2.x + TAPE_BORDER + (v2 > 1 ? v2 - 1 : v2) * wholePx;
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
      const stageH = stage.clientHeight;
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
        if (pinnable && !ghost) foot = PIN_H - 2;
      }
      let y = Math.min(0, stageH - 14 - foot - bottom);
      if (top + y < 8 && bottom - top <= stageH - 22 - foot) y = 8 - top;
      y = Math.min(0, y);
      // Pin only if the line really is out of view where the camera stops.
      if (foot > 0 && cur.y + y >= 0 && cur.y + cur.h + y <= stageH) foot = 0;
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
      if (forward && Math.abs(from - y) > 1) track(gsap.fromTo(board, { y: from }, { y, duration: 0.7, ease: 'power2.inOut' }));
      else gsap.set(board, { y });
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
            srcIdx.forEach((si, k) => {
              const se = partEl(s.line, si, srcPic.parts);
              const de = partEl(l, dstIdx[k], pic.parts);
              if (!se || !de) return;
              const a = boxOf(se);
              const b = boxOf(de);
              const copy = se.cloneNode(true) as HTMLElement;
              copy.removeAttribute('data-part');
              copy.querySelector('[data-cut]')?.remove();
              Object.assign(copy.style, { position: 'absolute', left: a.x + 'px', top: a.y + 'px', zIndex: '2', boxShadow: '0 2px 6px rgba(0,0,0,0.18)', borderRadius: '3px' } as CSSProperties);
              overlay.appendChild(copy);
              const d = delay + k * Math.min(0.08, 0.5 / srcIdx.length);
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

    // The working note drops in, then the symbol appears.
    if (frame.showNote) {
      const n = q(`[data-note="${l}"]`);
      if (n) track(gsap.fromTo(n, { opacity: 0, y: -12, rotation: -5 }, { opacity: 1, y: 0, rotation: 0, duration: 0.5, delay: t0, ease: 'back.out(1.6)' }));
      t0 += 0.6;
    }
    if (frame.showSym) {
      const s = q(`[data-sym="${l}"]`);
      if (s) track(gsap.fromTo(s, { opacity: 0, scale: 0.6 }, { opacity: 1, scale: 1, duration: 0.45, delay: t0, ease: 'back.out(2)' }));
      t0 += 0.4;
    }
    for (const m of lineMarks) {
      if (!m.isNew) continue;
      m.els.forEach((e) => track(gsap.fromTo(e, { opacity: 0 }, { opacity: 1, duration: 0.5, delay: t0 })));
      t0 += 0.5;
    }
    if (frame.ring) {
      const e = q(`[data-ring="${l}"] [data-ellipse]`);
      if (e) track(gsap.fromTo(e, { opacity: 0, scale: 1.6 }, { opacity: 1, scale: 1, duration: 0.6, delay: t0, ease: 'back.out(1.8)' }));
    }
    if (frame.tick) {
      const e = q(`[data-tick="${l}"]`);
      if (e) track(gsap.fromTo(e, { opacity: 0, scale: 0.3 }, { opacity: 1, scale: 1, duration: 0.5, delay: t0, ease: 'back.out(2.5)' }));
    }
    return () => tweens.forEach((t) => t.progress(1).kill());
    // One run per move (and when the ghost or the width changes); the board is derived from the cursor.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cursorKey, wholePx, ghost]);

  // ── Drawing ──────────────────────────────────────────────────────────────
  const pictureView = (p: Picture, l: number): ReactNode => {
    const bars = tapeBarsOf(p, `L${l}`);
    return (
      <div className="flex flex-col gap-[4px]">
        {bars.map((b) => <Tape key={b.id} bar={b} pxPerUnit={wholePx} />)}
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
      return (
        <div key={l} data-row={l} style={style} aria-hidden={!s.reached}>
          {line.note && (
            <div className="flex h-[28px] items-end pb-[2px]" style={{ width: SYM_W + GAP + wholePx }}>
              <div data-note={l} className="flex justify-end" style={{ width: SYM_W, visibility: s.noteShown ? 'visible' : 'hidden', opacity: l === state.current ? 1 : 0.75 }}>
                <NoteView top={line.note.top} bottom={line.note.bottom} />
              </div>
            </div>
          )}
          <div className="flex items-center" style={{ gap: GAP }}>
            <div data-sym={l} className="flex shrink-0 justify-end font-extrabold text-ink" style={{ width: SYM_W, visibility: s.symShown ? 'visible' : 'hidden' }}>
              {line.tokens.map((t, i) => <SymView key={i} t={t} />)}
            </div>
            <div data-pic={l} style={{ minHeight: TAPE_HEIGHT_PX + 4 }}>
              {s.picture && pictureView(s.picture, l)}
            </div>
          </div>
        </div>
      );
    }
    // A written line across the row: a statement, the answer (ringed) or the check (ticked).
    return (
      <div key={l} data-row={l} style={style} aria-hidden={!s.reached}>
        <div
          className={`flex min-h-[48px] items-center gap-[8px] font-extrabold ${line.kind === 'check' ? 'text-success' : 'text-ink'}`}
          style={{ paddingLeft: SYM_W + GAP - 4, visibility: s.symShown ? 'visible' : 'hidden' }}
          aria-label={line.text}
        >
          {writtenTokens(line, l)}
        </div>
      </div>
    );
  };

  /** The tokens of a written line, with the "Check" label, the ring and the tick as they stand. */
  const writtenTokens = (line: FracLine, l: number, size = 20): ReactNode => {
    const s = state.lines[l];
    const ring = line.ringAt;
    return (
      <>
        {line.kind === 'check' && <span className="text-[12px] font-extrabold uppercase tracking-wide text-ink-muted">Check</span>}
        {line.tokens.map((t, i) => {
          const ringed = ring && ring.token === i;
          if (!ringed) return <SymView key={i} t={t} size={size} />;
          // Room either side, so the ring never touches the signs next to it.
          return (
            <span key={i} className="relative mx-[6px] inline-flex items-center" data-ring={s.ringed ? l : undefined}>
              <SymView t={t} size={size} />
              {s.ringed && (
                <span
                  data-ellipse=""
                  aria-hidden="true"
                  className="pointer-events-none absolute rounded-[50%] border-[3px] border-success"
                  style={ring.top && t.kind === 'frac' ? { left: -9, right: -9, top: -5, height: 27 } : { left: -11, right: -11, top: -6, bottom: -6 }}
                />
              )}
            </span>
          );
        })}
        {line.kind === 'check' && s.ticked && (
          <span data-tick={l} aria-label="checked" className="text-success" style={{ fontSize: size + 2 }}>✓</span>
        )}
      </>
    );
  };

  // The line being said, when it is a written line: pinned to the foot of the board if the
  // camera has to keep the rows it compares in view and the line itself would sit below them.
  const pinLine = scene.lines[state.current];
  const pinnable = !!pinLine && pinLine.kind !== 'picture' && state.lines[state.current]?.symShown;

  return (
    <div ref={stageRef} className={`relative overflow-hidden ${size === 'compact' ? 'h-[16.5rem] sm:h-[19rem]' : 'h-[20rem] sm:h-[24rem]'}`}>
      <div ref={boardRef} className="relative font-display text-ink" style={{ padding: `12px ${PAD}px 28px` }}>
        <div className="flex flex-col gap-[10px]">
          {scene.lines.map((line, l) => rowView(line, l))}
        </div>
        <svg ref={svgRef} className="pointer-events-none absolute inset-0 h-full w-full overflow-visible" aria-hidden="true" />
        <div ref={overlayRef} className="pointer-events-none absolute inset-0" aria-hidden="true" />
      </div>
      {pinnable && pinLine && (
        // On the board's own canvas, so nothing behind it shows round its edges.
        <div ref={pinRef} data-pin="" aria-hidden="true" className="absolute inset-x-0 bottom-0 bg-canvas pt-[6px]" style={{ visibility: 'hidden' }}>
          <div
            className={`flex items-center gap-[8px] rounded-[12px] border-2 px-[12px] font-display font-extrabold ${pinLine.kind === 'check' ? 'border-success/40 bg-success-soft text-success' : 'border-line bg-card text-ink'}`}
            style={{ height: PIN_H }}
          >
            {writtenTokens(pinLine, state.current, 16)}
          </div>
        </div>
      )}
      <span className="sr-only">{scene.lines.filter((_, i) => state.lines[i].reached).map((l) => l.text).join('. ')}</span>
    </div>
  );
}
