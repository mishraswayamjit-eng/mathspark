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
 * What the board says, and that it can be drawn, come from src/lib/living/journey/board.ts,
 * the numbers the truth rules check. The one-trip picture is drawn from ./bigLayout.ts: the
 * same strips at the size they are shown, with every word at reading size (21px on a phone,
 * up to 30px on the stage) and the speed in the top half of the road, clear of the token.
 *
 * On the lesson stage (a wide board box, src/components/living/tape/room.ts) the working
 * (cards and ladder) sits beside or under the picture in the board type steps
 * (./stageLayout.ts). On a phone it sits under the picture at 22px, and the board is as tall
 * as it needs (the page scrolls).
 */

import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import gsap from 'gsap';
import type { LivingBoardProps } from '../boardViews';
import { ledgerBlock, useStageRoom } from '../tape/room';
import { cursorsOf } from '@/lib/living/scene';
import { convLines, journeyBoardAt, ledgerLines, type JourneyBoardState } from '@/lib/living/journey/board';
import type { JourneyLeg, JourneyScene } from '@/lib/living/journey/types';
import PairBoard from './PairBoard';
import { DONE, DRIVE_MAX_S, DRIVE_MIN_S, FILL, INK, PALE, POP_S, Ring, StageCard, StageWork, TOPIC, freshSlots, widestTexts, type Box, type WorkStage } from './parts';
import { tripStageLayout } from './stageLayout';
import { bigJourneyLayout, bigLabelTop, bigLabelWidth, bigTokenX, fitBigJourney, type BigJourney, type BigLabel } from './bigLayout';

/** On a phone: the picture's words, and the working under it, at reading size (px). */
const PHONE_PX = 21;
const PHONE_WORK: WorkStage['ledgerType'] = { px: 22, cls: 'text-heading' };

/** Where each slot's label sits in the picture (for rings). */
function slotBoxes(scene: JourneyScene, L: BigJourney): Map<string, Box> {
  const out = new Map<string, Box>();
  for (const p of L.distLabels) {
    if (p.piece !== undefined && p.piece > 0) continue;
    out.set(p.slot, { x: p.x, y: bigLabelTop(L, p, true), w: p.w, h: L.row - 4 });
  }
  for (const p of L.timeLabels) {
    if (p.piece !== undefined) continue;
    out.set(p.slot, { x: p.x, y: bigLabelTop(L, p, false), w: p.w, h: L.row - 4 });
  }
  for (const l of scene.legs) {
    const r = L.road.get(l.id);
    if (r && L.speedH > 0) out.set(`speed:${l.id}`, { x: r.x + 4, y: L.roadY + 4, w: r.w - 8, h: L.speedH - 8 });
  }
  return out;
}

/** A label over the road or under the clock strip. */
function TripLabel({ L, p, above, text, struck, fresh = false }: { L: BigJourney; p: BigLabel; above: boolean; text: string | undefined; struck?: boolean; fresh?: boolean }) {
  return (
    <div
      data-label={p.piece === undefined ? p.slot : undefined}
      className="absolute text-center font-extrabold whitespace-nowrap"
      style={{
        left: p.x, top: bigLabelTop(L, p, above), width: p.w, height: L.row - 2, fontSize: L.px, lineHeight: `${L.row - 2}px`,
        visibility: text === undefined ? 'hidden' : 'visible',
        color: text === '?' || struck ? 'var(--color-ink-muted)' : 'var(--color-ink)',
        textDecoration: struck ? 'line-through' : undefined,
      }}
    >
      {fresh && text ? <span className="hlw mint">{text}</span> : text ?? ''}
    </div>
  );
}

/** A brace along a whole strip with its total: over the road, or under the clock strip. */
function TripBrace({ L, y, text, under, ringed, fresh = false }: { L: BigJourney; y: number; text: string | undefined; under: boolean; ringed: boolean; fresh?: boolean }) {
  const x = L.trackX;
  const w = L.trackW;
  const label = text ?? '?';
  const lw = bigLabelWidth(label, L.px) + 4;
  const lx = Math.max(-x, Math.min(L.W - x - lw, w / 2 - lw / 2));
  const path = `M1 1 Q1 6 ${w / 4} 6 L${w / 2 - 4} 6 Q${w / 2} 6 ${w / 2} 11 Q${w / 2} 6 ${w / 2 + 4} 6 L${(3 * w) / 4} 6 Q${w - 1} 6 ${w - 1} 1`;
  const labelY = under ? 14 : 0;
  return (
    <div className="absolute" style={{ left: x, top: y, width: w, height: L.braceH, visibility: text === undefined ? 'hidden' : 'visible' }}>
      <svg width={w} height={12} viewBox={`0 0 ${w} 12`} aria-hidden="true" className="absolute left-0"
        style={{ top: under ? 1 : L.braceH - 13, transform: under ? undefined : 'scaleY(-1)' }}>
        <path d={path} fill="none" stroke="var(--color-ink)" strokeWidth={2} strokeLinecap="round" />
      </svg>
      <div
        data-label={under ? 'total:time' : 'total:dist'}
        className="absolute text-center font-extrabold whitespace-nowrap"
        style={{ left: lx, width: lw, top: labelY, height: L.row - 2, fontSize: L.px, lineHeight: `${L.row - 2}px`, color: label === '?' ? 'var(--color-ink-muted)' : 'var(--color-ink)' }}
      >
        {fresh ? <span className="hlw mint">{label}</span> : label}
      </div>
      {ringed && <Ring box={{ x: lx, y: labelY + 2, w: lw, h: L.row - 6 }} />}
    </div>
  );
}

/** One trip on a road, or two movers sharing one (PairBoard). */
export default function JourneyBoard(props: LivingBoardProps<JourneyScene>) {
  return props.scene.pair ? <PairBoard {...props} /> : <TripBoard {...props} />;
}

function TripBoard({ scene, cursor, cursorKey, animate, reducedMotion, size }: LivingBoardProps<JourneyScene>) {
  const stageRef = useRef<HTMLDivElement>(null);
  const prevRef = useRef<JourneyBoardState | null>(null);
  const lastKeyRef = useRef<number | null>(null);
  const [boxW, setBoxW] = useState(0);

  const ledger = useMemo(() => ledgerLines(scene), [scene]);
  const state = useMemo(() => journeyBoardAt(scene, cursor), [scene, cursor]);
  const all = useMemo(() => cursorsOf(scene), [scene]);
  const stepped = scene.legs.find((l) => l.steps);
  const texts = useMemo(() => widestTexts(scene), [scene]);
  const hasConv = !!scene.convert && texts.has('conv:from');
  const convRows = texts.has('conv:mid') ? 2 : 1;
  const hasAvg = texts.has('avg');

  useLayoutEffect(() => {
    const el = stageRef.current;
    if (!el) return undefined;
    const fit = () => setBoxW(el.clientWidth);
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // ── The room: the stage layout on a wide lesson stage, the phone board elsewhere ──
  const room = useStageRoom(stageRef, size);
  const st = useMemo(() => {
    if (!room) return null;
    const cards = [
      ...convLines(scene, (slot) => texts.get(slot)),
      ...(hasAvg ? [`Average speed = ${texts.get('avg') ?? '?'}`] : []),
    ];
    return tripStageLayout((w, px) => bigJourneyLayout(scene, w, px), cards, cards.length, ledger, room);
  }, [room, scene, texts, hasAvg, ledger]);
  const phoneW = boxW > 0 ? boxW : 340;
  const L = useMemo(
    () => (st ? bigJourneyLayout(scene, st.picW, st.px) : fitBigJourney(scene, phoneW, PHONE_PX)),
    [st, scene, phoneW],
  );
  const work: WorkStage = useMemo(() => {
    if (st) return st;
    const { cols, spans } = ledgerBlock(ledger, PHONE_WORK.px, phoneW);
    return { mode: 'band', work: { x: 0, y: 0, w: phoneW }, ledgerType: PHONE_WORK, cardType: PHONE_WORK, cols, spans };
  }, [st, ledger, phoneW]);
  const boxes = useMemo(() => slotBoxes(scene, L), [scene, L]);
  const layoutKey = `${st ? st.mode : room === undefined ? 'unmeasured' : 'phone'}:${L.W}:${L.px}:${L.height}`;

  // ── Moves ─────────────────────────────────────────────────────────────────
  useLayoutEffect(() => {
    // Not measured yet: the layout is about to change, so the move waits for it.
    if (room === undefined) return;
    const board = stageRef.current;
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
    const roadAt = (d: number) => bigTokenX(L, scene, d, 'road') - L.trackX;
    const clockAt = (d: number) => bigTokenX(L, scene, d, 'clock') - L.trackX;

    // The board as it stands after this move.
    const setStill = (driven: number) => {
      scene.legs.forEach((l, i) => {
        gsap.set(qa(`[data-done="${l.id}"]`), { scaleX: i < driven ? 1 : 0, transformOrigin: '0% 50%' });
      });
      const tok = q('[data-token]');
      if (tok) gsap.set(tok, { x: roadAt(driven) });
      const train = q('[data-train]');
      if (train) gsap.set(train, { x: roadAt(driven) });
      const now = q('[data-now]');
      if (now) gsap.set(now, { x: clockAt(driven) });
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
        if (tok) gsap.set(tok, { x: L.trackW });
        if (now) gsap.set(now, { x: L.trackW });
        if (train) {
          gsap.set(train, { x: L.trackW });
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
        if (now) track(gsap.fromTo(now, { x: clockAt(idx) }, { x: clockAt(idx + 1), duration: share, delay: at, ease: 'none' }));
        if (tok) {
          const x0 = roadAt(idx);
          const x1 = roadAt(idx + 1);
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
  }, [cursorKey, layoutKey]);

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
  const fresh = st ? freshSlots(state) : new Set<string>();
  const unitName = `absolute text-center font-extrabold ${st ? TOPIC.textDeep : 'text-ink-muted'}`;
  const { trackX, trackW } = L;

  const picture = (
    <div className="relative font-sans text-ink" style={{ width: L.W, height: L.height, visibility: state.shown ? 'visible' : 'hidden' }}>
      {/* The road */}
      <div data-strip="" className="absolute inset-0">
        <div className={unitName} style={{ left: 0, top: L.roadY, width: L.nameW, height: L.roadH, lineHeight: `${L.roadH}px`, fontSize: L.px }} aria-hidden="true">
          {scene.units.dist}
        </div>
        <div className="absolute overflow-hidden rounded-[8px] border-2 border-ink bg-card" style={{ left: trackX - 2, top: L.roadY - 2, width: trackW + 4, height: L.roadH + 4 }}>
          {scene.legs.map((l) => {
            const sp = L.road.get(l.id);
            if (!sp || l.kind === 'stop') return null;
            return (
              <div key={l.id} className="absolute top-0" style={{ left: sp.x - trackX, width: sp.w, height: L.roadH, background: PALE[l.tone] }}>
                <div data-done={l.id} className="absolute inset-0" style={{ background: DONE[l.tone] }} />
              </div>
            );
          })}
          {scene.legs.map((l, i) => {
            const sp = L.road.get(l.id);
            if (!sp || i === 0 || l.kind === 'stop') return null;
            return <div key={'e' + l.id} aria-hidden="true" className="absolute top-0 bg-ink" style={{ left: sp.x - trackX - 1, width: 2, height: L.roadH }} />;
          })}
          {stepped && L.roadPieces.slice(1).map((p, k) => (
            <div key={'c' + k} data-cut="" aria-hidden="true" className="absolute top-0" style={{ left: p.x - trackX - 1, width: 2, height: L.roadH, background: 'var(--color-ink)', transformOrigin: '50% 0%' }} />
          ))}
          {/* The speed, in the top half of its leg: the token drives along the bottom half, never over it. */}
          {scene.legs.map((l) => {
            const sp = L.road.get(l.id);
            const text = state.text.get(`speed:${l.id}`);
            const fit = L.speedFit.get(`speed:${l.id}`);
            if (!sp || !text || !fit || fit === 'none') return null;
            return (
              <div
                key={'s' + l.id}
                data-label={`speed:${l.id}`}
                className="absolute top-0 text-center font-extrabold whitespace-nowrap"
                style={{ left: sp.x - trackX, width: sp.w, height: L.speedH, lineHeight: `${L.speedH}px`, fontSize: L.px, color: text === '?' ? 'var(--color-ink-muted)' : INK[l.tone] }}
              >
                {fit === 'short' ? text.split(' ')[0] : text}
              </div>
            );
          })}
        </div>
        {/* Stops: a pin on the road, where the token waits (grey when the question leaves the stop out) */}
        {scene.legs.map((l) => {
          const sp = L.road.get(l.id);
          if (!sp || l.kind !== 'stop') return null;
          return (
            <div key={'p' + l.id} aria-hidden="true" className="absolute rounded-full border-2 border-ink"
              style={{ left: sp.x - 5, top: L.roadY - 7, width: 10, height: L.roadH + 14, background: l.excluded ? 'var(--color-line)' : FILL.taken }} />
          );
        })}
        {L.distLabels.map((p, k) => (
          <div key={'d' + k} data-piece-label={p.piece !== undefined ? p.slot : undefined}>
            <TripLabel L={L} p={p} above
              text={p.slot === 'past' ? scene.train?.past : state.text.get(p.slot)}
              struck={false} fresh={fresh.has(p.slot)} />
          </div>
        ))}
        {L.roadBraceY !== null && (
          <TripBrace L={L} y={L.roadBraceY} text={roadBraceText} under={false} ringed={roadBraceRing} fresh={fresh.has(stepped ? `dist:${stepped.id}` : 'total:dist')} />
        )}
        {/* A train: a bar from its back end (the token) up to the pole at the end of the road */}
        {scene.train && (
          <>
            <div aria-hidden="true" className="absolute overflow-hidden" style={{ left: trackX, top: L.roadY + L.roadH - 9, width: trackW, height: 7 }}>
              <div
                data-train=""
                className="absolute left-0 top-0 rounded-[4px]"
                style={{
                  width: trackW, height: 7,
                  background: 'repeating-linear-gradient(90deg, var(--color-ink) 0 22px, color-mix(in srgb, var(--color-ink) 45%, var(--color-card)) 22px 25px)',
                }}
              />
            </div>
            <div aria-hidden="true" className="absolute rounded-full bg-ink" style={{ left: trackX + trackW - 1, top: L.roadY - 10, width: 3, height: L.roadH + 16 }} />
          </>
        )}
        {/* The token */}
        <div
          data-token=""
          aria-hidden="true"
          className="absolute rounded-full border-[3px] border-card"
          style={{
            left: trackX - L.token / 2, top: L.roadY + L.laneY - L.token / 2, width: L.token, height: L.token,
            background: 'var(--color-action)', boxShadow: '0 1px 4px color-mix(in srgb, var(--color-ink) 35%, transparent)',
          }}
        />
      </div>

      {/* The clock strip */}
      <div data-strip="" className="absolute inset-0">
        <div className={unitName} style={{ left: 0, top: L.clockY, width: L.nameW, height: L.clockH, lineHeight: `${L.clockH}px`, fontSize: L.px }} aria-hidden="true">
          {timeName}
        </div>
        <div className="absolute overflow-hidden rounded-[6px] border-2 border-ink bg-card" style={{ left: trackX - 2, top: L.clockY - 2, width: trackW + 4, height: L.clockH + 4 }}>
          {scene.legs.map((l) => {
            const sp = L.clock.get(l.id);
            if (!sp) return null;
            return (
              <div key={l.id} className="absolute top-0" style={{ left: sp.x - trackX, width: sp.w, height: L.clockH, background: PALE[l.tone] }}>
                <div data-done={l.id} className="absolute inset-0" style={{ background: l.kind === 'stop' ? FILL.taken : DONE[l.tone] }} />
              </div>
            );
          })}
          {scene.legs.map((l, i) => {
            const sp = L.clock.get(l.id);
            if (!sp || i === 0) return null;
            return <div key={'e' + l.id} aria-hidden="true" className="absolute top-0 bg-ink" style={{ left: sp.x - trackX - 1, width: 2, height: L.clockH }} />;
          })}
          {stepped && L.clockPieces.slice(1).map((p, k) => (
            <div key={'c' + k} data-cut="" aria-hidden="true" className="absolute top-0" style={{ left: p.x - trackX - 1, width: 2, height: L.clockH, background: 'var(--color-ink)', transformOrigin: '50% 0%' }} />
          ))}
        </div>
        {/* A stop left out of the time: a grey pin on the clock strip, taking no room */}
        {scene.legs.map((l) => {
          const sp = L.clock.get(l.id);
          if (!sp || !l.excluded) return null;
          return (
            <div key={'x' + l.id} aria-hidden="true" className="absolute rounded-full border-2 border-ink"
              style={{ left: sp.x - 4, top: L.clockY - 7, width: 8, height: L.clockH + 10, background: 'var(--color-line)' }} />
          );
        })}
        {/* "Now" on the clock */}
        <div data-now="" aria-hidden="true" className="absolute rounded-full"
          style={{ left: trackX - 2, top: L.clockY - 7, width: 4, height: L.clockH + 10, background: 'var(--color-action-dark)' }} />
        {L.timeLabels.map((p, k) => (
          <div key={'t' + k} data-piece-label={p.piece !== undefined ? p.slot : undefined}>
            <TripLabel
              L={L}
              p={p}
              above={false}
              text={p.slot.startsWith('unit:') ? (state.cut.size > 0 ? `1 ${timeName}` : undefined) : state.text.get(p.slot)}
              struck={excludedSlots.has(p.slot)}
              fresh={fresh.has(p.slot)}
            />
          </div>
        ))}
        {L.clockBraceY !== null && (
          <TripBrace L={L} y={L.clockBraceY} text={clockBraceText} under ringed={clockBraceRing} fresh={fresh.has(stepped ? `time:${stepped.id}` : 'total:time')} />
        )}
      </div>

      {ringBox && <div className="absolute" style={{ left: 0, top: 0 }}><Ring box={ringBox} /></div>}
    </div>
  );

  // The cards with the working: the change of unit, the average speed.
  const muted = (t: string | undefined) => t === '?' || t === undefined;
  const leg0 = scene.legs[0];
  const highlight = (slot: string, t: string | undefined) => (st && fresh.has(slot) && !muted(t) ? 'hlw mint' : undefined);
  const cards = (
    <>
      {hasConv && leg0 && (() => {
        const from = state.text.get('conv:from');
        const mid = state.text.get('conv:mid');
        const to = state.text.get(`speed:${leg0.id}`);
        const mark = (slot: string, t: string | undefined) => (
          <span data-label={slot} className={highlight(slot, t)} style={{ color: muted(t) ? 'var(--color-ink-muted)' : undefined }}>{t ?? '?'}</span>
        );
        return (
          <StageCard st={work}>
            {convRows === 2 ? (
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
      {hasAvg && (
        <StageCard st={work} label="avg" hidden={!avgText} muted={avgText === '?'} ring={ring === 'avg'}>
          Average speed = <span className={highlight('avg', avgText)}>{avgText ?? ''}</span>
        </StageCard>
      )}
    </>
  );
  const hasCards = hasConv || hasAvg;

  return (
    <div
      ref={stageRef}
      data-board-fit="stage"
      data-board-layout={st ? st.mode : undefined}
      className={st ? 'relative w-full overflow-hidden bg-paper font-sans text-ink' : 'relative w-full font-sans text-ink'}
      style={st ? { height: st.height } : undefined}
      role="img"
      aria-label={scene.title}
    >
      {st ? (
        <>
          <div className="absolute" style={{ left: st.pic.x, top: st.pic.y }}>{picture}</div>
          <StageWork st={st} ledger={ledger} state={state}>{hasCards ? cards : undefined}</StageWork>
        </>
      ) : (
        <div className="pb-2">
          {picture}
          <div className="mt-1">
            <StageWork st={work} ledger={ledger} state={state} flow>{hasCards ? cards : undefined}</StageWork>
          </div>
        </div>
      )}
    </div>
  );
}
