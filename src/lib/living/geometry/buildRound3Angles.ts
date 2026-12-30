/**
 * Round 3 generators for angles (design: design/living-maths/boards/area-angles-round3.md).
 * Deterministic: no model, no randomness. Each returns null for anything it cannot teach truthfully,
 * and every scene is checked again by ./checks.ts (with ./claimsRound3.ts) before a child sees it.
 *
 *   suppPart   two angles together and one of them: the other, then its supplement
 *   parallel   two parallel lines crossed: two alternate angles from their sum, then the obtuse
 *              angle beside each on its straight line
 *   spokes     equally spaced spokes: one gap, the angle one way round, then the other way round
 *   suppComp   the supplement is so many times the complement: the 90 between them is the extra
 *              lots, so one lot (the complement), then the angle
 *   halves     both angles on a straight line halved: the two inner halves are half the line
 *   shareArm   two angles sharing an arm: side by side they add, overlapping they take away
 *   raysFan    rays from one point: the angles made by joining neighbours
 *   sameTaken  the same angle taken from a quarter turn and from a half turn: the gap between
 *   pairs      pairs of angles laid side by side on a protractor, until the pair that decides
 */

import { add, cmp, div, eq, mul, q, sub, toNumber, ZERO, type Q } from '../build/rational';
import { H, IDENTITY, W, Writer, chain, listSaid, meterAsk, num, op, round3, scene } from './build';
import type { GeoScene, Measure, Pt, StageItem, Tone } from './types';

// ── Helpers ───────────────────────────────────────────────────────────────────

const FULL = q(360);
const HALF = q(180);
const QUARTER = q(90);

/** A point `len` from O in direction `angle` degrees (anticlockwise from pointing right; y runs down). */
function polar(O: Pt, len: number, angle: Q | number): Pt {
  const a = ((typeof angle === 'number' ? angle : toNumber(angle)) * Math.PI) / 180;
  return [round3(O[0] + len * Math.cos(a)), round3(O[1] - len * Math.sin(a))];
}

/** An angle brought into [0, 360). */
function norm(a: Q): Q {
  let x = a;
  while (cmp(x, ZERO) < 0) x = add(x, FULL);
  while (cmp(x, FULL) >= 0) x = sub(x, FULL);
  return x;
}

function wedge(id: string, at: Pt, start: Q, sweep: Q, r: number, tone: Tone, measure: string, more: { parts?: number; arms?: boolean } = {}): StageItem {
  return { id, kind: 'wedge', at, start: norm(start), sweep, r, tone, measure, ...more };
}

function ray(id: string, O: Pt, len: number, angle: Q, dashed = false): StageItem {
  return { id, kind: 'seg', from: O, to: polar(O, len, angle), ...(dashed ? { dashed: true } : {}) };
}

function angle(id: string, value: Q, item: string, more: Partial<Measure> = {}): Measure {
  return { id, value, family: 'angle', unit: 'deg', on: { item, wedge: true }, ...more };
}

function meterLabel(id: string, value: Q, item: string, hidden = false): Measure {
  return { id, value, family: 'angle', unit: 'deg', on: { item, meter: true }, ...(hidden ? { hidden: true } : {}) };
}

const positive = (v: Q) => cmp(v, ZERO) > 0;
const whole = (v: Q) => v.d === 1;

function safe<I>(f: (input: I) => GeoScene | null): (input: I) => GeoScene | null {
  return (input: I) => {
    try {
      return f(input);
    } catch {
      return null;
    }
  };
}

// ── Two angles together, one known: the other, then its supplement ────────────

export interface SuppPartInput {
  id: string;
  /** The two angles together. */
  sum: Q;
  /** One of them (the bigger). */
  known: Q;
}

function buildSuppPartUnsafe(input: SuppPartInput): GeoScene | null {
  const { sum: S, known: K } = input;
  const s = sub(S, K);
  // The other angle is the smaller one, and both fit on one side of a straight line.
  if (!positive(s) || cmp(s, K) >= 0 || cmp(S, HALF) >= 0) return null;
  const p = sub(HALF, s);
  const w = new Writer(false);
  for (const v of [S, K, s, p]) w.t(v);
  const O: Pt = [170, 130];
  const items: StageItem[] = [
    { id: 'line', kind: 'seg', from: [16, 130], to: [324, 130] },
    { id: 'meter', kind: 'meter', at: O, start: ZERO, total: HALF, r: 106, measure: 'total' },
    wedge('wP', O, s, p, 76, 'b', 'pp'),
    wedge('wT', O, ZERO, S, 52, 'c', 'pt'),
    wedge('wS', O, ZERO, s, 30, 'u', 'ps', { arms: true }),
    wedge('wK', O, s, K, 30, 'a', 'pk', { arms: true }),
  ];
  const measures: Measure[] = [
    angle('pk', K, 'wK'),
    angle('pt', S, 'wT'),
    angle('ps', s, 'wS', { unknown: true, ask: '?' }),
    angle('pp', p, 'wP', { unknown: true, ask: '?' }),
    meterLabel('total', HALF, 'meter'),
  ];
  const stage = { w: W, h: H, map: IDENTITY, items, measures };
  const Ss = w.say(S); const Ks = w.say(K); const ss = w.say(s); const ps = w.say(p);
  const st = w.t(s); const Kt = w.t(K);

  w.frame(0, {
    say: `Two angles together make ${w.deg(S)}. One of them is ${w.deg(K)}. The other one is our first mystery.`,
    stage: [{ op: 'show', ids: ['line', 'wT', 'wS', 'wK', 'pt', 'pk', 'ps'] }, { op: 'light', ids: ['pt'] }],
  });

  const a1 = w.id('t'); const o1 = w.id('op'); const b1 = w.id('k'); const e1 = w.id('eq'); const r1 = w.id('r');
  const l1 = w.row('calc', [num(a1, S), op(o1, '−'), num(b1, K), op(e1, '='), num(r1, s)]);
  w.frame(l1, { say: `First job: take the ${Ks}° away from the ${Ss}° together.`, show: [a1, o1, b1], from: { [a1]: ['stage:pt'], [b1]: ['stage:pk'] }, stage: [{ op: 'light', ids: ['pt', 'pk'] }] });
  w.frame(l1, { say: `${Ss} take away ${Ks} is ${ss}.`, show: [e1, r1], from: { [r1]: [] } });
  w.frame(l1, { say: `So the other angle is ${w.deg(s)}. It is the smaller of the two.`, stage: [{ op: 'reveal', measure: 'ps', from: `L${l1}:${r1}` }, { op: 'light', ids: ['ps'] }] });

  const a2 = w.id('t'); const o2 = w.id('op'); const b2 = w.id('k'); const e2 = w.id('eq'); const r2 = w.id('r');
  const l2 = w.row('calc', [num(a2, HALF), op(o2, '−'), num(b2, s), op(e2, '='), num(r2, p)]);
  w.frame(l2, {
    say: `Second job: the supplement of the ${ss}° angle, the angle beside it on a straight line.`,
    stage: [{ op: 'show', ids: ['wP', 'pp'] }, { op: 'sweep', meter: 'meter' }],
    ask: meterAsk(180, 'What do two supplementary angles make together?', 'Supplementary angles fill a straight line: a half turn, 180°.'),
  });
  const choices = [`180 − ${st}`, `180 − ${Kt}`, `90 − ${st}`];
  w.frame(l2, {
    say: `The ${ss}° and its partner fill the straight line.`,
    show: [a2, o2, b2],
    from: { [a2]: ['stage:total'], [b2]: ['stage:ps'] },
    stage: [{ op: 'light', ids: ['total', 'ps'] }],
    ask: {
      prompt: 'Which sum finds the supplement of the smaller angle?',
      choices,
      answer: 0,
      ifNot: `Supplementary angles make 180°, and we want the partner of the smaller angle: ${choices[0]}.`,
      replies: {
        1: `Good try! That is the partner of the ${Kt}°, the bigger angle. We want the smaller one's.`,
        2: 'Good try! 90° is for complementary angles. Supplementary angles make 180°.',
      },
    },
  });
  w.frame(l2, { say: `180 take away ${ss} is ${ps}.`, show: [e2, r2], from: { [r2]: [] } });
  w.frame(l2, { say: `So the supplement of the smaller angle is ${w.deg(p)}.`, stage: [{ op: 'reveal', measure: 'pp', from: `L${l2}:${r2}` }], ring: true });

  const c1 = w.id('c'); const co = w.id('op'); const c2 = w.id('c'); const ce = w.id('eq'); const ct = w.id('t');
  const l3 = w.row('check', [num(c1, s), op(co, '+'), num(c2, p), op(ce, '='), num(ct, HALF)]);
  w.frame(l3, { say: 'Check: lay the smaller angle and its partner on the protractor.', show: [c1, co, c2], from: { [c1]: ['stage:ps'], [c2]: ['stage:pp'] }, stage: [{ op: 'fill', meter: 'meter', wedges: ['wS', 'wP'] }] });
  w.frame(l3, { say: `${ss} and ${ps} make 180. They fill the straight line exactly.`, show: [ce, ct], from: { [ct]: ['stage:total'] }, tick: true });

  return scene(input.id, 'suppPart', 'The supplement of the other angle', w, stage,
    [{ kind: 'together', target: 'wT', parts: ['wS', 'wK'] }, { kind: 'sum', meter: 'meter', wedges: ['wS', 'wP'] }],
    [180], { measure: 'pp', value: p, family: 'angle', unit: 'deg' }, 'exact');
}

// ── Two parallel lines crossed ────────────────────────────────────────────────

export interface ParallelInput {
  id: string;
  /** Two alternate angles added up. */
  pair: Q;
}

function buildParallelUnsafe(input: ParallelInput): GeoScene | null {
  const P = input.pair;
  const a = div(P, q(2));
  // The alternate angles are the acute ones; the obtuse angle is beside each on its line.
  if (!positive(a) || cmp(a, QUARTER) >= 0) return null;
  const o = sub(HALF, a);
  const w = new Writer(false);
  for (const v of [P, a, o]) w.t(v);
  const yTop = 44;
  const yBot = 120;
  const run = (yBot - yTop) / Math.tan((toNumber(a) * Math.PI) / 180);
  if (run > 150) return null; // too shallow to draw between the lines
  // Crossing points on a 0.004 grid, so the third line (a quarter longer at each end) runs through both exactly.
  const r4 = (v: number) => Math.round(v * 250) / 250;
  const B: Pt = [r4(170 - run / 2), yBot];
  const A: Pt = [r4(170 + run / 2), yTop];
  const dx = A[0] - B[0];
  const dy = A[1] - B[1];
  const items: StageItem[] = [
    { id: 'top', kind: 'seg', from: [24, yTop], to: [316, yTop] },
    { id: 'bottom', kind: 'seg', from: [24, yBot], to: [316, yBot] },
    { id: 'cross', kind: 'seg', from: [round3(B[0] - dx / 4), round3(B[1] - dy / 4)], to: [round3(A[0] + dx / 4), round3(A[1] + dy / 4)] },
    { id: 'meterB', kind: 'meter', at: B, start: ZERO, total: HALF, r: 40, measure: 'totalB' },
    { id: 'meterA', kind: 'meter', at: A, start: HALF, total: HALF, r: 40, measure: 'totalA' },
    wedge('oB', B, a, o, 22, 'u', 'mOB'),
    wedge('oA', A, add(HALF, a), o, 22, 'u', 'mOA'),
    wedge('wB', B, ZERO, a, 28, 'a', 'mB'),
    wedge('wA', A, HALF, a, 28, 'a', 'mA'),
  ];
  const measures: Measure[] = [
    { id: 'pair', value: P, family: 'angle', unit: 'deg', prefix: 'Both = ', on: { item: 'cross', seg: true } },
    angle('mA', a, 'wA', { unknown: true, ask: '?' }),
    angle('mB', a, 'wB', { unknown: true, ask: '?' }),
    angle('mOA', o, 'oA', { unknown: true, ask: '?' }),
    angle('mOB', o, 'oB', { unknown: true, ask: '?' }),
    meterLabel('totalB', HALF, 'meterB'),
    meterLabel('totalA', HALF, 'meterA', true),
  ];
  const stage = { w: W, h: H, map: IDENTITY, items, measures };
  const Ps = w.say(P); const as = w.say(a); const os = w.say(o);
  const Pt_ = w.t(P);

  w.frame(0, {
    say: `A straight line crosses two parallel lines. The two alternate angles, one at each crossing, make ${w.deg(P)} together. We want each obtuse angle.`,
    stage: [{ op: 'show', ids: ['top', 'bottom', 'cross', 'wA', 'wB', 'oA', 'oB', 'pair', 'mA', 'mB', 'mOA', 'mOB'] }, { op: 'light', ids: ['wA', 'wB', 'pair'] }],
  });

  const a1 = w.id('t'); const o1 = w.id('op'); const b1 = w.id('n'); const e1 = w.id('eq'); const r1 = w.id('r');
  const l1 = w.row('calc', [num(a1, P), op(o1, '÷'), num(b1, q(2)), op(e1, '='), num(r1, a)]);
  const c1 = [`${Pt_} ÷ 2`, `${Pt_} × 2`, `180 − ${Pt_}`];
  w.frame(l1, {
    say: `Alternate angles between parallel lines are equal. Two equal angles make ${Ps}°.`,
    show: [a1, o1, b1],
    from: { [a1]: ['stage:pair'], [b1]: ['rule'] },
    stage: [{ op: 'light', ids: ['mA', 'mB'] }],
    ask: {
      prompt: 'How big is each of the two equal angles?',
      choices: c1,
      answer: 0,
      ifNot: `Two equal angles share the ${Pt_}°, so each is half of it: ${c1[0]}.`,
      replies: { 1: 'Good try! Each angle is smaller than the two together. We halve.', 2: 'Good try! The two angles together are the pair. Each one is half of the pair.' },
    },
  });
  w.frame(l1, { say: `${Ps} divided by 2 is ${as}.`, show: [e1, r1], from: { [r1]: [] } });
  w.frame(l1, {
    say: `So each alternate angle is ${w.deg(a)}. That is acute, smaller than a square corner, so we are not done yet.`,
    stage: [{ op: 'reveal', measure: 'mA', from: `L${l1}:${r1}` }, { op: 'reveal', measure: 'mB', from: `L${l1}:${r1}` }],
  });

  const a2 = w.id('t'); const o2 = w.id('op'); const b2 = w.id('k'); const e2 = w.id('eq'); const r2 = w.id('r');
  const l2 = w.row('calc', [num(a2, HALF), op(o2, '−'), num(b2, a), op(e2, '='), num(r2, o)]);
  w.frame(l2, {
    say: `At each crossing the obtuse angle sits beside the ${as}° angle, on a straight line.`,
    stage: [{ op: 'sweep', meter: 'meterB' }, { op: 'light', ids: ['mB', 'mOB'] }],
    ask: meterAsk(180, 'How much do the two angles on a straight line make together?', 'Turning from one end of a straight line to the other is a half turn, 180°.'),
  });
  w.frame(l2, { say: `Take the ${as}° away from the straight line.`, show: [a2, o2, b2], from: { [a2]: ['stage:totalB'], [b2]: ['stage:mB'] } });
  w.frame(l2, { say: `180 take away ${as} is ${os}.`, show: [e2, r2], from: { [r2]: [] } });
  w.frame(l2, {
    say: `So each obtuse angle is ${w.deg(o)}.`,
    stage: [{ op: 'reveal', measure: 'mOB', from: `L${l2}:${r2}` }, { op: 'reveal', measure: 'mOA', from: `L${l2}:${r2}` }],
    ring: true,
  });

  const k1 = w.id('c'); const ko = w.id('op'); const k2 = w.id('c'); const ke = w.id('eq'); const kt = w.id('t');
  const l3 = w.row('check', [num(k1, a), op(ko, '+'), num(k2, o), op(ke, '='), num(kt, HALF)]);
  w.frame(l3, { say: `Check: ${as} and the obtuse angle beside it on the protractor.`, show: [k1, ko, k2], from: { [k1]: ['stage:mB'], [k2]: ['stage:mOB'] }, stage: [{ op: 'fill', meter: 'meterB', wedges: ['wB', 'oB'] }] });
  w.frame(l3, { say: `${as} and ${os} make 180, a straight line exactly. And ${os} is bigger than a square corner, so it is obtuse.`, show: [ke, kt], from: { [kt]: ['stage:totalB'] }, tick: true });

  return scene(input.id, 'parallel', 'Alternate angles', w, stage,
    [
      { kind: 'alternate', lines: ['top', 'bottom'], cross: 'cross', wedges: ['wA', 'wB'], pair: 'pair' },
      { kind: 'sum', meter: 'meterB', wedges: ['wB', 'oB'] },
      { kind: 'sum', meter: 'meterA', wedges: ['wA', 'oA'] },
    ],
    [2, 180], { measure: 'mOB', value: o, family: 'angle', unit: 'deg' }, 'exact');
}

// ── Equally spaced spokes ─────────────────────────────────────────────────────

export interface SpokesInput {
  id: string;
  /** How many spokes. */
  n: number;
  /** The two spokes, numbered in order round the wheel. */
  from: number;
  to: number;
}

function buildSpokesUnsafe(input: SpokesInput): GeoScene | null {
  const { n, from: i, to: j } = input;
  if (!Number.isInteger(n) || n < 3 || n > 12 || !Number.isInteger(i) || !Number.isInteger(j) || i < 1 || j > n || i >= j) return null;
  const d = j - i;
  const e = n - d;
  // The lesson counts up from one spoke to the other first, the longer way; the smaller angle is the other way.
  if (d <= e) return null;
  const g = div(FULL, q(n));
  if (!whole(g)) return null;
  const D = mul(q(d), g);
  const E = mul(q(e), g);
  const w = new Writer(false);
  for (const v of [g, D, E]) w.t(v);
  const O: Pt = [170, 76];
  // Spoke k points 90° − (k − 1) gaps: numbered clockwise from the top, like a wheel.
  const dir = (k: number) => norm(sub(QUARTER, mul(q(k - 1), g)));
  const spokes: string[] = [];
  // The protractor starts on spoke i, so the two ways round lie one after the other on it.
  const items: StageItem[] = [{ id: 'meter', kind: 'meter', at: O, start: dir(i), total: FULL, r: 46, measure: 'total' }];
  for (let k = 1; k <= n; k++) { spokes.push('sp' + k); items.push(ray('sp' + k, O, 64, dir(k))); }
  // Counting up from spoke i to spoke j goes clockwise: anticlockwise, that is from j round to i.
  items.push(wedge('wLong', O, dir(j), D, 24, 'b', 'pLong', { parts: d }));
  items.push(wedge('wShort', O, dir(i), E, 30, 'u', 'pShort', { parts: e }));
  const measures: Measure[] = [
    angle('pLong', D, 'wLong', { unknown: true, ask: '?' }),
    angle('pShort', E, 'wShort', { unknown: true, ask: '?' }),
    meterLabel('total', FULL, 'meter'),
  ];
  const stage = { w: W, h: H, map: IDENTITY, items, measures };
  const gs = w.say(g); const Ds = w.say(D); const Es = w.say(E);
  const gt = w.t(g);

  w.frame(0, {
    say: `A wheel with ${n} equal spokes, so ${n} equal gaps. Two spokes are lit. We want the smaller angle between them.`,
    stage: [{ op: 'show', ids: [...spokes, 'wLong', 'wShort', 'pLong', 'pShort'] }, { op: 'light', ids: ['sp' + i, 'sp' + j] }],
  });
  w.frame(0, { say: 'The spokes share the full turn. Watch the arm go all the way round.', stage: [{ op: 'sweep', meter: 'meter' }] });

  const a1 = w.id('t'); const o1 = w.id('op'); const b1 = w.id('n'); const e1 = w.id('eq'); const r1 = w.id('r');
  const l1 = w.row('calc', [num(a1, FULL), op(o1, '÷'), num(b1, q(n)), op(e1, '='), num(r1, g)]);
  const c1 = [`360 ÷ ${n}`, `360 × ${n}`, `180 ÷ ${n}`];
  w.frame(l1, {
    say: `${n} equal gaps share the full turn.`,
    show: [a1, o1, b1],
    from: { [a1]: ['stage:total'], [b1]: ['parts'] },
    stage: [{ op: 'light', ids: ['total'] }],
    ask: {
      prompt: 'How big is each gap?',
      choices: c1,
      answer: 0,
      ifNot: `The gaps share the full turn equally: ${c1[0]}.`,
      replies: { 1: 'Good try! Each gap is a small piece of the turn, so we share, not multiply.', 2: 'Good try! The spokes go all the way round, a full turn, not a straight line.' },
    },
  });
  w.frame(l1, { say: `360 divided by ${n} is ${gs}. Each gap is ${w.deg(g)}.`, show: [e1, r1], from: { [r1]: [] } });

  const a2 = w.id('n'); const o2 = w.id('op'); const b2 = w.id('g'); const e2 = w.id('eq'); const r2 = w.id('r');
  const l2 = w.row('calc', [num(a2, q(d)), op(o2, '×'), num(b2, g), op(e2, '='), num(r2, D)]);
  w.frame(l2, { say: `Count the gaps going up from one lit spoke to the other: ${d} gaps.`, show: [a2, o2, b2], from: { [a2]: ['parts:wLong'], [b2]: [`L${l1}:${r1}`] }, stage: [{ op: 'light', ids: ['wLong'] }] });
  w.frame(l2, { say: `${d} times ${gs} is ${Ds}.`, show: [e2, r2], from: { [r2]: [] } });
  w.frame(l2, { say: `One way round is ${w.deg(D)}. That is more than half a turn, so it is not the smaller angle.`, stage: [{ op: 'reveal', measure: 'pLong', from: `L${l2}:${r2}` }] });

  const a3 = w.id('n'); const o3 = w.id('op'); const b3 = w.id('g'); const e3 = w.id('eq'); const r3 = w.id('r');
  const l3 = w.row('calc', [num(a3, q(e)), op(o3, '×'), num(b3, g), op(e3, '='), num(r3, E)]);
  const c3 = [`${e} × ${gt}`, `${d} × ${gt}`, `${n} × ${gt}`];
  w.frame(l3, {
    say: `Go the other way round instead: only ${e} gaps.`,
    show: [a3, o3, b3],
    from: { [a3]: ['parts:wShort'], [b3]: [`L${l1}:${r1}`] },
    stage: [{ op: 'light', ids: ['wShort'] }],
    ask: {
      prompt: 'Which sum gives the smaller angle?',
      choices: c3,
      answer: 0,
      ifNot: `The other way round is fewer gaps: ${c3[0]}.`,
      replies: { 1: 'Good try! That way round is the bigger angle. The other way has fewer gaps.', 2: 'Good try! All the gaps together make the whole turn. We want the gaps between the two spokes the short way.' },
    },
  });
  w.frame(l3, { say: `${e} times ${gs} is ${Es}.`, show: [e3, r3], from: { [r3]: [] } });
  w.frame(l3, { say: `So the smaller angle is ${w.deg(E)}.`, stage: [{ op: 'reveal', measure: 'pShort', from: `L${l3}:${r3}` }], ring: true });

  const k1 = w.id('c'); const ko = w.id('op'); const k2 = w.id('c'); const ke = w.id('eq'); const kt = w.id('t');
  const l4 = w.row('check', [num(k1, D), op(ko, '+'), num(k2, E), op(ke, '='), num(kt, FULL)]);
  w.frame(l4, { say: 'Check: the two ways round together should be the whole turn.', show: [k1, ko, k2], from: { [k1]: ['stage:pLong'], [k2]: ['stage:pShort'] }, stage: [{ op: 'fill', meter: 'meter', wedges: ['wLong', 'wShort'] }] });
  w.frame(l4, { say: `${Ds} and ${Es} make 360, a full turn exactly.`, show: [ke, kt], from: { [kt]: ['stage:total'] }, tick: true });

  return scene(input.id, 'spokes', 'Spokes of a wheel', w, stage,
    [
      { kind: 'parts', meter: 'meter', wedges: ['wLong', 'wShort'] },
      { kind: 'sum', meter: 'meter', wedges: ['wLong', 'wShort'] },
      { kind: 'spokes', meter: 'meter', spokes, wedges: ['wLong', 'wShort'] },
    ],
    [], { measure: 'pShort', value: E, family: 'angle', unit: 'deg' }, 'exact');
}

// ── The supplement is so many times the complement ────────────────────────────

export interface SuppCompInput {
  id: string;
  /** The supplement is `times` times the complement. */
  times: number;
}

function buildSuppCompUnsafe(input: SuppCompInput): GeoScene | null {
  const k = input.times;
  if (!Number.isInteger(k) || k < 3 || k > 12) return null;
  const c = div(QUARTER, q(k - 1));
  const x = sub(QUARTER, c);
  const s = mul(q(k), c);
  if (!positive(x)) return null;
  const w = new Writer(false);
  for (const v of [c, x, s]) w.t(v);
  const O: Pt = [170, 130];
  const items: StageItem[] = [
    { id: 'line', kind: 'seg', from: [16, 130], to: [324, 130] },
    { id: 'meter', kind: 'meter', at: O, start: ZERO, total: HALF, r: 106, measure: 'total' },
    // The supplement as k equal lots, for the parts rule (never drawn itself).
    { id: 'lots', kind: 'meter', at: O, start: x, total: s, r: 80, measure: 'mLots' },
    wedge('wS', O, x, s, 80, 'c', 'mS'),
    wedge('wR', O, QUARTER, QUARTER, 54, 'b', 'mR', { parts: k - 1 }),
    wedge('wC', O, x, c, 54, 'a', 'mC', { parts: 1 }),
    wedge('wX', O, ZERO, x, 30, 'u', 'mX', { arms: true }),
  ];
  const measures: Measure[] = [
    angle('mX', x, 'wX', { unknown: true, ask: '?' }),
    angle('mC', c, 'wC', { unknown: true, ask: '?' }),
    angle('mR', QUARTER, 'wR', { hidden: true }),
    angle('mS', s, 'wS', { hidden: true }),
    meterLabel('total', HALF, 'meter'),
    meterLabel('mLots', s, 'lots', true),
  ];
  const stage = { w: W, h: H, map: IDENTITY, items, measures };
  const cs = w.say(c); const xs = w.say(x);
  const ct = w.t(c);

  w.frame(0, {
    say: `Here is our angle on a straight line. Its complement goes on up to the square corner. Its supplement goes all the way along to the line, and it is ${k} equal lots of the complement.`,
    stage: [{ op: 'show', ids: ['line', 'wS', 'wR', 'wC', 'wX', 'mX', 'mC'] }, { op: 'light', ids: ['wC', 'wR'] }],
  });
  w.frame(0, {
    say: 'A straight line is a half turn. Watch the arm turn.',
    stage: [{ op: 'sweep', meter: 'meter' }],
  });

  const a1 = w.id('t'); const o1 = w.id('op'); const b1 = w.id('t'); const e1 = w.id('eq'); const r1 = w.id('r');
  const l1 = w.row('calc', [num(a1, HALF), op(o1, '−'), num(b1, QUARTER), op(e1, '='), num(r1, QUARTER)]);
  w.frame(l1, { say: 'The supplement reaches 180, the complement only 90. How much bigger is the supplement?', show: [a1, o1, b1], from: { [a1]: ['rule'], [b1]: ['rule'] } });
  w.frame(l1, { say: '180 take away 90 is 90.', show: [e1, r1], from: { [r1]: [] } });
  w.frame(l1, { say: 'So the supplement is the complement and 90° more: the square corner on the other side.', stage: [{ op: 'reveal', measure: 'mR', from: `L${l1}:${r1}` }, { op: 'light', ids: ['wR'] }] });

  const a2 = w.id('t'); const o2 = w.id('op'); const b2 = w.id('n'); const e2 = w.id('eq'); const r2 = w.id('r');
  const l2 = w.row('calc', [num(a2, QUARTER), op(o2, '÷'), num(b2, q(k - 1)), op(e2, '='), num(r2, c)]);
  const c2 = [`90 ÷ ${k - 1}`, `90 × ${k - 1}`, `90 ÷ ${k}`];
  w.frame(l2, {
    say: `The supplement is ${k} lots: the complement itself, and ${k - 1} more lots. Those ${k - 1} extra lots are the 90°.`,
    show: [a2, o2, b2],
    from: { [a2]: [`L${l1}:${r1}`], [b2]: ['parts:wR'] },
    stage: [{ op: 'light', ids: ['wR'] }],
    ask: {
      prompt: 'How big is one lot?',
      choices: c2,
      answer: 0,
      ifNot: `The extra lots share the 90° equally: ${c2[0]}.`,
      replies: { 1: 'Good try! One lot is smaller than the 90° the extra lots make together. We share.', 2: 'Good try! The 90° is only the extra lots. The first lot is the complement itself, not part of the 90°.' },
    },
  });
  w.frame(l2, { say: `90 divided by ${k - 1} is ${cs}.`, show: [e2, r2], from: { [r2]: [] } });
  w.frame(l2, { say: `So one lot, the complement, is ${w.deg(c)}.`, stage: [{ op: 'reveal', measure: 'mC', from: `L${l2}:${r2}` }, { op: 'light', ids: ['mC'] }] });

  const a3 = w.id('t'); const o3 = w.id('op'); const b3 = w.id('k'); const e3 = w.id('eq'); const r3 = w.id('r');
  const l3 = w.row('calc', [num(a3, QUARTER), op(o3, '−'), num(b3, c), op(e3, '='), num(r3, x)]);
  const c3 = [`90 − ${ct}`, `180 − ${ct}`, `${k} × ${ct}`];
  w.frame(l3, {
    say: `Careful: ${cs} is the complement, not the angle. The angle and its complement make the square corner.`,
    show: [a3, o3, b3],
    from: { [a3]: ['rule'], [b3]: ['stage:mC'] },
    ask: {
      prompt: 'Which sum gives the angle?',
      choices: c3,
      answer: 0,
      ifNot: `The angle and its complement make 90°: ${c3[0]}.`,
      replies: { 1: 'Good try! That gives the supplement of the complement. The angle and its complement make a square corner.', 2: 'Good try! That is the supplement. We want the angle itself.' },
    },
  });
  w.frame(l3, { say: `90 take away ${cs} is ${xs}.`, show: [e3, r3], from: { [r3]: [] } });
  w.frame(l3, { say: `So the angle is ${w.deg(x)}.`, stage: [{ op: 'reveal', measure: 'mX', from: `L${l3}:${r3}` }], ring: true });

  const all = chain(w, [x, c, QUARTER], '+', 'c');
  const ke = w.id('eq'); const kt = w.id('t');
  const l4 = w.row('check', [...all.pieces, op(ke, '='), num(kt, HALF)]);
  w.frame(l4, {
    say: 'Check: the angle, its complement and the square corner fill the straight line.',
    show: [...all.ids, ...all.ops],
    from: { [all.ids[0]]: ['stage:mX'], [all.ids[1]]: ['stage:mC'], [all.ids[2]]: ['stage:mR'] },
    stage: [{ op: 'fill', meter: 'meter', wedges: ['wX', 'wC', 'wR'] }],
  });
  w.frame(l4, { say: `${xs}, ${cs} and 90 make 180 exactly.`, show: [ke, kt], from: { [kt]: ['stage:total'] }, tick: true });

  return scene(input.id, 'suppComp', 'The supplement and the complement', w, stage,
    [
      { kind: 'sum', meter: 'meter', wedges: ['wX', 'wC', 'wR'] },
      { kind: 'parts', meter: 'lots', wedges: ['wC', 'wR'] },
      { kind: 'together', target: 'wS', parts: ['wC', 'wR'] },
    ],
    [180, 90], { measure: 'mX', value: x, family: 'angle', unit: 'deg' }, 'exact');
}

// ── Both angles on a straight line halved ─────────────────────────────────────

export interface HalvesInput {
  id: string;
}

/** Where the ray between the two angles is drawn (any place gives the same answer; the lesson's first try). */
const HALVES_RAY = q(80);

function buildHalvesUnsafe(input: HalvesInput): GeoScene | null {
  const cob = HALVES_RAY;
  const aoc = sub(HALF, cob);
  const hq = div(cob, q(2));
  const hp = div(aoc, q(2));
  const pq = add(hq, hp);
  const w = new Writer(false);
  for (const v of [pq]) w.t(v);
  const O: Pt = [170, 130];
  const items: StageItem[] = [
    { id: 'line', kind: 'seg', from: [16, 130], to: [324, 130] },
    { id: 'meter', kind: 'meter', at: O, start: ZERO, total: HALF, r: 108, measure: 'total' },
    ray('oc', O, 104, cob),
    ray('oq', O, 84, hq, true),
    ray('op', O, 84, add(cob, hp), true),
    wedge('wPQ', O, hq, pq, 50, 'u', 'mPQ'),
    wedge('q1', O, ZERO, hq, 28, 'a', 'mq1'),
    wedge('q2', O, hq, hq, 28, 'a', 'mq2'),
    wedge('p1', O, cob, hp, 28, 'b', 'mp1'),
    wedge('p2', O, add(cob, hp), hp, 28, 'b', 'mp2'),
    // The two angles the ray makes, for the halving rule (never drawn themselves).
    wedge('wCOB', O, ZERO, cob, 20, 'a', 'mCOB'),
    wedge('wAOC', O, cob, aoc, 20, 'b', 'mAOC'),
  ];
  const measures: Measure[] = [
    angle('mPQ', pq, 'wPQ', { unknown: true, ask: '?' }),
    angle('mq1', hq, 'q1', { hidden: true }),
    angle('mq2', hq, 'q2', { hidden: true }),
    angle('mp1', hp, 'p1', { hidden: true }),
    angle('mp2', hp, 'p2', { hidden: true }),
    angle('mCOB', cob, 'wCOB', { hidden: true }),
    angle('mAOC', aoc, 'wAOC', { hidden: true }),
    meterLabel('total', HALF, 'meter'),
  ];
  const stage = { w: W, h: H, map: IDENTITY, items, measures };

  w.frame(0, {
    say: 'O is on a straight line. A ray from O makes two angles, side by side. Each dashed ray cuts one of them exactly in half. The angle between the dashed rays is our mystery.',
    stage: [{ op: 'show', ids: ['line', 'oc', 'oq', 'op', 'q1', 'q2', 'p1', 'p2', 'wPQ', 'mPQ'] }, { op: 'light', ids: ['wPQ'] }],
  });
  w.frame(0, {
    say: 'The two angles sit side by side on a straight line. Watch the arm turn.',
    stage: [{ op: 'sweep', meter: 'meter' }],
    ask: meterAsk(180, 'How much do the two angles on the straight line make together?', 'Two angles side by side on a straight line make a half turn, 180°.'),
  });

  const a1 = w.id('t'); const o1 = w.id('op'); const b1 = w.id('n'); const e1 = w.id('eq'); const r1 = w.id('r');
  const l1 = w.row('calc', [num(a1, HALF), op(o1, '÷'), num(b1, q(2)), op(e1, '='), num(r1, pq)]);
  const c1 = ['180 ÷ 2', '180 × 2', '180 − 2'];
  w.frame(l1, {
    say: 'The mystery is half of one angle and half of the other. Half of each is the same as half of the two together, the whole straight line.',
    show: [a1, o1, b1],
    from: { [a1]: ['stage:total'], [b1]: ['rule'] },
    stage: [{ op: 'light', ids: ['q2', 'p1'] }],
    ask: {
      prompt: 'Which sum gives the mystery angle?',
      choices: c1,
      answer: 0,
      ifNot: `Half of each angle is half of the whole straight line: ${c1[0]}.`,
      replies: { 1: 'Good try! The mystery is smaller than the straight line. We halve it.', 2: 'Good try! Cutting in half means sharing by 2, not taking 2 away.' },
    },
  });
  w.frame(l1, { say: 'Half of 180 is 90.', show: [e1, r1], from: { [r1]: [] } });
  w.frame(l1, { say: 'So the angle between the dashed rays is 90°, a right angle, wherever the ray between them is.', stage: [{ op: 'reveal', measure: 'mPQ', from: `L${l1}:${r1}` }], ring: true });

  const k1 = w.id('c'); const ko = w.id('op'); const k2 = w.id('c'); const ke = w.id('eq'); const kt = w.id('t');
  const l2 = w.row('check', [num(k1, pq), op(ko, '+'), num(k2, pq), op(ke, '='), num(kt, HALF)]);
  w.frame(l2, {
    say: 'Check: the two outside halves are the other half of the straight line, 90° too.',
    show: [k1, ko, k2],
    from: { [k1]: ['stage:mPQ'], [k2]: [`L${l1}:${r1}`] },
    stage: [{ op: 'fill', meter: 'meter', wedges: ['q1', 'wPQ', 'p2'] }],
  });
  w.frame(l2, { say: '90 and 90 make 180. The halves fill the straight line exactly.', show: [ke, kt], from: { [kt]: ['stage:total'] }, tick: true });

  return scene(input.id, 'halves', 'Halves of the angles on a line', w, stage,
    [
      { kind: 'sum', meter: 'meter', wedges: ['q1', 'wPQ', 'p2'] },
      { kind: 'together', target: 'wPQ', parts: ['q2', 'p1'] },
      { kind: 'together', target: 'wCOB', parts: ['q1', 'q2'], equal: true },
      { kind: 'together', target: 'wAOC', parts: ['p1', 'p2'], equal: true },
      { kind: 'rays', wedge: 'q2', rays: ['oq', 'oc'] },
      { kind: 'rays', wedge: 'p1', rays: ['oc', 'op'] },
      { kind: 'rays', wedge: 'wPQ', rays: ['oq', 'op'] },
    ],
    [2], { measure: 'mPQ', value: pq, family: 'angle', unit: 'deg' }, 'exact');
}

// ── Two angles sharing an arm ─────────────────────────────────────────────────

export interface ShareArmInput {
  id: string;
  /** Angle AOB. */
  big: Q;
  /** Angle BOC, the one placed on either side of OB. */
  small: Q;
}

function buildShareArmUnsafe(input: ShareArmInput): GeoScene | null {
  const { big: a, small: b } = input;
  const sum = add(a, b);
  const diff = sub(a, b);
  if (!positive(diff) || cmp(sum, HALF) >= 0 || cmp(b, q(10)) < 0 || cmp(diff, q(10)) < 0) return null;
  const w = new Writer(false);
  for (const v of [a, b, sum, diff]) w.t(v);
  const O1: Pt = [62, 134];
  const O2: Pt = [212, 134];
  const L = 92;
  // First place: OC on the far side of OB. Second place: OC tucked inside angle AOB.
  const items: StageItem[] = [
    ray('oc1', O1, L, ZERO), ray('ob1', O1, L, b), ray('oa1', O1, L, sum),
    ray('ob2', O2, L, ZERO), ray('oc2', O2, L, b), ray('oa2', O2, L, a),
    wedge('ac1', O1, ZERO, sum, 50, 'u', 'mAC1'),
    wedge('bc1', O1, ZERO, b, 28, 'b', 'mBC1'),
    wedge('ab1', O1, b, a, 28, 'a', 'mAB1'),
    wedge('ab2', O2, ZERO, a, 50, 'a', 'mAB2'),
    wedge('bc2', O2, ZERO, b, 28, 'b', 'mBC2'),
    wedge('ac2', O2, b, diff, 28, 'u', 'mAC2'),
  ];
  const measures: Measure[] = [
    angle('mAB1', a, 'ab1'), angle('mBC1', b, 'bc1'), angle('mAC1', sum, 'ac1', { unknown: true, ask: '?' }),
    angle('mAB2', a, 'ab2'), angle('mBC2', b, 'bc2'), angle('mAC2', diff, 'ac2', { unknown: true, ask: '?' }),
  ];
  const stage = { w: W, h: H, map: IDENTITY, items, measures };
  const as = w.say(a); const bs = w.say(b); const ss = w.say(sum); const ds = w.say(diff);
  const at = w.t(a); const bt = w.t(b);

  w.frame(0, {
    say: `Angle A O B is ${w.deg(a)}. Angle B O C shares its arm O B, but the question does not say which side of O B the ray O C is on.`,
    stage: [{ op: 'show', ids: ['ob1', 'oa1', 'ab1', 'mAB1', 'ob2', 'oa2', 'ab2', 'mAB2'] }, { op: 'light', ids: ['ob1', 'ob2'] }],
    ask: {
      prompt: 'So how many places can the ray O C go?',
      choices: ['1', '2', '3'],
      answer: 1,
      ifNot: 'O C can go on either side of O B: two places.',
      replies: { 0: 'Good try! O C can be on the far side of O B, or tucked inside the angle A O B. Two places.', 2: 'Good try! There are only two sides of O B for O C to go. Two places.' },
    },
  });

  const a1 = w.id('n'); const o1 = w.id('op'); const b1 = w.id('n'); const e1 = w.id('eq'); const r1 = w.id('r');
  const l1 = w.row('calc', [num(a1, a), op(o1, '+'), num(b1, b), op(e1, '='), num(r1, sum)]);
  w.frame(l1, {
    say: 'First place: O C on the far side of O B, away from O A. The two angles sit side by side, so we add.',
    show: [a1, o1, b1],
    from: { [a1]: ['stage:mAB1'], [b1]: ['stage:mBC1'] },
    stage: [{ op: 'show', ids: ['oc1', 'bc1', 'mBC1', 'ac1', 'mAC1'] }, { op: 'light', ids: ['oc1'] }],
  });
  w.frame(l1, { say: `${as} plus ${bs} is ${ss}.`, show: [e1, r1], from: { [r1]: [] } });
  w.frame(l1, { say: `So in the first place, A O C is ${w.deg(sum)}.`, stage: [{ op: 'reveal', measure: 'mAC1', from: `L${l1}:${r1}` }] });

  const a2 = w.id('n'); const o2 = w.id('op'); const b2 = w.id('n'); const e2 = w.id('eq'); const r2 = w.id('r');
  const l2 = w.row('calc', [num(a2, a), op(o2, '−'), num(b2, b), op(e2, '='), num(r2, diff)]);
  const c2 = [`${at} − ${bt}`, `${at} + ${bt}`, `180 − ${at}`];
  w.frame(l2, {
    say: `Second place: O C on the same side as O A, tucked inside the ${as}°. Now the angles overlap.`,
    show: [a2, o2, b2],
    from: { [a2]: ['stage:mAB2'], [b2]: ['stage:mBC2'] },
    stage: [{ op: 'show', ids: ['oc2', 'bc2', 'mBC2', 'ac2', 'mAC2'] }, { op: 'light', ids: ['oc2'] }],
    ask: {
      prompt: 'Which sum gives angle A O C now?',
      choices: c2,
      answer: 0,
      ifNot: `The ${bt}° sits inside the ${at}°, so A O C is what is left: ${c2[0]}.`,
      replies: { 1: 'Good try! Adding is for the first place, side by side. Here the angles overlap, so we take away.', 2: 'Good try! There is no straight line here. A O C is the part of A O B that is left.' },
    },
  });
  w.frame(l2, { say: `${as} take away ${bs} is ${ds}.`, show: [e2, r2], from: { [r2]: [] } });
  w.frame(l2, { say: `So in the second place, A O C is ${w.deg(diff)}. Both pictures fit the question.`, stage: [{ op: 'reveal', measure: 'mAC2', from: `L${l2}:${r2}` }], ring: true });

  const k1 = w.id('c'); const ko = w.id('op'); const k2 = w.id('c'); const ke = w.id('eq'); const kt = w.id('t');
  const l3 = w.row('check', [num(k1, diff), op(ko, '+'), num(k2, b), op(ke, '='), num(kt, a)]);
  w.frame(l3, { say: `Check the second picture: from O A it is ${ds}° to O C, and then ${bs}° more to O B.`, show: [k1, ko, k2], from: { [k1]: ['stage:mAC2'], [k2]: ['stage:mBC2'] }, stage: [{ op: 'light', ids: ['ac2', 'bc2'] }] });
  w.frame(l3, { say: `${ds} and ${bs} make ${as}, which is angle A O B.`, show: [ke, kt], from: { [kt]: ['stage:mAB2'] }, tick: true });

  return scene(input.id, 'shareArm', 'Two angles sharing an arm', w, stage,
    [
      { kind: 'together', target: 'ac1', parts: ['bc1', 'ab1'] },
      { kind: 'together', target: 'ab2', parts: ['bc2', 'ac2'] },
      { kind: 'rays', wedge: 'bc1', rays: ['oc1', 'ob1'] },
      { kind: 'rays', wedge: 'ab1', rays: ['ob1', 'oa1'] },
      { kind: 'rays', wedge: 'bc2', rays: ['ob2', 'oc2'] },
      { kind: 'rays', wedge: 'ac2', rays: ['oc2', 'oa2'] },
    ],
    [180], { measure: 'mAC2', value: diff, family: 'angle', unit: 'deg' }, 'exact');
}

// ── Rays from one point: the angles made by joining neighbours ────────────────

export interface RaysFanInput {
  id: string;
  /** The angles between neighbouring rays, in order round. */
  gaps: [Q, Q, Q];
}

function buildRaysFanUnsafe(input: RaysFanInput): GeoScene | null {
  const [g1, g2, g3] = input.gaps;
  if (input.gaps.some((g) => cmp(g, q(12)) < 0)) return null;
  const ac = add(g1, g2);
  const bd = add(g2, g3);
  const ad = add(ac, g3);
  if (cmp(ad, q(170)) > 0) return null;
  const w = new Writer(false);
  for (const v of [g1, g2, g3, ac, bd, ad]) w.t(v);
  const O: Pt = [170, 138];
  const s0 = sub(QUARTER, div(ad, q(2)));
  const dirs = [s0, add(s0, g1), add(s0, ac), add(s0, ad)];
  const names = ['oa', 'ob', 'oc', 'od'];
  const items: StageItem[] = [
    ...names.map((n, k) => ray(n, O, 124, dirs[k])),
    wedge('wAD', O, dirs[0], ad, 100, 'u', 'mAD'),
    wedge('wBD', O, dirs[1], bd, 80, 'u', 'mBD'),
    wedge('wAC', O, dirs[0], ac, 60, 'u', 'mAC'),
    wedge('g1', O, dirs[0], g1, 36, 'a', 'm1'),
    wedge('g2', O, dirs[1], g2, 36, 'b', 'm2'),
    wedge('g3', O, dirs[2], g3, 36, 'c', 'm3'),
  ];
  const measures: Measure[] = [
    angle('m1', g1, 'g1'), angle('m2', g2, 'g2'), angle('m3', g3, 'g3'),
    angle('mAC', ac, 'wAC', { unknown: true, ask: '?' }),
    angle('mBD', bd, 'wBD', { unknown: true, ask: '?' }),
    angle('mAD', ad, 'wAD', { unknown: true, ask: '?' }),
  ];
  const stage = { w: W, h: H, map: IDENTITY, items, measures };
  const [s1, s2, s3] = [g1, g2, g3].map((v) => w.say(v));

  w.frame(0, {
    say: `Four rays from one point. Going round, the angles between neighbours are ${listSaid([s1, s2, s3].map((v) => v + '°'))}.`,
    stage: [{ op: 'show', ids: [...names, 'g1', 'g2', 'g3', 'm1', 'm2', 'm3'] }],
    ask: {
      prompt: 'Every angle needs two of the rays as its arms. How many angles can the rays make?',
      choices: ['3', '4', '6'],
      answer: 2,
      ifNot: 'With four rays there are six ways to pick the two arms: six angles.',
      replies: { 0: 'Good try! Those are only the angles between neighbours. Neighbours joined together make more.', 1: 'Good try! Count every pair of rays: six pairs, so six angles.' },
    },
  });

  const one = w.id('n'); const op1 = w.id('op'); const two = w.id('n'); const e1 = w.id('eq'); const r1 = w.id('r');
  const l1 = w.row('calc', [num(one, g1), op(op1, '+'), num(two, g2), op(e1, '='), num(r1, ac)]);
  w.frame(l1, { say: 'Now the angles made of two neighbours joined together. The first two:', show: [one, op1, two], from: { [one]: ['stage:m1'], [two]: ['stage:m2'] }, stage: [{ op: 'show', ids: ['wAC', 'mAC'] }, { op: 'light', ids: ['g1', 'g2'] }] });
  w.frame(l1, { say: `${s1} plus ${s2} is ${w.say(ac)}.`, show: [e1, r1], from: { [r1]: [] } });
  w.frame(l1, { say: `So that angle is ${w.deg(ac)}.`, stage: [{ op: 'reveal', measure: 'mAC', from: `L${l1}:${r1}` }] });

  const t1 = w.id('n'); const op2 = w.id('op'); const t2 = w.id('n'); const e2 = w.id('eq'); const r2 = w.id('r');
  const l2 = w.row('calc', [num(t1, g2), op(op2, '+'), num(t2, g3), op(e2, '='), num(r2, bd)]);
  w.frame(l2, { say: 'The next two:', show: [t1, op2, t2], from: { [t1]: ['stage:m2'], [t2]: ['stage:m3'] }, stage: [{ op: 'show', ids: ['wBD', 'mBD'] }, { op: 'light', ids: ['g2', 'g3'] }] });
  w.frame(l2, { say: `${s2} plus ${s3} is ${w.say(bd)}.`, show: [e2, r2], from: { [r2]: [] } });
  w.frame(l2, { say: `So that angle is ${w.deg(bd)}.`, stage: [{ op: 'reveal', measure: 'mBD', from: `L${l2}:${r2}` }] });

  const all = chain(w, [g1, g2, g3], '+', 'n');
  const e3 = w.id('eq'); const r3 = w.id('r');
  const l3 = w.row('calc', [...all.pieces, op(e3, '='), num(r3, ad)]);
  const from3: Record<string, string[]> = {};
  all.ids.forEach((tid, k) => { from3[tid] = ['stage:m' + (k + 1)]; });
  w.frame(l3, { say: 'One angle is left: the one made of all three parts, from the first ray to the last.', show: [...all.ids, ...all.ops], from: from3, stage: [{ op: 'show', ids: ['wAD', 'mAD'] }, { op: 'light', ids: ['g1', 'g2', 'g3'] }] });
  w.frame(l3, { say: `${listSaid([s1, s2, s3])} make ${w.say(ad)}.`, show: [e3, r3], from: { [r3]: [] } });
  w.frame(l3, { say: `So the biggest angle is ${w.deg(ad)}.`, stage: [{ op: 'reveal', measure: 'mAD', from: `L${l3}:${r3}` }], ring: true });

  const k1 = w.id('c'); const ko = w.id('op'); const k2 = w.id('c'); const ke = w.id('eq'); const kt = w.id('t');
  const l4 = w.row('check', [num(k1, ac), op(ko, '+'), num(k2, g3), op(ke, '='), num(kt, ad)]);
  w.frame(l4, { say: `Check: the ${w.say(ac)}° angle and the last ${s3}° part make the biggest angle too.`, show: [k1, ko, k2], from: { [k1]: ['stage:mAC'], [k2]: ['stage:m3'] }, stage: [{ op: 'light', ids: ['wAC', 'g3'] }] });
  w.frame(l4, { say: `${w.say(ac)} and ${s3} make ${w.say(ad)}. It matches.`, show: [ke, kt], from: { [kt]: ['stage:mAD'] }, tick: true });

  return scene(input.id, 'raysFan', 'Angles between rays', w, stage,
    [
      { kind: 'together', target: 'wAC', parts: ['g1', 'g2'] },
      { kind: 'together', target: 'wBD', parts: ['g2', 'g3'] },
      { kind: 'together', target: 'wAD', parts: ['g1', 'g2', 'g3'] },
      { kind: 'rays', wedge: 'g1', rays: ['oa', 'ob'] },
      { kind: 'rays', wedge: 'g2', rays: ['ob', 'oc'] },
      { kind: 'rays', wedge: 'g3', rays: ['oc', 'od'] },
    ],
    [], { measure: 'mAD', value: ad, family: 'angle', unit: 'deg' }, 'exact');
}

// ── The same angle taken from a quarter turn and from a half turn ─────────────

export interface SameTakenInput {
  id: string;
}

/** How the shared angle is drawn (any size gives the same gap; the lesson's first try). */
const SAME_TAKEN_Q = q(30);

function buildSameTakenUnsafe(input: SameTakenInput): GeoScene | null {
  const Q = SAME_TAKEN_Q;
  const P = sub(QUARTER, Q);
  const R = sub(HALF, Q);
  const gap = sub(R, P);
  const w = new Writer(false);
  for (const v of [gap]) w.t(v);
  const O: Pt = [170, 130];
  const items: StageItem[] = [
    { id: 'line', kind: 'seg', from: [16, 130], to: [324, 130] },
    { id: 'half', kind: 'meter', at: O, start: ZERO, total: HALF, r: 108, measure: 'tHalf' },
    { id: 'quarter', kind: 'meter', at: O, start: ZERO, total: QUARTER, r: 86, measure: 'tQuarter' },
    wedge('wGap', O, QUARTER, gap, 66, 'u', 'mGap'),
    wedge('wR', O, Q, R, 46, 'c', 'mR'),
    wedge('wP', O, Q, P, 30, 'b', 'mP'),
    wedge('wQ', O, ZERO, Q, 30, 'a', 'mQ', { arms: true }),
  ];
  const measures: Measure[] = [
    angle('mQ', Q, 'wQ', { unknown: true, ask: 'Q' }),
    angle('mP', P, 'wP', { unknown: true, ask: 'P' }),
    angle('mR', R, 'wR', { unknown: true, ask: 'R' }),
    angle('mGap', gap, 'wGap', { unknown: true, ask: '?' }),
    meterLabel('tHalf', HALF, 'half'),
    meterLabel('tQuarter', QUARTER, 'quarter'),
  ];
  const stage = { w: W, h: H, map: IDENTITY, items, measures };

  w.frame(0, {
    say: 'Angle Q, with P beside it: P and Q are complementary, so they make a square corner.',
    stage: [{ op: 'show', ids: ['line', 'wQ', 'wP', 'mQ', 'mP'] }, { op: 'sweep', meter: 'quarter' }],
  });
  w.frame(0, {
    say: 'Q and R are supplementary, so R goes from Q all the way along to the straight line.',
    stage: [{ op: 'show', ids: ['wR', 'mR'] }, { op: 'sweep', meter: 'half' }],
  });

  const a1 = w.id('t'); const o1 = w.id('op'); const b1 = w.id('t'); const e1 = w.id('eq'); const r1 = w.id('r');
  const l1 = w.row('calc', [num(a1, HALF), op(o1, '−'), num(b1, QUARTER), op(e1, '='), num(r1, gap)]);
  const c1 = ['180 − 90', '180 + 90', '180 ÷ 90'];
  w.frame(l1, {
    say: 'We do not know Q, and we do not need it. The same Q is taken from both, so the gap between R and P is the gap between the two turns.',
    show: [a1, o1, b1],
    from: { [a1]: ['stage:tHalf'], [b1]: ['stage:tQuarter'] },
    stage: [{ op: 'show', ids: ['wGap', 'mGap'] }, { op: 'light', ids: ['wGap'] }],
    ask: {
      prompt: 'Which sum gives how much bigger R is than P?',
      choices: c1,
      answer: 0,
      ifNot: `R reaches the straight line and P only the square corner: ${c1[0]}.`,
      replies: { 1: 'Good try! We want the gap between them, so we take away.', 2: 'Good try! How much bigger means a gap: take away, not share.' },
    },
  });
  w.frame(l1, { say: '180 take away 90 is 90.', show: [e1, r1], from: { [r1]: [] } });
  w.frame(l1, { say: 'So angle R is always 90° bigger than angle P, whatever Q is.', stage: [{ op: 'reveal', measure: 'mGap', from: `L${l1}:${r1}` }], ring: true });

  const k1 = w.id('c'); const ko = w.id('op'); const k2 = w.id('c'); const ke = w.id('eq'); const kt = w.id('t');
  const l2 = w.row('check', [num(k1, QUARTER), op(ko, '+'), num(k2, gap), op(ke, '='), num(kt, HALF)]);
  w.frame(l2, { say: 'Check: the square corner and the gap fill the straight line.', show: [k1, ko, k2], from: { [k1]: ['stage:tQuarter'], [k2]: ['stage:mGap'] }, stage: [{ op: 'fill', meter: 'half', wedges: ['wQ', 'wP', 'wGap'] }] });
  w.frame(l2, { say: '90 and 90 make 180 exactly.', show: [ke, kt], from: { [kt]: ['stage:tHalf'] }, tick: true });

  return scene(input.id, 'sameTaken', 'The same angle taken from both', w, stage,
    [
      { kind: 'sum', meter: 'quarter', wedges: ['wQ', 'wP'] },
      { kind: 'sum', meter: 'half', wedges: ['wQ', 'wP', 'wGap'] },
      { kind: 'together', target: 'wR', parts: ['wP', 'wGap'] },
    ],
    [], { measure: 'mGap', value: gap, family: 'angle', unit: 'deg' }, 'exact');
}

// ── Pairs of angles laid on a protractor ──────────────────────────────────────

export interface PairsInput {
  id: string;
  /** What a fitting pair makes: 90 (complementary) or 180 (supplementary). */
  total: 90 | 180;
  /** The pairs, in the lesson's order, up to and including the one that decides. */
  pairs: Array<[Q, Q]>;
}

function buildPairsUnsafe(input: PairsInput): GeoScene | null {
  const T = q(input.total);
  const n = input.pairs.length;
  if (n < 1 || n > 3) return null;
  const sums = input.pairs.map(([a, b]) => add(a, b));
  if (input.pairs.some(([a, b]) => !positive(a) || !positive(b) || cmp(a, q(8)) < 0 || cmp(b, q(8)) < 0) || sums.some((s) => cmp(s, HALF) > 0)) return null;
  const last = n - 1;
  const fits = eq(sums[last], T);
  // The deciding pair is the first that fits (looking for a pair that fits), or one that does
  // not (looking for the odd one out, the first pair tried); the others before it do not fit.
  if (fits ? sums.slice(0, last).some((s) => eq(s, T)) : n !== 1) return null;
  const w = new Writer(false);
  for (const [a, b] of input.pairs) { w.t(a); w.t(b); }
  for (const s of sums) w.t(s);
  const xs = n === 1 ? [170] : n === 2 ? [100, 240] : [62, 170, 278];
  const r = n === 1 ? 64 : 34;
  const y = n === 1 ? 128 : 112;
  const items: StageItem[] = [];
  const measures: Measure[] = [];
  const claims: GeoScene['claims'] = [];
  input.pairs.forEach(([a, b], i) => {
    const O: Pt = [xs[i], y];
    items.push({ id: 'meter' + i, kind: 'meter', at: O, start: ZERO, total: T, r: r + 12, measure: 'total' + i });
    if (i === last) items.push(wedge('t' + i, O, ZERO, sums[i], r, 'u', 'mt' + i));
    items.push(wedge('a' + i, O, ZERO, a, r - 10, 'a', 'ma' + i, { arms: true }));
    items.push(wedge('b' + i, O, a, b, r - 10, 'b', 'mb' + i, { arms: true }));
    measures.push(angle('ma' + i, a, 'a' + i), angle('mb' + i, b, 'b' + i), meterLabel('total' + i, T, 'meter' + i));
    if (i === last) measures.push(angle('mt' + i, sums[i], 't' + i, { unknown: true, ask: '?' }));
    claims.push({ kind: 'sideBySide', meter: 'meter' + i, wedges: ['a' + i, 'b' + i] });
  });
  claims.push({ kind: 'together', target: 't' + last, parts: ['a' + last, 'b' + last] });
  if (fits) claims.push({ kind: 'sum', meter: 'meter' + last, wedges: ['a' + last, 'b' + last] });
  const stage = { w: W, h: H, map: IDENTITY, items, measures };
  const word = input.total === 90 ? 'complementary' : 'supplementary';
  const turn = input.total === 90 ? 'a square corner' : 'a straight line';

  w.frame(0, {
    say: `${word[0].toUpperCase() + word.slice(1)} angles fill ${turn} exactly. Lay each pair side by side on the protractor and see.`,
    stage: [{ op: 'show', ids: input.pairs.flatMap((_, i) => ['meter' + i, 'total' + i]) }],
  });

  input.pairs.forEach(([a, b], i) => {
    const x1 = w.id('n'); const o1 = w.id('op'); const x2 = w.id('n'); const e1 = w.id('eq'); const r1 = w.id('r');
    const ln = w.row('calc', [num(x1, a), op(o1, '+'), num(x2, b), op(e1, '='), num(r1, sums[i])]);
    const as = w.say(a); const bs = w.say(b); const ss = w.say(sums[i]);
    const shows = ['a' + i, 'b' + i, 'ma' + i, 'mb' + i, ...(i === last ? ['t' + i, 'mt' + i] : [])];
    w.frame(ln, { say: `Next pair: ${as}° and ${bs}°, side by side.`, show: [x1, o1, x2], from: { [x1]: ['stage:ma' + i], [x2]: ['stage:mb' + i] }, stage: [{ op: 'show', ids: shows }, { op: 'light', ids: ['a' + i, 'b' + i] }] });
    if (i < last) {
      const over = cmp(sums[i], T) > 0;
      w.frame(ln, { say: `${as} plus ${bs} is ${ss}. ${over ? `That goes past ${turn}` : `That does not reach ${turn}`}, so this pair is not ${word}.`, show: [e1, r1], from: { [r1]: [] } });
    } else {
      w.frame(ln, { say: `${as} plus ${bs} is ${ss}.`, show: [e1, r1], from: { [r1]: [] } });
      w.frame(ln, {
        say: fits ? `Exactly ${ss}°: this pair fills ${turn}. It is ${word}.` : `Only ${ss}°: this pair does not fill ${turn}, so it is not ${word}.`,
        stage: [{ op: 'reveal', measure: 'mt' + i, from: `L${ln}:${r1}` }],
        ring: true,
      });
    }
  });
  const [a, b] = input.pairs[last];
  const k1 = w.id('c'); const ko = w.id('op'); const k2 = w.id('c'); const ke = w.id('eq'); const kt = w.id('t');
  const l = w.row('check', [num(k1, sums[last]), op(ko, '−'), num(k2, b), op(ke, '='), num(kt, a)]);
  w.frame(l, {
    say: 'Check: take the second angle back off the pair.',
    show: [k1, ko, k2],
    from: { [k1]: ['stage:mt' + last], [k2]: ['stage:mb' + last] },
    stage: fits ? [{ op: 'fill', meter: 'meter' + last, wedges: ['a' + last, 'b' + last] }] : [{ op: 'light', ids: ['a' + last] }],
  });
  w.frame(l, { say: `${w.say(sums[last])} take away ${w.say(b)} is ${w.say(a)}, the first angle. It matches.`, show: [ke, kt], from: { [kt]: ['stage:ma' + last] }, tick: true });

  return scene(input.id, 'pairs', fits ? 'The pair that fits' : 'The pair that does not fit', w, stage,
    claims, [], { measure: 'mt' + last, value: sums[last], family: 'angle', unit: 'deg' }, 'exact');
}

export const buildSuppPart = safe(buildSuppPartUnsafe);
export const buildParallel = safe(buildParallelUnsafe);
export const buildSpokes = safe(buildSpokesUnsafe);
export const buildSuppComp = safe(buildSuppCompUnsafe);
export const buildHalves = safe(buildHalvesUnsafe);
export const buildShareArm = safe(buildShareArmUnsafe);
export const buildRaysFan = safe(buildRaysFanUnsafe);
export const buildSameTaken = safe(buildSameTakenUnsafe);
export const buildPairs = safe(buildPairsUnsafe);
