'use client';

/**
 * The journey board for two movers (src/lib/living/journey/pair.ts): one road with a lane
 * each (A indigo on top, B teal below), both to one scale, and one clock strip they share.
 *
 * In each phase every mover runs at a steady speed or stands. When a phase runs, both tokens
 * move at once, each lane fills behind its token, and the clock's "now" marker sweeps the
 * phase, all at one steady rate, so where the tokens stand always matches the time gone. A
 * yellow band between the tokens is the gap: it closes by the sum of the speeds when they come
 * towards each other, and by the difference when one catches up. Only transform and opacity
 * are animated; with reduced motion every move simply appears, finished.
 *
 * On the lesson stage the picture is enlarged as a whole and the working (the gap card and
 * the ladder) sits beside or under it in the board type steps (./stageLayout.ts), as on the
 * one-trip board.
 */

import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import gsap from 'gsap';
import type { LivingBoardProps } from '../boardViews';
import { useStageRoom } from '../tape/room';
import { cursorsOf } from '@/lib/living/scene';
import {
  BOARD_W, CARD_H, CLOCK_H, NAME_W, TRACK_W, TRACK_X, journeyBoardAt, ledgerLines,
  type JourneyBoardState,
} from '@/lib/living/journey/board';
import {
  LANE_H, READ_PAIR_TYPE, closeLabel, legendText, pairClockX, pairLabelTop, pairLabelWidth, pairLayout, pairTokenX, positions, roadX,
  type PairLayout,
} from '@/lib/living/journey/pair';
import type { JourneyPair, JourneyScene, MoverId } from '@/lib/living/journey/types';
import { Brace, DONE, DRIVE_MAX_S, DRIVE_MIN_S, FILL, Label, PALE, POP_S, Ring, StageCard, StageWork, TOPIC, freshSlots, widestTexts, type Box } from './parts';
import { journeyStageLayout } from './stageLayout';

const PAIR_TOKEN = 14;
/**
 * Every word in the picture is drawn at reading size (15px labels, the `label` type token): the
 * picture is laid out in READ_PAIR_TYPE, the same strips as the checked board with room for the
 * bigger words (src/lib/living/journey/pair.ts).
 */
const T = READ_PAIR_TYPE;
/** The back run is drawn darker, over the way out. */
const BACK: Record<'a' | 'b', string> = {
  a: 'color-mix(in srgb, var(--color-action) 62%, var(--color-card))',
  b: 'color-mix(in srgb, var(--color-strong) 62%, var(--color-card))',
};
const CLOCK_PALE = 'var(--color-soft)';
const CLOCK_DONE = 'color-mix(in srgb, var(--color-ink) 22%, var(--color-card))';

function laneTop(who: MoverId): number {
  return who === 'A' ? 0 : LANE_H;
}

/** The gap band after `done` phases: its left edge and width, or null when there is no gap to show. */
function gapAt(pair: JourneyPair, done: number): { x: number; w: number } | null {
  const mi = pair.phases.findIndex((p) => p.id === pair.meet);
  if (done > mi + 1) return null;
  const a = pairTokenX(pair, 'A', done);
  const b = pairTokenX(pair, 'B', done);
  return { x: Math.min(a, b), w: Math.abs(a - b) };
}

function slotBoxes(layout: PairLayout): Map<string, Box> {
  const out = new Map<string, Box>();
  for (const p of layout.aLabels) out.set(p.slot, { x: p.x, y: pairLabelTop(layout.aRowY, p.level, layout.aLevels, true, T), w: p.w, h: T.labelRow - 2 });
  for (const p of layout.bLabels) out.set(p.slot, { x: p.x, y: pairLabelTop(layout.bRowY, p.level, 2, false, T), w: p.w, h: T.labelRow - 2 });
  for (const p of layout.timeLabels) out.set(p.slot, { x: p.x, y: pairLabelTop(layout.timeRowY, p.level, 2, false, T), w: p.w, h: T.labelRow - 2 });
  return out;
}

export default function PairBoard({ scene, cursor, cursorKey, animate, reducedMotion, size }: LivingBoardProps<JourneyScene>) {
  const pair = scene.pair as JourneyPair;
  const stageRef = useRef<HTMLDivElement>(null);
  const boardRef = useRef<HTMLDivElement>(null);
  const prevRef = useRef<JourneyBoardState | null>(null);
  const lastKeyRef = useRef<number | null>(null);
  const [scale, setScale] = useState(1);

  const layout = useMemo(() => pairLayout(scene, T), [scene]);
  const ledger = useMemo(() => ledgerLines(scene), [scene]);
  const boxes = useMemo(() => slotBoxes(layout), [layout]);
  const state = useMemo(() => journeyBoardAt(scene, cursor), [scene, cursor]);
  const all = useMemo(() => cursorsOf(scene), [scene]);

  // ── The room: the stage layout on a wide lesson stage, the phone board elsewhere ──
  const room = useStageRoom(stageRef, size);
  const st = useMemo(() => {
    if (!room) return null;
    const picH = layout.cardY !== null ? layout.cardY - 4 : layout.ledgerY - 6;
    const cards = layout.cardY !== null ? [`${closeLabel(pair)} ${widestTexts(scene).get('close') ?? '?'}`] : [];
    return journeyStageLayout(picH, cards, cards.length, ledger, room, T.px);
  }, [room, layout, scene, ledger, pair]);
  const stKey = st ? `${st.mode}:${st.k}:${st.pic.x}:${st.pic.y}` : room === undefined ? 'unmeasured' : 'phone';

  useLayoutEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    const fit = () => setScale(Math.min(1, stage.clientWidth / BOARD_W));
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(stage);
    return () => ro.disconnect();
  }, []);

  // ── Moves ─────────────────────────────────────────────────────────────────
  useLayoutEffect(() => {
    // Not measured yet: the layout is about to change, so the move waits for it.
    if (room === undefined) return;
    const board = st ? stageRef.current : boardRef.current;
    if (!board) return;
    const q = (sel: string) => board.querySelector<HTMLElement>(sel);
    const qa = (sel: string) => Array.from(board.querySelectorAll<HTMLElement>(sel));
    const frame = state.frame;
    const first = all.length > 0 && all[0].line === cursor.line && all[0].frame === cursor.frame;
    const prev = prevRef.current ?? (first ? journeyBoardAt(scene, { line: 0, frame: -1 }) : null);
    const fresh = lastKeyRef.current !== cursorKey;
    lastKeyRef.current = cursorKey;
    const forward = animate && fresh && prev !== null && !reducedMotion && frame !== undefined;
    const tweens: gsap.core.Animation[] = [];
    const track = <T extends gsap.core.Animation>(t: T) => { tweens.push(t); return t; };
    const gapVars = (done: number) => {
      const g = gapAt(pair, done);
      return g && g.w > 0 ? { x: g.x - TRACK_X, scaleX: g.w / TRACK_W, opacity: 1 } : { x: g ? g.x - TRACK_X : 0, scaleX: 0, opacity: 0 };
    };
    const lastPhase = (who: MoverId) => {
      let last = -1;
      pair.phases.forEach((p, i) => { if (p.dir[who] !== 0) last = i; });
      return last;
    };

    // The board as it stands after `done` phases.
    const setStill = (done: number) => {
      pair.phases.forEach((p, i) => gsap.set(qa(`[data-fill$=":${p.id}"]`), { scaleX: i < done ? 1 : 0 }));
      for (const who of ['A', 'B'] as const) {
        const tok = q(`[data-token="${who}"]`);
        // A mover whose part is over is drawn faded where it stopped.
        if (tok) gsap.set(tok, { x: pairTokenX(pair, who, done) - TRACK_X, opacity: done > lastPhase(who) + 1 ? 0.45 : 1 });
      }
      const now = q('[data-now]');
      if (now) gsap.set(now, { x: pairClockX(layout, pair, done) - TRACK_X });
      const gap = q('[data-gap]');
      if (gap) gsap.set(gap, gapVars(done));
    };
    qa('[data-ring] rect').forEach((r) => gsap.set(r, { strokeDashoffset: 0 }));
    setStill(state.driven);
    if (!forward) {
      prevRef.current = state;
      return () => tweens.forEach((t) => t.kill());
    }
    const f = frame;
    const before = prev;
    let t = 0;

    if (f.show) {
      track(gsap.fromTo(qa('[data-strip]'), { opacity: 0, y: 6 }, { opacity: 1, y: 0, duration: 0.5, stagger: 0.08, ease: 'power2.out' }));
      t = 0.4;
    }
    const changed = (f.write ?? []).filter((w) => before.text.get(w.at) !== w.text);
    for (const w of changed) {
      const els = qa(`[data-label="${w.at}"]`);
      if (els.length > 0) track(gsap.fromTo(els, { opacity: 0, scale: 0.6 }, { opacity: 1, scale: 1, duration: POP_S, delay: t, ease: 'back.out(2)' }));
    }
    if (f.ledger) {
      const el = q(`[data-ledger="${state.ledger.length - 1}"]`);
      if (el) track(gsap.fromTo(el, { opacity: 0, y: -6 }, { opacity: 1, y: 0, duration: 0.4, delay: t }));
    }
    if (changed.length > 0 || f.ledger) t += 0.5;

    // Phases run: both tokens at once, the clock at one steady rate.
    const ids = f.replay ? pair.phases.map((p) => p.id) : f.run ?? [];
    if (ids.length > 0) {
      const from = f.replay ? 0 : before.driven;
      if (f.replay) {
        setStill(pair.phases.length);
        track(gsap.to(qa('[data-fill]'), { scaleX: 0, duration: 0.3, delay: t }));
        for (const who of ['A', 'B'] as const) {
          const tok = q(`[data-token="${who}"]`);
          if (tok) track(gsap.to(tok, { x: pairTokenX(pair, who, 0) - TRACK_X, opacity: 1, duration: 0.3, delay: t }));
        }
        const now = q('[data-now]');
        if (now) track(gsap.to(now, { x: 0, duration: 0.3, delay: t }));
        const gap = q('[data-gap]');
        if (gap) track(gsap.to(gap, { ...gapVars(0), duration: 0.3, delay: t }));
        t += 0.4;
      }
      const phases = ids.map((id) => pair.phases.find((p) => p.id === id)).filter((p): p is JourneyPair['phases'][number] => !!p);
      const total = phases.reduce((s, p) => s + p.time.n / p.time.d, 0);
      const dur = Math.min(DRIVE_MAX_S, Math.max(DRIVE_MIN_S, 0.9 + 0.6 * phases.length));
      let at = t;
      phases.forEach((p, k) => {
        const share = total > 0 ? ((p.time.n / p.time.d) / total) * dur : dur / phases.length;
        const idx = from + k;
        track(gsap.fromTo(qa(`[data-fill$=":${p.id}"]`), { scaleX: 0 }, { scaleX: 1, duration: share, delay: at, ease: 'none' }));
        for (const who of ['A', 'B'] as const) {
          const tok = q(`[data-token="${who}"]`);
          if (tok && p.dir[who] !== 0) {
            track(gsap.fromTo(tok, { x: pairTokenX(pair, who, idx) - TRACK_X, opacity: 1 }, { x: pairTokenX(pair, who, idx + 1) - TRACK_X, duration: share, delay: at, ease: 'none' }));
          } else if (tok && idx > lastPhase(who)) {
            track(gsap.to(tok, { opacity: 0.45, duration: 0.3, delay: at }));
          }
        }
        const now = q('[data-now]');
        if (now) track(gsap.fromTo(now, { x: pairClockX(layout, pair, idx) - TRACK_X }, { x: pairClockX(layout, pair, idx + 1) - TRACK_X, duration: share, delay: at, ease: 'none' }));
        const gap = q('[data-gap]');
        if (gap) {
          const g0 = gapVars(idx);
          const g1 = gapVars(idx + 1);
          if (g1.opacity === 0 && g0.opacity === 0) {
            gsap.set(gap, g1);
          } else if (g1.opacity === 0 && gapAt(pair, idx + 1) === null) {
            track(gsap.to(gap, { opacity: 0, duration: 0.2, delay: at }));
          } else {
            track(gsap.fromTo(gap, { x: g0.x, scaleX: g0.scaleX, opacity: 1 }, { x: g1.x, scaleX: g1.scaleX, duration: share, delay: at, ease: 'none' }));
            if (g1.opacity === 0) track(gsap.to(gap, { opacity: 0, duration: 0.2, delay: at + share }));
          }
        }
        at += share;
      });
      t = at;
    }
    if (f.ring) {
      const r = q('[data-ring] rect');
      if (r) track(gsap.fromTo(r, { strokeDashoffset: 1 }, { strokeDashoffset: 0, duration: 0.9, delay: t + 0.1, ease: 'power2.inOut' }));
    }
    if (f.tick) {
      const tick = q('[data-tick]');
      if (tick) track(gsap.fromTo(tick, { opacity: 0, scale: 0.6 }, { opacity: 1, scale: 1, duration: POP_S, delay: t + 0.1, ease: 'back.out(2)' }));
    }
    prevRef.current = state;
    return () => tweens.forEach((tw) => tw.progress(1).kill());
    // One run per move (and again, still, when the layout changes); the board state is derived from the cursor.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cursorKey, scale, stKey]);

  const colW = BOARD_W / layout.ledgerCols;
  const ring = Array.from(state.rings)[0];
  const ringBox = ring ? boxes.get(ring) : undefined;
  const closeText = state.text.get('close');
  const label = closeLabel(pair);
  const legend = (who: MoverId) => legendText(scene, who, (slot) => state.text.get(slot));
  const legendW = (who: MoverId) => pairLabelWidth(legend(who), T) + 18;
  const legendPos = (who: MoverId) => (who === 'A' || layout.legendRows === 2
    ? { x: 4, y: layout.legendY + (who === 'B' ? T.legendRow : 0) }
    : { x: 4 + legendW('A') + 12, y: layout.legendY });
  const pos = positions(pair);
  const fresh = st ? freshSlots(state) : new Set<string>();
  const unitName = st ? `absolute text-center font-extrabold ${TOPIC.textDeep}` : 'absolute text-center font-extrabold text-ink-muted';

  const picture = (
        <div style={{ visibility: state.shown ? 'visible' : 'hidden' }}>
          {/* Who is who */}
          <div data-strip="" className="absolute inset-0">
            {pair.movers.map((m) => {
              const p = legendPos(m.id);
              return (
                <div key={m.id} className="absolute flex items-center gap-[6px] font-extrabold whitespace-nowrap" style={{ left: p.x, top: p.y, height: T.legendRow, fontSize: T.px }}>
                  <span aria-hidden="true" className="inline-block rounded-full border-2 border-card" style={{ width: 12, height: 12, background: FILL[m.tone] }} />
                  <span data-label={`speed:${m.id}`} className={fresh.has(`speed:${m.id}`) ? 'hlw mint' : undefined}>{legend(m.id)}</span>
                </div>
              );
            })}
          </div>

          {/* The road: one lane each */}
          <div data-strip="" className="absolute inset-0">
            <div
              className={unitName}
              style={{ left: 0, top: layout.roadY, width: NAME_W, height: 2 * LANE_H, lineHeight: `${2 * LANE_H}px`, fontSize: T.px }}
              aria-hidden="true"
            >
              {scene.units.dist}
            </div>
            <div
              className="absolute overflow-hidden rounded-[8px] border-2 border-ink bg-card"
              style={{ left: TRACK_X - 2, top: layout.roadY - 2, width: TRACK_W + 4, height: 2 * LANE_H + 4 }}
            >
              {pair.movers.map((m) => (
                <div key={'lane' + m.id} aria-hidden="true" className="absolute left-0" style={{ top: laneTop(m.id), width: TRACK_W, height: LANE_H, background: PALE[m.tone] }} />
              ))}
              {layout.pieces.map((pc) => {
                const tone = pc.mover === 'A' ? 'a' : 'b';
                const isBack = pc.dir < 0 && pair.kind === 'towards' && pc.mover === 'A';
                return (
                  <div
                    key={pc.mover + pc.phase}
                    data-fill={`${pc.mover}:${pc.phase}`}
                    aria-hidden="true"
                    className="absolute"
                    style={{
                      left: pc.x - TRACK_X, top: laneTop(pc.mover) + (isBack ? 4 : 0), width: pc.w, height: isBack ? LANE_H - 8 : LANE_H,
                      background: isBack ? BACK[tone] : DONE[tone], transformOrigin: pc.dir > 0 ? '0% 50%' : '100% 50%',
                    }}
                  />
                );
              })}
              <div aria-hidden="true" className="absolute left-0 bg-ink" style={{ top: LANE_H - 1, width: TRACK_W, height: 2 }} />
              {/* Where a mover changes phase on the way out (the end of a head start) */}
              {layout.pieces.filter((pc) => pc.dir > 0 && pc.x > TRACK_X + 1 && pc.x < TRACK_X + TRACK_W - 1).map((pc) => (
                <div key={'s' + pc.mover + pc.phase} aria-hidden="true" className="absolute bg-ink" style={{ left: pc.x - TRACK_X - 1, top: laneTop(pc.mover), width: 2, height: LANE_H - 1 }} />
              ))}
            </div>
            {/* The gap between them */}
            <div
              data-gap=""
              aria-hidden="true"
              className="absolute rounded-full"
              style={{ left: TRACK_X, top: layout.roadY + LANE_H - 3, width: TRACK_W, height: 6, background: 'var(--color-star)', transformOrigin: '0% 50%' }}
            />
            {/* Where they meet: a tick mark across both lanes */}
            {(() => {
              const mi = pair.phases.findIndex((p) => p.id === pair.meet);
              const x = roadX(pair, pos[mi + 1].A);
              return state.driven > mi
                ? <div aria-hidden="true" className="absolute rounded-full" style={{ left: x - 1, top: layout.roadY - 6, width: 2, height: 2 * LANE_H + 12, background: 'var(--color-ink-muted)' }} />
                : null;
            })()}
            {pair.movers.map((m) => (
              <div
                key={'tok' + m.id}
                data-token={m.id}
                aria-hidden="true"
                className="absolute rounded-full border-[3px] border-card"
                style={{
                  left: TRACK_X - PAIR_TOKEN / 2, top: layout.roadY + laneTop(m.id) + LANE_H / 2 - PAIR_TOKEN / 2, width: PAIR_TOKEN, height: PAIR_TOKEN,
                  background: FILL[m.tone], boxShadow: '0 1px 4px color-mix(in srgb, var(--color-ink) 35%, transparent)',
                }}
              />
            ))}
            {layout.aLabels.map((p) => (
              <Label key={p.slot} p={p} rowY={layout.aRowY} levels={layout.aLevels} above text={state.text.get(p.slot)} fresh={fresh.has(p.slot)} t={T} />
            ))}
            {layout.bLabels.map((p) => (
              <Label key={p.slot} p={p} rowY={layout.bRowY} levels={2} above={false} text={state.text.get(p.slot)} fresh={fresh.has(p.slot)} t={T} />
            ))}
            {layout.roadBraceY !== null && (
              <Brace x={TRACK_X} w={TRACK_W} y={layout.roadBraceY} text={state.text.get('total:dist')} under={false} ringed={ring === 'total:dist'} fresh={fresh.has('total:dist')} t={T} />
            )}
          </div>

          {/* The shared clock strip */}
          <div data-strip="" className="absolute inset-0">
            <div
              className={unitName}
              style={{ left: 0, top: layout.clockY, width: NAME_W, height: CLOCK_H, lineHeight: `${CLOCK_H}px`, fontSize: T.px }}
              aria-hidden="true"
            >
              {scene.units.time}
            </div>
            <div
              className="absolute overflow-hidden rounded-[6px] border-2 border-ink bg-card"
              style={{ left: TRACK_X - 2, top: layout.clockY - 2, width: TRACK_W + 4, height: CLOCK_H + 4 }}
            >
              {pair.phases.map((p, i) => {
                const sp = layout.clock.get(p.id);
                if (!sp) return null;
                return (
                  <div key={p.id} className="absolute top-0" style={{ left: sp.x - TRACK_X, width: sp.w, height: CLOCK_H, background: CLOCK_PALE }}>
                    <div data-fill={`clock:${p.id}`} className="absolute inset-0" style={{ background: CLOCK_DONE, transformOrigin: '0% 50%' }} />
                    {i > 0 && <div aria-hidden="true" className="absolute top-0 left-[-1px] bg-ink" style={{ width: 2, height: CLOCK_H }} />}
                  </div>
                );
              })}
            </div>
            <div
              data-now=""
              aria-hidden="true"
              className="absolute rounded-full"
              style={{ left: TRACK_X - 2, top: layout.clockY - 7, width: 4, height: CLOCK_H + 10, background: 'var(--color-action-dark)' }}
            />
            {layout.timeLabels.map((p) => (
              <Label key={p.slot} p={p} rowY={layout.timeRowY} levels={2} above={false} text={state.text.get(p.slot)} fresh={fresh.has(p.slot)} t={T} />
            ))}
            {layout.clockBraceY !== null && (
              <Brace x={TRACK_X} w={TRACK_W} y={layout.clockBraceY} text={state.text.get('total:time')} under ringed={ring === 'total:time'} fresh={fresh.has('total:time')} t={T} />
            )}
            {!st && layout.cardY !== null && (
              <div
                data-label="close"
                className="absolute left-1/2 -translate-x-1/2 rounded-[12px] border-2 border-ink bg-card px-[12px] font-extrabold whitespace-nowrap"
                style={{ top: layout.cardY, height: CARD_H - 6, lineHeight: `${CARD_H - 10}px`, fontSize: T.cardPx, visibility: closeText ? 'visible' : 'hidden', color: closeText === '?' ? 'var(--color-ink-muted)' : 'var(--color-ink)' }}
              >
                {label} {closeText ?? ''}
                {ring === 'close' && <Ring box={{ x: 6, y: 2, w: pairLabelWidth(`${label} ${closeText ?? ''}`, T) + 14, h: CARD_H - 14 }} />}
              </div>
            )}
          </div>

          {ringBox && <div className="absolute" style={{ left: 0, top: 0 }}><Ring box={ringBox} /></div>}
        </div>
  );

  return (
    <div
      ref={stageRef}
      data-board-fit="stage"
      data-board-layout={st ? st.mode : undefined}
      className={st ? 'relative w-full overflow-hidden bg-paper font-sans text-ink' : 'relative w-full overflow-hidden'}
      style={{ height: st ? st.height : layout.height * scale }}
      role={st ? 'img' : undefined}
      aria-label={st ? scene.title : undefined}
    >
      {st ? (
        <>
          <div className="absolute" style={{ left: st.pic.x, top: st.pic.y, width: BOARD_W * st.k, height: st.picH * st.k }}>
            <div className="relative" style={{ width: BOARD_W, height: st.picH, zoom: st.k }}>{picture}</div>
          </div>
          <StageWork st={st} ledger={ledger} state={state}>
            {layout.cardY !== null && (
              <StageCard st={st} label="close" hidden={!closeText} muted={closeText === '?'} ring={ring === 'close'}>
                {label} <span className={fresh.has('close') && closeText !== '?' ? 'hlw mint' : undefined}>{closeText ?? ''}</span>
              </StageCard>
            )}
          </StageWork>
        </>
      ) : (
      <div
        ref={boardRef}
        className="relative mx-auto font-sans text-ink"
        style={{ width: BOARD_W, height: layout.height, transform: `scale(${scale})`, transformOrigin: 'top left' }}
        role="img"
        aria-label={scene.title}
      >
        {picture}

        {ledger.map((line, i) => {
          const shown = i < state.ledger.length;
          const latest = i === state.ledger.length - 1;
          return (
            <div
              key={i}
              data-ledger={i}
              className="absolute flex items-center gap-1 font-bold leading-none whitespace-nowrap"
              style={{
                left: (i % layout.ledgerCols) * colW + 6,
                top: layout.ledgerY + Math.floor(i / layout.ledgerCols) * T.ledgerRow,
                height: T.ledgerRow - 4,
                fontSize: T.ledgerPx,
                visibility: shown ? 'visible' : 'hidden',
                opacity: shown ? (latest || state.tick === i ? 1 : 0.6) : 0,
                color: state.tick === i ? 'var(--color-success)' : 'var(--color-ink)',
                transition: 'opacity 500ms',
              }}
            >
              <span>{line}</span>
              {state.tick === i && <span data-tick="" aria-hidden="true" className="font-extrabold" style={{ fontSize: T.ledgerPx + 2 }}>✓</span>}
            </div>
          );
        })}
      </div>
      )}
    </div>
  );
}
