'use client';

/**
 * The money ledger board (Living Maths board 'ledger', design/living-maths/boards/money.md
 * Part A). Two money bars start at one left edge on one scale: the money that went out on
 * top, the money that came in below, each cut into one part per item. A drop line falls
 * from the end of the shorter bar and the piece of the longer bar past it is the gap: a
 * profit (action wash), a loss or a discount (star wash). The account book keeps the
 * lesson's lines, one column per bar (beside the bars on a wide box). A per cent is measured
 * on a copy of its base bar: cut into equal parts, or against a ruler of tens with a 1% card.
 *
 * Everything is placed by src/lib/living/ledger/layout.ts, the same numbers the truth rules
 * check, for the box it is given (--board-w, --board-h: the board sizing contract at the top
 * of src/components/living/LivingScene.tsx). Moves are GSAP tweens of transform and opacity
 * only; with reduced motion, or when not animating, everything simply appears.
 */

import { useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode, type RefObject } from 'react';
import gsap from 'gsap';
import type { LivingBoardProps } from '../boardViews';
import * as R from '@/lib/living/build/rational';
import { chipsDrawn, everyCursor, layoutState, ledgerStateAt, type LedgerState } from '@/lib/living/ledger/board';
import { PHONE, QUIET, RING_PAD, layoutFor, textWidth, type LedgerLayout } from '@/lib/living/ledger/layout';
import { money } from '@/lib/living/ledger/money';
import type { LedgerBar, LedgerItem, LedgerScene } from '@/lib/living/ledger/types';

const INK = 'var(--color-ink)';
const MUTED = 'var(--color-ink-muted)';
const HL = 'var(--color-hl)';
const OUT_FILL = 'var(--color-soft)';
const IN_FILL = 'var(--color-card)';
const IN_EDGE = 'var(--color-topic-parts-deep)';
const PROFIT_WASH = 'color-mix(in srgb, var(--color-action) 38%, var(--color-card))';
const LOSS_WASH = 'color-mix(in srgb, var(--color-star) 30%, var(--color-card))';
const PROFIT_INK = 'var(--color-action-dark)';
const LOSS_INK = 'var(--color-hint-ink)';

function washOf(scene: LedgerScene): { wash: string; ink: string } {
  return scene.gap.kind === 'profit' ? { wash: PROFIT_WASH, ink: PROFIT_INK } : { wash: LOSS_WASH, ink: LOSS_INK };
}

/** The pencil ring around an answer. */
function ringStyle(on: boolean): CSSProperties {
  return on
    ? { border: `2.5px solid ${INK}`, borderRadius: 9999, padding: `0 ${RING_PAD - 2.5}px` }
    : { padding: `0 ${RING_PAD}px` };
}

/** The words a screen reader hears for the board as it stands. */
function summaryOf(scene: LedgerScene, st: LedgerState): string {
  const parts: string[] = [];
  const entries = new Map(scene.book.map((e) => [e.id, e]));
  for (const b of scene.bars) {
    if (!st.shown.has(b.id)) continue;
    const lines = st.book.map((id) => entries.get(id)).filter((e) => e && e.col === b.side).map((e) => e?.text);
    const total = st.totals.has(b.id) ? ` ${money(b.total)}` : ' not known yet';
    parts.push(`${b.name}${total}${lines.length ? `: ${lines.join(', ')}` : ''}.`);
  }
  if (st.gap) parts.push(`${scene.gap.kind === 'profit' ? 'Profit' : scene.gap.kind === 'loss' ? 'Loss' : 'Discount'} ${money(scene.gap.value)}.`);
  const work = st.book.map((id) => entries.get(id)).filter((e) => e && e.col === 'work').map((e) => e?.text);
  if (work.length) parts.push(`Working: ${work.join('; ')}.`);
  if (st.ring) parts.push(`Answer: ${scene.answer.text}.`);
  return parts.join(' ');
}

function useBoxSize(ref: RefObject<HTMLDivElement | null>): { w: number; h: number } {
  const [size, setSize] = useState({ w: PHONE.w, h: PHONE.h });
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const read = () => {
      const w = Math.round(el.clientWidth);
      const h = Math.round(el.clientHeight);
      if (w > 0 && h > 0) setSize((s) => (s.w === w && s.h === h ? s : { w, h }));
    };
    read();
    const ro = new ResizeObserver(read);
    ro.observe(el);
    return () => ro.disconnect();
  }, [ref]);
  return size;
}

export default function LedgerBoard({ scene, cursor, cursorKey, animate, reducedMotion }: LivingBoardProps<LedgerScene>) {
  const rootRef = useRef<HTMLDivElement>(null);
  const box = useBoxSize(rootRef);
  const st = useMemo(() => ledgerStateAt(scene, cursor), [scene, cursor]);
  const prev = useMemo(() => {
    const all = everyCursor(scene);
    const i = all.findIndex((c) => c.line === cursor.line && c.frame === cursor.frame);
    return ledgerStateAt(scene, all[Math.max(0, i - 1)] ?? all[0]);
  }, [scene, cursor]);
  const ls = layoutState(scene, st);

  // The layout for the box; if this box is a size the scene does not fit, the phone layout
  // (always checked) drawn to fit the box.
  let lay: LedgerLayout = layoutFor(scene, box.w, box.h, ls);
  let zoom = 1;
  if (lay.problems.length > 0) {
    lay = layoutFor(scene, PHONE.w, PHONE.h, ls);
    zoom = Math.min(box.w / PHONE.w, box.h / PHONE.h);
  }

  // Moves: what is new at this cursor slides, draws or pops in.
  useLayoutEffect(() => {
    const root = rootRef.current;
    if (!root || !animate || reducedMotion) return;
    const els = Array.from(root.querySelectorAll<HTMLElement>('[data-new]'));
    const tweens: gsap.core.Tween[] = [];
    for (const el of els) {
      const kind = el.dataset.new;
      if (kind === 'part') tweens.push(gsap.from(el, { x: 28, opacity: 0, duration: 0.5, ease: 'power2.out' }));
      else if (kind === 'row' || kind === 'total' || kind === 'name') tweens.push(gsap.from(el, { opacity: 0, x: -8, duration: 0.45, delay: 0.15 }));
      else if (kind === 'gap') tweens.push(gsap.from(el, { scaleX: 0, transformOrigin: 'left center', duration: 0.55, ease: 'power2.out' }));
      else if (kind === 'drop') tweens.push(gsap.from(el, { scaleY: 0, transformOrigin: 'top center', duration: 0.45 }));
      else if (kind === 'ring') tweens.push(gsap.from(el, { scale: 0.7, opacity: 0, duration: 0.6, delay: 0.3, ease: 'back.out(2)' }));
      else if (kind === 'chip') tweens.push(gsap.from(el, { scale: 0.9, opacity: 0, duration: 0.4 }));
      else if (kind === 'copy') {
        const dx = Number(el.dataset.dx ?? 0);
        const dy = Number(el.dataset.dy ?? 0);
        tweens.push(gsap.from(el, { x: dx, y: dy, duration: 0.7, ease: 'power2.inOut' }));
      } else tweens.push(gsap.from(el, { opacity: 0, duration: 0.45 }));
    }
    return () => { for (const t of tweens) t.progress(1).kill(); };
  }, [cursorKey, animate, reducedMotion]);

  const { wash, ink: gapInk } = washOf(scene);
  const barOf = (id: string) => scene.bars.find((b) => b.id === id) as LedgerBar;
  const shortBar = barOf(scene.gap.short);
  const longBar = barOf(scene.gap.long);
  const sx = lay.x0 + R.toNumber(shortBar.total) * lay.scale;
  const lx = lay.x0 + R.toNumber(longBar.total) * lay.scale;
  const rowOf = (id: string) => lay.bars.find((r) => r.bar === id);
  const entries = new Map(scene.book.map((e) => [e.id, e]));
  const said = st.frame?.say ?? '';
  const summary = summaryOf(scene, st);
  const newIf = (now: boolean, before: boolean, kind: string) => (now && !before ? { 'data-new': kind } : {});

  const barEls = scene.bars.map((b) => {
    const r = rowOf(b.id);
    if (!r || !st.shown.has(b.id)) return null;
    const out = b.side === 'out';
    const len = R.toNumber(b.total) * lay.scale;
    const unknown = b.items.length === 0;
    // Every part carries its value once it is in: inside it, or under it when it is too thin
    // (placed by the layout, the same numbers the truth rules check).
    const parts = b.items.map((it: LedgerItem) => {
      const pc = r.pieces.find((p) => p.item === it.id);
      if (!pc || !st.added.has(it.id)) return null;
      const { x, w } = pc;
      const text = pc.inside ? pc.text : '';
      const lit = st.hl.has(it.id);
      // The gap's wash, on the part of this bar past the shorter bar's end.
      const fill = out ? OUT_FILL : IN_FILL;
      const cut = st.gap && b.id === scene.gap.long ? Math.max(0, Math.min(1, (sx - x) / w)) : 1;
      const bg = lit ? HL : cut < 1 ? `linear-gradient(to right, ${fill} ${cut * 100}%, ${wash} ${cut * 100}%)` : fill;
      return (
        <div key={it.id} {...newIf(st.added.has(it.id), prev.added.has(it.id), 'part')}
          className="absolute flex items-center justify-center overflow-hidden font-extrabold"
          style={{
            left: x, top: r.barY, width: w, height: r.barH, fontSize: lay.row,
            // Centred in its room: clear of the drop line when the line falls through this part.
            paddingLeft: pc.roomX - x, paddingRight: x + w - pc.roomX - pc.roomW,
            background: bg,
            borderTop: `2px solid ${out ? INK : IN_EDGE}`, borderBottom: `2px solid ${out ? INK : IN_EDGE}`,
            borderLeft: `2px solid ${out ? INK : IN_EDGE}`,
            borderRight: x + w >= lay.x0 + len - 0.5 ? `2px solid ${out ? INK : IN_EDGE}` : 'none',
          }}>
          {text}
        </div>
      );
    });
    const callouts = r.calloutY === null ? [] : r.pieces.filter((pc) => !pc.inside && st.added.has(pc.item)).map((pc) => (
      <div key={`v-${pc.item}`} {...newIf(true, prev.added.has(pc.item), 'row')}>
        <div className="absolute" aria-hidden="true"
          style={{ left: pc.x + pc.w / 2 - 1, top: (r.calloutY as number), width: 0, height: 5, borderLeft: `2px solid ${out ? INK : IN_EDGE}` }} />
        <div className="absolute whitespace-nowrap font-extrabold"
          style={{ left: pc.labelX, top: (r.calloutY as number) + 4, zIndex: 1, fontSize: lay.row, lineHeight: `${lay.row + 4}px`, color: INK, background: st.hl.has(pc.item) ? HL : 'var(--color-card)', borderRadius: 4 }}>
          {pc.text}
        </div>
      </div>
    ));
    const chips = chipsDrawn(st, r).map((g) => ({ g, c: scene.chips.find((c) => c.id === g.chip) }));
    const ringed = st.ring && scene.answer.kind === 'total' && scene.answer.bar === b.id;
    return (
      <div key={b.id}>
        <div {...newIf(st.shown.has(b.id), prev.shown.has(b.id), 'name')} className="absolute whitespace-nowrap font-bold"
          style={{ left: lay.x0, top: r.nameY + (r.nameH - QUIET) / 2 - 2, fontSize: QUIET, color: MUTED, lineHeight: 1.2 }}>
          {b.name}
        </div>
        {chips.map(({ g, c }) => (
          <div key={g.chip} {...newIf(true, prev.chips.has(g.chip) && prev.added.has(g.item), 'chip')} className="absolute whitespace-nowrap rounded-full font-extrabold"
            style={{ left: g.x, top: r.nameY + 1, height: r.nameH - 2, zIndex: 1, fontSize: lay.row, lineHeight: `${r.nameH - 4}px`, padding: '0 7px', color: INK, background: 'var(--color-soft)', border: '1.5px solid var(--color-line)' }}>
            {c?.text}
          </div>
        ))}
        {st.totals.has(b.id) ? (
          <div {...(!prev.totals.has(b.id) ? { 'data-new': 'total' } : ringed && !prev.ring ? { 'data-new': 'ring' } : {})} className="absolute whitespace-nowrap font-extrabold"
            style={{ left: r.totalX, top: r.nameY + (r.nameH - lay.big * 1.25) / 2, zIndex: 1, fontSize: lay.big, lineHeight: 1.2, color: INK, background: 'var(--color-card)', borderRadius: 9999, ...ringStyle(ringed) }}>
            {money(b.total)}
          </div>
        ) : null}
        {unknown ? (
          <div className="absolute" style={{ left: lay.x0, top: r.barY, width: len, height: r.barH, border: '2px dashed var(--color-line)', borderRadius: 2 }} />
        ) : null}
        {parts}
        {callouts}
      </div>
    );
  });

  // The gap: a wash over the longer bar past the shorter bar's end, a brace under the bars.
  const longRow = rowOf(longBar.id);
  const firstRow = lay.bars[0];
  const gapRinged = st.ring && scene.answer.kind === 'gap';
  const gapEls = (
    <>
      {st.drop ? (
        <div {...newIf(st.drop, prev.drop, 'drop')} className="absolute" aria-hidden="true"
          style={{ left: sx - 1, top: firstRow.barY - 4, width: 0, height: lay.braceY + 10 - firstRow.barY, borderLeft: '2px dashed var(--color-line)' }} />
      ) : null}
      {st.gap && longRow ? (
        <>
          {longBar.items.length === 0 ? (
            <div {...newIf(st.gap, prev.gap, 'gap')} className="absolute" aria-hidden="true"
              style={{ left: sx, top: longRow.barY + 2, width: lx - sx, height: longRow.barH - 4, background: wash }} />
          ) : null}
          <div {...newIf(st.gap, prev.gap, 'gap')} className="absolute" aria-hidden="true"
            style={{ left: sx, top: lay.braceY + 1, width: lx - sx, height: 7, borderLeft: `2px solid ${gapInk}`, borderRight: `2px solid ${gapInk}`, borderBottom: `2px solid ${gapInk}` }} />
          <div {...(!prev.gap ? { 'data-new': 'row' } : gapRinged && !prev.ring ? { 'data-new': 'ring' } : {})} className="absolute whitespace-nowrap font-extrabold"
            style={{ left: lay.gapX, top: lay.braceY + 8, fontSize: lay.big, lineHeight: 1.2, color: gapInk, ...ringStyle(gapRinged) }}>
            {money(scene.gap.value)}
          </div>
        </>
      ) : null}
    </>
  );

  // The book: rows placed by the layout; the check's tick after its row.
  const cardRinged = st.ring && scene.answer.kind === 'card';
  const rowEls = lay.rows.map((r) => {
    const e = entries.get(r.entry);
    const lit = st.hl.has(r.entry);
    const ticked = st.ticks.has(r.entry);
    const isNew = !prev.book.includes(r.entry) && !r.entry.startsWith('others');
    return (
      <div key={r.entry} {...(isNew ? { 'data-new': 'row' } : {})} className="absolute whitespace-nowrap font-extrabold"
        style={{ left: r.x, top: r.y, fontSize: r.px, lineHeight: `${lay.rowH}px`, color: e?.kind === 'note' || e?.kind === 'count' ? MUTED : INK }}>
        {cardRinged && r.entry === scene.answer.entry ? (
          <span style={{ ...ringStyle(true), background: lit ? HL : undefined }}>{r.text}</span>
        ) : (
          <span style={{ background: lit ? HL : undefined, borderRadius: 4, padding: '0 2px' }}>{r.text}</span>
        )}
        {ticked ? <span aria-hidden="true" style={{ color: 'var(--color-success)', marginLeft: 6 }}>✓</span> : null}
      </div>
    );
  });
  const colEls = lay.columns.map((c) => (
    <div key={`${c.col}-${c.y}`} className="absolute whitespace-nowrap font-bold"
      style={{ left: c.x, top: c.y, fontSize: QUIET, color: MUTED, lineHeight: 1.3 }}>
      {c.title}
    </div>
  ));

  // The per-cent panel.
  let panelEls: ReactNode = null;
  const pc = scene.percent;
  if (pc && lay.panel) {
    const P = lay.panel;
    const base = barOf(pc.base);
    const baseW = R.toNumber(base.total) * lay.scale;
    const gapW = R.toNumber(scene.gap.value) * lay.scale;
    const k = pc.route === 'fraction' ? pc.k : 10;
    const cuts = st.cut && pc.route !== 'chain' ? Array.from({ length: k - 1 }, (_, i) => (i + 1) * (baseW / k)) : [];
    const works = st.book.map((id) => entries.get(id)).filter((e) => e && e.col === 'work');
    const work = works[works.length - 1];
    const before = !(st.card && scene.card) ? works[works.length - 2] : undefined;
    const pctRinged = st.ring && scene.answer.kind === 'percent';
    const showCopy = st.slide || (pc.route === 'chain' && st.card);
    const ruler = pc.route === 'onePercent';
    panelEls = (
      <div className="absolute inset-0" aria-hidden="true">
        <div className="absolute" style={{ left: lay.x0, top: P.stripY, width: baseW, height: P.stripH, background: OUT_FILL, border: `2px solid ${INK}` }} />
        {cuts.map((x, i) => (
          <div key={i} {...newIf(st.cut, prev.cut, 'drop')} className="absolute"
            style={{ left: lay.x0 + x - 1, top: P.stripY + (ruler && (i + 1) % 5 !== 0 ? P.stripH / 2 : 0), width: 0, height: ruler && (i + 1) % 5 !== 0 ? P.stripH / 2 : P.stripH, borderLeft: `1.5px solid ${INK}` }} />
        ))}
        {ruler && st.cut ? (
          <>
            {[0, 50, 100].map((p) => (
              <div key={p} className="absolute whitespace-nowrap font-bold"
                style={{ left: lay.x0 + (baseW * p) / 100 - (p === 0 ? 0 : p === 100 ? textWidth(`${p}%`, QUIET) : textWidth(`${p}%`, QUIET) / 2), top: P.stripY - 17, fontSize: QUIET, lineHeight: 1, color: MUTED }}>
                {p}%
              </div>
            ))}
          </>
        ) : null}
        {showCopy ? (
          <div {...newIf(showCopy, prev.slide || (pc.route === 'chain' && prev.card), 'copy')}
            data-dx={sx - lay.x0} data-dy={(longRow ? longRow.barY : 0) - P.copyY}
            className="absolute" style={{ left: lay.x0, top: P.copyY, width: gapW, height: P.stripH, background: wash, border: `2px solid ${gapInk}` }} />
        ) : null}
        {st.ring && pctRinged ? (
          <div {...newIf(true, prev.ring, 'ring')} className="absolute whitespace-nowrap font-extrabold"
            style={{ left: P.pctX, top: P.copyY + P.stripH / 2 - lay.row * 0.62, fontSize: lay.row, lineHeight: 1.2, color: gapInk, ...ringStyle(true) }}>
            {scene.answer.text}
          </div>
        ) : null}
        {st.card && scene.card ? (
          <div {...newIf(st.card, prev.card, 'card')} className="absolute whitespace-nowrap rounded-[10px] font-extrabold"
            style={{ left: P.box.x, top: P.cardY, fontSize: lay.row, lineHeight: `${lay.rowH - 4}px`, padding: '0 7px', border: `2px solid ${INK}`, background: 'var(--color-card)', color: INK }}>
            {scene.card}
          </div>
        ) : null}
        {before ? (
          <div key={before.id} className="absolute whitespace-nowrap font-extrabold"
            style={{ left: P.box.x, top: P.cardY, fontSize: lay.row, lineHeight: `${lay.rowH}px`, color: MUTED }}>
            {before.text}
          </div>
        ) : null}
        {work ? (
          <div key={work.id} {...(prev.book.includes(work.id) ? {} : { 'data-new': 'row' })} className="absolute whitespace-nowrap font-extrabold"
            style={{ left: P.box.x, top: P.workY, fontSize: lay.row, lineHeight: `${lay.rowH}px`, color: INK }}>
            <span style={{ background: st.hl.has(work.id) ? HL : undefined, borderRadius: 4, padding: '0 2px' }}>{work.text}</span>
            {st.ticks.has(work.id) ? <span style={{ color: 'var(--color-success)', marginLeft: 6 }}>✓</span> : null}
          </div>
        ) : null}
      </div>
    );
  }

  return (
    <div
      ref={rootRef}
      data-board-fit="stage"
      data-board-layout={lay.mode}
      className="relative w-full select-none overflow-hidden bg-card font-sans text-ink"
      style={{ height: 'var(--board-h, 288px)' }}
    >
      <div
        role="img"
        aria-label={`${scene.title}. ${said}`}
        className="absolute left-0 top-0"
        style={{ width: lay.w, height: lay.h, transform: zoom !== 1 ? `scale(${zoom})` : undefined, transformOrigin: 'top left' }}
      >
        {st.note && lay.noteY !== null ? (
          <div className="absolute overflow-hidden text-ellipsis whitespace-nowrap font-bold"
            style={{ left: lay.x0, top: lay.noteY, width: lay.right - lay.x0, fontSize: QUIET, lineHeight: 1.3, color: MUTED }}>
            {st.note}
          </div>
        ) : null}
        {barEls}
        {gapEls}
        {lay.mode === 'column' && !lay.panel ? (
          <div className="absolute" style={{ left: lay.book.x, top: lay.book.y - 3, width: lay.book.w, height: 0, borderTop: '1.5px solid var(--color-line)' }} />
        ) : null}
        {lay.mode === 'side' ? (
          <div className="absolute" style={{ left: lay.book.x - 6, top: lay.book.y, width: 0, height: lay.book.h, borderLeft: '1.5px solid var(--color-line)' }} />
        ) : null}
        {colEls}
        {rowEls}
        {panelEls}
      </div>
      <p className="sr-only">{summary}</p>
    </div>
  );
}
