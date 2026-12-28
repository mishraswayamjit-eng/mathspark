'use client';

import { useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import gsap from 'gsap';
import { earlierSource, type BoardState, type Ink, type Note } from '@/lib/living/flow';
import { exprBoardAt } from '@/lib/living/expr/state';
import type { ExprAsk, ExprScene, ExprToken } from '@/lib/living/expr/types';
import type { LivingBoardProps } from '../boardViews';
import NumberStrip from './NumberStrip';

/**
 * The expressions board: the equals ladder (Living Maths, design V1).
 *
 * The expression sits on top; every new line starts with "=" in a margin column, so
 * the margin is the ladder's spine. Every line has its place from the start (lines
 * not reached yet are invisible), so nothing on the board ever shifts.
 *   - The job the order of operations picks lights up in the ink for its kind:
 *     teal for a bracket, indigo for × and ÷, the hint ink for + and −.
 *   - Copies of its two numbers and its sign fly up into a working note above the
 *     place its result will take; the note holds, then drops in as the result.
 *   - Everything else comes straight down. A bracket that holds one number is
 *     crossed out on the line above.
 *   - Before the first job, each × or ÷ pair on the start line has a soft underline
 *     (the glue): those numbers are spoken for.
 *   - The answer is ringed; the check lines below end with a tick.
 * After a choice that misses, its working note appears over the numbers it would
 * take, and the line it would make is written below after a red, shaking "≠"
 * (doing that part first changes what the whole thing is worth).
 * Integer scenes (design V3) also have a number-line strip pinned under the ladder
 * (./NumberStrip.tsx): the marker hops as each result drops in.
 * Only transform and opacity are animated. With reduced motion every move simply
 * appears in place.
 */

/** How long one move takes. */
export const EXPR_MOVE_MS = 850;
/** How long a working note stays up before it drops in as the result. */
export const EXPR_NOTE_HOLD_MS = 1400;

const INK: Record<Ink, string> = {
  a: 'var(--color-action)',
  b: 'var(--color-strong)',
  op: 'var(--color-hint-ink)',
};
const TINT = 'color-mix(in srgb, var(--color-action) 6%, var(--color-card))';
const CHECK_TINT = 'var(--color-success-soft)';
const BASE_PX = 36;
/**
 * The smallest size a line is shrunk to before it wraps instead: a longer line breaks after
 * a sign onto an indented continuation line, at READ_PX, so the working stays readable.
 */
const WRAP_BELOW_PX = 18;
const READ_PX = 20;
/** Only if a single piece between signs is still too wide does the board shrink further. */
const MIN_PX = 15;
/** Working notes are 0.62 of the line size, but never smaller than this on a phone. */
const NOTE_MIN_PX = 14;
const notePx = (px: number) => Math.max(NOTE_MIN_PX, Math.round(px * 0.62));

interface Box { x: number; y: number; w: number; h: number }

/** Does this frame write a working note and then use it up? Then the note is held before it drops. */
function holdsNote(notes: Note[] | undefined, from: Record<string, string[]> | undefined): boolean {
  const made = new Set((notes ?? []).filter((n) => n.place === 'slot').map((n) => 'note:' + n.id));
  return Object.values(from ?? {}).some((sources) => sources.some((s) => made.has(s)));
}

/** How far a continuation line is indented, in em. */
const CONT_EM = 1;

/**
 * A line in pieces that never break inside: each piece ends with a + or − outside the brackets
 * or inside only the outermost one, so a long line wraps after a sign, keeps a run of × and ÷
 * together, and keeps an inner bracket whole ("72 ÷ 6 × 3 − [15 −" / "{9 − (7 − 4)}]").
 */
function piecesOf(tokens: ExprToken[]): ExprToken[][] {
  const out: ExprToken[][] = [[]];
  let depth = 0;
  tokens.forEach((t, i) => {
    out[out.length - 1].push(t);
    if (t.kind === 'open') depth++;
    else if (t.kind === 'close') depth--;
    else if (t.kind === 'op' && (t.op === '+' || t.op === '−') && depth <= 1 && i < tokens.length - 1) out.push([]);
  });
  return out;
}

/** A token's face: numbers as written, a letter in italic serif, signs with room around them. */
function face(t: ExprToken): ReactNode {
  switch (t.kind) {
    case 'num': return t.text;
    case 'var': return <>{t.coef}<i className="font-serif pr-[0.04em]">{t.letter}</i></>;
    case 'op': return <span className="mx-[0.22em]">{t.op}</span>;
    case 'open': return <span data-glyph="">{t.glyph}</span>;
    case 'close': return <span data-glyph="">{t.glyph}</span>;
  }
}

export default function ExprBoard({ scene, cursor, cursorKey, animate, reducedMotion, miss, size = 'tall' }: LivingBoardProps<ExprScene>) {
  const stageRef = useRef<HTMLDivElement>(null);
  const boardRef = useRef<HTMLDivElement>(null);
  const overlayRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const prevRef = useRef<BoardState | null>(null);
  const lastKeyRef = useRef<number | null>(null);
  const notesRef = useRef<Map<string, HTMLElement>>(new Map());
  const [fontPx, setFontPx] = useState(BASE_PX);
  /** The board's width when long lines wrap (null: every line on one line, the board as wide as its widest). */
  const [wrapW, setWrapW] = useState<number | null>(null);
  /** The board's height when the last move measured it, and a nudge to measure again. */
  const measuredRef = useRef(0);
  const [layoutTick, setLayoutTick] = useState(0);

  const state = useMemo(() => exprBoardAt(scene, cursor), [scene, cursor]);
  const kinds = useMemo(() => scene.lines.map((l) => l.kind ?? 'solve'), [scene]);
  const firstSolve = kinds.indexOf('solve');
  const firstCheck = kinds.indexOf('check');

  // ── Fit the widest line to the screen, once and on resize ─────────────────
  useLayoutEffect(() => {
    const stage = stageRef.current;
    const board = boardRef.current;
    if (!stage || !board) return;
    const fit = () => {
      board.style.width = '';
      board.style.fontSize = BASE_PX + 'px';
      const natural = board.scrollWidth;
      const avail = stage.clientWidth - 16;
      /** Shrink from `px` until the board fits (labels with a smallest size shrink less than the lines). */
      const shrink = (start: number): number => {
        let px = start;
        board.style.fontSize = px + 'px';
        let width = board.scrollWidth;
        while (px > MIN_PX && width > avail + 1) {
          px -= 1;
          board.style.fontSize = px + 'px';
          const next = board.scrollWidth;
          if (next >= width) break;
          width = next;
        }
        return px;
      };
      let px = shrink(Math.max(MIN_PX, Math.min(BASE_PX, Math.floor((BASE_PX * avail) / Math.max(1, natural)))));
      // Too long for one readable line: the board takes the screen's width and long lines wrap
      // after a sign, at a readable size.
      const wrap = px < WRAP_BELOW_PX;
      if (wrap) {
        board.style.width = avail + 'px';
        px = shrink(READ_PX);
      }
      setFontPx(px);
      setWrapW(wrap ? avail : null);
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(stage);
    // With reduced motion the app's stylesheet gives every element a tiny transition,
    // so a new font size can still be settling when a move measures the board. If the
    // board ends up a different size from what the move measured, measure again.
    const settled = new ResizeObserver(() => {
      if (Math.abs(board.offsetHeight - measuredRef.current) > 1) setLayoutTick((t) => t + 1);
    });
    settled.observe(board);
    return () => {
      ro.disconnect();
      settled.disconnect();
    };
  }, [scene]);

  // ── Moves ─────────────────────────────────────────────────────────────────
  useLayoutEffect(() => {
    const stage = stageRef.current;
    const board = boardRef.current;
    const overlay = overlayRef.current;
    const svg = svgRef.current;
    if (!stage || !board || !overlay || !svg) return;

    const boxOf = (el: Element): Box => {
      const origin = board.getBoundingClientRect();
      const r = el.getBoundingClientRect();
      return { x: r.left - origin.left, y: r.top - origin.top, w: r.width, h: r.height };
    };
    const tokenEl = (line: number, id: string) => board.querySelector<HTMLElement>(`[data-k="${line}:${id}"]`);
    const rowEl = (line: number) => board.querySelector<HTMLElement>(`[data-row="${line}"]`);
    const notes = notesRef.current;
    const prev = prevRef.current ?? (cursor.line === 0 && cursor.frame === 0 ? exprBoardAt(scene, { line: 0, frame: -1 }) : null);
    const fresh = lastKeyRef.current !== cursorKey;
    lastKeyRef.current = cursorKey;
    const playing = scene.lines[cursor.line]?.frames[cursor.frame];
    const forward = animate && fresh && prev !== null && !reducedMotion && playing !== undefined;
    const move = EXPR_MOVE_MS / 1000;
    const tweens: gsap.core.Animation[] = [];
    const track = <T extends gsap.core.Animation>(t: T) => { tweens.push(t); return t; };

    /** The box around the tokens showing on a line. */
    const contentBox = (line: number): Box | null => {
      const row = rowEl(line);
      if (!row) return null;
      const boxes = Array.from(row.querySelectorAll<HTMLElement>('[data-k]'))
        .filter((el) => el.style.visibility !== 'hidden')
        .map(boxOf);
      if (boxes.length === 0) return null;
      const x1 = Math.min(...boxes.map((b) => b.x));
      const y1 = Math.min(...boxes.map((b) => b.y));
      const x2 = Math.max(...boxes.map((b) => b.x + b.w));
      const y2 = Math.max(...boxes.map((b) => b.y + b.h));
      return { x: x1, y: y1, w: x2 - x1, h: y2 - y1 };
    };

    /** Notes and crossings-out on older lines fade with their line, so the eye stays on the working. */
    const settle = (smooth: boolean) => {
      const marks = [
        ...Array.from(overlay.querySelectorAll<HTMLElement>('[data-line]')),
        ...Array.from(svg.querySelectorAll<SVGElement>('[data-line]')),
      ];
      marks.forEach((m) => {
        const opacity = Number(m.dataset.line) >= state.current - 1 ? 1 : 0.4;
        if (!smooth) gsap.set(m, { opacity });
        else if (opacity < 1) track(gsap.to(m, { opacity, duration: 0.6 }));
      });
    };

    const placeNote = (note: Note, line: number): HTMLElement | null => {
      const anchor = tokenEl(line, note.at);
      if (!anchor) return null;
      const el = document.createElement('div');
      el.dataset.note = note.id;
      el.setAttribute('aria-hidden', 'true');
      const ink = INK[note.ink ?? 'a'];
      el.textContent = note.text;
      Object.assign(el.style, {
        position: 'absolute', left: '0px', top: '0px', whiteSpace: 'nowrap', lineHeight: '1.1',
        color: ink, fontWeight: '600', fontSize: notePx(fontPx) + 'px', padding: '0.05em 0.3em', borderRadius: '0.35em',
        background: note.ink === 'op' ? 'var(--color-hint)' : `color-mix(in srgb, ${ink} 10%, var(--color-card))`,
        border: `1.5px solid color-mix(in srgb, ${ink} 35%, transparent)`,
      } as CSSProperties);
      overlay.appendChild(el);
      const a = boxOf(anchor);
      // Centred over its slot, but kept on the board.
      const left = Math.max(0, Math.min(board.offsetWidth - el.offsetWidth, a.x + a.w / 2 - el.offsetWidth / 2));
      el.style.left = left + 'px';
      el.style.top = a.y - el.offsetHeight - 3 + 'px';
      el.dataset.line = String(line);
      return el;
    };

    const strikeLine = (key: string): SVGLineElement | null => {
      const [line, id] = key.split(':');
      const el = tokenEl(Number(line), id);
      if (!el) return null;
      const b = boxOf(el.querySelector<HTMLElement>('[data-glyph]') ?? el);
      const l = document.createElementNS('http://www.w3.org/2000/svg', 'line');
      l.setAttribute('x1', String(b.x - 2));
      l.setAttribute('y1', String(b.y + b.h * 0.7));
      l.setAttribute('x2', String(b.x + b.w + 2));
      l.setAttribute('y2', String(b.y + b.h * 0.3));
      l.setAttribute('stroke', 'var(--color-ink)');
      l.setAttribute('stroke-width', String(Math.max(2, fontPx * 0.07)));
      l.setAttribute('stroke-linecap', 'round');
      l.setAttribute('pathLength', '1');
      l.style.strokeDasharray = '1';
      l.dataset.line = line;
      svg.appendChild(l);
      return l;
    };

    /** The glue: a soft underline under each × or ÷ pair on the line before the first job. */
    const glue = () => {
      const line = firstSolve - 1;
      if (line < 0 || state.current > firstSolve || (state.current === firstSolve && cursor.frame >= 1)) return;
      const toks = scene.lines[line].tokens;
      toks.forEach((t, i) => {
        if (t.kind !== 'op' || (t.op !== '×' && t.op !== '÷')) return;
        const a = toks[i - 1];
        const b = toks[i + 1];
        if (!a || !b || a.kind !== 'num' || b.kind !== 'num') return;
        const ea = tokenEl(line, a.id);
        const eb = tokenEl(line, b.id);
        if (!ea || !eb || ea.style.visibility === 'hidden') return;
        const ba = boxOf(ea);
        const bb = boxOf(eb);
        const y = Math.max(ba.y + ba.h, bb.y + bb.h) + fontPx * 0.02;
        const x1 = ba.x + fontPx * 0.05;
        const x2 = bb.x + bb.w - fontPx * 0.05;
        const p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
        p.setAttribute('d', `M ${x1} ${y} Q ${(x1 + x2) / 2} ${y + fontPx * 0.22} ${x2} ${y}`);
        p.setAttribute('fill', 'none');
        p.setAttribute('stroke', 'var(--color-action)');
        p.setAttribute('stroke-opacity', '0.45');
        p.setAttribute('stroke-width', String(Math.max(2, fontPx * 0.06)));
        p.setAttribute('stroke-linecap', 'round');
        p.dataset.glue = '1';
        svg.appendChild(p);
      });
    };

    const sourceEl = (s: string, above: number): HTMLElement | null | undefined => {
      if (s.startsWith('note:')) return notes.get(s.slice(5));
      const earlier = earlierSource(s);
      return earlier ? tokenEl(earlier.line, earlier.id) : tokenEl(above, s);
    };

    const tickEl = (line: number): HTMLElement | null => {
      const b = contentBox(line);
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
      return el;
    };

    const ringEl = (line: number): SVGEllipseElement | null => {
      const b = contentBox(line);
      if (!b) return null;
      const e = document.createElementNS('http://www.w3.org/2000/svg', 'ellipse');
      e.setAttribute('cx', String(b.x + b.w / 2));
      e.setAttribute('cy', String(b.y + b.h / 2));
      e.setAttribute('rx', String(b.w / 2 + fontPx * 0.45));
      e.setAttribute('ry', String(b.h / 2 + fontPx * 0.25));
      e.setAttribute('fill', 'none');
      e.setAttribute('stroke', 'var(--color-success)');
      e.setAttribute('stroke-width', String(Math.max(3, fontPx * 0.09)));
      e.setAttribute('pathLength', '1');
      e.style.strokeDasharray = '1';
      e.dataset.ring = '1';
      svg.appendChild(e);
      return e;
    };

    // The camera: keep the line being worked on in the lower part, so the lines above stay in view.
    measuredRef.current = board.offsetHeight;
    const row = rowEl(state.current);
    if (row) {
      const rb = boxOf(row);
      const stageH = stage.clientHeight;
      const boardH = board.offsetHeight;
      const target = Math.max(Math.min(0, stageH - boardH - 8), Math.min(0, stageH * 0.66 - (rb.y + rb.h / 2)));
      const from = Number(board.dataset.camY ?? target);
      board.dataset.camY = String(target);
      gsap.set(board, { y: from });
      if (forward && from !== target) track(gsap.to(board, { y: target, duration: 0.8, ease: 'power2.inOut' }));
      else gsap.set(board, { y: target });
    }

    if (!forward) {
      overlay.innerHTML = '';
      svg.innerHTML = '';
      notes.clear();
      state.notes.forEach(({ line, note }, id) => {
        const el = placeNote(note, line);
        if (el) notes.set(id, el);
      });
      if (reducedMotion) {
        // Nothing flies, so keep this move's working on show above the result it made.
        const now = scene.lines[cursor.line]?.frames[cursor.frame];
        for (const n of now?.notes ?? []) if (!state.notes.has(n.id)) placeNote(n, cursor.line);
      }
      state.strikes.forEach((k) => strikeLine(k));
      state.rings.forEach((l) => ringEl(l));
      state.ticks.forEach((l) => tickEl(l));
      glue();
      settle(false);
      prevRef.current = state;
      return () => tweens.forEach((t) => t.kill());
    }

    const frame = scene.lines[cursor.line].frames[cursor.frame];
    const line = cursor.line;
    const above = line - 1;
    const hold = holdsNote(frame.notes, frame.from) ? EXPR_NOTE_HOLD_MS / 1000 : 0;

    // The glue goes once the first job starts.
    svg.querySelectorAll<SVGElement>('[data-glue]').forEach((p) => track(gsap.to(p, { opacity: 0, duration: 0.4, onComplete: () => p.remove() })));
    if (line < firstSolve || (line === firstSolve && cursor.frame === 0)) glue();

    const ghostOf = (el: HTMLElement): HTMLElement => {
      const b = boxOf(el);
      const g = el.cloneNode(true) as HTMLElement;
      g.removeAttribute('data-k');
      g.removeAttribute('data-note');
      g.removeAttribute('data-line');
      Object.assign(g.style, { position: 'absolute', left: b.x + 'px', top: b.y + 'px', margin: '0', visibility: 'visible', opacity: '1' } as CSSProperties);
      overlay.appendChild(g);
      return g;
    };
    const flyInto = (srcEl: HTMLElement, target: Box, delay: number) => {
      const g = ghostOf(srcEl);
      const s = boxOf(g);
      track(gsap.to(g, {
        x: target.x + target.w / 2 - (s.x + s.w / 2),
        y: target.y + target.h / 2 - (s.y + s.h / 2),
        scale: 0.7, opacity: 0, duration: move * 0.8, delay, ease: 'power2.inOut',
        onComplete: () => g.remove(),
      }));
    };

    // 1. New working notes, built from flying copies of what they use.
    for (const n of frame.notes ?? []) {
      const el = placeNote(n, line);
      if (!el) continue;
      notes.set(n.id, el);
      const target = boxOf(el);
      const sources = (n.from ?? []).map((s) => sourceEl(s, above)).filter((e): e is HTMLElement => !!e);
      sources.forEach((s) => flyInto(s, target, 0));
      track(gsap.fromTo(el, { opacity: 0, scale: 0.6 }, { opacity: 1, scale: 1, duration: move * 0.5, delay: sources.length > 0 ? move * 0.55 : 0, ease: 'back.out(1.8)' }));
    }

    // 2. Crossings-out, drawn like a pen.
    for (const k of Array.from(state.strikes)) {
      if (prev.strikes.has(k)) continue;
      const l = strikeLine(k);
      if (l) track(gsap.fromTo(l, { strokeDashoffset: 1 }, { strokeDashoffset: 0, duration: 0.4, delay: hold, ease: 'power1.inOut' }));
    }

    // 3. New tokens on the line being built.
    const before = prev.current === line ? prev.visible[line] ?? new Set<string>() : new Set<string>();
    for (const id of Array.from(state.visible[line] ?? [])) {
      if (before.has(id)) continue;
      const el = tokenEl(line, id);
      if (!el) continue;
      const me = boxOf(el);
      const sources = frame.from?.[id];
      const aboveEl = tokenEl(above, id);
      if (!sources && aboveEl) {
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
        const nid = noteSource.slice(5);
        const noteEl = notes.get(nid);
        notes.delete(nid);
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
      sources.forEach((s) => {
        const src = sourceEl(s, above);
        if (src) flyInto(src, me, 0);
      });
      track(gsap.fromTo(el, { opacity: 0, scale: 0.55, transformOrigin: '50% 50%' }, { opacity: 1, scale: 1, duration: move * 0.55, delay: move * 0.55, ease: 'back.out(2)' }));
    }

    // 4. The ring and the tick.
    state.rings.forEach((l) => {
      if (prev.rings.has(l)) return;
      const e = ringEl(l);
      if (e) track(gsap.fromTo(e, { strokeDashoffset: 1 }, { strokeDashoffset: 0, duration: 0.9, ease: 'power2.inOut' }));
    });
    state.ticks.forEach((l) => {
      if (prev.ticks.has(l)) return;
      const t = tickEl(l);
      if (t) track(gsap.fromTo(t, { opacity: 0, scale: 0.3 }, { opacity: 1, scale: 1, duration: 0.5, delay: hold + move * 0.6, ease: 'back.out(2.5)' }));
    });

    settle(true);
    prevRef.current = state;
    return () => tweens.forEach((t) => t.progress(1).kill());
    // One run per move; the board state is derived from the cursor.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cursorKey, fontPx, wrapW, layoutTick]);

  // ── A choice that misses: its working over the numbers it would take, and "≠ its line" ──
  useLayoutEffect(() => {
    const board = boardRef.current;
    const overlay = overlayRef.current;
    if (!board || !overlay || !miss || miss.next.line < 1) return;
    const trap = (miss.ask as ExprAsk).traps?.[miss.choice];
    if (!trap) return;
    const onLine = miss.next.line - 1;
    const origin = board.getBoundingClientRect();
    const els = trap.takes.map((id) => board.querySelector(`[data-k="${onLine}:${id}"]`)).filter((e): e is Element => !!e);
    const gate = board.querySelector(`[data-gate="${miss.next.line}"]`);
    if (els.length !== 3 || !gate) return;
    const boxes = els.map((e) => e.getBoundingClientRect());
    const x1 = Math.min(...boxes.map((b) => b.left)) - origin.left;
    const x2 = Math.max(...boxes.map((b) => b.right)) - origin.left;
    const y1 = Math.min(...boxes.map((b) => b.top)) - origin.top;
    const g = gate.getBoundingClientRect();

    const note = document.createElement('div');
    note.textContent = miss.ask.choices[miss.choice];
    note.setAttribute('aria-hidden', 'true');
    Object.assign(note.style, {
      position: 'absolute', whiteSpace: 'nowrap', fontSize: notePx(fontPx) + 'px', fontWeight: '700', padding: '0.05em 0.3em',
      borderRadius: '0.35em', background: 'var(--color-hint)', color: 'var(--color-hint-ink)',
      border: '1.5px solid color-mix(in srgb, var(--color-retry) 45%, transparent)',
    } as CSSProperties);
    overlay.appendChild(note);
    note.style.left = Math.max(0, (x1 + x2) / 2 - note.offsetWidth / 2) + 'px';
    note.style.top = y1 - note.offsetHeight - 4 + 'px';

    // The line it would make, written where the next line goes, with "≠" in the margin:
    // doing that part first changes what the whole thing is worth.
    const row = board.querySelector(`[data-row="${miss.next.line}"]`);
    const r = row ? row.getBoundingClientRect() : g;
    const neq = document.createElement('div');
    neq.setAttribute('aria-hidden', 'true');
    Object.assign(neq.style, {
      position: 'absolute', left: g.left - origin.left + 'px', top: r.top - origin.top + 'px',
      minHeight: r.height + 'px', display: 'flex', alignItems: 'center', gap: '0.35em',
      maxWidth: Math.max(0, board.clientWidth - (g.left - origin.left)) + 'px',
      color: 'var(--color-retry)', fontWeight: '700',
    } as CSSProperties);
    const sign = document.createElement('span');
    sign.textContent = '≠';
    Object.assign(sign.style, { background: 'var(--color-retry-soft)', borderRadius: '0.3em', padding: '0 0.12em' } as CSSProperties);
    const made = document.createElement('span');
    // On a narrow board the line may wrap, but only after a sign, like the ladder's own lines.
    made.textContent = trap.text.replace(/(?<![+−×÷]) /g, '\u00a0');
    Object.assign(made.style, { color: 'var(--color-ink)', opacity: '0.75', textDecoration: 'underline wavy var(--color-retry)', textUnderlineOffset: '0.18em' } as CSSProperties);
    neq.append(sign, made);
    overlay.appendChild(neq);

    const tl = gsap.timeline();
    if (reducedMotion) {
      tl.set([note, neq], { opacity: 1 });
    } else {
      tl.fromTo(note, { opacity: 0, y: -fontPx * 0.8 }, { opacity: 1, y: 0, duration: 0.5, ease: 'back.out(1.6)' })
        .to(note, { keyframes: { x: [0, -4, 4, -3, 3, 0] }, duration: 0.45 }, 0.55)
        .fromTo(neq, { opacity: 0, y: -fontPx * 0.4 }, { opacity: 1, y: 0, duration: 0.35, ease: 'power2.out' }, 0.5)
        .to(sign, { keyframes: { x: [0, -5, 5, -4, 4, 0] }, duration: 0.5 }, 0.9);
    }
    return () => {
      tl.kill();
      note.remove();
      neq.remove();
    };
  }, [miss, fontPx, wrapW, layoutTick, reducedMotion]);

  const marginOf = (l: number): ReactNode => {
    const kind = kinds[l];
    if (kind === 'start') return null;
    if (kind === 'check') {
      const nth = l - firstCheck;
      if (nth % 2 === 0) {
        // A letter keeps its case and its italic: "x = 2", never "X = 2".
        if (scene.check === 'testNumber' && scene.test) {
          return (
            <span className="font-bold text-success whitespace-nowrap" style={{ fontSize: `max(${NOTE_MIN_PX}px, 0.5em)` }}>
              <i className="font-serif">{scene.test.letter}</i> = {scene.test.value}
            </span>
          );
        }
        return <span className="font-sans font-bold uppercase tracking-wider text-success whitespace-nowrap" style={{ fontSize: 'max(11px, 0.34em)' }}>check</span>;
      }
    }
    return <span>=</span>;
  };

  const tokenView = (t: ExprToken, l: number): ReactNode => {
    const shown = state.visible[l]?.has(t.id) ?? false;
    const lifted = state.lifts.has(l + ':' + t.id);
    const lit = l === state.current && state.focus.has(t.id);
    const style: CSSProperties = {
      transition: 'color 300ms, transform 300ms',
      color: lifted ? INK[state.liftInk] : lit ? INK[state.focusInk] : undefined,
      transform: lifted ? 'scale(1.12)' : undefined,
      display: 'inline-flex',
      alignItems: 'center',
      fontWeight: lifted || lit ? 700 : undefined,
    };
    return (
      <span
        key={t.id}
        data-k={l + ':' + t.id}
        className="inline-flex items-center"
        style={{ visibility: shown ? 'visible' : 'hidden' }}
      >
        <span style={style}>{face(t)}</span>
      </span>
    );
  };

  /**
   * A line in pieces that break only after a sign. The row is indented by CONT_EM and its first
   * piece pulled back, so a line that wraps carries on indented under its start.
   */
  const lineView = (tokens: ExprToken[], l: number): ReactNode =>
    piecesOf(tokens).map((piece, i) => (
      <span key={i} className="inline-flex items-center whitespace-nowrap" style={i === 0 ? { marginLeft: `-${CONT_EM}em` } : undefined}>
        {piece.map((t) => tokenView(t, l))}
      </span>
    ));

  const strip = scene.numberLine;
  const height = strip
    ? size === 'compact' ? 'h-[18rem] sm:h-[22rem]' : 'h-[24rem] sm:h-[28rem]'
    : size === 'compact' ? 'h-[14rem] sm:h-[18rem]' : 'h-[20rem] sm:h-[24rem]';
  return (
    <div
      className={`flex flex-col ${height}`}
      role="img"
      aria-label={strip ? `Working out ${scene.title}, one step at a time, with hops on a number line` : `Working out ${scene.title}, one step at a time`}
    >
      <div ref={stageRef} className="relative min-h-0 flex-1 overflow-hidden">
        <div ref={boardRef} className="relative mx-auto w-max px-2 pt-[1.4em] pb-[2.2em] font-display text-ink" style={{ fontSize: fontPx, ...(wrapW !== null ? { width: wrapW } : {}) }}>
          {scene.given && scene.given.length > 0 && (
            <div className="flex justify-end mb-[0.5em]">
              <span className="rounded-[0.4em] border-2 border-strong bg-strong-soft px-[0.4em] py-[0.05em] font-bold text-strong" style={{ fontSize: `max(${NOTE_MIN_PX}px, 0.55em)` }}>
                {scene.given.map((g, i) => (
                  <span key={g.letter}>{i > 0 ? ', ' : ''}<i className="font-serif">{g.letter}</i> = {g.value}</span>
                ))}
              </span>
            </div>
          )}
          <div className="grid items-center" style={{ gridTemplateColumns: 'max-content minmax(0, max-content)', columnGap: '0.3em', rowGap: `max(1.45em, ${NOTE_MIN_PX * 1.1 + 12}px)` }}>
            {scene.lines.map((line, l) => {
              const reached = l <= state.current;
              const fade = l === state.current ? 1 : l === state.current - 1 ? 0.85 : 0.5;
              const cell: CSSProperties = { visibility: reached ? 'visible' : 'hidden', opacity: reached ? fade : 0, transition: 'opacity 600ms' };
              const check = kinds[l] === 'check';
              return (
                <div key={l} className="contents">
                  <div
                    data-gate={l}
                    className="flex justify-end items-center self-start py-[0.04em] min-w-[0.7em]"
                    style={{ ...cell, color: state.ticks.has(l) ? 'var(--color-success)' : undefined, transition: 'opacity 600ms, color 400ms' }}
                  >
                    {/* As tall as one line of working, so the margin sits beside a wrapped line's first line. */}
                    <span aria-hidden="true" className="invisible inline-block w-0 overflow-hidden">0</span>
                    {marginOf(l)}
                  </div>
                  <div
                    data-row={l}
                    className="flex flex-wrap justify-start rounded-[0.3em] px-[0.3em] py-[0.04em]"
                    style={{
                      ...cell,
                      background: check ? CHECK_TINT : l === state.current ? TINT : 'transparent',
                      paddingLeft: `${0.3 + CONT_EM}em`,
                      // Room for a working note over a number on the continuation line.
                      rowGap: `${NOTE_MIN_PX * 1.1 + 10}px`,
                    }}
                  >
                    {lineView(line.tokens, l)}
                  </div>
                </div>
              );
            })}
          </div>
          <div ref={overlayRef} className="pointer-events-none absolute inset-0" />
          <svg ref={svgRef} className="pointer-events-none absolute inset-0 h-full w-full overflow-visible" aria-hidden="true" />
        </div>
      </div>
      {strip && (
        <div className="shrink-0 border-t border-line px-1 pt-1">
          <NumberStrip
            scene={scene}
            strip={strip}
            cursor={cursor}
            cursorKey={cursorKey}
            animate={animate}
            reducedMotion={reducedMotion}
            miss={miss}
            timing={{ delay: (EXPR_MOVE_MS * 0.3) / 1000, duration: (EXPR_NOTE_HOLD_MS + EXPR_MOVE_MS * 0.2) / 1000 }}
          />
        </div>
      )}
    </div>
  );
}
