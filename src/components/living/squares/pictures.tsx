'use client';

/**
 * The square and root board's pictures (design/living-maths/boards/square-root.md 1.1),
 * drawn as SVG in real pixels for the box they are given, so every size is a true size:
 * tiles, the strip square (and its round-up form), blocks of 100, the fence line with its pin and hop,
 * the last-digit card, the growing square, the odd-number layers and the options row.
 *
 * Every label a number can be copied from carries `data-src` (the scene's source name,
 * e.g. "p:p0.side", "m:p0.fa.square"), so the board can fly a copy from it into a row.
 * Every piece that appears carries `data-k`, a key that changes when it does, so the
 * board can play just what is new. Colours by role only (CSS variables); no hex.
 */

import type { ReactNode } from 'react';
import type { FenceMark, Picture } from '@/lib/living/squares/types';
import type { PictureState } from '@/lib/living/squares/state';
import { fencePlaces, stripWidths, STRIP_MIN } from '@/lib/living/squares/layout';

export interface Sizes {
  /** A number a child reads (20 on a phone, 24 on a tablet, 28 on a laptop). */
  num: number;
  /** A quiet label (at least 13). */
  quiet: number;
}

export interface Box {
  w: number;
  h: number;
}

/** Text width, measured in the board's font when the page can (an estimate until then). */
export type Measure = (text: string, px: number) => number;

export const estimate: Measure = (text, px) => Math.ceil(text.length * px * 0.6) + 2;

interface Draw {
  pic: Picture;
  ps: PictureState;
  box: Box;
  sz: Sizes;
  lifts: ReadonlySet<string>;
  measure: Measure;
}

const C = {
  ink: 'var(--color-ink)',
  muted: 'var(--color-ink-muted)',
  line: 'var(--color-line)',
  card: 'var(--color-card)',
  soft: 'var(--color-soft)',
  action: 'var(--color-action)',
  hint: 'var(--color-hint)',
  hintInk: 'var(--color-hint-ink)',
  hl: 'var(--color-hl)',
  t: 'var(--t, var(--color-topic-number))',
  tDeep: 'var(--t-deep, var(--color-topic-number-deep))',
  tWash: 'var(--t-wash, var(--color-topic-number-wash))',
};

/** A number label: lit (highlighter behind) while Sparky talks about it. */
function Label({ x, y, text, px, src, k, lit, color = C.ink, anchor = 'middle', weight = 800, measure }: {
  x: number; y: number; text: string; px: number; src?: string; k?: string; lit?: boolean; color?: string;
  anchor?: 'start' | 'middle' | 'end'; weight?: number; measure: Measure;
}) {
  const w = measure(text, px);
  const left = anchor === 'middle' ? x - w / 2 : anchor === 'end' ? x - w : x;
  return (
    <g data-k={k} data-src={src}>
      {lit && <rect x={left - 4} y={y - px * 0.82} width={w + 8} height={px * 1.08} rx={px * 0.3} style={{ fill: C.hl }} />}
      <text x={x} y={y} textAnchor={anchor} style={{ fontSize: px, fontWeight: weight, fill: color }}>
        {text}
      </text>
    </g>
  );
}

/**
 * The count card over the middle of a square. On a square narrower than the card, `left`
 * keeps it clear of the side label down the left (it then reaches out to the right).
 */
function CountCard({ cx: mid, cy, text, px, src, k, lit, measure, left = -Infinity }: { cx: number; cy: number; text: string; px: number; src: string; k: string; lit: boolean; measure: Measure; left?: number }) {
  const w = measure(text, px) + px * 0.9;
  const h = px * 1.55;
  const cx = Math.max(mid, left + w / 2);
  return (
    <g data-k={k} data-src={src}>
      <rect x={cx - w / 2} y={cy - h / 2} width={w} height={h} rx={h * 0.3} style={{ fill: lit ? C.hl : C.card, stroke: C.ink, strokeWidth: 2 }} />
      <text x={cx} y={cy + px * 0.36} textAnchor="middle" style={{ fontSize: px, fontWeight: 800, fill: C.ink }}>{text}</text>
    </g>
  );
}

const lit = (lifts: ReadonlySet<string>, s: string) => lifts.has(s);

/**
 * Centres for labels in a row, moved apart just enough that none touches the next
 * (at least 6px between), kept inside [lo, hi]. Labels already clear stay put.
 */
export function spread(items: Array<{ x: number; w: number }>, lo: number, hi: number): number[] {
  const xs = items.map((it) => it.x);
  for (let i = 1; i < xs.length; i++) {
    const min = xs[i - 1] + items[i - 1].w / 2 + 6 + items[i].w / 2;
    if (xs[i] < min) xs[i] = min;
  }
  for (let i = xs.length - 1; i >= 0; i--) {
    const max = i === xs.length - 1 ? hi - items[i].w / 2 : xs[i + 1] - items[i + 1].w / 2 - 6 - items[i].w / 2;
    if (xs[i] > max) xs[i] = max;
  }
  if (xs.length > 0) xs[0] = Math.max(xs[0], lo + items[0].w / 2);
  return xs;
}

// ── Tiles ───────────────────────────────────────────────────────────────────

function Tiles({ pic, ps, box, sz, lifts, measure }: Draw & { pic: Extract<Picture, { kind: 'tiles' }> }) {
  const n = pic.side;
  // Room for the side down the left, for the label along the top, and under the square only
  // for what a strip holds when it cannot sit inside (so the square gets the rest).
  const room = Math.max(sz.num * 1.5, Math.max(measure(String(pic.side), sz.num), measure('√x', sz.num)) + sz.num * 0.35 + 6);
  const top = sz.num * 1.4;
  const tileSide = (below: number) => Math.max(4, Math.floor(Math.min(box.w - room - 8, box.h - top - below) / n));
  const cutParts = pic.cutAfter ? [pic.cutAfter, n - pic.cutAfter] : [];
  const fitsInside = cutParts.every((p) => measure(String(n * p), sz.num) + 8 <= p * tileSide(8));
  // Digits have no tails: a label under the square needs about 1.1 lines below it.
  const below = fitsInside ? 8 : sz.num * 1.4 + 2;
  const t = tileSide(below);
  const S = t * n;
  const x0 = room + Math.max(0, (box.w - room - S) / 2 - room / 3);
  const y0 = top + Math.max(0, (box.h - top - below - S) / 2);
  const id = pic.id;
  const known = !pic.unknown || ps.side !== undefined;
  const sideText = known ? String(pic.side) : '√x';
  const cut = ps.cut && pic.cutAfter ? pic.cutAfter : 0;
  const parts = cut ? [cut, n - cut] : [];
  const out: ReactNode[] = [];
  // The empty square, then the rows filled so far.
  out.push(<rect key="frame" x={x0} y={y0} width={S} height={S} style={{ fill: 'none', stroke: C.line, strokeWidth: 1.5 }} />);
  for (let r = 0; r < n; r++) {
    const filled = r < ps.fill;
    out.push(
      <g key={'r' + r} data-k={filled ? `fill:${id}:${r}` : undefined} data-row={filled ? r : undefined}>
        {Array.from({ length: n }, (_, c) => (
          <rect
            key={c}
            x={x0 + c * t + 0.5}
            y={y0 + r * t + 0.5}
            width={t - 1}
            height={t - 1}
            rx={Math.min(2, t / 5)}
            style={{ fill: filled ? C.tWash : 'none', stroke: filled ? C.t : C.line, strokeWidth: 1, opacity: filled ? 1 : 0.45 }}
          />
        ))}
      </g>,
    );
  }
  if (cut) out.push(<line key="cut" data-k={`cut:${id}`} x1={x0 + cut * t} y1={y0 - 6} x2={x0 + cut * t} y2={y0 + S + 6} style={{ stroke: C.ink, strokeWidth: 2.5, strokeDasharray: '6 4' }} />);
  // Side labels: the parts along the top once cut, else the side; the side down the left.
  if (cut) {
    parts.forEach((p, i) => {
      const cx = x0 + (i === 0 ? cut * t / 2 : cut * t + (n - cut) * t / 2);
      out.push(<Label key={'part' + i} k={`part:${id}:${i}`} x={cx} y={y0 - sz.num * 0.45} text={String(p)} px={sz.num} src={`p:${id}.part${i}`} lit={lit(lifts, `p:${id}.part${i}`)} measure={measure} />);
    });
  } else {
    out.push(<Label key="top" k={`top:${id}:${sideText}`} x={x0 + S / 2} y={y0 - sz.num * 0.45} text={sideText} px={sz.num} src={`p:${id}.side`} lit={lit(lifts, `p:${id}.side`)} measure={measure} />);
  }
  out.push(<Label key="left" k={`left:${id}:${sideText}`} x={x0 - sz.num * 0.35} y={y0 + S / 2 + sz.num * 0.35} text={sideText} px={sz.num} anchor="end" src={cut ? `p:${id}.side` : undefined} lit={lit(lifts, `p:${id}.side`)} measure={measure} />);
  // What each strip holds, inside when it fits, else under the square.
  if (cut && !ps.total) {
    parts.forEach((p, i) => {
      const text = ps.labels[i];
      if (text === undefined) return;
      const w = p * t;
      const cx = x0 + (i === 0 ? w / 2 : cut * t + w / 2);
      const inside = measure(text, sz.num) + 8 <= w;
      out.push(<Label key={'lab' + i} k={`label:${id}:${i}`} x={cx} y={inside ? y0 + S / 2 + sz.num * 0.35 : y0 + S + sz.num * 1.1} text={text} px={sz.num} color={C.tDeep} src={`p:${id}.label${i}`} lit={lit(lifts, `p:${id}.label${i}`)} measure={measure} />);
    });
  }
  if (pic.unknown && !ps.count && !ps.total && Object.keys(ps.labels).length === 0) out.push(<Label key="x" k={`x:${id}`} x={x0 + S / 2} y={y0 + S / 2 + sz.num * 0.4} text="x" px={sz.num * 1.2} color={C.tDeep} measure={measure} />);
  const total = ps.total ?? ps.count;
  if (total !== undefined) out.push(<CountCard key="count" k={`count:${id}:${total}`} cx={x0 + S / 2} cy={y0 + S / 2} text={total} px={sz.num} src={ps.total ? `p:${id}.total` : `p:${id}.count`} lit={lit(lifts, `p:${id}.total`) || lit(lifts, `p:${id}.count`)} measure={measure} left={x0 - 2} />);
  return <>{out}</>;
}

// ── Strip square ────────────────────────────────────────────────────────────

function Strips({ pic, ps, box, sz, lifts, measure }: Draw & { pic: Extract<Picture, { kind: 'strips' }> }) {
  const id = pic.id;
  const room = Math.max(sz.num * 1.5, Math.max(measure(String(pic.side), sz.num), measure('√x', sz.num)) + sz.num * 0.35 + 6);
  const top = sz.num * 1.4;
  const known = !pic.unknown || ps.side !== undefined;
  const sideText = known ? String(pic.side) : '√x';
  const out: ReactNode[] = [];
  if (pic.roundUp) {
    // n × (n + m): the square and the extra columns, which are taken away again.
    const m = pic.roundUp;
    const below = sz.num * 1.65;
    const availW = box.w - room - 12;
    let W = availW;
    let ws = stripWidths([pic.side, m], W);
    const maxH = box.h - top - below;
    if (ws[0] > maxH) {
      W = Math.max(2 * STRIP_MIN + 1, availW * (maxH / ws[0]));
      ws = stripWidths([pic.side, m], W);
    }
    const H = ws[0];
    const x0 = room + Math.max(0, (box.w - room - W) / 2);
    const y0 = top + Math.max(0, (box.h - top - below - H) / 2);
    const trimmed = ps.trimmed;
    out.push(<rect key="sq" x={x0} y={y0} width={ws[0]} height={H} style={{ fill: C.tWash, stroke: C.ink, strokeWidth: 2 }} />);
    out.push(
      <g key="extra" data-k={trimmed ? `trim:${id}` : `extra:${id}`} data-trim={trimmed ? '' : undefined} style={{ opacity: trimmed ? 0.35 : 1 }}>
        <rect x={x0 + ws[0]} y={y0} width={ws[1]} height={H} style={{ fill: trimmed ? C.hint : C.tWash, stroke: C.ink, strokeWidth: 2, strokeDasharray: trimmed ? '5 4' : undefined }} />
        <Label x={x0 + ws[0] + ws[1] / 2} y={y0 - sz.num * 0.45} text={String(m)} px={sz.num} src={trimmed ? `p:${id}.extra` : undefined} lit={lit(lifts, `p:${id}.extra`)} measure={measure} />
      </g>,
    );
    out.push(<Label key="top" k={`top:${id}:${sideText}`} x={x0 + ws[0] / 2} y={y0 - sz.num * 0.45} text={sideText} px={sz.num} src={`p:${id}.side`} lit={lit(lifts, `p:${id}.side`)} measure={measure} />);
    out.push(<Label key="left" k={`left:${id}:${sideText}`} x={x0 - sz.num * 0.35} y={y0 + H / 2 + sz.num * 0.35} text={sideText} px={sz.num} anchor="end" lit={lit(lifts, `p:${id}.side`)} measure={measure} />);
    out.push(<g key="wide" data-src={`p:${id}.wide`}><title>{String(pic.side + m)}</title><line x1={x0} y1={y0 + H + 8} x2={x0 + W} y2={y0 + H + 8} style={{ stroke: C.muted, strokeWidth: 1.5 }} /></g>);
    out.push(<Label key="widel" k={`wide:${id}`} x={x0 + W / 2} y={y0 + H + 8 + sz.num * 1.05} text={String(pic.side + m)} px={sz.num} color={C.muted} src={`p:${id}.wide`} lit={lit(lifts, `p:${id}.wide`)} measure={measure} />);
    if (ps.whole && !ps.total) out.push(<CountCard key="whole" k={`whole:${id}`} cx={x0 + W / 2} cy={y0 + H / 2} text={ps.whole} px={sz.num} src={`p:${id}.whole`} lit={lit(lifts, `p:${id}.whole`)} measure={measure} left={x0 - 2} />);
    if (ps.total) out.push(<CountCard key="total" k={`total:${id}`} cx={x0 + ws[0] / 2} cy={y0 + H / 2} text={ps.total} px={sz.num} src={`p:${id}.total`} lit={lit(lifts, `p:${id}.total`)} measure={measure} left={x0 - 2} />);
    return <>{out}</>;
  }
  // Room under the square only when what a strip holds cannot sit inside it.
  const sideFor = (below: number) => Math.max(3 * STRIP_MIN, Math.min(box.w - room - 12, box.h - top - below));
  const inside = (S: number) => {
    const w = stripWidths(pic.parts, S);
    return pic.parts.every((p, i) => measure(String(pic.side * p), sz.num) + 8 <= w[i]);
  };
  const below = inside(sideFor(10)) ? 10 : sz.num * 1.4 + 2;
  const S = sideFor(below);
  const x0 = room + Math.max(0, (box.w - room - S) / 2);
  const y0 = top + Math.max(0, (box.h - top - below - S) / 2);
  const ws = stripWidths(pic.parts, S);
  const xs: number[] = [];
  ws.reduce((acc, w) => { xs.push(acc); return acc + w; }, x0);
  out.push(<rect key="sq" x={x0} y={y0} width={S} height={S} style={{ fill: C.tWash, stroke: C.ink, strokeWidth: 2 }} />);
  if (ps.cut) {
    xs.slice(1).forEach((x, i) => out.push(<line key={'cut' + i} data-k={`cut:${id}:${i}`} x1={x} y1={y0 - 6} x2={x} y2={y0 + S + 6} style={{ stroke: C.ink, strokeWidth: 2.5, strokeDasharray: '6 4' }} />));
    const at = spread(pic.parts.map((p, i) => ({ x: xs[i] + ws[i] / 2, w: measure(String(p), sz.num) })), 4, box.w - 4);
    pic.parts.forEach((p, i) => out.push(<Label key={'part' + i} k={`part:${id}:${i}`} x={at[i]} y={y0 - sz.num * 0.45} text={String(p)} px={sz.num} src={`p:${id}.part${i}`} lit={lit(lifts, `p:${id}.part${i}`)} measure={measure} />));
  } else {
    out.push(<Label key="top" k={`top:${id}:${sideText}`} x={x0 + S / 2} y={y0 - sz.num * 0.45} text={sideText} px={sz.num} src={`p:${id}.side`} lit={lit(lifts, `p:${id}.side`)} measure={measure} />);
  }
  out.push(<Label key="left" k={`left:${id}:${sideText}`} x={x0 - sz.num * 0.35} y={y0 + S / 2 + sz.num * 0.35} text={sideText} px={sz.num} anchor="end" src={ps.cut ? `p:${id}.side` : undefined} lit={lit(lifts, `p:${id}.side`)} measure={measure} />);
  if (!ps.total) {
    // What each strip holds: inside when it fits, else under the square, spread so none touch.
    const under: Array<{ i: number; text: string; x: number; w: number }> = [];
    pic.parts.forEach((_, i) => {
      const text = ps.labels[i];
      if (text === undefined) return;
      const tw = measure(text, sz.num);
      const cx = xs[i] + ws[i] / 2;
      if (tw + 8 <= ws[i]) {
        out.push(<Label key={'lab' + i} k={`label:${id}:${i}`} x={cx} y={y0 + S / 2 + sz.num * 0.35} text={text} px={sz.num} color={C.tDeep} src={`p:${id}.label${i}`} lit={lit(lifts, `p:${id}.label${i}`)} measure={measure} />);
      } else under.push({ i, text, x: cx, w: tw });
    });
    const at = spread(under, 4, box.w - 4);
    under.forEach((u, j) => out.push(<Label key={'lab' + u.i} k={`label:${id}:${u.i}`} x={at[j]} y={y0 + S + sz.num * 1.1} text={u.text} px={sz.num} color={C.tDeep} src={`p:${id}.label${u.i}`} lit={lit(lifts, `p:${id}.label${u.i}`)} measure={measure} />));
  }
  if (pic.unknown && !ps.total && Object.keys(ps.labels).length === 0) out.push(<Label key="x" k={`x:${id}`} x={x0 + S / 2} y={y0 + S / 2 + sz.num * 0.4} text="x" px={sz.num * 1.2} color={C.tDeep} measure={measure} />);
  if (ps.total) out.push(<CountCard key="total" k={`total:${id}`} cx={x0 + S / 2} cy={y0 + S / 2} text={ps.total} px={sz.num} src={`p:${id}.total`} lit={lit(lifts, `p:${id}.total`)} measure={measure} left={x0 - 2} />);
  return <>{out}</>;
}

// ── Blocks of 100 ───────────────────────────────────────────────────────────

/**
 * A tens square (20 to 90 on a side) as (side ÷ 10) rows of (side ÷ 10) blocks, each 10
 * by 10 and worth 100. The side along the top ("?" until a tens root is found); once the
 * blocks are all there, how many along a side down the left, "10" under the first block
 * (a block's side) and "100" in it (or under the square when it is too small to hold it).
 */
function Blocks({ pic, ps, box, sz, lifts, measure }: Draw & { pic: Extract<Picture, { kind: 'blocks' }> }) {
  const id = pic.id;
  const d = Math.max(1, Math.round(pic.side / 10));
  const roomTop = sz.num * 1.4;
  const roomLeft = Math.max(sz.num * 1.5, measure(String(d), sz.num) + sz.num * 0.35 + 6);
  // "10" and "100" go under the square, or beside it on the right when that leaves the
  // square bigger (a phone, where height is short).
  const w100 = measure('100', sz.num);
  const rightW = sz.num * 0.6 + Math.max(measure('10', sz.num) + 8, sz.num * 0.8 + w100) + 4;
  const sUnder = Math.min(box.w - roomLeft - 12, box.h - roomTop - sz.num * 1.5 - 4);
  const sRight = Math.min(box.w - roomLeft - 12 - rightW, box.h - roomTop - 8);
  const right = sRight > sUnder;
  const below = right ? 8 : sz.num * 1.5;
  const S = Math.max(4 * d, right ? sRight : sUnder);
  const x0 = roomLeft + Math.max(0, (box.w - roomLeft - (right ? rightW : 0) - S) / 2 - roomLeft / 3);
  const y0 = roomTop + Math.max(0, (box.h - roomTop - below - S) / 2);
  const cell = S / d;
  const known = !pic.unknown || ps.side !== undefined;
  const sideText = known ? String(pic.side) : '?';
  const filled = ps.fill >= d;
  const hundredInside = measure('100', sz.num) + 10 <= cell && sz.num * 1.4 <= cell;
  const out: ReactNode[] = [];
  out.push(<rect key="frame" x={x0} y={y0} width={S} height={S} style={{ fill: 'none', stroke: C.line, strokeWidth: 1.5 }} />);
  for (let r = 0; r < d; r++) {
    const on = r < ps.fill;
    out.push(
      <g key={'r' + r} data-k={on ? `fill:${id}:${r}` : undefined} data-row={on ? r : undefined}>
        {Array.from({ length: d }, (_, c) => (
          <rect
            key={c}
            x={x0 + c * cell + 1.5}
            y={y0 + r * cell + 1.5}
            width={cell - 3}
            height={cell - 3}
            rx={Math.min(6, cell / 8)}
            style={{ fill: on ? C.tWash : 'none', stroke: on ? C.t : C.line, strokeWidth: on ? 1.5 : 1, opacity: on ? 1 : 0.45 }}
          />
        ))}
      </g>,
    );
  }
  out.push(<Label key="top" k={`top:${id}:${sideText}`} x={x0 + S / 2} y={y0 - sz.num * 0.45} text={sideText} px={sz.num} src={known ? `p:${id}.side` : undefined} lit={lit(lifts, `p:${id}.side`)} measure={measure} />);
  if (filled) {
    out.push(<Label key="left" k={`blocks:${id}`} x={x0 - sz.num * 0.35} y={y0 + S / 2 + sz.num * 0.35} text={String(d)} px={sz.num} anchor="end" color={C.tDeep} src={`p:${id}.blocks`} lit={lit(lifts, `p:${id}.blocks`)} measure={measure} />);
    // A block's side: under the first block, or beside the top-right block.
    const ux = x0 + S + 5;
    if (right) {
      out.push(<line key="unitbar" x1={ux} y1={y0 + 3} x2={ux} y2={y0 + cell - 3} style={{ stroke: C.muted, strokeWidth: 1.5 }} />);
      out.push(<Label key="unit" k={`unit:${id}`} x={ux + sz.num * 0.3} y={y0 + cell / 2 + sz.num * 0.35} text="10" px={sz.num} anchor="start" color={C.muted} src={`p:${id}.unit`} lit={lit(lifts, `p:${id}.unit`)} measure={measure} />);
    } else {
      out.push(<line key="unitbar" x1={x0 + 3} y1={y0 + S + 5} x2={x0 + cell - 3} y2={y0 + S + 5} style={{ stroke: C.muted, strokeWidth: 1.5 }} />);
      out.push(<Label key="unit" k={`unit:${id}`} x={x0 + cell / 2} y={y0 + S + 5 + sz.num * 0.95} text="10" px={sz.num} color={C.muted} src={`p:${id}.unit`} lit={lit(lifts, `p:${id}.unit`)} measure={measure} />);
    }
    // Too small to hold "100": a little block and "100" beside or under the square, clear of the "10".
    const unitRight = x0 + cell / 2 + measure('10', sz.num) / 2;
    const unitY = y0 + cell / 2 + sz.num * 0.35;
    const hx = hundredInside ? x0 + cell / 2
      : right ? ux + sz.num * 1.1 + w100 / 2
      : Math.min(box.w - 4 - w100 / 2, Math.max(x0 + S - w100 / 2, unitRight + sz.num * 0.6 + sz.num * 0.9 + w100 / 2));
    const hy = hundredInside ? y0 + Math.min(cell / 2, sz.num * 1.05) + sz.num * 0.35
      : right ? Math.max(unitY + sz.num * 1.45, y0 + S / 2 + sz.num * 0.35)
      : y0 + S + 5 + sz.num * 0.95;
    if (!hundredInside) out.push(<rect key="hkey" x={hx - w100 / 2 - sz.num * 0.8} y={hy - sz.num * 0.62} width={sz.num * 0.6} height={sz.num * 0.6} rx={2} style={{ fill: C.tWash, stroke: C.t, strokeWidth: 1.5 }} />);
    out.push(<Label key="hundred" k={`block:${id}`} x={hx} y={hy} text="100" px={sz.num} color={C.tDeep} src={`p:${id}.block`} lit={lit(lifts, `p:${id}.block`)} measure={measure} />);
  }
  const total = ps.total ?? ps.count;
  if (total !== undefined) {
    // The count of blocks, then the whole square, on a card over the middle (clear of "100").
    const cy = hundredInside && d === 2 ? y0 + S * 0.62 : y0 + S / 2;
    out.push(<CountCard key="count" k={`count:${id}:${total}`} cx={x0 + S / 2} cy={cy} text={total} px={sz.num} src={ps.total ? `p:${id}.total` : `p:${id}.count`} lit={lit(lifts, `p:${id}.total`) || lit(lifts, `p:${id}.count`)} measure={measure} left={x0 - 2} />);
  }
  return <>{out}</>;
}

// ── Fence line ──────────────────────────────────────────────────────────────

/** Where the fence line's pieces go, shared by the full line and its thin strip. */
function fenceGeometry(pic: Extract<Picture, { kind: 'fence' }>, ps: PictureState, w: number, pad: number) {
  const marks = pic.marks.filter((m) => ps.marks.includes(m.id) && m.role !== 'test');
  const values = marks.map((m) => m.square);
  if (ps.pinned) values.push(pic.pin);
  const places = fencePlaces(values, w, pad);
  return { marks, places };
}

function Fence({ pic, ps, box, sz, lifts, measure }: Draw & { pic: Extract<Picture, { kind: 'fence' }> }) {
  const id = pic.id;
  // Captions carry numbers too, so never under 20px.
  const capPx = Math.max(20, Math.round(sz.num * 0.8));
  const longest = Math.max(
    ...pic.marks.map((m) => Math.max(measure(String(m.square), sz.num), measure(`${m.side} × ${m.side}`, capPx))),
    measure(String(pic.pin), sz.num),
  );
  const { marks, places } = fenceGeometry(pic, ps, box.w, Math.max(30, longest / 2 + 4));
  const capY = Math.max(capPx * 1.05, box.h / 2 - sz.num * 2.1);
  const valY = capY + sz.num * 1.35;
  const lineY = valY + Math.max(sz.num * 0.75, 18);
  const out: ReactNode[] = [];
  const xs = Array.from(places.values());
  const left = Math.min(...xs, box.w / 2) - 24;
  const right = Math.max(...xs, box.w / 2) + 24;
  out.push(<line key="line" x1={Math.max(4, left)} y1={lineY} x2={Math.min(box.w - 4, right)} y2={lineY} style={{ stroke: C.muted, strokeWidth: 2.5, strokeLinecap: 'round' }} />);
  for (const m of marks) {
    const x = places.get(m.square) ?? 0;
    const target = m.role === 'target';
    out.push(
      <g key={m.id} data-k={`mark:${id}:${m.id}`}>
        <line x1={x} y1={lineY - 9} x2={x} y2={lineY + 9} style={{ stroke: C.ink, strokeWidth: 2.5 }} />
        <Label x={x} y={valY} text={String(m.square)} px={sz.num} color={target ? C.tDeep : C.ink} src={`m:${id}.${m.id}.square`} lit={lit(lifts, `m:${id}.${m.id}.square`)} measure={measure} />
        <Label x={x} y={capY} text={`${m.side} × ${m.side}`} px={capPx} weight={700} color={C.muted} src={`m:${id}.${m.id}.side`} lit={lit(lifts, `m:${id}.${m.id}.side`)} measure={measure} />
      </g>,
    );
  }
  if (ps.pinned) {
    const target = ps.hop ? pic.marks.find((m) => m.id === ps.hop!.to) : undefined;
    const x0 = places.get(pic.pin) ?? box.w / 2;
    const x = ps.landed && target ? places.get(target.square) ?? x0 : x0;
    const tested = pic.marks.some((m) => m.role === 'test' && ps.marks.includes(m.id));
    out.push(
      <g key="pin" data-k={`pin:${id}:${ps.landed ? 'landed' : 'up'}`} transform={`translate(${x - x0} 0)`}>
        <path d={`M ${x0 - 9} ${lineY - 16} L ${x0 + 9} ${lineY - 16} L ${x0} ${lineY - 2} Z`} style={{ fill: C.action }} />
        {!ps.landed && <Label x={x0} y={valY - sz.num * 0.05 - 8} text={String(pic.pin)} px={sz.num} color={C.action} src={`p:${id}.pin`} lit={lit(lifts, `p:${id}.pin`)} measure={measure} />}
      </g>,
    );
    if (tested) {
      const w = measure(String(pic.pin), sz.num) + 16;
      out.push(<rect key="test" data-k={`test:${id}`} x={x0 - w / 2} y={valY - sz.num * 1.05 - 8} width={w} height={sz.num * 1.4} rx={sz.num * 0.7} style={{ fill: 'none', stroke: C.tDeep, strokeWidth: 2.5 }} />);
    }
    if (ps.hop && target) {
      const xt = places.get(target.square) ?? x0;
      const depth = sz.num * 1.5;
      const mid = (x0 + xt) / 2;
      const d = `M ${x0} ${lineY + 6} Q ${mid} ${lineY + 6 + depth * 1.6} ${xt} ${lineY + 6}`;
      out.push(
        <g key="hop" data-k={`hop:${id}`}>
          <path data-hop="" d={d} style={{ fill: 'none', stroke: C.hintInk, strokeWidth: 2.5, strokeDasharray: '1 0' }} />
          <path d={`M ${xt - 6 * Math.sign(xt - x0)} ${lineY + 12} L ${xt} ${lineY + 6} L ${xt - 1 * Math.sign(xt - x0)} ${lineY + 14}`} style={{ fill: 'none', stroke: C.hintInk, strokeWidth: 2.5 }} />
          <Label x={mid} y={lineY + 6 + depth * 0.8 + sz.num * 0.95} text={ps.hop.label} px={sz.num} color={C.hintInk} src={`p:${id}.hop`} lit={lit(lifts, `p:${id}.hop`)} measure={measure} />
        </g>,
      );
    }
  }
  return <>{out}</>;
}

/** A fence that has done its work: a faded thin strip above the picture. */
export function FenceStrip({ pic, ps, box, sz, measure }: Omit<Draw, 'lifts'> & { pic: Extract<Picture, { kind: 'fence' }> }) {
  const longest = Math.max(...pic.marks.map((m) => measure(String(m.square), sz.num)), measure(String(pic.pin), sz.num));
  const { marks, places } = fenceGeometry(pic, ps, box.w, Math.max(26, longest / 2 + 6));
  const y = box.h * 0.7;
  return (
    <g style={{ opacity: 0.7 }}>
      <line x1={8} y1={y + 6} x2={box.w - 8} y2={y + 6} style={{ stroke: C.muted, strokeWidth: 1.5, strokeDasharray: '2 5' }} />
      {marks.map((m: FenceMark) => (
        <text key={m.id} data-src={`m:${pic.id}.${m.id}.square`} x={places.get(m.square)} y={y} textAnchor="middle" style={{ fontSize: sz.num, fontWeight: 700, fill: C.ink }}>{m.square}</text>
      ))}
      {ps.pinned && (
        <text data-src={`p:${pic.id}.pin`} x={places.get(pic.pin)} y={y} textAnchor="middle" style={{ fontSize: sz.num, fontWeight: 800, fill: C.action }}>{pic.pin}</text>
      )}
    </g>
  );
}

// ── Last-digit card ─────────────────────────────────────────────────────────

function Digits({ pic, ps, box, sz, lifts, measure }: Draw & { pic: Extract<Picture, { kind: 'digits' }> }) {
  const id = pic.id;
  // Rows close up (never under 1.3 lines) so the card fits the space it has.
  const lh = Math.max(sz.num * 1.3, Math.min(sz.num * 1.55, (box.h - sz.num * 0.6 - 8) / (1 + pic.rows.length)));
  const rows = pic.rows.map((r, i) => ({ ...r, i })).filter((r) => ps.digits.includes(r.i));
  const widest = Math.max(measure('ends in 0', sz.num), ...pic.rows.map((r) => measure(`${r.digit} × ${r.digit} = ${r.square}`, sz.num)));
  const cw = Math.min(box.w - 16, widest + sz.num * 2);
  const ch = lh * (1 + pic.rows.length) + sz.num * 0.6;
  const x0 = (box.w - cw) / 2;
  const y0 = Math.max(4, (box.h - ch) / 2);
  const out: ReactNode[] = [];
  out.push(<rect key="card" x={x0} y={y0} width={cw} height={ch} rx={14} style={{ fill: C.card, stroke: C.line, strokeWidth: 2 }} />);
  const head = `ends in ${pic.lastDigit}`;
  const hw = measure(head, sz.num);
  out.push(<text key="ends" x={box.w / 2 - hw / 2} y={y0 + lh * 0.85} style={{ fontSize: sz.num, fontWeight: 700, fill: C.muted }}>ends in </text>);
  out.push(<Label key="last" k={`last:${id}`} x={box.w / 2 + hw / 2} y={y0 + lh * 0.85} text={String(pic.lastDigit)} px={sz.num} anchor="end" color={ps.last ? C.tDeep : C.muted} src={`p:${id}.last`} lit={lit(lifts, `p:${id}.last`) || ps.last} measure={measure} />);
  rows.forEach((r) => {
    const y = y0 + lh * (r.i + 1.85);
    const sq = String(r.square);
    const xr = box.w / 2 + widest / 2;
    const lastW = measure(sq.slice(-1), sz.num);
    out.push(
      <g key={'row' + r.i} data-k={`digit:${id}:${r.i}`}>
        <text x={xr} y={y} textAnchor="end" style={{ fontSize: sz.num, fontWeight: 800, fill: C.ink }}>
          <tspan data-src={`p:${id}.row${r.i}.digit`}>{r.digit}</tspan>{` × ${r.digit} = `}<tspan data-src={`p:${id}.row${r.i}.square`}>{sq.slice(0, -1)}<tspan style={{ fill: C.tDeep }}>{sq.slice(-1)}</tspan></tspan>
        </text>
        <rect x={xr - lastW + 1} y={y + sz.num * 0.14} width={lastW - 2} height={Math.max(3, sz.num * 0.14)} rx={1.5} style={{ fill: C.t }} />
      </g>,
    );
  });
  return <>{out}</>;
}

// ── Growing square ──────────────────────────────────────────────────────────

function Grow({ pic, ps, box, sz, lifts, measure }: Draw & { pic: Extract<Picture, { kind: 'grow' }> }) {
  const id = pic.id;
  const out: ReactNode[] = [];
  const room = sz.num * 1.5;
  const right = sz.num * 2.2;
  const below = sz.num * 1.9;
  const S = Math.max(60, Math.min(box.w - room - right - 8, box.h - room - below - 4));
  const x0 = room + Math.max(0, (box.w - room - right - S) / 2);
  const y0 = room + Math.max(0, (box.h - room - below - S) / 2);
  const piece = (k: string, x: number, y: number, w: number, h: number, on: boolean, fill = C.hl) => (
    <rect key={k} data-k={on ? `${k}:${id}` : undefined} x={x} y={y} width={w} height={h} style={{ fill: on ? fill : 'none', stroke: on ? C.ink : 'none', strokeWidth: 1.5 }} />
  );
  const has = (p: string) => (ps.pieces as string[]).includes(p);
  const newSide = has('corner') || has('border') || has('sides');

  if (pic.how === 'gap') {
    // The L of g tiles; the corner lifts off; the two arms lie side by side, equal.
    const h = pic.from;
    const u = Math.max(14, Math.min(S / (h + 1), 26));
    const len = Math.min(S, Math.max(u * 3, (S * h) / (h + 1)));
    const lx = x0;
    const ly = y0;
    const g = 2 * h + 1;
    if (!ps.split) {
      out.push(<rect key="old" x={lx} y={ly} width={len} height={len} style={{ fill: 'none', stroke: C.line, strokeWidth: 1.5, strokeDasharray: '4 4' }} />);
      out.push(piece('col', lx + len, ly, u, len, true));
      out.push(piece('row', lx, ly + len, len, u, true));
      out.push(
        <g key="corner" data-k={ps.lifted ? `lift:${id}` : `corner:${id}`} transform={ps.lifted ? `translate(${u * 0.9} ${u * 0.9})` : undefined}>
          {piece('cornerTile', lx + len, ly + len, u, u, true, ps.lifted ? C.hint : C.hl)}
          {ps.lifted && <Label x={lx + len + u * 1.6 + sz.num * 0.4} y={ly + len + u * 1.4 + sz.num * 0.35} text="1" px={sz.num} src={`p:${id}.corner`} lit={lit(lifts, `p:${id}.corner`)} measure={measure} />}
        </g>,
      );
      const label = ps.lifted ? String(g - 1) : String(g);
      out.push(<Label key="count" k={`gcount:${id}:${label}`} x={lx + len / 2} y={ly + len / 2 + sz.num * 0.35} text={label} px={sz.num} color={C.tDeep} src={ps.lifted ? `p:${id}.arms` : undefined} lit={lit(lifts, `p:${id}.arms`)} measure={measure} />);
    } else {
      // Two equal arms.
      const y1 = ly + S * 0.25;
      const y2 = y1 + u * 2.2;
      out.push(<g key="armA" data-k={`armA:${id}`}>{piece('a', lx, y1, len, u, true)}<Label x={lx + len + sz.num * 0.4} y={y1 + u / 2 + sz.num * 0.35} text={String(h)} px={sz.num} anchor="start" src={`p:${id}.row`} lit={lit(lifts, `p:${id}.row`) || lit(lifts, `p:${id}.side`)} measure={measure} /></g>);
      out.push(<g key="armB" data-k={`armB:${id}`}>{piece('b', lx, y2, len, u, true)}<Label x={lx + len + sz.num * 0.4} y={y2 + u / 2 + sz.num * 0.35} text={String(h)} px={sz.num} anchor="start" src={`p:${id}.side`} lit={lit(lifts, `p:${id}.side`)} measure={measure} /></g>);
      out.push(<g key="corner1" data-src={`p:${id}.corner`}>{piece('c', lx, y2 + u * 2, u, u, true, C.hint)}</g>);
      out.push(<Label key="new" k={`gnew:${id}`} x={lx + u * 1.6} y={y2 + u * 2.75 + sz.num * 0.2} text={`${h + 1} on a side`} px={sz.num} anchor="start" weight={600} color={C.muted} src={`p:${id}.new`} lit={lit(lifts, `p:${id}.new`)} measure={measure} />);
    }
    return <>{out}</>;
  }

  const k = pic.to - pic.from;
  if (pic.tiles) {
    // Every tile drawn: the old square soft, the new pieces in the highlight colour.
    const t = Math.max(4, Math.floor(S / pic.to));
    const off = pic.how === 'border' ? 1 : 0;
    for (let r = 0; r < pic.to; r++) for (let c = 0; c < pic.to; c++) {
      const inOld = r >= off && c >= off && r < off + pic.from && c < off + pic.from;
      let kind = inOld ? 'old' : '';
      if (!inOld) {
        if (pic.how === 'border') kind = has('border') ? 'border' : '';
        else if (pic.how === 'twoSides') kind = has('sides') ? 'sides' : '';
        else if (r < pic.from && c >= pic.from) kind = has('column') ? 'column' : '';
        else if (r >= pic.from && c < pic.from) kind = has('row') ? 'row' : '';
        else kind = has('corner') ? 'corner' : '';
      }
      if (!kind) continue;
      out.push(<rect key={`t${r}-${c}`} data-k={kind === 'old' ? undefined : `${kind}:${id}`} x={x0 + c * t + 0.5} y={y0 + r * t + 0.5} width={t - 1} height={t - 1} rx={1.5} style={{ fill: kind === 'old' ? C.soft : C.hl, stroke: kind === 'old' ? C.line : C.ink, strokeWidth: 1 }} />);
    }
    const oldX = x0 + off * t;
    const oldY = y0 + off * t;
    out.push(<Label key="old" k={`old:${id}`} x={oldX + (pic.from * t) / 2} y={oldY + (pic.from * t) / 2 + sz.num * 0.35} text={String(pic.from * pic.from)} px={sz.num} color={C.muted} src={`p:${id}.old`} lit={lit(lifts, `p:${id}.old`)} measure={measure} />);
    const sideNow = newSide ? pic.to : pic.from;
    const sideW = (newSide ? pic.to : pic.from) * t;
    out.push(<Label key="top" k={`side:${id}:${sideNow}`} x={(newSide ? x0 : oldX) + sideW / 2} y={y0 - sz.num * 0.45} text={String(sideNow)} px={sz.num} src={newSide ? `p:${id}.new` : `p:${id}.side`} lit={lit(lifts, newSide ? `p:${id}.new` : `p:${id}.side`)} measure={measure} />);
    if (pic.how === 'rowColumn') {
      if (has('column')) out.push(<Label key="colL" k={`colL:${id}`} x={x0 + pic.to * t + sz.num * 0.3} y={y0 + (pic.from * t) / 2 + sz.num * 0.35} text={String(pic.from)} px={sz.num} anchor="start" color={C.tDeep} src={`p:${id}.column`} lit={lit(lifts, `p:${id}.column`)} measure={measure} />);
      if (has('row')) out.push(<Label key="rowL" k={`rowL:${id}`} x={x0 + (pic.from * t) / 2} y={y0 + pic.to * t + sz.num * 1.05} text={String(pic.from)} px={sz.num} color={C.tDeep} src={`p:${id}.row`} lit={lit(lifts, `p:${id}.row`)} measure={measure} />);
      if (has('corner')) out.push(<Label key="corL" k={`corL:${id}`} x={x0 + pic.to * t + sz.num * 0.3} y={y0 + pic.to * t + sz.num * 0.9} text="1" px={sz.num} anchor="start" color={C.tDeep} src={`p:${id}.corner`} lit={lit(lifts, `p:${id}.corner`)} measure={measure} />);
    }
    return <>{out}</>;
  }
  // A shape too big for tiles: pieces drawn thick enough to see, on the sides named.
  const th = Math.max(16, Math.min(S * 0.22, (S * k) / pic.to));
  const off = pic.how === 'border' ? th / 2 : 0;
  const o = pic.how === 'border' ? S - th : S - th;
  const ox = x0 + off;
  const oy = y0 + off;
  out.push(<rect key="old" x={ox} y={oy} width={o} height={o} style={{ fill: C.soft, stroke: C.line, strokeWidth: 1.5 }} />);
  out.push(<Label key="oldL" k={`old:${id}`} x={ox + o / 2} y={oy + o / 2 + sz.num * 0.35} text={String(pic.from * pic.from)} px={sz.num} color={C.muted} src={`p:${id}.old`} lit={lit(lifts, `p:${id}.old`)} measure={measure} />);
  if (pic.how === 'border') {
    if (has('border')) {
      out.push(piece('bt', x0, y0, S, th / 2, true));
      out.push(piece('bb', x0, y0 + S - th / 2, S, th / 2, true));
      out.push(piece('bl', x0, y0 + th / 2, th / 2, S - th, true));
      out.push(piece('br', x0 + S - th / 2, y0 + th / 2, th / 2, S - th, true));
    }
  } else if (pic.how === 'twoSides') {
    if (has('sides')) {
      out.push(piece('sr', ox + o, oy, th, o, true));
      out.push(piece('sb', ox, oy + o, o, th, true));
      out.push(piece('sc', ox + o, oy + o, th, th, true));
    }
  } else {
    out.push(piece('column', ox + o, oy, th, o, has('column')));
    out.push(piece('row', ox, oy + o, o, th, has('row')));
    out.push(piece('corner', ox + o, oy + o, th, th, has('corner')));
    if (has('column')) out.push(<Label key="colL" k={`colL:${id}`} x={ox + o + th + sz.num * 0.3} y={oy + o / 2 + sz.num * 0.35} text={String(pic.from)} px={sz.num} anchor="start" color={C.tDeep} src={`p:${id}.column`} lit={lit(lifts, `p:${id}.column`)} measure={measure} />);
    if (has('row')) out.push(<Label key="rowL" k={`rowL:${id}`} x={ox + o / 2} y={oy + o + th + sz.num * 1.05} text={String(pic.from)} px={sz.num} color={C.tDeep} src={`p:${id}.row`} lit={lit(lifts, `p:${id}.row`)} measure={measure} />);
    if (has('corner')) out.push(<Label key="corL" k={`corL:${id}`} x={ox + o + th + sz.num * 0.3} y={oy + o + th + sz.num * 0.6} text="1" px={sz.num} anchor="start" color={C.tDeep} src={`p:${id}.corner`} lit={lit(lifts, `p:${id}.corner`)} measure={measure} />);
  }
  const sideNow = newSide ? pic.to : pic.from;
  out.push(<Label key="top" k={`side:${id}:${sideNow}`} x={newSide ? x0 + S / 2 : ox + o / 2} y={y0 - sz.num * 0.45} text={String(sideNow)} px={sz.num} src={newSide ? `p:${id}.new` : `p:${id}.side`} lit={lit(lifts, newSide ? `p:${id}.new` : `p:${id}.side`)} measure={measure} />);
  return <>{out}</>;
}

// ── Odd-number layers ───────────────────────────────────────────────────────

function Layers({ pic, ps, box, sz, measure }: Draw & { pic: Extract<Picture, { kind: 'layers' }> }) {
  const n = pic.side;
  const S = Math.min(box.w - 16, box.h - sz.num * 1.6);
  const t = Math.max(4, Math.floor(S / n));
  const x0 = (box.w - t * n) / 2;
  const y0 = sz.num * 1.2;
  const out: ReactNode[] = [];
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
    const layer = Math.max(r, c) + 1;
    const on = layer <= ps.layers;
    out.push(<rect key={`${r}-${c}`} data-k={on ? `layer:${pic.id}:${layer}` : undefined} x={x0 + c * t + 0.5} y={y0 + r * t + 0.5} width={t - 1} height={t - 1} style={{ fill: on ? (layer % 2 ? C.tWash : C.hl) : 'none', stroke: C.line, strokeWidth: 1 }} />);
  }
  out.push(<Label key="n" x={box.w / 2} y={y0 - sz.num * 0.35} text={String(n)} px={sz.num} measure={measure} />);
  return <>{out}</>;
}

/** The large picture, drawn to fill `box`. */
export function PictureView(props: Draw) {
  const { pic } = props;
  switch (pic.kind) {
    case 'tiles': return <Tiles {...props} pic={pic} />;
    case 'strips': return <Strips {...props} pic={pic} />;
    case 'blocks': return <Blocks {...props} pic={pic} />;
    case 'fence': return <Fence {...props} pic={pic} />;
    case 'digits': return <Digits {...props} pic={pic} />;
    case 'grow': return <Grow {...props} pic={pic} />;
    case 'layers': return <Layers {...props} pic={pic} />;
    default: return null;
  }
}

/** The options row: the question's numbers as chips, each with its verdict (neutral colours). */
export function OptionsRow({ pic, ps, box, sz, lifts, measure, answer }: Draw & { answer: boolean }) {
  if (pic.kind !== 'options') return null;
  const n = pic.values.length;
  const gap = 8;
  const cw = chipWidth(n, box.w);
  const chipH = sz.num * 1.5;
  const words = VERDICT_WORDS;
  return (
    <>
      {pic.values.map((o, i) => {
        const v = ps.verdicts[i];
        const x = gap + i * (cw + gap);
        const knocked = v === 'gap' || v === 'lastDigit' || v === 'lastTwo';
        const fit = (sz.num * (cw - 12)) / Math.max(1, measure(String(o), sz.num));
        const px = Math.max(Math.min(sz.num, 20), Math.min(sz.num, fit));
        return (
          <g key={i} data-k={v ? `verdict:${pic.id}:${i}:${v}` : `chip:${pic.id}:${i}`}>
            <rect x={x} y={4} width={cw} height={chipH} rx={chipH / 2} style={{ fill: lifts.has(`p:${pic.id}.opt${i}`) ? C.hl : C.card, stroke: v === 'lands' ? C.ink : C.line, strokeWidth: v === 'lands' ? 2.5 : 1.5, strokeDasharray: knocked ? '5 4' : undefined }} />
            <Label x={x + cw / 2} y={4 + chipH / 2 + px * 0.36} text={String(o)} px={px} color={knocked ? C.muted : C.ink} src={`p:${pic.id}.opt${i}`} measure={measure} />
            {v && (() => {
              const fit = verdictFit(words[v](o), cw, sz, measure);
              return (
                <text data-src={v === 'lastDigit' ? `p:${pic.id}.last${i}` : v === 'lastTwo' ? `p:${pic.id}.two${i}` : undefined} x={x + cw / 2} y={4 + chipH + fit.px * 1.05} textAnchor="middle" style={{ fontSize: fit.px, fontWeight: 700, fill: C.muted }}>
                  {fit.lines.map((ln, j) => <tspan key={j} x={x + cw / 2} dy={j === 0 ? 0 : fit.px * 1.1}>{ln}</tspan>)}
                </text>
              );
            })()}
            {v === 'lands' && answer && <rect x={x - 3} y={1} width={cw + 6} height={chipH + 6} rx={(chipH + 6) / 2} style={{ fill: 'none', stroke: 'var(--color-success)', strokeWidth: 2.5 }} />}
            {v !== 'lastDigit' && <g data-src={`p:${pic.id}.last${i}`} />}
            {v !== 'lastTwo' && <g data-src={`p:${pic.id}.two${i}`} />}
          </g>
        );
      })}
    </>
  );
}

const VERDICT_WORDS: Record<string, (o: number) => string> = {
  lands: () => 'a square',
  gap: () => 'in a gap',
  lastDigit: (o) => (o % 10 === 0 ? 'one zero' : `ends in ${o % 10}`),
  lastTwo: (o) => `ends in ${o % 100}`,
};

/** The width of one option chip. */
function chipWidth(n: number, width: number): number {
  return (width - 8 * (n + 1)) / n;
}

/**
 * How the words under an option fit its chip: words with a number ("ends in 7") stay
 * at 20px or more and break onto two lines when they must; words without one shrink
 * (to 13px at least) before they would break.
 */
function verdictFit(text: string, cw: number, sz: Sizes, measure: Measure): { px: number; lines: string[] } {
  const base = Math.max(20, sz.quiet);
  if (measure(text, base) <= cw - 2) return { px: base, lines: [text] };
  // Too wide: two lines at full size ("a" / "square"); only a word wider than the chip by
  // itself is made smaller to fit.
  const cut = text.lastIndexOf(' ');
  const lines = cut > 0 ? [text.slice(0, cut), text.slice(cut + 1)] : [text];
  const widest = Math.max(...lines.map((l) => measure(l, base)));
  const px = widest <= cw - 2 ? base : Math.max(13, Math.floor((base * (cw - 2)) / widest));
  return { px, lines };
}

/** How tall the options row is: the chips, then one or two lines of words under them. */
export function optionsHeight(sz: Sizes, pic: Picture, width: number, measure: Measure, verdicts: ReadonlySet<string>): number {
  const base = Math.max(20, sz.quiet);
  if (pic.kind !== 'options') return sz.num * 1.5 + base * 1.35 + 8;
  const cw = chipWidth(pic.values.length, width);
  const kinds = Object.keys(VERDICT_WORDS).filter((k) => verdicts.has(k));
  const lines = Math.max(1, ...pic.values.flatMap((o) => kinds.map((k) => verdictFit(VERDICT_WORDS[k](o), cw, sz, measure).lines.length)));
  return sz.num * 1.5 + base * (0.35 + lines * 1.1) + 8;
}

/** A sentence describing a picture as it stands, for the text alternative. */
export function describePicture(pic: Picture, ps: PictureState): string {
  switch (pic.kind) {
    case 'tiles':
      return `A square of tiles, ${pic.unknown && ps.side === undefined ? 'side unknown' : `${pic.side} on each side`}${ps.total || ps.count ? `, ${ps.total ?? ps.count} tiles` : ''}.`;
    case 'strips':
      return `A square ${pic.side} on each side${ps.cut ? `, cut into ${pic.parts.join(' and ')}` : ''}${Object.keys(ps.labels).length ? `, strips of ${Object.values(ps.labels).join(' and ')}` : ''}${ps.total ? `, ${ps.total} in all` : ''}.`;
    case 'fence': {
      const marks = pic.marks.filter((m) => ps.marks.includes(m.id) && m.role !== 'test').map((m) => `${m.square} (${m.side} times ${m.side})`);
      return `A number line with squares marked: ${marks.join(', ')}${ps.pinned ? `; ${pic.pin} is pinned` : ''}${ps.hop ? `; a hop of ${ps.hop.label}` : ''}.`;
    }
    case 'digits':
      return `Squares ending in ${pic.lastDigit}: ${pic.rows.filter((_, i) => ps.digits.includes(i)).map((r) => `${r.digit} times ${r.digit} is ${r.square}`).join(', ')}.`;
    case 'blocks':
      return `A square of blocks of 100, ${pic.unknown && ps.side === undefined ? 'side unknown' : `${pic.side} on each side`}${ps.total || ps.count ? `, ${ps.total ?? `${ps.count} blocks`}` : ''}.`;
    case 'grow':
      return `A square of ${pic.from} on each side${ps.pieces.length ? `, growing to ${pic.to}` : ''}.`;
    case 'layers':
      return `A square of ${pic.side} in layers.`;
    case 'options':
      return `The options: ${pic.values.join(', ')}.`;
    default:
      return '';
  }
}
