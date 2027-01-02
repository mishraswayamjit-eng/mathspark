'use client';

/**
 * Pairs (Grade 4 counting): the group as dots on a ring, the first at the top. Each dot in turn
 * draws its new lines to the dots after it; the lines being counted now are in the action
 * colour, the ones counted before stay in ink, quieter. When the lesson names the dots
 * ("A" … "H"), each letter sits just outside its dot at the label size.
 *
 * The other way round (the lines told, the dots asked), the dots arrive one at a time, each with
 * its number beside it, and each new dot draws its lines back to every dot before it.
 */

import type { CountScene } from '@/lib/living/counting/types';
import type { CountBoardState } from '@/lib/living/counting/state';
import type { Fonts, PairsGeom } from './layout';

const INK = 'var(--color-ink)';
const MUTED = 'var(--color-ink-muted)';
const ACTION = 'var(--color-action)';

interface Props {
  scene: CountScene;
  state: CountBoardState;
  g: PairsGeom;
  f: Fonts;
  u: number;
}

export default function PairsRing({ scene, state, g, f, u }: Props) {
  const p = scene.pairs!;
  const vis = (on: boolean) => ({ visibility: on ? ('visible' as const) : ('hidden' as const) });
  const fans = p.fans.map((_, i) => `fan:${i}`);
  const grow = !!p.grow;
  // Fan i: the dot it starts from and the dots it joins (after it; the other way round, before it).
  const fanFrom = (i: number) => (grow ? i + 1 : i);
  const fanTo = (i: number) => (grow ? g.pts.slice(0, i + 1) : g.pts.slice(i + 1));
  const dotShown = (i: number) => (grow ? state.shown.has(`dot:${i}`) : state.shown.has('dots'));
  const dotLit = (i: number) => state.lit.has(`fan:${grow ? i - 1 : i}`);
  return (
    <svg width={g.width} height={g.height} viewBox={`0 0 ${g.width} ${g.height}`} className="block overflow-visible font-display" aria-hidden="true">
      {fans.map((k, i) => {
        const now = state.lit.has(k);
        return (
          <g key={k} data-k={k} style={vis(state.shown.has(k))}>
            {fanTo(i).map((b, j) => (
              <line
                key={j}
                x1={g.pts[fanFrom(i)].x}
                y1={g.pts[fanFrom(i)].y}
                x2={b.x}
                y2={b.y}
                style={{ stroke: now ? ACTION : INK, strokeWidth: now ? 3 : 1.5, strokeLinecap: 'round', opacity: now ? 1 : 0.45 }}
              />
            ))}
          </g>
        );
      })}
      <g data-k="dots">
        {g.pts.map((pt, i) => {
          const now = dotLit(i);
          return (
            <g key={i} data-k={grow ? `dot:${i}` : undefined} style={vis(dotShown(i))}>
              {now && <circle cx={pt.x} cy={pt.y} r={g.dot + Math.max(3, u * 0.12)} style={{ fill: 'none', stroke: ACTION, strokeWidth: 2.5 }} />}
              <circle cx={pt.x} cy={pt.y} r={g.dot} style={{ fill: INK }} />
              {(p.names || grow) && (
                <text x={g.labels[i].x} y={g.labels[i].y} fontSize={f.label} textAnchor="middle" style={{ fill: now ? ACTION : MUTED, fontWeight: 800 }}>
                  {p.names ? p.names[i] : i + 1}
                </text>
              )}
            </g>
          );
        })}
      </g>
    </svg>
  );
}
