'use client';

/**
 * The place-value board (Living Maths, board 'place'): a chart of labelled columns
 * where every digit sits in a cell, and the working moves on that one grid.
 *   - A digit's value drops in under it: the digit flies down, zeros fill the places after it.
 *   - × 10 and ÷ 10: every digit flies one column left or right into a new row; the
 *     point stays still.
 *   - Column sums: digits flow down into the answer row; a carry is written over the
 *     next column; a borrow crosses out the lender and writes its new digit above it,
 *     with a small counters close-up the first time (one counter bursting into ten).
 *   - Short division: the divisor shares each place in turn; what is left over is written
 *     small over the next place down, as a borrow is.
 *   - Options side by side: a Sum column on the right takes each option's digit sum (its
 *     digits fly into it), and an option that cannot be the one is crossed out.
 *   - Arranging digits: they wait in a tray under the chart and fly up into their columns.
 * Rows are laid out from the start (src/lib/living/place/layout.ts), so nothing shifts:
 * every animation is one journey from where something was to where it belongs. Only
 * transform and opacity are animated. With reduced motion, each move simply appears.
 *
 * Two layouts (the board sizing contract, src/components/living/LivingScene.tsx):
 *   - a box narrower than 560 px (a phone, the practice sheet, the developer gallery):
 *     drawn as it always was, at its `size`.
 *   - the wide lesson stage: the board fills the box (`--board-h` high) on graph
 *     paper, digits up to 60 px, column names in full words where they fit, the topic's
 *     colour on the chart, and what each move wrote marked with the mint highlighter.
 *     The stage rules lay it out in design pixels and it is drawn k times bigger
 *     (./stageFit.ts), so every piece lands where the rules put it, at any size and
 *     after a resize.
 */

import { forwardRef, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type RefObject } from 'react';
import gsap from 'gsap';
import type { LivingBoardProps } from '../boardViews';
import { expandShow, placeBoardAt, type PlaceAsk, type PlaceBoardState, type PlaceScene } from '@/lib/living/place/types';
import { placeLayout } from '@/lib/living/place/layout';
import { peekingRows, placeCamera, placeExtras, zoomOnRight, type ZoomBox } from '@/lib/living/place/stage';
import { formatDec, parseDec, periodOf, placeName, placeShort, worthText } from '@/lib/living/place/num';
import { estimate, fitSize, scaleCamera, scaleLayout, scaleRect, scaleZoom, sentence, stageFit, PHONE_HEAD_H, type Measure } from './stageFit';

const MOVE = 0.85;
/** From this box width the board is drawn at stage size (BoardBox's TALL_FROM). */
const STAGE_FROM = 560;
/** Type a child reads on the phone board (column names, carries): never under 20 px. */
const PHONE_TYPE = 20;
/** One line of the phone header. */
const PHONE_ROW_H = 24;
/** The mint highlighter blob behind what a move wrote (as `.hl.mint` in globals.css). */
const BLOB = '38% 62% 55% 45% / 60% 45% 55% 40%';

function partText(v: string): string {
  const d = parseDec(v);
  return d ? formatDec(d) : v;
}

/** Text widths in the board's own font, once the page can measure (an estimate until then). */
function useMeasure(ref: RefObject<HTMLElement>, weight: number): Measure {
  const [measure, setMeasure] = useState<Measure>(() => estimate);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    let live = true;
    const make = () => {
      if (!live) return;
      const ctx = document.createElement('canvas').getContext('2d');
      if (!ctx) return;
      const family = getComputedStyle(el).fontFamily;
      const cache = new Map<string, number>();
      setMeasure(() => (text: string, px: number) => {
        const key = px + '|' + text;
        const hit = cache.get(key);
        if (hit !== undefined) return hit;
        ctx.font = `${weight} ${px}px ${family}`;
        const w = Math.ceil(ctx.measureText(text).width) + 2;
        cache.set(key, w);
        return w;
      });
    };
    make();
    document.fonts?.ready.then(make).catch(() => undefined);
    return () => { live = false; };
  }, [ref, weight]);
  return measure;
}

export default function PlaceBoard({ scene, cursor, cursorKey, animate, reducedMotion, miss, size = 'tall' }: LivingBoardProps<PlaceScene>) {
  const stageRef = useRef<HTMLDivElement>(null);
  const headRef = useRef<HTMLDivElement>(null);
  const rowsRef = useRef<HTMLDivElement>(null);
  const zoomRef = useRef<HTMLDivElement>(null);
  const missRef = useRef<HTMLDivElement>(null);
  const prevRef = useRef<PlaceBoardState | null>(null);
  const lastKeyRef = useRef<number | null>(null);
  const camRef = useRef<number>(0);
  const [stageW, setStageW] = useState(366);
  const [stageH, setStageH] = useState(240);
  // The stage layout: a box at least this wide (the lesson stage from a tablet up). The
  // practice sheet and the developer gallery are narrower, and keep the phone board.
  const onStage = stageW >= STAGE_FROM;
  const measure = useMeasure(headRef, 800);

  // ── Fit to the stage (design pixels; k real pixels to one) ──
  const fit = useMemo(() => stageFit(scene, stageW, stageH, onStage), [scene, stageW, stageH, onStage]);
  const K = fit.k;
  const avail = fit.avail;

  const state = useMemo(() => placeBoardAt(scene, cursor), [scene, cursor]);
  // On a phone the header holds two lines of 20 px type (period names over column names).
  const Ld = useMemo(() => {
    const lay = placeLayout(scene, avail, fit.maxCell);
    // Room for two lines of 20 px words (period names over column names), at any size.
    return { ...lay, headerH: Math.max(lay.headerH, Math.ceil(PHONE_HEAD_H / (onStage ? fit.k : 1))) };
  }, [scene, avail, fit.maxCell, fit.k, onStage]);
  const L = useMemo(() => scaleLayout(Ld, K), [Ld, K]);
  const rows = useMemo(() => new Map(scene.rows.map((r) => [r.id, r])), [scene]);
  const places = useMemo(() => {
    const out: number[] = [];
    for (let p = scene.columns.high; p >= scene.columns.low; p--) out.push(p);
    return out;
  }, [scene]);

  useLayoutEffect(() => {
    const stage = stageRef.current;
    if (!stage) return undefined;
    const measureStage = () => {
      setStageW(stage.clientWidth);
      setStageH(stage.clientHeight);
    };
    measureStage();
    const ro = new ResizeObserver(measureStage);
    ro.observe(stage);
    return () => ro.disconnect();
  }, []);

  /** The camera: keep the row being worked on in view (the expanded form when it shows). */
  // A board shorter than the stage sits in the middle of it (always at the same height
  // through the lesson, so nothing jumps), with the stage rules working in that band.
  const dropD = useMemo(() => {
    if (!onStage) return 0;
    const expands = scene.lines.some((ln) => ln.frames.some((f) => f.expand));
    const tallest = Ld.headerH + Ld.rowsH + (expands ? Math.round(Ld.cw * 1.9) : 0) + 4;
    return Math.max(0, Math.min((fit.stageH - tallest) / 2, fit.stageH * 0.22));
  }, [onStage, scene, Ld, fit.stageH]);
  const bandH = fit.stageH - 2 * dropD;
  const baseCamera = useMemo(() => placeCamera(scene, state, cursor, Ld, bandH), [scene, state, cursor, Ld, bandH]);
  const shiftD = Math.max(0, (avail - Ld.width) / 2);
  const leftD = shiftD + 4 / K;
  // The counters close-up and the badge go where they cover nothing showing (the rows may
  // scroll a little further for that move, keeping the line's rows in view).
  const extras = useMemo(
    () => placeExtras(scene, state, cursor, Ld, baseCamera, { left: leftD, stageW: fit.stageW, stageH: bandH }, !!state.zoom && zoomOnRight(Ld, state.zoom.high, avail)),
    [scene, state, cursor, Ld, baseCamera, leftD, fit.stageW, bandH, avail],
  );
  /** Rows the window's edge would cut to a sliver: hidden, so nothing peeks in. */
  const peek = useMemo(() => peekingRows(scene, state, Ld, extras.camera), [scene, state, Ld, extras.camera]);
  const camera = scaleCamera(extras.camera, K);
  const { contentH } = camera;
  const camTarget = camera.cam;
  const zoomBox = extras.zoom ? scaleZoom(extras.zoom, K) : null;
  const badgeBox = extras.badge ? scaleRect(extras.badge, K) : null;

  /** What this move writes: marked with the mint highlighter on the stage. */
  const frameNow = cursorFrame(scene, cursor);
  const fresh = useMemo(() => {
    const cells = new Set<string>();
    const marks = new Set<string>();
    if (!onStage || !frameNow) return { cells, marks };
    for (const id of frameNow.show ?? []) for (const key of expandShow(scene, id)) if (!key.includes(':')) cells.add(key);
    for (const m of frameNow.marks ?? []) marks.add(m.id);
    return { cells, marks };
  }, [onStage, frameNow, scene]);

  // ── Moves ──
  useLayoutEffect(() => {
    const box = rowsRef.current;
    if (!box) return undefined;
    const prev = prevRef.current ?? (cursor.line === 0 && cursor.frame === 0 ? placeBoardAt(scene, { line: 0, frame: -1 }) : null);
    const isNew = lastKeyRef.current !== cursorKey;
    lastKeyRef.current = cursorKey;
    const frame = cursorFrame(scene, cursor);
    const forward = animate && isNew && prev !== null && !reducedMotion && frame !== undefined;
    const tweens: gsap.core.Animation[] = [];
    const track = <T extends gsap.core.Animation>(t: T) => { tweens.push(t); return t; };

    // Camera.
    const from = camRef.current;
    camRef.current = camTarget;
    if (forward && isNew && from !== camTarget) track(gsap.fromTo(box, { y: from }, { y: camTarget, duration: 0.7, ease: 'power2.inOut' }));
    else gsap.set(box, { y: camTarget });

    if (!forward || !prev || !frame) {
      prevRef.current = state;
      return () => tweens.forEach((t) => t.progress(1).kill());
    }

    const el = (sel: string) => box.querySelector<HTMLElement>(sel);
    const cellEl = (id: string) => el(`[data-cell="${CSS.escape(id)}"]`);
    const markEl = (id: string) => el(`[data-mark-id="${CSS.escape(id)}"]`);

    // 1. Marks: written like a pen.
    for (const mk of frame.marks ?? []) {
      const m = markEl(mk.id);
      if (m) track(gsap.fromTo(m, { opacity: 0, scale: 0.3, y: -6 * K }, { opacity: 1, scale: 1, y: 0, duration: 0.45, delay: 0.15, ease: 'back.out(2)' }));
    }
    // 2. Crossings-out.
    for (const s of frame.strike ?? []) {
      const line = el(`[data-strike="${CSS.escape(s)}"]`);
      if (line) track(gsap.fromTo(line, { scaleX: 0 }, { scaleX: 1, duration: 0.35, ease: 'power1.inOut', transformOrigin: '0% 50%' }));
    }
    // Options crossed out: a line drawn across the row.
    for (const r of frame.out ?? []) {
      const line = el(`[data-out="${CSS.escape(r)}"]`);
      if (line) track(gsap.fromTo(line, { scaleX: 0 }, { scaleX: 1, duration: 0.4, ease: 'power1.inOut', transformOrigin: '0% 50%' }));
    }
    // A digit sum: the row's digits fly into the Sum column and the total lands there.
    if (frame.tally) {
      const target = el(`[data-tally="${CSS.escape(frame.tally.row)}"]`);
      if (target) {
        (frame.light?.cells ?? []).forEach((id, i) => {
          const src = cellEl(id);
          if (!src) return;
          const ghost = src.cloneNode(true) as HTMLElement;
          ghost.removeAttribute('data-cell');
          box.appendChild(ghost);
          const dx = target.offsetLeft + target.offsetWidth / 2 - (src.offsetLeft + src.offsetWidth / 2);
          const dy = target.offsetTop + target.offsetHeight / 2 - (src.offsetTop + src.offsetHeight / 2);
          track(gsap.fromTo(ghost, { x: 0, y: 0, opacity: 1 }, {
            x: dx, y: dy, opacity: 0, scale: 0.6, duration: MOVE, delay: 0.12 * i, ease: 'power2.inOut', onComplete: () => ghost.remove(),
          }));
        });
        const n = frame.light?.cells?.length ?? 0;
        track(gsap.fromTo(target, { opacity: 0, scale: 0.6 }, { opacity: 1, scale: 1, duration: 0.4, delay: MOVE * 0.7 + 0.12 * n, ease: 'back.out(2)' }));
      }
    }
    // 3. New cells: fly from where they came from, or drop in.
    const shownNow = Array.from(state.visible).filter((k) => !prev.visible.has(k) && !k.includes(':'));
    shownNow.forEach((id, i) => {
      const target = cellEl(id);
      if (!target) return;
      const sources = frame.from?.[id] ?? [];
      const srcEls = sources
        .map((s) => (s.startsWith('mark:') ? markEl(s.slice(5)) : cellEl(s)))
        .filter((e): e is HTMLElement => !!e);
      if (srcEls.length > 0) {
        const single = srcEls.length === 1;
        srcEls.forEach((src) => {
          const ghost = src.cloneNode(true) as HTMLElement;
          ghost.removeAttribute('data-cell');
          ghost.removeAttribute('data-mark-id');
          ghost.style.opacity = '1';
          box.appendChild(ghost);
          const dx = target.offsetLeft + target.offsetWidth / 2 - (src.offsetLeft + src.offsetWidth / 2);
          const dy = target.offsetTop + target.offsetHeight / 2 - (src.offsetTop + src.offsetHeight / 2);
          track(gsap.fromTo(ghost, { x: 0, y: 0 }, {
            x: dx, y: dy, opacity: single ? 1 : 0, scale: single ? 1 : 0.7,
            duration: MOVE, ease: 'power2.inOut', onComplete: () => ghost.remove(),
          }));
        });
        track(gsap.fromTo(target, { opacity: 0 }, { opacity: 1, duration: single ? 0.05 : 0.35, delay: single ? MOVE - 0.05 : MOVE * 0.75 }));
      } else {
        track(gsap.fromTo(target, { opacity: 0, y: -L.ch * 0.45 }, { opacity: 1, y: 0, duration: 0.5, delay: 0.05 * i + (shownNow.length > 1 ? 0.3 : 0), ease: 'back.out(1.6)' }));
      }
    });
    // The mint highlighter goes on once what it marks has landed.
    const blobs = box.querySelectorAll<HTMLElement>('[data-mint]');
    if (blobs.length > 0) track(gsap.fromTo(blobs, { opacity: 0 }, { opacity: 1, duration: 0.3, delay: MOVE }));
    // 4. Decorations: signs and answer lines.
    Array.from(state.visible).filter((k) => !prev.visible.has(k) && k.includes(':')).forEach((k) => {
      const d = el(`[data-deco="${CSS.escape(k)}"]`);
      if (d) track(gsap.fromTo(d, { opacity: 0, scaleX: k.startsWith('rule:') ? 0.2 : 1 }, { opacity: 1, scaleX: 1, duration: 0.4, transformOrigin: '0% 50%' }));
    });
    // 5. Ring, tick, the expanded form, the badge.
    Array.from(state.rings).filter((r) => !prev.rings.has(r)).forEach((r) => {
      const d = el(`[data-ring="${CSS.escape(r)}"]`);
      if (d) track(gsap.fromTo(d, { opacity: 0, scale: 1.15 }, { opacity: 1, scale: 1, duration: 0.6, ease: 'power2.out' }));
    });
    Array.from(state.ticks).filter((r) => !prev.ticks.has(r)).forEach((r) => {
      const d = el(`[data-tick="${CSS.escape(r)}"]`);
      if (d) track(gsap.fromTo(d, { opacity: 0, scale: 0.3 }, { opacity: 1, scale: 1, duration: 0.5, ease: 'back.out(2.5)' }));
    });
    if (frame.expand) {
      const parts = box.querySelectorAll<HTMLElement>('[data-part]');
      track(gsap.fromTo(parts, { opacity: 0, y: -10 * K }, { opacity: 1, y: 0, duration: 0.4, stagger: 0.12 }));
    }
    const badge = stageRef.current?.querySelector<HTMLElement>('[data-badge]');
    if (badge && frame.badge) track(gsap.fromTo(badge, { opacity: 0, y: -6 * K }, { opacity: 1, y: 0, duration: 0.4, delay: 0.5 }));
    // 6. The counters close-up: one counter bursts into ten, or ten join into one.
    const zoom = zoomRef.current;
    if (zoom && frame.zoom) {
      const big = zoom.querySelector<HTMLElement>('[data-big]');
      const smalls = zoom.querySelectorAll<HTMLElement>('[data-small]');
      if (frame.zoom.kind === 'borrow' && big) {
        track(gsap.timeline()
          .fromTo(zoom, { opacity: 0, scale: 0.85 }, { opacity: 1, scale: 1, duration: 0.3 })
          .fromTo(big, { opacity: 1, scale: 1 }, { scale: 1.25, duration: 0.25 })
          .to(big, { opacity: 0.25, scale: 0.8, duration: 0.25 })
          .fromTo(smalls, { opacity: 0, x: -40 * K, scale: 0.4 }, { opacity: 1, x: 0, scale: 1, duration: 0.45, stagger: 0.04, ease: 'back.out(1.6)' }, '<'));
      } else if (big) {
        track(gsap.timeline()
          .fromTo(zoom, { opacity: 0, scale: 0.85 }, { opacity: 1, scale: 1, duration: 0.3 })
          .fromTo(smalls, { opacity: 1, x: 0 }, { opacity: 0.2, x: -40 * K, scale: 0.4, duration: 0.45, stagger: 0.04, ease: 'power2.in' })
          .fromTo(big, { opacity: 0, scale: 0.4 }, { opacity: 1, scale: 1, duration: 0.35, ease: 'back.out(2)' }));
      }
    }
    prevRef.current = state;
    return () => tweens.forEach((t) => t.progress(1).kill());
    // One run per move (and again at a new size, to put the camera right); everything
    // else is derived from the cursor.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cursorKey, L.cw]);

  // ── A choice that misses: show what it would do ──
  const missNote = miss ? (miss.ask as PlaceAsk).miss?.[miss.choice] : undefined;
  useLayoutEffect(() => {
    const note = missRef.current;
    if (!note || !missNote) return undefined;
    if (reducedMotion) {
      gsap.set(note, { opacity: 1 });
      return undefined;
    }
    const tl = gsap.timeline()
      .fromTo(note, { opacity: 0, y: -8 }, { opacity: 1, y: 0, duration: 0.4, ease: 'back.out(1.6)' })
      .to(note, { keyframes: { x: [0, -5, 5, -4, 4, 0] }, duration: 0.5 }, 0.5);
    return () => { tl.kill(); };
  }, [missNote, miss?.key, reducedMotion]);

  // ── Drawing ──
  const lit = state.light.places;
  const { cw, ch, lane } = L;
  const font = Math.round(cw * 0.66);
  // Carries and borrows are numbers a child reads: 20 px or more on a phone.
  const smallFont = onStage ? Math.max(11, Math.round(cw * 0.4)) : Math.max(PHONE_TYPE, Math.round(cw * 0.4));
  const gridLeft = L.x(scene.columns.high);
  const gridRight = L.x(scene.columns.low) + cw;
  const periods: Array<{ name: string; from: number; to: number }> = [];
  for (const p of places) {
    const name = periodOf(p);
    const last = periods[periods.length - 1];
    if (last && last.name === name) last.to = p;
    else periods.push({ name, from: p, to: p });
  }
  const tickRow = (rowId: string) => {
    const r = rows.get(rowId);
    if (!r) return 0;
    return L.x(Math.min(...r.cells.map((c) => c.place))) + cw + L.sumW + 4 * K;
  };
  const lineW = Math.max(2.5, Math.round(2.5 * K * 2) / 2);
  const sumX = L.x(scene.columns.low) + cw;

  // Column names. A phone keeps its short names (TTh, Th, H, T, O; t, h). On the stage the
  // full words show when every column's word fits its column at a readable size, else the
  // short names; either way the full word is the heading's title.
  const head = useMemo(() => {
    const periodPx = onStage ? Math.max(PHONE_TYPE, Math.round(cw * 0.24)) : Math.max(9, Math.round(cw * 0.27));
    const periodSize = new Map<string, number>();
    for (const g of periods) {
      const room = L.x(g.to) + cw - L.x(g.from) - 4;
      // On the stage a period's name never goes below 20 px: one that is wider than its
      // columns (Thousands over one column) spills into the band's margin instead.
      periodSize.set(g.name, onStage ? fitSize(g.name, periodPx, PHONE_TYPE, room, measure) ?? PHONE_TYPE : fitSize(g.name.toUpperCase(), periodPx, 8, room, measure) ?? 8);
    }
    const placePx = onStage ? Math.max(PHONE_TYPE, Math.round(cw * 0.3)) : Math.round(cw * 0.36);
    let full = onStage;
    let fullPx = Math.min(placePx, 26);
    if (onStage) {
      for (const p of places) {
        const s = fitSize(sentence(placeName(p)), fullPx, PHONE_TYPE, cw - 6, measure);
        if (s === null) { full = false; break; }
        fullPx = Math.min(fullPx, s);
      }
    }
    return { periodSize, full, fullPx, placePx };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [onStage, cw, measure, scene]);

  // The phone header: every column's name (or, once turned, its worth) at 20 px. A name a
  // little wider than its column may spill over while its neighbours leave room; one that
  // would touch the name before it goes up a line, where the period names are, and a period
  // name shows only where it fits whole and nothing has gone up into its place.
  const phoneHead = useMemo(() => {
    const labels: Array<{ p: number; text: string; w: number; px: number; upper: boolean }> = [];
    const centre = (p: number) => L.x(p) + cw / 2;
    let lastLow: { c: number; w: number } | null = null;
    let lastUp: { c: number; w: number } | null = null;
    const clear = (c: number, w: number, o: { c: number; w: number } | null) => !o || Math.abs(c - o.c) >= (w + o.w) / 2 + 4;
    for (const p of places) {
      // On the stage the full names (or short ones) at the heading's size; a worth at 20 px or more.
      const worth = state.worth.has(p);
      const text = worth ? worthText(p) : onStage && head.full ? sentence(placeName(p)) : placeShort(p);
      let px = !onStage ? PHONE_TYPE : worth ? head.placePx : head.full ? head.fullPx : head.placePx;
      let w = measure(text, px);
      const c = centre(p);
      let upper = false;
      if (!clear(c, w, lastLow)) {
        if (clear(c, w, lastUp)) upper = true;
        else {
          // No room on either line (very long worths side by side): the smallest size that fits.
          px = fitSize(text, px, 12, Math.max(8, 2 * (c - (lastLow ? lastLow.c + lastLow.w / 2 : 0)) - 8), measure) ?? 12;
          w = measure(text, px);
        }
      }
      if (upper) lastUp = { c, w };
      else lastLow = { c, w };
      labels.push({ p, text, w, px, upper });
    }
    const shown = periods.filter((g) => {
      const x0 = L.x(g.from);
      const x1 = L.x(g.to) + cw;
      if (!onStage && measure(g.name, PHONE_TYPE) > x1 - x0 - 2) return false;
      return !labels.some((h) => h.upper && centre(h.p) + h.w / 2 > x0 && centre(h.p) - h.w / 2 < x1);
    });
    return { labels, periods: shown };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [onStage, cw, measure, scene, state.worth, head]);

  const missText = missNote ? missNote.text : '';
  const missPx = onStage ? Math.min(30, Math.max(17, Math.round(14 * K))) : 14;
  const missW = Math.min(L.width, measure(missText, missPx) + 24 * K);

  return (
    <div
      ref={stageRef}
      data-board-fit="stage"
      className={`relative w-full overflow-hidden select-none font-display text-ink ${onStage ? 'bg-paper' : ''}`}
      style={{ width: '100%', height: `var(--board-h, ${onStage ? '24rem' : size === 'compact' ? '15rem' : '21rem'})` }}
      role="img"
      aria-label={`Place value chart: ${scene.title}`}
    >
      <div className="absolute inset-x-0" style={{ top: dropD * K, height: bandH * K }}>
      <div className="absolute top-0 bottom-0" style={{ left: leftD * K, width: L.width }}>
        {/* Column tints for the lit columns (under everything). */}
        {places.filter((p) => lit.has(p)).map((p) => (
          <div
            key={'tint' + p}
            aria-hidden="true"
            className="absolute top-0 bottom-0 rounded-md"
            style={{
              left: L.x(p), width: cw, transition: 'opacity 300ms',
              background: onStage ? 'rgb(var(--color-topic-number-rgb) / 0.2)' : 'color-mix(in srgb, var(--color-action) 11%, transparent)',
            }}
          />
        ))}
        {/* Header: periods, then places (or what one in the column is worth). */}
        {onStage ? (
          <div
            ref={headRef}
            className="absolute left-0 right-0 top-0 z-10 border-b-2 border-ink bg-topic-number-wash font-sans"
            style={{ height: L.headerH }}
            aria-hidden="true"
          >
            {phoneHead.periods.map((g) => {
              const x0 = L.x(g.from);
              const span = L.x(g.to) + cw - x0;
              const px = head.periodSize.get(g.name) ?? 13;
              const w = measure(g.name, px);
              const left = Math.max(2, Math.min(L.width - w - 2, x0 + span / 2 - w / 2));
              return (
                <div key={g.name}>
                  <div
                    className="absolute whitespace-nowrap font-bold text-topic-number-deep"
                    style={{ left, width: w, top: Math.round(L.headerH * 0.06), fontSize: px, lineHeight: 1.25, textAlign: 'center' }}
                  >
                    {g.name}
                  </div>
                  <div
                    className="absolute border-b-2 border-topic-number"
                    style={{ left: x0 + span * 0.12, width: span * 0.76, top: Math.round(L.headerH * 0.06) + px * 1.25 }}
                  />
                </div>
              );
            })}
            {phoneHead.labels.map((h) => (
              <div
                key={'h' + h.p}
                title={sentence(placeName(h.p))}
                className={`absolute whitespace-nowrap text-center font-extrabold ${lit.has(h.p) ? 'text-topic-number-deep' : 'text-ink'}`}
                style={{
                  left: L.x(h.p) + cw / 2 - h.w / 2, width: h.w, fontSize: h.px, lineHeight: 1.15, transition: 'color 300ms',
                  ...(h.upper ? { top: Math.round(L.headerH * 0.06) } : { bottom: Math.round(L.headerH * 0.08) }),
                }}
              >
                {h.text}
              </div>
            ))}
            {scene.sumColumn && (
              <div
                className="absolute whitespace-nowrap text-center font-extrabold text-topic-number-deep"
                style={{ left: sumX, width: L.sumW, bottom: Math.round(L.headerH * 0.08), fontSize: head.full ? head.fullPx : head.placePx, lineHeight: 1.15 }}
              >
                Sum
              </div>
            )}
          </div>
        ) : (
          <div ref={headRef} className="absolute left-0 right-0 top-0 z-10 bg-canvas/95 font-sans" style={{ height: L.headerH }} aria-hidden="true">
            {phoneHead.periods.map((g) => (
              <div
                key={g.name}
                className="absolute whitespace-nowrap text-center font-sans font-bold text-ink-muted border-b border-line"
                style={{ left: L.x(g.from), width: L.x(g.to) + cw - L.x(g.from), top: 2, fontSize: PHONE_TYPE, lineHeight: 1.15 }}
              >
                {g.name}
              </div>
            ))}
            {phoneHead.labels.map((h) => (
              <div
                key={'h' + h.p}
                title={sentence(placeName(h.p))}
                className={`absolute whitespace-nowrap text-center font-sans font-extrabold ${lit.has(h.p) ? 'text-action' : 'text-ink-muted'}`}
                style={{ left: L.x(h.p) + cw / 2 - h.w / 2, width: h.w, top: h.upper ? 2 : PHONE_ROW_H + 2, fontSize: h.px, lineHeight: 1.15, transition: 'color 300ms' }}
              >
                {h.text}
              </div>
            ))}
            {scene.sumColumn && (
              <div
                className="absolute whitespace-nowrap text-center font-sans font-extrabold text-ink-muted"
                style={{ left: sumX, width: L.sumW, top: PHONE_ROW_H + 2, fontSize: PHONE_TYPE, lineHeight: 1.15 }}
              >
                Sum
              </div>
            )}
          </div>
        )}
        {/* The rows (moved by the camera). */}
        <div className="absolute left-0 right-0 overflow-hidden" style={{ top: L.headerH, bottom: 0 }}>
          <div ref={rowsRef} className="absolute left-0 top-0" style={{ width: L.width, height: contentH }}>
            {/* The mint highlighter under what this move wrote. */}
            {onStage && scene.rows.map((r) => {
              if (peek.has(r.id)) return null;
              const y = L.rowY.get(r.id) ?? 0;
              return r.cells.filter((c) => fresh.cells.has(c.id) && state.visible.has(c.id)).map((c) => (
                <div
                  key={'mint' + c.id}
                  data-mint=""
                  aria-hidden="true"
                  className="absolute bg-hl-mint"
                  style={{ left: L.x(c.place) + cw * 0.1, top: y + ch * 0.18, width: cw * 0.8, height: ch * 0.74, borderRadius: BLOB }}
                />
              ));
            })}
            {onStage && Array.from(state.marks.values()).filter((mk) => fresh.marks.has(mk.id) && !peek.has(mk.row)).map((mk) => (
              <div
                key={'mint' + mk.id}
                data-mint=""
                aria-hidden="true"
                className="absolute bg-hl-mint"
                style={{ left: L.x(mk.place) + cw * 0.22, top: (L.rowY.get(mk.row) ?? 0) - lane * 0.95, width: cw * 0.56, height: lane * 0.9, borderRadius: BLOB }}
              />
            ))}
            {scene.rows.map((r) => {
              const y = L.rowY.get(r.id) ?? 0;
              const anyShown = r.cells.some((c) => state.visible.has(c.id));
              const hasPoint = r.cells.some((c) => c.place < 0);
              const done = state.focusRow !== r.id && r.block < (rows.get(state.focusRow ?? '')?.block ?? 0);
              const dot = Math.max(5, Math.round(5 * K));
              return (
                <div key={r.id} style={{ opacity: peek.has(r.id) ? 0 : state.outs.has(r.id) ? 0.45 : done ? 0.5 : 1, transition: 'opacity 600ms' }}>
                  {r.op && state.visible.has('op:' + r.id) && (
                    <div data-deco={'op:' + r.id} className="absolute flex items-center justify-center font-bold text-ink" style={{ left: 0, top: y, width: L.gutter, height: ch, fontSize: font * 0.85 }}>
                      {r.op}
                    </div>
                  )}
                  {r.rule && state.visible.has('rule:' + r.id) && (
                    <div data-deco={'rule:' + r.id} aria-hidden="true" className="absolute rounded-full bg-ink" style={{ left: gridLeft - 2 * K, width: gridRight - gridLeft + 4 * K, top: y - Math.round(lane * 0.25), height: lineW }} />
                  )}
                  {hasPoint && anyShown && L.pointX !== null && (
                    <div aria-hidden="true" className="absolute rounded-full bg-ink" style={{ left: L.pointX - dot / 2, top: y + ch * 0.72, width: dot, height: dot }} />
                  )}
                  {r.cells.filter((c) => state.visible.has(c.id)).map((c) => {
                    const isLit = state.light.cells.has(c.id);
                    const struck = state.strikes.has(c.id);
                    const style: CSSProperties = {
                      left: L.x(c.place), top: y, width: cw, height: ch, fontSize: font,
                      color: struck ? 'var(--color-ink-muted)' : isLit ? (onStage ? 'var(--color-topic-number-deep)' : 'var(--color-action)') : undefined,
                      transform: isLit ? 'scale(1.12)' : undefined,
                      transition: 'color 300ms, transform 300ms',
                    };
                    return (
                      <div key={c.id} data-cell={c.id} className="absolute flex items-center justify-center font-bold tabular-nums" style={style}>
                        {c.digit}
                        {struck && (
                          <div data-strike={c.id} aria-hidden="true" className="absolute bg-ink" style={{ left: '18%', right: '18%', top: '50%', height: lineW, transform: 'rotate(-28deg)', borderRadius: 2 }} />
                        )}
                      </div>
                    );
                  })}
                  {state.rings.has(r.id) && (() => {
                    const ps = r.cells.map((c) => c.place);
                    const x1 = L.x(Math.max(...ps)) - 3 * K;
                    const x2 = L.x(Math.min(...ps)) + cw + 3 * K;
                    return <div data-ring={r.id} aria-hidden="true" className="absolute rounded-[999px] border-success" style={{ left: x1, top: y - 2 * K, width: x2 - x1, height: ch + 4 * K, borderWidth: Math.max(3, Math.round(3 * K)) }} />;
                  })()}
                  {state.ticks.has(r.id) && (
                    <div data-tick={r.id} aria-hidden="true" className="absolute flex items-center font-extrabold text-success" style={{ left: tickRow(r.id), top: y, height: ch, fontSize: font }}>
                      ✓
                    </div>
                  )}
                  {state.tallies.has(r.id) && (
                    <div data-tally={r.id} className="absolute flex items-center justify-center font-bold tabular-nums text-topic-number-deep" style={{ left: sumX, top: y, width: L.sumW, height: ch, fontSize: font }}>
                      {state.tallies.get(r.id)}
                    </div>
                  )}
                  {state.outs.has(r.id) && (() => {
                    const ps = r.cells.map((c) => c.place);
                    const x1 = L.x(Math.max(...ps)) - 2 * K;
                    const x2 = L.x(Math.min(...ps)) + cw + 2 * K;
                    return <div data-out={r.id} aria-hidden="true" className="absolute rounded-full bg-ink" style={{ left: x1, width: x2 - x1, top: y + ch / 2 - lineW / 2, height: lineW }} />;
                  })()}
                </div>
              );
            })}
            {/* Marks: carries and borrows, in the lane above their row. */}
            {Array.from(state.marks.values()).filter((mk) => !peek.has(mk.row)).map((mk) => {
              const y = (L.rowY.get(mk.row) ?? 0) - lane;
              return (
                <div
                  key={mk.id}
                  data-mark-id={mk.id}
                  className={`absolute flex items-end justify-center font-extrabold ${mk.kind === 'carry' ? 'text-strong' : 'text-action'}`}
                  style={{ left: L.x(mk.place), top: y, width: cw, height: lane, fontSize: smallFont, lineHeight: 1 }}
                >
                  {mk.text}
                </div>
              );
            })}
            {/* The tray: digits waiting to be placed (dim once used). */}
            {scene.tray && L.trayH > 0 && scene.tray.map((d, i) => {
              const n = scene.tray?.length ?? 0;
              const step = Math.min(cw * 1.1, (L.width - 8 * K) / Math.max(1, n));
              const left = Math.max(0, (gridLeft + gridRight) / 2 - (step * n) / 2) + i * step + (step - cw * 0.9) / 2;
              const used = state.trayUsed.has(i);
              return (
                <div
                  key={'tray' + i}
                  data-cell={'tray:' + i}
                  className="absolute flex items-center justify-center rounded-xl border-2 border-line bg-card font-bold tabular-nums text-ink"
                  style={{ left, top: L.trayY, width: cw * 0.9, height: L.trayH, fontSize: font, opacity: used ? 0.3 : 1, transition: 'opacity 400ms' }}
                >
                  {d}
                </div>
              );
            })}
            {/* The expanded form, under the grid. */}
            {state.expand && (
              <div className="absolute left-0 flex flex-wrap items-center font-bold" style={{ top: L.rowsH + 4 * K, width: L.width, fontSize: Math.max(13, Math.round(cw * 0.46)), columnGap: 4 * K, rowGap: 2 * K }}>
                <span data-part="" className="text-ink">{state.expand.lead}</span>
                {state.expand.parts.map((p, i) => (
                  <span key={i} data-part="" className="flex items-center" style={{ gap: 4 * K }}>
                    {i > 0 && <span className="text-ink-muted">+</span>}
                    <span className={state.expand?.lit === i ? 'rounded-full border-2 border-success px-1.5 text-success' : 'text-ink'}>{partText(p)}</span>
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>
        {/* What a choice that misses would do: a note over the column. */}
        {missNote && (() => {
          const y = L.headerH + (L.rowY.get(missNote.row) ?? 0) + camTarget - lane * 1.6;
          const left = Math.max(0, Math.min(L.width - (onStage ? missW : 150), L.x(missNote.place) - 40 * K));
          return (
            <div
              ref={missRef}
              key={miss?.key}
              className="absolute z-20 whitespace-nowrap rounded-lg border-2 border-retry bg-retry-soft px-2 py-0.5 font-sans font-bold text-retry"
              style={{ left, top: Math.max(L.headerH, y), fontSize: missPx }}
            >
              {missNote.text}
            </div>
          );
        })()}
      </div>
      {/* The badge: regrouping keeps the number's value. */}
      {state.badge && badgeBox && (
        <div
          data-badge=""
          className="absolute z-30 flex items-center justify-center whitespace-nowrap rounded-full border-2 border-success bg-success-soft font-sans text-[12px] font-extrabold text-success"
          style={{ left: badgeBox.x, top: badgeBox.y, width: badgeBox.w, height: badgeBox.h, fontSize: K === 1 ? undefined : Math.round(12 * K) }}
        >
          {state.badge.text} ✓
        </div>
      )}
      {/* The counters close-up at the first regroup, where it covers nothing showing. */}
      {state.zoom && zoomBox && <Zoom ref={zoomRef} zoom={state.zoom} box={zoomBox} grow={K} />}
      </div>
    </div>
  );
}

function cursorFrame(scene: PlaceScene, cursor: { line: number; frame: number }) {
  return scene.lines[cursor.line]?.frames[cursor.frame];
}


/** Two columns of counters: one counter of the higher column is ten of the lower. */
/** `grow`: how many times bigger than on a phone (the stage's k). */
const Zoom = forwardRef<HTMLDivElement, { zoom: NonNullable<PlaceBoardState['zoom']>; box: ZoomBox; grow: number }>(function Zoom({ zoom, box, grow }, ref) {
  const high = worthText(zoom.high);
  const lowW = worthText(zoom.high - 1);
  const disk = (label: string, big: boolean): CSSProperties => {
    const d = big ? box.big : box.small;
    return { width: d, height: d, fontSize: Math.round((big ? (label.length > 3 ? 9 : 11) : (label.length > 2 ? 6 : 8)) * box.s) };
  };
  const tall = box.form === 'tall';
  return (
    <div
      ref={ref}
      aria-hidden="true"
      className="absolute z-20 overflow-hidden rounded-xl border-2 border-line bg-card p-1.5 shadow-sm"
      style={{ left: box.x, top: box.y, width: box.w, height: box.h, padding: grow === 1 ? undefined : 6 * grow }}
    >
      <div className="text-center font-sans font-bold text-ink-muted whitespace-nowrap" style={{ fontSize: box.font, lineHeight: box.lineH + 'px', marginBottom: 4 * grow }}>
        {box.lines.map((l) => <div key={l}>{l}</div>)}
      </div>
      <div className={tall ? 'flex flex-col items-center gap-1' : 'flex items-center justify-center gap-1.5'}>
        <div className="flex justify-center" style={{ width: box.big + 2 }}>
          <div data-big="" className="flex items-center justify-center rounded-full bg-action font-sans font-extrabold text-white" style={disk(high, true)}>
            {high}
          </div>
        </div>
        <div className="grid" style={{ gridTemplateColumns: `repeat(${tall ? 2 : 5}, ${box.small}px)`, gap: box.gap }}>
          {Array.from({ length: 10 }, (_, i) => (
            <div key={i} data-small="" className="flex items-center justify-center rounded-full bg-strong font-sans font-extrabold text-white" style={disk(lowW, false)}>
              {lowW}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
});
