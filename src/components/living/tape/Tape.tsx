'use client';

/**
 * One tape (bar) for the bar-model and fractions boards, drawn the same way on both:
 * left-aligned, 36 px tall, 8 px corners, a 2 px ink outline, 2 px cuts between parts,
 * part labels in the label type, and tones with fixed meanings (src/lib/living/tape/layout.ts).
 *
 * It only draws. A board animates it with GSAP through the data attributes:
 *   [data-tape="<bar id>"]   the bar
 *   [data-part="<part id>"]  each part (its tone, label and counters inside)
 *   [data-cut="<part id>"]   the cut on the left edge of each part after the first
 * Ids stay the same across moves, so a part that is relabelled or recoloured is the
 * same element. Reduced motion needs nothing here: a board that does not animate
 * still gets the finished picture.
 */

import type { CSSProperties } from 'react';
import { partBoxes, type TapeBar, type TapeTone } from '@/lib/living/tape/layout';

export const TAPE_HEIGHT_PX = 36;

/** The cut between two parts: darker than the line colour, so cuts show on tinted parts too. */
const CUT = 'color-mix(in srgb, var(--color-ink) 40%, transparent)';

const FILL: Record<TapeTone, string> = {
  plain: 'var(--color-card)',
  a: 'color-mix(in srgb, var(--color-action) 38%, var(--color-card))',
  b: 'color-mix(in srgb, var(--color-strong) 30%, var(--color-card))',
  taken: 'color-mix(in srgb, var(--color-star) 30%, var(--color-card))',
  unknown: 'var(--color-card)',
  check: 'var(--color-success-soft)',
};

const TEXT: Record<TapeTone, string> = {
  plain: 'var(--color-ink)',
  a: 'color-mix(in srgb, var(--color-action-dark) 60%, var(--color-ink))',
  b: 'color-mix(in srgb, var(--color-strong) 60%, var(--color-ink))',
  taken: 'var(--color-hint-ink)',
  unknown: 'var(--color-ink-muted)',
  check: 'var(--color-success)',
};

export interface TapeProps {
  bar: TapeBar;
  /** px per unit of size: the same number for every bar drawn together, so equal sizes line up. */
  pxPerUnit: number;
  /** Width kept for the bar's name on the left, so bars drawn together start in one column. */
  nameWidth?: number;
  /**
   * The outline's width in px (default 2). A board drawn larger as a whole (the bar board on
   * the lesson stage) passes a thinner one, so the outline stays a pen line when enlarged.
   */
  line?: number;
  /**
   * The part labels' size in px (default 13). The bar board's newer scenes write every number
   * a child reads at least 20px on a phone.
   */
  labelPx?: number;
  /**
   * The name's size in px (default 14). A name too long for the column at 14px (the bar board's
   * "Siddharth") is drawn smaller and uses the column's padding, never cut short.
   */
  namePx?: number;
  className?: string;
}

export default function Tape({ bar, pxPerUnit, nameWidth = 0, line, labelPx, namePx, className }: TapeProps) {
  const boxes = partBoxes(bar, pxPerUnit);
  const total = boxes.length > 0 ? boxes[boxes.length - 1].x + boxes[boxes.length - 1].w : 0;
  const edge = line ?? 2;
  return (
    <div className={`flex items-center ${className ?? ''}`} data-tape={bar.id}>
      {nameWidth > 0 && (
        <div className="shrink-0 pr-2 text-right text-[14px] font-extrabold text-ink" style={{ width: nameWidth, ...(namePx !== undefined ? { fontSize: namePx, paddingRight: 4 } : {}) }}>
          {bar.name}
        </div>
      )}
      <div
        className="relative shrink-0 rounded-[8px] border-2 border-ink overflow-hidden bg-card"
        style={{ width: total + 2 * edge, height: TAPE_HEIGHT_PX + 2 * edge, ...(line !== undefined ? { borderWidth: line } : {}) }}
      >
        {bar.parts.map((p, i) => {
          const box = boxes[i];
          const tone: TapeTone = p.tone ?? 'plain';
          const style: CSSProperties = {
            left: box.x,
            width: box.w,
            height: TAPE_HEIGHT_PX,
            background: FILL[tone],
            color: TEXT[tone],
            outline: tone === 'unknown' ? '2px dashed var(--color-ink-muted)' : undefined,
            outlineOffset: tone === 'unknown' ? -5 : undefined,
          };
          return (
            <div key={p.id} data-part={p.id} className="absolute top-0 flex items-center justify-center overflow-hidden" style={style}>
              {i > 0 && <span data-cut={p.id} aria-hidden="true" className="absolute left-0 top-0 h-full w-[2px]" style={{ background: CUT }} />}
              {p.counters !== undefined && p.counters > 0 ? (
                <span className="flex flex-wrap items-center justify-center gap-[2px] px-[2px]" aria-label={`${p.counters} counters`}>
                  {Array.from({ length: p.counters }, (_, k) => (
                    <span key={k} className="block h-[7px] w-[7px] rounded-full" style={{ background: TEXT[tone] }} />
                  ))}
                </span>
              ) : (
                p.label !== undefined && box.w >= 18 && (
                  <span className="text-[13px] font-extrabold leading-none whitespace-nowrap" style={labelPx !== undefined ? { fontSize: labelPx } : undefined}>{p.label}</span>
                )
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

/** A brace under (or over) part of a bar, with its label: "104 marbles", "1 whole". */
export function TapeBrace({ x, w, label, over = false }: { x: number; w: number; label: string; over?: boolean }) {
  return (
    <div className="relative" style={{ marginLeft: x, width: w }} data-brace="">
      <svg width={w} height={12} viewBox={`0 0 ${w} 12`} aria-hidden="true" style={{ display: 'block', transform: over ? 'scaleY(-1)' : undefined }}>
        <path
          d={`M1 1 Q1 6 ${w / 4} 6 L${w / 2 - 4} 6 Q${w / 2} 6 ${w / 2} 11 Q${w / 2} 6 ${w / 2 + 4} 6 L${(3 * w) / 4} 6 Q${w - 1} 6 ${w - 1} 1`}
          fill="none"
          stroke="var(--color-ink)"
          strokeWidth={2}
          strokeLinecap="round"
        />
      </svg>
      <div className="text-center text-[13px] font-extrabold text-ink leading-tight">{label}</div>
    </div>
  );
}
