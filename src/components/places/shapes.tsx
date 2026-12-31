import { useId, type ReactNode } from 'react';
import s from './places.module.css';
import { line, paint, placeVars, type PlaceKey } from './palette';

// Shared drawing parts for the five places, and the one frame that turns a
// place's artwork into each variant (hero, card, band, thumb, emblem).
//
// Every place draws its scene ONCE, in hero coordinates (800 × 400). The other
// variants are windows onto that same drawing with less detail, so a place
// looks the same at every size. Its emblem is a separate small motif drawn
// from the same shapes, on a 100 × 100 disc.

export type PlaceVariant = 'hero' | 'card' | 'band' | 'thumb' | 'emblem';

/** How much small detail to draw: birds, ripples and glints only at `full`. */
export type Detail = 'full' | 'mid' | 'low';

/** A window onto the 800 × 400 scene: x, y, width, height. */
export type Box = readonly [number, number, number, number];

export interface PlaceArt {
  key: PlaceKey;
  /** The place's name, shown only on the signpost inside the hero picture. */
  name: string;
  /** The whole scene in 800 × 400 coordinates. `sign`: draw the signpost. */
  Scene: (p: { detail: Detail; sign: boolean }) => JSX.Element;
  /**
   * The emblem's drawing, in a 100 × 100 box. With `ground` it fills the disc's
   * lower part with its own ground; without, it stands on y 78 between x 10 and
   * 90 (a map island is its ground).
   */
  Motif: (p: { ground: boolean }) => JSX.Element;
  /** Windows onto the scene for the smaller variants. */
  crops: { card: Box; band: Box; thumb: Box };
}

export interface PlaceProps {
  /** Which crop: `hero` (Home's big scene), `card` (a card top), `band` (a wide strip, art on the right), `thumb`, `emblem`. Default `card`. */
  variant?: PlaceVariant;
  /** Spoken name. Without it the picture is decorative (aria-hidden), which is right almost everywhere. */
  label?: string;
  /** Gentle idle motion (boat, waves), only under prefers-reduced-motion: no-preference. Default off. */
  idle?: boolean;
  /** Which side of the scene stays in view when the box crops it. Default `end` for hero and band (the main object is on the right), `center` otherwise. */
  align?: 'start' | 'center' | 'end';
  /** Emblem size in px (default 48). The other variants fill their box: size the box. */
  size?: number;
  /**
   * `hero` only: draw the signpost with the place's name (default true). Home's hero
   * passes false and stands a PlaceSign in its corner instead, because the drawn
   * board's words shrink to about 7px on a phone and sit behind the card on a laptop.
   */
  sign?: boolean;
  className?: string;
}

/** Class names for the optional idle motion (see places.module.css). */
export const motion = { bob: s.bob, drift: s.drift, driftSlow: s.driftSlow } as const;

const ALIGN = { start: 'xMin', center: 'xMid', end: 'xMax' } as const;

function a11y(label?: string) {
  return label ? { role: 'img' as const, 'aria-label': label } : { 'aria-hidden': true as const, focusable: 'false' as const };
}

/** Draws one place in one variant. Each place file wraps this. */
export function PlaceFrame({ art, variant = 'card', label, idle = false, align, size = 48, sign = true, className = '' }: PlaceProps & { art: PlaceArt }) {
  const idleCls = idle ? s.idle : '';
  const clipId = useId().replace(/:/g, '');
  const style = placeVars(art.key);
  const common = { 'data-place': art.key, 'data-variant': variant, style, ...a11y(label) };

  if (variant === 'emblem') {
    return (
      <svg viewBox="0 0 100 100" width={size} height={size} {...common} className={`shrink-0 ${idleCls} ${className}`.trim()}>
        <EmblemDisc clipId={`${clipId}-disc`}>
          <art.Motif ground />
        </EmblemDisc>
      </svg>
    );
  }

  if (variant === 'band') {
    // The picture keeps its proportions on the right; its sky, sea and ground run
    // on to the left edge (scenes draw those layers from x = FAR_LEFT).
    const [x, y, w, h] = art.crops.band;
    return (
      <svg {...common} className={`${s.svg} ${idleCls} ${className}`.trim()}>
        <rect width="100%" height="100%" style={paint('p-sky')} />
        <svg viewBox={`${x} ${y} ${w} ${h}`} preserveAspectRatio={`${ALIGN[align ?? 'end']}YMid meet`} width="100%" height="100%" overflow="visible">
          <art.Scene detail="mid" sign={false} />
        </svg>
      </svg>
    );
  }

  const box: Box = variant === 'hero' ? [0, 0, 800, 400] : art.crops[variant];
  const detail: Detail = variant === 'hero' ? 'full' : variant === 'card' ? 'mid' : 'low';
  const al = align ?? (variant === 'hero' ? 'end' : 'center');
  return (
    <svg viewBox={box.join(' ')} preserveAspectRatio={`${ALIGN[al]}YMid slice`} {...common} className={`${s.svg} ${idleCls} ${className}`.trim()}>
      <art.Scene detail={detail} sign={variant === 'hero' && sign} />
    </svg>
  );
}

/** The round badge behind an emblem's motif. */
export function EmblemDisc({ children, clipId }: { children: ReactNode; clipId: string }) {
  return (
    <>
      <clipPath id={clipId}>
        <circle cx="50" cy="50" r="48" />
      </clipPath>
      <circle cx="50" cy="50" r="48" style={paint('p-wash')} />
      <g clipPath={`url(#${clipId})`}>{children}</g>
      <circle cx="50" cy="50" r="46" style={line('p-tint', 4)} />
    </>
  );
}

// ── Drawing helpers ──────────────────────────────────────────────────────────

/** Sky, sea and ground layers start this far left, so the `band` variant can run them to its left edge. */
export const FAR_LEFT = -8000;
/** ...and end this far right. */
export const FAR_RIGHT = 860;

/** A band of water or sand with a smooth wavy top edge, from x0 to x1, down to `bottom`. */
export function wavePath(x0: number, x1: number, y: number, amp: number, period: number, bottom: number): string {
  let d = `M${x0} ${y}`;
  const half = period / 2;
  for (let x = x0; x < x1; x += period) d += ` q${period / 4} ${-amp} ${half} 0 t${half} 0`;
  return `${d} V${bottom} H${x0} Z`;
}

/** Points along the two sloping sides of a tower, for a stripe from y1 to y2. */
export function taper(cx: number, baseY: number, baseHalf: number, topY: number, topHalf: number, y1: number, y2: number): string {
  const half = (y: number) => baseHalf + ((topHalf - baseHalf) * (baseY - y)) / (baseY - topY);
  return `${cx - half(y1)},${y1} ${cx + half(y1)},${y1} ${cx + half(y2)},${y2} ${cx - half(y2)},${y2}`;
}

export function Sun({ cx, cy, r, rings = 2 }: { cx: number; cy: number; r: number; rings?: number }) {
  return (
    <g>
      {rings > 1 && <circle cx={cx} cy={cy} r={r * 1.9} style={paint('pl-glow', 0.55)} />}
      {rings > 0 && <circle cx={cx} cy={cy} r={r * 1.42} style={paint('pl-glow')} />}
      <circle cx={cx} cy={cy} r={r} style={paint('pl-sun')} />
      <circle cx={cx - r * 0.32} cy={cy - r * 0.34} r={r * 0.22} style={paint('pl-white', 0.35)} />
    </g>
  );
}

/** A soft white cloud, about 90 × 30 at scale 1, sitting on (x, y). */
export function Cloud({ x, y, k = 1, opacity = 0.92 }: { x: number; y: number; k?: number; opacity?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${k})`} style={paint('pl-white', opacity)}>
      <path d="M-44 0 a14 14 0 0 1 14 -14 a18 18 0 0 1 32 -8 a16 16 0 0 1 28 10 a12 12 0 0 1 14 12 z" />
    </g>
  );
}

/** A little gull: two curved strokes. */
export function Bird({ x, y, k = 1 }: { x: number; y: number; k?: number }) {
  return (
    <path
      transform={`translate(${x} ${y}) scale(${k})`}
      d="M-9 0 q4.5 -6 9 0 q4.5 -6 9 0"
      style={line('pl-ink-soft', 2.2)}
    />
  );
}

/** Short white glints on water or sand. */
export function Glints({ points, opacity = 0.7 }: { points: ReadonlyArray<readonly [number, number, number]>; opacity?: number }) {
  return (
    <g style={line('pl-white', 3, { strokeOpacity: opacity })}>
      {points.map(([x, y, w], i) => (
        <path key={i} d={`M${x} ${y} h${w}`} />
      ))}
    </g>
  );
}

/** A flag on a pole planted at (x, y). */
export function Flag({ x, y, h = 46, tone = 'pl-night', dot }: { x: number; y: number; h?: number; tone?: string; dot?: string }) {
  return (
    <g>
      <path d={`M${x} ${y} V${y - h}`} style={line('pl-ink', 3)} />
      <path d={`M${x + 1} ${y - h} l24 8 l-24 8 z`} style={paint(tone)} />
      {dot && <circle cx={x + 9} cy={y - h + 8} r="3" style={paint(dot)} />}
      <circle cx={x} cy={y - h - 1} r="2.6" style={paint('pl-sun')} />
    </g>
  );
}

/**
 * A wooden signpost planted at (x, y), its board pointing `to` one side, with the
 * place's name on it. The only words in any scene.
 */
export function Signpost({
  x,
  y,
  text,
  to = 'left',
  mount = 'post',
}: {
  x: number;
  y: number;
  text: string;
  to?: 'left' | 'right' | 'none';
  /** `post`: planted in the ground at (x, y). `struts`: two short legs standing on (x, y), for a sign on a roof. */
  mount?: 'post' | 'struts';
}) {
  const w = Math.round(text.length * 12.4 + 36);
  const h = 38;
  const top = mount === 'post' ? y - 84 : y - 18 - h;
  const dir = to === 'left' ? -1 : to === 'right' ? 1 : 0;
  // Board centred on the post, its point sticking out on the `to` side.
  const x0 = x - w / 2;
  const x1 = x + w / 2;
  const tip = dir === 0 ? `M${x0} ${top + h}` : dir < 0 ? `M${x0} ${top} L${x0 - 14} ${top + h / 2} L${x0} ${top + h}` : `M${x1} ${top} L${x1 + 14} ${top + h / 2} L${x1} ${top + h}`;
  const board = dir === 0
    ? `M${x0 + 6} ${top} H${x1 - 6} a6 6 0 0 1 6 6 V${top + h - 6} a6 6 0 0 1 -6 6 H${x0 + 6} a6 6 0 0 1 -6 -6 V${top + 6} a6 6 0 0 1 6 -6 Z`
    : dir < 0
    ? `${tip} H${x1 - 6} a6 6 0 0 0 6 -6 V${top + 6} a6 6 0 0 0 -6 -6 Z`
    : `${tip} H${x0 + 6} a6 6 0 0 1 -6 -6 V${top + 6} a6 6 0 0 1 6 -6 Z`;
  return (
    <g>
      {mount === 'post' ? (
        <rect x={x - 3.5} y={top + 10} width="7" height={y - top - 10} rx="2" style={paint('pl-wood')} />
      ) : (
        <path d={`M${x - w / 3} ${y} V${top + h} M${x + w / 3} ${y} V${top + h}`} style={line('pl-wood', 5)} />
      )}
      <path d={board} transform="translate(0 3)" style={paint('pl-ink', 0.12)} />
      <path d={board} style={paint('pl-white')} />
      <text
        x={x}
        y={top + h / 2 + 7.5}
        textAnchor="middle"
        className="font-display"
        style={{ fill: 'var(--p-deep)', fontSize: 21, fontWeight: 600 }}
      >
        {text}
      </text>
    </g>
  );
}
