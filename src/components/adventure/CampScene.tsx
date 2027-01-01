'use client';

import { WINDOW_COUNT } from '@/lib/adventure/landmark';
import s from './adventure.module.css';

// Camp at dusk (design/adventure/mockups/camp.html): the tent, the child's pennant, a
// small fire and the topic's lighthouse across the water with five windows. The windows
// lit are the topic's mastery band, exactly as MasteryDots shows it (campLandmark()).
// A window that has just been earned glows on once (`newFrom`); under reduced motion it
// is simply lit. Drawn in code from the look's tokens; decorative (aria-hidden): the
// words on the camp card say everything the picture shows.

const C = {
  sky: 'var(--color-night)',
  sky2: 'var(--color-night-2)',
  sea: 'var(--color-topic-algebra-deep)',
  ground: 'color-mix(in srgb, var(--color-night-2) 70%, var(--color-topic-shape-deep))',
  card: 'var(--color-card)',
  ink: 'var(--color-ink)',
  gold: 'var(--color-sparky)',
  goldEdge: 'var(--color-sparky-gold-edge)',
  tent: 'var(--color-topic-number)',
  tentDeep: 'var(--color-topic-number-deep)',
  flag: 'var(--color-action)',
  tower: 'var(--color-card)',
  band: 'var(--color-retry)',
};

const STARS: ReadonlyArray<readonly [number, number, number]> = [
  [30, 22, 1.4], [74, 40, 1], [118, 16, 1.6], [170, 34, 1.1], [214, 14, 1.3], [250, 44, 0.9], [300, 24, 1.5], [340, 52, 1],
];

export default function CampScene({ windows, newFrom, initial }: {
  /** Windows lit now (0 to 5). */
  windows: number;
  /** When a window was just earned: how many were lit before (they glow on from here). */
  newFrom?: number;
  /** The child's initial for the pennant. */
  initial: string;
}) {
  const lit = Math.max(0, Math.min(WINDOW_COUNT, Math.round(windows)));
  const before = newFrom === undefined ? lit : Math.max(0, Math.min(lit, newFrom));
  const letter = initial.slice(0, 1).toUpperCase();

  return (
    <svg viewBox="0 0 360 200" preserveAspectRatio="xMidYMax slice" className="block w-full h-full" aria-hidden="true" focusable="false">
      <rect x="0" y="0" width="360" height="200" style={{ fill: C.sky }} />
      <rect x="0" y="90" width="360" height="110" style={{ fill: C.sky2 }} />
      {STARS.map(([x, y, r]) => (
        <circle key={`${x}-${y}`} cx={x} cy={y} r={r} style={{ fill: C.card, fillOpacity: 0.8 }} />
      ))}

      {/* The water and the lighthouse on its rock */}
      <rect x="180" y="132" width="180" height="68" style={{ fill: C.sea }} />
      <path d="M252 150c8-10 52-10 62 0v8h-62z" style={{ fill: C.ground }} />
      {before < lit ? (
        <g className={s.ray}>
          <path d="M283 52 352 30v42z" style={{ fill: C.gold, fillOpacity: 0.35 }} />
          <path d="M283 52 214 30v42z" style={{ fill: C.gold, fillOpacity: 0.35 }} />
        </g>
      ) : null}
      <path d="M270 150 276 56h14l6 94z" style={{ fill: C.tower, stroke: C.ink, strokeWidth: 2, strokeLinejoin: 'round' }} />
      <path d="M273.4 108h19.2l.9 12h-21z" style={{ fill: C.band }} />
      <path d="M272 44h22l-3 12h-16z" style={{ fill: C.ink }} />
      <path d="M276 44l7-10 7 10z" style={{ fill: C.band, stroke: C.ink, strokeWidth: 1.5, strokeLinejoin: 'round' }} />
      {Array.from({ length: WINDOW_COUNT }, (_, i) => {
        // Window 1 at the bottom, window 5 at the top.
        const y = 136 - i * 17;
        const on = i < lit;
        const fresh = on && i >= before;
        return (
          <g key={i} data-window={on ? (fresh ? 'new' : 'lit') : 'dark'}>
            <rect x="279" y={y} width="8" height="9" rx="2" style={{ fill: C.sky2, stroke: C.ink, strokeWidth: 1.2 }} />
            {on ? (
              <rect x="279" y={y} width="8" height="9" rx="2" className={fresh ? s.lit : undefined} style={{ fill: C.gold, stroke: C.goldEdge, strokeWidth: 1.2 }} />
            ) : null}
          </g>
        );
      })}

      {/* The camp: ground, tent, pennant, fire */}
      <path d="M0 150c60-18 130-18 196 0v50H0z" style={{ fill: C.ground }} />
      <path d="M30 160 70 104l40 56z" style={{ fill: C.tent, stroke: C.ink, strokeWidth: 2.2, strokeLinejoin: 'round' }} />
      <path d="M70 104 60 160h20z" style={{ fill: C.tentDeep }} />
      <path d="M124 160V112" style={{ stroke: C.ink, strokeWidth: 2.4, strokeLinecap: 'round' }} />
      <path d="M125 112h24l-6 8 6 8h-24z" style={{ fill: C.flag, stroke: C.ink, strokeWidth: 1.6, strokeLinejoin: 'round' }} />
      {letter ? (
        <text x="135" y="124" textAnchor="middle" style={{ fill: C.card, fontFamily: 'var(--font-fredoka), sans-serif', fontSize: 10, fontWeight: 700 }}>
          {letter}
        </text>
      ) : null}
      <path d="M150 166l26-6M152 160l24 7" style={{ stroke: 'var(--pl-wood, var(--color-ink))', strokeWidth: 4, strokeLinecap: 'round' }} />
      <path className={s.flame} d="M163 160c-8-6-6-16 1-24 1 7 7 8 7 15 0 5-3 8-8 9z" style={{ fill: C.gold, stroke: C.goldEdge, strokeWidth: 1.4, strokeLinejoin: 'round' }} />
    </svg>
  );
}
