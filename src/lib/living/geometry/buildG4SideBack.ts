/**
 * A side of a triangle back from its perimeter, the two Grade 4 ways the lessons work it
 * (design/living-maths/G4-PLAN.md). Deterministic: no model, no randomness, exact fractions.
 *
 *   equalSides  an isosceles triangle, its perimeter and the side that is different (the base):
 *               take the base off the perimeter, and the two equal sides share what is left
 *   thirdSide   a triangle, its perimeter and two of its sides: add the two, and take that off
 *               the perimeter
 *
 * The scene is a 'sideBack' scene, held by the same claims as the Grade 5 one (the shape drawn to
 * its sides, and the sides making the perimeter, ./claimsMore.ts). Returns null for anything it
 * cannot teach truthfully (no such triangle, a side it cannot write).
 */

import { add, cmp, div, mul, q, sub, toNumber, type Q } from '../build/rational';
import { chain, H, IDENTITY, num, op, scene, W, Writer } from './build';
import { BACK_BOX, triangleWithSides } from './buildMore';
import { unitSaid } from './numbers';
import type { GeoScene, Measure, StageItem, Unit } from './types';

export type G4SideBackInput = { id: string; unit: Unit; fraction: boolean; per: Q } & (
  | { way: 'equalSides'; base: Q }
  /** The two sides the question gives, in the order the lesson adds them. */
  | { way: 'thirdSide'; known: [Q, Q] }
);

function buildUnsafe(input: G4SideBackInput): GeoScene | null {
  const P = input.per;
  const unit = input.unit;
  const w = new Writer(input.fraction);
  const u = unitSaid('length', unit);
  const ps = w.say(P);
  const pt = w.t(P);
  const perM: Measure = { id: 'per', value: P, family: 'length', unit, prefix: 'Perimeter = ', on: { item: 'tri', inside: true } };

  if (input.way === 'equalSides') {
    const b = input.base;
    const two = sub(P, b);
    const e = div(two, q(2));
    if (b.n <= 0 || e.n <= 0) return null;
    for (const v of [b, two, e]) { w.t(v); if (mul(v, q(100)).d !== 1) return null; }
    const tri = triangleWithSides(toNumber(e), toNumber(b), toNumber(e), BACK_BOX);
    if (!tri) return null;
    const items: StageItem[] = [{ id: 'tri', kind: 'poly', pts: tri.pts, role: 'figure', ticks: [0, 2] }];
    const measures: Measure[] = [
      { id: 'ab', value: e, family: 'length', unit, unknown: true, ask: '?', on: { item: 'tri', edge: 0 } },
      { id: 'bc', value: b, family: 'length', unit, on: { item: 'tri', edge: 1 } },
      { id: 'ca', value: e, family: 'length', unit, hidden: true, on: { item: 'tri', edge: 2 } },
      perM,
    ];
    const stage = { w: W, h: H, map: IDENTITY, items, measures };
    const bs = w.say(b);
    const bt = w.t(b);
    const twoS = w.say(two);
    w.frame(0, { say: `Here is our triangle. The two marked sides are equal. The other side is ${bs} ${u}, and the walk all the way round is ${ps} ${u}.`, stage: [{ op: 'show', ids: ['tri', 'ab', 'bc', 'per'] }] });
    const t1 = w.id('n'); const m1 = w.id('op'); const k1 = w.id('n'); const e1 = w.id('eq'); const r1 = w.id('r');
    const l1 = w.row('calc', [num(t1, P), op(m1, '−'), num(k1, b), op(e1, '='), num(r1, two)]);
    const choices = [`${pt} − ${bt}`, `${pt} ÷ 2`, `${pt} + ${bt}`];
    w.frame(l1, {
      say: `First take the side that is different off the ${ps}.`,
      show: [t1, m1, k1],
      from: { [t1]: ['stage:per'], [k1]: ['stage:bc'] },
      stage: [{ op: 'light', ids: ['per', 'bc'] }],
      ask: {
        prompt: 'What should we do first?',
        choices,
        answer: 0,
        ifNot: `The side of ${bt} is part of the walk too, so it comes off first: ${choices[0]}.`,
        replies: { 1: `Good try! Halving the ${pt} straight away shares the side of ${bt} as well. Take it off first.`, 2: 'Good try! The equal sides are part of the perimeter, so they are smaller. We take away.' },
      },
    });
    w.frame(l1, { say: `${ps} take away ${bs} is ${twoS}. That is both equal sides together.`, show: [e1, r1], from: { [r1]: [] } });
    const a2 = w.id('n'); const d2 = w.id('op'); const k2 = w.id('n'); const e2 = w.id('eq'); const r2 = w.id('r');
    const l2 = w.row('calc', [num(a2, two), op(d2, '÷'), num(k2, q(2)), op(e2, '='), num(r2, e)]);
    w.frame(l2, { say: `The two equal sides share the ${twoS}.`, show: [a2, d2, k2], from: { [a2]: [`L${l1}:${r1}`], [k2]: ['rule'] }, stage: [{ op: 'light', ids: ['ab', 'ca'] }] });
    w.frame(l2, { say: `${twoS} divided by 2 is ${w.say(e)}.`, show: [e2, r2], from: { [r2]: [] } });
    w.frame(l2, { say: `So each equal side is ${w.say(e)} ${u}.`, stage: [{ op: 'reveal', measure: 'ab', from: `L${l2}:${r2}` }, { op: 'show', ids: ['ca'] }], ring: true });
    const all = chain(w, [e, e, b], '+', 'c');
    const e3 = w.id('eq'); const r3 = w.id('r');
    const l3 = w.row('check', [...all.pieces, op(e3, '='), num(r3, P)]);
    w.frame(l3, { say: 'Check: walk all the way round.', show: [...all.ids, ...all.ops], from: { [all.ids[0]]: ['stage:ab'], [all.ids[1]]: ['stage:ca'], [all.ids[2]]: ['stage:bc'] }, stage: [{ op: 'light', ids: ['ab', 'ca', 'bc'] }] });
    w.frame(l3, { say: `${w.say(e)}, ${w.say(e)} and ${bs} make ${ps}, the perimeter. It matches.`, show: [e3, r3], from: { [r3]: ['stage:per'] }, tick: true });
    return scene(input.id, 'sideBack', 'The equal sides of an isosceles triangle', w, stage,
      [{ kind: 'shape', poly: 'tri', edges: ['ab', 'bc', 'ca'], tol: 0.005 }, { kind: 'perimeter', edges: ['ab', 'bc', 'ca'], total: 'per' }], [2],
      { measure: 'ab', value: e, family: 'length', unit }, tri.exact ? 'exact' : 'sketch');
  }

  const [x, y] = input.known;
  const s = add(x, y);
  const t = sub(P, s);
  if (x.n <= 0 || y.n <= 0 || t.n <= 0 || cmp(t, s) >= 0) return null;
  for (const v of [x, y, s, t]) { w.t(v); if (mul(v, q(100)).d !== 1) return null; }
  const tri = triangleWithSides(toNumber(x), toNumber(t), toNumber(y), BACK_BOX);
  if (!tri) return null;
  const items: StageItem[] = [{ id: 'tri', kind: 'poly', pts: tri.pts, role: 'figure' }];
  const measures: Measure[] = [
    { id: 'ab', value: x, family: 'length', unit, on: { item: 'tri', edge: 0 } },
    { id: 'bc', value: t, family: 'length', unit, unknown: true, ask: '?', on: { item: 'tri', edge: 1 } },
    { id: 'ca', value: y, family: 'length', unit, on: { item: 'tri', edge: 2 } },
    perM,
  ];
  const stage = { w: W, h: H, map: IDENTITY, items, measures };
  const xs = w.say(x);
  const ys = w.say(y);
  const ss = w.say(s);
  const st = w.t(s);
  w.frame(0, { say: `Here is our triangle. Two sides are ${xs} ${u} and ${ys} ${u}, and the walk all the way round is ${ps} ${u}.`, stage: [{ op: 'show', ids: ['tri', 'ab', 'bc', 'ca', 'per'] }] });
  const a1 = w.id('n'); const p1 = w.id('op'); const b1 = w.id('n'); const e1 = w.id('eq'); const r1 = w.id('r');
  const l1 = w.row('calc', [num(a1, x), op(p1, '+'), num(b1, y), op(e1, '='), num(r1, s)]);
  w.frame(l1, { say: `First the two sides we know: ${xs} and ${ys}.`, show: [a1, p1, b1], from: { [a1]: ['stage:ab'], [b1]: ['stage:ca'] }, stage: [{ op: 'light', ids: ['ab', 'ca'] }] });
  w.frame(l1, { say: `${xs} plus ${ys} is ${ss}.`, show: [e1, r1], from: { [r1]: [] } });
  const t2 = w.id('n'); const m2 = w.id('op'); const k2 = w.id('n'); const e2 = w.id('eq'); const r2 = w.id('r');
  const l2 = w.row('calc', [num(t2, P), op(m2, '−'), num(k2, s), op(e2, '='), num(r2, t)]);
  const choices = [`${pt} − ${st}`, `${pt} + ${st}`];
  w.frame(l2, {
    say: `The third side is what is left of the ${ps}.`,
    show: [t2, m2, k2],
    from: { [t2]: ['stage:per'], [k2]: [`L${l1}:${r1}`] },
    stage: [{ op: 'light', ids: ['per', 'bc'] }],
    ask: {
      prompt: 'Which sum finds the third side?',
      choices,
      answer: 0,
      ifNot: `The two sides use up ${st} of the walk, so we take that off: ${choices[0]}.`,
      replies: { 1: 'Good try! The third side is part of the perimeter, so it is smaller. We take away.' },
    },
  });
  w.frame(l2, { say: `${ps} take away ${ss} is ${w.say(t)}.`, show: [e2, r2], from: { [r2]: [] } });
  w.frame(l2, { say: `So the third side is ${w.say(t)} ${u}.`, stage: [{ op: 'reveal', measure: 'bc', from: `L${l2}:${r2}` }], ring: true });
  const all = chain(w, [x, y, t], '+', 'c');
  const e3 = w.id('eq'); const r3 = w.id('r');
  const l3 = w.row('check', [...all.pieces, op(e3, '='), num(r3, P)]);
  w.frame(l3, { say: 'Check: walk all the way round.', show: [...all.ids, ...all.ops], from: { [all.ids[0]]: ['stage:ab'], [all.ids[1]]: ['stage:ca'], [all.ids[2]]: ['stage:bc'] }, stage: [{ op: 'light', ids: ['ab', 'ca', 'bc'] }] });
  w.frame(l3, { say: `${xs}, ${ys} and ${w.say(t)} make ${ps}, the perimeter. It matches.`, show: [e3, r3], from: { [r3]: ['stage:per'] }, tick: true });
  return scene(input.id, 'sideBack', 'The third side of a triangle', w, stage,
    [{ kind: 'shape', poly: 'tri', edges: ['ab', 'bc', 'ca'], tol: 0.005 }, { kind: 'perimeter', edges: ['ab', 'bc', 'ca'], total: 'per' }], [],
    { measure: 'bc', value: t, family: 'length', unit }, tri.exact ? 'exact' : 'sketch');
}

export function buildG4SideBack(input: G4SideBackInput): GeoScene | null {
  try {
    return buildUnsafe(input);
  } catch {
    return null;
  }
}
