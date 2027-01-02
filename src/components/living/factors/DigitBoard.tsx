'use client';

import { useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import gsap from 'gsap';
import type { LivingBoardProps } from '../boardViews';
import { digitBoardAt, type DigitBoardState } from '@/lib/living/factors/digitState';
import { DIGIT_W, ROW_H, digitLayout, type DigitLayout } from '@/lib/living/factors/digitLayout';
import { parseTileKey, STAR, type DigitRow, type DigitScene } from '@/lib/living/factors/digitTypes';
import { topicFamilyClasses } from '@/data/topicColors';
import { boxRoomOf, onStage } from './stage';

/**
 * The digit-test scene of the factor tree board (Living Maths): a divisibility rule worked
 * visibly on a number's digits.
 *
 * Everything has its place from the start (digitLayout), so nothing on the board ever
 * shifts: each animation is one journey to where a thing belongs.
 *   - A number arrives as digit tiles. The digits a test looks at light up; for 11 the
 *     tiles take their place colours (indigo for the 1st, 3rd, …; teal for the 2nd, 4th, …),
 *     the same two colours the factor trees use for their two numbers.
 *   - A row is built from copies of the tiles ("3 + 5 + 9 + 6 = 23") or of an earlier total
 *     ("23 = 3 × 7 + 2"); a remainder shows in the retry colour.
 *   - A number that passes gets a ring; one that doesn't fades back, with its rows.
 *   - A missing digit: each try writes its sum and its times-table line side by side; the
 *     digit that works flies up into the stars; the answer is ringed; the check is ticked.
 *   - Solving for hidden digits (P, Q, ✻): each rule's rows are written under the tiles; when
 *     a digit is certain it flies up into its tiles; a number crossed off for NOT is struck
 *     through; every number that fits is divided and ticked.
 *   - Factor pairs: two pairs to a line, then the count, the answer and the list of factors.
 * What flies is only the digit or number, never a copy of the whole tile.
 * A camera keeps the move in view. When the number's tiles have scrolled up out of view (a
 * long run of tries, say), a small copy of the number, with every digit found so far,
 * stays pinned at the top of the board. Only transform and opacity are animated. With
 * reduced motion, each move simply appears in place.
 *
 * Everything is placed in board units (digitLayout, DIGIT_W wide) and the board is scaled as a
 * whole, so moves land in the right place at any size. On the lesson stage (the board sizing
 * contract, src/components/living/LivingScene.tsx) the board fills its box: as wide as the box
 * allows while still showing STAGE_VIEW board units of height (about what a phone shows), on
 * graph paper in the comparing family's colours, and the rows just written are marked with the
 * mint highlighter. In a column (phones, the practice sheet) it is drawn at phone size as before.
 */

/** How long one move takes. */
export const MOVE_MS = 850;

const PLACE_INK = ['var(--color-action)', 'var(--color-strong)'];
/** On the stage: the least board height kept in view (board units), and the largest scale. */
const STAGE_VIEW = 240;
const STAGE_MAX_SCALE = 2.2;
const COMPARING = topicFamilyClasses('comparing');
const PLACE_TINT = ['color-mix(in srgb, var(--color-action) 10%, var(--color-card))', 'var(--color-strong-soft)'];

interface Box { x: number; y: number; w: number; h: number }

export default function DigitBoard({ scene, cursor, cursorKey, animate, reducedMotion, size = 'tall' }: LivingBoardProps<DigitScene>) {
  const stageRef = useRef<HTMLDivElement>(null);
  const camRef = useRef<HTMLDivElement>(null);
  const pinRef = useRef<HTMLDivElement>(null);
  const overlayRef = useRef<HTMLDivElement>(null);
  const prevRef = useRef<DigitBoardState | null>(null);
  const lastKeyRef = useRef<number | null>(null);
  const [scale, setScale] = useState(1);
  const [stageW, setStageW] = useState(DIGIT_W);
  const [stage, setStage] = useState(false);
  const fitRef = useRef<(() => void) | null>(null);
  const stageOnRef = useRef(false);
  const boxWRef = useRef(0);

  const lay = useMemo(() => digitLayout(scene), [scene]);
  /**
   * Factor pairs are short rows, so they are written large: on a 340px phone (board scale about
   * 0.92) every number stays at 20px or more (mixed-round3.md). Other modes keep their type.
   */
  const bigType = scene.mode === 'pairs';
  /** Is this character a hidden digit (a star, or a solve scene's letter)? */
  const isHole = (c: string) => c === STAR || (scene.mode === 'solve' && (scene.holes ?? []).some((h) => h.name === c));
  const state = useMemo(() => digitBoardAt(scene, cursor), [scene, cursor]);
  /** The line each row is written on, and the digits tried that did not work. */
  const rowLine = useMemo(() => {
    const out = new Map<string, number>();
    scene.lines.forEach((line, l) => line.frames.forEach((f) => (f.rows ?? []).forEach((id) => out.set(id, l))));
    return out;
  }, [scene]);
  const missedDigits = useMemo(
    () => new Set(scene.rows.filter((r) => r.kind === 'fact' && r.digit !== undefined && r.tokens.some((t) => t.id === 'r')).map((r) => r.digit)),
    [scene],
  );

  // ── Fit the board's width to the screen ──────────────────────────────────
  useLayoutEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    const fit = () => {
      const w = stage.clientWidth;
      const h = stage.clientHeight;
      const room = boxRoomOf(stage);
      const big = onStage(room, size, stageOnRef.current && room.boardW === boxWRef.current);
      stageOnRef.current = big;
      boxWRef.current = room.boardW;
      setStage(big);
      setStageW(w);
      // On the stage: as wide as the box allows, still showing STAGE_VIEW units of height.
      // At phone size: as it always was.
      setScale(big
        ? Math.max(0.6, Math.min(STAGE_MAX_SCALE, (w - 16) / DIGIT_W, h > 0 ? h / STAGE_VIEW : Infinity))
        : Math.min(1.3, Math.max(0.6, (w - 8) / DIGIT_W)));
    };
    fitRef.current = fit;
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(stage);
    return () => ro.disconnect();
  }, [size]);
  // The box may change --board-h without changing the board's size: look again after every render.
  useLayoutEffect(() => { fitRef.current?.(); });

  // ── Moves ─────────────────────────────────────────────────────────────────
  useLayoutEffect(() => {
    const stage = stageRef.current;
    const cam = camRef.current;
    const overlay = overlayRef.current;
    if (!stage || !cam || !overlay) return;

    const boxOf = (el: Element): Box => {
      // The scale is read off the camera itself, so a transform on a parent doesn't throw it out.
      const o = cam.getBoundingClientRect();
      const k = o.width / DIGIT_W || scale;
      const r = el.getBoundingClientRect();
      return { x: (r.left - o.left) / k, y: (r.top - o.top) / k, w: r.width / k, h: r.height / k };
    };
    const byKey = (k: string) => cam.querySelector<HTMLElement>(`[data-k="${k}"]`);
    const prev = prevRef.current ?? (cursor.line === 0 && cursor.frame === 0 ? digitBoardAt(scene, { line: 0, frame: -1 }) : null);
    const fresh = lastKeyRef.current !== cursorKey;
    lastKeyRef.current = cursorKey;
    const frame = scene.lines[cursor.line]?.frames[cursor.frame];
    const forward = animate && fresh && prev !== null && !reducedMotion && frame !== undefined;
    const move = MOVE_MS / 1000;
    const tweens: gsap.core.Animation[] = [];
    const track = <T extends gsap.core.Animation>(t: T) => { tweens.push(t); return t; };

    // The camera keeps the move a little above the middle of the stage (board units).
    const stageH = stage.clientHeight / scale;
    let focus = focusY(scene, lay, cursor);
    // A hidden digit flying up into its tiles: keep the tiles in view too, when they fit.
    const setOf = scene.lines[cursor.line]?.frames[cursor.frame]?.set?.of;
    const setBox = setOf ? lay.boxes[setOf] : undefined;
    if (setBox && focus - setBox.y < stageH * 0.8) focus = Math.min(focus, setBox.y + stageH * 0.42);
    const tall = scene.mode === 'solve' || scene.mode === 'pairs';
    const lowest = Math.min(0, stageH - lay.height - 4);
    let target = Math.round(Math.max(lowest, Math.min(0, stageH * (tall ? 0.7 : 0.5) - focus)));
    if (tall) {
      // Never cut the tiles or a written row in half at the top edge: hide it, or show all of it.
      const bands = [
        ...Object.values(lay.boxes).map((b) => [b.y - 8, b.y + b.h + 8] as const),
        ...Object.values(lay.rows).map((r) => [r.y - ROW_H / 2, r.y + ROW_H / 2] as const),
      ];
      for (const [top, bottom] of bands) {
        const view = -target;
        if (view > top + 1 && view < bottom - 1) target = -bottom >= lowest ? -Math.ceil(bottom) : -Math.max(0, Math.floor(top));
      }
    }
    // The pinned copy of the number: on once its tiles are mostly out of view at the top.
    const pin = pinRef.current;
    const pinOf = pinned(scene);
    const pinBox = pinOf ? lay.boxes[pinOf] : undefined;
    if (pin && pinBox) {
      const on = -target > pinBox.y + pinBox.h * 0.5;
      const was = pin.dataset.on === '1';
      pin.dataset.on = on ? '1' : '0';
      if (forward && on !== was) track(gsap.to(pin, { opacity: on ? 1 : 0, duration: 0.35, delay: on ? 0.3 : 0 }));
      else gsap.set(pin, { opacity: on ? 1 : 0 });
    }

    const from = Number(cam.dataset.camY ?? target);
    cam.dataset.camY = String(target);
    gsap.set(cam, { y: from });
    if (forward && from !== target) track(gsap.to(cam, { y: target, duration: 0.6, ease: 'power2.inOut' }));
    else gsap.set(cam, { y: target });

    if (!forward) {
      overlay.innerHTML = '';
      prevRef.current = state;
      return () => tweens.forEach((t) => t.kill());
    }

    /** What flies: just the digit or number, in its own colour and size, over the middle of where it starts. */
    const ghostOf = (el: HTMLElement): HTMLElement => {
      const b = boxOf(el);
      const cs = getComputedStyle(el);
      const g = document.createElement('div');
      g.textContent = (el.textContent ?? '').trim();
      g.setAttribute('aria-hidden', 'true');
      Object.assign(g.style, {
        position: 'absolute', whiteSpace: 'nowrap', lineHeight: '1', fontVariantNumeric: 'tabular-nums',
        fontSize: cs.fontSize, fontWeight: '800', color: cs.color,
        textShadow: '0 0 3px var(--color-card), 0 0 3px var(--color-card)',
      } as CSSProperties);
      overlay.appendChild(g);
      g.style.left = b.x + b.w / 2 - g.offsetWidth / 2 + 'px';
      g.style.top = b.y + b.h / 2 - g.offsetHeight / 2 + 'px';
      return g;
    };
    const fly = (src: HTMLElement, to: Box, delay: number, fade: boolean) => {
      const g = ghostOf(src);
      const s = boxOf(g);
      track(gsap.to(g, {
        x: to.x + to.w / 2 - (s.x + s.w / 2), y: to.y + to.h / 2 - (s.y + s.h / 2),
        opacity: fade ? 0.25 : 1, duration: move * 0.8, delay, ease: 'power2.inOut',
        onComplete: () => g.remove(),
      }));
    };
    const pop = (el: Element, delay: number) =>
      track(gsap.fromTo(el, { opacity: 0, scale: 0.5 }, { opacity: 1, scale: 1, duration: move * 0.5, delay, ease: 'back.out(2)' }));

    // 1. A number arrives: its tiles pop in, left to right.
    for (const id of frame.numbers ?? []) {
      const n = scene.numbers.find((x) => x.id === id);
      n?.digits.forEach((_, j) => {
        const el = byKey(`d:${id}:${j}`);
        if (el) pop(el, j * 0.06);
      });
    }

    // 2. Rows, one after another: copies fly in from the tiles and earlier totals.
    (frame.rows ?? []).forEach((rid, ri) => {
      const r = scene.rows.find((x) => x.id === rid);
      if (!r) return;
      const base = ri * move * 0.9;
      r.tokens.forEach((t) => {
        const key = `r:${rid}:${t.id}`;
        const el = byKey(key);
        if (!el) return;
        const sources = frame.from?.[key] ?? [];
        const me = boxOf(el);
        const els: HTMLElement[] = [];
        for (const s of sources) {
          if (s.startsWith('n:')) {
            const n = scene.numbers.find((x) => x.id === s.slice(2));
            n?.digits.forEach((_, j) => { const e = byKey(`d:${n.id}:${j}`); if (e) els.push(e); });
          } else if (parseTileKey(s) || s.startsWith('r:')) {
            const e = byKey(s);
            if (e) els.push(e);
          }
        }
        if (els.length === 0) {
          track(gsap.fromTo(el, { opacity: 0 }, { opacity: 1, duration: move * 0.5, delay: base + move * 0.45 }));
          return;
        }
        els.forEach((e) => fly(e, me, base, true));
        pop(el, base + move * 0.6);
      });
    });

    // 3b. A hidden digit that is certain flies up from its row into its tiles.
    if (frame.set) {
      const set = frame.set;
      const optRow = (frame.rows ?? []).map((id) => scene.rows.find((x) => x.id === id)).find((x) => x?.kind === 'options' && x.hole === set.hole);
      const src = optRow ? byKey(`r:${optRow.id}:v0`) : null;
      const base = Math.max(0, (frame.rows?.length ?? 1) - 1) * move * 0.9 + move * 0.5;
      scene.numbers.find((x) => x.id === set.of)?.digits.forEach((c, j) => {
        if (c !== set.hole) return;
        const el = byKey(`d:${set.of}:${j}`);
        if (!el) return;
        if (src) fly(src, boxOf(el), base + j * 0.05, false);
        track(gsap.fromTo(el, { scale: 1 }, { scale: 1.2, duration: 0.25, delay: base + move * 0.75, yoyo: true, repeat: 1 }));
      });
    }

    // 3. The digit found flies up into the stars.
    if (frame.fill) {
      const fill = frame.fill;
      const tryRow = scene.rows.find((x) => x.kind === 'try' && x.digit === fill.digit);
      const src = tryRow ? byKey(`r:${tryRow.id}:g0`) : null;
      scene.numbers.find((x) => x.id === fill.of)?.digits.forEach((c, j) => {
        if (c !== STAR) return;
        const el = byKey(`d:${fill.of}:${j}`);
        if (!el) return;
        if (src) fly(src, boxOf(el), j * 0.05, false);
        track(gsap.fromTo(el, { scale: 1 }, { scale: 1.2, duration: 0.25, delay: move * 0.75, yoyo: true, repeat: 1 }));
      });
    }

    // 4. A verdict that passes, the answer's ring, the check's tick.
    if (frame.verdict?.pass) {
      const ring = cam.querySelector<HTMLElement>(`[data-ring="${frame.verdict.of}"]`);
      const delay = (frame.rows?.length ?? 0) * move * 0.9;
      if (ring) track(gsap.fromTo(ring, { opacity: 0, scale: 1.25 }, { opacity: 1, scale: 1, duration: 0.6, delay, ease: 'power2.out' }));
    }
    if (frame.ringRow) {
      const r = cam.querySelector<HTMLElement>(`[data-row-ring="${frame.ringRow}"]`);
      if (r) track(gsap.fromTo(r, { opacity: 0, scale: 1.4 }, { opacity: 1, scale: 1, duration: 0.7, delay: move * 0.7, ease: 'power2.out' }));
    }
    if (frame.tick) {
      const t = cam.querySelector<HTMLElement>(`[data-tick="${frame.tick}"]`);
      if (t) pop(t, move * 1.1);
    }

    prevRef.current = state;
    return () => tweens.forEach((t) => t.progress(1).kill());
    // One run per move; the board state is derived from the cursor.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cursorKey, scale, stage]);

  // ── Drawing ───────────────────────────────────────────────────────────────
  const lit = (k: string) => state.lifts.has(k);
  const faded = (id: string) => state.verdicts.get(id) === false;
  /** A digit tried that did not work fades once the next try begins. */
  const spent = (r: DigitRow) =>
    (r.kind === 'try' || r.kind === 'fact') && r.digit !== undefined && missedDigits.has(r.digit) && state.current > (rowLine.get(r.id) ?? Infinity);
  // At phone size the board takes the box's height (--board-h), so a taller box shows more.
  const phoneH = `var(--board-h, ${size === 'compact' ? '14rem' : '20rem'})`;
  const pinId = pinned(scene);
  const pinNum = pinId ? scene.numbers.find((n) => n.id === pinId) : undefined;
  const label = scene.mode === 'which'
    ? `Testing numbers with the rule for ${scene.divisor}`
    : scene.mode === 'nudge'
    ? `Finding the last digit of a product, to make ${scene.divisor} divide it`
    : scene.mode === 'pairs'
    ? `Finding the factors of ${scene.divisor} in pairs`
    : scene.mode === 'rule'
    ? `Finding the other number from the HCF, the LCM and ${scene.divisor}`
    : scene.mode === 'solve'
    ? `Working out the hidden digits so that ${scene.divisor} divides the number`
    : `Finding the hidden digit so that ${scene.divisor} divides the number`;

  /** On the stage: the rows written by this move, marked with the mint highlighter. */
  const curFrame = scene.lines[cursor.line]?.frames[cursor.frame];
  const fresh = new Set(stage ? curFrame?.rows ?? [] : []);

  return (
    <div
      ref={stageRef}
      className={stage ? `relative overflow-hidden bg-paper ${COMPARING.scope}` : 'relative overflow-hidden'}
      style={stage ? { width: '100%', height: 'var(--board-h)' } : { height: phoneH }}
      data-board-fit={stage ? 'stage' : undefined}
      data-layout={stage ? 'stage' : undefined}
      role="img"
      aria-label={label}
    >
      <div
        className="absolute top-0"
        style={{ width: DIGIT_W, height: lay.height, left: Math.max(0, (stageW - DIGIT_W * scale) / 2), transform: `scale(${scale})`, transformOrigin: '0 0' }}
      >
        <div ref={camRef} className="relative font-display text-ink" style={{ width: DIGIT_W, height: lay.height }}>
          {/* Numbers as digit tiles */}
          {scene.numbers.map((n) => {
            const shown = state.numbers.has(n.id);
            const box = lay.boxes[n.id];
            const placed = state.places.has(n.id);
            const size = lay.tileSize[n.id];
            return (
              <div key={n.id} style={{ opacity: faded(n.id) ? 0.4 : 1, transition: 'opacity 600ms' }}>
                {box && (
                  <span
                    data-ring={n.id}
                    aria-hidden="true"
                    className="pointer-events-none absolute rounded-2xl"
                    style={{
                      left: box.x - 6, top: box.y - 6, width: box.w + 12, height: box.h + 12,
                      border: '3px solid var(--color-success)', visibility: shown && state.verdicts.get(n.id) === true ? 'visible' : 'hidden',
                    }}
                  />
                )}
                {n.digits.map((c, j) => {
                  const p = lay.tiles[`d:${n.id}:${j}`];
                  if (!p) return null;
                  const star = isHole(c);
                  const filled = scene.mode === 'solve' ? state.set.get(`${n.id}:${c}`) : state.filled.get(n.id);
                  const on = lit(`d:${n.id}:${j}`);
                  const ink = star ? (filled !== undefined ? 'var(--color-success)' : 'var(--color-ink-muted)') : placed ? PLACE_INK[j % 2] : 'var(--color-ink)';
                  const bg = on ? 'var(--color-hint)' : star && filled !== undefined ? 'var(--color-success-soft)' : placed ? PLACE_TINT[j % 2] : 'var(--color-card)';
                  const border = star && filled === undefined ? '2px dashed var(--color-ink-muted)' : `2px solid ${placed ? PLACE_INK[j % 2] : star ? 'var(--color-success)' : 'var(--color-line)'}`;
                  return (
                    <div
                      key={j}
                      data-k={`d:${n.id}:${j}`}
                      className="absolute flex items-center justify-center rounded-lg font-extrabold tabular-nums"
                      style={{
                        left: p.x - size / 2, top: p.y - size / 2, width: size, height: size, fontSize: size > 32 ? (bigType ? 22 : 21) : 18,
                        color: ink, background: bg, border, visibility: shown ? 'visible' : 'hidden',
                        scale: on ? '1.1' : undefined, transition: 'background-color 300ms, color 300ms, border-color 300ms, scale 300ms',
                      }}
                    >
                      {star ? (filled !== undefined ? filled : c) : c}
                    </div>
                  );
                })}
              </div>
            );
          })}

          {lay.times && (
            <div
              aria-hidden="true"
              className="absolute -translate-x-1/2 -translate-y-1/2 text-[22px] font-extrabold text-ink-muted"
              style={{ left: lay.times.x, top: lay.times.y, visibility: scene.numbers.every((n) => state.numbers.has(n.id)) ? 'visible' : 'hidden' }}
            >
              ×
            </div>
          )}

          {/* Written rows */}
          {scene.rows.map((r) => {
            const spot = lay.rows[r.id];
            if (!spot) return null;
            const shown = state.rows.has(r.id);
            return (
              <div
                key={r.id}
                className="absolute flex items-center"
                style={{
                  top: spot.y - ROW_H / 2, height: ROW_H, left: spot.x,
                  transform: spot.align === 'center' ? 'translateX(-50%)' : undefined,
                  opacity: faded(r.of) ? 0.4 : spent(r) ? 0.5 : 1, transition: 'opacity 600ms',
                }}
              >
                <div className={`relative flex items-center gap-[0.28em] whitespace-nowrap text-[18px] font-bold tabular-nums ${stage ? 'isolate' : ''}`} style={bigType ? { fontSize: 22 } : undefined}>
                  {stage && (
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute -inset-x-2 -inset-y-0.5 rounded-[6px] bg-hl-mint transition-opacity duration-300 motion-reduce:transition-none"
                      style={{ opacity: shown && fresh.has(r.id) ? 1 : 0, zIndex: -1 }}
                    />
                  )}
                  {r.tokens.map((t) => {
                    const struck = state.strikes.has(`r:${r.id}:${t.id}`);
                    return (
                      <span
                        key={t.id}
                        data-k={`r:${r.id}:${t.id}`}
                        className={`inline-block ${t.role === 'label' ? 'text-[16px] font-extrabold' : ''}`}
                        style={{
                          fontSize: bigType && t.role === 'label' ? 19 : undefined,
                          visibility: shown ? 'visible' : 'hidden', color: struck ? 'var(--color-ink-muted)' : tokenInk(r, t.id, t.text),
                          textDecoration: struck ? 'line-through' : undefined, textDecorationThickness: struck ? '2px' : undefined, opacity: struck ? 0.6 : 1,
                          scale: lit(`r:${r.id}:${t.id}`) ? '1.15' : undefined, transition: 'scale 300ms, opacity 400ms',
                        }}
                      >
                        {t.text}
                      </span>
                    );
                  })}
                  {(r.kind === 'result' || r.kind === 'options') && (
                    <span
                      data-row-ring={r.id}
                      aria-hidden="true"
                      className="pointer-events-none absolute -inset-x-4 -inset-y-1.5 rounded-[50%]"
                      style={{ border: '3px solid var(--color-success)', visibility: state.ringRows.has(r.id) ? 'visible' : 'hidden' }}
                    />
                  )}
                  {r.kind === 'check' && (
                    <span
                      data-tick={r.id}
                      aria-hidden="true"
                      className="absolute -right-7 font-extrabold"
                      style={{ color: 'var(--color-success)', visibility: state.ticks.has(r.id) ? 'visible' : 'hidden' }}
                    >
                      ✓
                    </span>
                  )}
                </div>
              </div>
            );
          })}

          <div ref={overlayRef} className="pointer-events-none absolute inset-0" aria-hidden="true" />
        </div>
        {pinNum && (
          <div
            ref={pinRef}
            aria-hidden="true"
            className="pointer-events-none absolute left-0 top-0 flex justify-center pb-3 pt-1.5"
            style={{ width: DIGIT_W, opacity: 0, background: 'linear-gradient(var(--color-canvas) 80%, transparent)' }}
          >
            <div className="flex gap-[3px] font-display tabular-nums">
              {pinNum.digits.map((c, j) => {
                const star = isHole(c);
                const filled = scene.mode === 'solve' ? state.set.get(`${pinNum.id}:${c}`) : state.filled.get(pinNum.id);
                const found = star && filled !== undefined;
                return (
                  <span
                    key={j}
                    className="flex h-[26px] w-[26px] items-center justify-center rounded-md text-[15px] font-extrabold"
                    style={{
                      color: found ? 'var(--color-success)' : star ? 'var(--color-ink-muted)' : 'var(--color-ink)',
                      background: found ? 'var(--color-success-soft)' : 'var(--color-card)',
                      border: star && !found ? '1.5px dashed var(--color-ink-muted)' : `1.5px solid ${found ? 'var(--color-success)' : 'var(--color-line)'}`,
                    }}
                  >
                    {found ? filled : c}
                  </span>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

/** The number a long scene pins at the top once its tiles scroll away: one number with rows under it. */
function pinned(scene: DigitScene): string | undefined {
  return scene.mode === 'missing' || scene.mode === 'solve' || scene.mode === 'pairs' ? scene.numbers[0]?.id : undefined;
}

/** The colour of a row token: place colours for 11, the retry colour for a remainder or "odd". */
function tokenInk(r: DigitRow, id: string, text: string): string | undefined {
  if (r.kind === 'alt' && r.part !== undefined) return PLACE_INK[r.part];
  if (r.kind === 'expr' && r.part !== undefined && /^\d/.test(text)) return PLACE_INK[r.part];
  if (r.kind === 'try' && r.by === 11 && r.part !== undefined && id !== 'eq') return PLACE_INK[r.part];
  if ((r.kind === 'fact' || r.kind === 'last') && (id === 'r' || id === 'pl')) return 'var(--color-retry)';
  if (r.kind === 'end' && id === 'k') return text === 'even' ? 'var(--color-success)' : 'var(--color-retry)';
  if (r.kind === 'end' && id === 'w') return 'var(--color-ink-muted)';
  if (r.kind === 'try' && id.startsWith('g') && r.by !== 11) return 'var(--color-action)';
  if ((r.kind === 'result' && id === 'v') || (r.kind === 'check' && id === 'Q')) return 'var(--color-success)';
  if (r.kind === 'result' && id === 'w') return 'var(--color-ink-muted)';
  if ((r.kind === 'count' || r.kind === 'adj') && id === 'k') return 'var(--color-action)';
  if (r.kind === 'options' && id === 'h') return 'var(--color-ink-muted)';
  if (r.kind === 'options' && /^v\d+$/.test(id)) return 'var(--color-action)';
  if (r.kind === 'expr' && !/^\d/.test(text) && text !== '+') return 'var(--color-ink-muted)';
  if (r.kind === 'pick') return 'var(--color-action)';
  if ((r.kind === 'double' && id === 'S') || (r.kind === 'less' && id === 'e')) return 'var(--color-success)';
  return undefined;
}

/** Where the camera looks for a move: the rows it writes, the number it shows, the stars it fills. */
function focusY(scene: DigitScene, lay: DigitLayout, cursor: { line: number; frame: number }): number {
  const frame = scene.lines[cursor.line]?.frames[cursor.frame];
  const ys = (frame?.rows ?? []).map((id) => lay.rows[id]?.y).filter((y): y is number => y !== undefined);
  if (ys.length > 0) return Math.max(...ys);
  // A move that only lights up rows already written (the pairs meeting): look at them.
  const litRows = (frame?.lift ?? []).map((k) => /^r:([^:]+):/.exec(k)?.[1]).map((id) => (id ? lay.rows[id]?.y : undefined)).filter((y): y is number => y !== undefined);
  if (litRows.length > 0) return Math.max(...litRows);
  const shown = frame?.numbers?.[0] ?? frame?.fill?.of;
  if (shown) {
    const box = lay.boxes[shown];
    if (box) return box.y + box.h / 2 + (scene.mode === 'which' ? 24 : 40);
  }
  const line = scene.lines[cursor.line];
  const box = line?.of ? lay.boxes[line.of] : undefined;
  return box ? box.y + box.h / 2 : 0;
}
