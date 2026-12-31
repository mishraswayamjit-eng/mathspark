'use client';

/**
 * Digit slots (design 1b): one box per place, headed Th H T O. The digits a box may hold
 * drop in under it (chips, or "1 to 9" / "0 to 9", or "2 left" along the example path),
 * then the number of choices is written large in the box. Given digits sit as tiles in a
 * pool above; a tile that is used dims. The halving check draws the whole run of n-digit
 * numbers under the boxes.
 *
 * The greatest number uses the same boxes: digits from the pool go into them for good.
 */

import { PLACE_HEADS, type ChoiceList, type CountMiss, type CountScene } from '@/lib/living/counting/types';
import type { CountBoardState } from '@/lib/living/counting/state';
import { chipsPerRow, type Fonts, type SlotsGeom } from './layout';

interface Props {
  scene: CountScene;
  state: CountBoardState;
  g: SlotsGeom;
  f: Fonts;
  u: number;
  width: number;
  miss: CountMiss | null;
}

const vis = (on: boolean) => ({ visibility: on ? ('visible' as const) : ('hidden' as const) });

export default function SlotRow({ scene, state, g, f, u, width, miss }: Props) {
  const slots = scene.slots;
  const great = scene.greatest;
  const L = slots ? slots.length : great!.digits.length;
  const pool = slots?.pool ?? great?.pool;
  const left = Math.max(0, Math.round((width - g.rowW) / 2));
  const colX = (i: number) => left + i * (g.colW + g.gapC);
  const yHead = g.poolH + g.poolNoteH;
  const yBox = yHead + g.headH;
  const yChoices = yBox + g.box + Math.round(u * 0.25);
  const yRun = yBox + g.box + g.choicesH;

  // Pool tiles that are used: the example digit (slots), or the digits placed (greatest).
  const used = new Set<number>();
  if (slots) state.example.forEach((d) => used.add(d));
  if (great) state.placed.forEach((d) => used.add(d));
  const leadId = slots?.slots[0].id;
  const zeroNote = !!slots?.pool?.includes(0) && !!leadId && state.dropped.has(leadId);

  const poolW = pool ? pool.length * g.tile + (pool.length - 1) * Math.round(u * 0.35) : 0;
  const poolLeft = Math.max(0, Math.round((width - poolW) / 2));

  const choiceView = (c: ChoiceList, colW: number) => {
    if (c.kind === 'range') return <p className="text-center font-extrabold text-ink" style={{ fontSize: f.chip }}>{`${c.lo} to ${c.hi}`}</p>;
    if (c.kind === 'left') return <p className="text-center font-bold text-ink-muted" style={{ fontSize: f.chip }}>{`${c.n} left`}</p>;
    const per = chipsPerRow(colW, u, f);
    const chipW = Math.round(f.chip * 0.62 + u * 0.55);
    const gap = Math.round(u * 0.2);
    return (
      <div className="mx-auto flex flex-wrap justify-center" style={{ width: Math.min(colW, per * (chipW + gap)), columnGap: gap, rowGap: Math.round(f.chip * 0.12) }}>
        {c.digits.map((d) => (
          <span key={d} className="flex items-center justify-center rounded-md bg-soft font-extrabold text-ink" style={{ width: chipW, height: Math.round(f.chip * 1.2), fontSize: f.chip }}>
            {d}
          </span>
        ))}
      </div>
    );
  };

  const missView = (() => {
    if (!miss || !slots) return null;
    let text: string | null = null;
    if (miss.kind === 'zeroLeads') text = miss.shown;
    if (miss.kind === 'added') text = `${slots.slots.map((s) => s.count).join(' + ')} = ${miss.sum}`;
    if (!text) return null;
    return (
      <div data-miss="" className="absolute flex items-center justify-center" style={{ left: 0, right: 0, top: yChoices, height: g.choicesH - Math.round(u * 0.25) }}>
        <span className="rounded-xl border-[3px] border-dashed border-retry bg-card px-3 font-extrabold text-ink" style={{ fontSize: f.num, lineHeight: 1.3 }}>
          {miss.kind === 'zeroLeads' ? (
            <>
              <span className="text-ink-muted" style={{ opacity: 0.55 }}>{text[0]}</span>
              {text.slice(1)}
            </>
          ) : text}
        </span>
      </div>
    );
  })();

  const run = slots?.check.kind === 'halve' ? slots.check : null;

  return (
    <div className="relative font-display" style={{ width, height: g.height }}>
      {pool && (
        <div data-k="pool" style={vis(state.shown.has('pool'))}>
          {pool.map((d, i) => {
            const x = poolLeft + i * (g.tile + Math.round(u * 0.35));
            return (
              <div key={d} className="absolute" style={{ left: x, top: 0, width: g.tile }}>
                <div
                  data-tile={d}
                  className="flex items-center justify-center rounded-lg border-2 border-ink bg-card font-extrabold text-ink"
                  style={{ height: g.tile, fontSize: f.num, opacity: used.has(d) ? 0.35 : 1, transition: 'opacity 400ms' }}
                >
                  {d}
                </div>
                {d === 0 && g.poolNoteH > 0 && (
                  <p data-k="zero-note" className="whitespace-nowrap text-center font-bold leading-none text-ink-muted" style={{ fontSize: f.label, marginTop: Math.round(u * 0.12), marginLeft: -u, marginRight: -u, ...vis(zeroNote) }}>
                    not first
                  </p>
                )}
              </div>
            );
          })}
        </div>
      )}
      <div data-k="boxes" style={vis(state.shown.has('boxes'))}>
        {Array.from({ length: L }, (_, i) => {
          const place = L - 1 - i;
          const x = colX(i);
          const s = slots?.slots[i];
          const counted = s ? state.counted.has(s.id) : false;
          const ex = s ? state.example.get(s.id) : undefined;
          const placed = great ? state.placed.get(i) : undefined;
          const lit = s ? state.lit.has('slot:' + s.id) : state.lit.has('box:' + i);
          return (
            <div key={i} className="absolute" style={{ left: x, top: yHead, width: g.colW }}>
              <p className="text-center font-bold leading-none text-ink-muted" style={{ fontSize: f.label, height: g.headH, paddingTop: Math.round(f.label * 0.1) }}>{PLACE_HEADS[place]}</p>
              <div
                data-box={i}
                className={`relative mx-auto flex items-center justify-center rounded-xl border-[3px] ${lit ? 'border-action bg-action-soft' : 'border-ink bg-card'}`}
                style={{ width: g.box, height: g.box }}
              >
                {s && (
                  <span data-k={`counted:${s.id}`} className="font-extrabold text-action" style={{ fontSize: f.count, lineHeight: 1, ...vis(counted) }}>{s.count}</span>
                )}
                {great && (
                  <span data-k={`placed:${i}`} className="font-extrabold text-ink" style={{ fontSize: f.count, lineHeight: 1, ...vis(placed !== undefined) }}>{placed ?? ''}</span>
                )}
                {s && ex !== undefined && (
                  <span
                    data-k={`example:${s.id}`}
                    className="absolute flex items-center justify-center rounded-md border-2 border-dashed border-ink-muted bg-card font-extrabold text-ink-muted"
                    style={{ right: -Math.round(u * 0.6), top: -Math.round(u * 0.4), width: Math.round(f.chip * 1.15), height: Math.round(f.chip * 1.15), fontSize: f.chip, opacity: 0.85 }}
                  >
                    {ex}
                  </span>
                )}
              </div>
              {s && (
                <div data-k={`dropped:${s.id}`} style={{ position: 'absolute', top: yChoices - yHead, left: 0, width: g.colW, ...vis(state.dropped.has(s.id)) }}>
                  {choiceView(s.choices, g.colW)}
                </div>
              )}
            </div>
          );
        })}
      </div>
      {run && (
        <div data-k="run" className="absolute flex items-center justify-center" style={{ left: 0, right: 0, top: yRun + Math.round(u * 0.3), height: Math.round(f.num * 1.5), ...vis(state.shown.has('run')) }}>
          <span
            className={`flex h-full items-center rounded-l-full bg-soft font-extrabold text-ink-muted ${state.lit.has('run:short') ? 'hl' : ''}`}
            style={{ fontSize: f.num, paddingLeft: Math.round(u * 0.6), paddingRight: Math.round(u * 0.4) }}
          >
            {`1 … ${run.smallest - 1}`}
          </span>
          <span
            className={`flex h-full items-center rounded-r-full font-extrabold ${state.lit.has('run:hi') || state.lit.has('turns') ? 'bg-action-soft text-ink' : 'text-ink'}`}
            style={{ fontSize: f.num, paddingLeft: Math.round(u * 0.4), paddingRight: Math.round(u * 0.6), background: state.lit.has('run:hi') || state.lit.has('turns') ? undefined : 'var(--t-wash)', color: 'var(--t-deep)' }}
          >
            {`${run.smallest} … ${run.largest}`}
          </span>
        </div>
      )}
      {missView}
    </div>
  );
}
