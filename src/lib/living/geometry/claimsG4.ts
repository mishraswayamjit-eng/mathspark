/**
 * Truth rules for the Grade 4 circle stage (./buildG4Circle.ts), called from ./checks.ts. Exact:
 * every length is compared as an exact fraction (squared, where it is a distance), and pi is 22/7.
 */

import { add, eq, isZero, mul, q, sub, type Q } from '../build/rational';
import { exactCoord } from './numbers';
import { itemById, measureById, type GeoState } from './state';
import type { Claim, GeoKind, GeoScene, Pt, StageItem, StageOp } from './types';

type Bad = (msg: string) => void;

export const NEEDS_G4: Partial<Record<GeoKind, Claim['kind'][]>> = {
  circleDia: ['circle'],
  circleRad: ['circle'],
  circleRim: ['circle'],
  circleArea: ['circle'],
  circleBack: ['circle'],
  rectBack: ['sides'],
};

const PI = q(22, 7);
type Seg = Extract<StageItem, { kind: 'seg' }>;

function P(p: Pt): [Q, Q] | null {
  const x = exactCoord(p[0]);
  const y = exactCoord(p[1]);
  return x && y ? [x, y] : null;
}

function dist2(a: [Q, Q], b: [Q, Q]): Q {
  const dx = sub(a[0], b[0]);
  const dy = sub(a[1], b[1]);
  return add(mul(dx, dx), mul(dy, dy));
}

const same = (a: [Q, Q], b: [Q, Q]) => eq(a[0], b[0]) && eq(a[1], b[1]);

export function claimG4(scene: GeoScene, c: Claim, bad: Bad): boolean {
  if (c.kind !== 'circle') return false;
  const disc = itemById(scene, c.disc);
  if (disc?.kind !== 'disc') { bad('circle: no circle'); return true; }
  const O = P(disc.at);
  const r = exactCoord(disc.r);
  if (!O || !r || r.n <= 0) { bad('circle: the circle cannot be read exactly'); return true; }
  if (scene.scale !== 'exact' || scene.stage.map.sx !== scene.stage.map.sy) bad('circle: not drawn to scale');
  const r2 = mul(r, r);
  const d = mul(r, q(2));
  const onRim = (p: [Q, Q]) => eq(dist2(p, O), r2);

  const segOf = (mid: string | undefined, what: string): { seg: Seg; a: [Q, Q]; b: [Q, Q]; value: Q } | null => {
    if (!mid) return null;
    const m = measureById(scene, mid);
    if (!m || m.family !== 'length' || !('seg' in m.on)) { bad(`circle: the ${what} has no length on a segment`); return null; }
    const seg = itemById(scene, m.on.item);
    if (seg?.kind !== 'seg') { bad(`circle: the ${what} is not on a segment`); return null; }
    const a = P(seg.from);
    const b = P(seg.to);
    if (!a || !b) { bad(`circle: the ${what} cannot be read exactly`); return null; }
    return { seg, a, b, value: m.value };
  };

  const rad = segOf(c.radius, 'radius');
  if (rad) {
    const fromCentre = (same(rad.a, O) && onRim(rad.b)) || (same(rad.b, O) && onRim(rad.a));
    if (!fromCentre) bad('circle: the radius does not run from the centre to the edge');
    if (!eq(rad.value, r)) bad('circle: the radius is not labelled with the circle’s radius');
    if (rad.seg.parts !== undefined) bad('circle: the radius is cut into parts');
  }
  const dia = segOf(c.diameter, 'diameter');
  if (dia) {
    const mid: [Q, Q] = [mul(add(dia.a[0], dia.b[0]), q(1, 2)), mul(add(dia.a[1], dia.b[1]), q(1, 2))];
    if (!onRim(dia.a) || !onRim(dia.b) || !same(mid, O)) bad('circle: the diameter does not run from edge to edge through the centre');
    if (!eq(dia.value, d)) bad('circle: the diameter is not two radii');
    if (dia.seg.parts !== undefined && dia.seg.parts !== 2 && dia.seg.parts !== 7) bad('circle: the diameter is cut into a number of parts it never is');
  }
  const rim = segOf(c.rim, 'rim');
  if (rim) {
    const touch: [Q, Q] = [O[0], add(O[1], r)];
    const flat = eq(rim.a[1], rim.b[1]) && eq(rim.a[1], touch[1]);
    if (!flat || !(same(rim.a, touch) || same(rim.b, touch))) bad('circle: the rim is not laid on the ground from where the circle touches it');
    if (!eq(dist2(rim.a, rim.b), mul(rim.value, rim.value))) bad('circle: the rim is not drawn as long as its label');
    if (!eq(rim.value, mul(PI, d))) bad('circle: the rim is not 22/7 of the diameter');
    if (rim.seg.parts !== undefined && rim.seg.parts !== 22) bad('circle: the rim is cut into a number of parts it never is');
    // Cut into parts, the rim's parts and the diameter's are the same size: a seventh of the diameter.
    if (rim.seg.parts === 22 && dia && dia.seg.parts !== undefined && dia.seg.parts !== 7) bad('circle: the rim and the diameter are cut into parts of different sizes');
  }
  if (c.square) {
    const sq = itemById(scene, c.square);
    const pts = sq?.kind === 'poly' ? sq.pts.map(P) : [];
    if (sq?.kind !== 'poly' || pts.length !== 4 || pts.some((p) => !p)) bad('circle: the square on the radius cannot be read');
    else {
      const ps = pts as Array<[Q, Q]>;
      if (!ps.some((p) => same(p, O))) bad('circle: the square on the radius does not have the centre as a corner');
      ps.forEach((p, i) => {
        const n = ps[(i + 1) % 4];
        const pr = ps[(i + 3) % 4];
        if (!eq(dist2(p, n), r2)) bad('circle: a side of the square is not the radius');
        const dot = add(mul(sub(n[0], p[0]), sub(pr[0], p[0])), mul(sub(n[1], p[1]), sub(pr[1], p[1])));
        if (!isZero(dot)) bad('circle: the square has a corner that is not square');
      });
    }
    const sa = c.squareArea ? measureById(scene, c.squareArea) : undefined;
    if (c.squareArea && (!sa || sa.family !== 'area' || !eq(sa.value, r2) || !('inside' in sa.on) || sa.on.item !== c.square)) bad('circle: the square is not labelled radius times radius');
  }
  if (c.area) {
    const a = measureById(scene, c.area);
    if (!a || a.family !== 'area' || !eq(a.value, mul(PI, r2)) || !('inside' in a.on) || a.on.item !== c.disc) bad('circle: the area is not 22/7 of the square on the radius');
  }
  // Every length on a segment, and every segment cut into parts, is one the claim checks.
  const claimed = new Set([rad?.seg.id, dia?.seg.id, rim?.seg.id].filter(Boolean) as string[]);
  for (const m of scene.stage.measures) if ('seg' in m.on && !claimed.has(m.on.item)) bad(`circle: ${m.id} is on a segment the circle does not claim`);
  for (const it of scene.stage.items) if (it.kind === 'seg' && it.parts !== undefined && !claimed.has(it.id)) bad(`circle: ${it.id} is cut into parts without a claim`);
  return true;
}

/** The circle stage's moves: the rim rolls out from a circle on show; a cut marks a segment's parts. */
export function g4OpProblems(scene: GeoScene, op: StageOp, before: GeoState | null, now: GeoState, here: string, bad: Bad): void {
  const onShow = (id: string) => !!(before?.shown.has(id) || now.shown.has(id));
  if (op.op === 'unroll') {
    if (itemById(scene, op.disc)?.kind !== 'disc' || !onShow(op.disc)) bad(`${here}: unrolls ${op.disc}, which is not a circle on show`);
    const rimClaimed = scene.claims.some((c) => c.kind === 'circle' && c.disc === op.disc && c.rim && measureById(scene, c.rim)?.on.item === op.seg);
    if (itemById(scene, op.seg)?.kind !== 'seg' || !rimClaimed) bad(`${here}: the rim ${op.seg} is not the circle’s rim`);
    if (before?.shown.has(op.seg)) bad(`${here}: the rim unrolls twice`);
  }
  if (op.op === 'cut') {
    const seg = itemById(scene, op.seg);
    if (seg?.kind !== 'seg' || !seg.parts) bad(`${here}: cuts ${op.seg}, which has no parts`);
    else if (!onShow(op.seg)) bad(`${here}: cuts ${op.seg} before it is shown`);
    if (before?.cut.has(op.seg)) bad(`${here}: cuts ${op.seg} twice`);
  }
}
