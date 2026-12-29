'use client';

/**
 * Page bands (design 1c): a short tower of up to three blocks, the book's pages cut by
 * how many digits they use (1 to 9, 10 to 99, 100 to P). The blocks are not to scale;
 * each shows one sample page number with one box per digit (7, 42, 150), which ties the
 * bands to the digit slots.
 */

import type { CountMiss, CountScene } from '@/lib/living/counting/types';
import type { CountBoardState } from '@/lib/living/counting/state';
import type { BandsGeom, Fonts } from './layout';

interface Props {
  scene: CountScene;
  state: CountBoardState;
  g: BandsGeom;
  f: Fonts;
  u: number;
  miss: CountMiss | null;
}

const vis = (on: boolean) => ({ visibility: on ? ('visible' as const) : ('hidden' as const) });

export default function PageBands({ scene, state, g, f, u, miss }: Props) {
  const p = scene.pages!;
  const tower = state.shown.has('tower');
  const gapX = Math.round(u * 0.5);
  return (
    <div className="relative font-display" style={{ width: g.width, height: g.height }}>
      {p.bands.map((b, i) => {
        const key = 'band:' + b.id;
        const on = state.shown.has(key);
        const litLabel = state.lit.has(`${key}:lo`) || state.lit.has(`${key}:hi`) || state.lit.has(`${key}:pages`);
        const litDigits = state.lit.has(`${key}:digits`);
        const top = i * g.blockH;
        return (
          <div key={b.id} className="absolute left-0" style={{ top, height: g.blockH, width: g.width }}>
            <div
              className={`absolute left-0 top-0 flex items-center justify-center border-2 ${on ? 'border-solid' : 'border-dashed'} ${i === 0 ? 'rounded-t-xl' : ''} ${i === p.bands.length - 1 ? 'rounded-b-xl' : ''}`}
              style={{
                width: g.blockW,
                height: g.blockH + (i < p.bands.length - 1 ? 2 : 0),
                borderColor: on ? 'var(--t-deep)' : 'var(--color-line)',
                background: on ? 'var(--t-wash)' : 'transparent',
                ...vis(tower || on),
              }}
            >
              <span data-k={key} className={`font-extrabold ${litLabel ? 'hl' : ''}`} style={{ fontSize: f.num, color: 'var(--t-deep)', ...vis(on) }}>
                {`${b.lo} to ${b.hi}`}
              </span>
            </div>
            <div className="absolute flex items-center" style={{ left: g.blockW + gapX, top: 0, height: g.blockH, gap: 4, ...vis(on) }}>
              {String(b.sample).split('').map((d, j) => (
                <span
                  key={j}
                  data-k={key}
                  className={`flex items-center justify-center rounded-md border-2 font-extrabold text-ink ${litDigits ? 'border-action bg-action-soft' : 'border-ink bg-card'}`}
                  style={{ width: g.digitBox, height: g.digitBox, fontSize: f.chip }}
                >
                  {d}
                </span>
              ))}
            </div>
            {miss?.kind === 'bandEdge' && miss.band === b.id && (
              <span
                data-miss=""
                className="absolute flex items-center justify-center rounded-md border-[3px] border-dashed border-retry bg-card px-1 font-extrabold text-ink"
                style={{ left: g.blockW + gapX + (on ? String(b.sample).length * (g.digitBox + 4) + 6 : 0), top: Math.round((g.blockH - g.digitBox) / 2), height: g.digitBox, fontSize: f.chip }}
              >
                {miss.page}
              </span>
            )}
          </div>
        );
      })}
    </div>
  );
}
