'use client';

import { useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import gsap from 'gsap';
import type { LivingBoardProps } from '../boardViews';
import { topicFamilyClasses } from '@/data/topicColors';
import { boxRoomOf, onStage } from './stage';
import { divBoardAt, type DivBoardState } from '@/lib/living/factors/divState';
import {
  CELL_FONT, CHIP_FONT, DIV_W, MEET_FONT, ROW_FONT, TRACK_FONT, VALUE_FONT, divLayout, type DivLayout,
} from '@/lib/living/factors/divLayout';
import { rowSource, type DivScene, type SieveScene, type StripScene } from '@/lib/living/factors/divTypes';

/**
 * The multiples strip and the sieve (Living Maths), two scenes of the factor tree board for
 * divisibility questions (src/lib/living/factors/divTypes.ts).
 *
 * Everything has its place from the start (divLayout), so nothing on the board ever shifts:
 * each animation is one journey to where a thing belongs.
 *   - Strip: each counting track's dots pop in one after another; the column where every
 *     track has a dot lights up with the number they meet at. On the number line a multiple
 *     appears with its place over it ("×17"); a hop of one step arcs from the last point to
 *     the next; numbers outside what is asked are struck through.
 *   - Sieve: the grid's cells appear; a rule crosses its cells out one after another with a
 *     stroke; what is left is ringed. Reversed numbers fly out of their primes into a second
 *     grid.
 *   - Rows: copies of the numbers a row uses fly into it from the picture or an earlier row,
 *     then the rest of the row appears; the answer is ringed and a check is ticked.
 * What flies is only the number. A camera keeps the move in view with the part of the picture
 * it works on. Only transform and opacity are animated. With reduced motion, each move simply
 * appears in place.
 *
 * Placed in board units (DIV_W wide) and scaled as a whole to its box. On the lesson stage the
 * board fills the box on graph paper with the comparing family's colours, and the row being
 * written is marked with the mint highlighter; in a column (phones, the practice sheet) it is
 * drawn at phone size.
 */

export const MOVE_MS = 850;

/** Each counting track's colour, by its order. */
const INK = ['var(--color-action)', 'var(--color-strong)', 'var(--color-topic-parts-deep)'];
const STAGE_MAX_SCALE = 2.4;
/** The smallest scale at which the stage shows the whole board at once (its numbers then read at 20px or more). */
const WHOLE_FROM = 1;
const COMPARING = topicFamilyClasses('comparing');

interface Box { x: number; y: number; w: number; h: number }

export default function DivBoard({ scene, cursor, cursorKey, animate, reducedMotion, size = 'tall' }: LivingBoardProps<DivScene>) {
  const stageRef = useRef<HTMLDivElement>(null);
  const camRef = useRef<HTMLDivElement>(null);
  const overlayRef = useRef<HTMLDivElement>(null);
  const prevRef = useRef<DivBoardState | null>(null);
  const lastKeyRef = useRef<number | null>(null);
  const [scale, setScale] = useState(1);
  const [stageW, setStageW] = useState(DIV_W);
  const [stage, setStage] = useState(false);
  const fitRef = useRef<(() => void) | null>(null);
  const stageOnRef = useRef(false);
  const boxWRef = useRef(0);

  const lay = useMemo(() => divLayout(scene), [scene]);
  const state = useMemo(() => divBoardAt(scene, cursor), [scene, cursor]);

  // ── Fit the board to its box ──
  useLayoutEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const fit = () => {
      const w = el.clientWidth;
      const h = el.clientHeight;
      const room = boxRoomOf(el);
      const big = onStage(room, size, stageOnRef.current && room.boardW === boxWRef.current);
      stageOnRef.current = big;
      boxWRef.current = room.boardW;
      setStage(big);
      setStageW(w);
      const whole = h > 0 ? h / lay.height : 0;
      setScale(big
        ? Math.max(0.6, Math.min(STAGE_MAX_SCALE, (w - 16) / DIV_W, whole >= WHOLE_FROM ? whole : h > 0 ? h / Math.max(lay.fit, Math.min(lay.stageView, h)) : Infinity))
        : Math.min(1.3, Math.max(0.6, Math.min((w - 8) / DIV_W, h > 0 ? h / lay.fit : Infinity))));
    };
    fitRef.current = fit;
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    return () => ro.disconnect();
  }, [lay.fit, lay.height, lay.stageView, size]);
  useLayoutEffect(() => { fitRef.current?.(); });

  // ── Moves ──
  useLayoutEffect(() => {
    const el = stageRef.current;
    const cam = camRef.current;
    const overlay = overlayRef.current;
    if (!el || !cam || !overlay) return;

    const boxOf = (node: Element): Box => {
      const o = cam.getBoundingClientRect();
      const k = o.width / DIV_W || scale;
      const r = node.getBoundingClientRect();
      return { x: (r.left - o.left) / k, y: (r.top - o.top) / k, w: r.width / k, h: r.height / k };
    };
    const byKey = (k: string) => cam.querySelector<HTMLElement>(`[data-k="${k}"]`);
    const prev = prevRef.current ?? (cursor.line === 0 && cursor.frame === 0 ? divBoardAt(scene, { line: 0, frame: -1 }) : null);
    const fresh = lastKeyRef.current !== cursorKey;
    lastKeyRef.current = cursorKey;
    const frame = scene.lines[cursor.line]?.frames[cursor.frame];
    const forward = animate && fresh && prev !== null && !reducedMotion && frame !== undefined;
    const move = MOVE_MS / 1000;
    const tweens: gsap.core.Animation[] = [];
    const track = <T extends gsap.core.Animation>(t: T) => { tweens.push(t); return t; };

    // The camera: the part of the picture the move works on, with the row being written under it.
    const stageH = el.clientHeight / scale;
    const target = Math.round(Math.min(0, cameraY(scene, lay, cursor, stageH)));
    const from = Number(cam.dataset.camY ?? target);
    cam.dataset.camY = String(target);
    gsap.set(cam, { y: from });
    if (forward && from !== target) track(gsap.to(cam, { y: target, duration: 0.7, ease: 'power2.inOut' }));
    else gsap.set(cam, { y: target });

    if (!forward) {
      overlay.innerHTML = '';
      prevRef.current = state;
      return () => tweens.forEach((t) => t.kill());
    }

    const sourceEl = (s: string): HTMLElement | null => {
      const r = rowSource(s);
      if (r) return byKey(`L${r.line}:${r.id}`);
      const d = /^digit:\d+:L(\d+):(.+)$/.exec(s);
      if (d) return byKey(`L${d[1]}:${d[2]}`);
      const c = /^count:(\d+):(\d+)$/.exec(s);
      if (c) return byKey(`row:${c[1]}:${c[2]}`);
      const k = /^kept:(\d+)$/.exec(s);
      if (k) return byKey(`grid:${k[1]}`);
      if (s === 'given') return null;
      return byKey(s);
    };
    const ghost = (src: HTMLElement, text: string): HTMLElement => {
      const b = boxOf(src);
      const g = document.createElement('div');
      g.textContent = text;
      g.setAttribute('aria-hidden', 'true');
      Object.assign(g.style, {
        position: 'absolute', whiteSpace: 'nowrap', lineHeight: '1', fontVariantNumeric: 'tabular-nums',
        fontSize: ROW_FONT + 'px', fontWeight: '800', color: 'var(--color-ink)',
        textShadow: '0 0 3px var(--color-card), 0 0 3px var(--color-card)',
      } as CSSProperties);
      overlay.appendChild(g);
      g.style.left = b.x + b.w / 2 - g.offsetWidth / 2 + 'px';
      g.style.top = b.y + b.h / 2 - g.offsetHeight / 2 + 'px';
      return g;
    };
    const fly = (src: HTMLElement, to: Box, delay: number, text: string, fade = true) => {
      const g = ghost(src, text);
      const s = boxOf(g);
      track(gsap.to(g, {
        x: to.x + to.w / 2 - (s.x + s.w / 2), y: to.y + to.h / 2 - (s.y + s.h / 2),
        opacity: fade ? 0.25 : 1, duration: move * 0.8, delay, ease: 'power2.inOut',
        onComplete: () => g.remove(),
      }));
    };
    const pop = (node: Element, delay: number) =>
      track(gsap.fromTo(node, { opacity: 0, scale: 0.5 }, { opacity: 1, scale: 1, duration: move * 0.5, delay, ease: 'back.out(2)' }));
    const fadeIn = (node: Element, delay: number) =>
      track(gsap.fromTo(node, { opacity: 0 }, { opacity: 1, duration: move * 0.5, delay }));
    const grow = (node: Element, delay: number) =>
      track(gsap.fromTo(node, { scaleX: 0 }, { scaleX: 1, duration: move * 0.4, delay, ease: 'power2.out' }));

    let t0 = 0;
    // ── Strip ──
    if (scene.goal === 'strip') {
      (frame.dots ?? []).forEach((id) => {
        const tr = scene.tracks.find((x) => x.id === id);
        if (!tr) return;
        const lbl = byKey('track:' + id);
        if (lbl) pop(lbl, t0);
        const per = Math.min(0.12, 1.2 / tr.count);
        for (let k = 0; k < tr.count; k++) {
          const d = byKey(k === tr.count - 1 ? 'dots:' + id : `dot:${id}:${k}`);
          if (d) pop(d, t0 + 0.1 + k * per);
          const dl = byKey(`dotl:${id}:${k}`);
          if (dl) fadeIn(dl, t0 + 0.15 + k * per);
        }
        t0 += 0.2 + tr.count * per;
      });
      if (frame.meet && !prev.meet) {
        const band = byKey('meetband');
        const lbl = byKey('meet');
        if (band) track(gsap.fromTo(band, { opacity: 0, scaleY: 0.3 }, { opacity: 1, scaleY: 1, duration: move * 0.6, delay: t0, ease: 'power2.out' }));
        if (lbl) pop(lbl, t0 + move * 0.4);
      }
      if ((frame.points ?? []).some((id) => !prev.points.has(id)) && prev.points.size === 0) {
        cam.querySelectorAll('[data-numline]').forEach((n) => grow(n, 0));
        t0 = move * 0.3;
      }
      (frame.points ?? []).forEach((id, k) => {
        if (prev.points.has(id)) return;
        for (const key of ['tick:' + id, 'pt:' + id, 'mult:' + id]) {
          const n = byKey(key);
          if (n) pop(n, t0 + k * 0.12 + (frame.hops?.length ? move * 0.5 : 0));
        }
      });
      (frame.hops ?? []).forEach((id) => {
        const arc = cam.querySelector(`[data-hop="${id}"]`);
        const lbl = byKey('hopl:' + id);
        if (arc) track(gsap.fromTo(arc, { opacity: 0 }, { opacity: 1, duration: move * 0.6, delay: t0 }));
        if (lbl) fadeIn(lbl, t0 + move * 0.3);
      });
      for (const id of frame.out ?? []) {
        const s = cam.querySelector(`[data-out="${id}"]`);
        if (s && !prev.out.has(id)) grow(s, move * 0.5);
      }
      for (const id of frame.but ?? []) {
        const s = cam.querySelector(`[data-but="${id}"]`);
        if (s && !prev.but.has(id)) pop(s, move * 0.5);
      }
    }

    // ── Sieve ──
    if (scene.goal === 'sieve') {
      if (frame.grid !== undefined && !prev.grids.has(frame.grid) && !frame.spawn) {
        const cells = scene.cells.filter((c) => c.grid === frame.grid);
        const per = Math.min(0.03, 0.9 / cells.length);
        cells.forEach((c, k) => {
          const n = byKey('cell:' + c.id);
          if (n) pop(n, k * per);
        });
        cam.querySelectorAll(`[data-head="${frame.grid}"]`).forEach((n) => fadeIn(n, 0));
      }
      (frame.spawn ?? []).forEach((id, k) => {
        const c = scene.cells.find((x) => x.id === id);
        const me = byKey('cell:' + id);
        const src = c?.from ? byKey('cell:' + c.from) : null;
        if (!c || !me) return;
        if (src) fly(src, boxOf(me), k * 0.12, String(c.value), false);
        pop(me, k * 0.12 + move * 0.7);
      });
      if (frame.cross) {
        const per = Math.min(0.14, 1.4 / Math.max(1, frame.cross.cells.length));
        frame.cross.cells.forEach((id, k) => {
          const s = cam.querySelector(`[data-cross="${id}"]`);
          if (s) grow(s, 0.1 + k * per);
        });
      }
      (frame.keep ?? []).forEach((id, k) => {
        const r = cam.querySelector(`[data-keep="${id}"]`);
        if (r) track(gsap.fromTo(r, { opacity: 0, scale: 1.5 }, { opacity: 1, scale: 1, duration: 0.5, delay: 0.1 + k * 0.08, ease: 'power2.out' }));
      });
    }

    // ── The row being written ──
    const line = cursor.line;
    const before = prev.visible.get(line) ?? new Set<string>();
    const tokens = scene.lines[line]?.tokens ?? [];
    Array.from(state.visible.get(line) ?? []).forEach((id) => {
      if (before.has(id)) return;
      const tok = byKey(`L${line}:${id}`);
      const text = tokens.find((t) => t.id === id)?.text ?? '';
      if (!tok) return;
      const sources = (frame.from?.[id] ?? []).map(sourceEl).filter((x): x is HTMLElement => !!x);
      if (sources.length === 0) {
        fadeIn(tok, move * 0.45);
        return;
      }
      const me = boxOf(tok);
      sources.forEach((src) => fly(src, me, 0, text));
      pop(tok, move * 0.6);
    });
    if (frame.ringRow) {
      const r = cam.querySelector<HTMLElement>(`[data-row-ring="${line}"]`);
      if (r) track(gsap.fromTo(r, { opacity: 0, scale: 1.4 }, { opacity: 1, scale: 1, duration: 0.7, delay: move * 0.7, ease: 'power2.out' }));
    }
    if (frame.tick) {
      const t = cam.querySelector<HTMLElement>(`[data-tick="${line}"]`);
      if (t) pop(t, move * 1.1);
    }

    prevRef.current = state;
    return () => tweens.forEach((t) => t.progress(1).kill());
    // One run per move; the board state is derived from the cursor.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cursorKey, scale, stage]);

  // ── Drawing ──
  const lit = (k: string) => state.lifts.has(k);
  // At phone size the board takes the box's height (--board-h), so a taller box shows more.
  const phoneH = `var(--board-h, ${size === 'compact' ? '14rem' : '20rem'})`;
  const writing = (l: number) => stage && l === state.current && (state.visible.get(l)?.size ?? 0) > 0;
  const rowFade = (l: number) => (l >= state.current - 1 ? 1 : 0.7);
  // What the current move touches (data-now: the developer story checks it is in view).
  const now = useMemo(() => {
    const f = scene.lines[cursor.line]?.frames[cursor.frame];
    const out = new Set<string>();
    if (!f) return out;
    for (const id of f.points ?? []) out.add('pt:' + id);
    for (const id of f.hops ?? []) out.add('hopl:' + id);
    for (const id of f.dots ?? []) out.add('track:' + id);
    if (f.meet) out.add('meet');
    for (const id of f.cross?.cells ?? []) out.add('cell:' + id);
    for (const id of f.keep ?? []) out.add('cell:' + id);
    for (const id of f.spawn ?? []) out.add('cell:' + id);
    if (f.grid !== undefined && scene.goal === 'sieve') for (const c of scene.cells) if (c.grid === f.grid) out.add('cell:' + c.id);
    return out;
  }, [scene, cursor]);
  const label = scene.goal === 'strip'
    ? `Multiples of ${scene.step} on a number line`
    : `A grid of numbers, crossed out rule by rule`;

  return (
    <div
      ref={stageRef}
      className={stage ? `relative overflow-hidden bg-paper ${COMPARING.scope}` : 'relative overflow-hidden'}
      style={stage ? { width: '100%', height: 'var(--board-h)' } : { height: phoneH }}
      data-board-fit={stage ? 'stage' : undefined}
      data-layout={stage ? 'stage' : undefined}
      role="img"
      aria-label={label}
      data-div-board=""
      data-line={cursor.line}
    >
      <div
        className="absolute top-0"
        style={{ width: DIV_W, height: lay.height, left: Math.max(0, (stageW - DIV_W * scale) / 2), transform: `scale(${scale})`, transformOrigin: '0 0' }}
      >
        <div ref={camRef} className="relative font-display text-ink" style={{ width: DIV_W, height: lay.height }}>
          {scene.goal === 'strip'
            ? <StripPicture scene={scene} lay={lay} state={state} lit={lit} now={now} />
            : <SievePicture scene={scene} lay={lay} state={state} lit={lit} now={now} />}

          {/* Written rows */}
          {scene.lines.map((line, l) => {
            if (!line.tokens || lay.rows[l] === undefined) return null;
            const reached = l <= state.current;
            const visible = state.visible.get(l);
            return (
              <div
                key={l}
                className="absolute flex items-center justify-center"
                style={{ top: lay.rows[l] - 18, left: (lay.rowX[l] ?? DIV_W / 2) - DIV_W / 2, width: DIV_W, height: 36, opacity: reached ? rowFade(l) : 0, transition: 'opacity 600ms' }}
              >
                <div className="relative flex items-center gap-[0.28em] font-bold tabular-nums" style={{ fontSize: ROW_FONT }}>
                  {line.tokens.map((t) => {
                    const shown = visible?.has(t.id) ?? false;
                    const on = lit(`L${l}:${t.id}`);
                    const color = line.kind === 'result' && t.role === 'num' ? 'var(--color-success)' : undefined;
                    return (
                      <span
                        key={t.id}
                        data-k={`L${l}:${t.id}`}
                        className={`inline-block ${t.role === 'label' ? 'font-extrabold' : ''}`}
                        style={{
                          visibility: shown ? 'visible' : 'hidden', color, scale: on ? '1.15' : undefined, transition: 'scale 300ms',
                          ...(stage ? { padding: '0 0.14em', margin: '0 -0.14em', background: writing(l) && shown ? 'var(--color-hl-mint)' : undefined } : {}),
                        }}
                      >
                        {t.text}
                      </span>
                    );
                  })}
                  {line.kind === 'result' && (
                    <span
                      data-row-ring={l}
                      aria-hidden="true"
                      className="pointer-events-none absolute -inset-x-4 -inset-y-1.5 rounded-[50%]"
                      style={{ border: '3px solid var(--color-success)', visibility: state.ringRows.has(l) ? 'visible' : 'hidden' }}
                    />
                  )}
                  {line.kind === 'check' && (
                    <span
                      data-tick={l}
                      aria-hidden="true"
                      className="absolute -right-7 font-extrabold"
                      style={{ color: 'var(--color-success)', visibility: state.ticks.has(l) ? 'visible' : 'hidden' }}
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
      </div>
    </div>
  );
}

interface PictureProps<S> {
  scene: S;
  lay: DivLayout;
  state: DivBoardState;
  lit: (k: string) => boolean;
  now: Set<string>;
}

const centred = 'absolute -translate-x-1/2 -translate-y-1/2 whitespace-nowrap leading-none tabular-nums';

function StripPicture({ scene, lay, state, lit, now }: PictureProps<StripScene>) {
  const s = lay.strip!;
  const t = s.tracks;
  const n = s.line;
  const anyPoint = state.points.size > 0;
  return (
    <>
      {t && (
        <>
          <div
            data-k="meetband"
            aria-hidden="true"
            className="absolute rounded-xl"
            style={{
              left: t.meetX - 15, top: 24, width: 30, height: t.bottom - 24,
              background: 'var(--color-hint)', opacity: 0.8, visibility: state.meet ? 'visible' : 'hidden', transformOrigin: 'center top',
            }}
          />
          <div
            data-k="meet"
            data-now={now.has('meet') ? '' : undefined}
            className={`${centred} font-extrabold`}
            style={{ left: t.meetX, top: t.meetY, fontSize: MEET_FONT, color: 'var(--color-hint-ink)', visibility: state.meet ? 'visible' : 'hidden' }}
          >
            {scene.step}
          </div>
          {scene.tracks.map((tr, i) => {
            const row = t.rows[i];
            const on = state.dots.has(tr.id);
            return (
              <div key={tr.id}>
                <div
                  data-k={'track:' + tr.id}
                  data-now={now.has('track:' + tr.id) ? '' : undefined}
                  className={`${centred} font-extrabold`}
                  style={{ left: row.labelX, top: row.y, fontSize: TRACK_FONT, color: INK[i], visibility: on ? 'visible' : 'hidden', scale: lit('track:' + tr.id) ? '1.15' : undefined }}
                >
                  {tr.step}s
                </div>
                {row.dots.map((d, k) => (
                  <div key={k}>
                    <div
                      data-k={k === row.dots.length - 1 ? 'dots:' + tr.id : `dot:${tr.id}:${k}`}
                      aria-hidden="true"
                      className="absolute rounded-full"
                      style={{ left: d.x - 5, top: row.y - 5, width: 10, height: 10, background: INK[i], visibility: on ? 'visible' : 'hidden' }}
                    />
                    {d.label && (
                      <div
                        data-k={`dotl:${tr.id}:${k}`}
                        className={`${centred} font-bold`}
                        style={{ left: d.x, top: row.labelY, fontSize: TRACK_FONT, color: INK[i], visibility: on ? 'visible' : 'hidden' }}
                      >
                        {d.value}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            );
          })}
        </>
      )}

      {n && (
        <svg className="pointer-events-none absolute left-0 top-0" width={DIV_W} height={lay.height} aria-hidden="true">
          {n.segs.map((g, i) => (
            <line
              key={i}
              data-numline=""
              x1={g.x0 - 12} x2={g.x1 + 12} y1={n.y} y2={n.y}
              stroke="var(--color-ink-muted)" strokeWidth={2.5} strokeLinecap="round"
              style={{ visibility: anyPoint ? 'visible' : 'hidden', transformOrigin: `${g.x0}px ${n.y}px`, transformBox: 'view-box' }}
            />
          ))}
          {n.breakX !== null && anyPoint && (
            <g stroke="var(--color-ink-muted)" strokeWidth={2.5}>
              <line x1={n.breakX - 9} x2={n.breakX - 3} y1={n.y + 8} y2={n.y - 8} />
              <line x1={n.breakX + 3} x2={n.breakX + 9} y1={n.y + 8} y2={n.y - 8} />
            </g>
          )}
          {scene.hops.map((h) => {
            const x = s.hops[h.id];
            const mid = (x.x1 + x.x2) / 2;
            const dip = n.hopY - 14;
            return (
              <g key={h.id} data-hop={h.id} style={{ visibility: state.hops.has(h.id) ? 'visible' : 'hidden' }}>
                <path d={`M ${x.x1} ${n.y + 6} Q ${mid} ${dip + 8} ${x.x2} ${n.y + 6}`} fill="none" stroke="var(--color-action)" strokeWidth={2.5} />
                <path d={`M ${x.x2} ${n.y + 6} l ${x.x2 > x.x1 ? -7 : 7} 3 M ${x.x2} ${n.y + 6} l ${x.x2 > x.x1 ? -3 : 3} 7`} fill="none" stroke="var(--color-action)" strokeWidth={2.5} strokeLinecap="round" />
              </g>
            );
          })}
        </svg>
      )}

      {n && scene.hops.map((h) => {
        const x = s.hops[h.id];
        return (
          <div
            key={h.id}
            data-k={'hopl:' + h.id}
            data-now={now.has('hopl:' + h.id) ? '' : undefined}
            className={`${centred} font-bold`}
            style={{ left: (x.x1 + x.x2) / 2, top: n.hopY, fontSize: CHIP_FONT, color: 'var(--color-action)', visibility: state.hops.has(h.id) ? 'visible' : 'hidden' }}
          >
            {scene.step}
          </div>
        );
      })}

      {n && scene.points.map((p) => {
        const x = s.points[p.id];
        const on = state.points.has(p.id);
        const out = state.out.has(p.id);
        const but = state.but.has(p.id);
        const vis = on ? 'visible' : 'hidden';
        if (p.kind === 'bound') {
          return (
            <div key={p.id}>
              <div
                data-k={'tick:' + p.id}
                aria-hidden="true"
                className="absolute"
                style={{
                  left: x - 1.5, top: n.y - 20, width: 3, height: 40, visibility: vis,
                  background: p.strict ? 'repeating-linear-gradient(to bottom, var(--color-ink) 0 5px, transparent 5px 9px)' : 'var(--color-ink)',
                }}
              />
              <div
                data-k={'pt:' + p.id}
                data-now={now.has('pt:' + p.id) ? '' : undefined}
                className={`${centred} font-extrabold`}
                style={{ left: x, top: n.boundY, fontSize: VALUE_FONT, visibility: vis, scale: lit('pt:' + p.id) ? '1.15' : undefined }}
              >
                {p.value}
              </div>
            </div>
          );
        }
        return (
          <div key={p.id}>
            <div
              data-k={'tick:' + p.id}
              aria-hidden="true"
              className="absolute rounded-full"
              style={{ left: x - 5, top: n.y - 5, width: 10, height: 10, background: out ? 'var(--color-ink-muted)' : 'var(--color-action)', visibility: vis }}
            />
            <div
              data-k={'mult:' + p.id}
              className={`${centred} rounded-lg font-bold`}
              style={{ left: x, top: n.chipY, fontSize: CHIP_FONT, padding: '1px 4px', color: 'var(--color-action)', background: 'color-mix(in srgb, var(--color-action) 8%, var(--color-card))', visibility: vis }}
            >
              ×{p.place}
            </div>
            <div
              data-k={'pt:' + p.id}
              data-now={now.has('pt:' + p.id) ? '' : undefined}
              className={`${centred} font-extrabold`}
              style={{
                left: x, top: n.valueY, fontSize: VALUE_FONT, visibility: vis,
                color: out ? 'var(--color-ink-muted)' : 'var(--color-ink)',
                background: lit('pt:' + p.id) ? 'var(--color-hint)' : undefined, borderRadius: 6,
              }}
            >
              {p.value}
              <span
                data-out={p.id}
                aria-hidden="true"
                className="absolute left-[-3px] right-[-3px] top-1/2"
                style={{ height: 2.5, background: 'var(--color-ink-muted)', visibility: out ? 'visible' : 'hidden', transformOrigin: 'left center' }}
              />
              <span
                data-but={p.id}
                aria-hidden="true"
                className="absolute -inset-x-1 -inset-y-0.5 rounded-md"
                style={{ border: '2.5px dashed var(--color-strong)', visibility: but ? 'visible' : 'hidden' }}
              />
            </div>
          </div>
        );
      })}
    </>
  );
}

function SievePicture({ scene, lay, state, lit, now }: PictureProps<SieveScene>) {
  const s = lay.sieve!;
  const shown = (grid: number, id: string) => state.grids.has(grid) && (grid === 0 || state.spawned.has(id));
  return (
    <>
      {s.grids.map((g, gi) => {
        const spec = scene.grids[gi];
        const gridTop = g.top + g.headTop;
        const vis = state.grids.has(gi) ? 'visible' : 'hidden';
        return (
          <div key={gi}>
            <div
              data-k={'grid:' + gi}
              aria-hidden="true"
              className="absolute"
              style={{ left: g.left, top: gridTop, width: g.cols * g.cellW, height: g.rows * g.cellH }}
            />
            {Array.from({ length: g.rows }, (_, r) => (
              <div
                key={r}
                data-k={`row:${gi}:${r}`}
                aria-hidden="true"
                className="absolute rounded-lg"
                style={{
                  left: g.left - 2, top: gridTop + r * g.cellH, width: g.cols * g.cellW + 4, height: g.cellH,
                  background: lit(`row:${gi}:${r}`) ? 'var(--color-hint)' : undefined, transition: 'background 300ms',
                }}
              />
            ))}
            {(spec.colHeads ?? []).map((h, c) => (
              <div
                key={'c' + c}
                data-head={gi}
                className={`${centred} font-bold text-ink-muted`}
                style={{ left: g.left + c * g.cellW + g.cellW / 2, top: g.top + g.headTop / 2, fontSize: 20, visibility: vis }}
              >
                {h}
              </div>
            ))}
            {(spec.rowHeads ?? []).map((h, r) => (
              <div
                key={'r' + r}
                data-head={gi}
                className={`${centred} font-bold text-ink-muted`}
                style={{ left: g.left - g.headLeft / 2, top: gridTop + r * g.cellH + g.cellH / 2, fontSize: 20, visibility: vis }}
              >
                {h}
              </div>
            ))}
          </div>
        );
      })}
      {scene.cells.map((c) => {
        const p = s.cells[c.id];
        const g = s.grids[c.grid];
        const crossed = state.crossed.has(c.id);
        const kept = state.kept.has(c.id);
        const on = lit('cell:' + c.id);
        return (
          <div
            key={c.id}
            data-k={'cell:' + c.id}
            data-now={now.has('cell:' + c.id) ? '' : undefined}
            className="absolute flex items-center justify-center rounded-md font-extrabold tabular-nums"
            style={{
              left: p.x - g.cellW / 2 + 1.5, top: p.y - g.cellH / 2 + 1.5, width: g.cellW - 3, height: g.cellH - 3, fontSize: CELL_FONT,
              visibility: shown(c.grid, c.id) ? 'visible' : 'hidden',
              color: crossed ? 'var(--color-ink-muted)' : 'var(--color-ink)',
              background: on ? 'var(--color-hint)' : 'var(--color-card)',
              boxShadow: 'inset 0 0 0 1px var(--color-line)',
              transition: 'background 300ms, color 300ms',
            }}
          >
            <span style={{ opacity: crossed ? 0.55 : 1 }}>{c.value}</span>
            <span
              data-cross={c.id}
              aria-hidden="true"
              className="pointer-events-none absolute left-[3px] right-[3px] top-1/2"
              style={{ height: 2.5, background: 'var(--color-ink-muted)', transform: 'rotate(-28deg)', transformOrigin: 'left center', visibility: crossed ? 'visible' : 'hidden' }}
            />
            <span
              data-keep={c.id}
              aria-hidden="true"
              className="pointer-events-none absolute -inset-[1px] rounded-[50%]"
              style={{ border: '2.5px solid var(--color-success)', visibility: kept ? 'visible' : 'hidden' }}
            />
          </div>
        );
      })}
    </>
  );
}

/**
 * The camera's offset for a move: the part of the picture the move works on with the row
 * being written under it, when that fits; else the row being written with a little above it.
 * The view's top edge never cuts a row of cells, the strip or a written row in half.
 */
function cameraY(scene: DivScene, lay: DivLayout, cursor: { line: number; frame: number }, stageH: number): number {
  const line = scene.lines[cursor.line];
  const focus = lay.focus[Math.max(0, cursor.line)] ?? { top: 0, bottom: lay.picBottom };
  const row = line ? lay.rows[cursor.line] : undefined;
  const views: Array<{ top: number; bottom: number }> = [];
  if (row === undefined) views.push({ top: focus.top, bottom: focus.bottom + 6 });
  else {
    views.push({ top: Math.min(focus.top, row - 22), bottom: row + 24 });
    views.push({ top: row - 22 - 40, bottom: row + 24 });
    views.push({ top: row - 22, bottom: row + 24 });
  }
  let top = NaN;
  let need = views[views.length - 1];
  views.some((v, k) => {
    const h = v.bottom - v.top;
    if (h > stageH) return false;
    top = k === 0 && v.top <= 0 ? v.top - (stageH - h) / 2 : v.top;
    need = v;
    return true;
  });
  if (Number.isNaN(top)) top = need.bottom - stageH;
  const maxTop = Math.max(0, lay.height + 4 - stageH);
  top = Math.max(0, Math.min(top, maxTop));
  // What must stay in view whatever the snap does: the row being written, or the picture part.
  const must = row === undefined ? need : { top: row - 22, bottom: row + 24 };
  return -snapTop(lay, top, must, stageH, maxTop);
}

/** Bands the view's top edge must not cut: rows of cells, the tracks, the number line, written rows. */
function bandsOf(lay: DivLayout): Array<[number, number]> {
  const out: Array<[number, number]> = [];
  for (const g of lay.sieve?.grids ?? []) {
    const gridTop = g.top + g.headTop;
    if (g.headTop > 0) out.push([g.top, gridTop]);
    for (let r = 0; r < g.rows; r++) out.push([gridTop + r * g.cellH, gridTop + (r + 1) * g.cellH]);
  }
  const t = lay.strip?.tracks;
  if (t) {
    out.push([0, 24]);
    for (const r of t.rows) out.push([r.labelY - 12, r.y + 12]);
  }
  const n = lay.strip?.line;
  if (n) {
    out.push([n.top, n.valueY + 12]);
    out.push([n.valueY + 12, n.hopY + 12]);
    out.push([n.boundY - 12, n.boundY + 12]);
  }
  for (const y of Object.values(lay.rows)) out.push([y - 20, y + 20]);
  return out;
}

function snapTop(lay: DivLayout, top: number, must: { top: number; bottom: number }, stageH: number, maxTop: number): number {
  if (top <= 0) return top;
  const bands = bandsOf(lay);
  let t = top;
  for (let k = 0; k < 4; k++) {
    const cut = bands.find(([a, b]) => t > a + 0.5 && t < b - 0.5);
    if (!cut) break;
    // Down past the band, if what the move must show stays in view (a little room under the
    // board is fine); else up to show the band whole.
    if (cut[1] <= must.top && cut[1] <= maxTop + 60) t = cut[1];
    else if (cut[0] + stageH >= must.bottom) t = cut[0];
    else break;
  }
  return t;
}
