/**
 * Truth rules for the picture claims of the newer geometry scenes (./buildMore.ts). Each
 * one is run by ./checks.ts whenever a scene makes the claim, and a scene of a newer kind
 * must make the claims its kind needs (NEEDS_MORE). Exact where the lesson's numbers are
 * the picture; where trigonometry draws a figure, to the tolerance each rule states.
 *
 *   twins     isosceles: the two ticked sides are drawn equal (to 0.5%), the two corners at
 *             the ends of the third side carry equal angles, and only those sides are ticked;
 *   parts     each wedge is cut into its number of equal parts, every part is the same size,
 *             and all the parts together are exactly the protractor's total;
 *   crossing  two straight lines through the protractor's centre, four wedges between their
 *             arms (to half a degree), opposite wedges equal, next-door wedges making 180;
 *   shape     every side drawn in proportion to its label (one scale, to `tol`), the labels
 *             can make the shape (each side shorter than the others together, exactly), and
 *             a walk round it, if any, goes round every edge once in order;
 *   perimeter the labelled sides add up exactly to the perimeter;
 *   blocks    a rectangle cut along its length into equal pieces, each exactly as wide as the
 *             breadth, so the length is that many breadths.
 */

import { add, cmp, eq, isZero, mul, q, sub, type Q } from '../build/rational';
import { exactCoord } from './numbers';
import { itemById, measureById } from './state';
import type { Claim, GeoKind, GeoScene, Pt, StageItem } from './types';

type Bad = (msg: string) => void;
type ClaimOf<K extends Claim['kind']> = Extract<Claim, { kind: K }>;

/** The claims each newer kind of scene must make. */
export const NEEDS_MORE: Partial<Record<GeoKind, Claim['kind'][]>> = {
  isoBase: ['angles', 'sum', 'twins'],
  angleParts: ['sum', 'parts'],
  crossing: ['sum', 'crossing'],
  triPerimeter: ['shape', 'perimeter'],
  sideBack: ['shape', 'perimeter'],
};

export function claimMore(scene: GeoScene, c: Claim, bad: Bad): void {
  if (c.kind === 'twins') claimTwins(scene, c, bad);
  else if (c.kind === 'parts') claimParts(scene, c, bad);
  else if (c.kind === 'crossing') claimCrossing(scene, c, bad);
  else if (c.kind === 'shape') claimShape(scene, c, bad);
  else if (c.kind === 'perimeter') claimPerimeter(scene, c, bad);
  else if (c.kind === 'blocks') claimBlocks(scene, c, bad);
}

/** How many equal parts the wedges of a 'parts' claim make together (null when there is no such claim). */
export function totalParts(scene: GeoScene): number | null {
  const c = scene.claims.find((x): x is ClaimOf<'parts'> => x.kind === 'parts');
  if (!c) return null;
  let n = 0;
  for (const id of c.wedges) {
    const w = itemById(scene, id);
    if (w?.kind !== 'wedge' || !w.parts) return null;
    n += w.parts;
  }
  return n;
}

// ── Isosceles ──────────────────────────────────────────────────────────────────

function claimTwins(scene: GeoScene, c: ClaimOf<'twins'>, bad: Bad): void {
  const poly = itemById(scene, c.poly);
  if (poly?.kind !== 'poly' || poly.pts.length !== 3) { bad('twins: not a triangle'); return; }
  const [e0, e1] = c.edges;
  if (e0 === e1 || ![e0, e1].every((e) => Number.isInteger(e) && e >= 0 && e < 3)) { bad('twins: two different edges'); return; }
  const ticks = [...(poly.ticks ?? [])].sort();
  if (ticks.length !== 2 || ticks[0] !== Math.min(e0, e1) || ticks[1] !== Math.max(e0, e1)) bad('twins: the equal sides are not the ticked ones');
  const len = (e: number) => Math.hypot(poly.pts[e][0] - poly.pts[(e + 1) % 3][0], poly.pts[e][1] - poly.pts[(e + 1) % 3][1]);
  const l0 = len(e0);
  const l1 = len(e1);
  if (!(l0 > 0) || Math.abs(l0 - l1) > 0.005 * Math.max(l0, l1)) bad('twins: the equal sides are not drawn equal');
  // The corners facing the equal sides are the two ends of the third side.
  const third = [0, 1, 2].find((e) => e !== e0 && e !== e1)!;
  const want = [third, (third + 1) % 3].sort();
  const got: number[] = [];
  let first: Q | null = null;
  for (const mid of c.corners) {
    const m = measureById(scene, mid);
    if (!m || m.family !== 'angle' || !('corner' in m.on) || m.on.item !== c.poly) { bad(`twins: ${mid} is not an angle at a corner`); return; }
    got.push(m.on.corner);
    if (first && !eq(first, m.value)) bad('twins: the two equal angles are not equal');
    first = m.value;
  }
  got.sort();
  if (got[0] !== want[0] || got[1] !== want[1]) bad('twins: the equal angles are not the ones facing the equal sides');
}

// ── Equal parts of a turn ──────────────────────────────────────────────────────

function claimParts(scene: GeoScene, c: ClaimOf<'parts'>, bad: Bad): void {
  const meter = itemById(scene, c.meter);
  if (meter?.kind !== 'meter') { bad('parts: no protractor'); return; }
  const n = totalParts(scene);
  if (!n || c.wedges.length < 2) { bad('parts: every wedge needs a whole number of parts'); return; }
  const unit = mul(meter.total, q(1, n));
  for (const id of c.wedges) {
    const w = itemById(scene, id);
    if (w?.kind !== 'wedge' || !w.parts || !Number.isInteger(w.parts) || w.parts < 1 || w.parts > 12) { bad(`parts: ${id} has no whole number of parts`); continue; }
    if (!eq(w.sweep, mul(unit, q(w.parts)))) bad(`parts: ${id} is not ${w.parts} equal parts of the turn`);
    if (w.at[0] !== meter.at[0] || w.at[1] !== meter.at[1]) bad(`parts: ${id} is not at the protractor's centre`);
  }
}

// ── Two lines crossing ─────────────────────────────────────────────────────────

/** The direction from one point to another, anticlockwise from pointing right, on a stage where y runs down. */
function heading(from: Pt, to: Pt): number {
  const a = (Math.atan2(-(to[1] - from[1]), to[0] - from[0]) * 180) / Math.PI;
  return (a + 360) % 360;
}

function near(a: number, b: number, tol = 0.5): boolean {
  return Math.abs(((a - b) % 360 + 540) % 360 - 180) < tol;
}

function claimCrossing(scene: GeoScene, c: ClaimOf<'crossing'>, bad: Bad): void {
  const meter = itemById(scene, c.meter);
  if (meter?.kind !== 'meter' || !eq(meter.total, q(360))) { bad('crossing: no full-turn protractor'); return; }
  const O = meter.at;
  const dirs: number[] = [];
  for (const id of c.lines) {
    const s = itemById(scene, id);
    if (s?.kind !== 'seg') { bad(`crossing: ${id} is not a line`); return; }
    // The centre is on the line, between its ends.
    const cross = (s.to[0] - s.from[0]) * (O[1] - s.from[1]) - (s.to[1] - s.from[1]) * (O[0] - s.from[0]);
    const lenSq = (s.to[0] - s.from[0]) ** 2 + (s.to[1] - s.from[1]) ** 2;
    const along = ((O[0] - s.from[0]) * (s.to[0] - s.from[0]) + (O[1] - s.from[1]) * (s.to[1] - s.from[1])) / lenSq;
    if (Math.abs(cross) > 1e-6 * lenSq || along <= 0 || along >= 1) bad(`crossing: ${id} does not pass through the crossing point`);
    dirs.push(heading(O, s.from), heading(O, s.to));
  }
  const ws = c.wedges.map((id) => itemById(scene, id));
  if (ws.some((w) => w?.kind !== 'wedge')) { bad('crossing: four wedges are needed'); return; }
  const wedges = ws as Array<Extract<StageItem, { kind: 'wedge' }>>;
  for (const w of wedges) {
    if (w.at[0] !== O[0] || w.at[1] !== O[1]) bad(`crossing: ${w.id} is not at the crossing point`);
    const start = w.start.n / w.start.d;
    const end = start + w.sweep.n / w.sweep.d;
    if (!dirs.some((d) => near(d, start)) || !dirs.some((d) => near(d, end))) bad(`crossing: ${w.id} is not between the arms of the lines`);
  }
  const [a, b, cc, d] = wedges.map((w) => w.sweep);
  if (!eq(a, cc) || !eq(b, d)) bad('crossing: opposite angles are not equal');
  if (!eq(add(a, b), q(180))) bad('crossing: next-door angles do not make 180');
}

// ── Sides in proportion, and the perimeter ─────────────────────────────────────

function claimShape(scene: GeoScene, c: ClaimOf<'shape'>, bad: Bad): void {
  const poly = itemById(scene, c.poly);
  if (poly?.kind !== 'poly') { bad('shape: no polygon'); return; }
  const n = poly.pts.length;
  if (c.edges.length !== n) { bad('shape: one label per edge'); return; }
  if (!(c.tol > 0 && c.tol <= 0.01)) bad('shape: the tolerance must be at most 1%');
  const labels: Q[] = [];
  for (let e = 0; e < n; e++) {
    const m = measureById(scene, c.edges[e]);
    if (!m || m.family !== 'length' || !('edge' in m.on) || m.on.item !== c.poly || m.on.edge !== e) { bad(`shape: edge ${e} has no length on it`); return; }
    labels.push(m.value);
  }
  // Sides marked equal carry equal labels.
  const ticked = poly.ticks ?? [];
  for (const e of ticked) if (!(e >= 0 && e < n) || !eq(labels[e], labels[ticked[0]])) bad('shape: sides marked equal are not labelled equal');
  // Square corners are drawn square (to half a degree).
  for (const ci of poly.rightAngles ?? []) {
    const p = poly.pts[ci];
    const a = poly.pts[(ci + 1) % n];
    const b = poly.pts[(ci + n - 1) % n];
    const dot = (a[0] - p[0]) * (b[0] - p[0]) * scene.stage.map.sx ** 2 + (a[1] - p[1]) * (b[1] - p[1]) * scene.stage.map.sy ** 2;
    const la = Math.hypot((a[0] - p[0]) * scene.stage.map.sx, (a[1] - p[1]) * scene.stage.map.sy);
    const lb = Math.hypot((b[0] - p[0]) * scene.stage.map.sx, (b[1] - p[1]) * scene.stage.map.sy);
    if (!(la > 0 && lb > 0) || Math.abs(Math.acos(Math.max(-1, Math.min(1, dot / (la * lb)))) * 180 / Math.PI - 90) > 0.5) bad(`shape: corner ${ci} is marked square but is not drawn square`);
  }
  // The labels can make the shape: each side is shorter than all the others together.
  let total = q(0);
  for (const v of labels) total = add(total, v);
  labels.forEach((v, e) => { if (cmp(v, sub(total, v)) >= 0) bad(`shape: side ${e} is too long for the others to reach round`); });
  if (scene.scale !== 'exact') return; // a sketch says so on the stage; its sides are not claimed
  const drawn = poly.pts.map((p, i) => {
    const r = poly.pts[(i + 1) % n];
    return Math.hypot((p[0] - r[0]) * scene.stage.map.sx, (p[1] - r[1]) * scene.stage.map.sy);
  });
  const k = drawn[0] / (labels[0].n / labels[0].d);
  drawn.forEach((d, e) => {
    const want = k * (labels[e].n / labels[e].d);
    if (!(want > 0) || Math.abs(d - want) > c.tol * want) bad(`shape: side ${e} is not drawn in proportion to its label`);
  });
  // A walk round the shape goes round every edge once, in order.
  for (const it of scene.stage.items) {
    if (it.kind !== 'walker' || it.poly !== c.poly) continue;
    const walked: number[] = [];
    for (const line of scene.lines) for (const f of line.frames) for (const o of f.stage ?? []) if (o.op === 'walk' && o.walker === it.id) walked.push(...o.edges);
    if (walked.length !== n || new Set(walked).size !== n) bad('shape: the walk does not go round every edge once');
    walked.forEach((e, i) => { if (i > 0 && e !== (walked[i - 1] + 1) % n) bad('shape: the walker jumps'); });
  }
}

function claimPerimeter(scene: GeoScene, c: ClaimOf<'perimeter'>, bad: Bad): void {
  const total = measureById(scene, c.total);
  if (!total || total.family !== 'length') { bad('perimeter: no perimeter'); return; }
  let sum = q(0);
  for (const id of c.edges) {
    const m = measureById(scene, id);
    if (!m || m.family !== 'length' || m.unit !== total.unit) { bad(`perimeter: ${id} is not a side in the same unit`); return; }
    sum = add(sum, m.value);
  }
  if (!eq(sum, total.value)) bad('perimeter: the sides do not add up to the perimeter');
}

// ── A rectangle that is so many breadths long ──────────────────────────────────

function claimBlocks(scene: GeoScene, c: ClaimOf<'blocks'>, bad: Bad): void {
  const poly = itemById(scene, c.poly);
  const len = measureById(scene, c.length);
  const wid = measureById(scene, c.breadth);
  if (poly?.kind !== 'poly' || poly.pts.length !== 4 || !len || !wid) { bad('blocks: missing'); return; }
  if (!Number.isInteger(c.parts) || c.parts < 2) { bad('blocks: at least two pieces'); return; }
  if (!eq(len.value, mul(wid.value, q(c.parts)))) bad(`blocks: the length is not ${c.parts} breadths`);
  if (scene.stage.map.sx !== scene.stage.map.sy) bad('blocks: drawn with two different scales');
  const xs = poly.pts.map((p) => exactCoord(p[0]));
  const ys = poly.pts.map((p) => exactCoord(p[1]));
  if (xs.some((x) => !x) || ys.some((y) => !y)) { bad('blocks: the rectangle cannot be read exactly'); return; }
  const sx = [...(xs as Q[])].sort(cmp);
  const sy = [...(ys as Q[])].sort(cmp);
  const x0 = sx[0];
  const side = sub(sy[3], sy[0]);
  // Drawn exactly: as long as `parts` squares of its breadth.
  if (!eq(sub(sx[3], x0), mul(side, q(c.parts)))) bad(`blocks: the rectangle is not drawn ${c.parts} breadths long`);
  if (c.cuts.length !== c.parts - 1) { bad('blocks: the wrong number of cuts'); return; }
  const at: Q[] = [];
  for (const id of c.cuts) {
    const s = itemById(scene, id);
    if (s?.kind !== 'seg') { bad(`blocks: ${id} is not a cut`); return; }
    const fx = exactCoord(s.from[0]);
    const tx = exactCoord(s.to[0]);
    const fy = exactCoord(s.from[1]);
    const ty = exactCoord(s.to[1]);
    const across = !!fy && !!ty && ((eq(fy, sy[0]) && eq(ty, sy[3])) || (eq(fy, sy[3]) && eq(ty, sy[0])));
    if (!fx || !tx || !eq(fx, tx) || !across) bad(`blocks: ${id} does not cut straight across`);
    else at.push(fx);
  }
  at.sort(cmp);
  at.forEach((x, i) => { if (!isZero(sub(x, add(x0, mul(side, q(i + 1)))))) bad('blocks: the pieces are not each as wide as the breadth'); });
}
