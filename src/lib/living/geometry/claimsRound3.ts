/**
 * Truth rules for the picture claims of the round 3 geometry scenes (./buildRound3Area.ts; design:
 * design/living-maths/boards/area-angles-round3.md). Each is run by ./checks.ts whenever a scene
 * makes the claim, and a scene of a round 3 kind must make the claims its kind needs (NEEDS_ROUND3).
 * Exact wherever the lesson's numbers are the picture (a square's sides, a border's width, a
 * triangle's base and height are drawn in the question's own units); where a regular polygon has
 * corners that are not whole numbers, to the tolerance the rule states.
 *
 *   square     four exactly equal sides drawn with square corners, one label per side and all equal,
 *              drawn as long as the label; the perimeter (if named) is four sides, the area (if
 *              named) the side times itself;
 *   trial      a dashed square of the near side in the square's corner, exactly that share of the
 *              side, labelled with its own area, smaller than the area; the side's own square is
 *              exactly the area; both products are rows of the working;
 *   regular    every side labelled the same and marked equal, drawn equal (0.5%), every corner the
 *              regular polygon's angle (half a degree);
 *   lengthDiff one side is the other and the extra, exactly;
 *   inset      a border of one width: the inner rectangle sits exactly that width in from every side,
 *              its labels are the outer ones less two widths, each width mark spans the border, any
 *              cut corner is a square of the width in a corner of the sheet;
 *   triBack    the triangle stands on its base with its height, both drawn as long as their labels;
 *              its area label is exactly half the base times the height; the half mark is half the
 *              side it halves, beside it, from one end.
 *
 * Angles (./buildRound3Angles.ts), which also use the earlier rules sum, parts and together:
 *
 *   rays       the two lines drawn as a wedge's arms start at its point and run along its two sides;
 *   alternate  two parallel lines (apart) crossed by a third; each wedge sits at a crossing, between
 *              its own line and the third, opening inside the pair, the two on opposite sides of the
 *              third line, equal, as big as the angle the lines make; the pair's label is both;
 *   spokes     as many equally spaced, equally long spokes from the full turn's centre as there are
 *              equal parts, and every part of every wedge ends on a spoke;
 *   sideBySide wedges laid one after another from the protractor's start, each as big as its label
 *              (whether or not they fill it: the picture shows a pair that does not fit).
 */

import { add, cmp, eq, isZero, mul, q, sub, type Q } from '../build/rational';
import { exactCoord } from './numbers';
import { itemById, measureById } from './state';
import type { Claim, GeoKind, GeoScene, Measure, Pt, StageItem } from './types';

type Bad = (msg: string) => void;
type ClaimOf<K extends Claim['kind']> = Extract<Claim, { kind: K }>;
type Poly = Extract<StageItem, { kind: 'poly' }>;
type Seg = Extract<StageItem, { kind: 'seg' }>;

/** The claims each round 3 kind of scene must make. */
export const NEEDS_ROUND3: Partial<Record<GeoKind, Claim['kind'][]>> = {
  squareBack: ['square', 'shape', 'perimeter'],
  squareTrial: ['square', 'trial', 'shape'],
  regular: ['shape', 'perimeter', 'regular'],
  diffRect: ['shape', 'perimeter', 'extraSide', 'lengthDiff'],
  inset: ['inset'],
  triBack: ['triBack'],
  suppPart: ['together', 'sum'],
  parallel: ['alternate', 'sum'],
  spokes: ['parts', 'sum', 'spokes'],
  suppComp: ['parts', 'sum', 'together'],
  halves: ['sum', 'together', 'rays'],
  shareArm: ['together', 'rays'],
  raysFan: ['together', 'rays'],
  sameTaken: ['sum', 'together'],
  pairs: ['sideBySide', 'together'],
};

const ROUND3_CLAIMS = new Set<Claim['kind']>(['square', 'trial', 'regular', 'lengthDiff', 'inset', 'triBack', 'rays', 'alternate', 'spokes', 'sideBySide']);

/** Run a round 3 claim's rule; false when the claim is not one of these. */
export function claimRound3(scene: GeoScene, c: Claim, bad: Bad): boolean {
  if (!ROUND3_CLAIMS.has(c.kind)) return false;
  if (c.kind === 'square') claimSquare(scene, c, bad);
  else if (c.kind === 'trial') claimTrial(scene, c, bad);
  else if (c.kind === 'regular') claimRegular(scene, c, bad);
  else if (c.kind === 'lengthDiff') claimLengthDiff(scene, c, bad);
  else if (c.kind === 'inset') claimInset(scene, c, bad);
  else if (c.kind === 'triBack') claimTriBack(scene, c, bad);
  else if (c.kind === 'rays') claimRays(scene, c, bad);
  else if (c.kind === 'alternate') claimAlternate(scene, c, bad);
  else if (c.kind === 'spokes') claimSpokes(scene, c, bad);
  else if (c.kind === 'sideBySide') claimSideBySide(scene, c, bad);
  return true;
}

// ── Exact helpers ─────────────────────────────────────────────────────────────

function exactPt(p: Pt): [Q, Q] | null {
  const x = exactCoord(p[0]);
  const y = exactCoord(p[1]);
  return x && y ? [x, y] : null;
}

/** An axis-aligned rectangle, read exactly: its left, right, top and bottom. Null when it is not one. */
function axisRect(poly: Poly): { x0: Q; x1: Q; y0: Q; y1: Q } | null {
  if (poly.pts.length !== 4) return null;
  const ps = poly.pts.map(exactPt);
  if (ps.some((p) => !p)) return null;
  const [a, b, c, d] = ps as Array<[Q, Q]>;
  // Corners in order: top left, top right, bottom right, bottom left (y runs down).
  if (!eq(a[1], b[1]) || !eq(c[1], d[1]) || !eq(a[0], d[0]) || !eq(b[0], c[0])) return null;
  if (cmp(b[0], a[0]) <= 0 || cmp(d[1], a[1]) <= 0) return null;
  return { x0: a[0], x1: b[0], y0: a[1], y1: d[1] };
}

/** Squared length of edge e, exactly. */
function edgeSq(poly: Poly, e: number): Q | null {
  const a = exactPt(poly.pts[e]);
  const b = exactPt(poly.pts[(e + 1) % poly.pts.length]);
  if (!a || !b) return null;
  const dx = sub(a[0], b[0]);
  const dy = sub(a[1], b[1]);
  return add(mul(dx, dx), mul(dy, dy));
}

function lengthOn(scene: GeoScene, id: string, poly: string, edge: number, bad: Bad, rule: string): Measure | null {
  const m = measureById(scene, id);
  if (!m || m.family !== 'length' || !('edge' in m.on) || m.on.item !== poly || m.on.edge !== edge) {
    bad(`${rule}: ${id} is not a length on edge ${edge}`);
    return null;
  }
  return m;
}

const drawnScale = (scene: GeoScene) => scene.stage.map.sx === scene.stage.map.sy && scene.scale === 'exact';

// ── A square ──────────────────────────────────────────────────────────────────

function claimSquare(scene: GeoScene, c: ClaimOf<'square'>, bad: Bad): void {
  const poly = itemById(scene, c.poly);
  if (poly?.kind !== 'poly' || poly.pts.length !== 4) { bad('square: not a four-sided shape'); return; }
  const r = axisRect(poly);
  if (!r) { bad('square: not drawn as an upright rectangle'); return; }
  if (!eq(sub(r.x1, r.x0), sub(r.y1, r.y0))) bad('square: the sides are not drawn equal');
  if (!drawnScale(scene)) bad('square: not drawn to scale');
  const ms = c.edges.map((id, e) => lengthOn(scene, id, c.poly, e, bad, 'square'));
  if (ms.some((m) => !m)) return;
  const side = ms[0]!.value;
  for (const m of ms) if (!eq(m!.value, side) || m!.unit !== ms[0]!.unit) bad('square: the four sides are not labelled equal');
  // Drawn exactly as long as its label (the square is drawn in the question's units).
  const len = edgeSq(poly, 0);
  if (!len || !eq(len, mul(side, side))) bad('square: the side is not drawn as long as its label');
  if (c.per) {
    const p = measureById(scene, c.per);
    if (!p || p.family !== 'length' || p.unit !== ms[0]!.unit || !eq(p.value, mul(q(4), side))) bad('square: the perimeter is not four sides');
  }
  if (c.area) {
    const a = measureById(scene, c.area);
    if (!a || a.family !== 'area' || a.unit !== ms[0]!.unit || !eq(a.value, mul(side, side))) bad('square: the area is not the side times itself');
    else if (!('inside' in a.on) || a.on.item !== c.poly) bad('square: the area is not written inside the square');
  }
}

// ── Trying squares ────────────────────────────────────────────────────────────

function rowWith(scene: GeoScene, a: Q, b: Q): boolean {
  return scene.lines.some((ln) => {
    const t = ln.work?.tokens ?? [];
    return ln.work?.kind === 'calc' && t.length === 5 && t[0].t === 'num' && eq(t[0].v, a) && t[1].t === 'op' && t[1].s === '×'
      && t[2].t === 'num' && eq(t[2].v, a) && t[4].t === 'num' && eq(t[4].v, b);
  });
}

function claimTrial(scene: GeoScene, c: ClaimOf<'trial'>, bad: Bad): void {
  const poly = itemById(scene, c.poly);
  const near = itemById(scene, c.near);
  const side = measureById(scene, c.side);
  const area = measureById(scene, c.area);
  const nearArea = measureById(scene, c.nearArea);
  if (poly?.kind !== 'poly' || near?.kind !== 'poly' || !side || !area || !nearArea) { bad('trial: missing'); return; }
  const r = axisRect(poly);
  const n = axisRect(near);
  if (!r || !n) { bad('trial: the squares are not drawn upright'); return; }
  if (near.role !== 'box') bad('trial: the near square is not drawn dashed');
  const b = sub(n.x1, n.x0);
  if (!eq(b, sub(n.y1, n.y0))) bad('trial: the near square is not a square');
  // In the square's top left corner, inside it.
  if (!eq(n.x0, r.x0) || !eq(n.y0, r.y0)) bad('trial: the near square is not in the corner');
  if (cmp(n.x1, r.x1) >= 0 || cmp(n.y1, r.y1) >= 0) bad('trial: the near square is not smaller than the square');
  if (!eq(nearArea.value, mul(b, b)) || nearArea.family !== 'area') bad('trial: the near square is not labelled with its own area');
  if (!('inside' in nearArea.on) || nearArea.on.item !== c.near) bad('trial: the near area is not written in the near square');
  if (area.family !== 'area' || !eq(area.value, mul(side.value, side.value))) bad('trial: the side tried does not make the area exactly');
  if (cmp(nearArea.value, area.value) >= 0) bad('trial: the near square is not smaller than the area');
  if (!rowWith(scene, b, mul(b, b))) bad('trial: the near square is never worked out');
  if (!rowWith(scene, side.value, area.value)) bad('trial: the side is never tried');
}

// ── A regular polygon ─────────────────────────────────────────────────────────

function claimRegular(scene: GeoScene, c: ClaimOf<'regular'>, bad: Bad): void {
  const poly = itemById(scene, c.poly);
  if (poly?.kind !== 'poly') { bad('regular: no polygon'); return; }
  const n = poly.pts.length;
  if (n < 3 || c.edges.length !== n) { bad('regular: one label per side'); return; }
  const ms = c.edges.map((id, e) => lengthOn(scene, id, c.poly, e, bad, 'regular'));
  if (ms.some((m) => !m)) return;
  for (const m of ms) if (!eq(m!.value, ms[0]!.value) || m!.unit !== ms[0]!.unit) bad('regular: the sides are not labelled equal');
  const ticks = new Set(poly.ticks ?? []);
  for (let e = 0; e < n; e++) if (!ticks.has(e)) bad(`regular: side ${e} is not marked equal`);
  const { sx, sy } = scene.stage.map;
  const px = poly.pts.map((p): Pt => [p[0] * sx, p[1] * sy]);
  const lens = px.map((p, i) => Math.hypot(p[0] - px[(i + 1) % n][0], p[1] - px[(i + 1) % n][1]));
  const mean = lens.reduce((s, v) => s + v, 0) / n;
  if (!(mean > 0) || lens.some((v) => Math.abs(v - mean) > 0.005 * mean)) bad('regular: the sides are not drawn equal');
  const want = ((n - 2) * 180) / n;
  for (let i = 0; i < n; i++) {
    const p = px[i];
    const a = px[(i + 1) % n];
    const b = px[(i + n - 1) % n];
    const cos = ((a[0] - p[0]) * (b[0] - p[0]) + (a[1] - p[1]) * (b[1] - p[1])) / (Math.hypot(a[0] - p[0], a[1] - p[1]) * Math.hypot(b[0] - p[0], b[1] - p[1]));
    const ang = (Math.acos(Math.max(-1, Math.min(1, cos))) * 180) / Math.PI;
    if (Math.abs(ang - want) > 0.5) bad(`regular: corner ${i} is not drawn ${want}°`);
  }
}

// ── One side is the other and an extra ────────────────────────────────────────

function claimLengthDiff(scene: GeoScene, c: ClaimOf<'lengthDiff'>, bad: Bad): void {
  const L = measureById(scene, c.long);
  const S = measureById(scene, c.short);
  const X = measureById(scene, c.extra);
  if (!L || !S || !X || [L, S, X].some((m) => m.family !== 'length' || m.unit !== L.unit)) { bad('lengthDiff: three lengths in one unit are needed'); return; }
  if (!eq(L.value, add(S.value, X.value))) bad('lengthDiff: the longer side is not the shorter side and the extra');
  if (cmp(X.value, L.value) >= 0) bad('lengthDiff: the extra is not part of the longer side');
  // The cut: straight across the rectangle, the shorter side along from the left end of the longer.
  const poly = itemById(scene, c.poly);
  const cut = itemById(scene, c.cut);
  if (poly?.kind !== 'poly' || cut?.kind !== 'seg') { bad('lengthDiff: the rectangle and its cut are needed'); return; }
  const r = axisRect(poly);
  if (!r) { bad('lengthDiff: the rectangle is not drawn upright'); return; }
  if (!('edge' in L.on) || L.on.item !== c.poly || (L.on.edge !== 0 && L.on.edge !== 2)) bad('lengthDiff: the longer side is not along the rectangle');
  const a = exactPt(cut.from);
  const z = exactPt(cut.to);
  if (!a || !z || !eq(a[0], z[0])) { bad('lengthDiff: the cut is not straight across'); return; }
  const ys = [a[1], z[1]].sort(cmp);
  if (!eq(ys[0], r.y0) || !eq(ys[1], r.y1)) bad('lengthDiff: the cut does not go right across');
  // Where it stands, as a share of the drawn length (drawn sizes may be any scale), exactly.
  const along = mul(sub(a[0], r.x0), L.value);
  if (!eq(along, mul(sub(r.x1, r.x0), S.value))) bad('lengthDiff: the cut is not the shorter side along');
}

// ── A border inside a rectangle ───────────────────────────────────────────────

function claimInset(scene: GeoScene, c: ClaimOf<'inset'>, bad: Bad): void {
  const outer = itemById(scene, c.outer);
  const inner = itemById(scene, c.inner);
  const w = measureById(scene, c.width);
  if (outer?.kind !== 'poly' || inner?.kind !== 'poly' || !w || w.family !== 'length') { bad('inset: missing'); return; }
  const o = axisRect(outer);
  const i = axisRect(inner);
  if (!o || !i) { bad('inset: the rectangles are not drawn upright'); return; }
  if (!drawnScale(scene)) bad('inset: not drawn to scale');
  const [L, B] = [lengthOn(scene, c.outerEdges[0], c.outer, 0, bad, 'inset'), lengthOn(scene, c.outerEdges[1], c.outer, 3, bad, 'inset')];
  const [l, b] = [lengthOn(scene, c.innerEdges[0], c.inner, 0, bad, 'inset'), lengthOn(scene, c.innerEdges[1], c.inner, 3, bad, 'inset')];
  if (!L || !B || !l || !b) return;
  if ([L, B, l, b].some((m) => m.unit !== w.unit)) bad('inset: the lengths are not in one unit');
  // Drawn in the question's units: each side exactly its label.
  if (!eq(sub(o.x1, o.x0), L.value) || !eq(sub(o.y1, o.y0), B.value)) bad('inset: the outer rectangle is not drawn as its labels');
  if (!eq(sub(i.x1, i.x0), l.value) || !eq(sub(i.y1, i.y0), b.value)) bad('inset: the inner rectangle is not drawn as its labels');
  const two = mul(q(2), w.value);
  if (!eq(l.value, sub(L.value, two)) || !eq(b.value, sub(B.value, two))) bad('inset: the inner sides are not the outer sides less two widths');
  if (l.value.n <= 0 || b.value.n <= 0) bad('inset: the border leaves nothing inside');
  // The same width in from every side.
  const gaps = [sub(i.x0, o.x0), sub(o.x1, i.x1), sub(i.y0, o.y0), sub(o.y1, i.y1)];
  if (gaps.some((g) => !eq(g, w.value))) bad('inset: the border is not the same width all round');
  // Each width mark spans the border, square to the side it starts from.
  if (c.marks.length === 0) bad('inset: the width is never marked');
  for (const id of c.marks) {
    const s = itemById(scene, id);
    if (s?.kind !== 'seg') { bad(`inset: ${id} is not a mark`); continue; }
    const a = exactPt(s.from);
    const z = exactPt(s.to);
    if (!a || !z) { bad(`inset: ${id} cannot be read exactly`); continue; }
    const xs = [a[0], z[0]].sort(cmp);
    const ys = [a[1], z[1]].sort(cmp);
    const across = eq(a[1], z[1]) && ((eq(xs[0], o.x0) && eq(xs[1], i.x0)) || (eq(xs[0], i.x1) && eq(xs[1], o.x1))) && cmp(ys[0], i.y0) > 0 && cmp(ys[0], i.y1) < 0;
    const down = eq(a[0], z[0]) && ((eq(ys[0], o.y0) && eq(ys[1], i.y0)) || (eq(ys[0], i.y1) && eq(ys[1], o.y1))) && cmp(xs[0], i.x0) > 0 && cmp(xs[0], i.x1) < 0;
    if (!across && !down) bad(`inset: ${id} does not span the border`);
    const m = scene.stage.measures.find((x) => 'seg' in x.on && x.on.item === id);
    if (m && (!eq(m.value, w.value) || m.family !== 'length')) bad(`inset: the mark ${id} is not labelled the width`);
  }
  // Cut corners: a square of the width at each of the sheet's corners.
  const seen = new Set<string>();
  for (const id of c.corners ?? []) {
    const p = itemById(scene, id);
    const r = p?.kind === 'poly' ? axisRect(p) : null;
    if (!r) { bad(`inset: ${id} is not a cut corner`); continue; }
    if (!eq(sub(r.x1, r.x0), w.value) || !eq(sub(r.y1, r.y0), w.value)) bad(`inset: ${id} is not a square of the width`);
    const atX = eq(r.x0, o.x0) ? 'l' : eq(r.x1, o.x1) ? 'r' : '';
    const atY = eq(r.y0, o.y0) ? 't' : eq(r.y1, o.y1) ? 'b' : '';
    if (!atX || !atY) bad(`inset: ${id} is not in a corner of the sheet`);
    else if (seen.has(atX + atY)) bad(`inset: two cut corners in one place`);
    seen.add(atX + atY);
  }
}

// ── A triangle's base or height from its area ─────────────────────────────────

function claimTriBack(scene: GeoScene, c: ClaimOf<'triBack'>, bad: Bad): void {
  const poly = itemById(scene, c.poly);
  const base = measureById(scene, c.base);
  const height = measureById(scene, c.height);
  const area = measureById(scene, c.area);
  const half = measureById(scene, c.half);
  if (poly?.kind !== 'poly' || poly.pts.length !== 3 || !base || !height || !area || !half) { bad('triBack: missing'); return; }
  const ps = poly.pts.map(exactPt);
  if (ps.some((p) => !p)) { bad('triBack: the triangle cannot be read exactly'); return; }
  const [A, Bp, C] = ps as Array<[Q, Q]>;
  // It stands on its base (edge 1, flat), the top corner above the base, between its ends.
  if (!eq(Bp[1], C[1]) || cmp(C[0], Bp[0]) <= 0) bad('triBack: the base is not drawn flat');
  if (cmp(A[1], Bp[1]) >= 0) bad('triBack: the top corner is not above the base');
  if (cmp(A[0], Bp[0]) < 0 || cmp(A[0], C[0]) > 0) bad('triBack: the top corner is not over the base');
  if (!('edge' in base.on) || base.on.item !== c.poly || base.on.edge !== 1 || base.family !== 'length') bad('triBack: the base is not labelled on the base');
  if (!eq(sub(C[0], Bp[0]), base.value)) bad('triBack: the base is not drawn as long as its label');
  // The height: a dashed upright line from the top corner down to the base, as long as its label.
  const hs = 'seg' in height.on ? itemById(scene, height.on.item) : undefined;
  if (hs?.kind !== 'seg' || !hs.dashed) { bad('triBack: the height is not a dashed line'); return; }
  const h0 = exactPt(hs.from);
  const h1 = exactPt(hs.to);
  if (!h0 || !h1 || !eq(h0[0], A[0]) || !eq(h1[0], A[0]) || !eq(h0[1], A[1]) || !eq(h1[1], Bp[1])) bad('triBack: the height does not run from the top corner straight down to the base');
  if (!eq(sub(Bp[1], A[1]), height.value) || height.family !== 'length' || height.unit !== base.unit) bad('triBack: the height is not drawn as long as its label');
  if (area.family !== 'area' || area.unit !== base.unit || !eq(area.value, mul(q(1, 2), mul(base.value, height.value)))) bad('triBack: the area is not half the base times the height');
  if (!('inside' in area.on) || area.on.item !== c.poly) bad('triBack: the area is not written in the triangle');
  // The half mark: half the side it halves, beside it, starting from one end.
  const side = c.halves === 'base' ? base : height;
  if (half.family !== 'length' || half.unit !== base.unit || !eq(half.value, mul(q(1, 2), side.value))) bad('triBack: the half is not half the side');
  const s = 'seg' in half.on ? itemById(scene, half.on.item) as Seg | undefined : undefined;
  if (s?.kind !== 'seg') { bad('triBack: the half is not marked'); return; }
  const a = exactPt(s.from);
  const z = exactPt(s.to);
  if (!a || !z) { bad('triBack: the half mark cannot be read exactly'); return; }
  const { sx, sy } = scene.stage.map;
  if (c.halves === 'base') {
    const off = (toN(a[1]) - toN(Bp[1])) * sy;
    if (!eq(a[1], z[1]) || !(off >= 2 && off <= 14)) bad('triBack: the half mark is not just under the base');
    const xs = [a[0], z[0]].sort(cmp);
    if (!eq(xs[0], Bp[0]) || !eq(sub(xs[1], xs[0]), half.value)) bad('triBack: the half mark is not half the base, from its end');
  } else {
    const off = (toN(a[0]) - toN(A[0])) * sx;
    if (!eq(a[0], z[0]) || !(Math.abs(off) >= 2 && Math.abs(off) <= 14)) bad('triBack: the half mark is not just beside the height');
    const ys = [a[1], z[1]].sort(cmp);
    if (!eq(ys[0], A[1]) || !eq(sub(ys[1], ys[0]), half.value)) bad('triBack: the half mark is not half the height, from its top');
  }
  if (isZero(half.value)) bad('triBack: the half is nothing');
}

const toN = (v: Q) => v.n / v.d;

// ── Angles: rays, alternate angles, spokes, wedges side by side ───────────────

type Wedge = Extract<StageItem, { kind: 'wedge' }>;
type Meter = Extract<StageItem, { kind: 'meter' }>;

/** The direction from one point to another, anticlockwise from pointing right (y runs down). */
function headingOf(from: Pt, to: Pt): number {
  const a = (Math.atan2(-(to[1] - from[1]), to[0] - from[0]) * 180) / Math.PI;
  return (a + 360) % 360;
}

function nearDeg(a: number, b: number, tol = 0.5): boolean {
  return Math.abs((((a - b) % 360) + 540) % 360 - 180) < tol;
}

const samePt = (a: Pt, b: Pt) => Math.abs(a[0] - b[0]) < 1e-9 && Math.abs(a[1] - b[1]) < 1e-9;

/** The wedge, drawn as big as its label (an angle). Null (and a complaint) otherwise. */
function labelledWedge(scene: GeoScene, id: string, bad: Bad, rule: string): Wedge | null {
  const w = itemById(scene, id);
  if (w?.kind !== 'wedge') { bad(`${rule}: ${id} is not a wedge`); return null; }
  const m = measureById(scene, w.measure);
  if (!m || m.family !== 'angle' || !eq(m.value, w.sweep)) { bad(`${rule}: ${id} is not drawn as big as its label`); return null; }
  return w;
}

function claimRays(scene: GeoScene, c: ClaimOf<'rays'>, bad: Bad): void {
  const w = labelledWedge(scene, c.wedge, bad, 'rays');
  if (!w) return;
  const a0 = toN(w.start);
  const a1 = a0 + toN(w.sweep);
  const dirs: number[] = [];
  for (const id of c.rays) {
    const s = itemById(scene, id);
    if (s?.kind !== 'seg') { bad(`rays: ${id} is not a line`); return; }
    if (!samePt(s.from, w.at)) { bad(`rays: ${id} does not start at the point of ${c.wedge}`); return; }
    if (Math.hypot(s.to[0] - s.from[0], s.to[1] - s.from[1]) < 20) bad(`rays: ${id} is too short to read`);
    dirs.push(headingOf(s.from, s.to));
  }
  if (!((nearDeg(dirs[0], a0) && nearDeg(dirs[1], a1)) || (nearDeg(dirs[0], a1) && nearDeg(dirs[1], a0)))) bad(`rays: the arms of ${c.wedge} are not its two sides`);
}

/** Is p on the line through the segment (not beyond its ends)? */
function onSeg(p: Pt, s: Seg): boolean {
  const dx = s.to[0] - s.from[0];
  const dy = s.to[1] - s.from[1];
  const lenSq = dx * dx + dy * dy;
  const cross = dx * (p[1] - s.from[1]) - dy * (p[0] - s.from[0]);
  const along = ((p[0] - s.from[0]) * dx + (p[1] - s.from[1]) * dy) / lenSq;
  return lenSq > 0 && Math.abs(cross) <= 1e-6 * lenSq && along > 0 && along < 1;
}

function claimAlternate(scene: GeoScene, c: ClaimOf<'alternate'>, bad: Bad): void {
  const segs = [...c.lines, c.cross].map((id) => itemById(scene, id));
  if (segs.some((s) => s?.kind !== 'seg')) { bad('alternate: the three lines are needed'); return; }
  const [top, bottom, cross] = segs as Seg[];
  const dir = (s: Seg) => headingOf(s.from, s.to) % 180;
  if (!nearDeg(dir(top), dir(bottom), 0.01) && !nearDeg(dir(top) + 180, dir(bottom), 0.01)) bad('alternate: the two lines are not parallel');
  // Apart: the second line does not run along the first.
  const d = Math.abs((top.to[0] - top.from[0]) * (bottom.from[1] - top.from[1]) - (top.to[1] - top.from[1]) * (bottom.from[0] - top.from[0])) / Math.hypot(top.to[0] - top.from[0], top.to[1] - top.from[1]);
  if (!(d >= 20)) bad('alternate: the two lines are not apart');
  const ws = c.wedges.map((id) => labelledWedge(scene, id, bad, 'alternate'));
  if (ws.some((w) => !w)) return;
  const [wa, wb] = ws as Wedge[];
  if (!onSeg(wa.at, top) || !onSeg(wa.at, cross)) bad(`alternate: ${c.wedges[0]} is not where the third line crosses the first`);
  if (!onSeg(wb.at, bottom) || !onSeg(wb.at, cross)) bad(`alternate: ${c.wedges[1]} is not where the third line crosses the second`);
  if (!eq(wa.sweep, wb.sweep)) bad('alternate: the two angles are not equal');
  // Each wedge lies between its own line and the third line (its sides along them).
  const sides = (w: Wedge, own: Seg): boolean => {
    const a0 = toN(w.start);
    const a1 = a0 + toN(w.sweep);
    const lineDirs = [headingOf(own.from, own.to), headingOf(own.to, own.from)];
    const crossDirs = [headingOf(cross.from, cross.to), headingOf(cross.to, cross.from)];
    const onL = (a: number) => lineDirs.some((x) => nearDeg(x, a));
    const onC = (a: number) => crossDirs.some((x) => nearDeg(x, a));
    return (onL(a0) && onC(a1)) || (onC(a0) && onL(a1));
  };
  if (!sides(wa, top)) bad(`alternate: ${c.wedges[0]} does not lie between the first line and the third`);
  if (!sides(wb, bottom)) bad(`alternate: ${c.wedges[1]} does not lie between the second line and the third`);
  // Inside the pair: each opens towards the other line. Alternate: on opposite sides of the third line.
  const mid = (w: Wedge): Pt => { const a = ((toN(w.start) + toN(w.sweep) / 2) * Math.PI) / 180; return [w.at[0] + Math.cos(a), w.at[1] - Math.sin(a)]; };
  const sideOf = (p: Pt, s: Seg) => Math.sign((s.to[0] - s.from[0]) * (p[1] - s.from[1]) - (s.to[1] - s.from[1]) * (p[0] - s.from[0]));
  if (sideOf(mid(wa), top) !== sideOf(wb.at, top)) bad(`alternate: ${c.wedges[0]} is not on the inside of the two lines`);
  if (sideOf(mid(wb), bottom) !== sideOf(wa.at, bottom)) bad(`alternate: ${c.wedges[1]} is not on the inside of the two lines`);
  if (sideOf(mid(wa), cross) === sideOf(mid(wb), cross)) bad('alternate: the two angles are on the same side of the third line');
  // Drawn as big as the angle the lines make.
  const between = Math.abs(((dir(cross) - dir(top)) % 180 + 180) % 180);
  const acute = Math.min(between, 180 - between);
  const s = toN(wa.sweep);
  if (!nearDeg(s, acute) && !nearDeg(s, 180 - acute)) bad('alternate: the angles are not the angle the lines make');
  const pair = measureById(scene, c.pair);
  if (!pair || pair.family !== 'angle' || !eq(pair.value, add(wa.sweep, wb.sweep))) bad('alternate: the pair is not the two angles together');
}

function claimSpokes(scene: GeoScene, c: ClaimOf<'spokes'>, bad: Bad): void {
  const meter = itemById(scene, c.meter);
  if (meter?.kind !== 'meter' || !eq(meter.total, q(360))) { bad('spokes: no full-turn protractor'); return; }
  const n = c.spokes.length;
  let parts = 0;
  for (const id of c.wedges) {
    const w = itemById(scene, id);
    if (w?.kind !== 'wedge' || !w.parts) { bad(`spokes: ${id} is not cut into parts`); return; }
    parts += w.parts;
  }
  if (n < 3 || n !== parts) { bad('spokes: as many spokes as equal parts are needed'); return; }
  const dirs: number[] = [];
  const lens: number[] = [];
  for (const id of c.spokes) {
    const s = itemById(scene, id);
    if (s?.kind !== 'seg' || !samePt(s.from, meter.at)) { bad(`spokes: ${id} does not start at the centre`); return; }
    dirs.push(headingOf(s.from, s.to));
    lens.push(Math.hypot(s.to[0] - s.from[0], s.to[1] - s.from[1]));
  }
  if (lens.some((l) => Math.abs(l - lens[0]) > 0.5 || l < 20)) bad('spokes: the spokes are not all the same length');
  const step = 360 / n;
  for (let k = 0; k < n; k++) {
    if (!dirs.some((d) => nearDeg(d, dirs[0] + k * step))) bad('spokes: the spokes are not equally spaced');
  }
  for (const id of c.wedges) {
    const w = itemById(scene, id) as Wedge;
    const size = toN(w.sweep) / (w.parts ?? 1);
    for (let k = 0; k <= (w.parts ?? 1); k++) {
      const a = toN(w.start) + k * size;
      if (!dirs.some((d) => nearDeg(d, a))) bad(`spokes: a part of ${id} does not end on a spoke`);
    }
  }
}

function claimSideBySide(scene: GeoScene, c: ClaimOf<'sideBySide'>, bad: Bad): void {
  const meter = itemById(scene, c.meter) as Meter | undefined;
  if (meter?.kind !== 'meter') { bad('sideBySide: no protractor'); return; }
  const total = measureById(scene, meter.measure);
  if (!total || !eq(total.value, meter.total)) bad('sideBySide: the protractor is not labelled with its total');
  if (c.wedges.length < 2) { bad('sideBySide: at least two wedges'); return; }
  let at = meter.start;
  for (const id of c.wedges) {
    const w = labelledWedge(scene, id, bad, 'sideBySide');
    if (!w) return;
    if (!samePt(w.at, meter.at)) bad(`sideBySide: ${id} is not at the protractor's centre`);
    if (!eq(w.start, at)) bad(`sideBySide: ${id} does not start where the one before it ends`);
    at = add(w.start, w.sweep);
  }
}
