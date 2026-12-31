import type { CSSProperties, ReactNode } from 'react';
import type { TopicFamily } from '@/data/topicColors';
import s from './places.module.css';
import { line, paint, placeVars } from './palette';
import { Sailboat } from './BalanceBay';
import { PLACES } from './PlaceScene';

// The small sea map of the five places (the Learn hub's look layout and the
// index mock-up): five islands joined by a dotted sea route, each island topped
// by its place's motif. It draws no words: family names, links or counts go in
// `labels`, which the map places under each island as ordinary page content.
//
//   <SeaMap current="algebra" progress={{ number: 0.8, algebra: 0.5 }}
//           labels={{ number: <Chip>Number</Chip>, … }} />
//
// One map, two arrangements chosen by the map's own width (a container query,
// so it follows the pane it sits in, not the window): five in a row from 560px,
// three over two below that. Works from 320px. The picture is decorative
// (aria-hidden) unless given `label`.
//
// Tap areas: each label box sets `--map-reach-up` (from the top of the label to the
// top of its island's art) and `--map-reach-w` (the island's width), in container
// units so they follow the map's size. A link in `labels` can stretch an invisible
// box over its island with them, so the whole island (art and label) is one link
// (LearnHubWorld's IslandLink does).

/** The order of the islands along the route (the Learn hub's family order). */
export const MAP_ORDER: readonly TopicFamily[] = ['number', 'algebra', 'parts', 'comparing', 'shape'];

type Spot = { x: number; y: number };

const WIDE = { w: 1000, h: 300 } as const;
const NARROW = { w: 600, h: 480 } as const;

/** Island centres in each arrangement's own units. */
export const MAP_SPOTS: Readonly<Record<'wide' | 'narrow', Readonly<Record<TopicFamily, Spot>>>> = {
  wide: {
    number: { x: 112, y: 140 },
    algebra: { x: 306, y: 168 },
    parts: { x: 500, y: 134 },
    comparing: { x: 694, y: 168 },
    shape: { x: 888, y: 138 },
  },
  narrow: {
    number: { x: 104, y: 120 },
    algebra: { x: 300, y: 142 },
    parts: { x: 496, y: 116 },
    comparing: { x: 196, y: 336 },
    shape: { x: 404, y: 324 },
  },
};

/** Island size: half width and half height of the sand, in map units. */
const ISLAND = { rx: 74, ry: 22 } as const;
/**
 * How far the island's art reaches above the island's centre (its motif; the current
 * island's gold pin reaches higher), and its whole width with the white surf, at scale 1.
 */
const ART = { up: 100, upHere: 145, w: (ISLAND.rx + 9) * 2 } as const;

function cq(v: number, of: number): string {
  return `${((v / of) * 100).toFixed(2)}cqw`;
}

export interface SeaMapProps {
  /** The place the child is at now: a gold ring and a pin. */
  current?: TopicFamily | null;
  /** Per place, 0 to 1. Shown as five pebbles under the island (filled = round(progress × 5)). Leave a place out to show none. */
  progress?: Partial<Record<TopicFamily, number>>;
  /** Words under each island (family titles, links). The map itself draws none. */
  labels?: Partial<Record<TopicFamily, ReactNode>>;
  /** The boat bobs (only under prefers-reduced-motion: no-preference). */
  idle?: boolean;
  /** Spoken description of the picture; without it the picture is hidden from screen readers. */
  label?: string;
  className?: string;
}

/** How many of the five pebbles are filled for a progress value. */
export function pebblesFor(progress: number): number {
  if (!Number.isFinite(progress)) return 0;
  return Math.round(Math.min(1, Math.max(0, progress)) * 5);
}

function routePath(spots: Readonly<Record<TopicFamily, Spot>>, bend: number): string {
  let d = '';
  MAP_ORDER.forEach((fam, i) => {
    const p = spots[fam];
    if (i === 0) {
      d = `M${p.x} ${p.y + 6}`;
      return;
    }
    const a = spots[MAP_ORDER[i - 1]];
    const sgn = i % 2 === 0 ? -1 : 1;
    const mx = (a.x + p.x) / 2;
    const my = (a.y + p.y) / 2 + 6 + bend * sgn;
    d += ` Q${mx} ${my} ${p.x} ${p.y + 6}`;
  });
  return d;
}

function Island({ family, spot, k, current, progress }: { family: TopicFamily; spot: Spot; k: number; current: boolean; progress?: number }) {
  const { rx, ry } = ISLAND;
  const Motif = PLACES[family].Motif;
  const filled = progress === undefined ? null : pebblesFor(progress);
  return (
    <g transform={`translate(${spot.x} ${spot.y}) scale(${k})`} style={placeVars(family)} data-island={family} data-current={current || undefined}>
      {current && <ellipse cx="0" cy="4" rx={rx + 20} ry={ry + 16} style={paint('pl-sun', 0.22)} />}
      <ellipse cx="0" cy="6" rx={rx + 9} ry={ry + 7} style={paint('pl-white', 0.65)} />
      <ellipse cx="0" cy="6" rx={rx} ry={ry} style={paint('pl-sand-shade')} />
      <ellipse cx="0" cy="0" rx={rx} ry={ry} style={paint('pl-sand')} />
      <ellipse cx="0" cy="-3" rx={rx * 0.78} ry={ry * 0.62} style={paint('p-tint')} />
      {/* the motif stands on the island: its ground line (y 78) on the island's middle */}
      <g transform="translate(-62.5 -97.5) scale(1.25)">
        <Motif ground={false} />
      </g>
      {current && (
        <>
          <ellipse className="here-ring" cx="0" cy="4" rx={rx + 14} ry={ry + 11} style={line('pl-sun', 5)} />
          <g transform={`translate(0 ${-106})`}>
            <path d="M0 0 C -9 -11, -15 -18, -15 -27 a15 15 0 0 1 30 0 c0 9 -6 16 -15 27 z" style={paint('pl-sun')} />
            <path d="M0 -36 l3 6.2 l6.8 .9 l-5 4.7 l1.2 6.7 L0 -20.6 l-6 3.1 l1.2 -6.7 l-5 -4.7 l6.8 -.9 z" style={paint('pl-night')} />
          </g>
        </>
      )}
      {filled !== null && (
        <g data-pebbles={filled}>
          {Array.from({ length: 5 }, (_, i) => (
            <circle
              key={i}
              cx={(i - 2) * 15}
              cy={ry + 24}
              r="5.5"
              className={i < filled ? 'on' : undefined}
              style={i < filled ? { fill: 'var(--p-mid)', stroke: 'var(--pl-white)', strokeWidth: 2 } : { fill: 'var(--pl-white)', stroke: 'var(--pl-line)', strokeWidth: 2 }}
            />
          ))}
        </g>
      )}
    </g>
  );
}

function Sea({ w, h, boat, k, current, progress, spots, bend }: {
  w: number; h: number; boat: { x: number; y: number }; k: number; current?: TopicFamily | null;
  progress?: Partial<Record<TopicFamily, number>>; spots: Readonly<Record<TopicFamily, Spot>>; bend: number;
}) {
  const stripes: number[] = [];
  for (let x = -h; x < w; x += 46) stripes.push(x);
  return (
    <>
      <rect width={w} height={h} style={paint('pl-sea-wash')} />
      <g style={line('pl-white', 10, { strokeOpacity: 0.28, strokeLinecap: 'butt' })}>
        {stripes.map((x) => (
          <path key={x} d={`M${x} ${h} L${x + h} 0`} />
        ))}
      </g>
      <g style={line('pl-sea-light', 3)}>
        {[[0.08, 0.86], [0.42, 0.9], [0.74, 0.84], [0.58, 0.1], [0.2, 0.12], [0.94, 0.5]].map(([fx, fy], i) => (
          <path key={i} d={`M${(fx * w).toFixed(0)} ${(fy * h).toFixed(0)} q6 -6 12 0 t12 0`} />
        ))}
      </g>
      <path d={routePath(spots, bend)} style={line('pl-white', 5, { strokeDasharray: '0.1 13' })} />
      <Sailboat x={boat.x} y={boat.y} k={0.62} />
      {MAP_ORDER.map((fam) => (
        <Island key={fam} family={fam} spot={spots[fam]} k={k} current={current === fam} progress={progress?.[fam]} />
      ))}
    </>
  );
}

function pct(v: number, of: number): string {
  return `${((v / of) * 100).toFixed(2)}%`;
}

/** The sea map of the five places. */
export default function SeaMap({ current = null, progress, labels, idle = false, label, className = '' }: SeaMapProps) {
  const a11y = label ? { role: 'img' as const, 'aria-label': label } : { 'aria-hidden': true as const, focusable: 'false' as const };
  const base = placeVars('algebra');
  const below = (k: number, withPebbles: boolean) => (ISLAND.ry + 10 + (withPebbles ? 26 : 0)) * k;
  return (
    <div className={`${s.mapBox} ${className}`.trim()} data-sea-map="">
      <div className={`${s.mapFrame} ${idle ? s.idle : ''} overflow-hidden rounded-card`.trim()}>
        <div className="absolute inset-0" {...a11y}>
          <svg viewBox={`0 0 ${WIDE.w} ${WIDE.h}`} className={s.mapWide} style={base} data-layout="wide" aria-hidden="true" focusable="false">
            <Sea w={WIDE.w} h={WIDE.h} boat={{ x: 500, y: 266 }} k={1} current={current} progress={progress} spots={MAP_SPOTS.wide} bend={46} />
          </svg>
          <svg viewBox={`0 0 ${NARROW.w} ${NARROW.h}`} className={s.mapNarrow} style={base} data-layout="narrow" aria-hidden="true" focusable="false">
            <Sea w={NARROW.w} h={NARROW.h} boat={{ x: 548, y: 424 }} k={0.92} current={current} progress={progress} spots={MAP_SPOTS.narrow} bend={36} />
          </svg>
        </div>
        {labels &&
          MAP_ORDER.map((fam) => {
            const node = labels[fam];
            if (node === undefined || node === null) return null;
            const peb = progress?.[fam] !== undefined;
            const up = fam === current ? ART.upHere : ART.up;
            const w = MAP_SPOTS.wide[fam];
            const n = MAP_SPOTS.narrow[fam];
            const style = {
              '--xw': pct(w.x, WIDE.w),
              '--yw': pct(w.y + below(1, peb), WIDE.h),
              '--xn': pct(n.x, NARROW.w),
              '--yn': pct(n.y + below(0.92, peb), NARROW.h),
              '--reach-uw': cq(below(1, peb) + up, WIDE.w),
              '--reach-ww': cq(ART.w, WIDE.w),
              '--reach-un': cq(below(0.92, peb) + up * 0.92, NARROW.w),
              '--reach-wn': cq(ART.w * 0.92, NARROW.w),
            } as CSSProperties;
            return (
              <div key={fam} className={s.mapLabel} style={style} data-map-label={fam}>
                {node}
              </div>
            );
          })}
      </div>
    </div>
  );
}
