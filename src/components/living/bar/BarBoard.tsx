'use client';

/**
 * The bar-model board (Living Maths board 'bar'), option A: one tape with living parts.
 *
 * Every bar has its place and final size from the start (bars not reached yet are
 * invisible), so nothing ever shifts: a bar fades in, its cuts are drawn like a pen,
 * parts are shaded, values are written into parts and braces. A working note ("104 ÷ 8")
 * is built from copies of what it uses, held, then drops into the card, a brace or the
 * parts; the ledger under the bars keeps each finished sum, older lines faded. The check
 * ticks its ledger line. A part far bigger than the rest (the principal beside a few years of
 * interest, the gap of a long run) is drawn short with a break mark, so the small parts stay
 * wide enough to hold their values. Only transform and opacity are animated. With reduced motion
 * every move simply appears, and the move's working note stays in view.
 *
 * The geometry comes from src/lib/living/bar/board.ts, the same numbers the truth rules
 * check. Bars are drawn with the shared tape (src/components/living/tape/Tape.tsx).
 */

import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import gsap from 'gsap';
import Tape from '../tape/Tape';
import type { LivingBoardProps } from '../boardViews';
import type { TapeBar, TapeTone } from '@/lib/living/tape/layout';
import * as R from '@/lib/living/build/rational';
import { cursorsOf } from '@/lib/living/scene';
import { withUnit } from '@/lib/living/bar/arith';
import {
  BAR_H, BOARD_W, BRACE_H, LEDGER_ROW, NAME_W, barBoardAt, barLayout, braceLabelX, breakMarkX, drawnUnits, gapLabel,
  labelWidth, ledgerLines, type BarBoardState, type BarGeom, type BraceGeom,
} from '@/lib/living/bar/board';
import type { BarAsk, BarScene } from '@/lib/living/bar/types';

/** How long one move takes. */
const MOVE_S = 0.85;
/** How long a working note stays up before it drops into place. */
const HOLD_S = 1.4;
/** At most this many copies fly at once; the rest simply appear. */
const MAX_FLYERS = 8;

const NOTE_STYLE: Partial<CSSStyleDeclaration> = {
  position: 'absolute', left: '6px', top: '7px', whiteSpace: 'nowrap', fontSize: '15px', fontWeight: '800',
  lineHeight: '1.2', padding: '3px 9px', borderRadius: '10px', color: 'var(--color-action-dark)',
  background: 'color-mix(in srgb, var(--color-action) 10%, var(--color-card))',
  border: '1.5px solid color-mix(in srgb, var(--color-action) 35%, transparent)',
};

function tapeFor(scene: BarScene, barId: string, state: BarBoardState, geom: BarGeom | undefined): TapeBar {
  const bar = scene.bars.find((b) => b.id === barId);
  return {
    id: barId,
    name: bar?.name,
    parts: (bar?.parts ?? []).map((p) => ({
      id: p.id,
      units: drawnUnits(p),
      tone: (state.tones.get(p.id) ?? 'plain') as TapeTone,
      label: p.gap !== undefined
        ? (state.cut.has(barId) ? gapLabel(p, geom?.parts.find((g) => g.id === p.id)?.w ?? 0) : undefined)
        : state.partText.get(p.id),
    })),
  };
}

/**
 * The break mark across a part drawn shorter than its size: two slanted strokes through the
 * bar, the usual sign that a length is not to scale. Drawn once the bar is cut (when the part
 * becomes a part), beside the part's final label.
 */
function BreakMarks({ scene, barId, geom, cut }: { scene: BarScene; barId: string; geom: BarGeom | undefined; cut: boolean }) {
  const bar = scene.bars.find((b) => b.id === barId);
  if (!bar || !geom || !cut) return null;
  const end = barBoardAt(scene, { line: scene.lines.length - 1, frame: Number.MAX_SAFE_INTEGER });
  return (
    <>
      {bar.parts.map((p) => {
        const g = geom.parts.find((x) => x.id === p.id);
        if (!p.drawn || !g?.short) return null;
        const label = p.gap !== undefined ? gapLabel(p, g.w) : end.partText.get(p.id);
        const bx = breakMarkX(g.w, label);
        if (bx === null) return null;
        return (
          <svg
            key={p.id}
            data-break={p.id}
            aria-hidden="true"
            className="absolute overflow-visible"
            width={16}
            height={BAR_H + 10}
            style={{ left: g.x + bx - 8, top: -5 }}
          >
            {[3, 10].map((dx) => (
              <g key={dx}>
                <line x1={dx - 2} y1={BAR_H + 9} x2={dx + 4} y2={1} stroke="var(--color-card)" strokeWidth={6} strokeLinecap="round" />
                <line x1={dx - 2} y1={BAR_H + 9} x2={dx + 4} y2={1} stroke="var(--color-ink)" strokeWidth={2} strokeLinecap="round" />
              </g>
            ))}
          </svg>
        );
      })}
    </>
  );
}

/** A brace: the curly line and its label, under the bar (or over it). */
function Brace({ g, text, ringed }: { g: BraceGeom; text: string | undefined; ringed: boolean }) {
  const over = g.place === 'above';
  const label = text ?? '?';
  const lx = braceLabelX(g, label) - g.x;
  const lw = labelWidth(label);
  const w = Math.max(g.w, 4);
  const path = `M1 1 Q1 6 ${w / 4} 6 L${w / 2 - 4} 6 Q${w / 2} 6 ${w / 2} 11 Q${w / 2} 6 ${w / 2 + 4} 6 L${(3 * w) / 4} 6 Q${w - 1} 6 ${w - 1} 1`;
  return (
    <div
      data-brace={g.id}
      className="absolute"
      style={{ left: g.x, top: g.y, width: w, height: BRACE_H, visibility: text === undefined ? 'hidden' : 'visible' }}
    >
      <svg
        width={w}
        height={12}
        viewBox={`0 0 ${w} 12`}
        aria-hidden="true"
        className="absolute left-0"
        style={{ top: over ? BRACE_H - 13 : 1, transform: over ? 'scaleY(-1)' : undefined }}
      >
        <path d={path} fill="none" stroke="var(--color-ink)" strokeWidth={2} strokeLinecap="round" />
      </svg>
      <div
        data-brace-label={g.id}
        className="absolute text-center text-[13px] font-extrabold leading-none whitespace-nowrap"
        style={{ left: lx, width: lw, top: over ? 2 : 15, color: label === '?' ? 'var(--color-ink-muted)' : 'var(--color-ink)' }}
      >
        {label}
      </div>
      {ringed && (
        <svg
          data-ring={g.id}
          aria-hidden="true"
          className="absolute overflow-visible"
          style={{ left: lx - 7, top: (over ? 2 : 15) - 5, width: lw + 14, height: 23 }}
        >
          <rect
            x={1.5}
            y={1.5}
            width={lw + 11}
            height={20}
            rx={10}
            fill="none"
            stroke="var(--color-success)"
            strokeWidth={3}
            pathLength={1}
            style={{ strokeDasharray: 1 }}
          />
        </svg>
      )}
    </div>
  );
}

export default function BarBoard({ scene, cursor, cursorKey, animate, reducedMotion, miss }: LivingBoardProps<BarScene>) {
  const stageRef = useRef<HTMLDivElement>(null);
  const boardRef = useRef<HTMLDivElement>(null);
  const overlayRef = useRef<HTMLDivElement>(null);
  const prevRef = useRef<BarBoardState | null>(null);
  const lastKeyRef = useRef<number | null>(null);
  const [scale, setScale] = useState(1);

  const layout = useMemo(() => barLayout(scene), [scene]);
  const ledger = useMemo(() => ledgerLines(scene), [scene]);
  const state = useMemo(() => barBoardAt(scene, cursor), [scene, cursor]);
  const all = useMemo(() => cursorsOf(scene), [scene]);

  // ── Fit the board's width to the screen ───────────────────────────────────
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
    const board = boardRef.current;
    const overlay = overlayRef.current;
    if (!board || !overlay) return;
    const q = <T extends Element>(sel: string) => board.querySelector<T>(sel);
    const qa = (sel: string) => Array.from(board.querySelectorAll<HTMLElement>(sel));
    const frame = state.frame;
    const first = all.length > 0 && all[0].line === cursor.line && all[0].frame === cursor.frame;
    const prev = prevRef.current ?? (first ? barBoardAt(scene, { line: 0, frame: -1 }) : null);
    const fresh = lastKeyRef.current !== cursorKey;
    lastKeyRef.current = cursorKey;
    const forward = animate && fresh && prev !== null && !reducedMotion && frame !== undefined;
    const tweens: gsap.core.Animation[] = [];
    const track = <T extends gsap.core.Animation>(t: T) => { tweens.push(t); return t; };

    overlay.innerHTML = '';
    // Cuts show only on bars that have been cut; rings are drawn.
    for (const bar of scene.bars) {
      const cuts = qa(`[data-tape="${bar.id}"] [data-cut]`);
      gsap.set(cuts, { opacity: state.cut.has(bar.id) ? 1 : 0, scaleY: 1, transformOrigin: '50% 0%' });
    }
    qa('[data-ring] rect').forEach((r) => gsap.set(r, { strokeDashoffset: 0 }));

    const placeNote = (text: string): HTMLElement => {
      const el = document.createElement('div');
      el.textContent = text;
      el.setAttribute('aria-hidden', 'true');
      Object.assign(el.style, NOTE_STYLE);
      overlay.appendChild(el);
      return el;
    };

    if (!forward) {
      // The board as it stands. With reduced motion, keep this move's working in view.
      if (reducedMotion && frame?.note) placeNote(frame.note.text);
      prevRef.current = state;
      return () => tweens.forEach((t) => t.kill());
    }
    const f = frame;
    const before = prev;

    const boxOf = (el: Element) => {
      const o = board.getBoundingClientRect();
      const r = el.getBoundingClientRect();
      return { x: (r.left - o.left) / scale, y: (r.top - o.top) / scale, w: r.width / scale, h: r.height / scale };
    };
    const refEl = (ref: string): HTMLElement | null => {
      if (ref === 'card') return q<HTMLElement>('[data-card]');
      if (ref.startsWith('part:')) return q<HTMLElement>(`[data-part="${ref.slice(5)}"]`);
      if (ref.startsWith('brace:')) return q<HTMLElement>(`[data-brace-label="${ref.slice(6)}"]`);
      return null;
    };
    const ghost = (el: HTMLElement, text?: string): HTMLElement => {
      const b = boxOf(el);
      const g = document.createElement('div');
      g.textContent = text ?? el.textContent ?? '';
      Object.assign(g.style, {
        position: 'absolute', left: b.x + 'px', top: b.y + 'px', width: b.w + 'px', height: b.h + 'px',
        display: 'flex', alignItems: 'center', justifyContent: 'center', whiteSpace: 'nowrap',
        fontSize: '13px', fontWeight: '800', color: 'var(--color-action-dark)',
      } as Partial<CSSStyleDeclaration>);
      overlay.appendChild(g);
      return g;
    };
    const fly = (from: HTMLElement, to: HTMLElement, delay: number, text?: string) => {
      const g = ghost(from, text);
      const a = boxOf(g);
      const b = boxOf(to);
      track(gsap.to(g, {
        x: b.x + b.w / 2 - (a.x + a.w / 2), y: b.y + b.h / 2 - (a.y + a.h / 2),
        scale: 0.8, opacity: 0, duration: MOVE_S * 0.75, delay, ease: 'power2.inOut', onComplete: () => g.remove(),
      }));
    };
    const appear = (el: Element | null, delay: number) => {
      if (!el) return;
      track(gsap.fromTo(el, { opacity: 0, scale: 0.6 }, { opacity: 1, scale: 1, duration: MOVE_S * 0.5, delay, ease: 'back.out(2)' }));
    };

    let t = 0;
    // 1. Bars appear, then their cuts are drawn.
    for (const id of f.show ?? []) {
      if (before.shown.has(id)) continue;
      const el = q(`[data-bar="${id}"]`);
      if (el) track(gsap.fromTo(el, { opacity: 0, x: -14 }, { opacity: 1, x: 0, duration: 0.5, ease: 'power2.out' }));
      t = 0.4;
    }
    for (const id of f.cut ?? []) {
      const cuts = qa(`[data-tape="${id}"] [data-cut]`);
      track(gsap.fromTo(cuts, { scaleY: 0, opacity: 1 }, { scaleY: 1, duration: 0.35, delay: t, stagger: Math.min(0.06, 0.6 / Math.max(1, cuts.length)), ease: 'power1.inOut' }));
      // A part drawn short gets its break mark as the cuts finish.
      const marks = qa(`[data-bar="${id}"] [data-break]`);
      if (marks.length > 0) track(gsap.fromTo(marks, { opacity: 0 }, { opacity: 1, duration: 0.3, delay: t + 0.35 }));
      t += 0.5;
    }
    // 2. Shading.
    for (const sh of f.shade ?? []) {
      const els = sh.parts.map((id) => q(`[data-part="${id}"]`)).filter((e): e is HTMLElement => !!e);
      track(gsap.fromTo(els, { opacity: 0.35 }, { opacity: 1, duration: 0.5, delay: t, stagger: 0.05 }));
      t += 0.4;
    }
    // 3. Values: a working note built and dropped in, or copies flying from what they come from.
    const targets: HTMLElement[] = [];
    for (const w of f.write ?? []) {
      const el = refEl(w.at);
      if (el && !(w.at.startsWith('brace:') && before.braceText.get(w.at.slice(6)) === w.text)) targets.push(el);
    }
    const cardEl = q<HTMLElement>('[data-card]');
    const cardChanged = !!f.card && before.card !== f.card.text;
    targets.forEach((el) => gsap.set(el, { opacity: 0 }));
    if (cardChanged && cardEl) gsap.set(cardEl, { opacity: 0 });
    let landed = t;
    if (f.note) {
      const note = placeNote(f.note.text);
      const sources = (f.note.from ?? []).map(refEl).filter((e): e is HTMLElement => !!e);
      sources.forEach((s) => fly(s, note, t));
      track(gsap.fromTo(note, { opacity: 0, scale: 0.6 }, { opacity: 1, scale: 1, duration: MOVE_S * 0.5, delay: t + (sources.length ? MOVE_S * 0.55 : 0), ease: 'back.out(1.8)' }));
      const drop = t + (sources.length ? MOVE_S * 0.55 : 0) + HOLD_S;
      const into = [...(cardChanged && cardEl ? [cardEl] : []), ...targets].slice(0, MAX_FLYERS);
      into.forEach((el) => fly(note, el, drop, f.note?.text));
      track(gsap.to(note, { opacity: 0, duration: 0.3, delay: drop, onComplete: () => note.remove() }));
      landed = drop + MOVE_S * 0.6;
      if (cardChanged) appear(cardEl, landed);
      targets.forEach((el) => appear(el, landed));
    } else {
      if (cardChanged && cardEl) {
        const from = (f.card?.from ?? []).map(refEl).find((e): e is HTMLElement => !!e);
        if (from) fly(from, cardEl, t);
        appear(cardEl, t + (from ? MOVE_S * 0.6 : 0));
      }
      let flyers = 0;
      (f.write ?? []).forEach((w, i) => {
        const el = refEl(w.at);
        if (!el || !targets.includes(el)) return;
        const from = (w.from ?? []).map(refEl).find((e): e is HTMLElement => !!e);
        const delay = t + Math.min(i, MAX_FLYERS) * 0.06;
        if (from && flyers < MAX_FLYERS) {
          flyers++;
          fly(from, el, delay, w.text);
          appear(el, delay + MOVE_S * 0.6);
        } else appear(el, delay);
      });
      landed = t + ((f.write ?? []).length > 0 || cardChanged ? MOVE_S * 0.8 : 0);
    }
    // 4. The ledger line, the ring and the tick.
    if (f.ledger) {
      const el = q(`[data-ledger="${state.ledger.length - 1}"]`);
      if (el) track(gsap.fromTo(el, { opacity: 0, y: -6 }, { opacity: 1, y: 0, duration: 0.4, delay: landed }));
    }
    if (f.ring) {
      const r = q(`[data-ring="${f.ring}"] rect`);
      if (r) track(gsap.fromTo(r, { strokeDashoffset: 1 }, { strokeDashoffset: 0, duration: 0.9, delay: landed + 0.2, ease: 'power2.inOut' }));
    }
    if (f.tick) appear(q('[data-tick]'), landed + 0.3);

    prevRef.current = state;
    return () => tweens.forEach((tw) => tw.progress(1).kill());
    // One run per move; the board state is derived from the cursor.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cursorKey, scale]);

  // ── A one-sided choice: what it would make a brace say ────────────────────
  const lop = (() => {
    if (!miss) return null;
    const one = (miss.ask as BarAsk).lopsided?.[miss.choice];
    if (!one) return null;
    const br = scene.braces.find((b) => b.id === one.brace);
    const bar = br && scene.bars.find((b) => b.id === br.bar);
    const g = layout.braces.find((x) => x.id === one.brace);
    if (!br || !bar || !g) return null;
    const units = br.parts.reduce((s, id) => R.add(s, bar.parts.find((p) => p.id === id)?.units ?? R.ZERO), R.ZERO);
    const broken = withUnit(R.mul(units, one.perUnit), scene.unit);
    const truth = state.braceText.get(one.brace);
    if (!broken || !truth) return null;
    return { g, text: `${broken} ≠ ${truth}`, key: miss.key };
  })();

  const colW = BOARD_W / layout.ledgerCols;
  return (
    <div ref={stageRef} className="relative w-full overflow-hidden" style={{ height: layout.height * scale }}>
      <div
        ref={boardRef}
        className="relative mx-auto font-sans text-ink"
        style={{ width: BOARD_W, height: layout.height, transform: `scale(${scale})`, transformOrigin: 'top left' }}
        role="img"
        aria-label={scene.title}
      >
        <div
          data-card=""
          className="absolute right-[6px] top-[6px] rounded-[10px] border-2 border-ink bg-card px-[10px] py-[3px] text-[15px] font-extrabold leading-[1.25] whitespace-nowrap"
          style={{ visibility: state.card ? 'visible' : 'hidden' }}
        >
          {state.card ?? ''}
        </div>

        {scene.bars.map((bar) => {
          const g = layout.bars.find((x) => x.id === bar.id);
          return (
            <div
              key={bar.id}
              data-bar={bar.id}
              className="absolute left-0"
              style={{ top: g?.y ?? 0, visibility: state.shown.has(bar.id) ? 'visible' : 'hidden' }}
            >
              <Tape bar={tapeFor(scene, bar.id, state, g)} pxPerUnit={layout.pxPerUnit} nameWidth={NAME_W} />
              <BreakMarks scene={scene} barId={bar.id} geom={g} cut={state.cut.has(bar.id)} />
            </div>
          );
        })}

        {layout.braces.map((g) => (
          <Brace key={g.id} g={g} text={state.braceText.get(g.id)} ringed={state.rings.has(g.id)} />
        ))}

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

        {lop && (
          <div
            key={lop.key}
            className="absolute animate-fade-in rounded-[8px] px-[6px] py-[2px] text-[13px] font-extrabold whitespace-nowrap"
            style={{
              left: Math.max(0, Math.min(BOARD_W - labelWidth(lop.text) - 12, lop.g.x + lop.g.w / 2 - labelWidth(lop.text) / 2 - 6)),
              top: lop.g.place === 'above' ? lop.g.y - 2 : lop.g.y + 11,
              color: 'var(--color-retry)',
              background: 'var(--color-retry-soft)',
            }}
          >
            {lop.text}
          </div>
        )}

        <div ref={overlayRef} className="pointer-events-none absolute inset-0" />
      </div>
    </div>
  );
}
