'use client';

import { useId, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import gsap from 'gsap';
import type { LivingBoardProps } from '../boardViews';
import { topicFamilyClasses } from '@/data/topicColors';
import { boxRoomOf, onStage } from './stage';
import { factorBoardAt, type FactorBoardState } from '@/lib/living/factors/state';
import { BOARD_W, factorLayout, middleSlots, type Ellipse, type FactorLayout, type Pt } from '@/lib/living/factors/layout';
import { lineSource, type FactorAsk, type FactorMiss, type FactorScene, type Region, type Side } from '@/lib/living/factors/types';
import { isDigitScene, isRowsScene, type FactorBoardScene } from '@/lib/living/factors/digitTypes';
import { isSieveScene, isStripScene } from '@/lib/living/factors/divTypes';
import DigitBoard from './DigitBoard';
import DivBoard from './DivBoard';
import RowsBoard from './RowsBoard';

/**
 * The factor tree and Venn board (Living Maths).
 *
 * Everything has its place from the start (factorLayout), so nothing on the board
 * ever shifts: each animation is one journey to where a thing belongs.
 *   - A split: the two children grow out of their parent on short branches; a prime
 *     gets a ring in its number's colour (indigo for the first number, teal for the second).
 *   - A prime line: copies of the leaves fly down into "56 = 2 × 2 × 2 × 7".
 *   - The Venn: two circles are drawn; a shared prime is a copy from each line meeting
 *     in the middle (a two-coloured chip); the rest fly to their own side.
 *   - The answer: copies of the chips fly into "2 × 2 × 2", then "= 8" appears; the
 *     result is ringed. A check builds a small working note ("2 × 3") from the chips,
 *     holds it, then drops it in as one number, and ticks the line.
 * What flies is only the number, never a copy of the whole node or chip.
 * A camera keeps the move in view, with what the move needs beside it: both prime lines
 * while the Venn fills, the Venn while the answer and the checks are written (they share
 * lines under it, so on a phone all of it fits). Earlier stages fade a little. Only
 * transform and opacity are animated. With reduced motion, each move simply appears in place, and a
 * working note stays on show above the number it made.
 *
 * Everything is placed in board units (factorLayout, BOARD_W wide) and the board is scaled as a
 * whole to its box, so moves land in the right place at any size. On the lesson stage (the board
 * sizing contract, src/components/living/LivingScene.tsx) the board fills the box: it is as wide
 * as the box allows and tall enough to show what each move needs (lay.fit), up to STAGE_MAX_SCALE,
 * on graph paper with the comparing family's colours, and the row being written is marked with
 * the mint highlighter. In a column (phones, the practice sheet) it is drawn at phone size as before.
 * The trees, the Venn and the rows under it stay one picture: side by side they would have to be
 * drawn smaller than this in every stage box (about 630px wide from 1180px), so the camera keeps
 * stepping down the one column instead.
 */

/** How long one move takes, and how long a working note is held before it drops in. */
export const MOVE_MS = 850;
export const NOTE_HOLD_MS = 1400;

const INK: Record<Side, string> = { 0: 'var(--color-action)', 1: 'var(--color-strong)' };
const TINT: Record<Side, string> = {
  0: 'color-mix(in srgb, var(--color-action) 10%, var(--color-card))',
  1: 'var(--color-strong-soft)',
};
const BOTH_FILL = 'linear-gradient(90deg, color-mix(in srgb, var(--color-action) 16%, var(--color-card)) 50%, var(--color-strong-soft) 50%)';
/** The tree board's largest scale on the stage. */
const STAGE_MAX_SCALE = 2.4;
const COMPARING = topicFamilyClasses('comparing');

const PRIME_D = 30;
const COMPOSITE_W = 46;
const NODE_H = 26;
const CHIP_D = 26;

interface Box { x: number; y: number; w: number; h: number }

function regionInk(region: Region): string {
  return region === 'left' ? INK[0] : region === 'right' ? INK[1] : 'var(--color-ink)';
}

/** The factor tree board draws five kinds of scene: trees and a Venn (HCF, LCM), a digit test, prime rows, the multiples strip or the sieve. */
export default function FactorBoard(props: LivingBoardProps<FactorBoardScene>) {
  const { scene } = props;
  if (isStripScene(scene) || isSieveScene(scene)) return <DivBoard {...props} scene={scene} />;
  if (isDigitScene(scene)) return <DigitBoard {...props} scene={scene} />;
  if (isRowsScene(scene)) return <RowsBoard {...props} scene={scene} />;
  return <TreeBoard {...props} scene={scene} />;
}

function TreeBoard({ scene, cursor, cursorKey, animate, reducedMotion, miss, size = 'tall' }: LivingBoardProps<FactorScene>) {
  const uid = useId().replace(/:/g, '');
  const stageRef = useRef<HTMLDivElement>(null);
  const camRef = useRef<HTMLDivElement>(null);
  const overlayRef = useRef<HTMLDivElement>(null);
  const prevRef = useRef<FactorBoardState | null>(null);
  const lastKeyRef = useRef<number | null>(null);
  const notesRef = useRef<Map<string, HTMLElement>>(new Map());
  const [scale, setScale] = useState(1);
  const [stageW, setStageW] = useState(BOARD_W);
  const [stage, setStage] = useState(false);
  const fitRef = useRef<(() => void) | null>(null);
  const stageOnRef = useRef(false);
  const boxWRef = useRef(0);

  const lay = useMemo(() => factorLayout(scene), [scene]);
  const state = useMemo(() => factorBoardAt(scene, cursor), [scene, cursor]);
  const nodes = useMemo(() => new Map(scene.nodes.map((n) => [n.id, n])), [scene]);

  // ── Fit the board to the screen: its width, and the height the Venn's end needs ──
  // (a wide phone's board is wider but no taller, so going by width alone would cut the
  // circle labels off while the answer and the checks are written).
  useLayoutEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    const fit = () => {
      const w = stage.clientWidth;
      const h = stage.clientHeight;
      const room = boxRoomOf(stage);
      const big = onStage(room, size, stageOnRef.current && room.boardW === boxWRef.current);
      stageOnRef.current = big;
      boxWRef.current = room.boardW;
      setStage(big);
      setStageW(w);
      // On the stage: as wide as the box allows and tall enough for what a move needs.
      // At phone size: as it always was.
      setScale(big
        ? Math.max(0.6, Math.min(STAGE_MAX_SCALE, (w - 16) / BOARD_W, h > 0 ? h / lay.fit : Infinity))
        : Math.min(1.3, Math.max(0.6, Math.min((w - 8) / BOARD_W, h > 0 ? h / lay.fit : Infinity))));
    };
    fitRef.current = fit;
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(stage);
    return () => ro.disconnect();
  }, [lay.fit, size]);
  // The box may change --board-h without changing the board's size: look again after every render.
  useLayoutEffect(() => { fitRef.current?.(); });

  // ── Moves ─────────────────────────────────────────────────────────────────
  useLayoutEffect(() => {
    const stage = stageRef.current;
    const cam = camRef.current;
    const overlay = overlayRef.current;
    if (!stage || !cam || !overlay) return;

    const boxOf = (el: Element): Box => {
      // The scale is read off the camera itself, so a transform on a parent (a page
      // entrance, say) doesn't throw the measurement out.
      const o = cam.getBoundingClientRect();
      const k = o.width / BOARD_W || scale;
      const r = el.getBoundingClientRect();
      return { x: (r.left - o.left) / k, y: (r.top - o.top) / k, w: r.width / k, h: r.height / k };
    };
    const byKey = (k: string) => cam.querySelector<HTMLElement>(`[data-k="${k}"]`);
    const notes = notesRef.current;
    const prev = prevRef.current ?? (cursor.line === 0 && cursor.frame === 0 ? factorBoardAt(scene, { line: 0, frame: -1 }) : null);
    const fresh = lastKeyRef.current !== cursorKey;
    lastKeyRef.current = cursorKey;
    const frame = scene.lines[cursor.line]?.frames[cursor.frame];
    const forward = animate && fresh && prev !== null && !reducedMotion && frame !== undefined;
    const move = MOVE_MS / 1000;
    const tweens: gsap.core.Animation[] = [];
    const track = <T extends gsap.core.Animation>(t: T) => { tweens.push(t); return t; };

    // The camera, in board units (the camera sits inside the scaled board, so stage pixels
    // are divided by the scale): the first view of this move that fits the stage, centred;
    // when none fits, the bottom of the last one (the newest row) stays in view.
    const stageH = stage.clientHeight / scale;
    const target = Math.round(Math.max(Math.min(0, stageH - lay.height - 4), Math.min(0, cameraY(viewsOf(scene, lay, cursor), stageH, Object.values(lay.rows)))));
    const from = Number(cam.dataset.camY ?? target);
    cam.dataset.camY = String(target);
    gsap.set(cam, { y: from });
    if (forward && from !== target) track(gsap.to(cam, { y: target, duration: 0.7, ease: 'power2.inOut' }));
    else gsap.set(cam, { y: target });

    /** A working note above the token it will become. */
    const placeNote = (id: string, text: string, line: number, at: string): HTMLElement | null => {
      const anchor = byKey(`L${line}:${at}`);
      if (!anchor) return null;
      const el = document.createElement('div');
      el.textContent = text;
      el.setAttribute('aria-hidden', 'true');
      Object.assign(el.style, {
        position: 'absolute', whiteSpace: 'nowrap', fontSize: '14px', fontWeight: '700', lineHeight: '1.2',
        padding: '1px 7px', borderRadius: '8px', color: 'var(--color-ink)',
        background: 'color-mix(in srgb, var(--color-action) 8%, var(--color-card))',
        border: '1.5px solid color-mix(in srgb, var(--color-action) 35%, transparent)',
      } as CSSProperties);
      overlay.appendChild(el);
      const a = boxOf(anchor);
      el.style.left = a.x + a.w / 2 - el.offsetWidth / 2 + 'px';
      el.style.top = a.y - el.offsetHeight - 2 + 'px';
      el.dataset.note = id;
      return el;
    };

    const sourceEl = (s: string): HTMLElement | null | undefined => {
      if (s.startsWith('note:')) return notes.get(s.slice(5));
      if (s.startsWith('n:') || s.startsWith('c:')) return byKey(s);
      const at = lineSource(s);
      return at ? byKey(`L${at.line}:${at.id}`) : null;
    };

    if (!forward) {
      overlay.innerHTML = '';
      notes.clear();
      state.notes.forEach(({ line, note }, id) => {
        const el = placeNote(id, note.text, line, note.at);
        if (el) notes.set(id, el);
      });
      if (reducedMotion && frame) {
        // Nothing flies, so keep this move's working ("2 × 3") on show above the number it made.
        for (const n of frame.notes ?? []) if (!state.notes.has(n.id)) placeNote(n.id, n.text, cursor.line, n.at);
      }
      prevRef.current = state;
      return () => tweens.forEach((t) => t.kill());
    }

    /** What flies: just the number, in its own colour and size, over the middle of where it starts. */
    const ghostOf = (el: HTMLElement): HTMLElement => {
      const b = boxOf(el);
      const cs = getComputedStyle(el);
      const g = document.createElement('div');
      g.textContent = (el.textContent ?? '').trim();
      g.setAttribute('aria-hidden', 'true');
      Object.assign(g.style, {
        position: 'absolute', whiteSpace: 'nowrap', lineHeight: '1', fontVariantNumeric: 'tabular-nums',
        fontSize: cs.fontSize, fontWeight: '800', color: cs.color,
        textShadow: '0 0 3px var(--color-card), 0 0 3px var(--color-card)',
      } as CSSProperties);
      overlay.appendChild(g);
      g.style.left = b.x + b.w / 2 - g.offsetWidth / 2 + 'px';
      g.style.top = b.y + b.h / 2 - g.offsetHeight / 2 + 'px';
      return g;
    };
    const fly = (src: HTMLElement, to: Box, delay: number, fade: boolean) => {
      const g = ghostOf(src);
      const s = boxOf(g);
      track(gsap.to(g, {
        x: to.x + to.w / 2 - (s.x + s.w / 2), y: to.y + to.h / 2 - (s.y + s.h / 2),
        opacity: fade ? 0.25 : 1, duration: move * 0.8, delay, ease: 'power2.inOut',
        onComplete: () => g.remove(),
      }));
    };
    const pop = (el: Element, delay: number) =>
      track(gsap.fromTo(el, { opacity: 0, scale: 0.5 }, { opacity: 1, scale: 1, duration: move * 0.5, delay, ease: 'back.out(2)' }));

    // 1. Splits: the children grow out of their parent; branches are drawn; primes get rings.
    (frame.grow ?? []).forEach((id, i) => {
      const el = byKey('n:' + id);
      if (!el) return;
      const n = nodes.get(id);
      const parent = n?.parent ? lay.nodes[n.parent] : undefined;
      const me = lay.nodes[id];
      if (parent && me) {
        track(gsap.fromTo(el, { x: parent.x - me.x, y: parent.y - me.y, scale: 0.4, opacity: 0 },
          { x: 0, y: 0, scale: 1, opacity: 1, duration: move * 0.9, delay: i * 0.06, ease: 'power3.out' }));
        const branch = cam.querySelector<SVGLineElement>(`[data-branch="${id}"]`);
        if (branch) track(gsap.fromTo(branch, { strokeDashoffset: 1 }, { strokeDashoffset: 0, duration: move * 0.6, ease: 'power2.out' }));
      } else {
        pop(el, i * 0.12);
      }
    });
    (frame.ring ?? []).forEach((id) => {
      const ring = cam.querySelector<HTMLElement>(`[data-ring="${id}"]`);
      if (ring) track(gsap.fromTo(ring, { opacity: 0, scale: 1.6 }, { opacity: 1, scale: 1, duration: 0.5, delay: frame.grow?.includes(id) ? move * 0.75 : 0.1, ease: 'power2.out' }));
    });

    // 2. The circles are drawn.
    if (frame.circles) {
      cam.querySelectorAll<SVGEllipseElement>('[data-circle]').forEach((e, i) =>
        track(gsap.fromTo(e, { strokeDashoffset: 1 }, { strokeDashoffset: 0, duration: 0.8, delay: i * 0.25, ease: 'power1.inOut' })));
      cam.querySelectorAll<HTMLElement>('[data-circle-label]').forEach((e, i) => pop(e, 0.3 + i * 0.25));
    }

    // 3. Chips land: copies fly in from the prime lines (a shared prime: one from each line).
    (frame.place ?? []).forEach((id, i) => {
      const chip = scene.chips.find((c) => c.id === id);
      const el = byKey('c:' + id);
      if (!chip || !el) return;
      const to = boxOf(el);
      chip.from.forEach((s) => {
        const src = sourceEl(s);
        if (src) fly(src, to, i * 0.08, false);
      });
      pop(el, move * 0.75 + i * 0.08);
    });

    // 4. Working notes, built from copies of the chips they use.
    for (const n of frame.notes ?? []) {
      const el = placeNote(n.id, n.text, cursor.line, n.at);
      if (!el) continue;
      notes.set(n.id, el);
      const to = boxOf(el);
      n.from.forEach((s) => {
        const src = sourceEl(s);
        if (src) fly(src, to, 0, true);
      });
      pop(el, move * 0.6);
    }

    // 5. New tokens on the row being written.
    const line = cursor.line;
    const before = prev.visible.get(line) ?? new Set<string>();
    const holding = (frame.notes ?? []).length > 0 ? NOTE_HOLD_MS / 1000 : 0;
    Array.from(state.visible.get(line) ?? []).forEach((id) => {
      if (before.has(id)) return;
      const el = byKey(`L${line}:${id}`);
      if (!el) return;
      const sources = frame.from?.[id] ?? [];
      const me = boxOf(el);
      if (sources.length === 0) {
        track(gsap.fromTo(el, { opacity: 0 }, { opacity: 1, duration: move * 0.5, delay: move * 0.45 + holding }));
        return;
      }
      const noteSource = sources.find((s) => s.startsWith('note:'));
      if (noteSource) {
        const noteEl = notes.get(noteSource.slice(5));
        notes.delete(noteSource.slice(5));
        if (noteEl) {
          const nb = boxOf(noteEl);
          track(gsap.to(noteEl, {
            x: me.x + me.w / 2 - (nb.x + nb.w / 2), y: me.y + me.h / 2 - (nb.y + nb.h / 2),
            scale: 1.3, opacity: 0, duration: move * 0.7, delay: holding + move * 0.3, ease: 'power2.in',
            onComplete: () => noteEl.remove(),
          }));
        }
        pop(el, holding + move * 0.8);
        return;
      }
      // Same-line sources (the factors making "= 8") stay put and light up; others fly.
      sources.forEach((s) => {
        const at = lineSource(s);
        const src = sourceEl(s);
        if (!src) return;
        if (at && at.line === line) track(gsap.fromTo(src, { scale: 1 }, { scale: 1.18, duration: 0.25, yoyo: true, repeat: 1 }));
        else fly(src, me, 0, true);
      });
      pop(el, move * 0.6);
    });

    // 6. The answer ring and the check's tick.
    if (frame.ringRow) {
      const r = cam.querySelector<HTMLElement>(`[data-row-ring="${line}"]`);
      if (r) track(gsap.fromTo(r, { opacity: 0, scale: 1.4 }, { opacity: 1, scale: 1, duration: 0.7, delay: move * 0.7, ease: 'power2.out' }));
    }
    if (frame.tick) {
      const t = cam.querySelector<HTMLElement>(`[data-tick="${line}"]`);
      if (t) pop(t, holding + move * 1.1);
    }

    prevRef.current = state;
    return () => tweens.forEach((t) => t.progress(1).kill());
    // One run per move; the board state is derived from the cursor.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cursorKey, scale, stage]);

  // ── A choice that doesn't work, played out ────────────────────────────────
  useLayoutEffect(() => {
    const overlay = overlayRef.current;
    if (!overlay || !miss) return;
    const shown: FactorMiss | undefined = (miss.ask as FactorAsk).shows?.[miss.choice];
    if (!shown) return;
    const made: HTMLElement[] = [];
    const add = (style: CSSProperties, text = '') => {
      const el = document.createElement('div');
      el.textContent = text;
      el.setAttribute('aria-hidden', 'true');
      Object.assign(el.style, { position: 'absolute', ...style } as CSSProperties);
      overlay.appendChild(el);
      made.push(el);
      return el;
    };
    const tl = gsap.timeline();
    const label = (at: Pt, text: string) => {
      const el = add({
        top: at.y - 11 + 'px', whiteSpace: 'nowrap', fontSize: '15px', fontWeight: '800', padding: '0 8px', lineHeight: '22px',
        borderRadius: '8px', color: 'var(--color-retry)', background: 'var(--color-retry-soft)',
      }, text);
      el.style.left = Math.max(2, Math.min(BOARD_W - el.offsetWidth - 2, at.x - el.offsetWidth / 2)) + 'px';
      return el;
    };
    const dashedChip = (at: Pt, value: number) => add({
      left: at.x - CHIP_D / 2 + 'px', top: at.y - CHIP_D / 2 + 'px', width: CHIP_D + 'px', height: CHIP_D + 'px', borderRadius: '999px',
      display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '13px', fontWeight: '800',
      color: 'var(--color-ink)', background: 'var(--color-card)', border: '2px dashed var(--color-retry)',
    }, String(value));
    if (shown.kind === 'overlapExtra') {
      // With the middle still empty, show every copy of the prime that choice puts there;
      // otherwise the one extra copy, beside what is already there.
      const placedMiddle = scene.chips.filter((c) => c.region === 'both' && state.placed.has(c.id)).length;
      const k = scene.chips.filter((c) => c.region === 'both' && c.value === shown.prime).length + 1;
      const spots = placedMiddle === 0 && k <= 4 ? middleSlots(k, lay.venn.left.cy) : [lay.venn.spare];
      const chips = spots.map((p) => dashedChip(p, shown.prime));
      const tag = label(lay.venn.notes[shown.circle], `${shown.makes} ≠ ${scene.numbers[shown.circle]}`);
      if (reducedMotion) tl.set([...chips, tag], { opacity: 1 });
      else {
        tl.fromTo(chips, { opacity: 0, scale: 0.4 }, { opacity: 1, scale: 1, duration: 0.45, stagger: 0.08, ease: 'back.out(2)' })
          .fromTo(tag, { opacity: 0, y: 6 }, { opacity: 1, y: 0, duration: 0.35 }, 0.5)
          .to(tag, { keyframes: { x: [0, -5, 5, -4, 4, 0] }, duration: 0.5 }, 0.9);
      }
    } else {
      const m = lay.venn.middle;
      const ring = add({
        left: m.cx - m.rx + 'px', top: m.cy - m.ry + 'px', width: m.rx * 2 + 'px', height: m.ry * 2 + 'px',
        borderRadius: '50%', border: '3px dashed var(--color-retry)',
      });
      // Over each circle's own number, so the tags stay in view with the Venn and clear of the ring.
      const tags = ([0, 1] as Side[]).map((s) => label(lay.venn.labels[s], `${scene.numbers[s]} doesn't fit`));
      if (reducedMotion) tl.set([ring, ...tags], { opacity: 1 });
      else {
        tl.fromTo(ring, { opacity: 0, scale: 1.8 }, { opacity: 1, scale: 1, duration: 0.5, ease: 'power2.out' })
          .fromTo(tags, { opacity: 0 }, { opacity: 1, duration: 0.3 }, 0.45)
          .to(tags, { keyframes: { x: [0, -5, 5, -4, 4, 0] }, duration: 0.5 }, 0.8);
      }
    }
    return () => {
      tl.kill();
      made.forEach((el) => el.remove());
    };
    // Drawn over the board as it stands when the choice is made.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [miss, lay, scene, reducedMotion, scale, stage]);

  // ── Drawing ───────────────────────────────────────────────────────────────
  const lit = (k: string) => state.lifts.has(k);
  const treeFade = state.current >= 4 ? 0.25 : 1;
  const primeFade = state.current >= 6 ? 0.6 : 1;
  const rowFade = (l: number) => (l >= state.current - 1 ? 1 : 0.7);
  const { left, right } = lay.venn;
  const ell = (e: Ellipse) => ({ cx: e.cx, cy: e.cy, rx: e.rx, ry: e.ry });
  const vennOn = state.circles;
  const sideOf = (s: Side) => (s === 0 ? left : right);
  const labelFor = (l: number) => scene.lines[l];
  // At phone size the board takes the box's height (--board-h), so a taller box shows more.
  const phoneH = `var(--board-h, ${size === 'compact' ? '14rem' : '20rem'})`;
  /** On the stage: the row being written, marked with the mint highlighter. */
  const writing = (l: number) => stage && l === state.current && (state.visible.get(l)?.size ?? 0) > 0;

  return (
    <div
      ref={stageRef}
      className={stage ? `relative overflow-hidden bg-paper ${COMPARING.scope}` : 'relative overflow-hidden'}
      style={stage ? { width: '100%', height: 'var(--board-h)' } : { height: phoneH }}
      data-board-fit={stage ? 'stage' : undefined}
      data-layout={stage ? 'stage' : undefined}
      role="img"
      aria-label={`Factor trees and a Venn diagram for ${scene.numbers[0]} and ${scene.numbers[1]}`}
    >
      <div
        className="absolute top-0"
        style={{ width: BOARD_W, height: lay.height, left: Math.max(0, (stageW - BOARD_W * scale) / 2), transform: `scale(${scale})`, transformOrigin: '0 0' }}
      >
        <div ref={camRef} className="relative font-display text-ink" style={{ width: BOARD_W, height: lay.height }}>
          <svg className="pointer-events-none absolute inset-0 overflow-visible" width={BOARD_W} height={lay.height} aria-hidden="true">
            <defs>
              <clipPath id={`${uid}-r`}><ellipse {...ell(right)} /></clipPath>
              <mask id={`${uid}-noR`}><rect width={BOARD_W} height={lay.height} fill="white" /><ellipse {...ell(right)} fill="black" /></mask>
              <mask id={`${uid}-noL`}><rect width={BOARD_W} height={lay.height} fill="white" /><ellipse {...ell(left)} fill="black" /></mask>
            </defs>
            {/* Branches */}
            <g style={{ opacity: treeFade, transition: 'opacity 600ms' }}>
              {scene.nodes.map((n) => {
                if (!n.parent) return null;
                const a = lay.nodes[n.parent];
                const b = lay.nodes[n.id];
                if (!a || !b) return null;
                const len = Math.hypot(b.x - a.x, b.y - a.y);
                const k1 = 14 / len;
                const k2 = (n.prime ? PRIME_D / 2 + 1 : NODE_H / 2 + 1) / len;
                return (
                  <line
                    key={n.id}
                    data-branch={n.id}
                    x1={a.x + (b.x - a.x) * k1} y1={a.y + (b.y - a.y) * k1}
                    x2={b.x - (b.x - a.x) * k2} y2={b.y - (b.y - a.y) * k2}
                    stroke={stage ? 'var(--t-deep)' : 'var(--color-ink-muted)'} strokeWidth={2} strokeLinecap="round"
                    pathLength={1} strokeDasharray="1"
                    style={{ visibility: state.grown.has(n.id) ? 'visible' : 'hidden' }}
                  />
                );
              })}
            </g>
            {/* The Venn: lit regions under the circles */}
            <g style={{ visibility: vennOn ? 'visible' : 'hidden' }}>
              <ellipse {...ell(left)} fill={TINT[0]} mask={`url(#${uid}-noR)`} style={{ opacity: lit('region:left') ? 1 : 0, transition: 'opacity 300ms' }} />
              <ellipse {...ell(right)} fill={TINT[1]} mask={`url(#${uid}-noL)`} style={{ opacity: lit('region:right') ? 1 : 0, transition: 'opacity 300ms' }} />
              <ellipse {...ell(left)} fill="var(--color-hint)" clipPath={`url(#${uid}-r)`} style={{ opacity: lit('region:both') ? 0.9 : 0, transition: 'opacity 300ms' }} />
              {([0, 1] as Side[]).map((s) => (
                <ellipse key={s} data-circle={s} {...ell(sideOf(s))} fill="none" stroke={INK[s]} strokeWidth={2.5} pathLength={1} strokeDasharray="1" />
              ))}
            </g>
          </svg>

          {/* Tree nodes */}
          <div style={{ opacity: treeFade, transition: 'opacity 600ms' }}>
            {scene.nodes.map((n) => {
              const p = lay.nodes[n.id];
              if (!p) return null;
              const w = n.prime ? PRIME_D : COMPOSITE_W;
              const h = n.prime ? PRIME_D : NODE_H;
              const on = lit('n:' + n.id);
              return (
                <div
                  key={n.id}
                  data-k={'n:' + n.id}
                  className="absolute flex items-center justify-center font-bold"
                  style={{
                    left: p.x - w / 2, top: p.y - h / 2, width: w, height: h, fontSize: n.value > 999 ? 13 : 15,
                    visibility: state.grown.has(n.id) ? 'visible' : 'hidden',
                    color: n.prime ? INK[n.of] : 'var(--color-ink)',
                    borderRadius: 999,
                    background: n.prime ? 'var(--color-card)' : stage ? 'var(--t-wash)' : 'var(--color-soft)',
                    boxShadow: !n.prime && stage ? 'inset 0 0 0 1.5px var(--t-deep)' : undefined,
                    scale: on ? '1.12' : undefined,
                  }}
                >
                  {n.prime && (
                    <span
                      data-ring={n.id}
                      aria-hidden="true"
                      className="absolute inset-0 rounded-full"
                      style={{ border: `2.5px solid ${INK[n.of]}`, background: TINT[n.of], visibility: state.ringed.has(n.id) ? 'visible' : 'hidden' }}
                    />
                  )}
                  <span className="relative tabular-nums">{n.value}</span>
                </div>
              );
            })}
          </div>

          {/* Venn labels and chips */}
          {([0, 1] as Side[]).map((s) => (
            <div
              key={s}
              data-circle-label={s}
              className="absolute -translate-x-1/2 text-[15px] font-extrabold tabular-nums"
              style={{ left: lay.venn.labels[s].x, top: lay.venn.labels[s].y - 10, color: INK[s], visibility: vennOn ? 'visible' : 'hidden' }}
            >
              {scene.numbers[s]}
            </div>
          ))}
          {scene.chips.map((c) => {
            const p = lay.chips[c.id];
            if (!p) return null;
            const on = lit('c:' + c.id);
            return (
              <div
                key={c.id}
                data-k={'c:' + c.id}
                className="absolute flex items-center justify-center rounded-full text-[13px] font-extrabold tabular-nums"
                style={{
                  left: p.x - CHIP_D / 2, top: p.y - CHIP_D / 2, width: CHIP_D, height: CHIP_D,
                  visibility: state.placed.has(c.id) ? 'visible' : 'hidden',
                  color: regionInk(c.region),
                  background: c.region === 'both' ? BOTH_FILL : c.region === 'left' ? TINT[0] : TINT[1],
                  border: `2px solid ${c.region === 'both' ? 'var(--color-ink-muted)' : regionInk(c.region)}`,
                  scale: on ? '1.15' : undefined,
                }}
              >
                {c.value}
              </div>
            );
          })}

          {/* Written rows: prime lines, the answer, the result, the checks */}
          {scene.lines.map((line, l) => {
            if (!line.tokens || lay.rows[l] === undefined) return null;
            const reached = l <= state.current;
            const visible = state.visible.get(l);
            const side = line.kind === 'primes' ? line.of : undefined;
            const fade = line.kind === 'primes' ? primeFade : rowFade(l);
            return (
              <div
                key={l}
                className="absolute flex items-center justify-center"
                style={{ top: lay.rows[l] - 18, left: (lay.rowX[l] ?? BOARD_W / 2) - BOARD_W / 2, width: BOARD_W, height: 36, opacity: reached ? fade : 0, transition: 'opacity 600ms' }}
              >
                <div className="relative flex items-center gap-[0.28em] text-[19px] font-bold tabular-nums">
                  {line.tokens.map((t) => {
                    const shown = visible?.has(t.id) ?? false;
                    const on = lit(`L${l}:${t.id}`);
                    const color = side !== undefined && t.role === 'num' && t.id !== 'n' ? INK[side]
                      : labelFor(l).kind === 'result' && t.role === 'num' ? 'var(--color-success)' : undefined;
                    return (
                      <span
                        key={t.id}
                        data-k={`L${l}:${t.id}`}
                        className={`inline-block ${t.role === 'label' ? 'text-[16px] font-extrabold' : ''}`}
                        style={{
                          visibility: shown ? 'visible' : 'hidden', color, scale: on ? '1.15' : undefined, transition: 'scale 300ms',
                          // On the stage the tokens written so far on the row being written sit on the
                          // mint highlighter (padding into the gaps, so the band is unbroken).
                          ...(stage ? { padding: '0 0.14em', margin: '0 -0.14em', background: writing(l) && shown ? 'var(--color-hl-mint)' : undefined } : {}),
                        }}
                      >
                        {t.text}
                      </span>
                    );
                  })}
                  {line.kind === 'result' && (
                    <span
                      data-row-ring={l}
                      aria-hidden="true"
                      className="pointer-events-none absolute -inset-x-4 -inset-y-1.5 rounded-[50%]"
                      style={{ border: '3px solid var(--color-success)', visibility: state.ringRows.has(l) ? 'visible' : 'hidden' }}
                    />
                  )}
                  {line.kind === 'check' && (
                    <span
                      data-tick={l}
                      aria-hidden="true"
                      className="absolute -right-7 font-extrabold"
                      style={{ color: 'var(--color-success)', visibility: state.ticks.has(l) ? 'visible' : 'hidden' }}
                    >
                      ✓
                    </span>
                  )}
                </div>
              </div>
            );
          })}

          <div ref={overlayRef} className="pointer-events-none absolute inset-0" aria-hidden="true" />
        </div>
      </div>
    </div>
  );
}

type View = { focus: number } | { top: number; bottom: number };

/**
 * What the camera should show for a move, best first: a growing tree's newest split; a
 * prime line with its tree; the Venn with both prime lines (its chips fly from them), else
 * with the second; a row under the Venn with the whole Venn, else with its chips.
 */
function viewsOf(scene: FactorScene, lay: FactorLayout, cursor: { line: number; frame: number }): View[] {
  const line = scene.lines[cursor.line];
  const frame = line?.frames[cursor.frame];
  if (!line) return [{ focus: 0 }];
  if (line.kind === 'tree') {
    const ys = (frame?.grow ?? []).map((id) => lay.nodes[id]?.y).filter((y): y is number => y !== undefined);
    if (ys.length > 0) return [{ focus: Math.max(...ys) - 20 }];
    const ringed = (frame?.ring ?? []).map((id) => lay.nodes[id]?.y).filter((y): y is number => y !== undefined);
    if (ringed.length > 0) return [{ focus: ringed[0] }];
    return [{ focus: lay.lineY[0] ?? 0 }];
  }
  const row = lay.rows[cursor.line];
  if (line.kind === 'primes' && row !== undefined) return [{ top: 0, bottom: row + 22 }];
  const { left, labels } = lay.venn;
  if (line.kind === 'venn') {
    const bottom = left.cy + left.ry + 4;
    return [{ top: (lay.rows[1] ?? 0) - 16, bottom }, { top: (lay.rows[3] ?? 0) - 16, bottom }];
  }
  if (row === undefined) return [{ focus: lay.lineY[cursor.line] ?? 0 }];
  return [
    { top: labels[0].y - 12, bottom: row + 16 },
    { top: left.cy - left.ry + 10, bottom: row + 16 },
  ];
}

/** The camera's offset for the first view that fits the stage (centred), else the last one's bottom. */
function cameraY(views: View[], stageH: number, rows: number[]): number {
  for (const v of views) {
    if ('focus' in v) return stageH * 0.48 - v.focus;
    const h = v.bottom - v.top;
    if (h <= stageH) {
      // Centred, but a written row is not cut in half at the top edge: hidden if the view
      // still fits whole below it, else shown whole if the view's bottom stays in.
      let top = v.top - (stageH - h) / 2;
      for (const y of rows) {
        const [a, b] = [y - 14, y + 14];
        if (!(top > a + 1 && top < b - 1)) continue;
        if (b <= v.top + 1 && v.bottom <= b + stageH) top = b;
        else if (v.bottom <= a + stageH) top = a;
      }
      return -top;
    }
  }
  const last = views[views.length - 1];
  return 'focus' in last ? stageH * 0.48 - last.focus : stageH - last.bottom;
}
