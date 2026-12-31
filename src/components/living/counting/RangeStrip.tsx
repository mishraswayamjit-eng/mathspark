'use client';

/**
 * The range strip (design/living-maths/boards/counting-boxes.md 1a): a ruled line with a
 * post at each bound (solid: counted if it fits; hollow and faded: "between", never
 * counted), first and last markers over their dots, the jumps as arcs (12 or fewer drawn
 * one by one, a longer run drawn short: three, a break, the last), and the runs of ten
 * shaded on the line for the check. Every label a child reads is a number at full size.
 *
 * Also the fence-post card: three dots, two jumps, "2 jumps, 3 numbers".
 */

import type { CountMiss, CountScene } from '@/lib/living/counting/types';
import type { CountBoardState } from '@/lib/living/counting/state';
import type { Fonts, Measure, StripGeom } from './layout';

const INK = 'var(--color-ink)';
const MUTED = 'var(--color-ink-muted)';
const LINE = 'var(--color-line)';
const ACTION = 'var(--color-action)';
const RETRY = 'var(--color-retry)';
const HL = 'var(--color-hl)';

interface Props {
  scene: CountScene;
  state: CountBoardState;
  g: StripGeom;
  f: Fonts;
  u: number;
  measure: Measure;
  /** The strip dims while the fence card is up. */
  dim: boolean;
  miss: CountMiss | null;
}

export default function RangeStrip({ scene, state, g, f, u, measure, dim, miss }: Props) {
  const r = scene.range!;
  const shown = (k: string) => state.shown.has(k);
  const lit = (k: string) => state.lit.has(k);
  const vis = (on: boolean) => ({ visibility: on ? ('visible' as const) : ('hidden' as const) });
  const clampX = (x: number, text: string, px: number) => {
    const half = measure(text, px) / 2;
    return Math.min(Math.max(x, half + 2), g.width - half - 2);
  };
  const first = g.dots[0];
  const last = g.dots[g.dots.length - 1];
  const x0 = g.xOf(r.from);
  const x1 = g.xOf(r.to);

  /** A highlight behind a number, while the narration points at it. */
  const glow = (x: number, y: number, text: string, px: number, on: boolean) => {
    if (!on) return null;
    const w = measure(text, px) + 10;
    return <rect x={x - w / 2} y={y - px * 0.82} width={w} height={px * 1.02} rx={px * 0.3} style={{ fill: HL }} />;
  };

  const marker = (key: 'mark:first' | 'mark:last', dot: { v: number; x: number }, word: string) => {
    const text = String(dot.v);
    const nx = clampX(dot.x, text, f.num);
    return (
      <g data-k={key} style={vis(shown(key))}>
        <text x={clampX(dot.x, word, f.label)} y={g.yLabel} fontSize={f.label} textAnchor="middle" style={{ fill: MUTED, fontWeight: 700 }}>{word}</text>
        <rect
          x={nx - measure(text, f.num) / 2 - 6}
          y={g.yNum - f.num * 0.86}
          width={measure(text, f.num) + 12}
          height={f.num * 1.1}
          rx={f.num * 0.28}
          style={{ fill: lit(key) ? HL : 'var(--t-wash)' }}
        />
        <text x={nx} y={g.yNum} fontSize={f.num} textAnchor="middle" style={{ fill: 'var(--t-deep)', fontWeight: 800 }}>{text}</text>
        <line x1={dot.x} x2={dot.x} y1={g.yNum + f.num * 0.3} y2={g.yLine - u * 0.32} style={{ stroke: 'var(--t-deep)', strokeWidth: 1.5, strokeDasharray: '3 3' }} />
        <circle cx={dot.x} cy={g.yLine} r={Math.max(4, u * 0.2)} style={{ fill: INK }} />
      </g>
    );
  };

  const post = (key: 'post:from' | 'post:to', x: number, v: number) => {
    const text = String(v);
    const solid = r.inclusive;
    return (
      <g data-k={key} style={vis(shown(key))}>
        <line x1={x} x2={x} y1={g.yLine - g.postH} y2={g.yLine + g.postH} style={{ stroke: solid ? INK : LINE, strokeWidth: solid ? 3 : 2.5, strokeDasharray: solid ? undefined : '4 3', strokeLinecap: 'round' }} />
        {!solid && <circle cx={x} cy={g.yLine - g.postH} r={u * 0.14} style={{ fill: 'var(--color-card)', stroke: LINE, strokeWidth: 2 }} />}
        {glow(clampX(x, text, f.num), g.yPostNum, text, f.num, lit(key) || (key === 'post:to' && lit('extra')))}
        <text x={clampX(x, text, f.num)} y={g.yPostNum} fontSize={f.num} textAnchor="middle" style={{ fill: solid ? INK : MUTED, fontWeight: 800 }}>{text}</text>
      </g>
    );
  };

  // Jumps between neighbouring dots (no arc across the break).
  const arcs: Array<{ a: number; b: number; i: number }> = [];
  for (let i = 0; i + 1 < g.dots.length; i++) if (g.breakAfter !== i) arcs.push({ a: g.dots[i].x, b: g.dots[i + 1].x, i });
  const stepX = g.dots.length > 1 ? (g.dots[0].x + g.dots[1].x) / 2 : first.x;
  const stepText = `+${r.step}`;
  const runs = r.check.kind === 'runs' ? r.check.runs : 0;

  const missRing = (() => {
    if (!miss) return null;
    let x: number | null = null;
    if (miss.kind === 'boundCounted') x = g.xOf(miss.at);
    else if (miss.kind === 'noFirstChip') x = first.x;
    if (x === null) return null;
    return <circle data-miss="" cx={x} cy={g.yLine} r={u * 0.55} style={{ fill: 'none', stroke: RETRY, strokeWidth: 3, strokeDasharray: '5 4' }} />;
  })();

  return (
    <svg
      width={g.width}
      height={g.height}
      viewBox={`0 0 ${g.width} ${g.height}`}
      className="block overflow-visible font-display"
      aria-hidden="true"
      style={{ opacity: dim ? 0.35 : 1, transition: 'opacity 300ms' }}
    >
      {/* Runs of ten, shaded on the line (the check). */}
      <g data-k="runs" style={vis(shown('runs') || state.shaded)}>
        {Array.from({ length: runs }, (_, i) => {
          const a = g.xOf(r.from + i * 10);
          const b = g.xOf(r.from + (i + 1) * 10);
          return (
            <rect
              key={i}
              data-run={i}
              x={a + 1}
              y={g.yLine - u * 0.36}
              width={Math.max(2, b - a - 2)}
              height={u * 0.72}
              rx={u * 0.18}
              style={{ fill: i % 2 === 0 ? 'var(--t-wash)' : 'var(--color-soft)', stroke: lit('runs') || lit('run') ? 'var(--t-deep)' : 'none', strokeWidth: 1.5 }}
            />
          );
        })}
      </g>
      {/* The ruled line. */}
      <line data-k="strip" x1={Math.max(2, x0 - u * 0.6)} x2={Math.min(g.width - 2, x1 + u * 0.6)} y1={g.yLine} y2={g.yLine} style={{ stroke: INK, strokeWidth: 2, strokeLinecap: 'round', ...vis(shown('strip')) }} />
      {post('post:from', x0, r.from)}
      {post('post:to', x1, r.to)}
      {/* Jumps. */}
      <g data-k="hops" style={vis(state.hops)}>
        {arcs.map(({ a, b, i }) => (
          <path
            key={i}
            data-arc={i}
            d={`M ${a} ${g.yLine} Q ${(a + b) / 2} ${g.yLine - 2 * g.arcH} ${b} ${g.yLine}`}
            pathLength={1}
            style={{ fill: 'none', stroke: ACTION, strokeWidth: 2.5, strokeLinecap: 'round', strokeDasharray: 1, strokeDashoffset: 0 }}
          />
        ))}
        {g.dots.map((d, i) => (i === 0 || i === g.dots.length - 1 ? null : <circle key={i} cx={d.x} cy={g.yLine} r={Math.max(3, u * 0.15)} style={{ fill: INK }} />))}
        {g.breakAfter !== null && (() => {
          const bx = (g.dots[g.breakAfter].x + g.dots[g.breakAfter + 1].x) / 2;
          const h = u * 0.4;
          return (
            <g style={{ stroke: MUTED, strokeWidth: 2, strokeLinecap: 'round' }}>
              <line x1={bx - h * 0.55} y1={g.yLine + h} x2={bx - h * 0.05} y2={g.yLine - h} />
              <line x1={bx + h * 0.05} y1={g.yLine + h} x2={bx + h * 0.55} y2={g.yLine - h} />
            </g>
          );
        })()}
      </g>
      {/* The step, over the first jump. */}
      <g data-k="step" style={vis(shown('step'))}>
        {glow(stepX, g.yStep, stepText, f.chip, lit('step'))}
        <text x={stepX} y={g.yStep} fontSize={f.chip} textAnchor="middle" style={{ fill: ACTION, fontWeight: 800 }}>{stepText}</text>
      </g>
      {marker('mark:first', first, 'first')}
      {marker('mark:last', last, 'last')}
      {missRing}
    </svg>
  );
}

/** The fence-post card: a tiny strip of three numbers and two jumps. */
export function FenceCard({ scene, f, u, w }: { scene: CountScene; f: Fonts; u: number; w: number }) {
  const fence = scene.range!.fence;
  const sw = w - u * 1.2;
  const xs = [sw * 0.14, sw * 0.5, sw * 0.86];
  const yNum = f.chip * 1.0;
  const yLine = yNum + u * 0.95;
  return (
    <div className="flex h-full w-full flex-col items-center justify-center rounded-xl bg-hint text-hint-ink shadow-sm" style={{ padding: `${Math.round(u * 0.35)}px ${Math.round(u * 0.6)}px` }}>
      <svg width={sw} height={yLine + u * 0.3} viewBox={`0 0 ${sw} ${yLine + u * 0.3}`} className="block overflow-visible font-display" aria-hidden="true">
        {xs.map((x, i) => (
          <text key={i} x={x} y={yNum} fontSize={f.chip} textAnchor="middle" style={{ fill: INK, fontWeight: 800 }}>{fence[i]}</text>
        ))}
        {[0, 1].map((i) => (
          <path key={i} d={`M ${xs[i]} ${yLine} Q ${(xs[i] + xs[i + 1]) / 2} ${yLine - u * 0.75} ${xs[i + 1]} ${yLine}`} style={{ fill: 'none', stroke: ACTION, strokeWidth: 2.5, strokeLinecap: 'round' }} />
        ))}
        {xs.map((x, i) => <circle key={i} cx={x} cy={yLine} r={Math.max(4, u * 0.18)} style={{ fill: INK }} />)}
      </svg>
      <p className="font-display font-extrabold leading-tight" style={{ fontSize: f.chip, marginTop: Math.round(u * 0.2) }}>2 jumps, 3 numbers</p>
    </div>
  );
}
