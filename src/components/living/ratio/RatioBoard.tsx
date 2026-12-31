'use client';

/**
 * The ratio (unitary) table board (Living Maths board 'ratio';
 * design/living-maths/boards/ratio-table-unit-ladder.md, part A).
 *
 * Two rows (or three when two things change) and columns "we know", "one", "we want". Every
 * table, column, cell and arrow has its place from the start (the geometry comes from
 * src/lib/living/ratio/board.ts, the same numbers the truth rules check), so nothing ever
 * shifts: a column fades in, a working note pops into its slot, the cell it makes appears, the
 * ÷ and × arrows are drawn like a pen with their factor (× in the action colour, ÷ in the
 * topic colour), the answer is ringed and the check's badges and tick appear. A bridge's
 * carried cell flies from one table to the other. After a one-sided choice the cell it would
 * write appears in the retry colour and shakes. Only transform and opacity are animated; with
 * reduced motion every move simply appears.
 *
 * One root (`data-board-fit="stage"`), sized from the board box: on the lesson stage the
 * layout is worked out again at the largest type that fits --board-w × --board-h; anywhere
 * else it is the phone layout, as wide as the box (scaled down only under 300px). Every word
 * is drawn at reading size (./readLayout.ts).
 */

import { useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import gsap from 'gsap';
import { useStageRoom } from '../tape/room';
import type { LivingBoardProps } from '../boardViews';
import {
  PHONE_W, badgeRef, cellRef, colRef, parseCell, ratioBoardAt, splitHead,
  type RatioBoardState, type RatioGeom, type TableGeom,
} from '@/lib/living/ratio/board';
import { readPhoneLayout, readRatioLayout } from './readLayout';
import { num } from '@/lib/living/ratio/format';
import type { RatioAsk, RatioScene, RatioTable } from '@/lib/living/ratio/types';

const TOPIC = 'var(--t-deep, var(--color-topic-comparing-deep))';
const ACTION = 'var(--color-action)';
const MOVE_S = 0.6;

function opColour(op: '×' | '÷'): string {
  return op === '×' ? ACTION : TOPIC;
}

/** The board in words, for a screen reader: each row's cells, the note and the latest sum. */
function describe(scene: RatioScene, s: RatioBoardState): string {
  const parts: string[] = [];
  for (const t of scene.tables) {
    if (!s.shown.has(`table:${t.id}`)) continue;
    if (t.title) parts.push(t.title + '.');
    const cols = t.cols.filter((c) => s.shown.has(colRef(t.id, c.id)));
    for (const r of t.rows) {
      const cells = cols.map((c) => `${c.head}: ${s.cells.get(cellRef(t.id, r.id, c.id)) ?? 'empty'}`);
      parts.push(`${r.name}${r.unit ? ' ' + r.unit : ''}, ${cells.join(', ')}.`);
    }
  }
  if (s.side) parts.push(s.side.text + '.');
  if (s.note) parts.push(`Working: ${s.note}.`);
  if (s.ledger.length) parts.push(`Sum: ${s.ledger[s.ledger.length - 1]}.`);
  return parts.join(' ');
}

function Arc({ g, t, a, shown, fonts }: { g: TableGeom; t: RatioTable; a: RatioTable['arrows'][number]; shown: boolean; fonts: RatioGeom['fonts'] }) {
  const ci = t.cols.findIndex((c) => c.id === a.from);
  const cj = t.cols.findIndex((c) => c.id === a.to);
  const cf = g.cols[ci];
  const ct = g.cols[cj];
  if (!cf || !ct) return null;
  const label = `${a.op} ${num(a.factor)}`;
  const colour = opColour(a.op);
  if (t.kind === 'three') {
    // A tag in the gap between the two columns, on its row.
    const row = g.rows.find((r) => r.id === a.row);
    if (!row) return null;
    const left = cf.x < ct.x ? cf : ct;
    return (
      <div data-arrow={a.id} aria-hidden="true" className="absolute flex items-center justify-center font-extrabold leading-none whitespace-nowrap"
        style={{ left: left.x + left.w, top: row.y, width: g.tagW, height: row.h, fontSize: fonts.factor, color: colour, visibility: shown ? 'visible' : 'hidden' }}>
        {`${a.op}${num(a.factor)}`}
      </div>
    );
  }
  const top = t.rows[0]?.id === a.row;
  const band = top ? g.arrowsTop : g.arrowsBottom;
  const x1 = cf.x + cf.w / 2;
  const x2 = ct.x + ct.w / 2;
  const lo = Math.min(x1, x2);
  const w = Math.abs(x2 - x1);
  const h = band.h;
  const base = top ? h : 0;
  const peak = top ? h * 0.35 : h * 0.65;
  const ex = x2 > x1 ? w : 0;
  const sx = x2 > x1 ? 0 : w;
  const d = `M ${sx} ${base} Q ${w / 2} ${top ? peak - h * 0.5 : peak + h * 0.5} ${ex} ${base}`;
  const head = 6 * (fonts.factor / 20);
  const dir = x2 > x1 ? -1 : 1;
  return (
    <div data-arrow={a.id} aria-hidden="true" className="absolute" style={{ left: lo, top: band.y, width: w, height: h, visibility: shown ? 'visible' : 'hidden' }}>
      <svg width={w} height={h} className="absolute inset-0 overflow-visible">
        <path data-arc="" d={d} fill="none" stroke={colour} strokeWidth={2} strokeLinecap="round" pathLength={1} strokeDasharray="1" />
        <path d={`M ${ex + dir * head} ${base + (top ? -head : head)} L ${ex} ${base} L ${ex + dir * head * 1.2} ${base + (top ? -head * 0.1 : head * 0.1)}`}
          fill="none" stroke={colour} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      <div className="absolute left-1/2 flex items-center justify-center font-extrabold leading-none whitespace-nowrap rounded-full"
        style={{ top: top ? 0 : h - Math.round(fonts.factor * 1.15), height: Math.round(fonts.factor * 1.15), transform: 'translateX(-50%)', padding: '0 4px', fontSize: fonts.factor, color: colour, background: 'var(--color-card)' }}>
        {label}
      </div>
    </div>
  );
}

function Table({ t, g, s, fonts, lop }: { t: RatioTable; g: TableGeom; s: RatioBoardState; fonts: RatioGeom['fonts']; lop: { cell: string; text: string } | null }) {
  const shown = s.shown.has(`table:${t.id}`);
  const last = g.rows[g.rows.length - 1];
  const bodyTop = g.head.y;
  const bodyBottom = last.y + last.h;
  return (
    <div data-table={t.id} className="absolute inset-0" style={{ visibility: shown ? 'visible' : 'hidden' }}>
      {g.title ? (
        <div className="absolute flex items-center font-extrabold leading-none whitespace-nowrap" style={{ left: g.title.x, top: g.title.y, width: g.title.w, height: g.title.h, fontSize: fonts.title, color: 'var(--color-ink)' }}>
          {t.title}
        </div>
      ) : null}
      {/* Row names and units. */}
      {t.rows.map((r) => {
        const rg = g.rows.find((x) => x.id === r.id);
        if (!rg) return null;
        return (
          <div key={r.id} className="absolute flex flex-col justify-center leading-tight" style={{ left: g.x, top: rg.y, width: g.labelW - 4, height: rg.h }}>
            <span className="font-bold whitespace-nowrap" style={{ fontSize: fonts.label, color: 'var(--color-ink)' }}>{r.name}</span>
            {r.unit ? <span className="whitespace-nowrap" style={{ fontSize: fonts.caption, color: 'var(--color-ink-muted)' }}>{r.unit}</span> : null}
          </div>
        );
      })}
      {/* Columns: the "one" column has a soft band; heads; cells. */}
      {t.cols.map((c, i) => {
        const cg = g.cols[i];
        const on = s.shown.has(colRef(t.id, c.id));
        const lines = g.head.lines === 2 ? splitHead(c.head) : [c.head];
        return (
          <div key={c.id} data-col={colRef(t.id, c.id)} className="absolute inset-0" style={{ visibility: on ? 'visible' : 'hidden' }}>
            <div className="absolute rounded-[10px]" style={{
              left: cg.x + 2, top: bodyTop, width: cg.w - 4, height: bodyBottom - bodyTop,
              background: c.role === 'one' ? 'color-mix(in srgb, var(--color-hl) 55%, var(--color-card))' : 'var(--color-soft)',
              border: '1px solid var(--color-line)',
            }} />
            {/* A head may use the tag gap beside its column (as the layout allows), kept inside the table. */}
            <div className="absolute flex flex-col items-center justify-center font-bold leading-tight text-center" style={{ left: Math.min(cg.x - g.tagW / 2, g.x + g.w - cg.w - g.tagW), top: g.head.y, width: cg.w + g.tagW, height: g.head.h, fontSize: fonts.head, color: 'var(--color-ink-muted)' }}>
              {lines.map((l, k) => <span key={k} className="whitespace-nowrap">{l}</span>)}
            </div>
            {t.rows.map((r) => {
              const rg = g.rows.find((x) => x.id === r.id);
              if (!rg) return null;
              const ref = cellRef(t.id, r.id, c.id);
              const text = s.cells.get(ref);
              const cap = s.captions.get(ref);
              const missed = lop && lop.cell === ref;
              return (
                <div key={r.id} data-cell={ref} className="absolute flex flex-col items-center justify-center leading-none" style={{ left: cg.x, top: rg.y, width: cg.w, height: rg.h }}>
                  <span data-cell-text="" className="font-extrabold whitespace-nowrap" style={{
                    fontSize: fonts.cell,
                    color: missed ? 'var(--color-retry)' : text === '?' ? 'var(--color-ink-muted)' : 'var(--color-ink)',
                    visibility: text !== undefined || missed ? 'visible' : 'hidden',
                  }}>
                    {missed ? lop.text : text ?? ''}
                  </span>
                  {cap && !missed ? <span className="whitespace-nowrap" style={{ fontSize: fonts.caption, color: 'var(--color-ink-muted)', marginTop: Math.round(fonts.caption * 0.3) }}>{cap}</span> : null}
                </div>
              );
            })}
            {(() => {
              const b = s.badges.get(badgeRef(t.id, c.id));
              return (
                <div data-badge={badgeRef(t.id, c.id)} className="absolute flex items-center justify-center font-extrabold leading-none whitespace-nowrap"
                  style={{ left: cg.x, top: g.badges.y, width: cg.w, height: g.badges.h, fontSize: fonts.badge, color: 'var(--color-success)', visibility: b ? 'visible' : 'hidden', background: 'var(--color-card)' }}>
                  {b ?? ''}
                </div>
              );
            })()}
          </div>
        );
      })}
      {t.arrows.map((a) => <Arc key={a.id} g={g} t={t} a={a} shown={s.arrows.has(a.id) && !(s.badges.size > 0 && t.rows[t.rows.length - 1]?.id === a.row && t.kind !== 'three')} fonts={fonts} />)}
      {(t.same ?? []).map((m) => {
        const ci = t.cols.findIndex((c) => c.id === m.from);
        const cj = t.cols.findIndex((c) => c.id === m.to);
        const left = g.cols[Math.min(ci, cj)];
        const rg = g.rows.find((r) => r.id === m.row);
        if (!left || !rg) return null;
        return (
          <div key={m.id} data-same={m.id} aria-hidden="true" className="absolute flex items-center justify-center font-extrabold leading-none"
            style={{ left: left.x + left.w, top: rg.y, width: g.tagW, height: rg.h, fontSize: fonts.factor, color: 'var(--color-ink-muted)', visibility: s.same.has(m.id) ? 'visible' : 'hidden' }}>
            =
          </div>
        );
      })}
      {/* The ring on the answer. */}
      {(() => {
        const p = s.ring ? parseCell(s.ring) : null;
        if (!p || p.table !== t.id) return null;
        const ci = t.cols.findIndex((c) => c.id === p.col);
        const cg = g.cols[ci];
        const rg = g.rows.find((r) => r.id === p.row);
        if (!cg || !rg) return null;
        return <div data-ring="" aria-hidden="true" className="absolute rounded-full" style={{ left: cg.x + 3, top: rg.y + 3, width: cg.w - 6, height: rg.h - 6, border: '3px solid var(--color-success)' }} />;
      })()}
    </div>
  );
}

export default function RatioBoard({ scene, cursor, cursorKey, animate, reducedMotion, miss, size }: LivingBoardProps<RatioScene>) {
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

  const state = useMemo(() => ratioBoardAt(scene, cursor), [scene, cursor]);
  // Every word at reading size (./readLayout.ts); on a phone laid out as wide as the board.
  const layout: RatioGeom = useMemo(() => (room ? readRatioLayout(scene, room.w, room.h) : readPhoneLayout(scene, rootW)), [scene, room, rootW]);
  const scale = room ? 1 : Math.min(1, rootW / layout.w);
  const fonts = layout.fonts;

  const lop = useMemo(() => {
    if (!miss) return null;
    const one = (miss.ask as RatioAsk).lopsided?.[miss.choice];
    return one ? { cell: one.cell, text: one.text } : null;
  }, [miss]);

  // The camera: which table a bridge frames on a small board.
  const focus = state.focus ?? scene.tables[0]?.id;
  const cam = layout.camera[focus] ?? 0;
  const clipped = layout.pictureContentH > layout.picture.h + 1;

  const prevRef = useRef<RatioBoardState | null>(null);
  const lastKey = useRef<number>(-1);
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
    const tweens: gsap.core.Animation[] = [];
    const track = (t: gsap.core.Animation) => { tweens.push(t); };
    let t = 0;
    for (const r of f.show ?? []) {
      if (prev.shown.has(r)) continue;
      const el = r.startsWith('table:') ? q(`[data-table="${r.slice(6)}"]`) : q(`[data-col="${r}"]`);
      if (el) track(gsap.fromTo(el, { opacity: 0, y: -8 }, { opacity: 1, y: 0, duration: 0.45, ease: 'power2.out' }));
      t = 0.3;
    }
    if (f.chip || f.hint || f.strip) {
      const el = q('[data-slot="side"]');
      if (el) track(gsap.fromTo(el, { opacity: 0, scale: 0.85 }, { opacity: 1, scale: 1, duration: 0.45, delay: t, ease: 'back.out(1.8)' }));
      t += 0.35;
    }
    if (f.note) {
      const el = q('[data-slot="note"]');
      if (el) track(gsap.fromTo(el, { opacity: 0, scale: 0.7 }, { opacity: 1, scale: 1, duration: 0.45, delay: t, ease: 'back.out(1.8)' }));
      t += 0.6;
    }
    if (f.carry) {
      const from = q(`[data-cell="${f.carry.from}"] [data-cell-text]`);
      const to = q(`[data-cell="${f.carry.to}"] [data-cell-text]`);
      if (from && to) {
        const a = from.getBoundingClientRect();
        const b = to.getBoundingClientRect();
        const k = scale || 1;
        track(gsap.fromTo(to, { x: (a.left - b.left) / k, y: (a.top - b.top) / k }, { x: 0, y: 0, duration: MOVE_S * 1.2, delay: t, ease: 'power2.inOut' }));
        t += MOVE_S * 1.2;
      }
    }
    for (const w of f.write ?? []) {
      const el = q(`[data-cell="${w.at}"] [data-cell-text]`);
      if (el) track(gsap.fromTo(el, { opacity: 0, scale: 0.6 }, { opacity: 1, scale: 1, duration: 0.4, delay: t, ease: 'back.out(2)' }));
    }
    if ((f.write ?? []).length) t += 0.35;
    for (const id of f.arrows ?? []) {
      const el = q(`[data-arrow="${id}"]`);
      const arc = el?.querySelector('[data-arc]');
      if (arc) track(gsap.fromTo(arc, { strokeDashoffset: 1 }, { strokeDashoffset: 0, duration: 0.5, delay: t, ease: 'power1.inOut' }));
      if (el) track(gsap.fromTo(el, { opacity: 0 }, { opacity: 1, duration: 0.3, delay: t }));
    }
    for (const b of f.badges ?? []) {
      const el = q(`[data-badge="${b.at}"]`);
      if (el) track(gsap.fromTo(el, { opacity: 0, y: 6 }, { opacity: 1, y: 0, duration: 0.4, delay: t }));
    }
    if (f.ledger) {
      const el = q('[data-ledger-latest]');
      if (el) track(gsap.fromTo(el, { opacity: 0, y: -6 }, { opacity: 1, y: 0, duration: 0.4, delay: t + 0.1 }));
    }
    if (f.ring) {
      const el = q('[data-ring]');
      if (el) track(gsap.fromTo(el, { opacity: 0, scale: 1.3 }, { opacity: 1, scale: 1, duration: 0.6, delay: t + 0.2, ease: 'power2.out' }));
    }
    if (f.tick) {
      const el = q('[data-tick]');
      if (el) track(gsap.fromTo(el, { opacity: 0, scale: 0.4 }, { opacity: 1, scale: 1, duration: 0.4, delay: t + 0.3, ease: 'back.out(2.5)' }));
    }
    return () => tweens.forEach((tw) => tw.progress(1).kill());
    // One run per move; the board state comes from the cursor.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cursorKey, room]);

  // A one-sided choice: its cell shakes.
  useLayoutEffect(() => {
    if (!lop || reducedMotion) return undefined;
    const el = rootRef.current?.querySelector<HTMLElement>(`[data-cell="${lop.cell}"] [data-cell-text]`);
    if (!el) return undefined;
    const tw = gsap.fromTo(el, { x: -5 }, { x: 0, duration: 0.5, ease: 'elastic.out(1.2, 0.3)' });
    return () => { tw.kill(); };
  }, [lop, miss?.key, reducedMotion]);

  const sharedSlot = !!layout.sideSlot && layout.sideSlot === layout.noteSlot;
  const slotStyle = (b: { x: number; y: number; w: number; h: number }): CSSProperties => ({ left: b.x, top: b.y, width: b.w, height: b.h });
  const showSide = state.side && (!sharedSlot || state.latest === 'side');
  const showNote = state.note && (!sharedSlot || state.latest === 'note');
  const start = Math.max(0, state.ledger.length - layout.ledger.keep);
  const visibleLedger = state.ledger.slice(start, start + layout.ledger.keep);

  const tables = scene.tables.map((t, i) => <Table key={t.id} t={t} g={layout.tables[i]} s={state} fonts={fonts} lop={lop} />);

  return (
    <div
      ref={rootRef}
      data-board-fit="stage"
      data-board-layout={room ? layout.mode : 'phone'}
      className="relative w-full overflow-hidden font-sans"
      style={{ height: room ? room.h : Math.ceil(layout.h * scale), background: 'var(--color-card)', color: 'var(--color-ink)' }}
    >
      <div
        className="absolute left-1/2 top-0"
        style={{ width: layout.w, height: layout.h, transform: `translateX(-50%) scale(${scale})`, transformOrigin: 'top center' }}
        role="img"
        aria-label={scene.title}
      >
        {layout.sideSlot && showSide ? (
          <div data-slot="side" className="absolute flex items-center justify-center rounded-[12px] font-bold leading-none whitespace-nowrap"
            style={{
              ...slotStyle(layout.sideSlot),
              fontSize: state.side && /\d/.test(state.side.text) ? fonts.chip : fonts.hint,
              color: state.side?.kind === 'hint' ? 'var(--color-hint-ink)' : 'var(--color-ink)',
              background: state.side?.kind === 'strip' ? 'var(--color-soft)' : 'color-mix(in srgb, var(--color-hint) 22%, var(--color-card))',
              border: '1.5px solid var(--color-line)',
            }}>
            {state.side?.text}
          </div>
        ) : null}
        {layout.noteSlot && showNote ? (
          <div data-slot="note" className="absolute flex items-center justify-center rounded-[12px] font-extrabold leading-none whitespace-nowrap"
            style={{
              ...slotStyle(layout.noteSlot),
              fontSize: fonts.note,
              color: 'var(--color-action-dark)',
              background: 'color-mix(in srgb, var(--color-action) 10%, var(--color-card))',
              border: '1.5px solid color-mix(in srgb, var(--color-action) 35%, transparent)',
            }}>
            {state.note}
          </div>
        ) : null}

        {clipped ? (
          <div className="absolute left-0 overflow-hidden" style={{ top: layout.picture.y, width: layout.w, height: layout.picture.h }}>
            <div className="absolute left-0" style={{ top: -layout.picture.y - cam, width: layout.w, height: layout.h + layout.pictureContentH, transition: reducedMotion ? undefined : 'top 600ms ease' }}>
              {tables}
            </div>
          </div>
        ) : tables}

        {visibleLedger.map((line, i) => {
          const box = layout.ledger.lines[i];
          if (!box) return null;
          const index = start + i;
          const latest = index === state.ledger.length - 1;
          const ticked = state.tick === index;
          return (
            <div key={index} {...(latest ? { 'data-ledger-latest': '' } : {})} className="absolute flex items-center gap-1 font-bold leading-none whitespace-nowrap"
              style={{ left: box.x, top: box.y, height: box.h, fontSize: fonts.ledger, color: ticked ? 'var(--color-success)' : 'var(--color-ink)', opacity: latest || ticked ? 1 : 0.65 }}>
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
