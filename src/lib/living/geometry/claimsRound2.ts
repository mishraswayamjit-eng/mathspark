/**
 * Truth rules for the picture claims of the round 2 geometry scenes (./buildRound2Triangles.ts,
 * ./buildRound2Angles.ts). Each is run by ./checks.ts whenever a scene makes the claim, and a
 * scene of a round 2 kind must make the claims its kind needs (NEEDS_ROUND2). Exact wherever the
 * lesson's numbers are the picture (angles laid side by side, sides along a line); where
 * trigonometry draws a figure, to the tolerance each rule states.
 *
 *   tornParts  corners torn off and laid side by side fill a protractor (or a wedge standing for
 *              a whole) exactly; each is its number of equal parts of one unit plus its own extra
 *              slice, the slice known and lying flush at the far end of the torn copy;
 *   together   wedges (at their torn place, if torn) lie side by side at the target's point and
 *              cover it exactly, their labels adding up to its label (and all equal, if claimed);
 *   between    a wedge's two arms lie along two straight lines through its point;
 *   reach      can three sides close up: the base is the longest side and as long as its label,
 *              the arms are hinged at its ends and as long as theirs, the tally is the two arms end
 *              to end, and after the swing the arms meet above the base exactly when the two
 *              together are longer than the base, else lie flat on it (touching only when equal,
 *              otherwise leaving exactly the difference as a gap);
 *   extraSide  a dashed dimension line beside an edge, flush with the edge's end corner, is drawn
 *              as the share of the edge its label is of the edge's label.
 */

import { add, cmp, eq, mul, q, sub, ZERO, type Q } from '../build/rational';
import { exactCoord } from './numbers';
import { itemById, measureById } from './state';
import type { Claim, GeoKind, GeoScene, Measure, Pt, StageItem } from './types';

type Bad = (msg: string) => void;
type ClaimOf<K extends Claim['kind']> = Extract<Claim, { kind: K }>;
type Wedge = Extract<StageItem, { kind: 'wedge' }>;
type Arm = Extract<StageItem, { kind: 'arm' }>;
type Seg = Extract<StageItem, { kind: 'seg' }>;

/** The claims each round 2 kind of scene must make. */
export const NEEDS_ROUND2: Partial<Record<GeoKind, Claim['kind'][]>> = {
  triParts: ['angles', 'sum', 'tornParts'],
  twiceSum: ['angles', 'sum'],
  reach: ['reach'],
  exterior: ['angles', 'sum', 'tornParts'],
  isoPlus: ['shape', 'perimeter', 'extraSide'],
  halfNext: ['sum', 'together'],
  turnRest: ['sum', 'between'],
  crossingThree: ['sum', 'crossing', 'together'],
};

const ROUND2_CLAIMS = new Set<Claim['kind']>(['tornParts', 'together', 'between', 'reach', 'extraSide']);

/** Run a round 2 claim's rule; false when the claim is not one of these. */
export function claimRound2(scene: GeoScene, c: Claim, bad: Bad): boolean {
  if (!ROUND2_CLAIMS.has(c.kind)) return false;
  if (c.kind === 'tornParts') claimTornParts(scene, c, bad);
  else if (c.kind === 'together') claimTogether(scene, c, bad);
  else if (c.kind === 'between') claimBetween(scene, c, bad);
  else if (c.kind === 'reach') claimReach(scene, c, bad);
  else if (c.kind === 'extraSide') claimExtraSide(scene, c, bad);
  return true;
}

/** The wedges a 'tornParts' claim cuts into equal parts (they may carry `parts`). */
export function tornPartWedges(scene: GeoScene): string[] {
  return scene.claims.flatMap((c) => (c.kind === 'tornParts' ? c.wedges : []));
}

const samePt = (a: Pt, b: Pt) => a[0] === b[0] && a[1] === b[1];

/** Where a wedge lies for laying side by side: its torn place if it has one, else where it is. */
function placed(w: Wedge): { at: Pt; start: Q } {
  return w.to ? { at: w.to.at, start: w.to.start } : { at: w.at, start: w.start };
}

/** Spans laid side by side from `start`, covering exactly `total`: the problems, if any. */
function sideBySide(spans: Array<{ start: Q; sweep: Q }>, start: Q, total: Q): string | null {
  const sorted = [...spans].sort((a, b) => cmp(a.start, b.start));
  let at = start;
  for (const s of sorted) {
    if (!eq(s.start, at)) return 'they leave a gap or overlap';
    at = add(s.start, s.sweep);
  }
  return eq(at, add(start, total)) ? null : 'they do not cover it exactly';
}

// ── Corners torn off, as equal parts and an extra ─────────────────────────────

function claimTornParts(scene: GeoScene, c: ClaimOf<'tornParts'>, bad: Bad): void {
  const onto = itemById(scene, c.onto);
  let centre: Pt;
  let start: Q;
  let total: Q;
  if (onto?.kind === 'meter') { centre = onto.at; start = onto.start; total = onto.total; }
  else if (onto?.kind === 'wedge') { centre = onto.at; start = onto.start; total = onto.sweep; }
  else { bad(`tornParts: ${c.onto} is not something to lay the corners on`); return; }
  if (c.wedges.length < 2) { bad('tornParts: at least two corners'); return; }

  const extraOf = new Map<string, Q>();
  for (const x of c.extras) {
    const slice = itemById(scene, x.slice);
    const of = itemById(scene, x.of);
    if (slice?.kind !== 'wedge' || of?.kind !== 'wedge' || !of.to || !slice.to) { bad(`tornParts: ${x.slice} is not a slice of a torn corner`); return; }
    if (!c.wedges.includes(x.of) || c.wedges.includes(x.slice)) bad(`tornParts: ${x.of} is not one of the corners, or ${x.slice} is`);
    if (extraOf.has(x.of)) bad(`tornParts: ${x.of} has two extras`);
    const m = measureById(scene, slice.measure);
    if (!m || m.unknown || m.hidden || m.family !== 'angle' || !eq(m.value, slice.sweep)) bad(`tornParts: the extra ${x.slice} is not drawn as big as its label`);
    if (cmp(slice.sweep, of.sweep) >= 0 || slice.sweep.n <= 0) bad(`tornParts: the extra ${x.slice} is not a slice of its corner`);
    // In the corner and on the torn copy alike, the slice lies flush at the corner's far end.
    if (!samePt(slice.at, of.at) || !eq(add(slice.start, slice.sweep), add(of.start, of.sweep))) bad(`tornParts: the extra ${x.slice} is not at the far end of its corner`);
    if (!samePt(slice.to.at, of.to.at) || !eq(add(slice.to.start, slice.sweep), add(of.to.start, of.sweep))) bad(`tornParts: the extra ${x.slice} is not at the far end of its torn corner`);
    extraOf.set(x.of, slice.sweep);
  }

  let parts = 0;
  let extras = ZERO;
  const ws: Wedge[] = [];
  for (const id of c.wedges) {
    const w = itemById(scene, id);
    if (w?.kind !== 'wedge' || !w.to) { bad(`tornParts: ${id} is not a corner that is torn off`); return; }
    if (!w.parts || !Number.isInteger(w.parts) || w.parts < 1 || w.parts > 20) { bad(`tornParts: ${id} has no whole number of parts`); return; }
    if (!samePt(w.to.at, centre)) bad(`tornParts: ${id} is laid away from ${c.onto}`);
    parts += w.parts;
    extras = add(extras, extraOf.get(id) ?? ZERO);
    ws.push(w);
  }
  if (parts > 20) bad('tornParts: more than 20 parts');
  const unit = mul(sub(total, extras), q(1, parts));
  if (unit.n <= 0) { bad('tornParts: the extras leave nothing to share'); return; }
  for (const w of ws) {
    const want = add(mul(unit, q(w.parts!)), extraOf.get(w.id) ?? ZERO);
    if (!eq(w.sweep, want)) bad(`tornParts: ${w.id} is not ${w.parts} equal parts${extraOf.has(w.id) ? ' and its extra' : ''}`);
    const m = measureById(scene, w.measure);
    if (!m || !eq(m.value, w.sweep)) bad(`tornParts: ${w.id} is not drawn as big as its label`);
  }
  const gap = sideBySide(ws.map((w) => ({ start: w.to!.start, sweep: w.sweep })), start, total);
  if (gap) bad(`tornParts: laid side by side, ${gap}`);
}

// ── Wedges that together make another ─────────────────────────────────────────

function claimTogether(scene: GeoScene, c: ClaimOf<'together'>, bad: Bad): void {
  const t = itemById(scene, c.target);
  if (t?.kind !== 'wedge') { bad(`together: ${c.target} is not a wedge`); return; }
  const tm = measureById(scene, t.measure);
  if (!tm || !eq(tm.value, t.sweep)) bad(`together: ${c.target} is not drawn as big as its label`);
  if (c.parts.length < 2) { bad('together: at least two parts'); return; }
  const spans: Array<{ start: Q; sweep: Q }> = [];
  let labels = ZERO;
  const sizes: Q[] = [];
  for (const id of c.parts) {
    const w = itemById(scene, id);
    if (w?.kind !== 'wedge') { bad(`together: ${id} is not a wedge`); return; }
    const p = placed(w);
    if (!samePt(p.at, t.at)) bad(`together: ${id} is not at the point of ${c.target}`);
    const m = measureById(scene, w.measure);
    if (!m || !eq(m.value, w.sweep)) bad(`together: ${id} is not drawn as big as its label`);
    labels = add(labels, m ? m.value : ZERO);
    sizes.push(w.sweep);
    spans.push({ start: p.start, sweep: w.sweep });
  }
  const gap = sideBySide(spans, t.start, t.sweep);
  if (gap) bad(`together: the parts of ${c.target}: ${gap}`);
  if (tm && !eq(labels, tm.value)) bad(`together: the labels do not add up to ${c.target}'s`);
  if (c.equal && sizes.some((s) => !eq(s, sizes[0]))) bad('together: the equal parts are not equal');
}

// ── A wedge between two lines ─────────────────────────────────────────────────

function heading(from: Pt, to: Pt): number {
  const a = (Math.atan2(-(to[1] - from[1]), to[0] - from[0]) * 180) / Math.PI;
  return (a + 360) % 360;
}

function near(a: number, b: number, tol = 0.5): boolean {
  return Math.abs((((a - b) % 360) + 540) % 360 - 180) < tol;
}

function claimBetween(scene: GeoScene, c: ClaimOf<'between'>, bad: Bad): void {
  const w = itemById(scene, c.wedge);
  if (w?.kind !== 'wedge') { bad(`between: ${c.wedge} is not a wedge`); return; }
  const O = w.at;
  const dirs: number[][] = [];
  for (const id of c.lines) {
    const s = itemById(scene, id);
    if (s?.kind !== 'seg') { bad(`between: ${id} is not a line`); return; }
    const lenSq = (s.to[0] - s.from[0]) ** 2 + (s.to[1] - s.from[1]) ** 2;
    const cross = (s.to[0] - s.from[0]) * (O[1] - s.from[1]) - (s.to[1] - s.from[1]) * (O[0] - s.from[0]);
    const along = ((O[0] - s.from[0]) * (s.to[0] - s.from[0]) + (O[1] - s.from[1]) * (s.to[1] - s.from[1])) / lenSq;
    if (!(lenSq > 0) || Math.abs(cross) > 1e-6 * lenSq || along <= 0 || along >= 1) bad(`between: ${id} does not pass through the point of ${c.wedge}`);
    dirs.push([heading(O, s.from), heading(O, s.to)]);
  }
  const a0 = w.start.n / w.start.d;
  const a1 = a0 + w.sweep.n / w.sweep.d;
  const onLine = (a: number, k: number) => dirs[k].some((d) => near(d, a));
  if (!((onLine(a0, 0) && onLine(a1, 1)) || (onLine(a0, 1) && onLine(a1, 0)))) bad(`between: ${c.wedge} does not lie between the two lines`);
}

// ── Can three sides close up? ─────────────────────────────────────────────────

/** The measure that labels an item beside it (a segment or a hinged side). */
function labelOn(scene: GeoScene, item: string): Measure | undefined {
  return scene.stage.measures.find((m) => m.on.item === item && 'seg' in m.on);
}

function tipOf(a: Arm, angle: number): Pt {
  const r = (angle * Math.PI) / 180;
  return [a.at[0] + a.len * Math.cos(r), a.at[1] - a.len * Math.sin(r)];
}

function claimReach(scene: GeoScene, c: ClaimOf<'reach'>, bad: Bad): void {
  const base = itemById(scene, c.base);
  const tally = itemById(scene, c.tally);
  const arms = c.arms.map((id) => itemById(scene, id));
  if (base?.kind !== 'seg' || tally?.kind !== 'seg' || arms.some((a) => a?.kind !== 'arm')) { bad('reach: a base, a tally and two hinged sides are needed'); return; }
  const [L, R] = arms as [Arm, Arm];
  const lc = labelOn(scene, base.id);
  const la = measureById(scene, L.measure);
  const lb = measureById(scene, R.measure);
  const ls = labelOn(scene, tally.id);
  if (!lc || !la || !lb || !ls || [lc, la, lb, ls].some((m) => m.family !== 'length' || m.unit !== lc.unit)) { bad('reach: every side and the tally need a length in one unit'); return; }
  if (!('seg' in la.on) || la.on.item !== L.id || !('seg' in lb.on) || lb.on.item !== R.id) bad('reach: the hinged sides do not carry their labels');
  const { sx, sy } = scene.stage.map;
  if (sx !== sy || scene.scale !== 'exact') bad('reach: drawn with two different scales');

  const ex = (p: Pt) => [exactCoord(p[0]), exactCoord(p[1])] as const;
  const [bx0, by0] = ex(base.from);
  const [bx1, by1] = ex(base.to);
  if (!bx0 || !by0 || !bx1 || !by1) { bad('reach: the base cannot be read exactly'); return; }
  if (!eq(by0, by1) || cmp(bx0, bx1) >= 0) bad('reach: the base is not flat, left to right');
  if (!eq(sub(bx1, bx0), lc.value)) bad('reach: the base is not drawn as long as its label');
  const a = la.value;
  const b = lb.value;
  const cc = lc.value;
  if (cmp(a, cc) > 0 || cmp(b, cc) > 0) bad('reach: the base is not the longest side');
  if (!samePt(L.at, base.from) || !samePt(R.at, base.to)) bad('reach: the sides are not hinged at the ends of the base');
  const lenL = exactCoord(L.len);
  const lenR = exactCoord(R.len);
  if (!lenL || !eq(lenL, a)) bad('reach: the left side is not drawn as long as its label');
  if (!lenR || !eq(lenR, b)) bad('reach: the right side is not drawn as long as its label');

  // The tally: the two sides end to end, from the left end, along the base.
  const [tx0, ty0] = ex(tally.from);
  const [tx1, ty1] = ex(tally.to);
  const sum = add(a, b);
  if (!tx0 || !ty0 || !tx1 || !ty1 || !eq(ty0, ty1) || eq(ty0, by0) || !eq(tx0, bx0)) bad('reach: the tally does not start under the left end of the base');
  else if (!eq(sub(tx1, tx0), sum)) bad('reach: the tally is not the two sides end to end');
  if (!eq(ls.value, sum)) bad('reach: the tally is not labelled with the two sides together');

  // Before the swing the ends are apart; after it, they meet exactly when the sides can close up.
  const startGap = Math.hypot(tipOf(L, L.from)[0] - tipOf(R, R.from)[0], tipOf(L, L.from)[1] - tipOf(R, R.from)[1]);
  if (!(startGap > 1e-3)) bad('reach: the sides already meet before they swing');
  const tL = tipOf(L, L.to);
  const tR = tipOf(R, R.to);
  const gap = Math.hypot(tL[0] - tR[0], tL[1] - tR[1]);
  const order = cmp(sum, cc);
  if (order > 0) {
    if (gap > 1e-3) bad('reach: the sides can close up but are drawn apart');
    if (!(tL[1] < base.from[1] - 1e-6)) bad('reach: the sides meet but not above the base');
  } else {
    if (L.to !== 0 || R.to !== 180) bad('reach: sides too short to close up must lie flat on the base');
    // Lying flat: the left end is at a, the right end at c − b, so the gap is exactly c − (a + b).
    if (order === 0 && !eq(a, sub(cc, b))) bad('reach: lying flat, the ends should just touch');
    if (order < 0 && !(cmp(a, sub(cc, b)) < 0)) bad('reach: lying flat, the ends should leave a gap');
  }

  // One swing, of both sides together, after they are on show.
  let swings = 0;
  for (const line of scene.lines) for (const f of line.frames) for (const o of f.stage ?? []) {
    if (o.op !== 'swing') continue;
    swings++;
    if (o.ids.length !== 2 || !o.ids.includes(L.id) || !o.ids.includes(R.id)) bad('reach: both sides swing together');
  }
  if (swings !== 1) bad('reach: the sides swing exactly once');
}

// ── A part of a side, marked beside it ────────────────────────────────────────

function claimExtraSide(scene: GeoScene, c: ClaimOf<'extraSide'>, bad: Bad): void {
  const poly = itemById(scene, c.poly);
  const seg = itemById(scene, c.seg);
  if (poly?.kind !== 'poly' || seg?.kind !== 'seg') { bad('extraSide: a polygon and a marking line are needed'); return; }
  const n = poly.pts.length;
  if (!(c.edge >= 0 && c.edge < n)) { bad('extraSide: no such edge'); return; }
  const whole = measureById(scene, c.whole);
  const part = measureById(scene, c.part);
  if (!whole || !part || whole.family !== 'length' || part.family !== 'length' || whole.unit !== part.unit) { bad('extraSide: the edge and its part need lengths in one unit'); return; }
  if (!('edge' in whole.on) || whole.on.item !== c.poly || whole.on.edge !== c.edge) bad('extraSide: the whole is not the label of that edge');
  if (!('seg' in part.on) || part.on.item !== c.seg) bad('extraSide: the part is not the label of the marking line');
  if (cmp(part.value, whole.value) >= 0) { bad('extraSide: the part is not shorter than the edge'); return; }
  const { sx, sy } = scene.stage.map;
  const px = (p: Pt): Pt => [p[0] * sx, p[1] * sy];
  const A = px(poly.pts[c.edge]);
  const B = px(poly.pts[(c.edge + 1) % n]);
  const S0 = px(seg.from);
  const S1 = px(seg.to);
  const ux = B[0] - A[0];
  const uy = B[1] - A[1];
  const L = Math.hypot(ux, uy);
  if (!(L > 0)) { bad('extraSide: the edge has no length'); return; }
  const along = (p: Pt) => ((p[0] - A[0]) * ux + (p[1] - A[1]) * uy) / (L * L);
  const off = (p: Pt) => ((p[0] - A[0]) * uy - (p[1] - A[1]) * ux) / L;
  if (Math.abs(off(S0) - off(S1)) > 1e-6 * L) bad('extraSide: the marking line is not beside the edge');
  if (Math.abs(off(S0)) > 14 || Math.abs(off(S0)) < 2) bad('extraSide: the marking line is not just beside the edge');
  const share = (part.value.n / part.value.d) / (whole.value.n / whole.value.d);
  const ends = [along(S0), along(S1)].sort((x, y) => x - y);
  if (Math.abs(ends[1] - 1) > 0.005) bad("extraSide: the marking line does not reach the edge's end corner");
  if (Math.abs(ends[1] - ends[0] - share) > 0.005) bad('extraSide: the marking line is not drawn as its share of the edge');
}
