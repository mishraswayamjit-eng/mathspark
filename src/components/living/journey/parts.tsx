'use client';

/**
 * Pieces both journey views draw (one trip: JourneyBoard; two movers: PairBoard): the
 * colours, a brace with its total, a ring round a worked-out value, and a label.
 */

import { BOARD_W, BRACE_H, LABEL_ROW, labelTop, labelWidth, type PlacedLabel } from '@/lib/living/journey/board';
import type { JourneyLeg } from '@/lib/living/journey/types';

/** How long the token takes to drive one move, at most and at least. */
export const DRIVE_MIN_S = 1.2;
export const DRIVE_MAX_S = 2.6;
export const POP_S = 0.4;
export const TOKEN = 18;

export const FILL: Record<JourneyLeg['tone'], string> = {
  a: 'var(--color-action)',
  b: 'var(--color-strong)',
  taken: 'var(--color-star)',
};
export const PALE: Record<JourneyLeg['tone'], string> = {
  a: 'color-mix(in srgb, var(--color-action) 14%, var(--color-card))',
  b: 'var(--color-strong-soft)',
  taken: 'color-mix(in srgb, var(--color-star) 30%, var(--color-card))',
};
export const DONE: Record<JourneyLeg['tone'], string> = {
  a: 'color-mix(in srgb, var(--color-action) 32%, var(--color-card))',
  b: 'color-mix(in srgb, var(--color-strong) 30%, var(--color-card))',
  taken: 'color-mix(in srgb, var(--color-star) 55%, var(--color-card))',
};
export const INK: Record<JourneyLeg['tone'], string> = {
  a: 'var(--color-action-dark)',
  b: 'var(--color-strong)',
  taken: 'var(--color-hint-ink)',
};

export interface Box { x: number; y: number; w: number; h: number }

export function Brace({ x, w, y, text, under, ringed }: { x: number; w: number; y: number; text: string | undefined; under: boolean; ringed: boolean }) {
  const label = text ?? '?';
  const lw = labelWidth(label) + 4;
  const lx = Math.max(-x, Math.min(BOARD_W - x - lw, w / 2 - lw / 2));
  const path = `M1 1 Q1 6 ${w / 4} 6 L${w / 2 - 4} 6 Q${w / 2} 6 ${w / 2} 11 Q${w / 2} 6 ${w / 2 + 4} 6 L${(3 * w) / 4} 6 Q${w - 1} 6 ${w - 1} 1`;
  const labelY = under ? 15 : 1;
  return (
    <div className="absolute" style={{ left: x, top: y, width: w, height: BRACE_H, visibility: text === undefined ? 'hidden' : 'visible' }}>
      <svg
        width={w}
        height={12}
        viewBox={`0 0 ${w} 12`}
        aria-hidden="true"
        className="absolute left-0"
        style={{ top: under ? 1 : BRACE_H - 13, transform: under ? undefined : 'scaleY(-1)' }}
      >
        <path d={path} fill="none" stroke="var(--color-ink)" strokeWidth={2} strokeLinecap="round" />
      </svg>
      <div
        data-label={under ? 'total:time' : 'total:dist'}
        className="absolute text-center text-[13px] font-extrabold leading-none whitespace-nowrap"
        style={{ left: lx, width: lw, top: labelY, color: label === '?' ? 'var(--color-ink-muted)' : 'var(--color-ink)' }}
      >
        {label}
      </div>
      {ringed && <Ring box={{ x: lx, y: labelY, w: lw, h: 13 }} />}
    </div>
  );
}

export function Ring({ box }: { box: Box }) {
  return (
    <svg data-ring="" aria-hidden="true" className="absolute overflow-visible" style={{ left: box.x - 6, top: box.y - 5, width: box.w + 12, height: box.h + 10 }}>
      <rect
        x={1.5}
        y={1.5}
        width={box.w + 9}
        height={box.h + 7}
        rx={(box.h + 7) / 2}
        fill="none"
        stroke="var(--color-success)"
        strokeWidth={3}
        pathLength={1}
        style={{ strokeDasharray: 1 }}
      />
    </svg>
  );
}

export function Label({ p, rowY, levels, above, text, struck }: { p: PlacedLabel; rowY: number; levels: number; above: boolean; text: string | undefined; struck?: boolean }) {
  return (
    <div
      data-label={p.piece === undefined ? p.slot : undefined}
      className="absolute text-center text-[12px] font-extrabold leading-[15px] whitespace-nowrap"
      style={{
        left: p.x,
        top: labelTop(rowY, p.level, levels, above),
        width: p.w,
        visibility: text === undefined ? 'hidden' : 'visible',
        color: text === '?' || struck ? 'var(--color-ink-muted)' : 'var(--color-ink)',
        textDecoration: struck ? 'line-through' : undefined,
      }}
    >
      {text ?? ''}
    </div>
  );
}
