'use client';

/**
 * The journey board (Living Maths board 'journey'): a trip as a road drawn to scale,
 * with a clock strip under it drawn to scale for the time.
 *
 * Each part of the trip is one coloured piece of both strips (indigo and teal in turn; a
 * stop is a yellow piece of the clock strip and a pin on the road). Everything has its
 * place from the start, so nothing shifts. When the token drives a part, the road piece
 * fills behind it and the clock piece fills under the "now" marker at the same time, both
 * at a steady rate, so where the token is always matches the time gone. The ladder under
 * the strips keeps each finished sum; the check runs the whole trip again and ticks its
 * line. Only transform and opacity are animated. With reduced motion every move simply
 * appears, finished.
 *
 * The geometry comes from src/lib/living/journey/board.ts, the same numbers the truth
 * rules check.
 *
 * On the lesson stage (a wide board box, src/components/living/tape/room.ts) both journey
 * views draw their stage layout (./stageLayout.ts): the picture enlarged as a whole with CSS
 * zoom (every move is in the picture's own units, so nothing is measured on screen) and the
 * working (cards and ladder) in the board type steps beside or under it. Anywhere else
 * (phone, practice sheet, developer gallery) the board is drawn exactly as before.
 */

import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import gsap from 'gsap';
import type { LivingBoardProps } from '../boardViews';
import { useStageRoom } from '../tape/room';
import { cursorsOf } from '@/lib/living/scene';
import {
  BOARD_W, BRACE_H, CARD_H, CLOCK_H, CONV_ROW, LABEL_ROW, LEDGER_ROW, NAME_W, PAST_W, ROAD_H, TRACK_W, TRACK_X, clockX,
  convLines, journeyBoardAt, journeyLayout, labelTop, labelWidth, ledgerLines, tokenX, type JourneyBoardState,
  type JourneyLayout, type PlacedLabel,
} from '@/lib/living/journey/board';
import type { JourneyLeg, JourneyScene } from '@/lib/living/journey/types';
import PairBoard from './PairBoard';
import { Brace, DONE, DRIVE_MAX_S, DRIVE_MIN_S, FILL, INK, Label, PALE, POP_S, Ring, StageCard, StageWork, TOKEN, TOPIC, freshSlots, widestTexts, type Box } from './parts';
import { journeyStageLayout } from './stageLayout';


/** Where each slot's label sits on the board (for rings). */
function slotBoxes(scene: JourneyScene, layout: JourneyLayout): Map<string, Box> {
  const out = new Map<string, Box>();
  const distLevels = layout.distLabels.some((p) => p.level === 1) ? 2 : 1;
  for (const p of layout.distLabels) {
    if (p.piece !== undefined && p.piece > 0) continue;
    out.set(p.slot, { x: p.x, y: labelTop(layout.distRowY, p.level, distLevels, true), w: p.w, h: LABEL_ROW - 2 });
  }
  for (const p of layout.timeLabels) {
    if (p.piece !== undefined) continue;
    out.set(p.slot, { x: p.x, y: labelTop(layout.timeRowY, p.level, 2, false), w: p.w, h: LABEL_ROW - 2 });
  }
  for (const l of scene.legs) {
    const r = layout.road.get(l.id);
    if (r) out.set(`speed:${l.id}`, { x: r.x + 2, y: layout.roadY + 4, w: r.w - 4, h: ROAD_H - 8 });
  }
  return out;
}


/**
 * The room a speed label has inside its leg, clear of the token when the token stands at
 * either end of the leg: the label moves over (or, failing that, shows the number only)
 * so the dot never sits on it. Only where it is drawn changes, never what it says.
 */
function clearOfToken(sp: { x: number; w: number }, text: string, tokenAt: number): { x: number; w: number; text: string } {
  const clear = TOKEN / 2 + 2;
  const padL = Math.abs(tokenAt - sp.x) < 1 ? clear : 0;
  const padR = Math.abs(tokenAt - (sp.x + sp.w)) < 1 ? clear : 0;
  if (padL === 0 && padR === 0) return { x: sp.x, w: sp.w, text };
  const inner = sp.w - padL - padR;
  const textW = (t: string) => labelWidth(t) - 6;
  if (textW(text) <= inner) return { x: sp.x + padL, w: inner, text };
  const short = text.split(' ')[0];
  if (short !== text && textW(short) <= inner) return { x: sp.x + padL, w: inner, text: short };
  return { x: sp.x, w: sp.w, text };
}

/** One trip on a road, or two movers sharing one (PairBoard). */
export default function JourneyBoard(props: LivingBoardProps<JourneyScene>) {
  return props.scene.pair ? <PairBoard {...props} /> : <TripBoard {...props} />;
}

function TripBoard({ scene, cursor, cursorKey, animate, reducedMotion, size }: LivingBoardProps<JourneyScene>) {
  const stageRef = useRef<HTMLDivElement>(null);
  const boardRef = useRef<HTMLDivElement>(null);
  const prevRef = useRef<JourneyBoardState | null>(null);
  const lastKeyRef = useRef<number | null>(null);
  const [scale, setScale] = useState(1);
  const convRef = useRef<HTMLDivElement>(null);
  /** The change-of-unit card shrinks to fit the board when its numbers are long. */
  const [convScale, setConvScale] = useState(1);

  const layout = useMemo(() => journeyLayout(scene), [scene]);
  const ledger = useMemo(() => ledgerLines(scene), [scene]);
  const boxes = useMemo(() => slotBoxes(scene, layout), [scene, layout]);
  const state = useMemo(() => journeyBoardAt(scene, cursor), [scene, cursor]);
  const all = useMemo(() => cursorsOf(scene), [scene]);
  const stepped = scene.legs.find((l) => l.steps);

  // ── The room: the stage layout on a wide lesson stage, the phone board elsewhere ──
  const room = useStageRoom(stageRef, size);
  const st = useMemo(() => {
    if (!room) return null;
    const ends = [layout.convY, layout.cardY].filter((y): y is number => y !== null).map((y) => y - 4);
    const picH = Math.min(layout.ledgerY - 6, ...ends);
    const texts = widestTexts(scene);
    const cards = [
      ...convLines(scene, (slot) => texts.get(slot)),
      ...(layout.cardY !== null ? [`Average speed = ${texts.get('avg') ?? '?'}`] : []),
    ];
    return journeyStageLayout(picH, cards, cards.length, ledger, room);
  }, [room, layout, scene, ledger]);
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

  const convText = scene.convert ? ['conv:from', 'conv:mid', `speed:${scene.legs[0]?.id}`].map((k) => state.text.get(k) ?? '').join('|') : '';
  useLayoutEffect(() => {
    const card = convRef.current;
    if (!card || st) return;
    const room = BOARD_W - 12;
    setConvScale(card.offsetWidth > room ? room / card.offsetWidth : 1);
  }, [convText, st]);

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

    // The board as it stands after this move.
    const setStill = (driven: number) => {
      scene.legs.forEach((l, i) => {
        gsap.set(qa(`[data-done="${l.id}"]`), { scaleX: i < driven ? 1 : 0, transformOrigin: '0% 50%' });
      });
      const tok = q('[data-token]');
      if (tok) gsap.set(tok, { x: tokenX(layout, scene, driven) - TRACK_X });
      const train = q('[data-train]');
      if (train) gsap.set(train, { x: tokenX(layout, scene, driven) - TRACK_X });
      const now = q('[data-now]');
      if (now) gsap.set(now, { x: clockX(layout, scene, driven) - TRACK_X });
    };
    qa('[data-cut]').forEach((c) => gsap.set(c, { opacity: state.cut.size > 0 ? 1 : 0, scaleY: 1 }));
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
      const strips = qa('[data-strip]');
      track(gsap.fromTo(strips, { opacity: 0, y: 6 }, { opacity: 1, y: 0, duration: 0.5, stagger: 0.08, ease: 'power2.out' }));
      t = 0.4;
    }
    if (f.cut) {
      track(gsap.fromTo(qa('[data-cut]'), { scaleY: 0, opacity: 1 }, { scaleY: 1, duration: 0.35, delay: t, stagger: 0.05, ease: 'power1.inOut' }));
      t += 0.45;
    }
    // Labels that changed pop in.
    const changed = (f.write ?? []).filter((w) => before.text.get(w.at) !== w.text);
    for (const w of changed) {
      const els = qa(`[data-label="${w.at}"], [data-piece-label="${w.at}"]`);
      if (els.length > 0) track(gsap.fromTo(els, { opacity: 0, scale: 0.6 }, { opacity: 1, scale: 1, duration: POP_S, delay: t, stagger: 0.05, ease: 'back.out(2)' }));
    }
    if (f.ledger) {
      const el = q(`[data-ledger="${state.ledger.length - 1}"]`);
      if (el) track(gsap.fromTo(el, { opacity: 0, y: -6 }, { opacity: 1, y: 0, duration: 0.4, delay: t }));
    }
    if (changed.length > 0 || f.ledger) t += 0.5;

    // The token drives: the clock runs at one steady rate, so a fast part is crossed quickly.
    const driveLegs = f.replay ? scene.legs.map((l) => l.id) : f.drive ?? [];
    if (driveLegs.length > 0) {
      const from = f.replay ? 0 : before.driven;
      if (f.replay) {
        setStill(0);
        // The finished picture stays until the run starts.
        scene.legs.forEach((l) => gsap.set(qa(`[data-done="${l.id}"]`), { scaleX: 1 }));
        const tok = q('[data-token]');
        const now = q('[data-now]');
        const train = q('[data-train]');
        if (tok) gsap.set(tok, { x: TRACK_W });
        if (now) gsap.set(now, { x: TRACK_W });
        if (train) {
          gsap.set(train, { x: TRACK_W });
          track(gsap.to(train, { x: 0, duration: 0.3, delay: t }));
        }
        track(gsap.to(qa('[data-done]'), { scaleX: 0, duration: 0.3, delay: t }));
        if (tok) track(gsap.to(tok, { x: 0, duration: 0.3, delay: t }));
        if (now) track(gsap.to(now, { x: 0, duration: 0.3, delay: t }));
        t += 0.4;
      }
      const legs = driveLegs.map((id) => scene.legs.find((l) => l.id === id)).filter((l): l is JourneyLeg => !!l);
      const totalTime = legs.reduce((s, l) => s + l.time.n / l.time.d, 0);
      const dur = Math.min(DRIVE_MAX_S, Math.max(DRIVE_MIN_S, 0.9 + 0.5 * legs.length));
      let at = t;
      legs.forEach((l, k) => {
        const share = totalTime > 0 ? ((l.time.n / l.time.d) / totalTime) * dur : dur / legs.length;
        const idx = from + k;
        const tok = q('[data-token]');
        const now = q('[data-now]');
        const fills = qa(`[data-done="${l.id}"]`);
        track(gsap.fromTo(fills, { scaleX: 0 }, { scaleX: 1, duration: share, delay: at, ease: 'none' }));
        if (now) track(gsap.fromTo(now, { x: clockX(layout, scene, idx) - TRACK_X }, { x: clockX(layout, scene, idx + 1) - TRACK_X, duration: share, delay: at, ease: 'none' }));
        if (tok) {
          const x0 = tokenX(layout, scene, idx) - TRACK_X;
          const x1 = tokenX(layout, scene, idx + 1) - TRACK_X;
          if (l.steps && l.steps > 1) {
            // Hop one piece per time unit; each hop lands as its unit of time ends.
            for (let h = 0; h < l.steps; h++) {
              track(gsap.fromTo(tok, { x: x0 + ((x1 - x0) * h) / l.steps }, {
                x: x0 + ((x1 - x0) * (h + 1)) / l.steps, duration: share / l.steps, delay: at + (share * h) / l.steps, ease: 'power1.inOut',
              }));
            }
          } else {
            track(gsap.fromTo(tok, { x: x0 }, { x: x1, duration: share, delay: at, ease: 'none' }));
          }
          // A train: its back end is the token, and it slides on past the pole (out of sight).
          const train = q('[data-train]');
          if (train) track(gsap.fromTo(train, { x: x0 }, { x: x1, duration: share, delay: at, ease: 'none' }));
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

  const distLevels = layout.distLabels.some((p) => p.level === 1) ? 2 : 1;
  const timeLevels = layout.timeLabels.some((p) => p.level === 1) ? 2 : 1;
  const colW = BOARD_W / layout.ledgerCols;
  const ring = Array.from(state.rings)[0];
  const ringBox = ring && ring !== 'total:dist' && ring !== 'total:time' && ring !== 'avg' && !(stepped && (ring === `dist:${stepped.id}` || ring === `time:${stepped.id}`))
    ? boxes.get(ring)
    : undefined;
  const roadBraceText = stepped ? state.text.get(`dist:${stepped.id}`) : state.text.get('total:dist');
  const clockBraceText = stepped ? state.text.get(`time:${stepped.id}`) : state.text.get('total:time');
  const roadBraceRing = !!ring && (ring === 'total:dist' || (!!stepped && ring === `dist:${stepped.id}`));
  const clockBraceRing = !!ring && (ring === 'total:time' || (!!stepped && ring === `time:${stepped.id}`));
  const avgText = state.text.get('avg');
  const timeName = scene.units.time;
  const excludedSlots = new Set(scene.legs.filter((l) => l.excluded).map((l) => `time:${l.id}`));
  /** Where the token stands after this move: speed labels keep clear of it. */
  const tokenAt = tokenX(layout, scene, state.driven);
  const fresh = st ? freshSlots(state) : new Set<string>();
  const unitName = st ? `absolute text-center text-[12px] font-extrabold ${TOPIC.textDeep}` : 'absolute text-center text-[12px] font-extrabold text-ink-muted';

  const picture = (
        <div style={{ visibility: state.shown ? 'visible' : 'hidden' }}>
          {/* The road */}
          <div data-strip="" className="absolute" style={{ left: 0, top: 0, width: BOARD_W, height: layout.clockY - 4 }}>
            <div
              className={unitName}
              style={{ left: 0, top: layout.roadY, width: NAME_W, height: ROAD_H, lineHeight: `${ROAD_H}px` }}
              aria-hidden="true"
            >
              {scene.units.dist}
            </div>
            <div
              className="absolute overflow-hidden rounded-[8px] border-2 border-ink bg-card"
              style={{ left: TRACK_X - 2, top: layout.roadY - 2, width: TRACK_W + 4, height: ROAD_H + 4 }}
            >
              {scene.legs.map((l) => {
                const sp = layout.road.get(l.id);
                if (!sp || l.kind === 'stop') return null;
                return (
                  <div key={l.id} className="absolute top-0" style={{ left: sp.x - TRACK_X, width: sp.w, height: ROAD_H, background: PALE[l.tone] }}>
                    <div data-done={l.id} className="absolute inset-0" style={{ background: DONE[l.tone] }} />
                  </div>
                );
              })}
              {scene.legs.map((l, i) => {
                const sp = layout.road.get(l.id);
                if (!sp || i === 0 || l.kind === 'stop') return null;
                return <div key={'e' + l.id} aria-hidden="true" className="absolute top-0 bg-ink" style={{ left: sp.x - TRACK_X - 1, width: 2, height: ROAD_H }} />;
              })}
              {stepped && layout.roadPieces.slice(1).map((p, k) => (
                <div key={'c' + k} data-cut="" aria-hidden="true" className="absolute top-0" style={{ left: p.x - TRACK_X - 1, width: 2, height: ROAD_H, background: 'var(--color-ink)', transformOrigin: '50% 0%' }} />
              ))}
              {scene.legs.map((l) => {
                const sp = layout.road.get(l.id);
                const text = state.text.get(`speed:${l.id}`);
                const fit = layout.speedFit.get(`speed:${l.id}`);
                if (!sp || !text || fit === 'none') return null;
                const room = clearOfToken(sp, fit === 'short' ? text.split(' ')[0] : text, tokenAt);
                return (
                  <div
                    key={'s' + l.id}
                    data-label={`speed:${l.id}`}
                    className="absolute top-0 text-center text-[12px] font-extrabold whitespace-nowrap"
                    style={{ left: room.x - TRACK_X, width: room.w, height: ROAD_H, lineHeight: `${ROAD_H}px`, color: text === '?' ? 'var(--color-ink-muted)' : INK[l.tone], transition: 'left 300ms, width 300ms' }}
                  >
                    {room.text}
                  </div>
                );
              })}
            </div>
            {/* Stops: a pin on the road, where the token waits (grey when the question leaves the stop out) */}
            {scene.legs.map((l) => {
              const sp = layout.road.get(l.id);
              if (!sp || l.kind !== 'stop') return null;
              return (
                <div
                  key={'p' + l.id}
                  aria-hidden="true"
                  className="absolute rounded-full border-2 border-ink"
                  style={{ left: sp.x - 5, top: layout.roadY - 7, width: 10, height: ROAD_H + 14, background: l.excluded ? 'var(--color-line)' : FILL.taken }}
                />
              );
            })}
            {layout.distLabels.map((p, k) => (
              <div key={'d' + k} data-piece-label={p.piece !== undefined ? p.slot : undefined}>
                <Label p={p} rowY={layout.distRowY} levels={distLevels} above text={state.text.get(p.slot)} fresh={fresh.has(p.slot)} />
              </div>
            ))}
            {layout.roadBraceY !== null && (
              <Brace x={TRACK_X} w={TRACK_W} y={layout.roadBraceY} text={roadBraceText} under={false} ringed={roadBraceRing} fresh={fresh.has(stepped ? `dist:${stepped.id}` : 'total:dist')} />
            )}
            {/* A train: a bar from its back end (the token) up to the pole at the end of the road */}
            {scene.train && (
              <>
                <div aria-hidden="true" className="absolute overflow-hidden" style={{ left: TRACK_X, top: layout.roadY + ROAD_H - 8, width: TRACK_W, height: 7 }}>
                  <div
                    data-train=""
                    className="absolute left-0 top-0 rounded-[4px]"
                    style={{
                      width: TRACK_W, height: 7,
                      background: 'repeating-linear-gradient(90deg, var(--color-ink) 0 22px, color-mix(in srgb, var(--color-ink) 45%, var(--color-card)) 22px 25px)',
                    }}
                  />
                </div>
                <div aria-hidden="true" className="absolute rounded-full bg-ink" style={{ left: TRACK_X + TRACK_W - 1, top: layout.roadY - 10, width: 3, height: ROAD_H + 16 }} />
                <div
                  className="absolute text-right text-[12px] font-extrabold leading-[15px] text-ink-muted whitespace-nowrap"
                  style={{ left: TRACK_X + TRACK_W - 5 - PAST_W, width: PAST_W, top: layout.distRowY }}
                >
                  {scene.train.past}
                </div>
              </>
            )}
            {/* The token */}
            <div
              data-token=""
              aria-hidden="true"
              className="absolute rounded-full border-[3px] border-card"
              style={{
                left: TRACK_X - TOKEN / 2, top: layout.roadY + ROAD_H / 2 - TOKEN / 2, width: TOKEN, height: TOKEN,
                background: 'var(--color-action)', boxShadow: '0 1px 4px color-mix(in srgb, var(--color-ink) 35%, transparent)',
              }}
            />
          </div>

          {/* The clock strip */}
          <div data-strip="" className="absolute" style={{ left: 0, top: layout.clockY - 4, width: BOARD_W, height: layout.ledgerY - layout.clockY }}>
            <div
              className={unitName}
              style={{ left: 0, top: 4, width: NAME_W, height: CLOCK_H, lineHeight: `${CLOCK_H}px` }}
              aria-hidden="true"
            >
              {timeName}
            </div>
            <div
              className="absolute overflow-hidden rounded-[6px] border-2 border-ink bg-card"
              style={{ left: TRACK_X - 2, top: 2, width: TRACK_W + 4, height: CLOCK_H + 4 }}
            >
              {scene.legs.map((l) => {
                const sp = layout.clock.get(l.id);
                if (!sp) return null;
                return (
                  <div key={l.id} className="absolute top-0" style={{ left: sp.x - TRACK_X, width: sp.w, height: CLOCK_H, background: PALE[l.tone] }}>
                    <div data-done={l.id} className="absolute inset-0" style={{ background: l.kind === 'stop' ? FILL.taken : DONE[l.tone] }} />
                  </div>
                );
              })}
              {scene.legs.map((l, i) => {
                const sp = layout.clock.get(l.id);
                if (!sp || i === 0) return null;
                return <div key={'e' + l.id} aria-hidden="true" className="absolute top-0 bg-ink" style={{ left: sp.x - TRACK_X - 1, width: 2, height: CLOCK_H }} />;
              })}
              {stepped && layout.clockPieces.slice(1).map((p, k) => (
                <div key={'c' + k} data-cut="" aria-hidden="true" className="absolute top-0" style={{ left: p.x - TRACK_X - 1, width: 2, height: CLOCK_H, background: 'var(--color-ink)', transformOrigin: '50% 0%' }} />
              ))}
            </div>
            {/* A stop left out of the time: a grey pin on the clock strip, taking no room */}
            {scene.legs.map((l) => {
              const sp = layout.clock.get(l.id);
              if (!sp || !l.excluded) return null;
              return (
                <div
                  key={'x' + l.id}
                  aria-hidden="true"
                  className="absolute rounded-full border-2 border-ink"
                  style={{ left: sp.x - 4, top: -3, width: 8, height: CLOCK_H + 10, background: 'var(--color-line)' }}
                />
              );
            })}
            {/* "Now" on the clock */}
            <div
              data-now=""
              aria-hidden="true"
              className="absolute rounded-full"
              style={{ left: TRACK_X - 2, top: -3, width: 4, height: CLOCK_H + 10, background: 'var(--color-action-dark)' }}
            />
            <div className="absolute inset-0" style={{ top: -(layout.clockY - 4) }}>
              {layout.timeLabels.map((p, k) => (
                <div key={'t' + k} data-piece-label={p.piece !== undefined ? p.slot : undefined}>
                  <Label
                    p={p}
                    rowY={layout.timeRowY}
                    levels={timeLevels}
                    above={false}
                    text={p.slot.startsWith('unit:') ? (state.cut.size > 0 ? `1 ${timeName}` : undefined) : state.text.get(p.slot)}
                    struck={excludedSlots.has(p.slot)}
                    fresh={fresh.has(p.slot)}
                  />
                </div>
              ))}
              {layout.clockBraceY !== null && (
                <Brace x={TRACK_X} w={TRACK_W} y={layout.clockBraceY} text={clockBraceText} under ringed={clockBraceRing} fresh={fresh.has(stepped ? `time:${stepped.id}` : 'total:time')} />
              )}
              {!st && layout.cardY !== null && (
                <div
                  data-label="avg"
                  className="absolute left-1/2 -translate-x-1/2 rounded-[12px] border-2 border-ink bg-card px-[12px] text-[14px] font-extrabold whitespace-nowrap"
                  style={{ top: layout.cardY, height: CARD_H - 6, lineHeight: `${CARD_H - 10}px`, visibility: avgText ? 'visible' : 'hidden', color: avgText === '?' ? 'var(--color-ink-muted)' : 'var(--color-ink)' }}
                >
                  Average speed = {avgText ?? ''}
                  {ring === 'avg' && <Ring box={{ x: 6, y: 2, w: labelWidth(`Average speed = ${avgText ?? ''}`) + 14, h: CARD_H - 14 }} />}
                </div>
              )}
              {!st && layout.convY !== null && scene.convert && (
                <div
                  ref={convRef}
                  className="absolute left-1/2 rounded-[12px] border-2 border-ink bg-card px-[12px] py-[2px] text-[14px] font-extrabold whitespace-nowrap"
                  style={{ top: layout.convY, lineHeight: `${CONV_ROW}px`, transform: `translateX(-50%) scale(${convScale})`, transformOrigin: '50% 0%' }}
                >
                  {(() => {
                    const leg = scene.legs[0];
                    const from = state.text.get('conv:from');
                    const mid = state.text.get('conv:mid');
                    const to = state.text.get(`speed:${leg.id}`);
                    const muted = (t: string | undefined) => ({ color: t === '?' || t === undefined ? 'var(--color-ink-muted)' : 'var(--color-ink)' });
                    return layout.convRows === 2 ? (
                      <>
                        <div><span>{from}</span> = <span data-label="conv:mid" style={muted(mid)}>{mid ?? '?'}</span></div>
                        <div className="text-center">= <span data-label={`speed:${leg.id}`} style={muted(to)}>{to ?? '?'}</span></div>
                      </>
                    ) : (
                      <div><span>{from}</span> = <span data-label={`speed:${leg.id}`} style={muted(to)}>{to ?? '?'}</span></div>
                    );
                  })()}
                </div>
              )}
            </div>
          </div>

          {ringBox && <div className="absolute" style={{ left: 0, top: 0 }}><Ring box={ringBox} /></div>}
        </div>
  );

  // The cards under the picture on the stage: the change of unit, the average speed.
  const muted = (t: string | undefined) => t === '?' || t === undefined;
  const leg0 = scene.legs[0];
  const stageCards = st && (
    <>
      {layout.convY !== null && scene.convert && leg0 && (() => {
        const from = state.text.get('conv:from');
        const mid = state.text.get('conv:mid');
        const to = state.text.get(`speed:${leg0.id}`);
        const mark = (slot: string, t: string | undefined) => (
          <span data-label={slot} className={fresh.has(slot) && !muted(t) ? 'hlw mint' : undefined} style={{ color: muted(t) ? 'var(--color-ink-muted)' : undefined }}>{t ?? '?'}</span>
        );
        return (
          <StageCard st={st}>
            {layout.convRows === 2 ? (
              <>
                <div><span>{from}</span> = {mark('conv:mid', mid)}</div>
                <div>= {mark(`speed:${leg0.id}`, to)}</div>
              </>
            ) : (
              <div><span>{from}</span> = {mark(`speed:${leg0.id}`, to)}</div>
            )}
          </StageCard>
        );
      })()}
      {layout.cardY !== null && (
        <StageCard st={st} label="avg" hidden={!avgText} muted={avgText === '?'} ring={ring === 'avg'}>
          Average speed = <span className={fresh.has('avg') && avgText !== '?' ? 'hlw mint' : undefined}>{avgText ?? ''}</span>
        </StageCard>
      )}
    </>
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
          <StageWork st={st} ledger={ledger} state={state}>{stageCards}</StageWork>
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
              className="absolute flex items-center gap-1 text-[13px] font-bold leading-none whitespace-nowrap"
              style={{
                left: (i % layout.ledgerCols) * colW + 6,
                top: layout.ledgerY + Math.floor(i / layout.ledgerCols) * LEDGER_ROW,
                height: LEDGER_ROW - 4,
                visibility: shown ? 'visible' : 'hidden',
                opacity: shown ? (latest || state.tick === i ? 1 : 0.6) : 0,
                color: state.tick === i ? 'var(--color-success)' : 'var(--color-ink)',
                transition: 'opacity 500ms',
              }}
            >
              <span>{line}</span>
              {state.tick === i && <span data-tick="" aria-hidden="true" className="text-[16px] font-extrabold">✓</span>}
            </div>
          );
        })}
      </div>
      )}
    </div>
  );
}
