'use client';

/**
 * The listing grid (design 1d): up to 12 chips in rows, each a number. A chip that drops
 * out is struck through and fades, with its reason under it ("3 × 9"); kept chips are
 * counted 1, 2, 3 … with small numbers under them.
 */

import { chipKey } from '@/lib/living/counting/types';
import type { CountBoardState } from '@/lib/living/counting/state';
import type { Fonts, GridGeom } from './layout';

interface Props {
  list: string;
  numbers: number[];
  state: CountBoardState;
  g: GridGeom;
  f: Fonts;
  /** Struck chips' notes: number → "3 × 9". */
  notes?: Map<number, string>;
}

export default function ListGrid({ list, numbers, state, g, f, notes }: Props) {
  return (
    <div className="relative font-display" style={{ width: g.width, height: g.height }}>
      {numbers.map((n, i) => {
        const key = chipKey(list, n);
        const row = Math.floor(i / g.perRow);
        const col = i % g.perRow;
        const struck = state.struck.has(key);
        const tally = state.tally.get(key);
        const lit = state.lit.has(key);
        const note = struck ? notes?.get(n) : undefined;
        return (
          <div
            key={n}
            data-chip={key}
            className="absolute"
            style={{ left: col * (g.chipW + g.gap), top: row * (g.chipH + g.noteH + g.gap), width: g.chipW }}
          >
            <div
              className={`relative flex items-center justify-center rounded-lg border-2 font-extrabold ${lit ? 'border-action bg-action-soft' : 'border-line bg-card'} text-ink`}
              style={{ height: g.chipH, fontSize: f.chip, opacity: struck ? 0.45 : 1, transition: 'opacity 400ms' }}
            >
              {n}
              <span
                data-k={`struck:${key}`}
                aria-hidden="true"
                className="absolute bg-retry"
                style={{ left: '12%', right: '12%', top: '50%', height: 3, borderRadius: 2, transform: 'rotate(-12deg)', transformOrigin: '0 50%', visibility: struck ? 'visible' : 'hidden' }}
              />
            </div>
            {g.noteH > 0 && (
              <div className="whitespace-nowrap text-center font-bold leading-none text-ink-muted" style={{ height: g.noteH, fontSize: f.label, paddingTop: Math.round(f.label * 0.2) }}>
                <span data-k={`tally:${key}`} style={{ visibility: tally !== undefined || note ? 'visible' : 'hidden' }}>
                  {note ?? (tally !== undefined ? tally : '')}
                </span>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
