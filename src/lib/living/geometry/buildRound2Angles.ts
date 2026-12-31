/**
 * Round 2 generators for angles (design: design/living-maths/boards/triangles-angles-round2.md).
 * Deterministic: no model, no randomness. Each returns null for anything it cannot teach truthfully,
 * and every scene is checked again by ./checks.ts (with ./claimsRound2.ts) before a child sees it.
 *
 *   halfNext       an angle on a straight line, and the angle next to it cut in half by a third line
 *   turnRest       two lines crossing: the other three angles together are the rest of the full turn
 *   crossingThree  two lines crossing, three of the four angles together given: the one left out,
 *                  the one opposite it, then the two next door
 */

import { cmp, div, eq, q, sub, toNumber, ZERO, type Q } from '../build/rational';
import { H, IDENTITY, W, Writer, chain, listSaid, meterAsk, num, op, round3, scene } from './build';
import type { GeoAsk, GeoScene, Measure, Pt, StageItem } from './types';

/** The turn that asks how much all the angles round a point make. */
function fullTurnAsk(): GeoAsk {
  return {
    prompt: 'How much do all the angles round the point make together?',
    choices: ['90°', '180°', '360°'],
    answer: 2,
    ifNot: 'All the way round a point is a full turn, 360°.',
    replies: {
      0: 'Good try! 90° is a square corner, a quarter turn. All the way round the point is a full turn, 360°.',
      1: 'Good try! 180° is one straight line, a half turn. All the way round the point is a full turn, 360°.',
    },
    miss: { 0: { kind: 'meter', total: 90 }, 1: { kind: 'meter', total: 180 } },
  };
}

// ── The angle next door on a straight line, cut in half ───────────────────────

export interface HalfNextInput {
  id: string;
  known: { value: Q; fraction: boolean };
}

function buildHalfNextUnsafe(input: HalfNextInput): GeoScene | null {
  const T = q(180);
  const k = input.known.value;
  if (cmp(k, ZERO) <= 0 || cmp(k, T) >= 0) return null;
  const n = sub(T, k);
  const h = div(n, q(2));
  const w = new Writer(input.known.fraction);
  for (const v of [k, n, h]) w.t(v);
  const O: Pt = [170, 130];
  const hd = (toNumber(h) * Math.PI) / 180;
  const items: StageItem[] = [
    { id: 'line', kind: 'seg', from: [20, 130], to: [320, 130] },
    { id: 'wN', kind: 'wedge', at: O, start: ZERO, sweep: n, r: 58, tone: 'b', measure: 'pn' },
    { id: 'wK', kind: 'wedge', at: O, start: n, sweep: k, r: 38, tone: 'a', measure: 'pk', arms: true },
    { id: 'h1', kind: 'wedge', at: O, start: ZERO, sweep: h, r: 40, tone: 'u', measure: 'm1' },
    { id: 'h2', kind: 'wedge', at: O, start: h, sweep: h, r: 40, tone: 'u', measure: 'm2' },
    { id: 'cut', kind: 'seg', from: O, to: [round3(O[0] + 104 * Math.cos(hd)), round3(O[1] - 104 * Math.sin(hd))] },
    { id: 'meter', kind: 'meter', at: O, start: ZERO, total: T, r: 106, measure: 'total' },
  ];
  const measures: Measure[] = [
    { id: 'pk', value: k, family: 'angle', unit: 'deg', on: { item: 'wK', wedge: true } },
    { id: 'pn', value: n, family: 'angle', unit: 'deg', hidden: true, on: { item: 'wN', wedge: true } },
    { id: 'm1', value: h, family: 'angle', unit: 'deg', unknown: true, ask: '?', on: { item: 'h1', wedge: true } },
    { id: 'm2', value: h, family: 'angle', unit: 'deg', unknown: true, ask: '?', on: { item: 'h2', wedge: true } },
    { id: 'total', value: T, family: 'angle', unit: 'deg', on: { item: 'meter', meter: true } },
  ];
  const stage = { w: W, h: H, map: IDENTITY, items, measures };
  const ks = w.say(k); const ns = w.say(n); const hs = w.say(h);

  w.frame(0, {
    say: `Here is ${w.deg(k)} on a straight line. A third line cuts the angle next to it into two equal parts. Each part is our mystery.`,
    stage: [{ op: 'show', ids: ['line', 'wN', 'wK', 'h1', 'h2', 'cut', 'pk', 'm1', 'm2'] }],
  });
  w.frame(0, {
    say: 'A straight line is a half turn. Watch the arm turn: 180°.',
    stage: [{ op: 'sweep', meter: 'meter' }],
    ask: meterAsk(180, 'How much do the angles on a straight line make together?', 'Turning from one end of a straight line to the other is a half turn, 180°.'),
  });

  const t1 = w.id('t'); const o1 = w.id('op'); const k1 = w.id('k'); const e1 = w.id('eq'); const r1 = w.id('r');
  const l1 = w.row('calc', [num(t1, T), op(o1, '−'), num(k1, k), op(e1, '='), num(r1, n)]);
  w.frame(l1, { say: `First the angle next door: take the ${ks}° away from 180°.`, show: [t1, o1, k1], from: { [t1]: ['stage:total'], [k1]: ['stage:pk'] }, stage: [{ op: 'light', ids: ['total', 'pk'] }] });
  w.frame(l1, { say: `180 take away ${ks} is ${ns}.`, show: [e1, r1], from: { [r1]: [] } });
  w.frame(l1, { say: `So the angle next door is ${w.deg(n)}.`, stage: [{ op: 'reveal', measure: 'pn', from: `L${l1}:${r1}` }, { op: 'light', ids: ['pn'] }] });

  const n2 = w.id('n'); const o2 = w.id('op'); const d2 = w.id('n'); const e2 = w.id('eq'); const r2 = w.id('r');
  const l2 = w.row('calc', [num(n2, n), op(o2, '÷'), num(d2, q(2)), op(e2, '='), num(r2, h)]);
  const nt = w.t(n);
  const choices = [`${nt} ÷ 2`, `${nt} × 2`, `${w.t(k)} ÷ 2`];
  w.frame(l2, {
    say: `The third line cuts the ${ns}° into two equal parts.`,
    show: [n2, o2, d2],
    from: { [n2]: [`L${l1}:${r1}`], [d2]: ['rule'] },
    stage: [{ op: 'light', ids: ['m1', 'm2'] }],
    ask: {
      prompt: 'How big is each part?',
      choices,
      answer: 0,
      ifNot: `Two equal parts share the ${nt}°, so each one is half of it: ${choices[0]}.`,
      replies: {
        1: 'Good try! Each part is smaller than the angle it was cut from. We halve.',
        2: `Good try! The third line cuts the angle next door, not the ${w.t(k)}°.`,
      },
    },
  });
  w.frame(l2, { say: `${ns} divided by 2 is ${hs}.`, show: [e2, r2], from: { [r2]: [] } });
  w.frame(l2, {
    say: `So each part is ${w.deg(h)}.`,
    stage: [{ op: 'reveal', measure: 'm1', from: `L${l2}:${r2}` }, { op: 'reveal', measure: 'm2', from: `L${l2}:${r2}` }],
    ring: true,
  });

  const vals = [h, h, k];
  const all = chain(w, vals, '+', 'c');
  const e3 = w.id('eq'); const t3 = w.id('t');
  const l3 = w.row('check', [...all.pieces, op(e3, '='), num(t3, T)]);
  w.frame(l3, {
    say: 'Check: lay the two parts and the angle we knew on the protractor.',
    show: [...all.ids, ...all.ops],
    from: { [all.ids[0]]: ['stage:m1'], [all.ids[1]]: ['stage:m2'], [all.ids[2]]: ['stage:pk'] },
    stage: [{ op: 'fill', meter: 'meter', wedges: ['h1', 'h2', 'wK'] }],
  });
  w.frame(l3, { say: `${listSaid(vals.map((v) => w.say(v)))} make 180. They fill the straight line exactly.`, show: [e3, t3], from: { [t3]: ['stage:total'] }, tick: true });

  return scene(input.id, 'halfNext', 'Half of the angle next door', w, stage,
    [{ kind: 'sum', meter: 'meter', wedges: ['wK', 'h1', 'h2'] }, { kind: 'together', target: 'wN', parts: ['h1', 'h2'], equal: true }],
    [180, 2], { measure: 'm1', value: h, family: 'angle', unit: 'deg' }, 'exact');
}

export function buildHalfNext(input: HalfNextInput): GeoScene | null {
  try { return buildHalfNextUnsafe(input); } catch { return null; }
}

// ── Two lines crossing: the rest of the full turn ─────────────────────────────

export interface TurnRestInput {
  id: string;
  known: { value: Q; fraction: boolean };
}

const CROSS_AT: Pt = [170, 76];

/** Two straight lines through the crossing point: one level, one at `angle` degrees. */
function crossingLines(angle: Q): StageItem[] {
  const O = CROSS_AT;
  const R = 70;
  const a = (toNumber(angle) * Math.PI) / 180;
  const dx = round3(R * Math.cos(a));
  const dy = round3(R * Math.sin(a));
  return [
    { id: 'lineA', kind: 'seg', from: [O[0] - 120, O[1]], to: [O[0] + 120, O[1]] },
    { id: 'lineB', kind: 'seg', from: [round3(O[0] - dx), round3(O[1] + dy)], to: [round3(O[0] + dx), round3(O[1] - dy)] },
  ];
}

function buildTurnRestUnsafe(input: TurnRestInput): GeoScene | null {
  const T = q(360);
  const k = input.known.value;
  if (cmp(k, ZERO) <= 0 || cmp(k, q(180)) >= 0 || eq(k, q(90))) return null;
  const rest = sub(T, k);
  const w = new Writer(input.known.fraction);
  for (const v of [k, rest]) w.t(v);
  const O = CROSS_AT;
  const items: StageItem[] = [
    ...crossingLines(k),
    { id: 'wK', kind: 'wedge', at: O, start: ZERO, sweep: k, r: 26, tone: 'a', measure: 'pk' },
    { id: 'wR', kind: 'wedge', at: O, start: k, sweep: rest, r: 32, tone: 'u', measure: 'pr' },
    { id: 'meter', kind: 'meter', at: O, start: ZERO, total: T, r: 44, measure: 'total' },
  ];
  const measures: Measure[] = [
    { id: 'pk', value: k, family: 'angle', unit: 'deg', on: { item: 'wK', wedge: true } },
    { id: 'pr', value: rest, family: 'angle', unit: 'deg', unknown: true, ask: '?', on: { item: 'wR', wedge: true } },
    { id: 'total', value: T, family: 'angle', unit: 'deg', on: { item: 'meter', meter: true } },
  ];
  const stage = { w: W, h: H, map: IDENTITY, items, measures };
  const ks = w.say(k); const rs = w.say(rest);

  w.frame(0, {
    say: `Two straight lines cross. One of the four angles is ${w.deg(k)}. The other three together are our mystery.`,
    stage: [{ op: 'show', ids: ['lineA', 'lineB', 'wK', 'wR', 'pk', 'pr'] }, { op: 'light', ids: ['pr'] }],
  });
  w.frame(0, { say: 'All the way round the crossing point is a full turn. Watch the arm turn: 360°.', stage: [{ op: 'sweep', meter: 'meter' }], ask: fullTurnAsk() });

  const t1 = w.id('t'); const o1 = w.id('op'); const k1 = w.id('k'); const e1 = w.id('eq'); const r1 = w.id('r');
  const l1 = w.row('calc', [num(t1, T), op(o1, '−'), num(k1, k), op(e1, '='), num(r1, rest)]);
  w.frame(l1, { say: `Take the ${ks}° we know away from the whole 360°.`, show: [t1, o1, k1], from: { [t1]: ['stage:total'], [k1]: ['stage:pk'] }, stage: [{ op: 'light', ids: ['total', 'pk'] }] });
  w.frame(l1, { say: `360 take away ${ks} is ${rs}.`, show: [e1, r1], from: { [r1]: [] } });
  w.frame(l1, { say: `So the other three angles together make ${w.deg(rest)}.`, stage: [{ op: 'reveal', measure: 'pr', from: `L${l1}:${r1}` }], ring: true });

  const c1 = w.id('c'); const co = w.id('op'); const c2 = w.id('c'); const ce = w.id('eq'); const ct = w.id('t');
  const l2 = w.row('check', [num(c1, rest), op(co, '+'), num(c2, k), op(ce, '='), num(ct, T)]);
  w.frame(l2, { say: 'Check: the three together and the one we knew go all the way round.', show: [c1, co, c2], from: { [c1]: ['stage:pr'], [c2]: ['stage:pk'] }, stage: [{ op: 'fill', meter: 'meter', wedges: ['wK', 'wR'] }] });
  w.frame(l2, { say: `${rs} and ${ks} make 360, a full turn exactly.`, show: [ce, ct], from: { [ct]: ['stage:total'] }, tick: true });

  return scene(input.id, 'turnRest', 'The rest of a full turn', w, stage,
    [{ kind: 'sum', meter: 'meter', wedges: ['wK', 'wR'] }, { kind: 'between', wedge: 'wK', lines: ['lineA', 'lineB'] }],
    [360], { measure: 'pr', value: rest, family: 'angle', unit: 'deg' }, 'exact');
}

export function buildTurnRest(input: TurnRestInput): GeoScene | null {
  try { return buildTurnRestUnsafe(input); } catch { return null; }
}

// ── Two lines crossing, from three of the four angles together ────────────────

export interface CrossingThreeInput {
  id: string;
  /** Three of the four angles added up. */
  three: Q;
}

function buildCrossingThreeUnsafe(input: CrossingThreeInput): GeoScene | null {
  const T = q(360);
  const S = q(180);
  const left = sub(T, input.three);
  if (cmp(left, ZERO) <= 0 || cmp(left, S) >= 0 || eq(left, q(90))) return null;
  const next = sub(S, left);
  const w = new Writer(false);
  for (const v of [input.three, left, next]) w.t(v);
  const O = CROSS_AT;
  const values = [left, next, left, next];
  const starts = [ZERO, left, S, sub(T, next)];
  const items: StageItem[] = [
    ...crossingLines(left),
    { id: 'wT', kind: 'wedge', at: O, start: left, sweep: input.three, r: 44, tone: 'c', measure: 'pt' },
  ];
  const ids = ['w0', 'w1', 'w2', 'w3'];
  values.forEach((v, i) => items.push({ id: ids[i], kind: 'wedge', at: O, start: starts[i], sweep: v, r: i === 0 ? 30 : 26, tone: i === 0 ? 'b' : i === 1 ? 'u' : 'a', measure: 'p' + i }));
  items.push({ id: 'meter', kind: 'meter', at: O, start: ZERO, total: T, r: 50, measure: 'total' });
  const measures: Measure[] = [
    { id: 'pt', value: input.three, family: 'angle', unit: 'deg', on: { item: 'wT', wedge: true } },
    { id: 'p0', value: left, family: 'angle', unit: 'deg', unknown: true, ask: '?', on: { item: 'w0', wedge: true } },
    { id: 'p1', value: next, family: 'angle', unit: 'deg', unknown: true, ask: '?', on: { item: 'w1', wedge: true } },
    { id: 'p2', value: left, family: 'angle', unit: 'deg', hidden: true, on: { item: 'w2', wedge: true } },
    { id: 'p3', value: next, family: 'angle', unit: 'deg', hidden: true, on: { item: 'w3', wedge: true } },
    { id: 'total', value: T, family: 'angle', unit: 'deg', on: { item: 'meter', meter: true } },
  ];
  const stage = { w: W, h: H, map: IDENTITY, items, measures };
  const ts = w.say(input.three); const ls = w.say(left); const ns = w.say(next);

  w.frame(0, {
    say: `Two straight lines cross, making four angles. Three of them together make ${w.deg(input.three)}. The one left out is our first mystery.`,
    stage: [{ op: 'show', ids: ['lineA', 'lineB', 'wT', ...ids, 'pt', 'p0', 'p1'] }, { op: 'light', ids: ['pt'] }],
  });
  w.frame(0, { say: 'All the way round the crossing point is a full turn. Watch the arm turn: 360°.', stage: [{ op: 'sweep', meter: 'meter' }], ask: fullTurnAsk() });

  const t1 = w.id('t'); const o1 = w.id('op'); const k1 = w.id('k'); const e1 = w.id('eq'); const r1 = w.id('r');
  const l1 = w.row('calc', [num(t1, T), op(o1, '−'), num(k1, input.three), op(e1, '='), num(r1, left)]);
  w.frame(l1, { say: `Take the three angles, ${ts}°, away from the whole 360°.`, show: [t1, o1, k1], from: { [t1]: ['stage:total'], [k1]: ['stage:pt'] }, stage: [{ op: 'light', ids: ['total', 'pt'] }] });
  w.frame(l1, { say: `360 take away ${ts} is ${ls}.`, show: [e1, r1], from: { [r1]: [] } });
  w.frame(l1, { say: `So the angle left out is ${w.deg(left)}.`, stage: [{ op: 'reveal', measure: 'p0', from: `L${l1}:${r1}` }] });
  w.frame(l1, { say: `Opposite angles are equal, so the angle straight across is ${w.deg(left)} too.`, stage: [{ op: 'reveal', measure: 'p2', from: `L${l1}:${r1}` }, { op: 'light', ids: ['p0', 'p2'] }] });

  const s2 = w.id('t'); const o2 = w.id('op'); const k2 = w.id('k'); const e2 = w.id('eq'); const r2 = w.id('r');
  const l2 = w.row('calc', [num(s2, S), op(o2, '−'), num(k2, left), op(e2, '='), num(r2, next)]);
  const lt = w.t(left);
  const choices = [`180 − ${lt}`, `360 − ${lt}`, `${lt} ÷ 2`];
  w.frame(l2, {
    say: `The angle next door shares a straight line with the ${ls}°, and a straight line is 180°.`,
    show: [s2, o2, k2],
    from: { [s2]: ['rule'], [k2]: ['stage:p0'] },
    stage: [{ op: 'light', ids: ['p0', 'p1'] }],
    ask: {
      prompt: 'Which sum finds the angle next door?',
      choices,
      answer: 0,
      ifNot: `Next-door angles share one straight line, so they make 180°: ${choices[0]}.`,
      replies: { 1: 'Good try! 360° is the full turn. Two next-door angles share just one straight line, 180°.', 2: 'Good try! Next-door angles are not halves of each other. Together they make a straight line.' },
    },
  });
  w.frame(l2, { say: `180 take away ${ls} is ${ns}.`, show: [e2, r2], from: { [r2]: [] } });
  w.frame(l2, {
    say: `So the two angles next door are ${w.deg(next)} each.`,
    stage: [{ op: 'reveal', measure: 'p1', from: `L${l2}:${r2}` }, { op: 'reveal', measure: 'p3', from: `L${l2}:${r2}` }],
    ring: true,
  });

  const all = chain(w, values, '+', 'c');
  const e3 = w.id('eq'); const t3 = w.id('t');
  const l3 = w.row('check', [...all.pieces, op(e3, '='), num(t3, T)]);
  const from: Record<string, string[]> = {};
  all.ids.forEach((tid, i) => { from[tid] = ['stage:p' + i]; });
  w.frame(l3, { say: 'Check: all four angles go round the point.', show: [...all.ids, ...all.ops], from, stage: [{ op: 'fill', meter: 'meter', wedges: ids }] });
  w.frame(l3, { say: `${listSaid(values.map((v) => w.say(v)))} make 360, a full turn exactly.`, show: [e3, t3], from: { [t3]: ['stage:total'] }, tick: true });

  return scene(input.id, 'crossingThree', 'Two lines crossing', w, stage,
    [
      { kind: 'crossing', meter: 'meter', lines: ['lineA', 'lineB'], wedges: ['w0', 'w1', 'w2', 'w3'] },
      { kind: 'sum', meter: 'meter', wedges: ids },
      { kind: 'together', target: 'wT', parts: ['w1', 'w2', 'w3'] },
    ],
    [180], { measure: 'p1', value: next, family: 'angle', unit: 'deg' }, 'exact');
}

export function buildCrossingThree(input: CrossingThreeInput): GeoScene | null {
  try { return buildCrossingThreeUnsafe(input); } catch { return null; }
}
