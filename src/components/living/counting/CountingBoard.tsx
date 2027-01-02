'use client';

/**
 * The counting boxes board (Living Maths, board 'counting'; design
 * design/living-maths/boards/counting-boxes.md). Four pictures, one per scene:
 *   - the range strip (odd, even or multiples between two bounds), with the fence-post card
 *   - digit slots (how many n-digit numbers; numbers formed from given digits), and the
 *     same boxes for the greatest number
 *   - page bands (digits used to number a book)
 *   - the listing grid (the digit hunt; the check for small counts)
 *   - dots on a ring, each joined to the ones after it (pairs: handshakes, matches)
 * Rows of working are written under the picture, down the page, as on every board.
 *
 * The board fills its box (`data-board-fit="stage"`: --board-w × --board-h). Everything the
 * scene will show is laid out from the start (./layout.ts), at the largest size that fits,
 * so nothing shifts while the lesson plays: a phone gets 20 to 24 px numbers, a laptop
 * about twice that. Moves fade and draw in with GSAP (only transform, opacity and stroke
 * offsets); with reduced motion, or a step back, each move is simply shown.
 */

import { useLayoutEffect, useMemo, useRef, useState, type RefObject } from 'react';
import gsap from 'gsap';
import type { LivingBoardProps } from '../boardViews';
import { topicFamilyClasses } from '@/data/topicColors';
import { countBoardAt, type CountBoardState } from '@/lib/living/counting/state';
import { tokenKey, type CountAsk, type CountMiss, type CountRow, type CountScene } from '@/lib/living/counting/types';
import { bandsGeom, boardLayout, cardGeom, estimate, gridGeom, huntNote, pairsGeom, slotsGeom, stripGeom, PAIR_GAP, TOKEN_GAP, type BoardLayout, type Measure } from './layout';
import RangeStrip, { FenceCard } from './RangeStrip';
import SlotRow from './SlotRow';
import PageBands from './PageBands';
import ListGrid from './ListGrid';
import PairsRing from './PairsRing';

const NUMBER = topicFamilyClasses('number');

/** Text widths in the board's own font, once the page can measure (an estimate until then). */
function useMeasure(ref: RefObject<HTMLElement>): Measure {
  const [measure, setMeasure] = useState<Measure>(() => estimate);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    let live = true;
    const make = () => {
      if (!live) return;
      const ctx = document.createElement('canvas').getContext('2d');
      if (!ctx) return;
      const family = getComputedStyle(el).fontFamily;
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
  }, [ref]);
  return measure;
}

/** Everything showing, as the keys the drawing tags its pieces with (data-k). */
function keysOf(s: CountBoardState): Set<string> {
  const k = new Set<string>(s.shown);
  if (s.hops) k.add('hops');
  if (s.shaded) k.add('runs');
  if (s.card) k.add('card');
  s.dropped.forEach((b) => k.add('dropped:' + b));
  s.counted.forEach((b) => k.add('counted:' + b));
  s.example.forEach((_, b) => k.add('example:' + b));
  s.placed.forEach((_, b) => k.add('placed:' + b));
  s.struck.forEach((c) => k.add('struck:' + c));
  s.tally.forEach((_, c) => k.add('tally:' + c));
  s.ringRows.forEach((r) => k.add('ring:' + r));
  s.ticks.forEach((t) => k.add('tick:' + t));
  s.rows.forEach((r) => k.add('row:' + r));
  return k;
}

/** The token a ring goes round: the row's result (its last number). */
function resultToken(r: CountRow): string | undefined {
  for (let i = r.tokens.length - 1; i >= 0; i--) if (r.tokens[i].role === 'num') return r.tokens[i].id;
  return undefined;
}

export default function CountingBoard({ scene, cursor, cursorKey, animate, reducedMotion, miss }: LivingBoardProps<CountScene>) {
  const rootRef = useRef<HTMLDivElement>(null);
  const [box, setBox] = useState<{ w: number; h: number }>({ w: 340, h: 300 });
  const measure = useMeasure(rootRef);

  useLayoutEffect(() => {
    const el = rootRef.current;
    if (!el) return undefined;
    const read = () => {
      const w = el.clientWidth;
      const h = el.clientHeight;
      setBox((b) => (b.w === w && b.h === h ? b : { w: w || 340, h: h || 300 }));
    };
    read();
    const ro = new ResizeObserver(read);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const L = useMemo(() => boardLayout(scene, box.w, box.h, measure), [scene, box.w, box.h, measure]);
  const state = useMemo(() => countBoardAt(scene, cursor), [scene, cursor]);
  const rows = useMemo(() => new Map(scene.rows.map((r) => [r.id, r])), [scene]);
  const lop: CountMiss | null = miss ? (miss.ask as CountAsk).lopsided?.[miss.choice] ?? null : null;

  // ── Moves ──
  const prevRef = useRef<CountBoardState | null>(null);
  const keyRef = useRef<number | null>(null);
  useLayoutEffect(() => {
    const root = rootRef.current;
    const prev = prevRef.current;
    prevRef.current = state;
    const isNew = keyRef.current !== cursorKey;
    keyRef.current = cursorKey;
    if (!root || !animate || reducedMotion || !isNew || !prev) return undefined;
    const before = keysOf(prev);
    const fresh = Array.from(keysOf(state)).filter((k) => !before.has(k));
    const tweens: gsap.core.Animation[] = [];
    let order = 0;
    for (const k of fresh) {
      const els = Array.from(root.querySelectorAll<HTMLElement | SVGElement>(`[data-k="${CSS.escape(k)}"]`));
      if (els.length === 0) continue;
      const delay = 0.08 * order++;
      if (k === 'hops') {
        const arcs = Array.from(root.querySelectorAll<SVGPathElement>('[data-arc]'));
        tweens.push(gsap.fromTo(els, { opacity: 0 }, { opacity: 1, duration: 0.2, delay }));
        tweens.push(gsap.fromTo(arcs, { strokeDashoffset: 1 }, { strokeDashoffset: 0, duration: 0.35, stagger: 0.15, delay, ease: 'power1.inOut' }));
      } else if (k.startsWith('struck:')) {
        tweens.push(gsap.fromTo(els, { scaleX: 0 }, { scaleX: 1, duration: 0.35, delay, ease: 'power1.inOut' }));
      } else if (k.startsWith('ring:')) {
        tweens.push(gsap.fromTo(els, { scale: 0.4, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.6, delay: delay + 0.2, ease: 'back.out(2)' }));
      } else if (k.startsWith('tick:')) {
        tweens.push(gsap.fromTo(els, { scale: 0.3, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.4, delay: delay + 0.3, ease: 'back.out(2.5)' }));
      } else if (k.startsWith('counted:') || k.startsWith('placed:')) {
        tweens.push(gsap.fromTo(els, { scale: 0.6, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.35, delay: delay + 0.25, ease: 'back.out(2)' }));
      } else if (k === 'card') {
        tweens.push(gsap.fromTo(els, { x: L.u, opacity: 0 }, { x: 0, opacity: 1, duration: 0.45, delay, ease: 'power2.out' }));
      } else if (k.startsWith('row:')) {
        tweens.push(gsap.fromTo(els, { x: -L.u * 0.5, opacity: 0 }, { x: 0, opacity: 1, duration: 0.5, delay, ease: 'power2.out' }));
      } else {
        tweens.push(gsap.fromTo(els, { y: -L.u * 0.35, opacity: 0 }, { y: 0, opacity: 1, duration: 0.42, delay, stagger: 0.06, ease: 'power2.out' }));
      }
    }
    return () => tweens.forEach((t) => t.progress(1).kill());
  }, [cursorKey, state, animate, reducedMotion, L.u]);

  // When even the smallest size does not fit the box (a phone), the board moves up so the
  // newest row of working, and the check under it, stay in view; never past its own end.
  let lastLine = -1;
  L.lines.forEach((line, li) => { if (line.some((id) => state.rows.has(id))) lastLine = li; });
  const camY = L.height <= box.h || lastLine < 0
    ? 0
    : Math.max(box.h - L.height, Math.min(0, box.h - (L.ledgerY + (lastLine + 1) * L.lineH + Math.round(L.pad / 2))));

  const frameNow = cursor.frame >= 0 ? scene.lines[cursor.line]?.frames[cursor.frame] : undefined;
  const label = frameNow ? `${scene.title}. ${frameNow.say}` : scene.title;

  return (
    <div
      ref={rootRef}
      className={`relative overflow-hidden bg-paper font-display text-ink ${NUMBER.scope}`}
      style={{ width: '100%', height: 'var(--board-h, 300px)' }}
      data-board-fit="stage"
      data-layout={L.wide ? 'stage' : 'phone'}
      data-fits={L.fits ? 'yes' : 'no'}
      data-u={L.u}
      role="img"
      aria-label={label}
    >
      <div
        className="absolute inset-0"
        style={{ transform: camY ? `translateY(${camY}px)` : undefined, transition: animate && !reducedMotion ? 'transform 500ms ease-in-out' : undefined }}
      >
        <div className="absolute" style={{ left: L.pad, top: L.pad, width: L.pictureW }}>
          <Picture scene={scene} state={state} L={L} measure={measure} miss={lop} />
        </div>
        <Side scene={scene} state={state} L={L} measure={measure} />
        <Ledger scene={scene} state={state} L={L} rows={rows} />
      </div>
    </div>
  );
}

function Picture({ scene, state, L, measure, miss }: { scene: CountScene; state: CountBoardState; L: BoardLayout; measure: Measure; miss: CountMiss | null }) {
  const { u, f } = L;
  if (scene.shape === 'range') {
    const g = stripGeom(scene, L.pictureW, u, f);
    return <RangeStrip scene={scene} state={state} g={g} f={f} u={u} measure={measure} dim={state.card} miss={miss} />;
  }
  if (scene.shape === 'slots' || scene.shape === 'greatest') {
    const g = slotsGeom(scene, L.pictureW, u, f, measure);
    return <SlotRow scene={scene} state={state} g={g} f={f} u={u} width={L.pictureW} miss={miss} />;
  }
  if (scene.shape === 'pages') {
    const g = bandsGeom(scene, u, f, measure);
    return <PageBands scene={scene} state={state} g={g} f={f} u={u} miss={miss} />;
  }
  if (scene.shape === 'pairs') {
    const g = pairsGeom(scene, L.pictureW, u, f);
    return <PairsRing scene={scene} state={state} g={g} f={f} u={u} />;
  }
  // The digit hunt: the units band, then the tens band.
  const h = scene.hunt!;
  return (
    <div className="flex flex-col" style={{ gap: Math.round(u * 0.35) }}>
      {h.bands.map((b) => {
        const notes = new Map(b.struck.map((s) => [s.n, huntNote(s.factors[0], s.factors[1])]));
        const g = gridGeom(b.chips, L.pictureW, u, f, measure, true, Array.from(notes.values()));
        return (
          <div key={b.id} data-k={'list:' + b.id} style={{ visibility: state.shown.has('list:' + b.id) ? 'visible' : 'hidden' }}>
            <p className="font-bold leading-none text-ink-muted" style={{ fontSize: f.label, height: Math.round(f.label * 1.4) }}>
              {b.id === 'units' ? 'units place' : 'tens place'}
            </p>
            <ListGrid list={b.id} numbers={b.chips} state={state} g={g} f={f} notes={notes} />
          </div>
        );
      })}
    </div>
  );
}

/** The card: the fence post, or the check's list. Beside the rows on the stage; over the picture on a phone. */
function Side({ scene, state, L, measure }: { scene: CountScene; state: CountBoardState; L: BoardLayout; measure: Measure }) {
  if (!L.side) return null;
  const { u, f } = L;
  const s = L.side;
  const list = L.checkList;
  const listShown = !!list && state.shown.has('list:' + list.id);
  const g = list ? gridGeom(list.numbers, s.w - u, u, f, measure, true) : null;
  const ticked = !!list && state.ticks.has('list:' + list.id);
  const cardW = scene.shape === 'range' ? Math.min(s.w, cardGeom(scene, u, f, measure).width) : 0;
  const cardH = scene.shape === 'range' ? cardGeom(scene, u, f, measure).height : 0;
  return (
    <>
      {scene.shape === 'range' && (
        <div data-k="card" className="absolute" style={{ left: s.x + s.w - cardW, top: s.y, width: cardW, height: cardH, visibility: state.card ? 'visible' : 'hidden' }}>
          <FenceCard scene={scene} f={f} u={u} w={cardW} />
        </div>
      )}
      {list && g && (
        <div
          data-k={'list:' + list.id}
          className="absolute rounded-xl border-2 border-line bg-card shadow-sm"
          style={{ left: s.x, top: s.y, width: s.w, height: s.h, padding: Math.round(u * 0.5), visibility: listShown ? 'visible' : 'hidden' }}
        >
          <ListGrid list={list.id} numbers={list.numbers} state={state} g={g} f={f} />
          <span data-k={'tick:list:' + list.id} aria-hidden="true" className="absolute font-extrabold text-success" style={{ right: Math.round(u * 0.3), bottom: Math.round(u * 0.1), fontSize: f.num, visibility: ticked ? 'visible' : 'hidden' }}>✓</span>
        </div>
      )}
    </>
  );
}

function Ledger({ scene, state, L, rows }: { scene: CountScene; state: CountBoardState; L: BoardLayout; rows: Map<string, CountRow> }) {
  const { u, f } = L;
  const ringed = new Set(state.ringRows);
  // The row the scene rings: its result keeps the ring's room from the start, so nothing moves.
  const ringRow = scene.lines.flatMap((l) => l.frames).find((fr) => fr.ringRow)?.ringRow;
  const ringRoom = ringRow ? rows.get(ringRow) : undefined;
  const roomFor = ringRoom ? resultToken(ringRoom) : undefined;
  return (
    <div className="absolute" style={{ left: L.ledgerX, top: L.ledgerY, width: L.ledgerW }}>
      {L.lines.map((line, li) => (
        <div key={li} className="flex items-center" style={{ height: L.lineH, columnGap: Math.round(u * PAIR_GAP) }}>
          {line.map((id) => {
            const r = rows.get(id)!;
            const on = state.rows.has(id);
            const fresh = state.fresh.has(id);
            const res = ringed.has(id) ? resultToken(r) : undefined;
            const old = on && !fresh && !ringed.has(id);
            return (
              <div
                key={id}
                data-k={'row:' + id}
                data-row={id}
                className={`flex items-center whitespace-nowrap font-extrabold ${fresh ? 'hl mint hl-wipe' : ''}`}
                style={{ columnGap: Math.round(u * TOKEN_GAP), visibility: on ? 'visible' : 'hidden', opacity: old ? 0.72 : 1, transition: 'opacity 400ms' }}
              >
                {r.tokens.map((t) => {
                  const lit = state.lit.has(tokenKey(id, t.id));
                  const isRes = t.id === res;
                  return (
                    <span
                      key={t.id}
                      data-token={tokenKey(id, t.id)}
                      className={`relative leading-none ${t.role === 'label' ? 'font-bold text-ink-muted' : t.role === 'op' ? 'text-ink-muted' : 'text-ink'} ${lit ? 'hl' : ''}`}
                      style={{ fontSize: t.role === 'label' ? f.label : f.num, marginLeft: id === ringRow && t.id === roomFor ? Math.round(u * 0.55) : undefined, marginRight: id === ringRow && t.id === roomFor ? Math.round(u * 0.3) : undefined }}
                    >
                      {t.text}
                      {isRes && (
                        <span
                          data-k={'ring:' + id}
                          aria-hidden="true"
                          className="pointer-events-none absolute rounded-full border-[3px] border-action"
                          style={{ left: -Math.round(u * 0.28), right: -Math.round(u * 0.28), top: -Math.round(u * 0.22), bottom: -Math.round(u * 0.22) }}
                        />
                      )}
                    </span>
                  );
                })}
                <span
                  data-k={'tick:' + id}
                  aria-hidden="true"
                  className="font-extrabold text-success"
                  style={{ fontSize: f.num, marginLeft: Math.round(u * 0.15), visibility: state.ticks.has(id) ? 'visible' : 'hidden', display: state.ticks.has(id) || isTicked(scene, id) ? undefined : 'none' }}
                >
                  ✓
                </span>
              </div>
            );
          })}
        </div>
      ))}
    </div>
  );
}

/** A row the scene ticks at some point (its tick's room is kept from the start). */
function isTicked(scene: CountScene, id: string): boolean {
  return scene.lines.some((l) => l.frames.some((fr) => fr.tick === id));
}
