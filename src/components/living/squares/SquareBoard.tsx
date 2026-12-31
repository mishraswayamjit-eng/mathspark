'use client';

/**
 * The square and root board (Living Maths, board 'squares';
 * design/living-maths/boards/square-root.md): one picture at a time (tiles, a strip
 * square, the fence line, the last-digit card, a growing square, layers), the options
 * row and a faded fence strip above it when they are in play, and the working column,
 * one row per idea.
 *
 * Sizing (the board sizing contract, src/components/living/LivingScene.tsx): the root
 * carries data-board-fit="stage" and fills the box (--board-w × --board-h). Below 480px
 * of width the picture sits above the working column (a phone, about 340 × 300); from
 * 480px they sit side by side (a tablet, about 600 × 400; a laptop, about 830 × 530).
 * Nothing scrolls: a row too wide for the column breaks before "=" (then before "+" or
 * "−"), and when the column is full the oldest rows give way to the newest, whole.
 *
 * Numbers a child reads are 20px on a phone, 24 on a tablet and 28 on a laptop; quiet
 * captions at least 15. Colours by role, the topic's colour for the square itself.
 * GSAP plays what is new in a move: numbers fly from where they come from, pieces of
 * the picture appear; with reduced motion everything is simply shown.
 */

import { useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import gsap from 'gsap';
import type { LivingBoardProps } from '../boardViews';
import { squareBoardAt, type SquareBoardState } from '@/lib/living/squares/state';
import type { Picture, SquareAsk, SquareLine, SquareNote, SquareScene, SquareToken } from '@/lib/living/squares/types';
import { describePicture, estimate, FenceStrip, OptionsRow, optionsHeight, PictureView, type Measure, type Sizes } from './pictures';

/** From this width the picture and the working column sit side by side. */
export const SIDE_BY_SIDE_FROM = 480;

export function sizesFor(width: number): Sizes {
  if (width < SIDE_BY_SIDE_FROM) return { num: 20, quiet: 15 };
  if (width < 720) return { num: 24, quiet: 16 };
  return { num: 28, quiet: 18 };
}

/** Text widths in the board's own font, once the page can measure (an estimate until then). */
function useMeasure(el: React.RefObject<HTMLElement>): Measure {
  const [measure, setMeasure] = useState<Measure>(() => estimate);
  useLayoutEffect(() => {
    const node = el.current;
    if (!node) return undefined;
    let live = true;
    const make = () => {
      if (!live) return;
      const ctx = document.createElement('canvas').getContext('2d');
      if (!ctx) return;
      const family = getComputedStyle(node).fontFamily;
      const cache = new Map<string, number>();
      setMeasure(() => (text: string, px: number) => {
        const key = px + '|' + text;
        const hit = cache.get(key);
        if (hit !== undefined) return hit;
        ctx.font = `800 ${px}px ${family}`;
        const w = Math.ceil(ctx.measureText(text).width) + 2;
        cache.set(key, w);
        return w;
      });
    };
    make();
    document.fonts?.ready.then(make).catch(() => undefined);
    return () => { live = false; };
  }, [el]);
  return measure;
}

const BREAKS = new Set(['=', '<']);
const TERMS = new Set(['+', '−']);

/** A row's tokens broken into lines that fit `width` at `px` (before "=", then before "+" or "−"). */
export function wrapRow(tokens: SquareToken[], width: number, px: number, measure: Measure): SquareToken[][] {
  const gap = px * 0.28;
  const w = (ts: SquareToken[]) => ts.reduce((a, t, i) => a + measure(t.text, px) + 4 + (i > 0 && !tight(ts[i - 1], t) ? gap : 0), 0);
  const split = (ts: SquareToken[], at: Set<string>) => {
    const out: SquareToken[][] = [];
    for (const t of ts) {
      if (out.length === 0 || (at.has(t.text) && t.role === 'op')) out.push([t]);
      else out[out.length - 1].push(t);
    }
    return out;
  };
  const pieces: SquareToken[][] = [];
  for (const seg of split(tokens, BREAKS)) {
    if (w(seg) <= width) { pieces.push(seg); continue; }
    for (const term of split(seg, TERMS)) {
      if (w(term) <= width) pieces.push(term);
      else term.forEach((t, i) => (i > 0 && tight(term[i - 1], t) ? pieces[pieces.length - 1].push(t) : pieces.push([t])));
    }
  }
  const lines: SquareToken[][] = [];
  for (const p of pieces) {
    const last = lines[lines.length - 1];
    if (last && w([...last, ...p]) <= width) last.push(...p);
    else lines.push([...p]);
  }
  return lines;
}

/** A square sign hugs the number before it, a root sign the number after it. */
export function tight(prev: SquareToken | undefined, t: SquareToken): boolean {
  return t.text.startsWith('²') || t.text === ')' || prev?.text === '√' || prev?.text === '(';
}

interface RowView {
  l: number;
  line: SquareLine;
  lines: SquareToken[][];
  notes: SquareNote[];
  h: number;
}

const frameAt = (scene: SquareScene, c: { line: number; frame: number }) => scene.lines[c.line]?.frames[c.frame];

export default function SquareBoard({ scene, cursor, cursorKey, animate, reducedMotion, miss, size = 'tall' }: LivingBoardProps<SquareScene>) {
  const rootRef = useRef<HTMLDivElement>(null);
  const [box, setBox] = useState({ w: 340, h: size === 'compact' ? 288 : 384 });
  const measure = useMeasure(rootRef);
  const prevKeys = useRef<Set<string> | null>(null);
  const prevVisible = useRef<Set<string> | null>(null);
  const lastKey = useRef<number | null>(null);

  useLayoutEffect(() => {
    const el = rootRef.current;
    if (!el) return undefined;
    const read = () => setBox({ w: el.clientWidth, h: el.clientHeight });
    read();
    const ro = new ResizeObserver(read);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const state: SquareBoardState = useMemo(() => squareBoardAt(scene, cursor), [scene, cursor]);
  const pics = useMemo(() => new Map(scene.pictures.map((p) => [p.id, p])), [scene]);
  const sz = sizesFor(box.w);
  const side = box.w >= SIDE_BY_SIDE_FROM;
  const pad = side ? 14 : 8;
  // Rows a little closer on a phone, where height is short (26px for 20px numbers).
  const lh = Math.round(sz.num * (side ? 1.42 : 1.32));
  const notePx = Math.max(20, Math.round(sz.num * 0.9));
  const noteLh = Math.round(notePx * 1.3);
  const frame = frameAt(scene, cursor);

  // ── Where things go ──
  // On a phone the working gets the room its rows need by the end of the scene (at least
  // 30% of the height, at most 50% or four one-line rows, the same at every move), the
  // picture the rest.
  const endRowsH = useMemo(() => {
    const w = box.w - 2 * pad - sz.num * 1.6;
    return scene.lines.reduce((a, ln) => a + (ln.tokens ? wrapRow(ln.tokens, w, sz.num, measure).length * lh + 6 : 0), 0);
  }, [scene, box.w, pad, sz.num, lh, measure]);
  const inner = box.h - 2 * pad - 6;
  const crowded = scene.pictures.some((p) => p.kind === 'options');
  const phonePicH = Math.round(inner - Math.min(crowded ? inner * 0.32 : Math.min(inner * 0.5, 4 * (lh + 6) + 2), Math.max(inner * 0.3, endRowsH)));
  const picArea = side
    ? { x: pad, y: pad, w: Math.round(box.w * 0.55) - pad, h: box.h - 2 * pad }
    : { x: pad, y: pad, w: box.w - 2 * pad, h: phonePicH };
  const col = side
    ? { x: picArea.x + picArea.w + 12, y: pad, w: box.w - (picArea.x + picArea.w + 12) - pad, h: box.h - 2 * pad }
    : { x: pad, y: picArea.y + picArea.h + 6, w: box.w - 2 * pad, h: box.h - (picArea.y + picArea.h + 6) - pad };
  const band = state.band ? pics.get(state.band) : undefined;
  const verdicts = useMemo(
    () => new Set(scene.lines.flatMap((ln) => ln.frames.flatMap((f) => (f.stage ?? []).flatMap((op) => (op.op === 'verdict' ? [op.as as string] : []))))),
    [scene],
  );
  const bandH = band ? optionsHeight(sz, band, picArea.w, measure, verdicts) : 0;
  // The faded fence strip is a reminder only: it gives way when the picture would be cramped.
  const stripWanted = state.strip ? Math.round(sz.num * 1.6) : 0;
  const strip = state.strip && picArea.h - bandH - stripWanted >= sz.num * 6 ? pics.get(state.strip) : undefined;
  const stripH = strip ? stripWanted : 0;
  const main = state.main ? pics.get(state.main) : undefined;
  const mainBox = { w: picArea.w, h: Math.max(60, picArea.h - bandH - stripH) };

  // ── The working column: the newest rows that fit, whole ──
  const noteW = Math.max(60, col.w - sz.num * 0.6 - 4);
  const usedNow = new Set<string>();
  for (const sources of Object.values(frame?.from ?? {})) for (const s of sources) if (s.startsWith('note:')) usedNow.add(s.slice(5));
  const leaving: Array<{ line: number; note: SquareNote }> = [];
  if (animate && !reducedMotion) {
    scene.lines.forEach((ln, l) => ln.frames.forEach((f) => (f.notes ?? []).forEach((n) => { if (usedNow.has(n.id)) leaving.push({ line: l, note: n }); })));
  }
  const rows: RowView[] = [];
  for (let l = 0; l <= Math.min(state.current, scene.lines.length - 1); l++) {
    const line = scene.lines[l];
    if (!line.tokens) continue;
    const vis = state.visible.get(l);
    const notes = [...Array.from(state.notes.values()), ...leaving].filter((n) => n.line === l).map((n) => n.note);
    if ((!vis || vis.size === 0) && notes.length === 0) continue;
    const lines = wrapRow(line.tokens, col.w - sz.num * 1.6, sz.num, measure);
    const h = lines.length * lh + notesHeight(notes) + 6;
    rows.push({ l, line, lines, notes, h });
  }
  function notesHeight(notes: SquareNote[]): number {
    return notes.reduce((a, n) => a + Math.ceil((measure(n.text, notePx) + 12) / noteW) * noteLh + 4, 0);
  }
  // A choice that misses shows what it would do in a line of its own under the rows.
  const missShow = miss ? (miss.ask as SquareAsk).shows?.[miss.choice] : undefined;
  const missH = missShow ? Math.round(sz.num * 1.6) + 6 : 0;
  const shown: RowView[] = [];
  let used = 0;
  for (let i = rows.length - 1; i >= 0; i--) {
    if (used + rows[i].h > col.h - missH && shown.length > 0) break;
    shown.unshift(rows[i]);
    used += rows[i].h;
  }

  // ── Moves ──
  useLayoutEffect(() => {
    const root = rootRef.current;
    if (!root) return undefined;
    const keysNow = new Set(Array.from(root.querySelectorAll<HTMLElement>('[data-k]')).map((e) => e.dataset.k ?? ''));
    const visNow = new Set<string>();
    state.visible.forEach((ids, l) => ids.forEach((id) => visNow.add(`L${l}:${id}`)));
    const isNew = lastKey.current !== cursorKey;
    lastKey.current = cursorKey;
    const before = prevKeys.current;
    const beforeVis = prevVisible.current;
    prevKeys.current = keysNow;
    prevVisible.current = visNow;
    const tweens: gsap.core.Animation[] = [];
    const track = <T extends gsap.core.Animation>(t: T) => { tweens.push(t); return t; };
    const leavingEls = root.querySelectorAll<HTMLElement>('[data-leaving]');
    if (!animate || reducedMotion || !isNew || !before || !beforeVis || !frame) {
      leavingEls.forEach((e) => { e.style.opacity = '0'; });
      return () => tweens.forEach((t) => t.progress(1).kill());
    }
    const rootRect = root.getBoundingClientRect();
    // 1. New pieces of the picture.
    let fills = 0;
    root.querySelectorAll<SVGElement | HTMLElement>('[data-k]').forEach((el) => {
      const k = el.dataset.k ?? '';
      if (!k || before.has(k)) return;
      if (el.hasAttribute('data-row')) {
        track(gsap.fromTo(el, { opacity: 0 }, { opacity: 1, duration: 0.25, delay: 0.05 * fills++ }));
        return;
      }
      const hop = el.querySelector<SVGPathElement>('[data-hop]');
      if (hop) {
        const len = hop.getTotalLength();
        track(gsap.fromTo(hop, { strokeDasharray: `${len} ${len}`, strokeDashoffset: len }, { strokeDashoffset: 0, duration: 0.7, ease: 'power2.inOut' }));
        track(gsap.fromTo(el, { opacity: 0 }, { opacity: 1, duration: 0.2 }));
        return;
      }
      if (el.hasAttribute('data-trim')) {
        track(gsap.fromTo(el, { opacity: 1, x: 0 }, { opacity: 0.35, x: 10, duration: 0.6, ease: 'power2.out' }));
        return;
      }
      track(gsap.fromTo(el, { opacity: 0, scale: 0.6, transformOrigin: '50% 50%' }, { opacity: 1, scale: 1, duration: 0.45, ease: 'back.out(1.7)', delay: 0.1 }));
    });
    // 2. New numbers in the rows: fly from where they come from, or drop in.
    const fresh = Array.from(visNow).filter((k) => !beforeVis.has(k));
    let delay = 0.15;
    fresh.forEach((ref, i) => {
      const target = root.querySelector<HTMLElement>(`[data-tok="${CSS.escape(ref)}"]`);
      if (!target) return;
      const id = ref.slice(ref.indexOf(':') + 1);
      const sources = (frame.from?.[id] ?? []).map((s) => {
        if (s.startsWith('note:')) return root.querySelector<HTMLElement>(`[data-note="${CSS.escape(s.slice(5))}"]`);
        if (/^L\d+:/.test(s)) return root.querySelector<HTMLElement>(`[data-tok="${CSS.escape(s)}"]`);
        return root.querySelector<HTMLElement>(`[data-src="${CSS.escape(s)}"]`);
      }).filter((e): e is HTMLElement => !!e);
      const tr = target.getBoundingClientRect();
      if (sources.length > 0) {
        const single = sources.length === 1;
        sources.forEach((src) => {
          const sr = src.getBoundingClientRect();
          const ghost = document.createElement('span');
          ghost.textContent = target.textContent;
          ghost.setAttribute('aria-hidden', 'true');
          Object.assign(ghost.style, {
            position: 'absolute', left: '0px', top: '0px', fontSize: `${sz.num}px`, fontWeight: '800', lineHeight: '1',
            color: 'var(--t-deep, var(--color-ink))', pointerEvents: 'none', zIndex: '30', whiteSpace: 'nowrap',
          } as CSSProperties);
          root.appendChild(ghost);
          ghost.style.left = `${sr.left - rootRect.left + sr.width / 2 - ghost.offsetWidth / 2}px`;
          ghost.style.top = `${sr.top - rootRect.top + sr.height / 2 - ghost.offsetHeight / 2}px`;
          const dx = tr.left + tr.width / 2 - (sr.left + sr.width / 2);
          const dy = tr.top + tr.height / 2 - (sr.top + sr.height / 2);
          track(gsap.fromTo(ghost, { x: 0, y: 0 }, { x: dx, y: dy, opacity: single ? 1 : 0, duration: 0.75, delay, ease: 'power2.inOut', onComplete: () => ghost.remove() }));
        });
        track(gsap.fromTo(target, { opacity: 0 }, { opacity: 1, duration: 0.15, delay: delay + 0.65 }));
        delay += 0.12;
      } else {
        track(gsap.fromTo(target, { opacity: 0, y: -8 }, { opacity: 1, y: 0, duration: 0.35, delay: 0.1 + 0.03 * i, ease: 'back.out(1.6)' }));
      }
    });
    leavingEls.forEach((e) => { track(gsap.fromTo(e, { opacity: 1 }, { opacity: 0, duration: 0.3, delay: 0.55 })); });
    // 3. The ring and the tick.
    root.querySelectorAll<HTMLElement>('[data-ring-new], [data-tick-new]').forEach((el) => {
      track(gsap.fromTo(el, { opacity: 0, scale: 1.15 }, { opacity: 1, scale: 1, duration: 0.5, delay: delay + 0.3, ease: 'power2.out' }));
    });
    return () => tweens.forEach((t) => t.progress(1).kill());
    // One run per move (and at a new size); everything else follows from the cursor.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cursorKey, box.w, box.h]);

  // ── A choice that misses: what it would do ──
  const missRef = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = missRef.current;
    if (!el || !missShow) return undefined;
    if (reducedMotion) { gsap.set(el, { opacity: 1 }); return undefined; }
    const tl = gsap.timeline()
      .fromTo(el, { opacity: 0, y: -8 }, { opacity: 1, y: 0, duration: 0.4, ease: 'back.out(1.6)' })
      .to(el, { keyframes: { x: [0, -5, 5, -4, 4, 0] }, duration: 0.5 }, 0.5);
    return () => { tl.kill(); };
  }, [missShow, miss?.key, reducedMotion]);

  const prevRing = useRef<Set<number>>(new Set());
  const newRings = new Set(Array.from(state.ringRows).filter((l) => !prevRing.current.has(l)));
  const prevTick = useRef<Set<number>>(new Set());
  const newTicks = new Set(Array.from(state.ticks).filter((l) => !prevTick.current.has(l)));
  useLayoutEffect(() => {
    prevRing.current = new Set(state.ringRows);
    prevTick.current = new Set(state.ticks);
  });

  const missText = missShow ? (missShow.kind === 'ghostSquare' ? `${missShow.side} × ${missShow.side} = ${missShow.square}` : `up to ${missShow.to}`) : '';
  const nowLine = scene.lines[state.current];
  const alt = [
    main ? describePicture(main, state.pics[main.id]) : '',
    band ? describePicture(band, state.pics[band.id]) : '',
    nowLine?.text && state.visible.get(state.current)?.size ? `Working: ${nowLine.text}.` : '',
  ].filter(Boolean).join(' ');

  return (
    <div
      ref={rootRef}
      data-board-fit="stage"
      className="t-number relative w-full select-none overflow-hidden bg-card font-display text-ink"
      style={{ width: '100%', height: 'var(--board-h, 18rem)' }}
      role="group"
      aria-label={`Square and root board: ${scene.title}`}
    >
      <p className="sr-only" aria-live="polite">{alt}</p>
      {/* The picture area: the options row and the faded fence strip on top, the picture under them. */}
      <div className="absolute" style={{ left: picArea.x, top: picArea.y, width: picArea.w, height: picArea.h }} aria-hidden="true">
        {band && (
          <svg width={picArea.w} height={bandH} className="absolute left-0 top-0 overflow-visible">
            <OptionsRow pic={band} ps={state.pics[band.id]} box={{ w: picArea.w, h: bandH }} sz={sz} lifts={state.lifts} measure={measure} answer={state.ringRows.size > 0} />
          </svg>
        )}
        {strip && strip.kind === 'fence' && (
          <svg width={picArea.w} height={stripH} className="absolute left-0" style={{ top: bandH }}>
            <FenceStrip pic={strip} ps={state.pics[strip.id]} box={{ w: picArea.w, h: stripH }} sz={sz} measure={measure} />
          </svg>
        )}
        {main && (
          <svg width={mainBox.w} height={mainBox.h} className="absolute left-0" style={{ top: bandH + stripH }}>
            <PictureView pic={main as Picture} ps={state.pics[main.id]} box={mainBox} sz={sz} lifts={state.lifts} measure={measure} />
          </svg>
        )}
      </div>
      {/* The working column. */}
      <div className="absolute" style={{ left: col.x, top: col.y, width: col.w, height: col.h }}>
        {side && <div aria-hidden="true" className="absolute bottom-0 top-0 bg-line" style={{ left: -7, width: 1.5 }} />}
        {missShow && (
          <div
            ref={missRef}
            key={miss?.key}
            className="absolute left-0 z-20 whitespace-nowrap rounded-lg border-2 border-retry bg-retry-soft px-2 font-bold text-retry"
            style={{ top: Math.min(used, col.h - missH) + 4, fontSize: sz.num, lineHeight: 1.35 }}
          >
            {missText}
          </div>
        )}
        {shown.map((r, i) => {
          const top = shown.slice(0, i).reduce((a, x) => a + x.h, 0);
          const vis = state.visible.get(r.l) ?? new Set<string>();
          const ringed = state.ringRows.has(r.l);
          const ticked = state.ticks.has(r.l);
          const current = r.l === state.current;
          const freshNow = new Set(current ? frame?.show ?? [] : []);
          const firstOn = (r.line.tokens ?? []).findIndex((t) => vis.has(t.id));
          return (
            <div key={r.l} className="absolute left-0" style={{ top, width: col.w }}>
              {r.notes.length > 0 && (
                <div className="flex flex-col items-start" style={{ paddingLeft: sz.num * 0.6, gap: 4, marginBottom: 4 }}>
                  {r.notes.map((n) => (
                    <span
                      key={n.id}
                      data-note={n.id}
                      data-leaving={state.notes.has(n.id) ? undefined : ''}
                      className="rounded-md bg-hint px-1.5 font-bold text-hint-ink"
                      style={{ fontSize: notePx, lineHeight: `${noteLh}px`, maxWidth: noteW }}
                    >
                      {n.text}
                    </span>
                  ))}
                </div>
              )}
              <div
                data-ring-new={newRings.has(r.l) ? '' : undefined}
                className={`relative inline-flex flex-col rounded-2xl ${ringed ? 'border-[3px] border-success' : 'border-[3px] border-transparent'}`}
                style={{ paddingLeft: sz.num * 0.35, paddingRight: sz.num * 0.35 }}
              >
                {current && !ringed && <span aria-hidden="true" className="absolute rounded-full" style={{ left: -6, top: lh * 0.2, width: 3, height: lh * r.lines.length - lh * 0.4, background: 'var(--t)' }} />}
                {r.lines.map((ln, j) => (
                  <div key={j} className="flex items-center whitespace-nowrap font-extrabold" style={{ height: lh, fontSize: sz.num, paddingLeft: j > 0 ? sz.num * 0.9 : 0 }}>
                    {ln.map((t, ti) => {
                      const ref = `L${r.l}:${t.id}`;
                      const on = vis.has(t.id);
                      // A part still to come shows as an empty slot, so a half-built row never reads as a finished (untrue) one.
                      const slot = !on && firstOn >= 0 && r.line.tokens!.indexOf(t) > firstOn;
                      const lifted = state.lifts.has(ref);
                      return (
                        <span
                          key={t.id}
                          data-tok={ref}
                          className={`rounded-md ${lifted ? 'bg-hl' : freshNow.has(t.id) && t.role === 'num' ? 'bg-hl-mint' : ''} ${t.role === 'op' ? 'text-ink-muted' : t.role === 'label' && t.text !== 'x' ? 'font-bold text-ink-muted' : ''}`}
                          style={{
                            opacity: on || slot ? 1 : 0,
                            padding: '0 2px',
                            marginLeft: ti === 0 || tight(ln[ti - 1], t) ? 0 : sz.num * 0.28,
                            ...(slot ? { color: 'transparent', outline: '2px dashed var(--color-line)', outlineOffset: -3 } : {}),
                          }}
                        >
                          {t.text}
                        </span>
                      );
                    })}
                    {ticked && j === r.lines.length - 1 && (
                      <span data-tick-new={newTicks.has(r.l) ? '' : undefined} aria-hidden="true" className="font-extrabold text-success">✓</span>
                    )}
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
