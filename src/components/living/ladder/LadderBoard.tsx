'use client';

/**
 * The unit ladder board (Living Maths board 'ladder';
 * design/living-maths/boards/ratio-table-unit-ladder.md, part B).
 *
 * A ladder of units for one family, big at the top: rung names on the left, a rail, and on
 * each step the factor written once, "↑ ÷ 100" in the topic colour and "↓ × 100" in the action
 * colour. A quantity is a token (a pill with its number) standing on its rung: it glides one
 * rung down (its number multiplied) or up (divided); the check sends a copy back to the dashed
 * outline where it started. Mixed amounts are two tokens that join. Under the ladder, the
 * strip: the amount in the small unit cut into lots of one big unit, or poured into glasses
 * (shaded glasses, the hatched leftover drawn short with a break mark, the dashed ghost glass
 * past the end). After a one-sided choice the number the wrong way appears in the retry colour,
 * or the ghost glass fills in it. Only transform and opacity are animated; with reduced motion
 * every move simply appears.
 *
 * The geometry comes from src/lib/living/ladder/board.ts (the same numbers the truth rules
 * check). One root (`data-board-fit="stage"`): on the lesson stage the layout is worked out at
 * the largest type that fits --board-w × --board-h; anywhere else it is the phone layout
 * (340 px wide), scaled down only if the box is narrower.
 */

import { useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import gsap from 'gsap';
import { useStageRoom } from '../tape/room';
import type { LivingBoardProps } from '../boardViews';
import {
  PHONE_MAX_H, PHONE_W, ladderBoardAt, ladderLayout, stripLeft, stripRight,
  type LadderBoardState, type LadderLayout, type StripPart,
} from '@/lib/living/ladder/board';
import { rungOf, type UnitId } from '@/lib/living/units';
import type { LadderAsk, LadderScene } from '@/lib/living/ladder/types';

const TOPIC = 'var(--t-deep, var(--color-topic-comparing-deep))';
const ACTION = 'var(--color-action)';
const LIT = 'color-mix(in srgb, var(--color-hl) 70%, var(--color-card))';
const GLASS = 'color-mix(in srgb, var(--color-action) 22%, var(--color-card))';

function describe(scene: LadderScene, s: LadderBoardState): string {
  const parts: string[] = [];
  for (const t of Array.from(s.tokens.values())) {
    const r = rungOf(t.rung);
    parts.push(`${t.text} ${t.text === '1' ? r.saidOne : r.said}${t.check ? ' (the check)' : ''}.`);
  }
  const side = s.latest === 'card' ? s.card : s.latest === 'fact' ? s.fact : s.chip;
  if (side) parts.push(side + '.');
  if (s.note) parts.push(`Working: ${s.note}.`);
  if (s.strip) {
    const l = stripLeft(scene, s);
    const r = stripRight(scene, s);
    if (l) parts.push(l + '.');
    if (r) parts.push(r + '.');
  }
  if (s.ledger.length) parts.push(`Sum: ${s.ledger[s.ledger.length - 1]}.`);
  return parts.join(' ');
}

function rungY(layout: LadderLayout, u: UnitId): number {
  const g = layout.rungs.find((r) => r.unit === u);
  return g ? g.y + g.h / 2 : 0;
}

function Token({ layout, rung, col, text, tone, id, ringed }: { layout: LadderLayout; rung: UnitId; col: number; text: string; tone: 'plain' | 'ghost' | 'check' | 'retry'; id?: string; ringed?: boolean }) {
  const cx = layout.cols[col] ?? layout.cols[0];
  const cy = rungY(layout, rung);
  const style: CSSProperties = {
    left: cx - layout.tokW / 2, top: cy - layout.tokH / 2, width: layout.tokW, height: layout.tokH, fontSize: layout.fonts.token,
    background: tone === 'ghost' ? 'transparent' : 'var(--color-card)',
    border: tone === 'ghost' ? '2px dashed var(--color-line)' : `2.5px solid ${tone === 'retry' ? 'var(--color-retry)' : tone === 'check' ? 'var(--color-success)' : ACTION}`,
    color: tone === 'ghost' ? 'var(--color-ink-muted)' : tone === 'retry' ? 'var(--color-retry)' : 'var(--color-ink)',
    boxShadow: ringed ? '0 0 0 3px var(--color-card), 0 0 0 6px var(--color-success)' : undefined,
  };
  return (
    <div data-token={id} data-ringed={id ? `token:${id}` : undefined} className="absolute flex items-center justify-center rounded-full font-extrabold leading-none whitespace-nowrap" style={style}>
      {text}
    </div>
  );
}

function Part({ p, layout, scene, s, lopGhost }: { p: StripPart; layout: LadderLayout; scene: LadderScene; s: LadderBoardState; lopGhost: boolean }) {
  const strip = layout.strip;
  if (!strip) return null;
  const fonts = layout.fonts;
  const base: CSSProperties = { left: strip.x + p.x, top: strip.y, width: p.w, height: strip.h };
  if (p.kind === 'gap') {
    return (
      <div data-part="gap" className="absolute flex items-center justify-center whitespace-nowrap" style={{ ...base, fontSize: fonts.more, color: 'var(--color-ink-muted)', borderTop: '2px dotted var(--color-line)', borderBottom: '2px dotted var(--color-line)' }}>
        {s.cut || s.glasses > 0 || s.perLitre || s.open ? p.label : ''}
      </div>
    );
  }
  if (p.kind === 'block') {
    const highlight = p.index === 0 && s.cut;
    return (
      <div data-part="block" className="absolute flex items-center justify-center font-bold leading-none whitespace-nowrap" style={{
        ...base, fontSize: fonts.strip,
        background: highlight ? LIT : 'var(--color-soft)',
        borderTop: '2px solid var(--color-line)', borderBottom: '2px solid var(--color-line)',
        borderLeft: s.cut || p.x === 0 ? '2px solid var(--color-line)' : 'none',
        borderRight: p.index === (scene.group?.count ?? 0) - 1 ? '2px solid var(--color-line)' : 'none',
        color: 'var(--color-ink)',
      }}>
        {s.cut ? p.label : ''}
      </div>
    );
  }
  if (p.kind === 'litre') {
    const k = scene.fill?.perLitre ?? 1;
    const openThis = (s.open && p.index === 0) || s.perLitre;
    return (
      <div data-part="litre" className="absolute" style={{ ...base, background: s.perLitre ? GLASS : openThis ? GLASS : 'var(--color-soft)', border: '2px solid var(--color-line)' }}>
        {openThis ? Array.from({ length: k - 1 }, (_, i) => (
          <span key={i} data-cut="" className="absolute top-0 bottom-0" style={{ left: `${((i + 1) * 100) / k}%`, borderLeft: '1.5px solid color-mix(in srgb, var(--color-action) 55%, transparent)' }} />
        )) : null}
        {s.perLitre ? (
          <span className="absolute inset-0 flex items-center justify-center font-extrabold leading-none" style={{ fontSize: fonts.strip, color: 'var(--color-action-dark)' }}>
            <span className="rounded-full" style={{ background: 'var(--color-card)', padding: '1px 4px' }}>{p.label}</span>
          </span>
        ) : null}
      </div>
    );
  }
  if (p.kind === 'glass') {
    const q = scene.fill?.glasses ?? 0;
    const shaded = p.index === q - 1 ? s.glasses >= q : s.glasses > p.index;
    const inset = p.w > 10 ? 1.5 : 0;
    return <div data-part="glass" data-shaded={shaded ? '' : undefined} className="absolute rounded-[3px]" style={{ ...base, left: strip.x + p.x + inset, width: p.w - 2 * inset, background: shaded ? GLASS : 'var(--color-soft)', border: `2px solid ${shaded ? 'color-mix(in srgb, var(--color-action) 45%, var(--color-line))' : 'var(--color-line)'}` }} />;
  }
  if (p.kind === 'left') {
    return (
      <div data-part="left" className="absolute overflow-hidden" style={{
        ...base, border: '2px solid var(--color-line)', visibility: s.left ? 'visible' : 'hidden',
        background: 'repeating-linear-gradient(135deg, var(--color-hint) 0 3px, transparent 3px 7px)',
      }}>
        <svg className="absolute inset-0" width={p.w} height={strip.h} aria-hidden="true">
          <path d={`M ${p.w * 0.15} ${strip.h * 0.8} L ${p.w * 0.85} ${strip.h * 0.2}`} stroke="var(--color-ink-muted)" strokeWidth={1.5} />
        </svg>
      </div>
    );
  }
  // The ghost glass, past the end.
  const shown = s.ghostGlass || lopGhost;
  return (
    <div data-part="ghost" className="absolute" style={{
      ...base, visibility: shown ? 'visible' : 'hidden', border: `2px dashed ${lopGhost && !s.ghostGlass ? 'var(--color-retry)' : 'var(--color-line)'}`,
      background: lopGhost && !s.ghostGlass ? 'var(--color-retry-soft)' : 'transparent', transformOrigin: 'left center',
    }} />
  );
}

export default function LadderBoard({ scene, cursor, cursorKey, animate, reducedMotion, miss, size }: LivingBoardProps<LadderScene>) {
  const rootRef = useRef<HTMLDivElement>(null);
  const room = useStageRoom(rootRef, size);
  const [rootW, setRootW] = useState(PHONE_W);
  useLayoutEffect(() => {
    const el = rootRef.current;
    if (!el) return undefined;
    const read = () => setRootW(el.clientWidth || PHONE_W);
    read();
    const ro = new ResizeObserver(read);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const state = useMemo(() => ladderBoardAt(scene, cursor), [scene, cursor]);
  const layout = useMemo(() => (room ? ladderLayout(scene, room.w, room.h) : ladderLayout(scene, PHONE_W, PHONE_MAX_H)), [scene, room]);
  // A phone box a little narrower than the phone layout eats into the side padding first, so the
  // words still read at full size; only a box narrower than that scales the board down.
  const scale = room ? 1 : Math.min(1, rootW / (layout.w - 2 * Math.max(0, layout.pad - 2)));
  const fonts = layout.fonts;
  // A rung the scene does not use sits on a tight row: its name reads at 20px or more, and on the
  // stage no taller than that row and the gap under it, so two quiet names never touch.
  const quietPx = Math.max(20, Math.min(fonts.name, Math.floor((Math.round(fonts.quiet * 1.2) + Math.round(6 * layout.f)) / 1.36)));
  // On the stage, spread the board over the box's height.
  const dy = room ? Math.max(0, Math.floor((room.h - layout.h) / 2)) : 0;

  const lop = useMemo(() => {
    if (!miss) return null;
    return (miss.ask as LadderAsk).lopsided?.[miss.choice] ?? null;
  }, [miss]);

  const prevRef = useRef<LadderBoardState | null>(null);
  const lastKey = useRef(-1);
  useLayoutEffect(() => {
    if (room === undefined) return undefined;
    const host = rootRef.current;
    if (!host) return undefined;
    const prev = prevRef.current;
    prevRef.current = state;
    const fresh = lastKey.current !== cursorKey;
    lastKey.current = cursorKey;
    if (!animate || reducedMotion || !fresh || !prev || !state.frame) return undefined;
    const f = state.frame;
    const q = (sel: string) => host.querySelector<HTMLElement>(sel);
    const qa = (sel: string) => Array.from(host.querySelectorAll<HTMLElement>(sel));
    const tweens: gsap.core.Animation[] = [];
    const track = (t: gsap.core.Animation) => { tweens.push(t); };
    let t = 0;
    if (f.show?.includes('ladder') && !prev.ladder) {
      const el = q('[data-ladder]');
      if (el) track(gsap.fromTo(el, { opacity: 0, y: -10 }, { opacity: 1, y: 0, duration: 0.4, ease: 'power2.out' }));
      t = 0.35;
    }
    if (f.show?.includes('strip') && !prev.strip) {
      const el = q('[data-strip]');
      if (el) track(gsap.fromTo(el, { opacity: 0, x: -14 }, { opacity: 1, x: 0, duration: 0.45, delay: t, ease: 'power2.out' }));
      t += 0.3;
    }
    for (const p of f.place ?? []) {
      const el = q(`[data-token="${p.id}"]`);
      if (el) track(gsap.fromTo(el, { opacity: 0, scale: 0.5 }, { opacity: 1, scale: 1, duration: 0.45, delay: t, ease: 'back.out(2)' }));
    }
    if (f.place?.length) t += 0.35;
    if (f.chip || f.fact || f.card) {
      const el = q('[data-slot="side"]');
      if (el) track(gsap.fromTo(el, { opacity: 0, scale: 0.85 }, { opacity: 1, scale: 1, duration: 0.5, delay: t, ease: 'back.out(1.8)' }));
      if (f.fact) {
        const lit = qa(`[data-step="${f.fact.step}"] [data-step-label]`);
        if (lit.length) track(gsap.fromTo(lit, { scale: 1.25 }, { scale: 1, duration: 0.5, delay: t, ease: 'power2.out' }));
      }
      t += 0.4;
    }
    if (f.note) {
      const el = q('[data-slot="note"]');
      if (el) track(gsap.fromTo(el, { opacity: 0, scale: 0.7 }, { opacity: 1, scale: 1, duration: 0.45, delay: t, ease: 'back.out(1.8)' }));
      t += 0.5;
    }
    if (f.move) {
      const el = q(`[data-token="${f.move.token}"]`);
      const from = prev.tokens.get(f.move.token);
      if (el && from) {
        const d = rungY(layout, from.rung) - rungY(layout, f.move.to);
        track(gsap.fromTo(el, { y: d }, { y: 0, duration: 0.7, delay: t, ease: 'power2.inOut' }));
        const ghost = q('[data-ghost]');
        if (ghost && !prev.ghost) track(gsap.fromTo(ghost, { opacity: 0 }, { opacity: 1, duration: 0.3, delay: t + 0.2 }));
      }
      t += 0.7;
    }
    if (f.back) {
      const el = q(`[data-token="${f.back.id}"]`);
      const from = prev.tokens.get(f.back.token);
      if (el && from) track(gsap.fromTo(el, { y: rungY(layout, from.rung) - rungY(layout, f.back.to), opacity: 0.4 }, { y: 0, opacity: 1, duration: 0.7, delay: t, ease: 'power2.inOut' }));
      t += 0.7;
    }
    if (f.join) {
      const el = q(`[data-token="${f.join.into.id}"]`);
      const other = f.join.tokens.map((id) => prev.tokens.get(id)).find((x) => x && x.col !== f.join!.into.col);
      if (el && other) {
        const dx = (layout.cols[other.col] ?? 0) - (layout.cols[f.join.into.col] ?? 0);
        track(gsap.fromTo(el, { x: dx / 2, scale: 0.7, opacity: 0.3 }, { x: 0, scale: 1, opacity: 1, duration: 0.55, delay: t, ease: 'back.out(1.6)' }));
      }
      t += 0.55;
    }
    if (f.split) {
      // Grade 4: the two parts slide out of the token's column.
      const from = prev.tokens.get(f.split.token);
      for (const p of f.split.into) {
        const el = q(`[data-token="${p.id}"]`);
        if (!el || !from) continue;
        const dx = (layout.cols[from.col] ?? 0) - (layout.cols[p.col] ?? 0);
        track(gsap.fromTo(el, { x: dx, scale: 0.8, opacity: 0.4 }, { x: 0, scale: 1, opacity: 1, duration: 0.55, delay: t, ease: 'back.out(1.6)' }));
      }
      t += 0.55;
    }
    if (f.group) {
      const blocks = qa('[data-part="block"]');
      track(gsap.fromTo(blocks, { opacity: 0.3 }, { opacity: 1, duration: 0.35, delay: t, stagger: 0.06 }));
      t += 0.5;
    }
    if (f.fill) {
      if (f.fill.glasses !== undefined || f.fill.perLitre) {
        const glasses = qa('[data-part="glass"][data-shaded], [data-part="litre"]');
        track(gsap.fromTo(glasses, { opacity: 0.35 }, { opacity: 1, duration: 0.35, delay: t, stagger: 0.06 }));
        t += 0.45;
      }
      if (f.fill.open) {
        const first = q('[data-part="litre"]');
        if (first) track(gsap.fromTo(first, { scaleY: 1.25 }, { scaleY: 1, duration: 0.45, delay: t, ease: 'power2.out' }));
        t += 0.4;
      }
      if (f.fill.left) {
        const el = q('[data-part="left"]');
        if (el) track(gsap.fromTo(el, { opacity: 0 }, { opacity: 1, duration: 0.4, delay: t }));
        t += 0.35;
      }
      if (f.fill.ghost) {
        const el = q('[data-part="ghost"]');
        if (el) track(gsap.fromTo(el, { scaleX: 0 }, { scaleX: 1, duration: 0.55, delay: t, ease: 'power2.out' }));
        t += 0.5;
      }
    }
    if (f.count) {
      const el = q('[data-count]');
      if (el) track(gsap.fromTo(el, { opacity: 0, y: 6 }, { opacity: 1, y: 0, duration: 0.4, delay: t }));
    }
    if (f.ledger) {
      const el = q('[data-ledger-latest]');
      if (el) track(gsap.fromTo(el, { opacity: 0, y: -6 }, { opacity: 1, y: 0, duration: 0.4, delay: t + 0.1 }));
    }
    for (const r of f.ring ?? []) {
      const el = q(`[data-ringed="${r}"]`);
      if (el) track(gsap.fromTo(el, { scale: 1.2 }, { scale: 1, duration: 0.6, delay: t + 0.2, ease: 'power2.out' }));
    }
    if (f.tick) {
      const el = q('[data-tick]');
      if (el) track(gsap.fromTo(el, { opacity: 0, scale: 0.4 }, { opacity: 1, scale: 1, duration: 0.4, delay: t + 0.3, ease: 'back.out(2.5)' }));
    }
    return () => tweens.forEach((tw) => tw.progress(1).kill());
    // One run per move; the board state comes from the cursor.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cursorKey, room]);

  // A one-sided choice: its token or ghost glass shakes.
  useLayoutEffect(() => {
    if (!lop || reducedMotion) return undefined;
    const el = rootRef.current?.querySelector<HTMLElement>(lop.token ? '[data-token="lop"]' : '[data-part="ghost"]');
    if (!el) return undefined;
    const tw = gsap.fromTo(el, { x: -5 }, { x: 0, duration: 0.5, ease: 'elastic.out(1.2, 0.3)' });
    return () => { tw.kill(); };
  }, [lop, miss?.key, reducedMotion]);

  const shared = layout.shared;
  const sideText = state.latest === 'card' ? state.card : state.latest === 'fact' ? state.fact : state.latest === 'chip' ? state.chip : null;
  const showSide = !!sideText && (!shared || state.latestSlot === 'side');
  const showNote = !!state.note && (!shared || state.latestSlot === 'note');
  const keep = layout.keep;
  const lstart = Math.max(0, state.ledger.length - keep);
  const visibleLedger = state.ledger.slice(lstart, lstart + keep);
  const lad = layout.ladder;
  const firstRung = layout.rungs[0];
  const lastRung = layout.rungs[layout.rungs.length - 1];
  const left = stripLeft(scene, state);
  const right = stripRight(scene, state);
  const boxStyle = (b: { x: number; y: number; w: number; h: number }): CSSProperties => ({ left: b.x, top: b.y, width: b.w, height: b.h });

  return (
    <div
      ref={rootRef}
      data-board-fit="stage"
      data-board-layout={room ? layout.mode : 'phone'}
      className="relative w-full overflow-hidden font-sans"
      style={{ height: room ? room.h : Math.ceil(layout.h * scale), background: 'var(--color-card)', color: 'var(--color-ink)' }}
    >
      <div
        className="absolute left-1/2"
        style={{ top: dy, width: layout.w, height: layout.h, transform: `translateX(-50%) scale(${scale})`, transformOrigin: 'top center' }}
        role="img"
        aria-label={scene.title}
      >
        {layout.side && showSide ? (
          <div data-slot="side" data-ringed={state.latest === 'card' ? 'card' : undefined} className="absolute flex items-center justify-center rounded-[12px] font-bold leading-none whitespace-nowrap"
            style={{
              ...boxStyle(layout.side), fontSize: fonts.card,
              color: state.latest === 'card' ? 'var(--color-ink)' : 'var(--color-hint-ink)',
              background: state.latest === 'card' ? 'var(--color-card)' : 'color-mix(in srgb, var(--color-hint) 22%, var(--color-card))',
              border: state.latest === 'card' && state.ring.has('card') ? '3px solid var(--color-success)' : '1.5px solid var(--color-line)',
            }}>
            {sideText}
          </div>
        ) : null}
        {layout.note && showNote ? (
          <div data-slot="note" className="absolute flex items-center justify-center rounded-[12px] font-extrabold leading-none whitespace-nowrap"
            style={{
              ...boxStyle(layout.note), fontSize: fonts.card, color: 'var(--color-action-dark)',
              background: 'color-mix(in srgb, var(--color-action) 10%, var(--color-card))',
              border: '1.5px solid color-mix(in srgb, var(--color-action) 35%, transparent)',
            }}>
            {state.note}
          </div>
        ) : null}

        {/* The ladder: rungs, rail, step labels. */}
        <div data-ladder="" className="absolute inset-0" style={{ visibility: state.ladder ? 'visible' : 'hidden' }} aria-hidden="true">
          {firstRung && lastRung ? (
            <div className="absolute" style={{ left: layout.railX - 1.5, top: firstRung.y + firstRung.h / 2, width: 3, height: lastRung.y + lastRung.h / 2 - (firstRung.y + firstRung.h / 2), background: 'var(--color-line)', borderRadius: 2 }} />
          ) : null}
          {layout.rungs.map((r) => (
            <div key={r.unit}>
              <div className="absolute" style={{ left: layout.railX - 8, top: r.y + r.h / 2 - 1, width: lad.x + lad.w - layout.railX + 8, height: 2, background: 'var(--color-line)', opacity: r.used ? 1 : 0.6 }} />
              <div className="absolute flex items-center font-bold leading-none whitespace-nowrap" style={{
                left: layout.pad, top: r.y, width: layout.nameW + 4, height: r.h,
                fontSize: r.used ? fonts.name : quietPx, color: r.used ? 'var(--color-ink)' : 'var(--color-ink-muted)', background: 'var(--color-card)',
              }}>
                {r.short}
              </div>
            </div>
          ))}
          {layout.steps.filter((g) => g.used).map((g) => {
            const lit = state.lit.has(g.i);
            const lab = (text: string, x: number, colour: string) => (
              <div data-step-label="" className="absolute flex items-center font-extrabold leading-none whitespace-nowrap rounded-[8px]" style={{
                left: x - 3, top: g.y, height: g.h, padding: '0 3px', fontSize: fonts.step, color: colour, background: lit ? LIT : 'var(--color-card)', transformOrigin: 'left center',
              }}>
                {text}
              </div>
            );
            return (
              <div key={g.i} data-step={g.i}>
                {lab(`↑ ÷ ${g.factor}`, layout.upX, TOPIC)}
                {lab(`↓ × ${g.factor}`, layout.downX, ACTION)}
              </div>
            );
          })}
        </div>

        {/* Tokens. */}
        {state.ghost ? <div data-ghost=""><Token layout={layout} rung={state.ghost.rung} col={state.ghost.col} text={state.ghost.text} tone="ghost" /></div> : null}
        {Array.from(state.tokens.values()).map((t) => (
          <Token key={t.id} layout={layout} id={t.id} rung={t.rung} col={t.col} text={t.text} tone={t.check ? 'check' : 'plain'} ringed={state.ring.has(`token:${t.id}`)} />
        ))}
        {lop?.token ? <Token layout={layout} id="lop" rung={lop.token.rung} col={lop.token.col} text={lop.token.text} tone="retry" /> : null}

        {/* The strip and its labels. */}
        {layout.strip ? (
          <div data-strip="" className="absolute inset-0" style={{ visibility: state.strip ? 'visible' : 'hidden' }}>
            {layout.parts.map((p, i) => <Part key={i} p={p} layout={layout} scene={scene} s={state} lopGhost={!!lop?.ghost} />)}
            {layout.labelRow ? (
              <>
                <div data-count="" data-ringed={state.ring.has('count') ? 'count' : undefined} className="absolute flex items-center font-bold leading-none whitespace-nowrap rounded-full" style={{
                  left: layout.labelRow.x - 4, top: layout.labelRow.y, height: layout.labelRow.h, padding: '0 4px', fontSize: fonts.label, color: 'var(--color-ink)',
                  boxShadow: state.ring.has('count') ? '0 0 0 3px var(--color-success)' : undefined, visibility: left ? 'visible' : 'hidden',
                }}>
                  {left ?? ''}
                </div>
                <div className="absolute flex items-center justify-end font-bold leading-none whitespace-nowrap" style={{
                  left: layout.labelRow.x, top: layout.labelRow.y, width: layout.labelRow.w, height: layout.labelRow.h, fontSize: fonts.label,
                  color: state.ghostGlass || state.left ? 'var(--color-hint-ink)' : 'var(--color-ink-muted)', pointerEvents: 'none',
                }}>
                  {right ?? ''}
                </div>
              </>
            ) : null}
          </div>
        ) : null}

        {/* The ledger. */}
        {visibleLedger.map((line, i) => {
          const index = lstart + i;
          const latest = index === state.ledger.length - 1;
          const ticked = state.tick === index;
          return (
            <div key={index} {...(latest ? { 'data-ledger-latest': '' } : {})} className="absolute flex items-center gap-1 font-bold leading-none whitespace-nowrap"
              style={{ left: layout.ledger.x, top: layout.ledger.y + i * layout.ledgerRowH, height: layout.ledgerRowH, fontSize: fonts.ledger, color: ticked ? 'var(--color-success)' : 'var(--color-ink)', opacity: latest || ticked ? 1 : 0.65 }}>
              <span>{line}</span>
              {ticked ? <span data-tick="" aria-hidden="true">✓</span> : null}
            </div>
          );
        })}
      </div>
      <p className="sr-only" aria-live="polite">{describe(scene, state)}</p>
    </div>
  );
}
