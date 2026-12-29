import type { CSSProperties } from 'react';

// A pencil line along an SVG path that draws itself once, like a pencil
// stroke (learn.html: the path between the stops). The part of the route not
// walked yet is a dotted "not yet" trail under it.
//
//   <PencilPath viewBox="0 0 400 120" d="M20 100C120 10 260 120 380 20" done={0.6} />
//   <PencilPath viewBox="0 0 200 60" d="M10 30H190" tone="topic" className="t-algebra" />
//   <PencilPath viewBox="…" d="…" draw={false} rough />  still, with the pencil filter
//
// Motion: the line draws on in 600ms when it first appears (CSS
// stroke-dashoffset, no JavaScript). Under prefers-reduced-motion it is drawn
// at once. To draw it again (a stop was just completed), give it a new `key`.
//
// The pencil filter (`#rough`, from <RoughFilter />) is opt-in (`rough`) and is
// never put on a moving element, so it only applies when `draw` is false. It
// suits a path drawn at full size or larger: shrunk below about 1:1 the line
// starts to break up. Stops, labels and the current-stop marker are the page's
// own markup on top of this.

export interface PencilPathProps {
  /** SVG path data, in viewBox units. */
  d: string;
  viewBox: string;
  /** How much of the path is drawn in pencil, 0 to 1. Default 1 (all of it). */
  done?: number;
  /** Show the dotted trail for the part not drawn yet. Default true. */
  trail?: boolean;
  /** Draw on when it first appears. Default true. */
  draw?: boolean;
  /** Pencil colour: ink (default), action, or the topic's deep colour (inside a `.t-<family>`). */
  tone?: 'ink' | 'action' | 'topic';
  /** Line width in viewBox units. Default 3.5. */
  strokeWidth?: number;
  /** The pencil filter (only when `draw` is false). Default false. */
  rough?: boolean;
  width?: number | string;
  height?: number | string;
  preserveAspectRatio?: string;
  className?: string;
  /** Spoken description; leave out when the path is decoration (the usual case). */
  title?: string;
}

const TONE = {
  ink: 'stroke-ink',
  action: 'stroke-action',
  topic: 'stroke-[color:var(--t-deep,var(--color-ink))]',
} as const;

export default function PencilPath({
  d,
  viewBox,
  done = 1,
  trail = true,
  draw = true,
  tone = 'ink',
  strokeWidth = 3.5,
  rough = false,
  width = '100%',
  height,
  preserveAspectRatio,
  className = '',
  title,
}: PencilPathProps) {
  const part = Math.max(0, Math.min(1, Number.isFinite(done) ? done : 0));
  const useRough = rough && !draw;
  const a11y = title ? { role: 'img' as const, 'aria-label': title } : { 'aria-hidden': true as const, focusable: 'false' as const };
  // pathLength=1 makes the dash pattern a fraction of the whole path: a dash of
  // `part` and a gap longer than the path shows exactly that share of it.
  const drawStyle = { '--pp-from': part } as CSSProperties;

  return (
    <svg
      viewBox={viewBox}
      width={width}
      height={height}
      preserveAspectRatio={preserveAspectRatio}
      fill="none"
      overflow="visible"
      className={`block ${className}`}
      {...a11y}
    >
      {trail && part < 1 ? (
        <path
          d={d}
          className="stroke-ink-muted/50"
          strokeWidth={strokeWidth * 0.85}
          strokeLinecap="round"
          strokeDasharray={`${(strokeWidth * 0.6).toFixed(2)} ${(strokeWidth * 3.2).toFixed(2)}`}
        />
      ) : null}
      {part > 0 ? (
        <path
          d={d}
          pathLength={1}
          className={`${TONE[tone]} ${draw ? 'motion-safe:animate-pencil-draw' : ''}`}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeDasharray={`${part} 2`}
          strokeDashoffset={0}
          filter={useRough ? 'url(#rough)' : undefined}
          style={drawStyle}
        />
      ) : null}
    </svg>
  );
}
