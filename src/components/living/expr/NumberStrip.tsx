'use client';

import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import gsap from 'gsap';
import { exprStripAt, stripNumber } from '@/lib/living/expr/state';
import type { ExprAsk, ExprHop, ExprNumberLine, ExprScene } from '@/lib/living/expr/types';
import type { Cursor } from '@/lib/living/scene';
import type { LivingBoardProps } from '../boardViews';

/**
 * The number-line strip pinned under an integer scene's ladder (Living Maths, design V3).
 *
 * A marker sits on the running value. Each plus or minus move is one hop, an arc
 * labelled with its steps ("+8"), that starts as the working note forms and lands as
 * the result drops into the ladder. Earlier hops stay, faint. The strip never pans:
 * its ticks run from the scene's `numberLine.min` to `max` (at most 40), with 0 and
 * every place the marker visits among them.
 *
 * After a "which way?" choice that goes the other way, a dashed hop goes that way, a
 * ghost marker lands where it would, and a "≠" shakes over it. Only transform, opacity
 * and stroke offsets animate; with reduced motion everything simply appears.
 *
 * Pins (gap and compare scenes) are hollow rings on the axis at the numbers being measured
 * or compared, each labelled in ink; when two labels would touch, the later one goes above
 * the axis. A pin under the marker leaves its label to the marker's.
 *
 * `big` (the lesson stage): the same strip drawn half as big again, so its numbers are
 * 17px or more. Every length below is multiplied by K. The numbers a child reads (the
 * marker's place, pins, the live hop's steps) are 20px or more at either size.
 */

const PAD_1 = 16;
const AXIS_Y_1 = 52;
const HEIGHT_1 = 80;
/** How much bigger the stage strip is. */
const BIG_K = 1.55;

interface Props {
  scene: ExprScene;
  strip: ExprNumberLine;
  cursor: Cursor;
  cursorKey: number;
  animate: boolean;
  reducedMotion: boolean;
  miss: LivingBoardProps['miss'];
  /** When the hop should start, and how long it takes, in seconds (to land with the ladder's result). */
  timing: { delay: number; duration: number };
  /** The lesson stage: drawn BIG_K times bigger. */
  big?: boolean;
}

/** The drawing's scale: k (1, or BIG_K on the stage) and the axis's height. */
interface Geo { k: number; axisY: number }
const geoOf = (big: boolean): Geo => {
  const k = big ? BIG_K : 1;
  return { k, axisY: AXIS_Y_1 * k };
};

/** The arc of a hop: from x1 to x2, rising higher for longer hops. */
function arcOf(x1: number, x2: number, g: Geo): { d: string; cx: number; cy: number; top: number } {
  const AXIS_Y = g.axisY;
  const span = Math.abs(x2 - x1);
  const h = Math.max(12 * g.k, Math.min(30 * g.k, span * 0.45));
  const cx = (x1 + x2) / 2;
  const cy = AXIS_Y - 2 * h;
  return { d: `M ${x1} ${AXIS_Y} Q ${cx} ${cy} ${x2} ${AXIS_Y}`, cx, cy, top: AXIS_Y - h };
}

/** A point on the arc at t (0 to 1). */
function along(x1: number, x2: number, cx: number, cy: number, t: number, g: Geo): { x: number; y: number } {
  const AXIS_Y = g.axisY;
  const u = 1 - t;
  return { x: u * u * x1 + 2 * u * t * cx + t * t * x2, y: u * u * AXIS_Y + 2 * u * t * cy + t * t * AXIS_Y };
}

/** How far short of the landing point a hop's arrowhead stops, so the marker (r 7, a 2 px rim) never hides it. */
const HEAD_GAP_1 = 11;

/**
 * A hop drawn as far as its arrowhead: the arc from x1 stops HEAD_GAP short of where it
 * lands (the marker sits there), and the arrowhead's tip is that stopping point, pointing
 * along the arc.
 */
function hopShape(x1: number, x2: number, g: Geo): { d: string; head: string; cx: number; top: number } {
  const AXIS_Y = g.axisY;
  const { cx, cy, top } = arcOf(x1, x2, g);
  // The last point on the arc at least HEAD_GAP from the landing point.
  let lo = 0;
  let hi = 1;
  for (let i = 0; i < 24; i++) {
    const mid = (lo + hi) / 2;
    const p = along(x1, x2, cx, cy, mid, g);
    if (Math.hypot(p.x - x2, p.y - AXIS_Y) > HEAD_GAP_1 * g.k) lo = mid;
    else hi = mid;
  }
  const t = lo;
  const end = along(x1, x2, cx, cy, t, g);
  // The arc from 0 to t is itself a quadratic, with its control point part way to (cx, cy).
  const qx = x1 + t * (cx - x1);
  const qy = AXIS_Y + t * (cy - AXIS_Y);
  const d = `M ${x1} ${AXIS_Y} Q ${qx} ${qy} ${end.x} ${end.y}`;
  // The direction of travel at t.
  const tx = 2 * (1 - t) * (cx - x1) + 2 * t * (x2 - cx);
  const ty = 2 * (1 - t) * (cy - AXIS_Y) + 2 * t * (AXIS_Y - cy);
  const len = Math.hypot(tx, ty) || 1;
  const ux = tx / len;
  const uy = ty / len;
  const s = 5.5 * g.k;
  const bx = end.x - ux * s * 1.4;
  const by = end.y - uy * s * 1.4;
  const head = `M ${end.x} ${end.y} L ${bx - uy * s} ${by + ux * s} L ${bx + uy * s} ${by - ux * s} Z`;
  return { d, head, cx, top };
}

export default function NumberStrip({ scene, strip, cursor, cursorKey, animate, reducedMotion, miss, timing, big = false }: Props) {
  const geo = geoOf(big);
  const K = geo.k;
  const AXIS_Y = geo.axisY;
  const PAD = PAD_1 * K;
  const HEIGHT = HEIGHT_1 * K;
  /** The numbers a child reads on the strip (the marker's place, a pin, the live hop's steps): 20px or more, on a phone too. */
  const READ = Math.max(20, 13 * K);
  /** How close a label may come to another before one of them gives way. */
  const ROOM = Math.max(24 * K, READ * 1.5);
  /** Where a read number sits under the axis: clear of the marker and the pins at either size. */
  const UNDER = AXIS_Y + Math.max(19 * K, READ + 2);
  const wrapRef = useRef<HTMLDivElement>(null);
  const markerRef = useRef<SVGGElement>(null);
  const markerLabelRef = useRef<SVGTextElement>(null);
  const hopRef = useRef<SVGGElement>(null);
  const missRef = useRef<SVGGElement>(null);
  const lastKeyRef = useRef<number | null>(null);
  const [width, setWidth] = useState(0);

  useLayoutEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const measure = () => setWidth(el.clientWidth);
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const state = useMemo(() => exprStripAt(scene, cursor), [scene, cursor]);
  const { min, max, step } = strip;
  const x = (v: number) => PAD + ((v - min) / (max - min)) * Math.max(1, width - 2 * PAD);
  const markerAt = state.at;
  const ticks: number[] = [];
  for (let v = min; v <= max; v += step) ticks.push(v);
  // Number the ticks that fit (always 0), leaving room round the marker's own label.
  const gap = ticks.length > 1 ? (width - 2 * PAD) / (ticks.length - 1) : width;
  // The pins' labels: below the axis, or above it when the one before is too close.
  const pinLabels: Array<{ v: number; above: boolean }> = [];
  {
    let lastBelow = -Infinity;
    let lastAbove = -Infinity;
    for (const v of Array.from(new Set(state.pins)).sort((a, b) => a - b)) {
      if (markerAt === v) continue;
      const px = x(v);
      if (px - lastBelow >= ROOM + 6 * K) { pinLabels.push({ v, above: false }); lastBelow = px; }
      else if (px - lastAbove >= ROOM + 6 * K) { pinLabels.push({ v, above: true }); lastAbove = px; }
      else { pinLabels.push({ v, above: false }); lastBelow = px; }
    }
  }
  const playing = scene.lines[cursor.line]?.frames[cursor.frame];
  const current = state.hops.length > 0 && playing?.hop === state.hops[state.hops.length - 1].hop ? state.hops[state.hops.length - 1] : null;

  // ── The move: the marker goes down, or hops ─────────────────────────────────
  useLayoutEffect(() => {
    if (width === 0) return;
    const fresh = lastKeyRef.current !== cursorKey;
    lastKeyRef.current = cursorKey;
    const marker = markerRef.current;
    const hopG = hopRef.current;
    if (!marker) return;
    const tweens: gsap.core.Animation[] = [];
    const forward = animate && fresh && !reducedMotion && playing !== undefined;
    if (forward && playing?.marker !== undefined) {
      tweens.push(gsap.fromTo(marker, { scale: 0, transformOrigin: '50% 50%' }, { scale: 1, duration: 0.5, ease: 'back.out(2.4)' }));
    }
    if (forward && current && hopG) {
      const from = stripNumber(current.hop.from);
      const to = stripNumber(current.hop.to);
      const x1 = x(from);
      const x2 = x(to);
      const { cx, cy } = arcOf(x1, x2, geo);
      const path = hopG.querySelector<SVGPathElement>('[data-arc]');
      const rest = Array.from(hopG.querySelectorAll<SVGElement>('[data-after]'));
      if (path) tweens.push(gsap.fromTo(path, { strokeDashoffset: 1 }, { strokeDashoffset: 0, duration: timing.duration, delay: timing.delay, ease: 'power1.inOut' }));
      tweens.push(gsap.fromTo(rest, { opacity: 0 }, { opacity: 1, duration: 0.3, delay: timing.delay + timing.duration * 0.6 }));
      const p = { t: 0 };
      gsap.set(marker, { x: x1 - x2, y: 0 });
      if (markerLabelRef.current) tweens.push(gsap.fromTo(markerLabelRef.current, { opacity: 0 }, { opacity: 1, duration: 0.25, delay: timing.delay + timing.duration }));
      tweens.push(gsap.to(p, {
        t: 1, duration: timing.duration, delay: timing.delay, ease: 'power1.inOut',
        onUpdate: () => {
          const pt = along(x1, x2, cx, cy, p.t, geo);
          gsap.set(marker, { x: pt.x - x2, y: pt.y - AXIS_Y });
        },
      }));
    } else {
      gsap.set(marker, { x: 0, y: 0, scale: 1 });
      if (markerLabelRef.current) gsap.set(markerLabelRef.current, { opacity: 1 });
    }
    return () => tweens.forEach((t) => t.progress(1).kill());
    // One run per move.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cursorKey, width]);

  // ── A "which way?" choice that goes the other way ───────────────────────────
  const wrong = useMemo(() => {
    if (!miss) return null;
    const ask = miss.ask as ExprAsk;
    if (!ask.wrongWay) return null;
    const hop: ExprHop | undefined = scene.lines[miss.next.line]?.frames[miss.next.frame]?.hop;
    if (!hop) return null;
    return { from: stripNumber(hop.from), to: stripNumber(ask.wrongWay.to), key: miss.key };
  }, [miss, scene]);
  const wrongTo = wrong ? wrong.to : null;

  // The tick labels, all READ px (a child reads them too): every tick when they fit, else every
  // second, fifth or tenth one; the two ends and 0 always. A label never comes closer to another
  // (or to the marker's, a ghost's or a pin's) than their half-widths and a little room; the
  // marker's own label stands in for the ticks close by.
  const labelW = (v: number) => (String(Math.abs(v)).length + (v < 0 ? 1 : 0)) * READ * 0.6 + 4;
  const widest = Math.max(...ticks.map(labelW), 1);
  const every = [1, 2, 5, 10, 20, 50].find((k) => gap * k >= widest + 6) ?? 50;
  const tickLabels = new Set<number>();
  {
    const busy = [markerAt, wrongTo, ...pinLabels.filter((p) => !p.above).map((p) => p.v)].filter((b): b is number => b !== null);
    const clear = (v: number, others: number[]) => others.every((o) => o === v || Math.abs(x(v) - x(o)) >= (labelW(v) + labelW(o)) / 2 + 6);
    const forced = [min, max, ...(min <= 0 && 0 <= max ? [0] : [])];
    const regular = ticks.filter((v) => Math.round(v / step) % every === 0);
    for (const v of [...forced, ...regular]) {
      if (tickLabels.has(v) || busy.includes(v)) continue;
      if (clear(v, busy) && clear(v, Array.from(tickLabels))) tickLabels.add(v);
    }
  }

  useLayoutEffect(() => {
    const g = missRef.current;
    if (!g || !wrong || width === 0) return;
    const tl = gsap.timeline();
    const path = g.querySelector('[data-arc]');
    const dot = g.querySelector('[data-dot]');
    const sign = g.querySelector('[data-neq]');
    if (reducedMotion) {
      tl.set(g, { opacity: 1 });
    } else {
      tl.set(g, { opacity: 1 })
        .fromTo(path, { opacity: 0 }, { opacity: 1, duration: 0.5 })
        .fromTo(dot, { scale: 0, transformOrigin: '50% 50%' }, { scale: 1, duration: 0.3, ease: 'back.out(2)' }, 0.5)
        .fromTo(sign, { opacity: 0 }, { opacity: 1, duration: 0.2 }, 0.7)
        .to(sign, { keyframes: { x: [0, -4, 4, -3, 3, 0] }, duration: 0.45 }, 0.9);
    }
    return () => {
      tl.kill();
    };
  }, [wrong, width, reducedMotion]);


  const hopView = (h: { hop: ExprHop }, live: boolean, key: string) => {
    const x1 = x(stripNumber(h.hop.from));
    const x2 = x(stripNumber(h.hop.to));
    const { d, head, cx, top } = hopShape(x1, x2, geo);
    const ink = live ? 'var(--color-action)' : 'var(--color-ink-muted)';
    return (
      <g key={key} ref={live ? hopRef : undefined} opacity={live ? 1 : 0.35}>
        <path data-arc="" d={d} fill="none" stroke={ink} strokeWidth={(live ? 2.5 : 1.5) * K} strokeLinecap="round" pathLength={1} strokeDasharray={1} />
        <path data-after="" d={head} fill={ink} strokeLinejoin="round" stroke={ink} strokeWidth={1} />
        {live && (
          <text data-after="" x={cx} y={top - 5 * K} textAnchor="middle" fontSize={READ} fontWeight={700} fill={ink}>
            {h.hop.by}
          </text>
        )}
      </g>
    );
  };

  return (
    <div ref={wrapRef} className="relative w-full" style={{ height: HEIGHT }} aria-hidden="true">
      {width > 0 && (
        <svg width={width} height={HEIGHT} className="block overflow-visible font-display">
          <line x1={PAD - 6 * K} y1={AXIS_Y} x2={width - PAD + 6 * K} y2={AXIS_Y} stroke="var(--color-line)" strokeWidth={2 * K} strokeLinecap="round" />
          {ticks.map((v) => {
            const zero = v === 0;
            const labelled = tickLabels.has(v);
            return (
              <g key={v}>
                <line x1={x(v)} x2={x(v)} y1={AXIS_Y - (zero ? 7 : 4) * K} y2={AXIS_Y + (zero ? 7 : 4) * K} stroke={zero ? 'var(--color-ink)' : 'var(--color-ink-muted)'} strokeWidth={(zero ? 2 : 1) * K} />
                {labelled && (
                  <text x={x(v)} y={UNDER} textAnchor="middle" fontSize={READ} fill={zero ? 'var(--color-ink)' : 'var(--color-ink-muted)'} fontWeight={zero ? 700 : 500}>
                    {v < 0 ? '−' + Math.abs(v) : v}
                  </text>
                )}
              </g>
            );
          })}
          {state.pins.map((v) => (
            <circle key={'pin' + v} cx={x(v)} cy={AXIS_Y} r={6 * K} fill="var(--color-card)" stroke="var(--color-ink)" strokeWidth={2 * K} />
          ))}
          {pinLabels.map(({ v, above }) => (
            <text key={'pinl' + v} x={x(v)} y={above ? AXIS_Y - 12 * K : UNDER} textAnchor="middle" fontSize={READ} fontWeight={800} fill="var(--color-ink)">
              {v < 0 ? '−' + Math.abs(v) : v}
            </text>
          ))}
          {state.hops.map((h, i) => (h === current ? null : hopView(h, false, 'h' + i)))}
          {current && hopView(current, true, 'live')}
          {wrong && (
            <g ref={missRef} key={wrong.key} opacity={0}>
              <path data-arc="" d={arcOf(x(wrong.from), x(wrong.to), geo).d} fill="none" stroke="var(--color-retry)" strokeWidth={2 * K} strokeDasharray="0.04 0.03" pathLength={1} />
              <g data-dot="">
                <circle cx={x(wrong.to)} cy={AXIS_Y} r={6 * K} fill="var(--color-retry-soft)" stroke="var(--color-retry)" strokeWidth={2 * K} />
                <text x={x(wrong.to)} y={UNDER} textAnchor="middle" fontSize={READ} fontWeight={700} fill="var(--color-retry)">
                  {wrong.to < 0 ? '−' + Math.abs(wrong.to) : wrong.to}
                </text>
              </g>
              <g data-neq="">
                <rect x={x(wrong.to) - 9 * K} y={AXIS_Y - 30 * K} width={18 * K} height={18 * K} rx={5 * K} fill="var(--color-retry-soft)" />
                <text x={x(wrong.to)} y={AXIS_Y - 16 * K} textAnchor="middle" fontSize={15 * K} fontWeight={800} fill="var(--color-retry)">≠</text>
              </g>
            </g>
          )}
          {markerAt !== null && (
            <g transform={`translate(${x(markerAt)} 0)`}>
              <g ref={markerRef}>
                <circle cx={0} cy={AXIS_Y} r={7 * K} fill="var(--color-action)" stroke="var(--color-card)" strokeWidth={2 * K} />
              </g>
              <text ref={markerLabelRef} x={0} y={UNDER} textAnchor="middle" fontSize={READ} fontWeight={800} fill="var(--color-action)">
                {markerAt < 0 ? '−' + Math.abs(markerAt) : markerAt}
              </text>
            </g>
          )}
        </svg>
      )}
    </div>
  );
}
