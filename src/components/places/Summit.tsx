import { line, paint } from './palette';
import { Peak } from './ShapePeaks';

// The IPM Summit: the emblem for tests (mock tests, past papers). Tests are calm
// in every look, so the summit is an emblem only, never a scene: one night-blue
// peak with a snow cap, a gold flag on top and a few stars.

export function SummitMotif({ ground = true }: { ground?: boolean }) {
  return (
    <g>
      <g style={paint('pl-sun')}>
        <path d="M22 26 l2 5 l5 2 l-5 2 l-2 5 l-2 -5 l-5 -2 l5 -2 z" />
        <circle cx="80" cy="34" r="2.4" />
        <circle cx="30" cy="52" r="1.8" />
      </g>
      <Peak x={52} top={24} x0={14} x1={92} base={82} lit="p-mid" shade="p-shade" snow={0.3} />
      <path d="M52 25 V8" style={line('pl-ink', 2.4)} />
      <path d="M53 8 l15 5 l-15 5 z" style={paint('pl-sun')} />
      {ground && <path d="M0 80 C 30 76, 70 76, 100 80 V100 H0 Z" style={paint('p-tint')} />}
    </g>
  );
}

/** A small island with a flag: the emblem for a place that has no picture yet. */
export function NeutralMotif({ ground = true }: { ground?: boolean }) {
  return (
    <g>
      {ground && <path d="M0 72 q12 -4 25 0 t25 0 t25 0 t25 0 V100 H0 Z" style={paint('pl-sea-light')} />}
      <path d="M20 74 C 30 58, 70 58, 80 74 Z" style={paint('pl-sand')} />
      <path d="M50 62 V30" style={line('pl-ink', 2.6)} />
      <path d="M51 30 l18 6 l-18 6 z" style={paint('p-mid')} />
    </g>
  );
}
