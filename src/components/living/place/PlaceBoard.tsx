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
 * Rows are laid out from the start (src/lib/living/place/layout.ts), so nothing shifts:
 * every animation is one journey from where something was to where it belongs. Only
 * transform and opacity are animated. With reduced motion, each move simply appears.
 */

import { forwardRef, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import gsap from 'gsap';
import type { LivingBoardProps } from '../boardViews';
import { placeBoardAt, rowOfKey, type PlaceAsk, type PlaceBoardState, type PlaceFrame, type PlaceScene } from '@/lib/living/place/types';
import { placeLayout } from '@/lib/living/place/layout';
import { formatDec, parseDec, periodOf, placeShort, worthText } from '@/lib/living/place/num';

const MOVE = 0.85;
/** Width of the counters close-up. */
const ZOOM_W = 150;

/** The top and bottom row positions of every row a line works on, with the operands of what it writes. */
function lineSpan(scene: PlaceScene, line: number, rowY: Map<string, number>): { top: number; bottom: number } | null {
  const ids = new Set<string>();
  const add = (key: string) => { if (!key.startsWith('mark:')) ids.add(rowOfKey(key)); };
  for (const fr of (scene.lines[line]?.frames ?? []) as PlaceFrame[]) {
    (fr.show ?? []).forEach(add);
    Object.values(fr.from ?? {}).forEach((src) => src.forEach(add));
    (fr.marks ?? []).forEach((m) => ids.add(m.row));
    (fr.strike ?? []).forEach(add);
    (fr.light?.cells ?? []).forEach(add);
    if (fr.badge) ids.add(fr.badge.row);
    if (fr.ring) ids.add(fr.ring);
    if (fr.tick) ids.add(fr.tick);
  }
  // A sum, difference, product or slide written in this line brings the rows it came from.
  for (const f of scene.facts) {
    const tied = f.kind === 'sum' ? [...f.rows, f.result]
      : f.kind === 'difference' || f.kind === 'product' ? [f.a, f.b, f.result]
      : f.kind === 'slide' ? [f.from, f.to]
      : [];
    if (tied.length && ids.has(tied[tied.length - 1])) tied.forEach((r) => ids.add(r));
  }
  let top = Infinity;
  let bottom = -Infinity;
  Array.from(ids).forEach((id) => {
    const y = rowY.get(id);
    if (y === undefined) return;
    top = Math.min(top, y);
    bottom = Math.max(bottom, y);
  });
  return Number.isFinite(top) ? { top, bottom } : null;
}

function partText(v: string): string {
  const d = parseDec(v);
  return d ? formatDec(d) : v;
}

export default function PlaceBoard({ scene, cursor, cursorKey, animate, reducedMotion, miss, size = 'tall' }: LivingBoardProps<PlaceScene>) {
  const stageRef = useRef<HTMLDivElement>(null);
  const rowsRef = useRef<HTMLDivElement>(null);
  const zoomRef = useRef<HTMLDivElement>(null);
  const missRef = useRef<HTMLDivElement>(null);
  const prevRef = useRef<PlaceBoardState | null>(null);
  const lastKeyRef = useRef<number | null>(null);
  const camRef = useRef<number>(0);
  const [avail, setAvail] = useState(358);
  const [stageH, setStageH] = useState(240);

  const state = useMemo(() => placeBoardAt(scene, cursor), [scene, cursor]);
  const L = useMemo(() => placeLayout(scene, avail, Math.floor(stageH / 6.6)), [scene, avail, stageH]);
  const rows = useMemo(() => new Map(scene.rows.map((r) => [r.id, r])), [scene]);
  const places = useMemo(() => {
    const out: number[] = [];
    for (let p = scene.columns.high; p >= scene.columns.low; p--) out.push(p);
    return out;
  }, [scene]);

  // ── Fit to the stage ──
  useLayoutEffect(() => {
    const stage = stageRef.current;
    if (!stage) return undefined;
    const fit = () => {
      setAvail(Math.max(240, stage.clientWidth - 8));
      setStageH(stage.clientHeight);
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(stage);
    return () => ro.disconnect();
  }, []);

  const expandH = state.expand ? Math.round(L.cw * 1.9) : 0;
  const viewH = stageH - L.headerH;
  const contentH = L.rowsH + expandH;

  /** The camera: keep the row being worked on in view (the expanded form when it shows). */
  const camTarget = (() => {
    if (contentH <= viewH) return 0;
    const onExpand = !!state.expand && (!!cursorFrame(scene, cursor)?.expand || state.ticks.size > 0);
    const focusY = onExpand
      ? L.rowsH + expandH / 2
      : (state.focusRow ? L.rowY.get(state.focusRow) ?? 0 : 0) + L.ch / 2;
    let cam = viewH * 0.55 - focusY;
    // Keep every row this line works on in view, with the marks above them (the top number of
    // a sum stays visible while its columns are worked), when they fit.
    const span = lineSpan(scene, cursor.line, L.rowY);
    let top = span ? span.top - L.lane : Infinity;
    let bottom = span ? span.bottom + L.ch : -Infinity;
    if (onExpand) {
      top = Math.min(top, L.rowsH);
      bottom = L.rowsH + expandH;
    }
    if (Number.isFinite(top)) {
      const lo = -top + 2;
      const hi = viewH - bottom - 2;
      // Scroll no further than needed, so the rows above stay in sight too.
      if (lo <= hi) cam = Math.max(lo, Math.min(0, hi));
    }
    return Math.max(viewH - contentH, Math.min(0, cam));
  })();

  // ── Moves ──
  useLayoutEffect(() => {
    const box = rowsRef.current;
    if (!box) return undefined;
    const prev = prevRef.current ?? (cursor.line === 0 && cursor.frame === 0 ? placeBoardAt(scene, { line: 0, frame: -1 }) : null);
    const fresh = lastKeyRef.current !== cursorKey;
    lastKeyRef.current = cursorKey;
    const frame = cursorFrame(scene, cursor);
    const forward = animate && fresh && prev !== null && !reducedMotion && frame !== undefined;
    const tweens: gsap.core.Animation[] = [];
    const track = <T extends gsap.core.Animation>(t: T) => { tweens.push(t); return t; };

    // Camera.
    const from = camRef.current;
    camRef.current = camTarget;
    if (forward && from !== camTarget) track(gsap.fromTo(box, { y: from }, { y: camTarget, duration: 0.7, ease: 'power2.inOut' }));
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
      if (m) track(gsap.fromTo(m, { opacity: 0, scale: 0.3, y: -6 }, { opacity: 1, scale: 1, y: 0, duration: 0.45, delay: 0.15, ease: 'back.out(2)' }));
    }
    // 2. Crossings-out.
    for (const s of frame.strike ?? []) {
      const line = el(`[data-strike="${CSS.escape(s)}"]`);
      if (line) track(gsap.fromTo(line, { scaleX: 0 }, { scaleX: 1, duration: 0.35, ease: 'power1.inOut', transformOrigin: '0% 50%' }));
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
      track(gsap.fromTo(parts, { opacity: 0, y: -10 }, { opacity: 1, y: 0, duration: 0.4, stagger: 0.12 }));
    }
    const badge = stageRef.current?.querySelector<HTMLElement>('[data-badge]');
    if (badge && frame.badge) track(gsap.fromTo(badge, { opacity: 0, y: -6 }, { opacity: 1, y: 0, duration: 0.4, delay: 0.5 }));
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
          .fromTo(smalls, { opacity: 0, x: -40, scale: 0.4 }, { opacity: 1, x: 0, scale: 1, duration: 0.45, stagger: 0.04, ease: 'back.out(1.6)' }, '<'));
      } else if (big) {
        track(gsap.timeline()
          .fromTo(zoom, { opacity: 0, scale: 0.85 }, { opacity: 1, scale: 1, duration: 0.3 })
          .fromTo(smalls, { opacity: 1, x: 0 }, { opacity: 0.2, x: -40, scale: 0.4, duration: 0.45, stagger: 0.04, ease: 'power2.in' })
          .fromTo(big, { opacity: 0, scale: 0.4 }, { opacity: 1, scale: 1, duration: 0.35, ease: 'back.out(2)' }));
      }
    }
    prevRef.current = state;
    return () => tweens.forEach((t) => t.progress(1).kill());
    // One run per move; everything else is derived from the cursor.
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
  const smallFont = Math.max(11, Math.round(cw * 0.4));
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
    return L.x(Math.min(...r.cells.map((c) => c.place))) + cw + 4;
  };
  const shift = Math.max(0, (avail - L.width) / 2);
  // The counters close-up sits on the side with more room beside the two columns being regrouped.
  const zoomRight = !!state.zoom && avail - (shift + 4 + L.x(state.zoom.high - 1) + cw) > shift + 4 + L.x(state.zoom.high);

  return (
    <div
      ref={stageRef}
      className={`relative overflow-hidden select-none font-display text-ink ${size === 'compact' ? 'h-[15rem] sm:h-[18rem]' : 'h-[21rem] sm:h-[24rem]'}`}
      role="img"
      aria-label={`Place value chart: ${scene.title}`}
    >
      <div className="absolute top-0 bottom-0" style={{ left: shift + 4, width: L.width }}>
        {/* Column tints for the lit columns (under everything). */}
        {places.filter((p) => lit.has(p)).map((p) => (
          <div
            key={'tint' + p}
            aria-hidden="true"
            className="absolute top-0 bottom-0 rounded-md"
            style={{ left: L.x(p), width: cw, background: 'color-mix(in srgb, var(--color-action) 11%, transparent)', transition: 'opacity 300ms' }}
          />
        ))}
        {/* Header: periods, then places (or what one in the column is worth). */}
        <div className="absolute left-0 right-0 top-0 z-10 bg-canvas/95" style={{ height: L.headerH }} aria-hidden="true">
          {periods.map((g) => (
            <div
              key={g.name}
              className="absolute text-center font-sans font-bold uppercase tracking-wide text-ink-muted border-b border-line"
              style={{ left: L.x(g.from), width: L.x(g.to) + cw - L.x(g.from), top: 2, fontSize: Math.max(9, Math.round(cw * 0.27)), lineHeight: 1.3 }}
            >
              {g.name}
            </div>
          ))}
          {places.map((p) => {
            const worth = state.worth.has(p);
            return (
              <div
                key={'h' + p}
                className={`absolute text-center font-sans font-extrabold ${lit.has(p) ? 'text-action' : 'text-ink-muted'}`}
                style={{ left: L.x(p), width: cw, top: Math.round(L.headerH * 0.45), fontSize: worth ? Math.max(9, Math.round(cw * (worthText(p).length > 5 ? 0.24 : 0.32))) : Math.round(cw * 0.36), lineHeight: 1.2, transition: 'color 300ms' }}
              >
                {worth ? worthText(p) : placeShort(p)}
              </div>
            );
          })}
        </div>
        {/* The rows (moved by the camera). */}
        <div className="absolute left-0 right-0 overflow-hidden" style={{ top: L.headerH, bottom: 0 }}>
          <div ref={rowsRef} className="absolute left-0 top-0" style={{ width: L.width, height: contentH }}>
            {scene.rows.map((r) => {
              const y = L.rowY.get(r.id) ?? 0;
              const anyShown = r.cells.some((c) => state.visible.has(c.id));
              const hasPoint = r.cells.some((c) => c.place < 0);
              const done = state.focusRow !== r.id && r.block < (rows.get(state.focusRow ?? '')?.block ?? 0);
              return (
                <div key={r.id} style={{ opacity: done ? 0.5 : 1, transition: 'opacity 600ms' }}>
                  {r.op && state.visible.has('op:' + r.id) && (
                    <div data-deco={'op:' + r.id} className="absolute flex items-center justify-center font-bold text-ink" style={{ left: 0, top: y, width: L.gutter, height: ch, fontSize: font * 0.85 }}>
                      {r.op}
                    </div>
                  )}
                  {r.rule && state.visible.has('rule:' + r.id) && (
                    <div data-deco={'rule:' + r.id} aria-hidden="true" className="absolute rounded-full bg-ink" style={{ left: gridLeft - 2, width: gridRight - gridLeft + 4, top: y - Math.round(lane * 0.25), height: 2.5 }} />
                  )}
                  {hasPoint && anyShown && L.pointX !== null && (
                    <div aria-hidden="true" className="absolute rounded-full bg-ink" style={{ left: L.pointX - 2.5, top: y + ch * 0.72, width: 5, height: 5 }} />
                  )}
                  {r.cells.filter((c) => state.visible.has(c.id)).map((c) => {
                    const isLit = state.light.cells.has(c.id);
                    const struck = state.strikes.has(c.id);
                    const style: CSSProperties = {
                      left: L.x(c.place), top: y, width: cw, height: ch, fontSize: font,
                      color: struck ? 'var(--color-ink-muted)' : isLit ? 'var(--color-action)' : undefined,
                      transform: isLit ? 'scale(1.12)' : undefined,
                      transition: 'color 300ms, transform 300ms',
                    };
                    return (
                      <div key={c.id} data-cell={c.id} className="absolute flex items-center justify-center font-bold tabular-nums" style={style}>
                        {c.digit}
                        {struck && (
                          <div data-strike={c.id} aria-hidden="true" className="absolute bg-ink" style={{ left: '18%', right: '18%', top: '50%', height: 2.5, transform: 'rotate(-28deg)', borderRadius: 2 }} />
                        )}
                      </div>
                    );
                  })}
                  {state.rings.has(r.id) && (() => {
                    const ps = r.cells.map((c) => c.place);
                    const x1 = L.x(Math.max(...ps)) - 3;
                    const x2 = L.x(Math.min(...ps)) + cw + 3;
                    return <div data-ring={r.id} aria-hidden="true" className="absolute rounded-[999px] border-[3px] border-success" style={{ left: x1, top: y - 2, width: x2 - x1, height: ch + 4 }} />;
                  })()}
                  {state.ticks.has(r.id) && (
                    <div data-tick={r.id} aria-hidden="true" className="absolute flex items-center font-extrabold text-success" style={{ left: tickRow(r.id), top: y, height: ch, fontSize: font }}>
                      ✓
                    </div>
                  )}
                </div>
              );
            })}
            {/* Marks: carries and borrows, in the lane above their row. */}
            {Array.from(state.marks.values()).map((mk) => {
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
            {/* The expanded form, under the grid. */}
            {state.expand && (
              <div className="absolute left-0 flex flex-wrap items-center gap-x-1 gap-y-0.5 font-bold" style={{ top: L.rowsH + 4, width: L.width, fontSize: Math.max(13, Math.round(cw * 0.46)) }}>
                <span data-part="" className="text-ink">{state.expand.lead}</span>
                {state.expand.parts.map((p, i) => (
                  <span key={i} data-part="" className="flex items-center gap-1">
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
          const left = Math.max(0, Math.min(L.width - 150, L.x(missNote.place) - 40));
          return (
            <div
              ref={missRef}
              key={miss?.key}
              className="absolute z-20 whitespace-nowrap rounded-lg border-2 border-retry bg-retry-soft px-2 py-0.5 font-sans font-bold text-retry"
              style={{ left, top: Math.max(L.headerH, y), fontSize: 14 }}
            >
              {missNote.text}
            </div>
          );
        })()}
      </div>
      {/* The badge: regrouping keeps the number's value. */}
      {state.badge && (
        <div data-badge="" className={`absolute ${zoomRight ? 'left-2' : 'right-2'} bottom-2 z-20 rounded-full border-2 border-success bg-success-soft px-2.5 py-0.5 font-sans text-[13px] font-extrabold text-success`}>
          {state.badge.text} ✓
        </div>
      )}
      {/* The counters close-up at the first regroup. */}
      {state.zoom && (
        <Zoom
          ref={zoomRef}
          zoom={state.zoom}
          right={zoomRight}
        />
      )}
    </div>
  );
}

function cursorFrame(scene: PlaceScene, cursor: { line: number; frame: number }) {
  return scene.lines[cursor.line]?.frames[cursor.frame];
}


/** Two columns of counters: one counter of the higher column is ten of the lower. */
const Zoom = forwardRef<HTMLDivElement, { zoom: NonNullable<PlaceBoardState['zoom']>; right: boolean }>(function Zoom({ zoom, right }, ref) {
  const high = worthText(zoom.high);
  const lowW = worthText(zoom.high - 1);
  const disk = (label: string, big: boolean): CSSProperties => ({
    width: big ? 32 : 17, height: big ? 32 : 17, fontSize: big ? (label.length > 3 ? 9 : 11) : (label.length > 2 ? 6 : 8),
  });
  return (
    <div
      ref={ref}
      aria-hidden="true"
      className={`absolute ${right ? 'right-2' : 'left-2'} bottom-2 z-20 rounded-xl border-2 border-line bg-card px-1.5 py-1.5 shadow-sm`}
      style={{ width: ZOOM_W }}
    >
      <div className="mb-1 text-center font-sans text-[11px] font-bold text-ink-muted">
        {zoom.kind === 'borrow' ? `1 of ${high} = 10 of ${lowW}` : `10 of ${lowW} = 1 of ${high}`}
      </div>
      <div className="flex items-center gap-1.5">
        <div className="flex w-[34px] justify-center">
          <div data-big="" className="flex items-center justify-center rounded-full bg-action font-sans font-extrabold text-white" style={disk(high, true)}>
            {high}
          </div>
        </div>
        <div className="grid grid-cols-5 gap-0.5">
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
