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
 *
 * On the lesson stage (a wide board box, src/components/living/tape/room.ts) the board draws
 * its stage layout (./stageLayout.ts): the picture enlarged as a whole with CSS zoom, its bars
 * drawn longer to use the width, and the working (card, note, ledger) in the board type steps in
 * a band under the picture or a column beside it. Flying copies are measured against the
 * board's own root at the start of each move, so they land right at any size. Anywhere else
 * (phone, practice sheet, developer gallery) the board is drawn exactly as before.
 */

import { useLayoutEffect, useMemo, useRef, useState, type RefObject } from 'react';
import gsap from 'gsap';
import Tape from '../tape/Tape';
import { ledgerBlock, useStageRoom } from '../tape/room';
import type { LivingBoardProps } from '../boardViews';
import { PAD, barStageLayout, type BarStageLayout, type WorkType } from './stageLayout';
import { barPhoneLayout, flyerBox, noteSlotBasis, type BarPhone } from './phoneLayout';
import type { TapeBar, TapeTone } from '@/lib/living/tape/layout';
import * as R from '@/lib/living/build/rational';
import { cursorsOf } from '@/lib/living/scene';
import { withUnit } from '@/lib/living/bar/arith';
import {
  BAR_H, BOARD_W, BRACE_H, NAME_W, barBoardAt, namePxOf, barLayout, braceLabelX, braceLabelXIn, breakMarkX, breakMarkXIn,
  drawnUnits, fitsPartIn, gapLabel, gapLabelIn, labelWidth, labelWidthIn, ledgerLines, tagSpots, textPx, typeOf,
  type BarBoardState, type BarGeom, type BarLayout, type BarType, type BraceGeom,
} from '@/lib/living/bar/board';
import type { BarAsk, BarScene } from '@/lib/living/bar/types';

/** How long one move takes. */
const MOVE_S = 0.85;
/** How long a working note stays up before it drops into place. */
const HOLD_S = 1.4;
/** At most this many copies fly at once; the rest simply appear. */
const MAX_FLYERS = 8;

/** On a phone: the working (card, note, ladder) under the picture, at text-heading (22px). */
const PHONE_WORK: WorkType = { px: 22, cls: 'text-heading' };

/** What the working band needs to know of a layout (the stage's, or the phone's). */
interface WorkLayout {
  mode: 'band' | 'side';
  work: { x: number; y: number; w: number };
  ledgerType: WorkType;
  cardType: WorkType;
  noteType: WorkType;
  cols: number;
  spans: Set<number>;
}

/** Large type (the newer scenes): every number at least 20px on a phone. Absent: the first board's type. */
function largeOf(scene: BarScene): BarType | undefined {
  return scene.large || scene.scales ? typeOf(scene) : undefined;
}

function tapeFor(scene: BarScene, barId: string, state: BarBoardState, geom: BarGeom | undefined, t?: BarType): TapeBar {
  const bar = scene.bars.find((b) => b.id === barId);
  return {
    id: barId,
    name: bar?.name,
    parts: (bar?.parts ?? []).map((p) => ({
      id: p.id,
      units: drawnUnits(p),
      tone: (state.tones.get(p.id) ?? 'plain') as TapeTone,
      label: p.gap !== undefined
        ? (state.cut.has(barId) ? (t ? gapLabelIn(p, geom?.parts.find((g) => g.id === p.id)?.w ?? 0, t) : gapLabel(p, geom?.parts.find((g) => g.id === p.id)?.w ?? 0)) : undefined)
        : state.partText.get(p.id) ?? (t && p.name !== undefined && state.cut.has(barId) && fitsPartIn(p.name, geom?.parts.find((g) => g.id === p.id)?.w ?? 0, t) ? p.name : undefined),
    })),
  };
}

/**
 * The break mark across a part drawn shorter than its size: two slanted strokes through the
 * bar, the usual sign that a length is not to scale. Drawn once the bar is cut (when the part
 * becomes a part), beside the part's final label.
 */
function BreakMarks({ scene, barId, geom, cut, t }: { scene: BarScene; barId: string; geom: BarGeom | undefined; cut: boolean; t?: BarType }) {
  const bar = scene.bars.find((b) => b.id === barId);
  if (!bar || !geom || !cut) return null;
  const end = barBoardAt(scene, { line: scene.lines.length - 1, frame: Number.MAX_SAFE_INTEGER });
  return (
    <>
      {bar.parts.map((p) => {
        const g = geom.parts.find((x) => x.id === p.id);
        if (!p.drawn || !g?.short) return null;
        const label = p.gap !== undefined ? (t ? gapLabelIn(p, g.w, t) : gapLabel(p, g.w)) : end.partText.get(p.id);
        const bx = t ? breakMarkXIn(g.w, label, t) : breakMarkX(g.w, label);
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

/**
 * A brace: the curly line and its label, under the bar (or over it). `boardW`: the width the
 * label is kept inside (the phone board's, or the stage picture's). `stroke`: the line's width.
 * `fresh`: written by this move (the stage marks it with the mint highlighter).
 */
function Brace({ g, text, ringed, boardW = BOARD_W, stroke = 2, fresh = false, t }: {
  g: BraceGeom; text: string | undefined; ringed: boolean; boardW?: number; stroke?: number; fresh?: boolean; t?: BarType;
}) {
  const over = g.place === 'above';
  const label = text ?? '?';
  const lx = (t ? braceLabelXIn(g, label, t, boardW) : boardW === BOARD_W ? braceLabelX(g, label) : Math.max(0, Math.min(boardW - labelWidth(label), g.x + g.w / 2 - labelWidth(label) / 2))) - g.x;
  const lw = t ? labelWidthIn(label, t) : labelWidth(label);
  // Large type: a taller brace row and a 20px label.
  const ly = over ? 2 : t ? 14 : 15;
  const lh = t ? t.label + 2 : 13;
  const w = Math.max(g.w, 4);
  const path = `M1 1 Q1 6 ${w / 4} 6 L${w / 2 - 4} 6 Q${w / 2} 6 ${w / 2} 11 Q${w / 2} 6 ${w / 2 + 4} 6 L${(3 * w) / 4} 6 Q${w - 1} 6 ${w - 1} 1`;
  return (
    <div
      data-brace={g.id}
      className="absolute"
      style={{ left: g.x, top: g.y, width: w, height: t ? t.braceH : BRACE_H, visibility: text === undefined ? 'hidden' : 'visible' }}
    >
      <svg
        width={w}
        height={12}
        viewBox={`0 0 ${w} 12`}
        aria-hidden="true"
        className="absolute left-0"
        style={{ top: over ? (t ? t.braceH : BRACE_H) - 13 : 1, transform: over ? 'scaleY(-1)' : undefined }}
      >
        <path d={path} fill="none" stroke="var(--color-ink)" strokeWidth={stroke} strokeLinecap="round" />
      </svg>
      <div
        data-brace-label={g.id}
        className="absolute text-center text-[13px] font-extrabold leading-none whitespace-nowrap"
        style={{ left: lx, width: lw, top: ly, color: label === '?' ? 'var(--color-ink-muted)' : 'var(--color-ink)', ...(t ? { fontSize: t.label } : {}) }}
      >
        {fresh ? <span className="hlw mint">{label}</span> : label}
      </div>
      {ringed && (
        <svg
          data-ring={g.id}
          aria-hidden="true"
          className="absolute overflow-visible"
          style={{ left: lx - 7, top: ly - 5, width: lw + 14, height: lh + 10 }}
        >
          <rect
            x={1.5}
            y={1.5}
            width={lw + 11}
            height={lh + 7}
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

export default function BarBoard({ scene, cursor, cursorKey, animate, reducedMotion, miss, size }: LivingBoardProps<BarScene>) {
  const stageRef = useRef<HTMLDivElement>(null);
  const boardRef = useRef<HTMLDivElement>(null);
  const overlayRef = useRef<HTMLDivElement>(null);
  const noteSlotRef = useRef<HTMLDivElement>(null);
  const prevRef = useRef<BarBoardState | null>(null);
  const lastKeyRef = useRef<number | null>(null);
  const [boxW, setBoxW] = useState(0);

  const layout = useMemo(() => barLayout(scene), [scene]);
  const T = useMemo(() => largeOf(scene), [scene]);
  const ledger = useMemo(() => ledgerLines(scene), [scene]);
  const state = useMemo(() => barBoardAt(scene, cursor), [scene, cursor]);
  const all = useMemo(() => cursorsOf(scene), [scene]);

  // ── The room: the stage layout on a wide lesson stage, the phone board elsewhere ──
  const room = useStageRoom(stageRef, size);
  const st: BarStageLayout | null = useMemo(() => (room ? barStageLayout(scene, layout, ledger, room) : null), [scene, layout, ledger, room]);
  // On a phone: names over the bars, the bars the whole width, every word at reading size.
  const phoneW = boxW > 0 ? boxW : BOARD_W;
  const ph: BarPhone | null = useMemo(() => (room ? null : barPhoneLayout(scene, phoneW)), [room, scene, phoneW]);
  const phoneWork: WorkLayout = useMemo(() => {
    const { cols, spans } = ledgerBlock(ledger, PHONE_WORK.px, phoneW);
    return { mode: 'band', work: { x: 0, y: 0, w: phoneW }, ledgerType: PHONE_WORK, cardType: PHONE_WORK, noteType: PHONE_WORK, cols, spans };
  }, [ledger, phoneW]);
  const stKey = st ? `${st.mode}:${st.k}:${st.sx}:${st.pic.x}:${st.pic.y}:${room?.w}` : room === undefined ? 'unmeasured' : `phone:${phoneW}`;

  // ── The board's width (the phone layout uses it all) ──────────────────────
  useLayoutEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    const fit = () => setBoxW(stage.clientWidth);
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(stage);
    return () => ro.disconnect();
  }, []);

  // ── Moves ─────────────────────────────────────────────────────────────────
  useLayoutEffect(() => {
    // Not measured yet: the layout is about to change, so the move waits for it.
    if (room === undefined) return;
    const host = st ? stageRef.current : boardRef.current;
    const overlay = overlayRef.current;
    if (!host || !overlay) return;
    const div = 1;
    const q = <T extends Element>(sel: string) => host.querySelector<T>(sel);
    const qa = (sel: string) => Array.from(host.querySelectorAll<HTMLElement>(sel));
    const frame = state.frame;
    const first = all.length > 0 && all[0].line === cursor.line && all[0].frame === cursor.frame;
    const prev = prevRef.current ?? (first ? barBoardAt(scene, { line: 0, frame: -1 }) : null);
    const fresh = lastKeyRef.current !== cursorKey;
    lastKeyRef.current = cursorKey;
    const forward = animate && fresh && prev !== null && !reducedMotion && frame !== undefined;
    const tweens: gsap.core.Animation[] = [];
    const track = <T extends gsap.core.Animation>(t: T) => { tweens.push(t); return t; };

    overlay.innerHTML = '';
    if (noteSlotRef.current) noteSlotRef.current.innerHTML = '';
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
      const slot = noteSlotRef.current;
      // The note is written in the working, in the board type (the stage's, or 22px on a phone).
      el.className = `${(st ?? phoneWork).noteType.cls} inline-block font-extrabold leading-tight rounded-control px-3 py-1`;
      Object.assign(el.style, {
        color: 'var(--color-action-dark)', maxWidth: '100%', overflowWrap: 'anywhere',
        background: 'color-mix(in srgb, var(--color-action) 10%, var(--color-card))',
        border: '2px solid color-mix(in srgb, var(--color-action) 45%, transparent)',
      } as Partial<CSSStyleDeclaration>);
      (slot ?? overlay).appendChild(el);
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
      const o = host.getBoundingClientRect();
      const r = el.getBoundingClientRect();
      return { x: (r.left - o.left) / div, y: (r.top - o.top) / div, w: r.width / div, h: r.height / div };
    };
    const refEl = (ref: string): HTMLElement | null => {
      if (ref === 'card') return q<HTMLElement>('[data-card]');
      if (ref.startsWith('part:')) return q<HTMLElement>(`[data-part="${ref.slice(5)}"]`);
      if (ref.startsWith('brace:')) return q<HTMLElement>(`[data-brace-label="${ref.slice(6)}"]`);
      if (ref.startsWith('chip:')) return q<HTMLElement>(`[data-chip="${ref.slice(5)}"]`);
      return null;
    };
    const hostW = host.clientWidth / div;
    const ghost = (el: HTMLElement, text?: string): HTMLElement => {
      const b = boxOf(el);
      const g = document.createElement('div');
      g.textContent = text ?? el.textContent ?? '';
      Object.assign(g.style, {
        position: 'absolute', left: '0px', top: b.y + 'px', height: b.h + 'px',
        display: 'flex', alignItems: 'center', justifyContent: 'center', whiteSpace: 'nowrap',
        fontSize: st ? Math.round((T ? T.label : 13) * st.k) + 'px' : (ph ? ph.t.label : 20) + 'px', fontWeight: '800', color: 'var(--color-action-dark)',
      } as Partial<CSSStyleDeclaration>);
      overlay.appendChild(g);
      // Measured at its words' own width first. A copy is at least as wide as its words and stays on
      // the board (a value written in a narrow part, or a note wrapped in its slot, would otherwise
      // spill its copy past the edge).
      const fit = flyerBox(b, g.offsetWidth, hostW);
      Object.assign(g.style, { left: fit.x + 'px', width: fit.w + 'px' } as Partial<CSSStyleDeclaration>);
      return g;
    };
    const fly = (from: HTMLElement, to: HTMLElement, delay: number, text?: string) => {
      const g = ghost(from, text);
      const a = boxOf(g);
      const b = boxOf(to);
      // It lands centred on the target, still inside the board.
      const land = flyerBox({ x: b.x + (b.w - a.w) / 2, w: a.w }, a.w, hostW);
      track(gsap.to(g, {
        x: land.x - a.x, y: b.y + b.h / 2 - (a.y + a.h / 2),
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
    // A chip written by this move, and earn tags shown by it, arrive like a value.
    if (f.chip && before.chipText.get(f.chip.id) !== f.chip.text) {
      const el = q<HTMLElement>(`[data-chip="${f.chip.id}"]`);
      if (el) targets.push(el);
    }
    for (const id of f.tags ?? []) qa(`[data-tags="${id}"]`).forEach((el) => targets.push(el));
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
    // One run per move (and again, still, when the layout changes); the board state is derived from the cursor.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cursorKey, stKey]);

  // ── A one-sided choice: what it would make a brace say ────────────────────
  const lop = (() => {
    if (!miss) return null;
    const one = (miss.ask as BarAsk).lopsided?.[miss.choice];
    if (!one) return null;
    const br = scene.braces.find((b) => b.id === one.brace);
    const bar = br && scene.bars.find((b) => b.id === br.bar);
    const g = (st ? st.braces : ph ? ph.braces : layout.braces).find((x) => x.id === one.brace);
    if (!br || !bar || !g) return null;
    const units = br.parts.reduce((s, id) => R.add(s, bar.parts.find((p) => p.id === id)?.units ?? R.ZERO), R.ZERO);
    const broken = withUnit(R.mul(units, one.perUnit), scene.unit);
    const truth = state.braceText.get(one.brace);
    if (!broken || !truth) return null;
    return { g, text: `${broken} ≠ ${truth}`, key: miss.key };
  })();

  // One root in both layouts, so the measuring above keeps watching the same element.
  return (
    <div
      ref={stageRef}
      data-board-fit="stage"
      data-board-layout={st ? st.mode : undefined}
      className={st ? 'relative w-full overflow-hidden bg-paper font-sans text-ink' : 'relative w-full font-sans text-ink'}
      style={st ? { height: st.height } : undefined}
      role={st ? 'img' : undefined}
      aria-label={st ? stepLabel(scene, state, T) : undefined}
    >
      {st ? <StageBoard st={st} scene={scene} state={state} ledger={ledger} lop={lop} refs={{ overlayRef, noteSlotRef }} /> : ph && (
      <div ref={boardRef} className="relative pb-2" role="img" aria-label={stepLabel(scene, state, T)}>
        <PhonePicture ph={ph} scene={scene} state={state} lop={lop} />
        <div className="mt-1">
          <Working w={phoneWork} scene={scene} state={state} ledger={ledger} noteSlotRef={noteSlotRef} flow />
        </div>
        <div ref={overlayRef} className="pointer-events-none absolute inset-0" />
      </div>
      )}
    </div>
  );
}

/**
 * The picture on a phone (./phoneLayout.ts): each bar's name on its own row over the bar, the
 * bars the whole width, braces, tags and chips in large type.
 */
function PhonePicture({ ph, scene, state, lop }: { ph: BarPhone; scene: BarScene; state: BarBoardState; lop: Lop | null }) {
  const t = ph.t;
  return (
    <div className="relative" style={{ width: ph.W, height: ph.height }}>
      {scene.bars.map((bar) => {
        const g = ph.bars.find((x) => x.id === bar.id);
        const shown = state.shown.has(bar.id);
        return (
          <div key={bar.id}>
            <div
              aria-hidden="true"
              className="absolute font-extrabold leading-none whitespace-nowrap"
              style={{ left: ph.x0, top: (ph.nameY.get(bar.id) ?? 0) + 4, fontSize: ph.namePx, visibility: shown ? 'visible' : 'hidden', color: 'var(--color-ink)' }}
            >
              {bar.name}
            </div>
            <div data-bar={bar.id} className="absolute left-0" style={{ top: g?.y ?? 0, visibility: shown ? 'visible' : 'hidden' }}>
              <div style={{ marginLeft: ph.x0 - 2 }}>
                <Tape bar={tapeFor(scene, bar.id, state, g, t)} pxPerUnit={g?.pxPerUnit ?? 0} labelPx={ph.labelPx.get(bar.id) ?? t.label} />
              </div>
              <BreakMarks scene={scene} barId={bar.id} geom={g} cut={state.cut.has(bar.id)} t={t} />
            </div>
          </div>
        );
      })}
      {ph.braces.map((g) => (
        <Brace key={g.id} g={g} text={state.braceText.get(g.id)} ringed={state.rings.has(g.id)} boardW={ph.W} t={t} />
      ))}
      <GroupedExtras scene={scene} layout={ph.layout} state={state} t={t} boardW={ph.W} top={0} />
      {lop && <LopLabel key={lop.key} lop={lop} boardW={ph.W} top={0} px={t.label} />}
    </div>
  );
}

/**
 * What the board shows at this step, in words, for a screen reader: the newer scenes add the
 * step's own sentence and its sum to the title. The first scenes keep their title.
 */
function stepLabel(scene: BarScene, state: BarBoardState, t: BarType | undefined): string {
  if (!t) return scene.title;
  const f = state.frame;
  return [scene.title, f?.say, f?.ledger].filter((x): x is string => !!x).join('. ');
}

/**
 * The newer scenes' extras (large type, scale groups): the rule between scale groups, the earn
 * tags over the hundreds ("+₹4"), and the chips ("80 hundreds", "5 years") with their ring.
 * Positions come from the layout the truth rules check; `top` shifts them on the stage picture.
 */
function GroupedExtras({ scene, layout, state, t, boardW, top }: {
  scene: BarScene; layout: BarLayout; state: BarBoardState; t: BarType; boardW: number; top: number;
}) {
  return (
    <>
      {(layout.rules ?? []).map((y, i) => (
        <div
          key={'rule' + i}
          aria-hidden="true"
          className="absolute border-t-2 border-dashed border-line"
          style={{ left: 6, width: boardW - 12, top: y - top }}
        />
      ))}
      {scene.bars.map((bar) => {
        const g = layout.bars.find((x) => x.id === bar.id);
        if (!bar.tags || g?.tagsY === undefined || !state.tagged.has(bar.id)) return null;
        return tagSpots(scene, layout, bar.id, boardW).map((sp) => (
          <div
            key={bar.id + sp.part}
            data-tags={bar.id}
            className="absolute text-center font-extrabold leading-none whitespace-nowrap"
            style={{ left: sp.x, width: sp.w, top: (g.tagsY as number) - top + 2, fontSize: t.label, color: 'var(--color-action-dark)' }}
          >
            {bar.tags?.text}
          </div>
        ));
      })}
      {(layout.chips ?? []).map((c) => {
        const text = state.chipText.get(c.id);
        const ringed = state.rings.has('chip:' + c.id);
        return (
          <div
            key={c.id}
            className="absolute"
            style={{ left: c.x, top: c.y - top + 4, width: c.w, height: t.chipH - 8, visibility: text === undefined ? 'hidden' : 'visible' }}
          >
            <div
              data-chip={c.id}
              className="flex h-full items-center justify-center rounded-full border-2 border-ink bg-soft font-extrabold leading-none whitespace-nowrap"
              style={{ fontSize: t.label }}
            >
              {text ?? ''}
            </div>
            {ringed && (
              <svg data-ring={'chip:' + c.id} aria-hidden="true" className="absolute overflow-visible" style={{ left: -5, top: -5, width: c.w + 10, height: t.chipH + 2 }}>
                <rect
                  x={1.5}
                  y={1.5}
                  width={c.w + 7}
                  height={t.chipH - 1}
                  rx={(t.chipH - 1) / 2}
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
      })}
    </>
  );
}

type Lop = { g: BraceGeom; text: string; key: number };

/** What a one-sided choice would make a brace say ("166.4 ≠ 104"), on the brace's label row. */
function LopLabel({ lop, boardW, top, px }: { lop: Lop; boardW: number; top: number; px?: number }) {
  // `px`: drawn in that type (the phone picture's large type); else the first board's 13px.
  const w = px ? textPx(lop.text, px) + 6 : labelWidth(lop.text);
  return (
    <div
      className="absolute animate-fade-in rounded-[8px] px-[6px] py-[2px] text-[13px] font-extrabold whitespace-nowrap"
      style={{
        left: Math.max(0, Math.min(boardW - w - 12, lop.g.x + lop.g.w / 2 - w / 2 - 6)),
        top: (lop.g.place === 'above' ? lop.g.y - 2 : lop.g.y + 11) - top,
        color: 'var(--color-retry)',
        background: 'var(--color-retry-soft)',
        ...(px ? { fontSize: px } : {}),
      }}
    >
      {lop.text}
    </div>
  );
}

interface StageBoardProps {
  st: BarStageLayout;
  scene: BarScene;
  state: BarBoardState;
  ledger: string[];
  lop: Lop | null;
  refs: {
    overlayRef: RefObject<HTMLDivElement>;
    noteSlotRef: RefObject<HTMLDivElement>;
  };
}

/**
 * The board on the lesson stage: the picture (the phone board's bars and braces, enlarged as
 * a whole) and the working beside it or under it, on graph paper. Same data attributes as the
 * phone board, so the moves above drive both.
 */
function StageBoard({ st, scene, state, ledger, lop, refs }: StageBoardProps) {
  const T = largeOf(scene);
  const f = state.frame;
  // What this move wrote: marked with the mint highlighter.
  const freshBraces = new Set((f?.write ?? []).filter((w) => w.at.startsWith('brace:')).map((w) => w.at.slice(6)));
  const line = Math.max(1, Math.min(2, 3 / st.k));
  return (
    <>
      {/* The picture, in the phone board's units, enlarged by k */}
      <div className="absolute" style={{ left: st.pic.x, top: st.pic.y, width: st.picW * st.k, height: st.picH * st.k }}>
        <div className="relative" style={{ width: st.picW, height: st.picH, zoom: st.k }}>
          {scene.bars.map((bar) => {
            const g = st.bars.find((x) => x.id === bar.id);
            return (
              <div
                key={bar.id}
                data-bar={bar.id}
                className="absolute left-0"
                style={{ top: (g?.y ?? 0) - st.top, visibility: state.shown.has(bar.id) ? 'visible' : 'hidden' }}
              >
                <Tape
                  bar={tapeFor(scene, bar.id, state, g, T)}
                  pxPerUnit={T ? (g?.pxPerUnit ?? st.px) : st.px}
                  nameWidth={st.nameW}
                  line={line}
                  labelPx={T?.label}
                  namePx={T ? Math.max(14, Math.ceil(20 / st.k)) : undefined}
                />
                <BreakMarks scene={scene} barId={bar.id} geom={g} cut={state.cut.has(bar.id)} t={T} />
              </div>
            );
          })}
          {st.braces.map((g) => (
            <Brace
              key={g.id}
              g={{ ...g, y: g.y - st.top }}
              text={state.braceText.get(g.id)}
              ringed={state.rings.has(g.id)}
              boardW={st.picW}
              stroke={line}
              fresh={freshBraces.has(g.id)}
              t={T}
            />
          ))}
          {T && st.layout && <GroupedExtras scene={scene} layout={st.layout} state={state} t={T} boardW={st.picW} top={st.top} />}
          {lop && <LopLabel key={lop.key} lop={lop} boardW={st.picW} top={st.top} />}
        </div>
      </div>

      {/* The working: the unit card and the note, then the finished sums */}
      <Working w={st} scene={scene} state={state} ledger={ledger} noteSlotRef={refs.noteSlotRef} />

      <div ref={refs.overlayRef} className="pointer-events-none absolute inset-0" />
    </>
  );
}

/**
 * The working: the unit card and the working note's slot, then the finished sums, in the board
 * type steps. On the stage it is placed beside or under the picture; on a phone (`flow`) it
 * follows the picture down the page.
 */
function Working({ w, scene, state, ledger, noteSlotRef, flow = false }: {
  w: WorkLayout; scene: BarScene; state: BarBoardState; ledger: string[]; noteSlotRef: RefObject<HTMLDivElement>; flow?: boolean;
}) {
  const f = state.frame;
  const freshCard = !!f?.card;
  const freshLedger = f?.ledger ? state.ledger.length - 1 : -1;
  const side = w.mode === 'side';
  const rowGap = Math.round(w.ledgerType.px * 0.5);
  const hasCard = scene.lines.some((l) => l.frames.some((x) => x.card));
  const hasNote = scene.lines.some((l) => l.frames.some((x) => x.note));
  return (
    <div
      className={`${flow ? 'relative' : 'absolute'} flex flex-col ${side ? 'border-l-2 border-line pl-4' : 'border-t-2 border-line pt-3'}`}
      style={flow ? { gap: rowGap } : { left: w.work.x, top: w.work.y, width: w.work.w, gap: rowGap, ...(side ? { bottom: PAD } : {}) }}
    >
      {(hasCard || hasNote) && (
        <div className={`flex gap-4 ${side ? 'flex-col items-start' : flow ? 'flex-wrap-reverse flex-row-reverse items-center justify-between' : 'flex-row-reverse items-center justify-between'}`}>
          {hasCard && (
            <div
              data-card=""
              className={`${w.cardType.cls} shrink-0 rounded-control border-2 border-ink bg-card px-4 py-1 font-extrabold leading-tight whitespace-nowrap`}
              style={{ visibility: state.card ? 'visible' : 'hidden' }}
            >
              {freshCard && state.card ? <span className="hlw mint">{state.card}</span> : state.card || '\u00a0'}
            </div>
          )}
          <div
            ref={noteSlotRef}
            data-note-slot=""
            className="min-w-0 flex-1 self-stretch"
            style={{
              minHeight: hasNote ? Math.round(w.noteType.px * 1.3 + 12) : 0,
              ...(side ? { width: '100%' } : {}),
              // On a phone the row wraps: a note too wide to sit beside the card takes a row of its own.
              ...(flow && hasNote ? { flexBasis: noteSlotBasis(scene, w.noteType.px) } : {}),
            }}
          />
        </div>
      )}
      <div
        className="grid"
        style={{ gridTemplateColumns: `repeat(${w.cols}, minmax(0, 1fr))`, columnGap: 28, rowGap: Math.round(w.ledgerType.px * 0.2) }}
      >
        {ledger.map((text, i) => {
          const shown = i < state.ledger.length;
          const latest = i === state.ledger.length - 1;
          const ticked = state.tick === i;
          return (
            <div
              key={i}
              data-ledger={i}
              className={`${w.ledgerType.cls} flex flex-wrap items-center gap-x-2 font-extrabold leading-snug [overflow-wrap:anywhere]`}
              style={{
                visibility: shown ? 'visible' : 'hidden',
                opacity: shown ? (latest || ticked ? 1 : 0.6) : 0,
                color: ticked ? 'var(--color-success)' : 'var(--color-ink)',
                transition: 'opacity 500ms',
                ...(w.spans.has(i) ? { gridColumn: '1 / -1' } : {}),
              }}
            >
              <span className={i === freshLedger && !ticked ? 'hlw mint' : undefined}>{text}</span>
              {ticked && <span data-tick="" aria-hidden="true">✓</span>}
            </div>
          );
        })}
      </div>
    </div>
  );
}
