/**
 * Round 3 generators for area and perimeter (design: design/living-maths/boards/area-angles-round3.md).
 * Deterministic: no model, no randomness. Each returns null for anything it cannot teach truthfully,
 * and every scene is checked again by ./checks.ts (with ./claimsRound3.ts) before a child sees it.
 *
 *   squareBack   a square from its perimeter: share it by 4 for the side, then side times side
 *   squareTrial  a square from its area: try a near square, then the side that makes it exactly,
 *                then 4 sides for the perimeter
 *   regular      a regular polygon: one side is the perimeter shared equally (or the perimeter is
 *                so many equal sides)
 *   diffRect     a rectangle whose length is its breadth and an extra: halve the perimeter, take the
 *                extra off (or give it to the breadth), halve again, then length times breadth
 *   inset        a border inside a rectangle: the border comes off both ends of each side, then
 *                length times breadth for what is left inside
 *   triBack      a triangle's height (or base) back from its area: half of the side we know, then
 *                the area shared by that
 *
 * The figure is built from the numbers the lesson states (the reader, ./fromLessonRound3.ts, makes
 * sure of that); nothing here is drawn from a lesson's picture sizes.
 */

import { add, cmp, div, mul, q, sub, toNumber, type Q } from '../build/rational';
import { H, IDENTITY, W, Writer, fit, num, op, round3, scene } from './build';
import { BACK_BOX } from './buildMore';
import { exactCoord, unitSaid } from './numbers';
import type { Claim, GeoScene, Measure, Pt, StageItem, Unit } from './types';

const exactAll = (pts: Pt[]) => pts.every((p) => exactCoord(p[0]) !== null && exactCoord(p[1]) !== null);
const twoPlaces = (v: Q) => mul(v, q(100)).d === 1;
/** The unit's name for one square of it: "centimetre". */
const oneUnit = (unit: Unit) => unitSaid('length', unit).replace(/s$/, '');

// ── A square from its perimeter ───────────────────────────────────────────────

const SQ_BOX = { x: 44, y: 20, w: 150, h: 108 };

export interface SquareBackInput { id: string; unit: Unit; per: Q }

function buildSquareBackUnsafe(input: SquareBackInput): GeoScene | null {
  const P = input.per;
  const unit = input.unit;
  const s = div(P, q(4));
  const A = mul(s, s);
  if (s.n <= 0 || !twoPlaces(s) || !twoPlaces(A)) return null;
  const w = new Writer(false);
  for (const v of [P, s, A]) w.t(v);
  const sn = toNumber(s);
  const placed = fit(s, s, SQ_BOX, 40, 40, true);
  const pts: Pt[] = [[0, 0], [sn, 0], [sn, sn], [0, sn]];
  if (!exactAll(pts)) return null;
  const grid = Number.isInteger(sn) && sn <= 30 && placed.map.sx >= 8;
  const ids = ['s0', 's1', 's2', 's3'] as const;
  const items: StageItem[] = [{ id: 'sq', kind: 'poly', pts, role: 'figure', rightAngles: [0, 1, 2, 3], ticks: [0, 1, 2, 3] }];
  if (grid) items.push({ id: 'grid', kind: 'grid', poly: 'sq', cols: sn, rows: sn });
  const measures: Measure[] = ids.map((id, e) => (e === 0
    ? { id, value: s, family: 'length', unit, unknown: true, ask: '?', on: { item: 'sq', edge: e } }
    : { id, value: s, family: 'length', unit, hidden: true, on: { item: 'sq', edge: e } }));
  measures.push(
    { id: 'per', value: P, family: 'length', unit, prefix: 'Perimeter = ', on: { item: 'sq', inside: true } },
    { id: 'res', value: A, family: 'area', unit, unknown: true, ask: 'Area = ?', on: { item: 'sq', inside: true } },
  );
  const stage = { w: W, h: H, map: placed.map, items, measures };
  const u = unitSaid('length', unit);
  const ps = w.say(P);
  const pt = w.t(P);
  const ss = w.say(s);
  const st = w.t(s);

  w.frame(0, { say: `Here is our square. All 4 sides are equal, and the walk all the way round is ${ps} ${u}.`, stage: [{ op: 'show', ids: ['sq', 's0', 'per', 'res'] }] });

  const a = w.id('n'); const d = w.id('op'); const k = w.id('n'); const e1 = w.id('eq'); const r1 = w.id('r');
  const l1 = w.row('calc', [num(a, P), op(d, '÷'), num(k, q(4)), op(e1, '='), num(r1, s)]);
  const c1 = [`${pt} ÷ 4`, `${pt} × 4`, `${pt} − 4`];
  w.frame(l1, {
    say: `4 equal sides share the ${ps} ${u}.`,
    show: [a, d, k],
    from: { [a]: ['stage:per'], [k]: ['rule'] },
    stage: [{ op: 'light', ids: ['per'] }],
    ask: {
      prompt: 'How do we find one side?',
      choices: c1,
      answer: 0,
      ifNot: `The 4 equal sides make the perimeter together, so one side is the perimeter shared 4 ways: ${c1[0]}.`,
      replies: { 1: 'Good try! One side is shorter than the walk all the way round, not longer. We share.', 2: 'Good try! Taking away 4 does not share the walk out. 4 equal sides share it: we divide.' },
    },
  });
  w.frame(l1, { say: `${ps} divided by 4 is ${ss}.`, show: [e1, r1], from: { [r1]: [] } });
  w.frame(l1, { say: `So each side is ${ss} ${u}.`, stage: [{ op: 'reveal', measure: 's0', from: `L${l1}:${r1}` }, { op: 'show', ids: ['s1', 's2', 's3'] }] });

  const x1 = w.id('n'); const t = w.id('op'); const x2 = w.id('n'); const e2 = w.id('eq'); const r2 = w.id('r');
  const l2 = w.row('calc', [num(x1, s), op(t, '×'), num(x2, s), op(e2, '='), num(r2, A)]);
  if (grid) {
    w.frame(l2, { say: `Fill it with squares of 1 ${oneUnit(unit)}. One row along the top holds ${ss} squares.`, stage: [{ op: 'rows', grid: 'grid', upTo: 1 }, { op: 'light', ids: ['s0'] }] });
    w.frame(l2, { say: `There is room for ${ss} rows.`, stage: [{ op: 'rows', grid: 'grid', upTo: sn }, { op: 'light', ids: ['s3'] }] });
  }
  const c2 = [`${st} × ${st}`, `${st} + ${st}`, `4 × ${st}`];
  w.frame(l2, {
    say: grid ? `${ss} rows of ${ss} squares: ${ss} times ${ss}.` : `The area of a square is side times side: ${ss} times ${ss}.`,
    show: [x1, t, x2],
    from: { [x1]: ['stage:s0'], [x2]: ['stage:s3'] },
    stage: [{ op: 'light', ids: ['s0', 's3'] }],
    ask: {
      prompt: grid ? 'How do we count all the squares quickly?' : 'How do we find the space inside the square?',
      choices: c2,
      answer: 0,
      ifNot: `The space inside is ${ss} rows of ${ss} squares, so we multiply the side by itself: ${c2[0]}.`,
      replies: { 1: 'Good try! Adding counts only along the edges. We want every square inside, so we multiply.', 2: 'Good try! 4 sides is the walk round the edge, the perimeter. The space inside is side times side.' },
      miss: { 1: { kind: 'light', ids: ['s0', 's3'] }, 2: { kind: 'light', ids: ['sq'] } },
    },
  });
  w.frame(l2, { say: `${ss} times ${ss} is ${w.say(A)}.`, show: [e2, r2], from: { [r2]: [] } });
  w.frame(l2, { say: `So the area is ${w.say(A)} ${unitSaid('area', unit)}.`, stage: [{ op: 'reveal', measure: 'res', from: `L${l2}:${r2}` }], ring: true });

  const c4 = w.id('n'); const x = w.id('op'); const cs = w.id('n'); const e3 = w.id('eq'); const r3 = w.id('r');
  const l3 = w.row('check', [num(c4, q(4)), op(x, '×'), num(cs, s), op(e3, '='), num(r3, P)]);
  w.frame(l3, { say: `Check the first step: 4 sides of ${ss}.`, show: [c4, x, cs], from: { [c4]: ['rule'], [cs]: ['stage:s0'] }, stage: [{ op: 'light', ids: [...ids] }] });
  w.frame(l3, { say: `4 times ${ss} is ${ps}, the perimeter we were given. It matches.`, show: [e3, r3], from: { [r3]: ['stage:per'] }, tick: true });

  const claims: Claim[] = [
    { kind: 'square', poly: 'sq', edges: ['s0', 's1', 's2', 's3'], per: 'per', area: 'res' },
    { kind: 'shape', poly: 'sq', edges: [...ids], tol: 0.005 },
    { kind: 'perimeter', edges: [...ids], total: 'per' },
  ];
  if (grid) claims.push({ kind: 'squares', grid: 'grid', length: 's0', breadth: 's3' });
  return scene(input.id, 'squareBack', 'A square from its perimeter', w, stage, claims, [4], { measure: 'res', value: A, family: 'area', unit }, 'exact');
}

// ── A square from its area: try a near square first ───────────────────────────

export interface SquareTrialInput { id: string; unit: Unit; area: Q; near: Q; side: Q }

function buildSquareTrialUnsafe(input: SquareTrialInput): GeoScene | null {
  const { area: A, near: b, side: s, unit } = input;
  if (cmp(mul(s, s), A) !== 0 || cmp(b, s) >= 0 || b.n <= 0 || b.d !== 1 || s.d !== 1) return null;
  const B2 = mul(b, b);
  const P = mul(q(4), s);
  const w = new Writer(false);
  for (const v of [A, b, B2, s, P]) w.t(v);
  const sn = toNumber(s);
  const bn = toNumber(b);
  const placed = fit(s, s, SQ_BOX, 40, 40, true);
  const pts: Pt[] = [[0, 0], [sn, 0], [sn, sn], [0, sn]];
  const npts: Pt[] = [[0, 0], [bn, 0], [bn, bn], [0, bn]];
  if (!exactAll(pts) || !exactAll(npts)) return null;
  const ids = ['s0', 's1', 's2', 's3'] as const;
  const items: StageItem[] = [
    { id: 'near', kind: 'poly', pts: npts, role: 'box' },
    { id: 'sq', kind: 'poly', pts, role: 'figure', rightAngles: [0, 1, 2, 3], ticks: [0, 1, 2, 3] },
  ];
  const measures: Measure[] = ids.map((id, e) => (e === 0
    ? { id, value: s, family: 'length', unit, unknown: true, ask: '?', on: { item: 'sq', edge: e } }
    : { id, value: s, family: 'length', unit, hidden: true, on: { item: 'sq', edge: e } }));
  measures.push(
    { id: 'area', value: A, family: 'area', unit, prefix: 'Area = ', on: { item: 'sq', inside: true } },
    { id: 'nearA', value: B2, family: 'area', unit, hidden: true, on: { item: 'near', inside: true } },
    { id: 'per', value: P, family: 'length', unit, unknown: true, ask: 'Perimeter = ?', prefix: 'Perimeter = ', on: { item: 'sq', inside: true } },
  );
  const stage = { w: W, h: H, map: placed.map, items, measures };
  const u = unitSaid('length', unit);
  const as = w.say(A);
  const bs = w.say(b);
  const ss = w.say(s);
  const st = w.t(s);

  w.frame(0, { say: `Here is our square. Its area is ${as} ${unitSaid('area', unit)}. For the perimeter we need its side: a number that, times itself, makes ${as}.`, stage: [{ op: 'show', ids: ['sq', 's0', 'area', 'per'] }] });

  const n1 = w.id('n'); const x1 = w.id('op'); const n2 = w.id('n'); const e1 = w.id('eq'); const r1 = w.id('r');
  const l1 = w.row('calc', [num(n1, b), op(x1, '×'), num(n2, b), op(e1, '='), num(r1, B2)]);
  w.frame(l1, { say: `Get close first: a square with sides of ${bs}.`, show: [n1, x1, n2], from: { [n1]: ['rule'], [n2]: ['rule'] }, stage: [{ op: 'show', ids: ['near'] }, { op: 'light', ids: ['near'] }] });
  w.frame(l1, { say: `${bs} times ${bs} is ${w.say(B2)}. That is a little less than ${as}, so the side is a bit more than ${bs}.`, show: [e1, r1], from: { [r1]: [] }, stage: [{ op: 'reveal', measure: 'nearA', from: `L${l1}:${r1}` }, { op: 'light', ids: ['nearA', 'area'] }] });

  const t1 = w.id('n'); const x2 = w.id('op'); const t2 = w.id('n'); const e2 = w.id('eq'); const r2 = w.id('r');
  const l2 = w.row('calc', [num(t1, s), op(x2, '×'), num(t2, s), op(e2, '='), num(r2, A)]);
  w.frame(l2, { say: `Try ${ss}.`, show: [t1, x2, t2], from: { [t1]: ['rule'], [t2]: ['rule'] } });
  w.frame(l2, { say: `${ss} times ${ss} is ${as}: exactly the area!`, show: [e2, r2], from: { [r2]: [] }, stage: [{ op: 'light', ids: ['area'] }] });
  w.frame(l2, { say: `So the side is ${ss} ${u}.`, stage: [{ op: 'reveal', measure: 's0', from: `L${l2}:${t1}` }, { op: 'show', ids: ['s1', 's2', 's3'] }] });

  const c4 = w.id('n'); const x3 = w.id('op'); const cs = w.id('n'); const e3 = w.id('eq'); const r3 = w.id('r');
  const l3 = w.row('calc', [num(c4, q(4)), op(x3, '×'), num(cs, s), op(e3, '='), num(r3, P)]);
  const at = w.t(A);
  const c = [`4 × ${st}`, `${st} × ${st}`, `${at} ÷ 4`];
  w.frame(l3, {
    say: `Now the perimeter. A square has 4 equal sides of ${ss}.`,
    show: [c4, x3, cs],
    from: { [c4]: ['rule'], [cs]: ['stage:s0'] },
    stage: [{ op: 'light', ids: [...ids] }],
    ask: {
      prompt: 'Which sum gives the walk all the way round?',
      choices: c,
      answer: 0,
      ifNot: `The walk round goes along 4 equal sides, so it is 4 times the side: ${c[0]}.`,
      replies: { 1: 'Good try! Side times side is the area, the space inside. The walk round adds up the 4 sides.', 2: 'Good try! Sharing the area by 4 mixes the space inside with the edge. First the side, then 4 of them.' },
      miss: { 1: { kind: 'spill' } },
    },
  });
  w.frame(l3, { say: `4 times ${ss} is ${w.say(P)}.`, show: [e3, r3], from: { [r3]: [] } });
  w.frame(l3, { say: `So the perimeter is ${w.say(P)} ${u}.`, stage: [{ op: 'reveal', measure: 'per', from: `L${l3}:${r3}` }], ring: true });

  const p1 = w.id('n'); const dv = w.id('op'); const f4 = w.id('n'); const e4 = w.id('eq'); const r4 = w.id('r');
  const l4 = w.row('check', [num(p1, P), op(dv, '÷'), num(f4, q(4)), op(e4, '='), num(r4, s)]);
  w.frame(l4, { say: `Check by going backwards: share ${w.say(P)} between the 4 sides.`, show: [p1, dv, f4], from: { [p1]: [`L${l3}:${r3}`], [f4]: ['rule'] } });
  w.frame(l4, { say: `${w.say(P)} divided by 4 is ${ss}, the side, and ${ss} times ${ss} is ${as}. It matches.`, show: [e4, r4], from: { [r4]: ['stage:s0'] }, stage: [{ op: 'light', ids: ['s0', 'area'] }], tick: true });

  const claims: Claim[] = [
    { kind: 'square', poly: 'sq', edges: ['s0', 's1', 's2', 's3'], per: 'per', area: 'area' },
    { kind: 'trial', poly: 'sq', side: 's0', area: 'area', near: 'near', nearArea: 'nearA' },
    { kind: 'shape', poly: 'sq', edges: [...ids], tol: 0.005 },
  ];
  return scene(input.id, 'squareTrial', 'A square from its area', w, stage, claims, [toNumber(b), toNumber(s), 4], { measure: 'per', value: P, family: 'length', unit }, 'exact');
}

// ── A regular polygon: a side from the perimeter, or the perimeter from a side ─

const POLY_NAMES: Record<number, string> = { 5: 'pentagon', 6: 'hexagon', 8: 'octagon' };

export interface RegularInput { id: string; unit: Unit; fraction: boolean; n: number; find: 'side' | 'per'; per?: Q; side?: Q }

/** A regular polygon with a flat bottom, centred at c, corners r from it, starting top left and going clockwise. */
function regularPts(n: number, c: Pt, r: number): Pt[] {
  // Corner k at angle 90 + 180/n + 360k/n, going clockwise (decreasing angle) from the top left.
  const out: Pt[] = [];
  for (let k = 0; k < n; k++) {
    const a = ((90 + 180 / n - (360 * k) / n) * Math.PI) / 180;
    out.push([round3(c[0] + r * Math.cos(a)), round3(c[1] - r * Math.sin(a))]);
  }
  return out;
}

function buildRegularUnsafe(input: RegularInput): GeoScene | null {
  const { n, unit } = input;
  const name = POLY_NAMES[n];
  if (!name) return null;
  let s: Q;
  let P: Q;
  if (input.find === 'side') {
    if (!input.per) return null;
    P = input.per;
    s = div(P, q(n));
  } else {
    if (!input.side) return null;
    s = input.side;
    P = mul(q(n), s);
  }
  if (s.n <= 0 || !twoPlaces(s) || !twoPlaces(P)) return null;
  const w = new Writer(input.fraction);
  for (const v of [s, P]) w.t(v);
  // Corners on a circle that fits the left of the stage, with room on the right for the perimeter.
  const r = Math.min(56, 48 / Math.sin(Math.PI / 2 - Math.PI / n));
  const pts = regularPts(n, [124, 78], r);
  const ids = Array.from({ length: n }, (_, e) => 's' + e);
  const items: StageItem[] = [{ id: 'poly', kind: 'poly', pts, role: 'figure', ticks: ids.map((_, e) => e) }];
  const findSide = input.find === 'side';
  const measures: Measure[] = ids.map((id, e) => {
    if (e === 0) return findSide ? { id, value: s, family: 'length', unit, unknown: true, ask: '?', on: { item: 'poly', edge: e } } : { id, value: s, family: 'length', unit, on: { item: 'poly', edge: e } };
    return { id, value: s, family: 'length', unit, hidden: true, on: { item: 'poly', edge: e } };
  });
  measures.push(findSide
    ? { id: 'per', value: P, family: 'length', unit, prefix: 'Perimeter = ', on: { item: 'poly', inside: true } }
    : { id: 'per', value: P, family: 'length', unit, unknown: true, ask: 'Perimeter = ?', prefix: 'Perimeter = ', on: { item: 'poly', inside: true } });
  const stage = { w: W, h: H, map: IDENTITY, items, measures };
  const u = unitSaid('length', unit);
  const ps = w.say(P);
  const pt = w.t(P);
  const ss = w.say(s);
  const st = w.t(s);

  if (findSide) {
    w.frame(0, { say: `Here is our regular ${name}. All ${n} sides are equal, and the walk all the way round is ${ps} ${u}.`, stage: [{ op: 'show', ids: ['poly', 's0', 'per'] }] });
    const a = w.id('n'); const d = w.id('op'); const k = w.id('n'); const e1 = w.id('eq'); const r1 = w.id('r');
    const l1 = w.row('calc', [num(a, P), op(d, '÷'), num(k, q(n)), op(e1, '='), num(r1, s)]);
    const c = [`${pt} ÷ ${n}`, `${pt} × ${n}`, `${pt} − ${n}`];
    w.frame(l1, {
      say: `${n} equal sides, put end to end, make the ${ps} ${u}.`,
      show: [a, d, k],
      from: { [a]: ['stage:per'], [k]: ['rule'] },
      stage: [{ op: 'light', ids: ['per'] }],
      ask: {
        prompt: 'How do we get back to just one side?',
        choices: c,
        answer: 0,
        ifNot: `The ${n} equal sides make the perimeter together, so one side is the perimeter shared ${n} ways: ${c[0]}.`,
        replies: { 1: 'Good try! One side is shorter than the walk all the way round, not longer. We share.', 2: `Good try! Taking away ${n} does not share the walk out. ${n} equal sides share it: we divide.` },
      },
    });
    w.frame(l1, { say: `${ps} divided by ${n} is ${ss}.`, show: [e1, r1], from: { [r1]: [] } });
    w.frame(l1, { say: `So each side is ${ss} ${u}.`, stage: [{ op: 'reveal', measure: 's0', from: `L${l1}:${r1}` }, { op: 'show', ids: ids.slice(1) }], ring: true });
    const c1 = w.id('n'); const x = w.id('op'); const c2 = w.id('n'); const e2 = w.id('eq'); const r2 = w.id('r');
    const l2 = w.row('check', [num(c1, q(n)), op(x, '×'), num(c2, s), op(e2, '='), num(r2, P)]);
    w.frame(l2, { say: `Check by going back round: ${n} sides of ${ss}.`, show: [c1, x, c2], from: { [c1]: ['rule'], [c2]: ['stage:s0'] }, stage: [{ op: 'light', ids }] });
    w.frame(l2, { say: `${n} times ${ss} is ${ps}, the perimeter we were given. It works.`, show: [e2, r2], from: { [r2]: ['stage:per'] }, tick: true });
  } else {
    w.frame(0, { say: `Here is our regular ${name}. All ${n} sides are equal, ${ss} ${u} each.`, stage: [{ op: 'show', ids: ['poly', 's0', 'per'] }] });
    w.frame(0, { say: `So every side is ${ss} ${u}.`, stage: [{ op: 'show', ids: ids.slice(1) }] });
    const a = w.id('n'); const x = w.id('op'); const b = w.id('n'); const e1 = w.id('eq'); const r1 = w.id('r');
    const l1 = w.row('calc', [num(a, q(n)), op(x, '×'), num(b, s), op(e1, '='), num(r1, P)]);
    const c = [`${n} × ${st}`, `${n} + ${st}`, `${st} × ${st}`];
    w.frame(l1, {
      say: `The perimeter is the walk all the way round: ${n} sides of ${ss}.`,
      show: [a, x, b],
      from: { [a]: ['rule'], [b]: ['stage:s0'] },
      stage: [{ op: 'light', ids }],
      ask: {
        prompt: 'Which sum gives the walk all the way round?',
        choices: c,
        answer: 0,
        ifNot: `The walk goes along ${n} equal sides, so it is ${n} times one side: ${c[0]}.`,
        replies: { 1: `Good try! Adding ${n} adds a count, not ${n} sides. Each side is ${ss}, so we multiply.`, 2: 'Good try! Side times side is for the space inside a square. The walk round adds up the sides.' },
      },
    });
    w.frame(l1, { say: `${n} times ${ss} is ${ps}.`, show: [e1, r1], from: { [r1]: [] } });
    w.frame(l1, { say: `So the perimeter is ${ps} ${u}.`, stage: [{ op: 'reveal', measure: 'per', from: `L${l1}:${r1}` }], ring: true });
    const c1 = w.id('n'); const dv = w.id('op'); const c2 = w.id('n'); const e2 = w.id('eq'); const r2 = w.id('r');
    const l2 = w.row('check', [num(c1, P), op(dv, '÷'), num(c2, q(n)), op(e2, '='), num(r2, s)]);
    w.frame(l2, { say: `Check: share ${ps} between the ${n} sides.`, show: [c1, dv, c2], from: { [c1]: [`L${l1}:${r1}`], [c2]: ['rule'] } });
    w.frame(l2, { say: `${ps} divided by ${n} is ${ss}, one side. It matches.`, show: [e2, r2], from: { [r2]: ['stage:s0'] }, tick: true });
  }
  const claims: Claim[] = [
    { kind: 'shape', poly: 'poly', edges: ids, tol: 0.005 },
    { kind: 'perimeter', edges: ids, total: 'per' },
    { kind: 'regular', poly: 'poly', edges: ids },
  ];
  return scene(input.id, 'regular', findSide ? `A side of a regular ${name}` : `The perimeter of a regular ${name}`, w, stage, claims, [n],
    findSide ? { measure: 's0', value: s, family: 'length', unit } : { measure: 'per', value: P, family: 'length', unit }, 'exact');
}

// ── A rectangle whose length is its breadth and an extra ─────────────────────

export interface DiffRectInput { id: string; unit: Unit; per: Q; extra: Q; route: 'takeOff' | 'giveExtra' }

function buildDiffRectUnsafe(input: DiffRectInput): GeoScene | null {
  const { per: P, extra: d, unit } = input;
  const half = div(P, q(2));
  const B = div(sub(half, d), q(2));
  const L = add(B, d);
  const A = mul(L, B);
  if (B.n <= 0 || d.n <= 0) return null;
  for (const v of [half, B, L, A]) if (!twoPlaces(v)) return null;
  const w = new Writer(false);
  for (const v of [P, d, half, B, L, A]) w.t(v);
  // Drawn to scale, in whole thousandths of a pixel, so the cut stands exactly the breadth along.
  const Ln = toNumber(L);
  const Bn = toNumber(B);
  let k = Math.floor(Math.min(BACK_BOX.w / Ln, BACK_BOX.h / Bn) * 1000) / 1000;
  if (Bn * k < 36) k = Math.floor((36 / Bn) * 1000) / 1000;
  if (Ln * k > 236) return null;
  const x0 = Math.round(BACK_BOX.x + (BACK_BOX.w - Ln * k) / 2);
  const y0 = Math.round(BACK_BOX.y + (BACK_BOX.h - Bn * k) / 2);
  const x1 = round3(x0 + Ln * k);
  const y1 = round3(y0 + Bn * k);
  const cx = round3(x0 + Bn * k);
  const pts: Pt[] = [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
  if (!exactAll([...pts, [cx, y0]])) return null;
  const items: StageItem[] = [
    { id: 'rect', kind: 'poly', pts, role: 'figure', rightAngles: [0, 1, 2, 3] },
    { id: 'cut', kind: 'seg', from: [cx, y0], to: [cx, y1], dashed: true },
    { id: 'xs', kind: 'seg', from: [cx, round3(y0 - 7)], to: [x1, round3(y0 - 7)], dashed: true },
  ];
  const measures: Measure[] = [
    { id: 'len', value: L, family: 'length', unit, unknown: true, ask: 'length', on: { item: 'rect', edge: 0 } },
    { id: 'wid2', value: B, family: 'length', unit, hidden: true, on: { item: 'rect', edge: 1 } },
    { id: 'len2', value: L, family: 'length', unit, hidden: true, on: { item: 'rect', edge: 2 } },
    { id: 'wid', value: B, family: 'length', unit, unknown: true, ask: 'breadth', on: { item: 'rect', edge: 3 } },
    { id: 'ext', value: d, family: 'length', unit, on: { item: 'xs', seg: true } },
    { id: 'per', value: P, family: 'length', unit, prefix: 'Perimeter = ', on: { item: 'rect', inside: true } },
    { id: 'res', value: A, family: 'area', unit, unknown: true, ask: 'Area = ?', on: { item: 'rect', inside: true } },
  ];
  const stage = { w: W, h: H, map: IDENTITY, items, measures };
  const u = unitSaid('length', unit);
  const ps = w.say(P);
  const ds = w.say(d);
  const hs = w.say(half);
  const pt = w.t(P);
  const ht = w.t(half);
  const dt = w.t(d);
  const take = input.route === 'takeOff';

  w.frame(0, {
    say: take
      ? `Here is our rectangle. Its length is the breadth and ${ds} ${u} more, and the walk all the way round is ${ps} ${u}.`
      : `Here is our rectangle. Its breadth is ${ds} ${u} less than its length, and the walk all the way round is ${ps} ${u}.`,
    stage: [{ op: 'show', ids: ['rect', 'cut', 'xs', 'len', 'wid', 'ext', 'per', 'res'] }],
  });

  const a1 = w.id('n'); const d1 = w.id('op'); const t1 = w.id('n'); const e1 = w.id('eq'); const r1 = w.id('r');
  const l1 = w.row('calc', [num(a1, P), op(d1, '÷'), num(t1, q(2)), op(e1, '='), num(r1, half)]);
  const c1 = [`${pt} ÷ 2`, `${pt} ÷ 4`, `${pt} − 2`];
  w.frame(l1, {
    say: 'The walk round goes along two lengths and two breadths. Half of it is one length and one breadth.',
    show: [a1, d1, t1],
    from: { [a1]: ['stage:per'], [t1]: ['rule'] },
    stage: [{ op: 'light', ids: ['per', 'len', 'wid'] }],
    ask: {
      prompt: 'How do we find one length and one breadth together?',
      choices: c1,
      answer: 0,
      ifNot: `The walk round is a length and a breadth, twice over. So one length and one breadth is half of it: ${c1[0]}.`,
      replies: { 1: 'Good try! Sharing by 4 is for a square, where all four sides are equal. Here a length and a breadth make half the walk.', 2: 'Good try! Taking away 2 does not halve the walk. We divide by 2.' },
    },
  });
  w.frame(l1, { say: `Half of ${ps} is ${hs}.`, show: [e1, r1], from: { [r1]: [] } });

  const twice = take ? sub(half, d) : add(half, d);
  w.t(twice);
  const h2 = w.id('n'); const m2 = w.id('op'); const k2 = w.id('n'); const e2 = w.id('eq'); const r2 = w.id('r');
  const l2 = w.row('calc', [num(h2, half), op(m2, take ? '−' : '+'), num(k2, d), op(e2, '='), num(r2, twice)]);
  const c2 = take ? [`${ht} − ${dt}`, `${ht} ÷ 2`, `${ht} + ${dt}`] : [`${ht} + ${dt}`, `${ht} ÷ 2`, `${ht} − ${dt}`];
  w.frame(l2, {
    say: take
      ? `The length is a breadth with ${ds} extra. Take that extra off, and what is left is two breadths.`
      : `The breadth is ${ds} short of the length. Give the breadth that extra ${ds}, and we have two lengths.`,
    show: [h2, m2, k2],
    from: { [h2]: [`L${l1}:${r1}`], [k2]: ['stage:ext'] },
    stage: [{ op: 'light', ids: ['ext', 'cut'] }],
    ask: {
      prompt: take ? 'What is left when the extra comes off?' : 'What do we get when the breadth gets the extra?',
      choices: c2,
      answer: 0,
      ifNot: take ? `First the extra ${ds} comes off the ${hs}: ${c2[0]}. Then the two sides are equal.` : `The breadth needs ${ds} more to be as long as the length: ${c2[0]}. Then the two sides are equal.`,
      replies: {
        1: `Good try! The two sides are not equal yet: one is ${ds} longer. Deal with the extra first, then halve.`,
        2: take ? `Good try! Adding makes it bigger. The extra is already inside the ${hs}, so it comes off.` : `Good try! Taking away makes two breadths, but we want the lengths here. The breadth gets the extra ${ds}.`,
      },
    },
  });
  w.frame(l2, { say: `${hs} ${take ? 'take away' : 'plus'} ${ds} is ${w.say(twice)}. That is two ${take ? 'breadths' : 'lengths'}.`, show: [e2, r2], from: { [r2]: [] } });

  const first = take ? B : L;
  const firstId = take ? 'wid' : 'len';
  const firstMate = take ? 'wid2' : 'len2';
  const h3 = w.id('n'); const d3 = w.id('op'); const t3 = w.id('n'); const e3 = w.id('eq'); const r3 = w.id('r');
  const l3 = w.row('calc', [num(h3, twice), op(d3, '÷'), num(t3, q(2)), op(e3, '='), num(r3, first)]);
  w.frame(l3, { say: `Two equal ${take ? 'breadths' : 'lengths'} make ${w.say(twice)}: halve it.`, show: [h3, d3, t3], from: { [h3]: [`L${l2}:${r2}`], [t3]: ['rule'] } });
  w.frame(l3, { say: `Half of ${w.say(twice)} is ${w.say(first)}.`, show: [e3, r3], from: { [r3]: [] } });
  w.frame(l3, { say: `So the ${take ? 'breadth' : 'length'} is ${w.say(first)} ${u}.`, stage: [{ op: 'reveal', measure: firstId, from: `L${l3}:${r3}` }, { op: 'show', ids: [firstMate] }] });

  const second = take ? L : B;
  const secondId = take ? 'len' : 'wid';
  const secondMate = take ? 'len2' : 'wid2';
  const f4 = w.id('n'); const o4 = w.id('op'); const x4 = w.id('n'); const e4 = w.id('eq'); const r4 = w.id('r');
  const l4 = w.row('calc', [num(f4, first), op(o4, take ? '+' : '−'), num(x4, d), op(e4, '='), num(r4, second)]);
  w.frame(l4, {
    say: take ? `The length is the breadth and the extra: ${w.say(first)} plus ${ds}.` : `The breadth is ${ds} less: ${w.say(first)} take away ${ds}.`,
    show: [f4, o4, x4],
    from: { [f4]: ['stage:' + firstId], [x4]: ['stage:ext'] },
    stage: [{ op: 'light', ids: [firstId, 'ext'] }],
  });
  w.frame(l4, { say: `That is ${w.say(second)}.`, show: [e4, r4], from: { [r4]: [] } });
  w.frame(l4, { say: `So the ${take ? 'length' : 'breadth'} is ${w.say(second)} ${u}.`, stage: [{ op: 'reveal', measure: secondId, from: `L${l4}:${r4}` }, { op: 'show', ids: [secondMate] }] });

  const a5 = w.id('n'); const x5 = w.id('op'); const b5 = w.id('n'); const e5 = w.id('eq'); const r5 = w.id('r');
  const l5 = w.row('calc', [num(a5, L), op(x5, '×'), num(b5, B), op(e5, '='), num(r5, A)]);
  w.frame(l5, { say: `Now the area, length times breadth: ${w.say(L)} times ${w.say(B)}.`, show: [a5, x5, b5], from: { [a5]: ['stage:len'], [b5]: ['stage:wid'] }, stage: [{ op: 'light', ids: ['len', 'wid'] }] });
  w.frame(l5, { say: `${w.say(L)} times ${w.say(B)} is ${w.say(A)}.`, show: [e5, r5], from: { [r5]: [] } });
  w.frame(l5, { say: `So the area is ${w.say(A)} ${unitSaid('area', unit)}.`, stage: [{ op: 'reveal', measure: 'res', from: `L${l5}:${r5}` }], ring: true });

  if (take) {
    const c = w.id('n'); const x = w.id('op'); const ob = w.id('br'); const a = w.id('n'); const p = w.id('op'); const b = w.id('n'); const cb = w.id('br'); const e = w.id('eq'); const r = w.id('r');
    const l6 = w.row('check', [num(c, q(2)), op(x, '×'), { id: ob, open: true }, num(a, L), op(p, '+'), num(b, B), { id: cb, close: true }, op(e, '='), num(r, P)]);
    w.frame(l6, { say: 'Check: one length and one breadth, then double it.', show: [c, x, ob, a, p, b, cb], from: { [c]: ['rule'], [a]: ['stage:len'], [b]: ['stage:wid'] }, stage: [{ op: 'light', ids: ['len', 'wid'] }] });
    w.frame(l6, { say: `That comes to ${ps}, the perimeter. And ${w.say(L)} is ${ds} more than ${w.say(B)}. Both clues fit.`, show: [e, r], from: { [r]: ['stage:per'] }, stage: [{ op: 'light', ids: ['ext'] }], tick: true });
  } else {
    const a = w.id('n'); const p = w.id('op'); const b = w.id('n'); const e = w.id('eq'); const r = w.id('r');
    const l6 = w.row('check', [num(a, L), op(p, '+'), num(b, B), op(e, '='), num(r, half)]);
    w.frame(l6, { say: `Check: ${w.say(L)} and ${w.say(B)} together.`, show: [a, p, b], from: { [a]: ['stage:len'], [b]: ['stage:wid'] }, stage: [{ op: 'light', ids: ['len', 'wid'] }] });
    w.frame(l6, { say: `${w.say(L)} plus ${w.say(B)} is ${hs}, half the walk round, just as it should be.`, show: [e, r], from: { [r]: [`L${l1}:${r1}`] }, tick: true });
  }

  const edges = ['len', 'wid2', 'len2', 'wid'];
  const claims: Claim[] = [
    { kind: 'shape', poly: 'rect', edges, tol: 0.005 },
    { kind: 'perimeter', edges, total: 'per' },
    { kind: 'extraSide', poly: 'rect', edge: 0, seg: 'xs', whole: 'len', part: 'ext' },
    { kind: 'lengthDiff', long: 'len', short: 'wid', extra: 'ext', poly: 'rect', cut: 'cut' },
  ];
  return scene(input.id, 'diffRect', 'A rectangle from its perimeter and a difference', w, stage, claims, [2],
    { measure: 'res', value: A, family: 'area', unit }, 'exact');
}

// ── A border inside a rectangle ───────────────────────────────────────────────

const INSET_BOX = { x: 40, y: 20, w: 200, h: 108 };

export interface InsetInput {
  id: string;
  unit: Unit;
  /** The outer rectangle (or square) and the border's width. */
  L: Q;
  B: Q;
  w: Q;
  /** A square cut from each corner (a tray), rather than a path or border. */
  corners: boolean;
  /** What the inner area is called before it is found: "Patch = ?". */
  ask: string;
  /** What the outer shape is called when Sparky says it: "garden", "sheet". */
  name: string;
}

function buildInsetUnsafe(input: InsetInput): GeoScene | null {
  const { L, B, w: bw, unit } = input;
  const two = mul(q(2), bw);
  const l = sub(L, two);
  const b = sub(B, two);
  if (l.n <= 0 || b.n <= 0 || bw.n <= 0) return null;
  const A = mul(l, b);
  for (const v of [l, b, A]) if (!twoPlaces(v)) return null;
  const square = cmp(L, B) === 0;
  const w = new Writer(false);
  for (const v of [L, B, bw, l, b, A]) w.t(v);
  const [Ln, Bn, wn] = [L, B, bw].map(toNumber);
  const placed = fit(L, B, INSET_BOX, 40, 40, true);
  // A border too thin to see is no picture of it.
  if (wn * placed.map.sx < 8) return null;
  const outer: Pt[] = [[0, 0], [Ln, 0], [Ln, Bn], [0, Bn]];
  const inner: Pt[] = [[wn, wn], [Ln - wn, wn], [Ln - wn, Bn - wn], [wn, Bn - wn]].map((p) => [round3(p[0]), round3(p[1])] as Pt);
  const my = round3(Bn / 2);
  const marks: Array<[Pt, Pt]> = [[[0, my], [wn, my]], [[round3(Ln - wn), my], [Ln, my]]];
  const corners: Pt[][] = input.corners
    ? [[0, 0], [Ln - wn, 0], [Ln - wn, Bn - wn], [0, Bn - wn]].map(([x, y]) => [[x, y], [x + wn, y], [x + wn, y + wn], [x, y + wn]].map((p) => [round3(p[0]), round3(p[1])] as Pt))
    : [];
  if (!exactAll([...outer, ...inner, ...marks.flat(), ...corners.flat()])) return null;
  const items: StageItem[] = [
    ...corners.map((pts, i): StageItem => ({ id: 'cc' + i, kind: 'poly', pts, role: 'box' })),
    { id: 'outer', kind: 'poly', pts: outer, role: 'figure', rightAngles: [0, 1, 2, 3] },
    { id: 'inner', kind: 'poly', pts: inner, role: 'figure', rightAngles: [0, 1, 2, 3] },
    { id: 'mL', kind: 'seg', from: marks[0][0], to: marks[0][1], dashed: true },
    { id: 'mR', kind: 'seg', from: marks[1][0], to: marks[1][1], dashed: true },
  ];
  const measures: Measure[] = [
    { id: 'len', value: L, family: 'length', unit, on: { item: 'outer', edge: 0 } },
    { id: 'wid', value: B, family: 'length', unit, on: { item: 'outer', edge: 3 } },
    { id: 'w', value: bw, family: 'length', unit, on: { item: 'mL', seg: true } },
    { id: 'w2', value: bw, family: 'length', unit, on: { item: 'mR', seg: true } },
    { id: 'ilen', value: l, family: 'length', unit, unknown: true, ask: '?', on: { item: 'inner', edge: 0 } },
    square
      ? { id: 'iwid', value: b, family: 'length', unit, hidden: true, on: { item: 'inner', edge: 3 } }
      : { id: 'iwid', value: b, family: 'length', unit, unknown: true, ask: '?', on: { item: 'inner', edge: 3 } },
    { id: 'res', value: A, family: 'area', unit, unknown: true, ask: input.ask, on: { item: 'inner', inside: true } },
  ];
  const stage = { w: W, h: H, map: placed.map, items, measures };
  const u = unitSaid('length', unit);
  const [Ls, Bs, ws, ls, bs] = [L, B, bw, l, b].map((v) => w.say(v));
  const [Lt, wt, lt, bt] = [L, bw, l, b].map((v) => w.t(v));

  w.frame(0, {
    say: input.corners
      ? `Here is the ${input.name}, a square of side ${Ls} ${u}. A square of side ${ws} ${u} is cut from each corner, and the middle is what is left.`
      : `Here is the ${input.name}: ${Ls} ${u} by ${Bs} ${u}. A border ${ws} ${u} wide runs all the way round, just inside the edge.`,
    stage: [{ op: 'show', ids: [...corners.map((_, i) => 'cc' + i), 'outer', 'inner', 'mL', 'mR', 'len', ...(square ? [] : ['wid']), 'w', 'w2', 'ilen', ...(square ? [] : ['iwid']), 'res'] }],
  });

  const a1 = w.id('n'); const m1 = w.id('op'); const b1 = w.id('n'); const m2 = w.id('op'); const c1 = w.id('n'); const e1 = w.id('eq'); const r1 = w.id('r');
  const l1 = w.row('calc', [num(a1, L), op(m1, '−'), num(b1, bw), op(m2, '−'), num(c1, bw), op(e1, '='), num(r1, l)]);
  const ch = [`${Lt} − ${wt} − ${wt}`, `${Lt} − ${wt}`, `${Lt} + ${wt} + ${wt}`];
  w.frame(l1, {
    say: `Along the top, the ${input.corners ? 'cut' : 'border'} is at both ends: ${Ls} take away ${ws}, and take away ${ws} again.`,
    show: [a1, m1, b1, m2, c1],
    from: { [a1]: ['stage:len'], [b1]: ['stage:w'], [c1]: ['stage:w2'] },
    stage: [{ op: 'light', ids: ['len', 'w', 'w2'] }],
    ask: {
      prompt: `How long is the inside along the top?`,
      choices: ch,
      answer: 0,
      ifNot: `There is ${input.corners ? 'a cut corner' : 'border'} at each end, so it comes off twice: ${ch[0]}.`,
      replies: { 1: `Good try! That takes it off one end only. There is ${input.corners ? 'a cut corner' : 'border'} at both ends, so it comes off twice.`, 2: 'Good try! The inside is smaller than the whole, so we take away.' },
      miss: { 1: { kind: 'light', ids: ['mL'] } },
    },
  });
  w.frame(l1, { say: `${Ls} take away ${ws} take away ${ws} is ${ls}.`, show: [e1, r1], from: { [r1]: [] } });
  w.frame(l1, {
    say: square ? `The ${input.name} is a square, so the inside is a square too: ${ls} ${u} each way.` : `So the inside is ${ls} ${u} long.`,
    stage: [{ op: 'reveal', measure: 'ilen', from: `L${l1}:${r1}` }, ...(square ? [{ op: 'reveal' as const, measure: 'iwid', from: `L${l1}:${r1}` }] : [])],
  });

  if (!square) {
    const a2 = w.id('n'); const n1 = w.id('op'); const b2 = w.id('n'); const n2 = w.id('op'); const c2 = w.id('n'); const e2 = w.id('eq'); const r2 = w.id('r');
    const l2 = w.row('calc', [num(a2, B), op(n1, '−'), num(b2, bw), op(n2, '−'), num(c2, bw), op(e2, '='), num(r2, b)]);
    w.frame(l2, { say: `The breadth loses ${ws} at the top and ${ws} at the bottom as well: ${Bs} take away ${ws}, take away ${ws}.`, show: [a2, n1, b2, n2, c2], from: { [a2]: ['stage:wid'], [b2]: ['stage:w'], [c2]: ['stage:w2'] }, stage: [{ op: 'light', ids: ['wid'] }] });
    w.frame(l2, { say: `That is ${bs}.`, show: [e2, r2], from: { [r2]: [] } });
    w.frame(l2, { say: `So the inside is ${bs} ${u} wide.`, stage: [{ op: 'reveal', measure: 'iwid', from: `L${l2}:${r2}` }] });
  }

  const a3 = w.id('n'); const x3 = w.id('op'); const b3 = w.id('n'); const e3 = w.id('eq'); const r3 = w.id('r');
  const l3 = w.row('calc', [num(a3, l), op(x3, '×'), num(b3, b), op(e3, '='), num(r3, A)]);
  const c3 = [`${lt} × ${bt}`, `${lt} + ${bt}`, `2 × (${lt} + ${bt})`];
  w.frame(l3, {
    say: `The inside is a ${square ? 'square' : 'rectangle'}, ${ls} by ${bs}.`,
    show: [a3, x3, b3],
    from: { [a3]: ['stage:ilen'], [b3]: ['stage:iwid'] },
    stage: [{ op: 'light', ids: ['ilen', 'iwid', 'inner'] }],
    ask: {
      prompt: 'How do we find the space inside it?',
      choices: c3,
      answer: 0,
      ifNot: `The space inside a ${square ? 'square' : 'rectangle'} is its length times its breadth: ${c3[0]}.`,
      replies: { 1: 'Good try! Adding the sides is for the walk round the edge. The space inside is length times breadth.', 2: 'Good try! That is the walk round the edge, the perimeter. We want the space inside.' },
    },
  });
  w.frame(l3, { say: `${ls} times ${bs} is ${w.say(A)}.`, show: [e3, r3], from: { [r3]: [] } });
  w.frame(l3, { say: `So the inside is ${w.say(A)} ${unitSaid('area', unit)}.`, stage: [{ op: 'reveal', measure: 'res', from: `L${l3}:${r3}` }], ring: true });

  const k1 = w.id('n'); const p1 = w.id('op'); const k2 = w.id('n'); const p2 = w.id('op'); const k3 = w.id('n'); const e4 = w.id('eq'); const r4 = w.id('r');
  const l4 = w.row('check', [num(k1, l), op(p1, '+'), num(k2, bw), op(p2, '+'), num(k3, bw), op(e4, '='), num(r4, L)]);
  w.frame(l4, { say: `Check along the top: the inside, and ${ws} at each end.`, show: [k1, p1, k2, p2, k3], from: { [k1]: ['stage:ilen'], [k2]: ['stage:w'], [k3]: ['stage:w2'] }, stage: [{ op: 'light', ids: ['ilen', 'w', 'w2'] }] });
  w.frame(l4, { say: `${ls} plus ${ws} plus ${ws} is ${Ls}, the whole ${square || input.corners ? 'side' : 'length'}. It matches.`, show: [e4, r4], from: { [r4]: ['stage:len'] }, stage: [{ op: 'light', ids: ['len'] }], tick: true });

  return scene(input.id, 'inset', input.corners ? 'Corners cut from a square' : 'A border inside a rectangle', w, stage,
    [{ kind: 'inset', outer: 'outer', inner: 'inner', width: 'w', marks: ['mL', 'mR'], outerEdges: ['len', 'wid'], innerEdges: ['ilen', 'iwid'], ...(corners.length ? { corners: corners.map((_, i) => 'cc' + i) } : {}) }],
    [], { measure: 'res', value: A, family: 'area', unit }, 'exact');
}

// ── A triangle's height (or base) from its area ───────────────────────────────

const TRI_BOX = { x: 60, y: 26, w: 200, h: 92 };

export interface TriBackInput { id: string; unit: Unit; area: Q; known: Q; knownIs: 'base' | 'height'; isosceles: boolean }

function buildTriBackUnsafe(input: TriBackInput): GeoScene | null {
  const { area: A, known: K, unit } = input;
  const halfK = div(K, q(2));
  const other = div(A, halfK);
  const b = input.knownIs === 'base' ? K : other;
  const h = input.knownIs === 'base' ? other : K;
  if (b.n <= 0 || h.n <= 0) return null;
  for (const v of [halfK, other]) if (!twoPlaces(v)) return null;
  const w = new Writer(false);
  for (const v of [A, K, halfK, other]) w.t(v);
  const [bn, hn] = [b, h].map(toNumber);
  const placed = fit(b, h, TRI_BOX, 80, 48);
  const { sx, sy } = placed.map;
  const p = round3(input.isosceles ? bn / 2 : (bn * 2) / 5);
  const pts: Pt[] = [[p, 0], [0, hn], [bn, hn]];
  const off = round3(9 / (input.knownIs === 'base' ? sy : sx));
  const half: [Pt, Pt] = input.knownIs === 'base'
    ? [[0, round3(hn + off)], [round3(bn / 2), round3(hn + off)]]
    : [[round3(p + off), 0], [round3(p + off), round3(hn / 2)]];
  if (!exactAll([...pts, ...half])) return null;
  const items: StageItem[] = [
    { id: 'tri', kind: 'poly', pts, role: 'figure' },
    { id: 'hgt', kind: 'seg', from: [p, 0], to: [p, hn], dashed: true },
    { id: 'hs', kind: 'seg', from: half[0], to: half[1], dashed: true },
  ];
  const findH = input.knownIs === 'base';
  const measures: Measure[] = [
    { id: 'base', value: b, family: 'length', unit, on: { item: 'tri', edge: 1 }, ...(findH ? {} : { unknown: true, ask: 'base = ?' }) },
    { id: 'height', value: h, family: 'length', unit, on: { item: 'hgt', seg: true }, ...(findH ? { unknown: true, ask: 'height = ?' } : {}) },
    { id: 'half', value: halfK, family: 'length', unit, hidden: true, on: { item: 'hs', seg: true } },
    { id: 'area', value: A, family: 'area', unit, prefix: 'Area = ', on: { item: 'tri', inside: true } },
  ];
  const stage = { w: W, h: H, map: placed.map, items, measures };
  const u = unitSaid('length', unit);
  const [As, Ks, hk, os] = [A, K, halfK, other].map((v) => w.say(v));
  const knownName = findH ? 'base' : 'height';
  const otherName = findH ? 'height' : 'base';

  w.frame(0, {
    say: `Here is our triangle. Its ${knownName} is ${Ks} ${u} and its area is ${As} ${unitSaid('area', unit)}. Its ${otherName} is our mystery.`,
    stage: [{ op: 'show', ids: ['tri', 'hgt', 'base', 'height', 'area'] }],
  });
  w.frame(0, { say: `The area of a triangle is half of its base times its height.`, stage: [{ op: 'light', ids: ['base', 'height', 'area'] }] });

  const a1 = w.id('n'); const d1 = w.id('op'); const t1 = w.id('n'); const e1 = w.id('eq'); const r1 = w.id('r');
  const l1 = w.row('calc', [num(a1, K), op(d1, '÷'), num(t1, q(2)), op(e1, '='), num(r1, halfK)]);
  w.frame(l1, { say: `Start with the half: half of the ${knownName}, ${Ks}.`, show: [a1, d1, t1], from: { [a1]: ['stage:' + knownName], [t1]: ['rule'] }, stage: [{ op: 'light', ids: [knownName] }] });
  w.frame(l1, { say: `Half of ${Ks} is ${hk}.`, show: [e1, r1], from: { [r1]: [] }, stage: [{ op: 'show', ids: ['hs'] }, { op: 'reveal', measure: 'half', from: `L${l1}:${r1}` }] });

  const a2 = w.id('n'); const d2 = w.id('op'); const t2 = w.id('n'); const e2 = w.id('eq'); const r2 = w.id('r');
  const l2 = w.row('calc', [num(a2, A), op(d2, '÷'), num(t2, halfK), op(e2, '='), num(r2, other)]);
  const at = w.t(A);
  const ht = w.t(halfK);
  const kt = w.t(K);
  const c = [`${at} ÷ ${ht}`, `${at} ÷ ${kt}`, `${at} × ${ht}`];
  w.frame(l2, {
    say: `So ${hk} times the ${otherName} makes ${As}.`,
    show: [a2, d2, t2],
    from: { [a2]: ['stage:area'], [t2]: ['stage:half'] },
    stage: [{ op: 'light', ids: ['area', 'half'] }],
    ask: {
      prompt: `How do we find the ${otherName}?`,
      choices: c,
      answer: 0,
      ifNot: `${hk} times the ${otherName} is the area, so the ${otherName} is the area shared by ${hk}: ${c[0]}.`,
      replies: { 1: `Good try! That forgets the half. The area is half of base times height, so we share by the half, ${hk}.`, 2: `Good try! Multiplying makes it bigger than the area. We know the product, so we divide.` },
    },
  });
  w.frame(l2, { say: `${As} divided by ${hk} is ${os}.`, show: [e2, r2], from: { [r2]: [] } });
  w.frame(l2, { say: `So the ${otherName} is ${os} ${u}.`, stage: [{ op: 'reveal', measure: otherName, from: `L${l2}:${r2}` }], ring: true });

  const k1 = w.id('n'); const x3 = w.id('op'); const k2 = w.id('n'); const e3 = w.id('eq'); const r3 = w.id('r');
  const l3 = w.row('check', [num(k1, halfK), op(x3, '×'), num(k2, other), op(e3, '='), num(r3, A)]);
  w.frame(l3, { say: `Check it in the rule: half of the ${knownName}, ${hk}, times the ${otherName}, ${os}.`, show: [k1, x3, k2], from: { [k1]: ['stage:half'], [k2]: ['stage:' + otherName] }, stage: [{ op: 'light', ids: ['half', otherName] }] });
  w.frame(l3, { say: `${hk} times ${os} is ${As}. That is our area.`, show: [e3, r3], from: { [r3]: ['stage:area'] }, stage: [{ op: 'light', ids: ['area'] }], tick: true });

  return scene(input.id, 'triBack', findH ? 'The height of a triangle from its area' : 'The base of a triangle from its area', w, stage,
    [{ kind: 'triBack', poly: 'tri', base: 'base', height: 'height', area: 'area', half: 'half', halves: input.knownIs }],
    [2], { measure: otherName, value: other, family: 'length', unit }, placed.exact ? 'exact' : 'sketch');
}

// ── Safe entry points: anything a generator cannot write exactly gives no scene ──

function safe<I>(f: (input: I) => GeoScene | null): (input: I) => GeoScene | null {
  return (input: I) => {
    try {
      return f(input);
    } catch {
      return null;
    }
  };
}

export const buildSquareBack = safe(buildSquareBackUnsafe);
export const buildSquareTrial = safe(buildSquareTrialUnsafe);
export const buildRegular = safe(buildRegularUnsafe);
export const buildDiffRect = safe(buildDiffRectUnsafe);
export const buildInset = safe(buildInsetUnsafe);
export const buildTriBack = safe(buildTriBackUnsafe);
