'use client';

/**
 * Pieces both journey views draw (one trip: JourneyBoard; two movers: PairBoard): the
 * colours, a brace with its total, a ring round a worked-out value, and a label; and, for the
 * lesson stage, the working band (the cards and the ladder in the board type steps).
 */

import type { ReactNode } from 'react';
import { BOARD_W, framesOf, type JourneyBoardState, type PlacedLabel } from '@/lib/living/journey/board';
import { pairLabelTop, pairLabelWidth, type PairType } from '@/lib/living/journey/pair';
import type { JourneyLeg, JourneyScene } from '@/lib/living/journey/types';
import { topicFamilyClasses } from '@/data/topicColors';
import type { JourneyStage } from './stageLayout';

/** Speed, distance and time are a "comparing" topic: the board's topic colour. */
export const TOPIC = topicFamilyClasses('comparing');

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

/** A brace with its total, drawn in the two-mover picture's type `t` (labels at t.px). */
export function Brace({ x, w, y, text, under, ringed, fresh = false, t }: { x: number; w: number; y: number; text: string | undefined; under: boolean; ringed: boolean; fresh?: boolean; t: PairType }) {
  const label = text ?? '?';
  const lw = pairLabelWidth(label, t) + 4;
  const lx = Math.max(-x, Math.min(BOARD_W - x - lw, w / 2 - lw / 2));
  const path = `M1 1 Q1 6 ${w / 4} 6 L${w / 2 - 4} 6 Q${w / 2} 6 ${w / 2} 11 Q${w / 2} 6 ${w / 2 + 4} 6 L${(3 * w) / 4} 6 Q${w - 1} 6 ${w - 1} 1`;
  const labelY = under ? 15 : 1;
  return (
    <div className="absolute" style={{ left: x, top: y, width: w, height: t.braceH, visibility: text === undefined ? 'hidden' : 'visible' }}>
      <svg
        width={w}
        height={12}
        viewBox={`0 0 ${w} 12`}
        aria-hidden="true"
        className="absolute left-0"
        style={{ top: under ? 1 : t.braceH - 13, transform: under ? undefined : 'scaleY(-1)' }}
      >
        <path d={path} fill="none" stroke="var(--color-ink)" strokeWidth={2} strokeLinecap="round" />
      </svg>
      <div
        data-label={under ? 'total:time' : 'total:dist'}
        className="absolute text-center font-extrabold leading-none whitespace-nowrap"
        style={{ left: lx, width: lw, top: labelY, fontSize: t.px, color: label === '?' ? 'var(--color-ink-muted)' : 'var(--color-ink)' }}
      >
        {fresh ? <span className="hlw mint">{label}</span> : label}
      </div>
      {ringed && <Ring box={{ x: lx, y: labelY, w: lw, h: t.px }} />}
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

/** A label placed by the two-mover layout, drawn in its type `t` (at t.px). */
export function Label({ p, rowY, levels, above, text, struck, fresh = false, t }: {
  p: PlacedLabel; rowY: number; levels: number; above: boolean; text: string | undefined; struck?: boolean; fresh?: boolean; t: PairType;
}) {
  return (
    <div
      data-label={p.piece === undefined ? p.slot : undefined}
      className="absolute text-center font-extrabold whitespace-nowrap"
      style={{
        left: p.x,
        top: pairLabelTop(rowY, p.level, levels, above, t),
        width: p.w,
        fontSize: t.px,
        lineHeight: `${t.labelRow - 2}px`,
        visibility: text === undefined ? 'hidden' : 'visible',
        color: text === '?' || struck ? 'var(--color-ink-muted)' : 'var(--color-ink)',
        textDecoration: struck ? 'line-through' : undefined,
      }}
    >
      {fresh && text ? <span className="hlw mint">{text}</span> : text ?? ''}
    </div>
  );
}

/** A ring drawn round the whole of its parent (a card in the stage's working band). */
export function StageRing() {
  return (
    <svg
      data-ring=""
      aria-hidden="true"
      className="pointer-events-none absolute overflow-visible"
      style={{ left: -9, top: -7, width: 'calc(100% + 18px)', height: 'calc(100% + 14px)' }}
    >
      <rect
        x={2}
        y={2}
        rx={22}
        fill="none"
        stroke="var(--color-success)"
        strokeWidth={4}
        pathLength={1}
        style={{ width: 'calc(100% - 4px)', height: 'calc(100% - 4px)', strokeDasharray: 1 }}
      />
    </svg>
  );
}

/**
 * The working on the lesson stage: the cards (children), then the ladder of finished sums,
 * in a band under the picture or a column beside it. Each ladder line keeps its place from
 * the start (nothing shifts); the line this move wrote is marked with the mint highlighter.
 */
/** What the working band needs to know of a stage layout. */
export type WorkStage = Pick<JourneyStage, 'mode' | 'work' | 'ledgerType' | 'cardType' | 'cols' | 'spans'>;

/** `flow`: in the page's flow under the picture (the phone board) rather than placed on the stage. */
export function StageWork({ st, ledger, state, flow = false, children }: { st: WorkStage; ledger: string[]; state: JourneyBoardState; flow?: boolean; children?: ReactNode }) {
  const side = st.mode === 'side';
  const fresh = state.frame?.ledger ? state.ledger.length - 1 : -1;
  return (
    <div
      className={`${flow ? 'relative' : 'absolute'} flex flex-col ${TOPIC.border} ${side ? 'border-l-2 pl-4' : 'border-t-2 pt-3'}`}
      style={flow
        ? { gap: Math.round(st.ledgerType.px * 0.5) }
        : { left: st.work.x, top: st.work.y, width: st.work.w, gap: Math.round(st.ledgerType.px * 0.5), ...(side ? { bottom: PAD_BOTTOM } : {}) }}
    >
      {children && <div className={`flex flex-wrap gap-4 ${side ? 'flex-col items-start' : 'items-center'}`}>{children}</div>}
      <div className="grid" style={{ gridTemplateColumns: `repeat(${st.cols}, minmax(0, 1fr))`, columnGap: 28, rowGap: Math.round(st.ledgerType.px * 0.2) }}>
        {ledger.map((line, i) => {
          const shown = i < state.ledger.length;
          const latest = i === state.ledger.length - 1;
          const ticked = state.tick === i;
          return (
            <div
              key={i}
              data-ledger={i}
              className={`${st.ledgerType.cls} flex flex-wrap items-center gap-x-2 font-extrabold leading-snug [overflow-wrap:anywhere]`}
              style={{
                visibility: shown ? 'visible' : 'hidden',
                opacity: shown ? (latest || ticked ? 1 : 0.6) : 0,
                color: ticked ? 'var(--color-success)' : 'var(--color-ink)',
                transition: 'opacity 500ms',
                ...(st.spans.has(i) ? { gridColumn: '1 / -1' } : {}),
              }}
            >
              <span className={i === fresh && !ticked ? 'hlw mint' : undefined}>{line}</span>
              {ticked && <span data-tick="" aria-hidden="true">✓</span>}
            </div>
          );
        })}
      </div>
    </div>
  );
}

const PAD_BOTTOM = 16;

/** A card in the stage's working band ("Average speed = 40 km/h"), in the band's card type. */
export function StageCard({ st, label, hidden, muted, ring, children }: {
  st: WorkStage; label?: string; hidden?: boolean; muted?: boolean; ring?: boolean; children: ReactNode;
}) {
  return (
    <div
      data-label={label}
      className={`${st.cardType.cls} relative rounded-control border-2 border-ink bg-card px-4 py-1 font-extrabold leading-snug [overflow-wrap:anywhere]`}
      style={{ visibility: hidden ? 'hidden' : 'visible', color: muted ? 'var(--color-ink-muted)' : 'var(--color-ink)', maxWidth: '100%' }}
    >
      {children}
      {ring && <StageRing />}
    </div>
  );
}

/** The longest text each slot ever shows. */
export function widestTexts(scene: JourneyScene): Map<string, string> {
  const out = new Map<string, string>();
  for (const f of framesOf(scene)) {
    for (const w of f.write ?? []) {
      const prev = out.get(w.at);
      if (!prev || w.text.length > prev.length) out.set(w.at, w.text);
    }
  }
  return out;
}

/** The slots this move writes: marked with the mint highlighter on the stage. */
export function freshSlots(state: JourneyBoardState): Set<string> {
  return new Set((state.frame?.write ?? []).map((w) => w.at));
}
