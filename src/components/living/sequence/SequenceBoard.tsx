'use client';

import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import gsap from 'gsap';
import type { LivingBoardProps } from '../boardViews';
import { sequenceBoardAt, type SequenceBoardState } from '@/lib/living/sequence/state';
import { runLabels, sequenceLayout, tagText, textW, type SeqLayout } from '@/lib/living/sequence/layout';
import { lineSource, type SeqAsk, type SeqMiss, type SequenceScene } from '@/lib/living/sequence/types';
import { topicFamilyClasses } from '@/data/topicColors';

/**
 * The sequence strip (Living Maths, design/living-maths/boards/sequence-strip.md): the terms
 * in boxes on one strip, an arc carrying the rule between neighbours, dashed "?" boxes that
 * fill as each number flies in, a squeezed strip with one long arc for a far term, rainbows
 * pairing the ends of a sum, and the working rows written under the strip.
 *
 * The board always fills its box (the stage contract, src/components/living/LivingScene.tsx):
 * its root carries data-board-fit="stage" and is as wide as the box and var(--board-h) tall.
 * Everything is placed in pixels by sequenceLayout for that size, which picks the largest type
 * (34px down to 20px) at which the strip and at least one row fit; the unit tests prove every
 * served scene fits a phone stage. Only the latest rows that fit are shown; older ones give way.
 *
 * Every move is drawn from the board state (sequenceBoardAt), so a step back or a pause just
 * shows the board as it is. Playing forwards, GSAP moves the new things in: copies fly from the
 * box, arc label, chip, rainbow or tag a number came from; arcs draw as pen strokes; rings and
 * ticks pop. With reduced motion everything simply appears. Light surface only; colours by role.
 */

/** How long one move takes. */
export const MOVE_MS = 850;

const ALGEBRA = topicFamilyClasses('algebra');
const STAR_TINT = 'color-mix(in srgb, var(--color-star) 24%, var(--color-card))';

export default function SequenceBoard({ scene, cursor, cursorKey, animate, reducedMotion, miss }: LivingBoardProps<SequenceScene>) {
  const rootRef = useRef<HTMLDivElement>(null);
  const overlayRef = useRef<HTMLDivElement>(null);
  const prevRef = useRef<SequenceBoardState | null>(null);
  const lastKeyRef = useRef<number | null>(null);
  const [room, setRoom] = useState<{ w: number; h: number } | null>(null);

  // ── The room the box gives ──────────────────────────────────────────────────
  useLayoutEffect(() => {
    const el = rootRef.current;
    if (!el) return undefined;
    const read = () => {
      const w = el.clientWidth;
      const h = el.clientHeight;
      if (w <= 0 || h <= 0) return;
      setRoom((prev) => (prev && prev.w === w && prev.h === h ? prev : { w, h }));
    };
    read();
    const ro = new ResizeObserver(read);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const lay = useMemo(() => (room ? sequenceLayout(scene, room.w, room.h) : null), [scene, room]);
  const state = useMemo(() => sequenceBoardAt(scene, cursor), [scene, cursor]);

  // The rows on show: the latest that fit.
  const rowLines = useMemo(() => {
    const reached = Array.from(state.visible.keys()).sort((a, b) => a - b);
    return lay ? reached.slice(Math.max(0, reached.length - lay.rowsFit)) : [];
  }, [state, lay]);

  // ── A miss-play: what the choice would do, shown for a moment ────────────────
  const [missShow, setMissShow] = useState<{ show: SeqMiss; key: number } | null>(null);
  useEffect(() => {
    const show = miss ? (miss.ask as SeqAsk).shows?.[miss.choice] : undefined;
    if (!miss || !show) { setMissShow(null); return undefined; }
    setMissShow({ show, key: miss.key });
    const t = window.setTimeout(() => setMissShow(null), reducedMotion ? 1200 : 1900);
    return () => window.clearTimeout(t);
  }, [miss, reducedMotion]);

  // ── Moves ───────────────────────────────────────────────────────────────────
  useLayoutEffect(() => {
    const root = rootRef.current;
    const overlay = overlayRef.current;
    if (!root || !overlay || !lay) return undefined;
    const prev = prevRef.current ?? (cursor.line === 0 && cursor.frame === 0 ? sequenceBoardAt(scene, { line: 0, frame: -1 }) : null);
    const fresh = lastKeyRef.current !== cursorKey;
    lastKeyRef.current = cursorKey;
    const frame = scene.lines[cursor.line]?.frames[cursor.frame];
    const forward = animate && fresh && prev !== null && !reducedMotion && frame !== undefined;
    prevRef.current = state;
    overlay.innerHTML = '';
    if (!forward || !frame) return undefined;

    const move = MOVE_MS / 1000;
    const tweens: gsap.core.Animation[] = [];
    const track = <T extends gsap.core.Animation>(t: T) => { tweens.push(t); return t; };
    const byKey = (k: string) => root.querySelector<HTMLElement>(`[data-k="${CSS.escape(k)}"]`);
    const o = root.getBoundingClientRect();
    const boxOf = (el: Element) => {
      const r = el.getBoundingClientRect();
      return { x: r.left - o.left, y: r.top - o.top, w: r.width, h: r.height };
    };
    const ghostFrom = (src: HTMLElement, text: string) => {
      const b = boxOf(src);
      const cs = getComputedStyle(src);
      const g = document.createElement('div');
      g.textContent = text;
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
    const fly = (src: HTMLElement, to: HTMLElement, text: string, delay: number) => {
      const g = ghostFrom(src, text);
      const s = boxOf(g);
      const t = boxOf(to);
      track(gsap.to(g, {
        x: t.x + t.w / 2 - (s.x + s.w / 2), y: t.y + t.h / 2 - (s.y + s.h / 2),
        duration: move, delay, ease: 'power3.out', onComplete: () => g.remove(),
      }));
    };
    const pop = (el: Element | null, delay: number) => {
      if (el) track(gsap.fromTo(el, { opacity: 0, scale: 0.6 }, { opacity: 1, scale: 1, duration: 0.3, delay, ease: 'back.out(1.4)' }));
    };
    const fade = (el: Element | null, delay: number, d = 0.45) => {
      if (el) track(gsap.fromTo(el, { opacity: 0 }, { opacity: 1, duration: d, delay }));
    };
    const draw = (id: string, delay: number) => {
      root.querySelectorAll<SVGPathElement>(`[data-path="${CSS.escape(id)}"]`).forEach((p) => {
        track(gsap.fromTo(p, { strokeDashoffset: 1 }, { strokeDashoffset: 0, duration: 0.6, delay, ease: 'power2.inOut' }));
      });
      root.querySelectorAll<HTMLElement>(`[data-k="a:${CSS.escape(id)}"]`).forEach((l) => pop(l, delay + 0.55));
    };
    /** The element a source names, if it is on the board now. */
    const sourceEl = (s: string): HTMLElement | null => {
      if (/^(b|a|c|p|tag):/.test(s)) return byKey(s);
      if (lineSource(s)) return byKey(s);
      return null;
    };

    // 1. Boxes and tags arrive.
    (frame.boxes ?? []).forEach((id, i) => {
      const el = byKey('b:' + id);
      if (el) track(gsap.fromTo(el, { opacity: 0, y: 6 }, { opacity: 1, y: 0, duration: 0.45, delay: i * 0.06 }));
    });
    for (const id of frame.tags ?? []) fade(byKey('tag:' + id), 0.2);
    if (frame.run) {
      root.querySelectorAll('[data-run]').forEach((el) => fade(el, 0.2, 0.25));
      root.querySelectorAll<SVGPathElement>('[data-long]').forEach((p) => fade(p, 0.45, 0.7));
      pop(byKey('run-label'), 0.9);
    } else if (frame.runLabel) pop(byKey('run-label'), move * 0.6);

    // 2. The row: copies fly in from their sources; a result appears after them.
    const shows = frame.show ?? [];
    shows.forEach((tid) => {
      const key = `L${cursor.line}:${tid}`;
      const el = byKey(key);
      if (!el) return;
      const sources = frame.from?.[tid] ?? [];
      const own = sources.length > 0 && sources.every((s) => lineSource(s)?.line === cursor.line);
      const els = own ? [] : sources.map(sourceEl).filter((x): x is HTMLElement => !!x);
      if (els.length === 0) {
        fade(el, own ? move * 0.75 : 0.15, 0.35);
        return;
      }
      els.forEach((s) => fly(s, el, (el.textContent ?? '').trim(), 0));
      fade(el, move * 0.85, 0.15);
    });
    const rowDone = shows.length ? move : 0;

    // 3. Arcs: a pen stroke, then the label (from the row's result when it says so).
    (frame.arcs ?? []).forEach((id, i) => {
      const delay = rowDone + i * 0.15;
      draw(id, delay);
      const src = frame.arcFrom?.[id]?.[0];
      const label = byKey('a:' + id);
      const from = src ? sourceEl(src) : null;
      if (from && label) fly(from, label, (label.textContent ?? '').trim(), delay);
    });
    // Chips drop from their arcs.
    (frame.chips ?? []).forEach((id, i) => {
      const chip = scene.chips.find((c) => c.id === id);
      const el = byKey('c:' + id);
      // A built strip's chip read off its printed box flies down from it (number round three).
      const from = chip?.arc ? byKey('a:' + chip.arc) : chip?.under && !chip.prev ? byKey('bn:' + chip.under) ?? byKey('b:' + chip.under) : null;
      if (el && from) {
        fly(from, el, chip?.text ?? '', i * 0.2);
        fade(el, move * 0.8 + i * 0.2, 0.15);
      } else pop(el, rowDone + i * 0.2);
    });

    // 4. A box fills: the number flies in from its row.
    (frame.fill ?? []).forEach((fl, i) => {
      const box = byKey('b:' + fl.box);
      const num = byKey('bn:' + fl.box);
      const from = fl.from[0] ? sourceEl(fl.from[0]) : null;
      const delay = rowDone + 0.1 + i * 0.2;
      if (from && num) {
        fly(from, num, (num.textContent ?? '').trim(), delay);
        fade(num, delay + move * 0.85, 0.15);
      } else pop(num, delay);
      if (box) track(gsap.fromTo(box, { scale: 1 }, { scale: 1.08, duration: 0.2, delay: delay + move * 0.85, yoyo: true, repeat: 1 }));
    });

    // 5. Rainbows, the strike and its fix.
    (frame.pairs ?? []).forEach((id, i) => {
      const delay = rowDone + i * 0.2;
      root.querySelectorAll<SVGPathElement>(`[data-path="${CSS.escape(id)}"]`).forEach((p) => {
        track(gsap.fromTo(p, { strokeDashoffset: 1 }, { strokeDashoffset: 0, duration: 0.6, delay }));
      });
      pop(byKey('p:' + id), delay + 0.6);
    });
    if (frame.faint) root.querySelectorAll('[data-faint]').forEach((el) => fade(el, rowDone + 0.6, 0.5));
    if (frame.strike) {
      const s = byKey('strike');
      if (s) track(gsap.fromTo(s, { scaleX: 0 }, { scaleX: 1, duration: 0.35, delay: rowDone, transformOrigin: '0 50%' }));
    }
    if (frame.fix) {
      const el = byKey('fix');
      const from = frame.fix.from[0] ? sourceEl(frame.fix.from[0]) : null;
      if (el && from) {
        fly(from, el, frame.fix.text, rowDone);
        fade(el, rowDone + move * 0.85, 0.15);
      } else pop(el, rowDone);
    }

    // 6. Rings and the tick.
    for (const id of frame.ringBoxes ?? []) {
      const r = byKey('ring:' + id);
      if (r) track(gsap.fromTo(r, { opacity: 0, scale: 1.25 }, { opacity: 1, scale: 1, duration: 0.6, delay: rowDone + 0.3, ease: 'power2.out' }));
    }
    if (frame.ringRow) {
      const r = byKey('row-ring:' + cursor.line);
      if (r) track(gsap.fromTo(r, { opacity: 0, scale: 1.3 }, { opacity: 1, scale: 1, duration: 0.6, delay: rowDone + 0.2, ease: 'power2.out' }));
    }
    if (frame.tick) pop(byKey('tick:' + cursor.line), rowDone + 0.3);

    return () => tweens.forEach((t) => t.progress(1).kill());
    // One run per move; the board state is derived from the cursor.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cursorKey, lay]);

  // ── Drawing ───────────────────────────────────────────────────────────────
  const summary = describe(scene, state);
  return (
    <div
      ref={rootRef}
      className={`relative overflow-hidden bg-paper font-display text-ink ${ALGEBRA.scope}`}
      style={{ width: '100%', height: 'var(--board-h, 288px)' }}
      data-board-fit="stage"
      data-layout="stage"
      role="img"
      aria-label={summary}
    >
      {lay && <Strip scene={scene} state={state} lay={lay} rowLines={rowLines} missShow={missShow} />}
      <div ref={overlayRef} className="pointer-events-none absolute inset-0" aria-hidden="true" />
    </div>
  );
}

/** The words for a screen reader: the strip as it stands, then the rows written so far. */
function describe(scene: SequenceScene, state: SequenceBoardState): string {
  const boxes = [...scene.boxes].sort((a, b) => a.pos - b.pos).filter((b) => state.boxes.has(b.id));
  const strip = boxes.map((b, i) => {
    const gap = i > 0 && b.pos !== boxes[i - 1].pos + 1 ? 'and so on, ' : '';
    return gap + (state.known.has(b.id) ? b.text : 'a hidden number');
  }).join(', ');
  const rows = Array.from(state.visible.keys()).sort((a, b) => a - b)
    .map((l) => (scene.lines[l].tokens ?? []).filter((t) => state.visible.get(l)?.has(t.id)).map((t) => t.text).join(' '));
  return [scene.title, strip ? `The strip: ${strip}` : '', ...rows].filter(Boolean).join('. ');
}

interface StripProps {
  scene: SequenceScene;
  state: SequenceBoardState;
  lay: SeqLayout;
  rowLines: number[];
  missShow: { show: SeqMiss; key: number } | null;
}

function Strip({ scene, state, lay, rowLines, missShow }: StripProps) {
  const lit = (k: string) => state.lifts.has(k);
  const boxById = new Map(scene.boxes.map((b) => [b.id, b]));
  const drawnFixed = scene.arcs.filter((a) => a.fixed && state.arcs.has(a.id));
  /** A breaking arc gives way to the fixed arc that joins the same two places. */
  const hidden = (id: string) => {
    const a = scene.arcs.find((x) => x.id === id);
    return !!a && !a.fits && drawnFixed.some((f) => f.from === a.from && f.to === a.to);
  };
  const labelStyle = (x: number, y: number, size: number): CSSProperties => ({
    left: x, top: y, fontSize: size, lineHeight: 1.1, transform: 'translate(-50%, -50%)',
  });
  // A sum's long arc (to find its last term) gives way to the rainbows.
  const runOn = state.run && state.pairs.size === 0;
  const runText = scene.run ? runLabels(scene)[state.runLabel === 'none' ? 0 : state.runLabel === 'count' ? 1 : 2] : '';
  const currentFrame = scene.lines[state.current];

  return (
    <>
      <svg className="pointer-events-none absolute inset-0" width={lay.w} height={lay.h} aria-hidden="true" fill="none">
        {/* Rainbows of a sum, and the faint ones for "and so on" */}
        {scene.pairs.map((p) => {
          const c = lay.pairs[p.id];
          if (!c) return null;
          return (
            <path key={p.id} data-path={p.id} d={c.d} pathLength={1} strokeDasharray="1" strokeDashoffset={0}
              stroke="var(--color-action)" strokeWidth={lit('p:' + p.id) ? 4 : 2.5} strokeLinecap="round"
              style={{ visibility: state.pairs.has(p.id) ? 'visible' : 'hidden' }} />
          );
        })}
        {lay.faint.map((c, i) => (
          <path key={'f' + i} data-faint="" d={c.d} stroke="var(--color-action)" strokeOpacity={0.35} strokeWidth={2} strokeDasharray="5 5"
            style={{ visibility: state.faint ? 'visible' : 'hidden' }} />
        ))}
        {/* The long arc of a far term */}
        {lay.longArc && (
          <path data-long="" d={lay.longArc.d} stroke="var(--t-deep)" strokeWidth={lit('run') ? 3.5 : 2.5} strokeDasharray={state.runLabel === 'total' ? undefined : '7 6'}
            strokeLinecap="round" style={{ visibility: runOn ? 'visible' : 'hidden' }} />
        )}
        {/* The dotted runs of a squeezed strip */}
        {lay.runs.map((r, i) => {
          const n = Math.max(3, Math.floor((r.x2 - r.x1) / 9));
          return (
            <g key={'r' + i} data-run="" style={{ visibility: scene.mode !== 'far' || state.run ? 'visible' : 'hidden' }}>
              {Array.from({ length: n }, (_, k) => (
                <circle key={k} cx={r.x1 + ((r.x2 - r.x1) * (k + 0.5)) / n} cy={r.y} r={2.2} fill="var(--color-ink-muted)" />
              ))}
            </g>
          );
        })}
        {/* A box of a squeezed strip not shown yet sits inside the run: dots where it will be */}
        {lay.runs.length > 0 && scene.boxes.map((b) => {
          const spot = lay.boxes[b.id];
          if (!spot || state.boxes.has(b.id)) return null;
          return (
            <g key={'hold' + b.id}>
              {[0.2, 0.5, 0.8].map((k) => <circle key={k} cx={spot.x + spot.w * k} cy={spot.y + spot.h / 2} r={2.2} fill="var(--color-ink-muted)" />)}
            </g>
          );
        })}
        {/* Arcs: the rule between neighbours (tier 1), and the jumps of the jumps (tier 2) */}
        {scene.arcs.map((a) => {
          const curves = a.tier === 1 ? lay.arcs[a.id] : lay.tier2[a.id];
          if (!curves) return null;
          const on = state.arcs.has(a.id) && !hidden(a.id);
          const ink = a.tier === 2 ? 'var(--color-action)' : a.fits ? 'var(--t-deep)' : 'var(--color-retry)';
          return curves.map((c, k) => (
            <path key={a.id + k} data-path={a.id} d={c.d} pathLength={1} strokeDasharray="1" strokeDashoffset={0}
              stroke={ink} strokeWidth={lit('a:' + a.id) ? 3.5 : 2.5} strokeLinecap="round"
              style={{ visibility: on ? 'visible' : 'hidden' }} />
          ));
        })}
        {/* A miss-play: a dashed ghost arc that does not land on the next box */}
        {missShow?.show.kind === 'ghostJump' && (() => {
          const s = missShow.show;
          const a = lay.boxes[s.from];
          const b = lay.boxes[s.next];
          if (!a || !b || a.row !== b.row) return null;
          const x1 = a.x + a.w / 2;
          const x2 = b.x + b.w / 2;
          const y = a.y - 2;
          const apex = y - lay.boxFont * 1.1;
          return <path key={missShow.key} d={`M ${x1} ${y} Q ${(x1 + x2) / 2} ${2 * apex - y} ${x2} ${y}`} stroke="var(--color-retry)" strokeWidth={2.5} strokeDasharray="6 5" />;
        })()}
      </svg>

      {/* Arc labels */}
      {scene.arcs.map((a) => {
        const curves = a.tier === 1 ? lay.arcs[a.id] : lay.tier2[a.id];
        if (!curves) return null;
        const on = state.arcs.has(a.id) && !hidden(a.id);
        const tone = a.tier === 2
          ? { color: 'var(--color-action)', background: 'var(--color-action-soft)' }
          : a.fits ? { color: 'var(--t-deep)', background: 'var(--t-wash)' } : { color: 'var(--color-retry)', background: 'var(--color-retry-soft)' };
        return curves.map((c, k) => (
          <span key={a.id + k} data-k={k === 0 ? 'a:' + a.id : undefined}
            className="pointer-events-none absolute whitespace-nowrap rounded-md px-1 font-extrabold tabular-nums"
            style={{ ...labelStyle(c.lx, c.ly, lay.labelFont), ...tone, visibility: on ? 'visible' : 'hidden',
              outline: lit('a:' + a.id) ? '2px solid var(--color-hint)' : undefined }}>
            {a.text}
          </span>
        ));
      })}
      {lay.longArc && scene.run && (
        <span data-k="run-label" className="pointer-events-none absolute whitespace-nowrap rounded-md px-1.5 font-extrabold tabular-nums"
          style={{ ...labelStyle(lay.longArc.lx, lay.longArc.ly, lay.labelFont), color: 'var(--t-deep)', background: 'var(--t-wash)', visibility: runOn ? 'visible' : 'hidden',
            outline: lit('run') ? '2px solid var(--color-hint)' : undefined }}>
          {runText}
        </span>
      )}
      {scene.pairs.map((p) => {
        const c = lay.pairs[p.id];
        if (!c) return null;
        return (
          <span key={p.id} data-k={'p:' + p.id} className="pointer-events-none absolute whitespace-nowrap rounded-md px-1 font-extrabold tabular-nums"
            style={{ ...labelStyle(c.lx, c.ly, lay.labelFont), color: 'var(--color-action)', background: 'var(--color-card)', visibility: state.pairs.has(p.id) ? 'visible' : 'hidden',
              outline: lit('p:' + p.id) ? '2px solid var(--color-hint)' : undefined }}>
            {p.text}
          </span>
        );
      })}

      {/* Boxes */}
      {scene.boxes.map((b) => {
        const spot = lay.boxes[b.id];
        if (!spot) return null;
        const known = state.known.has(b.id);
        const answer = b.role === 'answer' && !b.given && known;
        const struck = state.struck === b.id;
        const border = !known
          ? '2px dashed var(--t-deep)'
          : answer ? '2px solid var(--color-success)' : b.given ? '2px solid var(--color-ink)' : '2px solid var(--t-deep)';
        const bg = lit('b:' + b.id) ? 'var(--color-hint)' : b.role === 'middle' ? STAR_TINT : 'var(--color-card)';
        return (
          <div key={b.id}>
            <div data-k={'b:' + b.id}
              className={`absolute flex items-center justify-center rounded-lg font-extrabold tabular-nums ${b.given ? 'shadow-hard-xs' : ''}`}
              style={{ left: spot.x, top: spot.y, width: spot.w, height: spot.h, fontSize: lay.boxFont, border, background: bg,
                color: answer ? 'var(--color-success)' : known ? 'var(--color-ink)' : 'var(--color-ink-muted)',
                visibility: state.boxes.has(b.id) ? 'visible' : 'hidden', transition: 'background-color 300ms, border-color 200ms' }}>
              <span data-k={known && !b.given ? 'bn:' + b.id : undefined} style={{ opacity: struck ? 0.55 : 1 }}>{known ? b.text : '?'}</span>
              {struck && (
                <span data-k="strike" aria-hidden="true" className="absolute left-1 right-1 top-1/2 h-[3px] -translate-y-1/2 rounded-full" style={{ background: 'var(--color-retry)' }} />
              )}
            </div>
            <span data-k={'ring:' + b.id} aria-hidden="true" className="pointer-events-none absolute rounded-xl"
              style={{ left: spot.x - 5, top: spot.y - 5, width: spot.w + 10, height: spot.h + 10, border: '3px solid var(--color-success)',
                visibility: state.ringBoxes.has(b.id) ? 'visible' : 'hidden' }} />
          </div>
        );
      })}

      {/* Place tags ("1st", "12th"), quiet until named */}
      {scene.tagged.map((id) => {
        const t = lay.tags[id];
        const box = boxById.get(id);
        if (!t || !box) return null;
        const on = lit('tag:' + id);
        return (
          <span key={id} data-k={'tag:' + id} className="pointer-events-none absolute whitespace-nowrap rounded px-1 font-bold"
            style={{ ...labelStyle(t.x, t.y, on ? 20 : lay.tagFont), color: on ? 'var(--color-ink)' : 'var(--color-ink-muted)', background: on ? 'var(--color-hint)' : undefined,
              visibility: state.tags.has(id) ? 'visible' : 'hidden' }}>
            {tagText(box.pos)}
          </span>
        );
      })}

      {/* The fix under an odd box */}
      {lay.fix && scene.mode === 'odd' && (
        <span data-k="fix" className="pointer-events-none absolute whitespace-nowrap font-extrabold tabular-nums"
          style={{ ...labelStyle(lay.fix.x, lay.fix.y, Math.max(20, lay.labelFont)), color: 'var(--color-action)', visibility: state.fix ? 'visible' : 'hidden' }}>
          {state.fix?.text ?? ''}
        </span>
      )}

      {/* The jumps row (growing) */}
      {scene.chips.map((c) => {
        const spot = lay.chips[c.id];
        if (!spot) return null;
        return (
          <span key={c.id} data-k={'c:' + c.id} className="pointer-events-none absolute whitespace-nowrap rounded-full px-1.5 font-extrabold tabular-nums"
            style={{ ...labelStyle(spot.x, spot.y, lay.labelFont), color: 'var(--color-action)', background: lit('c:' + c.id) ? 'var(--color-hint)' : 'var(--color-action-soft)',
              border: '2px solid var(--color-action)', visibility: state.chips.has(c.id) ? 'visible' : 'hidden' }}>
            {c.text}
          </span>
        );
      })}
      {lay.chipsTick && scene.lines.map((l, i) => (!l.tokens && l.kind === 'check' ? (
        <span key={'ct' + i} data-k={'tick:' + i} aria-hidden="true" className="pointer-events-none absolute font-extrabold"
          style={{ ...labelStyle(lay.chipsTick!.x, lay.chipsTick!.y, 22), color: 'var(--color-success)', visibility: state.ticks.has(i) ? 'visible' : 'hidden' }}>
          ✓
        </span>
      ) : null))}

      {/* A miss-play's landing: the number that choice makes, which is not the next box */}
      {missShow && (() => {
        const s = missShow.show;
        const boxId = s.kind === 'ghostJump' ? s.next : s.tag;
        const spot = lay.boxes[boxId];
        if (!spot) return null;
        const text = s.kind === 'ghostJump' ? `${s.lands} ≠ ${boxById.get(s.next)?.text ?? ''}` : s.value;
        const above = spot.y - lay.boxFont * 1.3 - lay.labelFont;
        return (
          <span key={missShow.key} aria-hidden="true" className="pointer-events-none absolute whitespace-nowrap rounded-md border-2 border-dashed px-1.5 font-extrabold tabular-nums motion-safe:animate-fade-in"
            style={{ ...labelStyle(Math.min(lay.w - textW(text, lay.labelFont) / 2 - 8, Math.max(textW(text, lay.labelFont) / 2 + 8, spot.x + spot.w / 2)), Math.max(lay.labelFont, above), lay.labelFont),
              color: 'var(--color-retry)', borderColor: 'var(--color-retry)', background: 'var(--color-card)' }}>
            {text}
          </span>
        );
      })()}

      {/* Working rows: the latest that fit */}
      {rowLines.length > 0 && (
        <div aria-hidden="true" className="absolute left-3 right-3 border-t-2" style={{ top: lay.rowsTop - 5, borderColor: 'var(--color-line)' }} />
      )}
      {rowLines.map((l, i) => {
        const line = scene.lines[l];
        const shown = state.visible.get(l) ?? new Set<string>();
        const current = l === state.current && currentFrame !== undefined;
        return (
          <div key={l} className="absolute left-0 right-0 flex justify-center" style={{ top: lay.rowsTop + i * lay.rowH, height: lay.rowH }}>
            <div className="relative isolate flex items-center gap-[0.28em] whitespace-nowrap font-extrabold tabular-nums"
              style={{ fontSize: lay.rowFont, color: current ? 'var(--color-ink)' : 'var(--color-ink-muted)' }}>
              <span aria-hidden="true" className="pointer-events-none absolute -inset-x-2 inset-y-0.5 rounded-[6px] bg-hl-mint transition-opacity duration-300 motion-reduce:transition-none"
                style={{ opacity: current ? 1 : 0, zIndex: -1 }} />
              {(line.tokens ?? []).map((t) => (
                <span key={t.id} data-k={`L${l}:${t.id}`} className="inline-block"
                  style={{ visibility: shown.has(t.id) ? 'visible' : 'hidden', outline: lit(`L${l}:${t.id}`) ? '2px solid var(--color-hint)' : undefined, borderRadius: 4 }}>
                  {t.text}
                </span>
              ))}
              <span data-k={'row-ring:' + l} aria-hidden="true" className="pointer-events-none absolute -inset-x-4 -inset-y-0.5 rounded-[50%]"
                style={{ border: '3px solid var(--color-success)', visibility: state.ringRows.has(l) ? 'visible' : 'hidden' }} />
              <span data-k={'tick:' + l} aria-hidden="true" className="absolute -right-7 font-extrabold"
                style={{ color: 'var(--color-success)', visibility: state.ticks.has(l) ? 'visible' : 'hidden' }}>
                ✓
              </span>
            </div>
          </div>
        );
      })}
    </>
  );
}
