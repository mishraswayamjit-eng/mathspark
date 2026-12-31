'use client';

import { useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import gsap from 'gsap';
import type { LivingBoardProps } from '../boardViews';
import { topicFamilyClasses } from '@/data/topicColors';
import { boxRoomOf, onStage } from './stage';
import { rowsBoardAt, type RowsBoardState } from '@/lib/living/factors/rowsState';
import { ROWS_W, ROW_FONT, LABEL_FONT, HEAD_FONT, ROW_H, rowsLayout, type RowsLayout } from '@/lib/living/factors/rowsLayout';
import { lineSource } from '@/lib/living/factors/types';
import { tileSource, type RowsScene } from '@/lib/living/factors/rowsTypes';

/**
 * The prime-rows board (Living Maths): the HCF or LCM of three or four numbers, or of two
 * numbers too big for the Venn.
 *
 * Everything has its place from the start (rowsLayout), so nothing on the board ever
 * shifts: each animation is one journey to where a thing belongs.
 *   - A number breaks into its primes: copies of the number fly from its label into its
 *     tiles, one after another, left to right; each tile lands in its prime's column.
 *   - Share: a highlighter band is drawn over the slots that are picked (HCF: across every
 *     row, the slots all of them fill; LCM: the tallest stack, in the one row that has it).
 *   - The answer: copies of the picked tiles fly into "2 × 2 × 3 × 5", then "= 60" appears;
 *     the result is ringed. A check builds a small working note ("3 × 5") from tiles,
 *     holds it, then drops it in as one number, and ticks the line.
 * What flies is only the number. A camera keeps the move in view with the tile rows above
 * it. Only transform and opacity are animated. With reduced motion, each move simply
 * appears in place, and a working note stays on show above the number it made.
 *
 * Placed in board units (ROWS_W wide) and scaled as a whole to its box. On the lesson stage
 * (the board sizing contract, src/components/living/LivingScene.tsx) the board fills the box
 * on graph paper with the comparing family's colours, and the row being written is marked
 * with the mint highlighter; in a column (phones, the practice sheet) it is drawn at phone size.
 */

export const MOVE_MS = 850;
export const NOTE_HOLD_MS = 1400;

/** Each number's colour, by its row. */
const INK = ['var(--color-action)', 'var(--color-strong)', 'var(--color-topic-shape-deep)', 'var(--color-topic-parts-deep)'];
const STAGE_MAX_SCALE = 2.4;
/** The smallest scale at which the stage shows the whole board at once (its rows then read at 20px). */
const WHOLE_FROM = 0.9;
const COMPARING = topicFamilyClasses('comparing');

interface Box { x: number; y: number; w: number; h: number }

export default function RowsBoard({ scene, cursor, cursorKey, animate, reducedMotion, size = 'tall' }: LivingBoardProps<RowsScene>) {
  const stageRef = useRef<HTMLDivElement>(null);
  const camRef = useRef<HTMLDivElement>(null);
  const overlayRef = useRef<HTMLDivElement>(null);
  const prevRef = useRef<RowsBoardState | null>(null);
  const lastKeyRef = useRef<number | null>(null);
  const notesRef = useRef<Map<string, HTMLElement>>(new Map());
  const [scale, setScale] = useState(1);
  const [stageW, setStageW] = useState(ROWS_W);
  const [stage, setStage] = useState(false);
  const fitRef = useRef<(() => void) | null>(null);
  const stageOnRef = useRef(false);
  const boxWRef = useRef(0);

  const lay = useMemo(() => rowsLayout(scene), [scene]);
  const state = useMemo(() => rowsBoardAt(scene, cursor), [scene, cursor]);
  const tilesById = useMemo(() => new Map(scene.tiles.map((t) => [t.id, t])), [scene]);

  // ── Fit the board to its box: its width, and the height the rows and the answer need ──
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
      // On the stage the whole board is shown at once when it fits at nearly full size or more
      // (the camera then never moves); else the rows and the answer, and the camera follows.
      const whole = h > 0 ? h / lay.height : 0;
      setScale(big
        ? Math.max(0.6, Math.min(STAGE_MAX_SCALE, (w - 16) / ROWS_W, whole >= WHOLE_FROM ? whole : h > 0 ? h / Math.max(lay.fit, lay.checkView) : Infinity))
        : Math.min(1.3, Math.max(0.6, Math.min((w - 8) / ROWS_W, h > 0 ? h / lay.fit : Infinity))));
    };
    fitRef.current = fit;
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    return () => ro.disconnect();
  }, [lay.fit, lay.height, lay.checkView, size]);
  useLayoutEffect(() => { fitRef.current?.(); });

  // ── Moves ─────────────────────────────────────────────────────────────────
  useLayoutEffect(() => {
    const el = stageRef.current;
    const cam = camRef.current;
    const overlay = overlayRef.current;
    if (!el || !cam || !overlay) return;

    const boxOf = (node: Element): Box => {
      const o = cam.getBoundingClientRect();
      const k = o.width / ROWS_W || scale;
      const r = node.getBoundingClientRect();
      return { x: (r.left - o.left) / k, y: (r.top - o.top) / k, w: r.width / k, h: r.height / k };
    };
    const byKey = (k: string) => cam.querySelector<HTMLElement>(`[data-k="${k}"]`);
    const notes = notesRef.current;
    const prev = prevRef.current ?? (cursor.line === 0 && cursor.frame === 0 ? rowsBoardAt(scene, { line: 0, frame: -1 }) : null);
    const fresh = lastKeyRef.current !== cursorKey;
    lastKeyRef.current = cursorKey;
    const frame = scene.lines[cursor.line]?.frames[cursor.frame];
    const forward = animate && fresh && prev !== null && !reducedMotion && frame !== undefined;
    const move = MOVE_MS / 1000;
    const tweens: gsap.core.Animation[] = [];
    const track = <T extends gsap.core.Animation>(t: T) => { tweens.push(t); return t; };

    // The camera: the tile rows and the move, centred when they fit, else the newest row in view.
    const stageH = el.clientHeight / scale;
    const target = Math.round(Math.min(0, cameraY(scene, lay, cursor, stageH)));
    const from = Number(cam.dataset.camY ?? target);
    cam.dataset.camY = String(target);
    gsap.set(cam, { y: from });
    if (forward && from !== target) track(gsap.to(cam, { y: target, duration: 0.7, ease: 'power2.inOut' }));
    else gsap.set(cam, { y: target });

    const placeNote = (id: string, text: string, line: number, at: string): HTMLElement | null => {
      const anchor = byKey(`L${line}:${at}`);
      if (!anchor) return null;
      const n = document.createElement('div');
      n.textContent = text;
      n.setAttribute('aria-hidden', 'true');
      Object.assign(n.style, {
        position: 'absolute', whiteSpace: 'nowrap', fontSize: '20px', fontWeight: '700', lineHeight: '1.2',
        padding: '1px 7px', borderRadius: '8px', color: 'var(--color-ink)',
        background: 'color-mix(in srgb, var(--color-action) 8%, var(--color-card))',
        border: '1.5px solid color-mix(in srgb, var(--color-action) 35%, transparent)',
      } as CSSProperties);
      overlay.appendChild(n);
      const a = boxOf(anchor);
      n.style.left = Math.max(2, Math.min(ROWS_W - n.offsetWidth - 2, a.x + a.w / 2 - n.offsetWidth / 2)) + 'px';
      n.style.top = a.y - n.offsetHeight - 2 + 'px';
      n.dataset.note = id;
      return n;
    };
    const sourceEl = (s: string): HTMLElement | null | undefined => {
      if (s.startsWith('note:')) return notes.get(s.slice(5));
      if (tileSource(s) !== null || s.startsWith('num:')) return byKey(s);
      const at = lineSource(s);
      return at ? byKey(`L${at.line}:${at.id}`) : null;
    };

    if (!forward) {
      overlay.innerHTML = '';
      notes.clear();
      state.notes.forEach(({ line, note }, id) => {
        const n = placeNote(id, note.text, line, note.at);
        if (n) notes.set(id, n);
      });
      if (reducedMotion && frame) {
        for (const n of frame.notes ?? []) if (!state.notes.has(n.id)) placeNote(n.id, n.text, cursor.line, n.at);
      }
      prevRef.current = state;
      return () => tweens.forEach((t) => t.kill());
    }

    const ghostOf = (src: HTMLElement): HTMLElement => {
      const b = boxOf(src);
      const cs = getComputedStyle(src);
      const g = document.createElement('div');
      g.textContent = (src.textContent ?? '').trim();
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
    const fly = (src: HTMLElement, to: Box, delay: number, fade: boolean, text?: string) => {
      const g = ghostOf(src);
      if (text !== undefined) g.textContent = text;
      const s = boxOf(g);
      track(gsap.to(g, {
        x: to.x + to.w / 2 - (s.x + s.w / 2), y: to.y + to.h / 2 - (s.y + s.h / 2),
        opacity: fade ? 0.25 : 1, duration: move * 0.8, delay, ease: 'power2.inOut',
        onComplete: () => g.remove(),
      }));
    };
    const pop = (node: Element, delay: number) =>
      track(gsap.fromTo(node, { opacity: 0, scale: 0.5 }, { opacity: 1, scale: 1, duration: move * 0.5, delay, ease: 'back.out(2)' }));

    // 1. Labels appear.
    (frame.numbers ?? []).forEach((i, k) => {
      const n = byKey('num:' + i);
      if (n && !prev.labels.has(i)) pop(n, k * 0.15);
    });

    // 2. A number breaks into its primes: each prime flies out of the label into its slot.
    (frame.snap ?? []).forEach((id, k) => {
      const t = tilesById.get(id);
      const tileEl = byKey('t:' + id);
      const label = t ? byKey('num:' + t.of) : null;
      if (!t || !tileEl) return;
      const delay = k * 0.16;
      if (label) fly(label, boxOf(tileEl), delay, false, String(t.value));
      pop(tileEl, delay + move * 0.6);
    });

    // 3. Picks: the band is drawn and the picked tiles pulse.
    if ((frame.pick ?? []).length > 0) {
      cam.querySelectorAll<HTMLElement>('[data-band]').forEach((b) => {
        if (b.dataset.fresh !== String(cursorKey)) return;
        track(gsap.fromTo(b, { scaleX: 0.2, opacity: 0 }, { scaleX: 1, opacity: 1, duration: move * 0.6, ease: 'power2.out' }));
      });
      for (const id of frame.pick ?? []) {
        const t = byKey('t:' + id);
        if (t) track(gsap.fromTo(t, { scale: 1 }, { scale: 1.15, duration: 0.25, delay: move * 0.4, yoyo: true, repeat: 1 }));
      }
    }

    // 4. Working notes, built from copies of the tiles they use.
    for (const n of frame.notes ?? []) {
      const ne = placeNote(n.id, n.text, cursor.line, n.at);
      if (!ne) continue;
      notes.set(n.id, ne);
      const to = boxOf(ne);
      n.from.forEach((s) => {
        const src = sourceEl(s);
        if (src) fly(src, to, 0, true);
      });
      pop(ne, move * 0.6);
    }

    // 5. New tokens on the row being written.
    const line = cursor.line;
    const before = prev.visible.get(line) ?? new Set<string>();
    const holding = (frame.notes ?? []).length > 0 ? NOTE_HOLD_MS / 1000 : 0;
    Array.from(state.visible.get(line) ?? []).forEach((id) => {
      if (before.has(id)) return;
      const tok = byKey(`L${line}:${id}`);
      if (!tok) return;
      const sources = frame.from?.[id] ?? [];
      const me = boxOf(tok);
      if (sources.length === 0) {
        track(gsap.fromTo(tok, { opacity: 0 }, { opacity: 1, duration: move * 0.5, delay: move * 0.45 + holding }));
        return;
      }
      const noteSource = sources.find((s) => s.startsWith('note:'));
      if (noteSource) {
        const noteEl = notes.get(noteSource.slice(5));
        notes.delete(noteSource.slice(5));
        if (noteEl) {
          const nb = boxOf(noteEl);
          track(gsap.to(noteEl, {
            x: me.x + me.w / 2 - (nb.x + nb.w / 2), y: me.y + me.h / 2 - (nb.y + nb.h / 2),
            scale: 1.3, opacity: 0, duration: move * 0.7, delay: holding + move * 0.3, ease: 'power2.in',
            onComplete: () => noteEl.remove(),
          }));
        }
        pop(tok, holding + move * 0.8);
        return;
      }
      sources.forEach((s) => {
        const at = lineSource(s);
        const src = sourceEl(s);
        if (!src) return;
        if (at && at.line === line) track(gsap.fromTo(src, { scale: 1 }, { scale: 1.18, duration: 0.25, yoyo: true, repeat: 1 }));
        else fly(src, me, 0, true);
      });
      pop(tok, move * 0.6);
    });

    // 6. The answer ring and the check's tick.
    if (frame.ringRow) {
      const r = cam.querySelector<HTMLElement>(`[data-row-ring="${line}"]`);
      if (r) track(gsap.fromTo(r, { opacity: 0, scale: 1.4 }, { opacity: 1, scale: 1, duration: 0.7, delay: move * 0.7, ease: 'power2.out' }));
    }
    if (frame.tick) {
      const t = cam.querySelector<HTMLElement>(`[data-tick="${line}"]`);
      if (t) pop(t, holding + move * 1.1);
    }

    prevRef.current = state;
    return () => tweens.forEach((t) => t.progress(1).kill());
    // One run per move; the board state is derived from the cursor.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cursorKey, scale, stage]);

  // ── Drawing ───────────────────────────────────────────────────────────────
  const lit = (k: string) => state.lifts.has(k);
  const shareLine = scene.numbers.length;
  const rowFade = (l: number) => (l >= state.current - 1 ? 1 : 0.7);
  // At phone size the board takes the box's height (--board-h), so a taller box shows more.
  const phoneH = `var(--board-h, ${size === 'compact' ? '14rem' : '20rem'})`;
  const writing = (l: number) => stage && l === state.current && (state.visible.get(l)?.size ?? 0) > 0;
  const half = lay.tile / 2;
  const pickLine = scene.lines[shareLine];
  // The band for each column, once its tiles are picked: round the picked tiles' box.
  const bands = scene.columns.map((c, ci) => {
    const picked = scene.tiles.filter((t) => t.value === c.prime && state.picked.has(t.id));
    if (picked.length === 0) return null;
    const xs = picked.map((t) => lay.tiles[t.id].x);
    const ys = picked.map((t) => lay.tiles[t.id].y);
    // Which move of the share line picks this column: a band drawn this move grows in.
    const f = pickLine.frames.findIndex((fr) => (fr.pick ?? []).some((id) => tilesById.get(id)?.value === c.prime));
    const fresh = state.current === shareLine && cursor.frame === f;
    return { key: ci, left: Math.min(...xs) - half - 4, top: Math.min(...ys) - half - 4, right: Math.max(...xs) + half + 4, bottom: Math.max(...ys) + half + 4, fresh };
  });

  return (
    <div
      ref={stageRef}
      className={stage ? `relative overflow-hidden bg-paper ${COMPARING.scope}` : 'relative overflow-hidden'}
      style={stage ? { width: '100%', height: 'var(--board-h)' } : { height: phoneH }}
      data-board-fit={stage ? 'stage' : undefined}
      data-layout={stage ? 'stage' : undefined}
      role="img"
      aria-label={`Prime factors of ${scene.numbers.join(', ')} lined up in columns`}
    >
      <div
        className="absolute top-0"
        style={{ width: ROWS_W, height: lay.height, left: Math.max(0, (stageW - ROWS_W * scale) / 2), transform: `scale(${scale})`, transformOrigin: '0 0' }}
      >
        <div ref={camRef} className="relative font-display text-ink" style={{ width: ROWS_W, height: lay.height }}>
          {/* Column guides and headers */}
          {lay.columns.map((c) => (
            <div key={c.prime}>
              <div
                aria-hidden="true"
                className="absolute rounded-xl"
                style={{
                  left: c.left - 1, top: lay.rowsTop - 2, width: c.right - c.left + 2, height: lay.rowsBottom - lay.rowsTop + 4,
                  background: lit('col:' + c.prime) ? 'var(--color-hint)' : stage ? 'var(--t-wash)' : 'var(--color-soft)',
                  opacity: lit('col:' + c.prime) ? 0.55 : 0.7, transition: 'opacity 300ms, background 300ms',
                }}
              />
              <div
                className="absolute -translate-x-1/2 -translate-y-1/2 font-bold tabular-nums text-ink-muted"
                style={{ left: c.header.x, top: c.header.y, fontSize: HEAD_FONT, lineHeight: 1, visibility: state.snapped.size > 0 ? 'visible' : 'hidden' }}
              >
                {c.label}
              </div>
            </div>
          ))}

          {/* Bands over the picked slots */}
          {bands.map((b) => b && (
            <div
              key={b.key}
              data-band=""
              data-fresh={b.fresh ? String(cursorKey) : undefined}
              aria-hidden="true"
              className="absolute rounded-2xl"
              style={{
                left: b.left, top: b.top, width: b.right - b.left, height: b.bottom - b.top,
                background: 'var(--color-hl)', boxShadow: 'inset 0 0 0 2px var(--color-hint-ink)', transformOrigin: 'left center',
              }}
            />
          ))}

          {/* Number labels */}
          {scene.numbers.map((n, i) => (
            <div
              key={i}
              data-k={'num:' + i}
              className="absolute -translate-x-1/2 -translate-y-1/2 font-extrabold tabular-nums"
              style={{
                left: lay.labels[i].x, top: lay.labels[i].y, fontSize: LABEL_FONT, color: INK[i],
                visibility: state.labels.has(i) ? 'visible' : 'hidden', scale: lit('row:' + i) ? '1.12' : undefined, transition: 'scale 300ms',
              }}
            >
              {n}
            </div>
          ))}

          {/* Tiles */}
          {scene.tiles.map((t) => {
            const p = lay.tiles[t.id];
            const on = state.picked.has(t.id);
            return (
              <div
                key={t.id}
                data-k={'t:' + t.id}
                className="absolute flex items-center justify-center rounded-full font-extrabold tabular-nums"
                style={{
                  left: p.x - half, top: p.y - half, width: lay.tile, height: lay.tile, fontSize: t.value < 10 ? lay.tileFont1 : lay.tileFont,
                  visibility: state.snapped.has(t.id) ? 'visible' : 'hidden',
                  color: INK[t.of], background: 'var(--color-card)',
                  border: `2.5px solid ${on ? 'var(--color-ink)' : INK[t.of]}`,
                  scale: lit('t:' + t.id) ? '1.15' : undefined,
                }}
              >
                {t.value}
              </div>
            );
          })}

          {/* Written rows: the answer, the result, the checks */}
          {scene.lines.map((line, l) => {
            if (!line.tokens || lay.rows[l] === undefined) return null;
            const reached = l <= state.current;
            const visible = state.visible.get(l);
            return (
              <div
                key={l}
                className="absolute flex items-center justify-center"
                style={{ top: lay.rows[l] - 18, left: (lay.rowX[l] ?? ROWS_W / 2) - ROWS_W / 2, width: ROWS_W, height: 36, opacity: reached ? rowFade(l) : 0, transition: 'opacity 600ms' }}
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

/**
 * The camera's offset for a move: the tile rows with the row being written under them,
 * centred when that fits the stage; else the row being written with its own number's row;
 * else the bottom of the row being written.
 */
function cameraY(scene: RowsScene, lay: RowsLayout, cursor: { line: number; frame: number }, stageH: number): number {
  const line = scene.lines[cursor.line];
  const row = lay.rows[cursor.line];
  const views: Array<{ top: number; bottom: number }> = [];
  if (!line || row === undefined) views.push({ top: 0, bottom: lay.rowsBottom + 6 });
  else {
    views.push({ top: 0, bottom: row + 22 });
    if (line.kind === 'check' && line.of !== undefined) views.push({ top: lay.rowY[line.of] - ROW_HALF, bottom: row + 22 });
    views.push({ top: row - 22 - 24, bottom: row + 22 });
  }
  let top = NaN;
  let bottom = 0;
  views.some((v, k) => {
    const h = v.bottom - v.top;
    if (h > stageH) return false;
    // The whole top part is centred; a part further down starts at the top edge, on a row's
    // own edge, so nothing above it is cut in half.
    top = k === 0 ? v.top - (stageH - h) / 2 : v.top;
    bottom = v.bottom;
    return true;
  });
  if (Number.isNaN(top)) { bottom = views[views.length - 1].bottom; top = bottom - stageH; }
  // Never past the end of the board (a little room under it is fine).
  const maxTop = Math.max(0, lay.height + 4 + ROW_H - stageH);
  return -snapTop(lay, Math.min(top, maxTop), bottom, stageH, maxTop);
}

/**
 * Never cut a tile row or a written row in half at the top of the view: when the view's
 * top edge falls inside one, move the view down past it (the row leaves the view whole)
 * if the move's own row (and a note over it) stays in view, else up to show it whole if
 * the move's own row still fits at the bottom.
 */
function snapTop(lay: RowsLayout, top: number, bottom: number, stageH: number, maxTop: number): number {
  if (top <= 0) return top;
  const spans: Array<[number, number]> = [[0, lay.rowsTop]];
  for (let i = 0; i < lay.rowY.length; i++) spans.push([lay.rowsTop + i * ROW_H, lay.rowsTop + (i + 1) * ROW_H]);
  for (const y of Object.values(lay.rows)) spans.push([y - 20, y + 20]);
  let t = top;
  for (let k = 0; k < 3; k++) {
    const cut = spans.find(([a, b]) => t > a + 0.5 && t < b - 0.5);
    if (!cut) break;
    if (cut[1] <= bottom - 68 && cut[1] <= maxTop) t = cut[1];
    else if (cut[0] + stageH >= bottom) t = cut[0];
    else break;
  }
  return t;
}

const ROW_HALF = 24;
