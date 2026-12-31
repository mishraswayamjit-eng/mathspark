'use client';

/**
 * The geometry board (Living Maths board 6): a "twin stage". The shape sits on a stage at
 * the top and moves there (rows of squares slide in, a walker goes round the edge, the
 * corners of a box turn over onto a triangle, an arm sweeps a protractor, the corners of a
 * triangle are torn off onto a straight line). Underneath, one row of working per idea
 * flows down. Numbers fly from the shape's labels into the working, and the result flies
 * back up onto the shape.
 *
 * Everything drawn comes from the board state after the current move
 * (src/lib/living/geometry/state.ts), so stepping back, pausing or reduced motion simply
 * shows the finished picture. Moving forward, GSAP plays the move from the last state to
 * this one, with transform and opacity (and SVG attributes for turning pieces). With
 * reduced motion nothing moves: a piece that turned shows a faint outline of where it was.
 *
 * Two layouts (the board sizing contract, src/components/living/LivingScene.tsx):
 *   - a box narrower than 560 px (a phone, the practice sheet, the developer gallery):
 *     the shape on a fixed-height strip over the working, as it always was.
 *   - the wide lesson stage: the board fills the box (`--board-h` high). The shape is drawn
 *     as big as the room allows, in proportion (its labels from 17 to 30 px), on graph
 *     paper, with the working under it, or beside it in a box wide enough for both
 *     (stageLayout below). Everything on the shape is in the drawing's own units (its
 *     viewBox), so it scales as one and nothing moves relative to anything else.
 */

import { useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import gsap from 'gsap';
import type { LivingBoardProps } from '../boardViews';
import { geoStateAt, itemById, measureKnown, toPx, type GeoState } from '@/lib/living/geometry/state';
import { numText, valueText } from '@/lib/living/geometry/numbers';
import type { GeoAsk, GeoScene, MissDraw, Pt, WTok } from '@/lib/living/geometry/types';
import {
  LABEL_PX, TONE_FILL, TONE_INK, arcPath, armLabelShift, armLength, armTip, deg, fitFigure, labelRect, labelTexts, pointsAttr, polar, pxPts, sectorPath,
  sketchNote, textWidth, ticksPath, type Meter, type Poly,
} from './draw';

const MOVE = 0.85;
/** From this box width the board is drawn at stage size (BoardBox's TALL_FROM). */
const STAGE_FROM = 560;
/** Labels are LABEL_PX in the drawing's units: drawn from 17 to 30 px (text-stage) on the stage. */
const MIN_LABEL = 17;
const MAX_SCALE = 30 / LABEL_PX;
/** The working's type on the stage: text-board, and the least it may shrink to before rows are dropped. */
const WORK_PX = 44;
const WORK_MIN_PX = 24;
/** No number or word on the board is drawn smaller than this on screen (px). */
const READ_PX = 21;
/** The least the working's type may shrink to so its widest row fits the width. */
const FIT_MIN_PX = 20;
/** A row of working is about this many times its type size tall (the row's padding included). */
const ROW_EM = 1.62;

interface StageLayout {
  side: boolean;
  /** The drawing's scale (px per unit) and its size. */
  k: number;
  figW: number;
  figH: number;
  /** The working's area and its type size. */
  workW: number;
  workH: number;
  font: number;
}

/**
 * The stage layout for a box of w × h. Stacked: the shape over the working, the working
 * tall enough for (up to) three rows. Side by side, when the box is wide enough that the
 * shape at about half its width still draws its labels at 19 px or more: the shape on the
 * left, the working on the right, full height.
 */
function stageLayout(w: number, h: number, sw: number, sh: number, rows: number): StageLayout {
  const gap = 0;
  const side = (() => {
    if (w < 900) return null;
    const figW = Math.round(w * 0.56);
    const k = Math.min(figW / sw, (h - 16) / sh, MAX_SCALE);
    if (k * LABEL_PX < 19) return null;
    return { side: true, k, figW, figH: h, workW: w - figW, workH: h, font: WORK_PX };
  })();
  if (side) return side;
  const want = Math.max(1, Math.min(rows, 3));
  let best: StageLayout | null = null;
  for (let n = want; n >= 1 && !best; n--) {
    for (let font = WORK_PX; font >= WORK_MIN_PX; font -= 2) {
      const workH = Math.round(n * ROW_EM * font + 16);
      const room = h - workH - gap;
      const k = Math.min((w - 16) / sw, (room - 12) / sh, MAX_SCALE);
      if (k * LABEL_PX >= MIN_LABEL) {
        best = { side: false, k, figW: w, figH: room, workW: w, workH, font };
        break;
      }
    }
  }
  if (best) return best;
  // A very short box: the smallest working, and the shape as big as what is left allows.
  const workH = Math.round(ROW_EM * WORK_MIN_PX + 12);
  const room = Math.max(0, h - workH);
  return { side: false, k: Math.max(0.1, Math.min((w - 16) / sw, (room - 12) / sh, MAX_SCALE)), figW: w, figH: room, workW: w, workH, font: WORK_MIN_PX };
}
/**
 * The layout in a box narrower than STAGE_FROM (a phone, the practice sheet, the developer
 * gallery): the shape over the working, using the box's height (--board-h). The working keeps
 * two to four rows by the box's height (the camera keeps the latest in view), in bigger type
 * when the box is tall; the shape has the rest.
 */
function phoneLayout(w: number, h: number, rows: number): StageLayout {
  const font = h >= 400 ? 30 : 24;
  let n = Math.max(1, Math.min(rows, h >= 480 ? 4 : 3));
  let workH = Math.round(n * ROW_EM * font + 12);
  // A short box keeps two rows, so the shape and its labels (20 px and more) have room.
  while (n > 1 && h - workH < (h < 360 ? 190 : 150)) {
    n -= 1;
    workH = Math.round(n * ROW_EM * font + 12);
  }
  return { side: false, k: 1, figW: w, figH: Math.max(90, h - workH), workW: w, workH, font };
}

/** The corners of the box that turn over onto a triangle, and the marks they leave behind. */
const PIECE_FILL = 'color-mix(in srgb, var(--color-star) 55%, var(--color-card))';
const PIECE_GHOST = 'color-mix(in srgb, var(--color-star) 16%, var(--color-card))';

interface Box { x: number; y: number; w: number; h: number }

export default function GeometryBoard({ scene, cursor, cursorKey, animate, reducedMotion, miss, size = 'tall' }: LivingBoardProps<GeoScene>) {
  const rootRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const workRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const overlayRef = useRef<HTMLDivElement>(null);
  const prevRef = useRef<GeoState | null>(null);
  const lastKeyRef = useRef<number | null>(null);
  const [fontPx, setFontPx] = useState(size === 'compact' ? 24 : 30);
  const [boxW, setBoxW] = useState(0);
  const [boxH, setBoxH] = useState(0);

  const state = useMemo(() => geoStateAt(scene, cursor), [scene, cursor]);
  const item = (id: string) => itemById(scene, id);
  const compact = size === 'compact';
  /** The wide lesson stage (graph paper, an inked frame); narrower boxes keep the phone look. */
  const wide = boxW >= STAGE_FROM && boxH > 0;
  const workRows = scene.lines.filter((ln) => ln.work).length;
  // Until the box is measured: a phone box of the column player's size.
  const roomW = boxW > 0 ? boxW : 340;
  const roomH = boxH > 0 ? boxH : compact ? 288 : 384;
  const sl = useMemo(
    () => (wide ? stageLayout(roomW, roomH, scene.stage.w, scene.stage.h, workRows) : phoneLayout(roomW, roomH, workRows)),
    [wide, roomW, roomH, scene.stage.w, scene.stage.h, workRows],
  );
  const workH = sl.workH;
  const base = sl.font;
  // The svg the shape is drawn in, px.
  const svgW = Math.max(120, wide ? (sl.side ? sl.figW - 16 : sl.figW - 16) : sl.figW - 8);
  const svgH = Math.max(80, wide ? (sl.side ? sl.figH - 16 : sl.figH - 8) : sl.figH - 6);

  // ── The box: how much room the board has (the stage layout reads it) ──
  useLayoutEffect(() => {
    const root = rootRef.current;
    if (!root) return undefined;
    const measure = () => {
      setBoxW(root.clientWidth);
      // The box's height (a phone board may be drawn taller than it, see extraH).
      const boardH = parseFloat(getComputedStyle(root).getPropertyValue('--board-h'));
      setBoxH(Number.isFinite(boardH) && boardH > 0 ? boardH : root.clientHeight);
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(root);
    return () => ro.disconnect();
  }, []);

  // ── Label widths, measured in the stage's own font (estimated until then) ──
  const [widths, setWidths] = useState<Map<string, number> | null>(null);
  useLayoutEffect(() => {
    if (!svgRef.current) return undefined;
    let live = true;
    const measure = () => {
      // The svg on the page now: it is drawn again when the board moves onto the stage, and a
      // detached one has no font (the canvas would quietly measure in its own 10 px default).
      const svg = svgRef.current;
      const family = svg?.isConnected ? getComputedStyle(svg).fontFamily : '';
      const ctx = document.createElement('canvas').getContext('2d');
      if (!ctx || !live || !family) return;
      ctx.font = `800 ${LABEL_PX}px ${family}`;
      const next = new Map<string, number>();
      for (const m of scene.stage.measures) for (const t of labelTexts(scene, m)) next.set(t, Math.ceil(ctx.measureText(t).width) + 9);
      setWidths(next);
    };
    measure();
    // Measure again once the web font has loaded.
    document.fonts?.ready.then(measure).catch(() => undefined);
    return () => { live = false; };
  }, [scene]);
  // The part of the drawing on screen, its labels' size (every label reads at READ_PX or more) and places.
  // On a phone, a figure whose labels do not fit round it in the box makes the board a little
  // taller (the page scrolls) rather than hide a label under the working.
  const { view, extraH } = useMemo(() => {
    const fit = (h: number) => fitFigure(scene, (id) => itemById(scene, id), svgW, h, (t) => widths?.get(t) ?? textWidth(t, LABEL_PX), READ_PX, MAX_SCALE);
    const first = fit(svgH);
    if (wide || first.fits) return { view: first, extraH: 0 };
    for (let extra = 30; extra <= 240; extra += 30) {
      const v = fit(svgH + extra);
      if (v.fits) return { view: v, extraH: extra };
    }
    return { view: first, extraH: 0 };
  }, [scene, widths, svgW, svgH, wide]);
  const lp = view.px;
  const ls = lp / LABEL_PX;
  const layout = view.layout;
  /** A label's width (its pill) at the size labels are drawn. */
  const widthOf = (t: string) => (((widths?.get(t) ?? textWidth(t, LABEL_PX)) - 9) * lp) / LABEL_PX + 9 * ls;

  // ── Fit the widest row of working to the width, once and on resize ──
  useLayoutEffect(() => {
    const work = workRef.current;
    const list = listRef.current;
    if (!work || !list) return;
    const fit = () => {
      list.style.fontSize = base + 'px';
      const widest = Math.max(1, ...Array.from(list.querySelectorAll<HTMLElement>('[data-rowbody]')).map((r) => r.scrollWidth));
      // The room beside a row's body (the gaps, the ring's overhang, the tick) grows with the
      // type, so solve for the size: body + 1.6 em fits the width.
      const px = Math.max(FIT_MIN_PX, Math.min(base, Math.floor((work.clientWidth - 20) / (widest / base + 1.6))));
      list.style.fontSize = px + 'px';
      setFontPx(px);
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(work);
    // Measured again once the handwriting font has loaded (it is wider than the fallback).
    let live = true;
    document.fonts?.ready.then(() => { if (live) fit(); });
    return () => { live = false; ro.disconnect(); };
  }, [scene, base, sl]);

  // ── The camera on the working: keep the line being worked on in view ──
  useLayoutEffect(() => {
    const work = workRef.current;
    const list = listRef.current;
    if (!work || !list) return;
    const rows = Array.from(list.querySelectorAll<HTMLElement>('[data-row]')).filter((r) => Number(r.dataset.row) <= state.line);
    const current = rows[rows.length - 1];
    const bottom = current ? current.offsetTop + current.offsetHeight : 0;
    const target = Math.min(0, work.clientHeight - bottom - 6);
    const from = Number(list.dataset.camY ?? target);
    list.dataset.camY = String(target);
    // Fade the top edge over a row that is cut by it, so a half-cut row reads as "above". The fade
    // ends where that row ends, so it never dims a row that is fully in view (one the voice may be
    // talking about).
    const cut = rows.find((r) => r.offsetTop + target < -1 && r.offsetTop + r.offsetHeight + target > 1);
    const fadeTo = cut ? Math.min(22, Math.max(6, cut.offsetTop + cut.offsetHeight + target)) : 0;
    const mask = cut ? `linear-gradient(to bottom, transparent 0, #000 ${fadeTo}px)` : 'none';
    work.style.maskImage = mask;
    work.style.webkitMaskImage = mask;
    if (animate && !reducedMotion && from !== target) gsap.fromTo(list, { y: from }, { y: target, duration: 0.6, ease: 'power2.inOut' });
    else gsap.set(list, { y: target });
  }, [state.line, fontPx, animate, reducedMotion]);

  // ── Moves ──
  useLayoutEffect(() => {
    const root = rootRef.current;
    const svg = svgRef.current;
    const overlay = overlayRef.current;
    if (!root || !svg || !overlay) return;
    const prev = prevRef.current ?? (cursor.line === 0 && cursor.frame === 0 ? geoStateAt(scene, { line: 0, frame: -1 }) : null);
    const fresh = lastKeyRef.current !== cursorKey;
    lastKeyRef.current = cursorKey;
    const frame = scene.lines[cursor.line]?.frames[cursor.frame];
    const forward = animate && fresh && prev !== null && !reducedMotion && frame !== undefined;
    prevRef.current = state;
    overlay.innerHTML = '';
    if (!forward || !prev) return undefined;

    const tweens: gsap.core.Animation[] = [];
    const track = <T extends gsap.core.Animation>(t: T) => { tweens.push(t); return t; };
    const boxOf = (el: Element): Box => {
      const o = root.getBoundingClientRect();
      const r = el.getBoundingClientRect();
      return { x: r.left - o.left, y: r.top - o.top, w: r.width, h: r.height };
    };
    const q = (sel: string) => root.querySelector(sel);
    // The drawing's scale on screen: labels fly at their drawn size.
    const drawn = view.k;
    const ghost = (text: string, from: Box, color: string, px: number): HTMLElement => {
      const g = document.createElement('div');
      g.textContent = text;
      g.setAttribute('aria-hidden', 'true');
      Object.assign(g.style, {
        position: 'absolute', left: from.x + from.w / 2 + 'px', top: from.y + from.h / 2 + 'px', transform: 'translate(-50%, -50%)',
        whiteSpace: 'nowrap', fontWeight: '700', color, fontSize: px + 'px', lineHeight: '1', pointerEvents: 'none',
        padding: '0.1em 0.3em', borderRadius: '0.4em', background: 'color-mix(in srgb, var(--color-action) 10%, var(--color-card))',
      } as CSSProperties);
      overlay.appendChild(g);
      return g;
    };
    const fly = (text: string, from: Box, to: Box, delay: number, color = 'var(--color-action)', px = (lp + 2) * drawn) => {
      const g = ghost(text, from, color, px);
      track(gsap.to(g, {
        left: to.x + to.w / 2, top: to.y + to.h / 2, fontSize: fontPx * 0.8, duration: MOVE * 0.8, delay, ease: 'power2.inOut',
        onComplete: () => { gsap.to(g, { opacity: 0, duration: 0.2, onComplete: () => g.remove() }); },
      }));
    };

    // 1. Things that appear on the stage.
    for (const id of Array.from(state.shown)) {
      if (prev.shown.has(id)) continue;
      const el = q(`[data-i="${id}"], [data-m="${id}"]`);
      if (!el) continue;
      const it = item(id);
      if (it?.kind === 'meter') continue; // the arm draws it, below
      if (it?.kind === 'grid') continue;  // rows slide in, below
      track(gsap.fromTo(el, { opacity: 0 }, { opacity: 1, duration: MOVE * 0.6, ease: 'power1.out' }));
    }

    // 2. The arm sweeps a protractor.
    for (const op of frame.stage ?? []) {
      if (op.op !== 'sweep') continue;
      const m = item(op.meter);
      if (m?.kind !== 'meter') continue;
      const c = toPx(scene, m.at);
      const arc = q(`[data-meter-arc="${m.id}"]`) as SVGPathElement | null;
      const rest = q(`[data-meter-rest="${m.id}"]`);
      const label = q(`[data-m="${m.measure}"]`);
      const arm = document.createElementNS('http://www.w3.org/2000/svg', 'line');
      arm.setAttribute('stroke', 'var(--color-action)');
      arm.setAttribute('stroke-width', '3');
      arm.setAttribute('stroke-linecap', 'round');
      svg.appendChild(arm);
      const turn = { a: 0 };
      const start = deg(m.start);
      const total = deg(m.total);
      const setArm = () => {
        const p = polar(c, m.r, start + total - turn.a);
        arm.setAttribute('x1', String(c[0]));
        arm.setAttribute('y1', String(c[1]));
        arm.setAttribute('x2', String(p[0]));
        arm.setAttribute('y2', String(p[1]));
      };
      setArm();
      // The arm turns from the far end of the line (or the upright arm) round to the other end.
      track(gsap.to(turn, { a: total, duration: 1.2, ease: 'power1.inOut', onUpdate: setArm, onComplete: () => arm.remove() }));
      if (arc) track(gsap.fromTo(arc, { strokeDashoffset: -1 }, { strokeDashoffset: 0, duration: 1.2, ease: 'power1.inOut' }));
      if (rest) track(gsap.fromTo(rest, { opacity: 0 }, { opacity: 1, duration: 0.4, delay: 1.1 }));
      if (label) track(gsap.fromTo(label, { opacity: 0, scale: 0.6, transformOrigin: '50% 50%' }, { opacity: 1, scale: 1, duration: 0.4, delay: 1.1, ease: 'back.out(2)' }));
    }

    // 3. Rows of squares slide in.
    for (const [gid, upTo] of Array.from(state.rows)) {
      const was = prev.rows.get(gid) ?? 0;
      if (upTo <= was) continue;
      const rows: Element[] = [];
      for (let r = was; r < upTo; r++) { const g = q(`[data-cellrow="${gid}:${r}"]`); if (g) rows.push(g); }
      track(gsap.fromTo(rows, { opacity: 0, y: -10 }, { opacity: 1, y: 0, duration: MOVE, stagger: Math.min(0.06, 0.6 / rows.length), ease: 'power2.out' }));
    }

    // 4. The walker goes round.
    for (const [wid, edges] of Array.from(state.walked)) {
      const before = prev.walked.get(wid)?.length ?? 0;
      if (edges.length <= before) continue;
      const wk = item(wid);
      const poly = wk?.kind === 'walker' ? item(wk.poly) : undefined;
      if (poly?.kind !== 'poly') continue;
      const pts = pxPts(scene, poly.pts);
      const dot = q(`[data-walker="${wid}"]`);
      const fresh2 = edges.slice(before);
      fresh2.forEach((e, k) => {
        const line = q(`[data-walked="${wid}:${e}"]`);
        if (line) track(gsap.fromTo(line, { strokeDashoffset: 1 }, { strokeDashoffset: 0, duration: 0.45, delay: k * 0.45, ease: 'none' }));
      });
      if (dot) {
        const path = [edges[before], ...fresh2.map((e) => (e + 1) % pts.length)].map((i) => pts[i]);
        const t = { v: 0 };
        const set = () => {
          const seg = Math.min(path.length - 2, Math.floor(t.v));
          const f = t.v - seg;
          const a = path[seg];
          const b = path[seg + 1];
          dot.setAttribute('cx', String(a[0] + (b[0] - a[0]) * f));
          dot.setAttribute('cy', String(a[1] + (b[1] - a[1]) * f));
        };
        set();
        track(gsap.to(t, { v: path.length - 1, duration: 0.45 * fresh2.length, ease: 'none', onUpdate: set }));
      }
    }

    // 5. Pieces turn over.
    for (const id of Array.from(state.turned)) {
      if (prev.turned.has(id)) continue;
      const p = item(id);
      const el = q(`[data-i="${id}"]`);
      if (p?.kind !== 'poly' || !p.turn || !el) continue;
      const c = toPx(scene, p.turn.about);
      const t = { a: 0 };
      // It lifts a little as it turns, so the move reads as "picked up and turned over".
      const set = () => {
        const s = 1 + 0.16 * Math.sin((t.a * Math.PI) / 180);
        el.setAttribute('transform', `translate(${c[0]} ${c[1]}) rotate(${t.a}) scale(${s}) translate(${-c[0]} ${-c[1]})`);
      };
      set();
      const was = q(`[data-was="${id}"]`);
      if (was) track(gsap.fromTo(was, { opacity: 0 }, { opacity: 1, duration: 0.5, delay: 0.3 }));
      track(gsap.to(t, { a: 180, duration: 0.9, ease: 'power2.inOut', onUpdate: set }));
    }

    // 6. Corners torn off and laid on the protractor.
    for (const id of Array.from(state.torn)) {
      if (prev.torn.has(id)) continue;
      const w = item(id);
      const el = q(`[data-torn="${id}"]`);
      if (w?.kind !== 'wedge' || !w.to || !el) continue;
      const a = toPx(scene, w.at);
      const b = toPx(scene, w.to.at);
      const s0 = deg(w.start);
      let s1 = deg(w.to.start);
      while (s1 - s0 > 180) s1 -= 360;
      while (s0 - s1 > 180) s1 += 360;
      const t = { v: 0 };
      const to = w.to;
      const set = () => {
        const c: Pt = [a[0] + (b[0] - a[0]) * t.v, a[1] + (b[1] - a[1]) * t.v];
        el.setAttribute('d', sectorPath(c, w.r + (to.r - w.r) * t.v, s0 + (s1 - s0) * t.v, deg(w.sweep)));
      };
      set();
      track(gsap.to(t, { v: 1, duration: 1.1, ease: 'power2.inOut', onUpdate: set }));
      const spokes = q(`[data-torn-parts="${id}"]`);
      if (spokes) track(gsap.fromTo(spokes, { opacity: 0 }, { opacity: 1, duration: 0.4, delay: 1.0 }));
    }

    // 6b. Hinged sides swing towards each other (their labels slide along with them).
    for (const id of Array.from(state.swung)) {
      if (prev.swung.has(id)) continue;
      const it = item(id);
      const el = q(`[data-arm="${id}"]`);
      if (it?.kind !== 'arm' || !el) continue;
      const lab = q(`[data-m="${it.measure}"]`);
      const [dx, dy] = armLabelShift(scene, it, ls);
      const t = { v: 0 };
      const set = () => {
        const p = armTip(scene, it, it.from + (it.to - it.from) * t.v);
        el.setAttribute('x2', String(p[0]));
        el.setAttribute('y2', String(p[1]));
        lab?.setAttribute('transform', `translate(${dx * t.v} ${dy * t.v})`);
      };
      set();
      track(gsap.to(t, { v: 1, duration: 1.4, ease: 'power2.inOut', onUpdate: set }));
    }

    // 6b. The circle rolls one turn: its rim lies flat, drawn from where the circle touches the ground.
    for (const op of frame.stage ?? []) {
      if (op.op !== 'unroll') continue;
      const rim = q(`[data-rim="${op.seg}"]`);
      const disc = q(`[data-disc-rim="${op.disc}"]`);
      if (rim) track(gsap.fromTo(rim, { strokeDashoffset: 1 }, { strokeDashoffset: 0, duration: 1.3, ease: 'power1.inOut' }));
      if (disc) track(gsap.fromTo(disc, { strokeDashoffset: 0 }, { strokeDashoffset: 1, duration: 1.3, ease: 'power1.inOut', onComplete: () => { gsap.set(disc, { strokeDashoffset: 0 }); } }));
    }
    for (const id of Array.from(state.cut)) {
      if (prev.cut.has(id)) continue;
      const marks = root.querySelectorAll(`[data-cut="${id}"] line`);
      if (marks.length > 0) track(gsap.fromTo(marks, { opacity: 0, scale: 0.2, transformOrigin: '50% 50%' }, { opacity: 1, scale: 1, duration: 0.35, stagger: Math.min(0.05, 0.7 / marks.length), ease: 'back.out(2)' }));
    }

    // 7. The check fills the protractor.
    for (const id of Array.from(state.filled)) {
      if (prev.filled.has(id)) continue;
      const el = q(`[data-meter-fill="${id}"]`);
      if (el) track(gsap.fromTo(el, { opacity: 0 }, { opacity: 1, duration: 0.7, ease: 'power1.out' }));
    }

    // 8. New tokens in the working, flying from where they come from.
    const line = cursor.line;
    const was = prev.tokens[line] ?? new Set<string>();
    const row = scene.lines[line]?.work;
    let flew = false;
    for (const id of Array.from(state.tokens[line] ?? [])) {
      if (was.has(id)) continue;
      const el = q(`[data-t="${line}:${id}"]`);
      const tok = row?.tokens.find((t) => t.id === id);
      if (!el || !tok) continue;
      const sources = frame.from?.[id];
      if (tok.t === 'num' && sources && sources.length > 0) {
        const me = boxOf(el);
        for (const s of sources) {
          const src = s.startsWith('stage:') ? q(`[data-m="${s.slice(6)}"]`) : /^L\d+:/.test(s) ? q(`[data-t="${s.slice(1)}"]`) : null;
          if (src) { fly(numText(tok.v, scene.fractions) ?? '', boxOf(src), me, 0); flew = true; }
        }
        track(gsap.fromTo(el, { opacity: 0 }, { opacity: 1, duration: MOVE * 0.4, delay: MOVE * 0.7 }));
      } else if (tok.t === 'num' && sources && sources.length === 0) {
        track(gsap.fromTo(el, { opacity: 0, scale: 0.5 }, { opacity: 1, scale: 1, duration: MOVE * 0.55, delay: MOVE * 0.25, ease: 'back.out(2)' }));
      } else {
        track(gsap.fromTo(el, { opacity: 0 }, { opacity: 1, duration: MOVE * 0.5, delay: flew ? MOVE * 0.5 : 0 }));
      }
    }

    // 9. A result flies up onto the stage.
    for (const op of frame.stage ?? []) {
      if (op.op !== 'reveal') continue;
      const src = q(`[data-t="${op.from.slice(1)}"]`);
      const label = q(`[data-m="${op.measure}"]`);
      if (!label) continue;
      const tok = scene.lines[Number(op.from.slice(1).split(':')[0])]?.work?.tokens.find((t) => t.id === op.from.split(':')[1]);
      if (src && tok?.t === 'num') fly(numText(tok.v, scene.fractions) ?? '', boxOf(src), boxOf(label), 0, 'var(--color-success)', fontPx * 0.8);
      track(gsap.fromTo(label, { opacity: 0, scale: 0.5, transformOrigin: '50% 50%' }, { opacity: 1, scale: 1, duration: 0.5, delay: MOVE * 0.75, ease: 'back.out(2.2)' }));
    }

    // 10. The ring and the tick.
    if (frame.ring) {
      const r = q(`[data-ring="${line}"]`);
      if (r) track(gsap.fromTo(r, { opacity: 0, scale: 1.25 }, { opacity: 1, scale: 1, duration: 0.6, delay: MOVE * 0.6, ease: 'power2.out' }));
    }
    if (frame.tick) {
      const t = q(`[data-tick="${line}"]`);
      if (t) track(gsap.fromTo(t, { opacity: 0, scale: 0.3 }, { opacity: 1, scale: 1, duration: 0.5, delay: MOVE * 0.5, ease: 'back.out(2.5)' }));
    }

    return () => tweens.forEach((t) => t.progress(1).kill());
    // One run per move; everything drawn is derived from the cursor.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cursorKey]);

  // ── After a choice that misses: what that choice would draw ──
  const missDraw: { draw: MissDraw; meter?: Meter } | null = useMemo(() => {
    if (!miss) return null;
    const d = (miss.ask as GeoAsk).miss?.[miss.choice];
    if (!d) return null;
    const next = scene.lines[miss.next.line]?.frames[miss.next.frame];
    const sweep = next?.stage?.find((o) => o.op === 'sweep');
    const meter = sweep && sweep.op === 'sweep' ? item(sweep.meter) : scene.stage.items.find((i) => i.kind === 'meter');
    return { draw: d, meter: meter?.kind === 'meter' ? meter : undefined };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [miss, scene]);
  const missRef = useRef<SVGGElement>(null);
  useLayoutEffect(() => {
    const g = missRef.current;
    if (!g || !missDraw) return undefined;
    if (reducedMotion) { gsap.set(g, { opacity: 1 }); return undefined; }
    const t = gsap.fromTo(g, { opacity: 0 }, { opacity: 1, duration: 0.45 });
    return () => { t.kill(); };
  }, [missDraw, reducedMotion]);

  // ── Drawing ──
  const lit = (id: string) => state.lights.has(id);
  const missLit = (id: string) => missDraw?.draw.kind === 'light' && missDraw.draw.ids.includes(id);
  const shown = (id: string) => state.shown.has(id);

  const polys = scene.stage.items.filter((i): i is Poly => i.kind === 'poly');
  const filledWedges = new Set<string>();
  for (const ln of scene.lines) for (const f of ln.frames) for (const o of f.stage ?? []) if (o.op === 'fill' && state.filled.has(o.meter)) o.wedges.forEach((w) => filledWedges.add(w));
  const figure = polys.find((p) => p.role === 'figure');

  const stage: ReactNode[] = [];
  // Unit squares, under everything.
  for (const it of scene.stage.items) {
    if (it.kind !== 'grid') continue;
    const poly = item(it.poly);
    if (poly?.kind !== 'poly') continue;
    const [x0, y0] = toPx(scene, poly.pts[0]);
    const cw = scene.stage.map.sx;
    const ch = scene.stage.map.sy;
    const filled = state.rows.get(it.id) ?? 0;
    const byCols = state.columns.has(it.id);
    const rows: ReactNode[] = [];
    for (let r = 0; r < it.rows; r++) {
      const cells: ReactNode[] = [];
      for (let c = 0; c < it.cols; c++) {
        const even = byCols ? c % 2 === 0 : r % 2 === 0;
        const ink = byCols ? 'var(--color-strong)' : 'var(--color-action)';
        cells.push(
          <rect key={c} x={x0 + c * cw + 0.6} y={y0 + r * ch + 0.6} width={cw - 1.2} height={ch - 1.2} rx={1.5}
            style={{ fill: `color-mix(in srgb, ${ink} ${even ? 20 : 34}%, var(--color-card))`, transition: 'fill 500ms' }} />,
        );
      }
      rows.push(<g key={r} data-cellrow={`${it.id}:${r}`} style={{ visibility: r < filled ? 'visible' : 'hidden' }}>{cells}</g>);
    }
    stage.push(<g key={it.id} data-i={it.id}>{rows}</g>);
  }

  // Circles (the circle stage): under everything else on it. Filled once the circle's area is found.
  const circleStage = scene.stage.items.some((i) => i.kind === 'disc');
  for (const it of scene.stage.items) {
    if (it.kind !== 'disc' || !shown(it.id)) continue;
    const c = toPx(scene, it.at);
    const rr = it.r * scene.stage.map.sx;
    const areaFound = scene.result.family === 'area' && state.revealed.has(scene.result.measure);
    const on = lit(it.id);
    stage.push(
      <g key={it.id} data-i={it.id}>
        <circle cx={c[0]} cy={c[1]} r={rr} fill={areaFound || on ? TONE_FILL.a : wide ? 'var(--color-topic-shape-wash)' : 'var(--color-card)'}
          fillOpacity={areaFound ? 0.9 : 1} stroke={on ? 'var(--color-action)' : 'var(--color-ink)'} strokeWidth={on ? 3 : 2.2}
          style={{ transition: 'stroke 300ms, fill 400ms' }} />
        {/* The rim that unrolls: drawn over the circle so it can run back as the line rolls out. */}
        <circle data-disc-rim={it.id} cx={c[0]} cy={c[1]} r={rr} fill="none" stroke="var(--color-action)" strokeWidth={3} pathLength={1}
          strokeDasharray="1" strokeDashoffset={1} transform={`rotate(90 ${c[0]} ${c[1]})`} />
        <circle cx={c[0]} cy={c[1]} r={3} fill="var(--color-ink)" />
      </g>,
    );
  }

  // Polygons: the box (dashed), the figure, then pieces on top.
  const polyOrder = [...polys.filter((p) => p.role === 'box'), ...polys.filter((p) => p.role === 'figure'), ...polys.filter((p) => p.role === 'piece')];
  const pieceGhosts: ReactNode[] = [];
  const pieces: ReactNode[] = [];
  let ghostAt = -1;
  for (const p of polyOrder) {
    if (!shown(p.id)) continue;
    if (p.role !== 'box' && ghostAt < 0) ghostAt = stage.length;
    const pts = pxPts(scene, p.pts);
    const on = lit(p.id) || missLit(p.id);
    const missInk = missLit(p.id) ? 'var(--color-retry)' : undefined;
    if (p.role === 'box') {
      stage.push(<polygon key={p.id} data-i={p.id} points={pointsAttr(pts)} fill="none" stroke={on ? 'var(--color-action)' : 'var(--color-ink-muted)'}
        strokeWidth={on ? 2.2 : 1.6} strokeDasharray="5 4" style={{ transition: 'stroke 300ms' }} />);
      continue;
    }
    if (p.role === 'piece') {
      const turned = state.turned.has(p.id);
      const c = p.turn ? toPx(scene, p.turn.about) : [0, 0];
      // Where a corner came from stays marked once it has turned, so the child sees the box's corners
      // moved onto the triangle (and, in the check, that they are the part of the box outside it).
      if (turned) {
        pieceGhosts.push(<polygon key={p.id + '-was'} data-was={p.id} aria-hidden="true" points={pointsAttr(pts)} fill={PIECE_GHOST}
          stroke="var(--color-hint-ink)" strokeWidth={on ? 1.8 : 1.2} strokeDasharray="3 3" strokeLinejoin="round" />);
      }
      pieces.push(
        <polygon key={p.id} data-i={p.id} points={pointsAttr(pts)} transform={turned ? `rotate(180 ${c[0]} ${c[1]})` : undefined}
          fill={PIECE_FILL} stroke="var(--color-hint-ink)" strokeWidth={on ? 2.6 : 1.6} strokeLinejoin="round"
          style={{ transition: 'stroke-width 300ms' }} />,
      );
      continue;
    }
    const isTri = pts.length === 3;
    const fillLit = (lit(p.id) && isTri) || (scene.kind === 'triArea' && state.revealed.has(scene.result.measure));
    stage.push(
      <polygon key={p.id} data-i={p.id} points={pointsAttr(pts)}
        fill={fillLit ? TONE_FILL.a : scene.stage.items.some((i) => i.kind === 'grid' && state.rows.has(i.id)) ? 'none' : wide ? 'var(--color-topic-shape-wash)' : 'var(--color-card)'}
        fillOpacity={fillLit ? 0.9 : 1}
        stroke={missInk ?? (on ? 'var(--color-action)' : 'var(--color-ink)')} strokeWidth={on ? 3 : 2.2} strokeLinejoin="round"
        style={{ transition: 'stroke 300ms, fill 400ms' }} />,
    );
    for (const ci of p.rightAngles ?? []) {
      if (!isTri) continue;
      const a = pts[ci];
      const u = unitTo(a, pts[(ci + 1) % pts.length], 9);
      const v = unitTo(a, pts[(ci + pts.length - 1) % pts.length], 9);
      stage.push(<path key={p.id + '-ra' + ci} d={`M ${a[0] + u[0]} ${a[1] + u[1]} L ${a[0] + u[0] + v[0]} ${a[1] + u[1] + v[1]} L ${a[0] + v[0]} ${a[1] + v[1]}`} fill="none" stroke="var(--color-ink)" strokeWidth={1.4} />);
    }
    // Equal sides: a short mark across the middle of each.
    for (const e of p.ticks ?? []) {
      const a = pts[e];
      const b = pts[(e + 1) % pts.length];
      const m: Pt = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
      const n = unitTo(a, b, 6);
      stage.push(<line key={p.id + '-tick' + e} data-equal={`${p.id}:${e}`} x1={m[0] - n[1]} y1={m[1] + n[0]} x2={m[0] + n[1]} y2={m[1] - n[0]} stroke="var(--color-ink)" strokeWidth={2} strokeLinecap="round" />);
    }
  }
  stage.splice(ghostAt < 0 ? stage.length : ghostAt, 0, ...pieceGhosts);
  stage.push(...pieces);

  // Segments: the line angles stand on, the dashed height.
  for (const it of scene.stage.items) {
    if (it.kind !== 'seg' || !shown(it.id)) continue;
    const a = toPx(scene, it.from);
    const b = toPx(scene, it.to);
    if (!circleStage) {
      stage.push(<line key={it.id} data-i={it.id} x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} stroke={it.dashed ? 'var(--color-ink-muted)' : 'var(--color-ink)'} strokeWidth={it.dashed ? 1.6 : 2.4} strokeDasharray={it.dashed ? '4 3' : undefined} strokeLinecap="round" />);
      continue;
    }
    // The circle stage: a radius, a diameter or the rim rolled out flat, lit while it is named,
    // with short marks across it once it is cut into its equal parts.
    const on = lit(it.id);
    const rimRolled = scene.stage.items.some((d) => d.kind === 'disc') && scene.lines.some((ln) => ln.frames.some((f) => (f.stage ?? []).some((o) => o.op === 'unroll' && o.seg === it.id)));
    const n = it.parts ?? 1;
    const along: Pt = [(b[0] - a[0]) / n, (b[1] - a[1]) / n];
    const across = unitTo(a, b, 5);
    stage.push(
      <g key={it.id} data-i={it.id}>
        <line data-rim={rimRolled ? it.id : undefined} x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} stroke={on ? 'var(--color-action)' : 'var(--color-ink)'}
          strokeWidth={on ? 3.4 : 2.4} strokeLinecap="round" pathLength={1} strokeDasharray="1" style={{ transition: 'stroke 300ms' }} />
        {state.cut.has(it.id) && n > 1 && (
          <g data-cut={it.id} aria-hidden="true">
            {Array.from({ length: n + 1 }, (_, j) => {
              const m: Pt = [a[0] + along[0] * j, a[1] + along[1] * j];
              return <line key={j} x1={m[0] - across[1]} y1={m[1] + across[0]} x2={m[0] + across[1]} y2={m[1] - across[0]} stroke="var(--color-action)" strokeWidth={1.6} strokeLinecap="round" />;
            })}
          </g>
        )}
      </g>,
    );
  }

  // Hinged sides: they stand where they start until a swing turns them.
  for (const it of scene.stage.items) {
    if (it.kind !== 'arm' || !shown(it.id)) continue;
    const h = toPx(scene, it.at);
    const tip = armTip(scene, it, state.swung.has(it.id) ? it.to : it.from);
    const on = lit(it.measure);
    stage.push(
      <g key={it.id} data-i={it.id}>
        <line data-arm={it.id} x1={h[0]} y1={h[1]} x2={tip[0]} y2={tip[1]} stroke={TONE_INK[it.tone]} strokeWidth={on ? 5 : 4} strokeLinecap="round" style={{ transition: 'stroke-width 300ms' }} />
        <circle cx={h[0]} cy={h[1]} r={3.5} fill={TONE_INK[it.tone]} />
      </g>,
    );
  }

  // Wedges: the angles, with their arms.
  for (const it of scene.stage.items) {
    if (it.kind !== 'wedge' || !shown(it.id)) continue;
    const c = toPx(scene, it.at);
    const start = deg(it.start);
    const sweep = deg(it.sweep);
    const on = lit(it.measure);
    const filled = filledWedges.has(it.id);
    stage.push(
      <g key={it.id} data-i={it.id}>
        <path d={sectorPath(c, it.r, start, sweep)} fill={TONE_FILL[it.tone]} stroke={on || filled ? TONE_INK[it.tone] : 'none'} strokeWidth={on || filled ? 2 : 0} style={{ transition: 'stroke 300ms' }} />
        {/* Equal parts: thin spokes cut the angle into its parts. */}
        {(it.parts ?? 1) > 1 && Array.from({ length: (it.parts ?? 1) - 1 }, (_, k) => {
          const e = polar(c, it.r, start + (sweep * (k + 1)) / (it.parts ?? 1));
          return <line key={k} data-spoke={`${it.id}:${k}`} x1={c[0]} y1={c[1]} x2={e[0]} y2={e[1]} stroke={TONE_INK[it.tone]} strokeWidth={1.2} strokeDasharray="3 2" />;
        })}
        {it.arms && (
          <>
            <line x1={c[0]} y1={c[1]} x2={polar(c, armLength(scene, it), start)[0]} y2={polar(c, armLength(scene, it), start)[1]} stroke="var(--color-ink)" strokeWidth={2.2} strokeLinecap="round" />
            <line x1={c[0]} y1={c[1]} x2={polar(c, armLength(scene, it), start + sweep)[0]} y2={polar(c, armLength(scene, it), start + sweep)[1]} stroke="var(--color-ink)" strokeWidth={2.2} strokeLinecap="round" />
          </>
        )}
      </g>,
    );
  }

  // Protractors, and corners torn off onto them.
  for (const it of scene.stage.items) {
    if (it.kind !== 'meter' || !shown(it.id)) continue;
    const c = toPx(scene, it.at);
    const start = deg(it.start);
    const total = deg(it.total);
    const full = state.filled.has(it.id);
    stage.push(
      <g key={it.id} data-i={it.id}>
        <path data-meter-fill={it.id} d={sectorPath(c, it.r, start, total)} fill="var(--color-success-soft)" opacity={full ? 0.55 : 0} />
        <path data-meter-arc={it.id} d={arcPath(c, it.r, start, total)} fill="none" stroke={full ? 'var(--color-success)' : 'var(--color-action)'} strokeWidth={2} pathLength={1} strokeDasharray="1" style={{ transition: 'stroke 400ms' }} />
        <path data-meter-rest={it.id} d={ticksPath(c, it.r, start, total)} stroke={full ? 'var(--color-success)' : 'var(--color-action)'} strokeWidth={1.2} opacity={0.8} />
      </g>,
    );
  }
  // Once a protractor is filled, keep the parts' edges and arms visible on top of the fill.
  if (state.filled.size > 0) {
    for (const it of scene.stage.items) {
      if (it.kind !== 'wedge' || !it.arms || !shown(it.id) || state.torn.has(it.id)) continue;
      const c = toPx(scene, it.at);
      const start = deg(it.start);
      const sweep = deg(it.sweep);
      const len = armLength(scene, it);
      stage.push(
        <g key={it.id + '-over'} aria-hidden="true">
          <path d={sectorPath(c, it.r, start, sweep)} fill={TONE_FILL[it.tone]} fillOpacity={0.6} stroke={TONE_INK[it.tone]} strokeWidth={1.6} />
          <line x1={c[0]} y1={c[1]} x2={polar(c, len, start)[0]} y2={polar(c, len, start)[1]} stroke="var(--color-ink)" strokeWidth={2.2} strokeLinecap="round" />
          <line x1={c[0]} y1={c[1]} x2={polar(c, len, start + sweep)[0]} y2={polar(c, len, start + sweep)[1]} stroke="var(--color-ink)" strokeWidth={2.2} strokeLinecap="round" />
        </g>,
      );
    }
  }
  for (const it of scene.stage.items) {
    if (it.kind !== 'wedge' || !it.to || !state.torn.has(it.id)) continue;
    const c = toPx(scene, it.to.at);
    const full = Array.from(state.filled).length > 0;
    stage.push(<path key={it.id + '-torn'} data-torn={it.id} d={sectorPath(c, it.to.r, deg(it.to.start), deg(it.sweep))} fill={TONE_FILL[it.tone]} stroke={TONE_INK[it.tone]} strokeWidth={full ? 2 : 1.2} />);
    // A torn corner cut into equal parts shows its parts once it lands.
    const tornParts = it.parts ?? 1;
    if (tornParts > 1) {
      const to = it.to;
      stage.push(
        <g key={it.id + '-torn-parts'} data-torn-parts={it.id} aria-hidden="true">
          {Array.from({ length: tornParts - 1 }, (_, k) => {
            const e = polar(c, to.r, deg(to.start) + (deg(it.sweep) * (k + 1)) / tornParts);
            return <line key={k} x1={c[0]} y1={c[1]} x2={e[0]} y2={e[1]} stroke={TONE_INK[it.tone]} strokeWidth={1.2} strokeDasharray="3 2" />;
          })}
        </g>,
      );
    }
  }

  // The walk round the edge.
  for (const it of scene.stage.items) {
    if (it.kind !== 'walker' || !shown(it.id)) continue;
    const poly = item(it.poly);
    if (poly?.kind !== 'poly') continue;
    const pts = pxPts(scene, poly.pts);
    const edges = state.walked.get(it.id) ?? [];
    edges.forEach((e) => {
      const a = pts[e];
      const b = pts[(e + 1) % pts.length];
      stage.push(<line key={it.id + 'e' + e} data-walked={`${it.id}:${e}`} x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} stroke="var(--color-action)" strokeWidth={5} strokeLinecap="round" opacity={0.75} pathLength={1} strokeDasharray="1" />);
    });
    const at = pts[edges.length > 0 ? (edges[edges.length - 1] + 1) % pts.length : 0];
    stage.push(<circle key={it.id} data-walker={it.id} cx={at[0]} cy={at[1]} r={6} fill="var(--color-action)" stroke="var(--color-card)" strokeWidth={2} />);
  }

  // After a choice that misses.
  let missLayer: ReactNode = null;
  if (missDraw) {
    const d = missDraw.draw;
    if (d.kind === 'meter' && missDraw.meter) {
      const m = missDraw.meter;
      const c = toPx(scene, m.at);
      const p = polar(c, m.r + 10 * ls, deg(m.start) + Math.min(d.total, 180) / 2);
      missLayer = (
        <g ref={missRef} aria-hidden="true">
          <path d={sectorPath(c, m.r, deg(m.start), d.total)} fill="var(--color-retry-soft)" fillOpacity={0.55} stroke="var(--color-retry)" strokeWidth={2} strokeDasharray="5 4" />
          <text x={Math.max(view.area.x0 + 2 * lp, Math.min(view.area.x1 - 2 * lp, p[0]))} y={Math.max(view.area.y0 + lp + 2, p[1])} textAnchor="middle" fontSize={lp} fontWeight={800} fill="var(--color-retry)">{d.total}°</text>
        </g>
      );
    } else if (d.kind === 'spill') {
      const box = polys.find((p) => p.role === 'box') ?? figure;
      if (box) missLayer = <g ref={missRef} aria-hidden="true"><polygon points={pointsAttr(pxPts(scene, box.pts))} fill="var(--color-retry-soft)" fillOpacity={0.8} stroke="var(--color-retry)" strokeWidth={2} /></g>;
    } else {
      missLayer = <g ref={missRef} aria-hidden="true" />;
    }
  }

  // Labels on top of everything.
  const labels: ReactNode[] = [];
  for (const m of scene.stage.measures) {
    if (!shown(m.id)) continue;
    const place = layout.get(m.id);
    if (!place) continue;
    const known = measureKnown(m, state);
    const text = known ? (m.prefix ?? '') + (valueText(m.value, m.family, m.unit, scene.fractions) ?? '') : m.ask ?? '?';
    const result = m.id === scene.result.measure && known;
    const on = lit(m.id);
    const color = missLit(m.id) ? 'var(--color-retry)' : result ? 'var(--color-success)' : on ? 'var(--color-action)' : known ? 'var(--color-ink)' : 'var(--color-hint-ink)';
    // The pill fits this text; its place was chosen for the widest text the label will show.
    const w = widthOf(text);
    const r = labelRect(place, w, lp);
    // A hinged side's label has slid along with it once it has swung.
    const armOf = item(m.on.item);
    const slid = armOf?.kind === 'arm' && state.swung.has(armOf.id) ? armLabelShift(scene, armOf, ls) : null;
    labels.push(
      <g key={m.id} data-m={m.id} transform={slid ? `translate(${slid[0]} ${slid[1]})` : undefined}>
        {(!known || result) && (
          <rect x={r.x0} y={r.y0} width={w} height={r.y1 - r.y0} rx={5 * ls}
            fill={result ? 'var(--color-success-soft)' : 'var(--color-hint)'} />
        )}
        <text x={place.x} y={place.y} textAnchor={place.anchor} fontSize={lp} fontWeight={on || result ? 800 : 700} fill={color}
          stroke="var(--color-canvas)" strokeWidth={known && !result ? 3.5 * ls : 0} paintOrder="stroke" style={{ transition: 'fill 300ms' }}>
          {text}
        </text>
      </g>,
    );
  }

  const note = sketchNote(scene, lp, view.area);

  // What this move writes in the working: the mint highlighter, on the stage.
  const frameNow = scene.lines[cursor.line]?.frames[cursor.frame];
  const fresh = new Set<string>(wide && frameNow ? frameNow.show ?? [] : []);

  // The working.
  const rows: ReactNode[] = [];
  const firstCheck = scene.lines.findIndex((ln) => ln.work?.kind === 'check');
  scene.lines.forEach((line, l) => {
    if (!line.work) return;
    const reached = l <= state.line;
    const fade = l === state.line ? 1 : l === state.line - 1 ? 0.8 : 0.45;
    const visible = state.tokens[l] ?? new Set<string>();
    rows.push(
      <div key={l} data-row={l} className="py-[0.12em] pl-[0.35em]" style={{ visibility: reached ? 'visible' : 'hidden', opacity: reached ? fade : 0, transition: 'opacity 500ms' }}>
        {/* The check is named once, on its own line over its first row, in type a child can read. */}
        {l === firstCheck && (
          <div className="font-sans font-extrabold leading-tight text-ink-muted" style={{ fontSize: 'max(20px, 0.55em)' }}>Check</div>
        )}
        <div className="flex items-center gap-[0.35em]">
        <span className="relative inline-flex items-center" data-rowbody="">
          {state.rings.has(l) && (
            <span data-ring={l} aria-hidden="true" className="absolute -inset-x-[0.35em] -inset-y-[0.08em] rounded-full border-[3px] border-success" />
          )}
          {line.work.tokens.map((t, i, all) => tokenView(t, all[i - 1], l, visible.has(t.id), scene.fractions, l === cursor.line && fresh.has(t.id)))}
        </span>
        {state.ticks.has(l) && <span data-tick={l} aria-hidden="true" className="font-extrabold text-success">✓</span>}
        </div>
      </div>,
    );
  });

  // What a screen reader hears: the working written so far.
  const said = scene.lines
    .filter((ln, l) => ln.work && l <= state.line && (state.tokens[l]?.size ?? 0) === ln.work.tokens.length)
    .map((ln) => ln.work!.text)
    .join('; ');

  const svgEl = (
    <svg ref={svgRef} viewBox={`${view.area.x0} ${view.area.y0} ${view.area.x1 - view.area.x0} ${view.area.y1 - view.area.y0}`} preserveAspectRatio="xMidYMid meet"
      className="block shrink-0" style={{ width: svgW, height: svgH + extraH }}
      role="img" aria-label={scene.title}>
      {stage}
      {missLayer}
      {labels}
      {note && (
        <text x={note.x} y={note.y} textAnchor="end" fontSize={note.px} fontWeight={700} fontStyle="italic" fill="var(--color-ink-muted)">{note.text}</text>
      )}
    </svg>
  );
  const workEl = (
    <div ref={workRef}
      className={wide
        ? `relative min-w-0 shrink-0 overflow-hidden bg-card ${sl.side ? 'flex-1 border-l-2 border-ink' : 'border-t-2 border-ink'}`
        : 'relative shrink-0 overflow-hidden border-t-2 border-line bg-card'}
      style={{ height: workH }} aria-label={said || undefined}>
      <div ref={listRef} className={`absolute inset-x-0 top-0 font-display text-ink ${wide ? 'px-3 pt-1.5' : 'px-2 pt-1'}`} style={{ fontSize: fontPx }}>
        {rows}
      </div>
    </div>
  );

  return (
    <div ref={rootRef} data-board-fit="stage"
      className={`relative flex w-full select-none overflow-hidden ${wide ? 'bg-paper' : ''} ${sl.side ? 'flex-row' : 'flex-col'}`}
      style={{ height: wide ? 'var(--board-h, 24rem)' : `calc(var(--board-h, 18rem) + ${extraH}px)` }}>
      <div className="flex min-h-0 min-w-0 shrink-0 items-center justify-center" style={sl.side ? { width: sl.figW } : { height: sl.figH + extraH }}>
        {svgEl}
      </div>
      {workEl}
      <div ref={overlayRef} className="pointer-events-none absolute inset-0" aria-hidden="true" />
    </div>
  );
}

function tokenView(t: WTok, prev: WTok | undefined, line: number, shown: boolean, fractions: boolean, mint = false): ReactNode {
  const text = t.t === 'num' ? numText(t.v, fractions) ?? '' : t.t === 'op' ? t.s : t.t === 'open' ? '(' : ')';
  // Written as by hand: "2 × (13 + 16)", no space inside the brackets.
  const tight = !prev || t.t === 'close' || prev.t === 'open';
  return (
    <span key={t.id} data-t={`${line}:${t.id}`} className={`${tight ? '' : 'ml-[0.28em]'}${mint ? ' hl mint' : ''}`} style={{ visibility: shown ? 'visible' : 'hidden', display: 'inline-block' }}>
      {text}
    </span>
  );
}

function unitTo(a: Pt, b: Pt, len: number): Pt {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const l = Math.hypot(dx, dy) || 1;
  return [(dx / l) * len, (dy / l) * len];
}

