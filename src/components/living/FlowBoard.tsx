'use client';

import { useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import gsap from 'gsap';
import { signShown } from '@/lib/living/equation';
import { boardAt, earlierSource, splitSides, type BoardState, type Cursor, type FlowScene, type Ink, type Note } from '@/lib/living/flow';
import type { Token } from '@/lib/living/types';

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
const MIN_PX = 15;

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

  const state = useMemo(() => boardAt(scene, cursor), [scene, cursor]);

  // ── Fit the whole solution's width to the screen, once and on resize ──────
  useLayoutEffect(() => {
    const stage = stageRef.current;
    const board = boardRef.current;
    if (!stage || !board) return;
    const fit = () => {
      board.style.fontSize = BASE_PX + 'px';
      const natural = board.scrollWidth;
      const avail = stage.clientWidth - 16;
      const px = Math.max(MIN_PX, Math.min(BASE_PX, Math.floor((BASE_PX * avail) / Math.max(1, natural))));
      board.style.fontSize = px + 'px';
      setFontPx(px);
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(stage);
    return () => ro.disconnect();
  }, [scene]);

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
        Object.assign(el.style, { width: z.w + 'px', textAlign: 'center', fontSize: '0.72em' });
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
        fontSize: note.place === 'slot' ? '0.74em' : '0.64em',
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

    // The camera: keep the line being worked on a little below the middle.
    const row = zoneEl(state.current, 'left');
    if (row) {
      const rb = boxOf(row);
      const stageH = stage.clientHeight;
      const boardH = board.offsetHeight;
      const target = Math.max(Math.min(0, stageH - boardH - 8), Math.min(0, stageH * 0.55 - (rb.y + rb.h / 2)));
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
      prevRef.current = state;
      return () => tweens.forEach((t) => t.kill());
    }

    const frame = scene.lines[cursor.line].frames[cursor.frame];
    const line = cursor.line;
    const above = line - 1;
    const hold = holdsNote(frame.notes, frame.from) ? NOTE_HOLD_MS / 1000 : 0;

    /** A copy of an element, left where it is, ready to fly. */
    const ghostOf = (el: HTMLElement): HTMLElement => {
      const b = boxOf(el);
      const g = el.cloneNode(true) as HTMLElement;
      g.removeAttribute('data-k');
      g.removeAttribute('data-note');
      g.removeAttribute('data-line');
      Object.assign(g.style, {
        position: 'absolute', left: b.x + 'px', top: b.y + 'px', margin: '0', visibility: 'visible', opacity: '1',
      } as CSSProperties);
      overlay.appendChild(g);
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
    prevRef.current = state;
    return () => tweens.forEach((t) => t.progress(1).kill());
    // One run per move; the board state is derived from the cursor.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cursorKey, fontPx]);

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
      return (
        <span key={t.id} data-k={l + ':' + t.id} className="inline-flex items-center" style={{ visibility: shown ? 'visible' : 'hidden' }}>
          <span style={style}>{inner}</span>
        </span>
      );
    });

  return (
    <div ref={stageRef} className={`relative overflow-hidden ${size === 'compact' ? 'h-[14rem] sm:h-[18rem]' : 'h-[20rem] sm:h-[24rem]'}`}>
      <div ref={boardRef} className="relative mx-auto w-max px-2 pt-3 pb-[2.2em] font-display text-ink" style={{ fontSize: fontPx }}>
        <div className="grid items-center" style={{ gridTemplateColumns: 'max-content max-content max-content', columnGap: '0.25em', rowGap: '1.75em' }}>
          <div className="text-center text-[0.36em] font-sans font-bold uppercase tracking-wider text-action">Left side</div>
          <div />
          <div className="text-center text-[0.36em] font-sans font-bold uppercase tracking-wider text-strong">Right side</div>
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
  );
}
