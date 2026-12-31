/**
 * More generators for the geometry board, for questions the first five scene kinds
 * (./build.ts) do not reach. Deterministic: no model, no randomness. Every generator returns
 * null for anything it cannot teach truthfully, and every scene is checked again by
 * ./checks.ts (with the claims in ./claimsMore.ts) before a child sees it.
 *
 *   isoBase      the two equal angles of an isosceles triangle: take the top angle from 180, halve
 *   angleParts   angles on a line or in a right angle that are 1 part and k parts (or equal)
 *   crossing     two lines crossing: next door makes 180, opposite is equal
 *   triPerimeter the walk round a triangle: add its three sides
 *   sideBack     a side from the perimeter: share it equally, or take away the sides we know
 *
 * The scenes of ./build.ts are not touched: these are new kinds, used only when the first
 * five cannot serve a question.
 */

import { add, cmp, div, eq, mul, q, sub, toNumber, ZERO, type Q } from '../build/rational';
import { IDENTITY, H, W, Writer, chain, dist, listSaid, meterAsk, num, op, round3, scene } from './build';
import { exactCoord, unitSaid } from './numbers';
import type { Claim, GeoAsk, GeoScene, Measure, Pt, StageItem, Unit } from './types';

// ── Isosceles: the two equal angles ───────────────────────────────────────────

export interface IsoInput {
  id: string;
  /** The angle between the two equal sides. */
  apex: { value: Q; fraction: boolean };
}

/** Where the triangle of an angle scene is drawn, and where its corners are torn off to. */
export const TRI_ANGLE_BOX = { x: 16, y: 12, w: 170, h: 122 };
export const TEAR_AT: Pt = [262, 128];

/** A triangle drawn with these true angles (a top, b bottom left, c bottom right), in the box. */
export function triangleWithAngles(vals: Q[], box: { x: number; y: number; w: number; h: number }): Pt[] {
  const [alpha, beta, gamma] = vals.map(toNumber);
  const rad = Math.PI / 180;
  const ab = Math.sin(gamma * rad) / Math.sin(alpha * rad);
  const A0: Pt = [ab * Math.cos(beta * rad), ab * Math.sin(beta * rad)];
  const xs = [A0[0], 0, 1];
  const ys = [A0[1], 0, 0];
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const maxY = Math.max(...ys);
  const s = Math.min(box.w / (maxX - minX), box.h / maxY);
  const ox = box.x + (box.w - (maxX - minX) * s) / 2 - minX * s;
  const base = box.y + box.h;
  const P = (p: Pt): Pt => [round3(ox + p[0] * s), round3(base - p[1] * s)];
  return [P(A0), P([0, 0]), P([1, 0])];
}

function buildIsoBaseUnsafe(input: IsoInput): GeoScene | null {
  const T = q(180);
  const a = input.apex.value;
  if (cmp(a, ZERO) <= 0 || cmp(a, T) >= 0) return null;
  const left = sub(T, a);
  const base = div(left, q(2));
  const w = new Writer(input.apex.fraction);
  for (const v of [a, left, base]) w.t(v);
  const vals = [a, base, base];
  const [A, B, C] = triangleWithAngles(vals, TRI_ANGLE_BOX);
  const shortest = Math.min(dist(A, B), dist(B, C), dist(C, A));
  const r = Math.max(12, Math.min(22, shortest * 0.28));
  const O = TEAR_AT;
  const items: StageItem[] = [
    { id: 'tri', kind: 'poly', pts: [A, B, C], role: 'figure', ticks: [0, 2] },
    { id: 'wA', kind: 'wedge', at: A, start: add(T, base), sweep: a, r, tone: 'a', measure: 'a', to: { at: O, start: base, r: 44 } },
    { id: 'wB', kind: 'wedge', at: B, start: ZERO, sweep: base, r, tone: 'u', measure: 'b', to: { at: O, start: sub(T, base), r: 44 } },
    { id: 'wC', kind: 'wedge', at: C, start: sub(T, base), sweep: base, r, tone: 'u', measure: 'c', to: { at: O, start: ZERO, r: 44 } },
    { id: 'line', kind: 'seg', from: [196, 128], to: [330, 128] },
    { id: 'meter', kind: 'meter', at: O, start: ZERO, total: T, r: 60, measure: 'total' },
  ];
  const measures: Measure[] = [
    { id: 'a', value: a, family: 'angle', unit: 'deg', on: { item: 'tri', corner: 0 } },
    { id: 'b', value: base, family: 'angle', unit: 'deg', unknown: true, ask: '?', on: { item: 'tri', corner: 1 } },
    { id: 'c', value: base, family: 'angle', unit: 'deg', unknown: true, ask: '?', on: { item: 'tri', corner: 2 } },
    { id: 'total', value: T, family: 'angle', unit: 'deg', on: { item: 'meter', meter: true } },
  ];
  const stage = { w: W, h: H, map: IDENTITY, items, measures };
  const as = w.say(a);

  w.frame(0, {
    say: `Here is our triangle. The two marked sides are equal, so the two angles at the bottom are equal too. The top angle is ${w.deg(a)}.`,
    stage: [{ op: 'show', ids: ['tri', 'wA', 'wB', 'wC', 'a', 'b', 'c'] }],
  });
  w.frame(0, {
    say: 'Tear off the three corners and lay them side by side. They make a straight line, 180°.',
    stage: [{ op: 'show', ids: ['line'] }, { op: 'tear', ids: ['wA', 'wB', 'wC'] }, { op: 'sweep', meter: 'meter' }],
    ask: meterAsk(180, 'If we tear off the three corners and put them together, how much do they make?',
      'The three corners always make a straight line, and a straight line is a half turn, 180°.'),
  });

  const t1 = w.id('t');
  const o1 = w.id('op');
  const k1 = w.id('k');
  const e1 = w.id('eq');
  const r1 = w.id('r');
  const l1 = w.row('calc', [num(t1, T), op(o1, '−'), num(k1, a), op(e1, '='), num(r1, left)]);
  w.frame(l1, {
    say: `Take the ${as}° at the top away from the whole 180°.`,
    show: [t1, o1, k1],
    from: { [t1]: ['stage:total'], [k1]: ['stage:a'] },
    stage: [{ op: 'light', ids: ['total', 'a'] }],
  });
  w.frame(l1, {
    say: `180 take away ${as} is ${w.say(left)}. That is the two bottom angles together.`,
    show: [e1, r1],
    from: { [r1]: [] },
    stage: [{ op: 'light', ids: ['b', 'c'] }],
  });

  const n2 = w.id('n');
  const o2 = w.id('op');
  const d2 = w.id('n');
  const e2 = w.id('eq');
  const r2 = w.id('r');
  const l2 = w.row('calc', [num(n2, left), op(o2, '÷'), num(d2, q(2)), op(e2, '='), num(r2, base)]);
  const lt = w.t(left);
  const choices = [`${lt} ÷ 2`, lt, `${lt} × 2`];
  w.frame(l2, {
    say: `The two bottom angles are equal, so they share ${w.say(left)} equally.`,
    show: [n2, o2, d2],
    from: { [n2]: [`L${l1}:${r1}`], [d2]: ['rule'] },
    stage: [{ op: 'light', ids: ['b', 'c'] }],
    ask: {
      prompt: 'How big is each bottom angle?',
      choices,
      answer: 0,
      ifNot: `Two equal angles share ${lt} between them, so each one is half of it: ${choices[0]}.`,
      replies: {
        1: `Good try! ${lt} is both bottom angles together. Each one is only half of it.`,
        2: 'Good try! Each angle is smaller than the two together, not bigger. We halve.',
      },
    },
  });
  w.frame(l2, { say: `${w.say(left)} divided by 2 is ${w.say(base)}.`, show: [e2, r2], from: { [r2]: [] } });
  w.frame(l2, {
    say: `So each bottom angle is ${w.deg(base)}.`,
    stage: [{ op: 'reveal', measure: 'b', from: `L${l2}:${r2}` }, { op: 'reveal', measure: 'c', from: `L${l2}:${r2}` }],
    ring: true,
  });

  const all = chain(w, vals, '+', 'c');
  const e3 = w.id('eq');
  const t3 = w.id('t');
  const l3 = w.row('check', [...all.pieces, op(e3, '='), num(t3, T)]);
  w.frame(l3, {
    say: 'Check: the three corners fill the straight line.',
    show: [...all.ids, ...all.ops],
    from: { [all.ids[0]]: ['stage:a'], [all.ids[1]]: ['stage:b'], [all.ids[2]]: ['stage:c'] },
    stage: [{ op: 'fill', meter: 'meter', wedges: ['wA', 'wB', 'wC'] }],
  });
  w.frame(l3, {
    say: `${listSaid(vals.map((v) => w.say(v)))} make 180 exactly.`,
    show: [e3, t3],
    from: { [t3]: ['stage:total'] },
    tick: true,
  });

  return scene(input.id, 'isoBase', 'The equal angles of an isosceles triangle', w, stage,
    [
      { kind: 'angles', poly: 'tri', corners: ['a', 'b', 'c'] },
      { kind: 'sum', meter: 'meter', wedges: ['wA', 'wB', 'wC'], torn: true },
      { kind: 'twins', poly: 'tri', edges: [0, 2], corners: ['b', 'c'] },
    ],
    [180, 2], { measure: 'b', value: base, family: 'angle', unit: 'deg' }, 'exact');
}

// ── Angles that are equal parts of a straight line or a right angle ───────────

export interface PartsInput {
  id: string;
  total: 90 | 180;
  /** How many equal parts each angle is, from the left end round: [1, 3] for "small" and "3 times as big". */
  parts: number[];
  /** What each angle shows before it is found ("x", "3x", "?", "1 part"). */
  labels: string[];
  /** The angle the scene works out. */
  result: number;
}

function buildAnglePartsUnsafe(input: PartsInput): GeoScene | null {
  const { total, parts, labels } = input;
  if (parts.length < 2 || parts.length > 3 || labels.length !== parts.length) return null;
  if (parts.some((p) => !Number.isInteger(p) || p < 1 || p > 9) || !parts.includes(1)) return null;
  const ri = input.result;
  if (!(ri >= 0 && ri < parts.length)) return null;
  const n = parts.reduce((s, p) => s + p, 0);
  if (n > 12) return null;
  const T = q(total);
  const u = div(T, q(n));
  const values = parts.map((p) => mul(u, q(p)));
  const w = new Writer(false);
  for (const v of [u, ...values]) w.t(v);
  const equal = parts.every((p) => p === 1);
  const small = parts.indexOf(1);
  // Unequal parts: one small angle (1 part) and one that is so many times as big.
  if (!equal && (parts.length !== 2 || parts[1 - small] === 1)) return null;

  const O: Pt = total === 180 ? [170, 130] : [104, 138];
  const armLen = total === 180 ? 100 : 124;
  const items: StageItem[] = [];
  const measures: Measure[] = [];
  if (total === 180) items.push({ id: 'line', kind: 'seg', from: [20, 130], to: [320, 130] });
  else {
    items.push({ id: 'armUp', kind: 'seg', from: O, to: [O[0], O[1] - armLen] });
    items.push({ id: 'armRight', kind: 'seg', from: O, to: [O[0] + armLen + 20, O[1]] });
  }
  let at = T;
  const wedgeIds: string[] = [];
  values.forEach((v, i) => {
    at = sub(at, v);
    const wid = 'w' + i;
    wedgeIds.push(wid);
    items.push({ id: wid, kind: 'wedge', at: O, start: at, sweep: v, r: i === ri ? 46 : 38, tone: i === ri ? 'u' : (['a', 'b', 'c'] as const)[Math.min(2, i)], measure: 'p' + i, arms: true, parts: parts[i] });
    measures.push({ id: 'p' + i, value: v, family: 'angle', unit: 'deg', unknown: true, ask: labels[i], on: { item: wid, wedge: true } });
  });
  items.push({ id: 'meter', kind: 'meter', at: O, start: ZERO, total: T, r: total === 180 ? 106 : 112, measure: 'total' });
  measures.push({ id: 'total', value: T, family: 'angle', unit: 'deg', on: { item: 'meter', meter: true } });
  const stage = { w: W, h: H, map: IDENTITY, items, measures };
  const where = total === 180 ? 'on a straight line' : 'in a square corner';
  const ts = String(total);

  w.frame(0, {
    say: equal
      ? `Here are ${n} equal angles ${where}.`
      : `Here are two angles ${where}. Call the small one 1 part. The other is ${parts[1 - small]} times as big: ${parts[1 - small]} parts.`,
    stage: [{ op: 'show', ids: [...items.filter((i) => i.kind !== 'meter').map((i) => i.id), ...measures.filter((m) => m.id !== 'total').map((m) => m.id)] }],
  });
  w.frame(0, {
    say: total === 180 ? 'A straight line is a half turn. Watch the arm turn: 180°.' : 'A square corner is a quarter turn. Watch the arm turn: 90°.',
    stage: [{ op: 'sweep', meter: 'meter' }],
    ask: meterAsk(total, 'How much do all the parts make together?', total === 180
      ? 'Look at the line. Turning from one end of a straight line to the other is a half turn, 180°.'
      : 'Look at the corner. A square corner is a quarter turn, 90°.'),
  });

  const other = total === 180 ? '90' : '180';
  if (equal) {
    const t1 = w.id('t');
    const o1 = w.id('op');
    const n1 = w.id('n');
    const e1 = w.id('eq');
    const r1 = w.id('u');
    const l1 = w.row('calc', [num(t1, T), op(o1, '÷'), num(n1, q(n)), op(e1, '='), num(r1, u)]);
    const choices = [`${ts} ÷ ${n}`, `${ts} − ${n}`, `${other} ÷ ${n}`];
    w.frame(l1, {
      say: `The ${n} angles are equal, so they share the ${ts}° equally.`,
      show: [t1, o1, n1],
      from: { [t1]: ['stage:total'], [n1]: ['parts'] },
      stage: [{ op: 'light', ids: ['total'] }],
      ask: {
        prompt: 'Which sum shares the whole turn equally?',
        choices,
        answer: 0,
        ifNot: `Equal angles share the whole ${ts}°, so we divide: ${choices[0]}.`,
        replies: {
          1: 'Good try! Taking away does not share. Equal shares come from dividing.',
          2: total === 180 ? 'Good try! 90° is a square corner. These angles share a straight line, 180°.' : 'Good try! 180° is a straight line. These angles share a square corner, 90°.',
        },
      },
    });
    w.frame(l1, { say: `${ts} divided by ${n} is ${w.say(u)}.`, show: [e1, r1], from: { [r1]: [] } });
    w.frame(l1, {
      say: `So each angle is ${w.deg(u)}.`,
      stage: values.map((_, i) => ({ op: 'reveal' as const, measure: 'p' + i, from: `L${l1}:${r1}` })),
      ring: true,
    });
    const all = chain(w, values, '+', 'c');
    const e2 = w.id('eq');
    const t2 = w.id('t');
    const l2 = w.row('check', [...all.pieces, op(e2, '='), num(t2, T)]);
    const from: Record<string, string[]> = {};
    all.ids.forEach((tid, i) => { from[tid] = ['stage:p' + i]; });
    w.frame(l2, { say: 'Check: lay the equal angles on the protractor.', show: [...all.ids, ...all.ops], from, stage: [{ op: 'fill', meter: 'meter', wedges: wedgeIds }] });
    w.frame(l2, { say: `${listSaid(values.map((v) => w.say(v)))} make ${ts} exactly.`, show: [e2, t2], from: { [t2]: ['stage:total'] }, tick: true });
  } else {
    // How many parts in all.
    const c = chain(w, parts.map((p) => q(p)), '+', 'k');
    const e1 = w.id('eq');
    const s1 = w.id('n');
    const l1 = w.row('calc', [...c.pieces, op(e1, '='), num(s1, q(n))]);
    const from1: Record<string, string[]> = {};
    c.ids.forEach((tid, i) => { from1[tid] = ['parts:w' + i]; });
    const big = parts[1 - small];
    const choices = [parts.join(' + '), String(big), `${parts[0]} × ${parts[1]}`];
    w.frame(l1, {
      say: 'Count the equal parts in the whole turn.',
      show: [...c.ids, ...c.ops],
      from: from1,
      stage: [{ op: 'light', ids: wedgeIds.map((_, i) => 'p' + i) }],
      ask: {
        prompt: 'How many equal parts fill the whole turn?',
        choices: new Set(choices).size === choices.length ? choices : [choices[0], choices[1]],
        answer: 0,
        ifNot: `The small angle is 1 part and the other is ${big} parts, so together: ${choices[0]}.`,
        replies: { 1: `Good try! The big angle is ${big} parts, but the small angle needs a part of its own too.` },
      },
    });
    w.frame(l1, { say: `${listSaid(parts.map(String))} make ${n} parts.`, show: [e1, s1], from: { [s1]: [] } });

    const t2 = w.id('t');
    const o2 = w.id('op');
    const n2 = w.id('n');
    const e2 = w.id('eq');
    const r2 = w.id('u');
    const l2 = w.row('calc', [num(t2, T), op(o2, '÷'), num(n2, q(n)), op(e2, '='), num(r2, u)]);
    w.frame(l2, {
      say: `${n} equal parts share the whole ${ts}°.`,
      show: [t2, o2, n2],
      from: { [t2]: ['stage:total'], [n2]: [`L${l1}:${s1}`] },
      stage: [{ op: 'light', ids: ['total'] }],
    });
    w.frame(l2, { say: `${ts} divided by ${n} is ${w.say(u)}.`, show: [e2, r2], from: { [r2]: [] } });
    w.frame(l2, {
      say: `So 1 part, the small angle, is ${w.deg(u)}.`,
      stage: [{ op: 'reveal', measure: 'p' + small, from: `L${l2}:${r2}` }],
      ...(ri === small ? { ring: true } : {}),
    });
    if (ri !== small) {
      const k3 = w.id('k');
      const o3 = w.id('op');
      const u3 = w.id('n');
      const e3 = w.id('eq');
      const r3 = w.id('r');
      const v = values[ri];
      const l3 = w.row('calc', [num(k3, q(parts[ri])), op(o3, '×'), num(u3, u), op(e3, '='), num(r3, v)]);
      w.frame(l3, {
        say: `The other angle is ${parts[ri]} parts: ${parts[ri]} times ${w.say(u)}.`,
        show: [k3, o3, u3],
        from: { [k3]: ['parts:w' + ri], [u3]: [`L${l2}:${r2}`] },
        stage: [{ op: 'light', ids: ['p' + ri] }],
      });
      w.frame(l3, { say: `${parts[ri]} times ${w.say(u)} is ${w.say(v)}.`, show: [e3, r3], from: { [r3]: [] } });
      w.frame(l3, { say: `So that angle is ${w.deg(v)}.`, stage: [{ op: 'reveal', measure: 'p' + ri, from: `L${l3}:${r3}` }], ring: true });
      const all = chain(w, values, '+', 'c');
      const e4 = w.id('eq');
      const t4 = w.id('t');
      const l4 = w.row('check', [...all.pieces, op(e4, '='), num(t4, T)]);
      const from: Record<string, string[]> = {};
      all.ids.forEach((tid, i) => { from[tid] = ['stage:p' + i]; });
      w.frame(l4, { say: 'Check: lay both angles on the protractor.', show: [...all.ids, ...all.ops], from, stage: [{ op: 'fill', meter: 'meter', wedges: wedgeIds }] });
      w.frame(l4, { say: `${listSaid(values.map((v2) => w.say(v2)))} make ${ts} exactly.`, show: [e4, t4], from: { [t4]: ['stage:total'] }, tick: true });
    } else {
      const n4 = w.id('n');
      const o4 = w.id('op');
      const u4 = w.id('n');
      const e4 = w.id('eq');
      const t4 = w.id('t');
      const l4 = w.row('check', [num(n4, q(n)), op(o4, '×'), num(u4, u), op(e4, '='), num(t4, T)]);
      w.frame(l4, {
        say: `Check: ${n} parts of ${w.say(u)} each fill the protractor.`,
        show: [n4, o4, u4],
        from: { [n4]: ['parts'], [u4]: ['stage:p' + small] },
        stage: [{ op: 'fill', meter: 'meter', wedges: wedgeIds }],
      });
      w.frame(l4, { say: `${n} times ${w.say(u)} is ${ts}, the whole turn.`, show: [e4, t4], from: { [t4]: ['stage:total'] }, tick: true });
    }
  }

  return scene(input.id, 'angleParts', total === 180 ? 'Equal parts of a straight line' : 'Equal parts of a right angle', w, stage,
    [{ kind: 'sum', meter: 'meter', wedges: wedgeIds }, { kind: 'parts', meter: 'meter', wedges: wedgeIds }], [total],
    { measure: 'p' + ri, value: values[ri], family: 'angle', unit: 'deg' }, 'exact');
}

// ── Two straight lines crossing ───────────────────────────────────────────────

export interface CrossingInput {
  id: string;
  /** The angle we know, and how the question writes it. */
  known: { value: Q; fraction: boolean };
  /** What the other three angles show before they are found, going round. */
  labels: [string, string, string];
}

function buildCrossingUnsafe(input: CrossingInput): GeoScene | null {
  const k = input.known.value;
  const S = q(180);
  if (cmp(k, ZERO) <= 0 || cmp(k, S) >= 0 || eq(k, q(90))) return null;
  const n = sub(S, k);
  const w = new Writer(input.known.fraction);
  for (const v of [k, n]) w.t(v);
  const O: Pt = [170, 76];
  const R = 70;
  const kd = toNumber(k) * Math.PI / 180;
  const dx = round3(R * Math.cos(kd));
  const dy = round3(R * Math.sin(kd));
  const values = [k, n, k, n];
  const starts = [ZERO, k, S, add(S, k)];
  const items: StageItem[] = [
    { id: 'lineA', kind: 'seg', from: [O[0] - 120, O[1]], to: [O[0] + 120, O[1]] },
    { id: 'lineB', kind: 'seg', from: [round3(O[0] - dx), round3(O[1] + dy)], to: [round3(O[0] + dx), round3(O[1] - dy)] },
  ];
  const measures: Measure[] = [];
  const wedgeIds = ['w0', 'w1', 'w2', 'w3'];
  values.forEach((v, i) => {
    items.push({ id: wedgeIds[i], kind: 'wedge', at: O, start: starts[i], sweep: v, r: i === 2 ? 30 : 24, tone: i === 0 ? 'a' : i === 2 ? 'u' : 'b', measure: 'p' + i });
    measures.push(i === 0
      ? { id: 'p0', value: v, family: 'angle', unit: 'deg', on: { item: 'w0', wedge: true } }
      : { id: 'p' + i, value: v, family: 'angle', unit: 'deg', unknown: true, ask: input.labels[i - 1], on: { item: wedgeIds[i], wedge: true } });
  });
  items.push({ id: 'meter', kind: 'meter', at: O, start: ZERO, total: q(360), r: 40, measure: 'total' });
  measures.push({ id: 'total', value: q(360), family: 'angle', unit: 'deg', on: { item: 'meter', meter: true } });
  const stage = { w: W, h: H, map: IDENTITY, items, measures };
  const ks = w.say(k);
  const nsay = w.say(n);
  const kt = w.t(k);
  const nt = w.t(n);

  w.frame(0, {
    say: `Two straight lines cross. One of the four angles is ${w.deg(k)}. The mystery is the angle straight across from it.`,
    stage: [{ op: 'show', ids: ['lineA', 'lineB', ...wedgeIds, 'p0', 'p1', 'p2', 'p3'] }, { op: 'light', ids: ['p2'] }],
  });
  w.frame(0, {
    say: 'All the way round the crossing point is a full turn, 360°. Each straight line is a half turn, 180°.',
    stage: [{ op: 'sweep', meter: 'meter' }],
  });

  const t1 = w.id('t');
  const o1 = w.id('op');
  const k1 = w.id('k');
  const e1 = w.id('eq');
  const r1 = w.id('n');
  const l1 = w.row('calc', [num(t1, S), op(o1, '−'), num(k1, k), op(e1, '='), num(r1, n)]);
  const c1 = [`180 − ${kt}`, `360 − ${kt}`, `90 − ${kt}`];
  w.frame(l1, {
    say: `The angle next door shares a straight line with the ${ks}°, and a straight line is 180°.`,
    show: [t1, o1, k1],
    from: { [t1]: ['rule'], [k1]: ['stage:p0'] },
    stage: [{ op: 'light', ids: ['p0', 'p1', 'lineA'] }],
    ask: {
      prompt: 'Which sum finds the angle next door?',
      choices: c1,
      answer: 0,
      ifNot: `The two angles side by side on a straight line make 180°, so the one next door is ${c1[0]}.`,
      replies: {
        1: 'Good try! 360° is all the way round the point. Two angles side by side on one line make only a straight line, 180°.',
        2: 'Good try! 90° is a square corner. Two angles side by side on a straight line make 180°.',
      },
    },
  });
  w.frame(l1, { say: `180 take away ${ks} is ${nsay}.`, show: [e1, r1], from: { [r1]: [] } });
  w.frame(l1, {
    say: `So the angle next door is ${w.deg(n)}. The angle on its other side is next door to the ${ks}° too, so it is ${w.deg(n)} as well.`,
    stage: [{ op: 'reveal', measure: 'p1', from: `L${l1}:${r1}` }, { op: 'reveal', measure: 'p3', from: `L${l1}:${r1}` }],
  });

  const t2 = w.id('t');
  const o2 = w.id('op');
  const k2 = w.id('k');
  const e2 = w.id('eq');
  const r2 = w.id('r');
  const l2 = w.row('calc', [num(t2, S), op(o2, '−'), num(k2, n), op(e2, '='), num(r2, k)]);
  const c2 = [`180 − ${nt}`, nt, `360 − ${nt}`];
  w.frame(l2, {
    say: `The mystery angle shares the other straight line with that ${nsay}°.`,
    show: [t2, o2, k2],
    from: { [t2]: ['rule'], [k2]: ['stage:p1'] },
    stage: [{ op: 'light', ids: ['p1', 'p2', 'lineB'] }],
    ask: {
      prompt: 'So which sum finds the mystery angle?',
      choices: c2,
      answer: 0,
      ifNot: `The mystery angle and the ${nt}° sit side by side on a straight line, so it is ${c2[0]}.`,
      replies: {
        1: `Good try! ${nt}° is the angle next door. The mystery angle is what is left of the straight line.`,
        2: 'Good try! Two angles side by side on one straight line make 180°, not 360°.',
      },
    },
  });
  w.frame(l2, { say: `180 take away ${nsay} is ${ks}.`, show: [e2, r2], from: { [r2]: [] } });
  w.frame(l2, {
    say: `So the opposite angle is ${w.deg(k)}, the same as the angle we started with. Opposite angles are equal.`,
    stage: [{ op: 'reveal', measure: 'p2', from: `L${l2}:${r2}` }],
    ring: true,
  });

  const all = chain(w, values, '+', 'c');
  const e3 = w.id('eq');
  const t3 = w.id('t');
  const l3 = w.row('check', [...all.pieces, op(e3, '='), num(t3, q(360))]);
  const from: Record<string, string[]> = {};
  all.ids.forEach((tid, i) => { from[tid] = ['stage:p' + i]; });
  w.frame(l3, { say: 'Check: all four angles go once round the point, a full turn.', show: [...all.ids, ...all.ops], from, stage: [{ op: 'fill', meter: 'meter', wedges: wedgeIds }] });
  w.frame(l3, { say: `${listSaid(values.map((v) => w.say(v)))} make 360 exactly.`, show: [e3, t3], from: { [t3]: ['stage:total'] }, tick: true });

  return scene(input.id, 'crossing', 'Two lines crossing', w, stage,
    [{ kind: 'sum', meter: 'meter', wedges: wedgeIds }, { kind: 'crossing', meter: 'meter', lines: ['lineA', 'lineB'], wedges: ['w0', 'w1', 'w2', 'w3'] }],
    [180], { measure: 'p2', value: k, family: 'angle', unit: 'deg' }, 'exact');
}

// ── Perimeters: round a triangle, and a side back from the perimeter ─────────

const SIDE_BOX = { x: 52, y: 24, w: 236, h: 100 };
type Box = typeof SIDE_BOX;
/** A side back from a perimeter: the shape sits left, leaving room on its right for "Perimeter = 23.1 cm". */
export const BACK_BOX: Box = { x: 56, y: 28, w: 124, h: 100 };

/** A triangle with these side lengths (ab, bc, ca), in pixels in the box, B bottom left. Null when the sides cannot meet. */
export function triangleWithSides(ab: number, bc: number, ca: number, box: Box = SIDE_BOX): { pts: Pt[]; exact: boolean } | null {
  if (!(ab < bc + ca && bc < ab + ca && ca < ab + bc)) return null;
  const x = (ab * ab + bc * bc - ca * ca) / (2 * bc);
  const y = Math.sqrt(Math.max(0, ab * ab - x * x));
  const xs = [x, 0, bc];
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const s = Math.min(box.w / (maxX - minX), box.h / y);
  let sy = s;
  let exact = true;
  if (y * s < 44) { sy = 44 / y; exact = false; }
  const ox = box.x + (box.w - (maxX - minX) * s) / 2 - minX * s;
  const base = box.y + (box.h + y * sy) / 2;
  const P = (px: number, py: number): Pt => [round3(ox + px * s), round3(base - py * sy)];
  return { pts: [P(x, y), P(0, 0), P(bc, 0)], exact };
}

/** A rectangle l by b, in pixels in the box (to scale unless it would be too thin to read). */
function rectangleOf(l: number, b: number, box: Box = SIDE_BOX): { pts: Pt[]; exact: boolean } {
  const s = Math.min(box.w / l, box.h / b);
  let w = l * s;
  let h = b * s;
  let exact = true;
  if (w < 56 || h < 36) { exact = false; w = Math.max(w, 56); h = Math.max(h, 36); }
  const x0 = round3(box.x + (box.w - w) / 2);
  const y0 = round3(box.y + (box.h - h) / 2);
  const x1 = round3(x0 + w);
  const y1 = round3(y0 + h);
  return { pts: [[x0, y0], [x1, y0], [x1, y1], [x0, y1]], exact };
}

export interface TriPerimeterInput {
  id: string;
  unit: Unit;
  fraction: boolean;
  shape: 'equilateral' | 'isosceles' | 'scalene';
  /** ab, bc, ca. */
  sides: [Q, Q, Q];
  /** Sides the question does not write (an isosceles triangle's second equal side): shown when the scene says why. */
  unwritten: number[];
}

function buildTriPerimeterUnsafe(input: TriPerimeterInput): GeoScene | null {
  const [ab, bc, ca] = input.sides;
  const per = add(add(ab, bc), ca);
  const w = new Writer(input.fraction);
  for (const v of [ab, bc, ca, per]) w.t(v);
  if (mul(per, q(100)).d !== 1) return null;
  if (input.shape === 'equilateral' && !(eq(ab, bc) && eq(bc, ca))) return null;
  if (input.shape === 'isosceles' && !eq(ab, ca)) return null;
  const tri = triangleWithSides(toNumber(ab), toNumber(bc), toNumber(ca));
  if (!tri) return null;
  const u = unitSaid('length', input.unit);
  const ids = ['ab', 'bc', 'ca'];
  const vals = [ab, bc, ca];
  const items: StageItem[] = [
    { id: 'tri', kind: 'poly', pts: tri.pts, role: 'figure', ...(input.shape === 'isosceles' ? { ticks: [0, 2] } : {}) },
    { id: 'walker', kind: 'walker', poly: 'tri' },
  ];
  const measures: Measure[] = vals.map((v, e) => ({ id: ids[e], value: v, family: 'length', unit: input.unit, on: { item: 'tri', edge: e }, ...(input.unwritten.includes(e) ? { hidden: true } : {}) }));
  measures.push({ id: 'res', value: per, family: 'length', unit: input.unit, unknown: true, ask: 'Perimeter = ?', on: { item: 'tri', inside: true } });
  const stage = { w: W, h: H, map: IDENTITY, items, measures };
  const said = vals.map((v) => w.say(v));
  const shown = ['tri', ...ids.filter((_, e) => !input.unwritten.includes(e)), 'res'];
  w.frame(0, {
    say: input.shape === 'equilateral'
      ? `Here is our triangle. All three sides are equal, ${said[0]} ${u} each. Its perimeter is the walk all the way round.`
      : `Here is our triangle. Its perimeter is the walk all the way round.`,
    stage: [{ op: 'show', ids: shown }],
  });
  if (input.unwritten.length > 0) {
    w.frame(0, {
      say: `The two marked sides are equal, so the other side is ${said[0]} ${u} too.`,
      stage: [{ op: 'show', ids: input.unwritten.map((e) => ids[e]) }, { op: 'light', ids: ['ab', 'ca'] }],
    });
  }
  const c = chain(w, vals, '+', 'n');
  const e1 = w.id('eq');
  const r1 = w.id('r');
  const l1 = w.row('calc', [...c.pieces, op(e1, '='), num(r1, per)]);
  const t = vals.map((v) => w.t(v));
  const choices = [t.join(' + '), `${t[0]} + ${t[1]}`, `${t[0]} × ${t[1]}`];
  w.frame(l1, {
    say: `Walk down the first side, ${said[0]}, then along the bottom, ${said[1]}.`,
    show: [c.ids[0], c.ops[0], c.ids[1]],
    from: { [c.ids[0]]: ['stage:ab'], [c.ids[1]]: ['stage:bc'] },
    stage: [{ op: 'walk', walker: 'walker', edges: [0, 1] }],
    ask: {
      prompt: 'Which sum takes us all the way round?',
      choices: new Set(choices).size === 3 ? choices : [choices[0], choices[2]],
      answer: 0,
      ifNot: 'The walk goes along all three sides, so we add all three.',
      replies: new Set(choices).size === 3
        ? { 1: 'Good try! That only takes us along two sides. The walk goes along all three.', 2: 'Good try! Multiplying is not a walk. We add the sides we walk along.' }
        : { 1: 'Good try! Multiplying is not a walk. We add the sides we walk along.' },
    },
  });
  w.frame(l1, { say: `And back up the last side, ${said[2]}.`, show: [c.ops[1], c.ids[2]], from: { [c.ids[2]]: ['stage:ca'] }, stage: [{ op: 'walk', walker: 'walker', edges: [2] }] });
  w.frame(l1, { say: `${listSaid(said)} make ${w.say(per)}.`, show: [e1, r1], from: { [r1]: [] } });
  w.frame(l1, { say: `So the perimeter is ${w.say(per)} ${u}.`, stage: [{ op: 'reveal', measure: 'res', from: `L${l1}:${r1}` }], ring: true });

  let rules: number[] = [];
  if (input.shape === 'equilateral') {
    rules = [3];
    const k = w.id('n'); const x = w.id('op'); const s1 = w.id('n'); const e2 = w.id('eq'); const r2 = w.id('r');
    const l2 = w.row('check', [num(k, q(3)), op(x, '×'), num(s1, ab), op(e2, '='), num(r2, per)]);
    w.frame(l2, { say: `Check: 3 equal sides, so 3 times ${said[0]}.`, show: [k, x, s1], from: { [k]: ['rule'], [s1]: ['stage:ab'] }, stage: [{ op: 'light', ids: ['ab', 'bc', 'ca'] }] });
    w.frame(l2, { say: `That is ${w.say(per)} again. It matches.`, show: [e2, r2], from: { [r2]: ['stage:res'] }, tick: true });
  } else if (input.shape === 'isosceles') {
    rules = [2];
    const k = w.id('n'); const x = w.id('op'); const s1 = w.id('n'); const p = w.id('op'); const b1 = w.id('n'); const e2 = w.id('eq'); const r2 = w.id('r');
    const l2 = w.row('check', [num(k, q(2)), op(x, '×'), num(s1, ab), op(p, '+'), num(b1, bc), op(e2, '='), num(r2, per)]);
    w.frame(l2, { say: `Check: two equal sides of ${said[0]}, and the base, ${said[1]}.`, show: [k, x, s1, p, b1], from: { [k]: ['rule'], [s1]: ['stage:ab'], [b1]: ['stage:bc'] }, stage: [{ op: 'light', ids: ['ab', 'ca', 'bc'] }] });
    w.frame(l2, { say: `That is ${w.say(per)} again. It matches.`, show: [e2, r2], from: { [r2]: ['stage:res'] }, tick: true });
  } else {
    const back = chain(w, [ca, bc, ab], '+', 'n');
    const e2 = w.id('eq'); const r2 = w.id('r');
    const l2 = w.row('check', [...back.pieces, op(e2, '='), num(r2, per)]);
    w.frame(l2, { say: 'Check: walk round the other way.', show: [...back.ids, ...back.ops], from: { [back.ids[0]]: ['stage:ca'], [back.ids[1]]: ['stage:bc'], [back.ids[2]]: ['stage:ab'] }, stage: [{ op: 'light', ids: ['ab', 'bc', 'ca'] }] });
    w.frame(l2, { say: `${listSaid([said[2], said[1], said[0]])} make ${w.say(per)} again. It matches.`, show: [e2, r2], from: { [r2]: ['stage:res'] }, tick: true });
  }
  return scene(input.id, 'triPerimeter', 'Perimeter of a triangle', w, stage,
    [{ kind: 'shape', poly: 'tri', edges: ids, tol: 0.005 }, { kind: 'perimeter', edges: ids, total: 'res' }],
    rules, { measure: 'res', value: per, family: 'length', unit: input.unit }, tri.exact ? 'exact' : 'sketch');
}

export type SideBackInput = { id: string; unit: Unit; fraction: boolean; per: Q } & (
  | { shape: 'equilateral' | 'square' }
  | { shape: 'isosceles'; equal: Q }
  | { shape: 'rectangle'; known: Q; knownIs: 'length' | 'breadth' }
  | { shape: 'ratio'; k: number; result: 'length' | 'breadth' }
);

/** A rectangle k breadths long, drawn exactly (whole pixels), with the cuts between its k squares. */
function blocksOf(k: number): { pts: Pt[]; cuts: Pt[][] } {
  const b = Math.min(62, Math.max(34, Math.floor(BACK_BOX.w / k)));
  const l = b * k;
  // Short enough: left, with the perimeter beside it. Longer: in the middle, the perimeter under it.
  const box = l <= BACK_BOX.w ? BACK_BOX : SIDE_BOX;
  const x0 = Math.round(box.x + (box.w - l) / 2);
  const y0 = Math.round(box.y + (box.h - b) / 2);
  const cuts: Pt[][] = [];
  for (let i = 1; i < k; i++) cuts.push([[x0 + i * b, y0], [x0 + i * b, y0 + b]]);
  return { pts: [[x0, y0], [x0 + l, y0], [x0 + l, y0 + b], [x0, y0 + b]], cuts };
}

function buildSideBackUnsafe(input: SideBackInput): GeoScene | null {
  const P = input.per;
  const unit = input.unit;
  const w = new Writer(input.fraction);
  const u = unitSaid('length', unit);
  const ps = w.say(P);
  const pt = w.t(P);
  const perM = (item: string): Measure => ({ id: 'per', value: P, family: 'length', unit, prefix: 'Perimeter = ', on: { item, inside: true } });

  if (input.shape === 'equilateral' || input.shape === 'square') {
    const n = input.shape === 'square' ? 4 : 3;
    const s = div(P, q(n));
    w.t(s);
    if (mul(s, q(100)).d !== 1) return null;
    const drawn = n === 3 ? triangleWithSides(toNumber(s), toNumber(s), toNumber(s), BACK_BOX) : rectangleOf(toNumber(s), toNumber(s), BACK_BOX);
    if (!drawn) return null;
    const poly = n === 3 ? 'tri' : 'sq';
    const ids = Array.from({ length: n }, (_, e) => 's' + e);
    const items: StageItem[] = [{ id: poly, kind: 'poly', pts: drawn.pts, role: 'figure', ticks: ids.map((_, e) => e), ...(n === 4 ? { rightAngles: [0, 1, 2, 3] } : {}) }];
    const measures: Measure[] = ids.map((id, e) => (e === 0
      ? { id, value: s, family: 'length', unit, unknown: true, ask: '?', on: { item: poly, edge: e } }
      : { id, value: s, family: 'length', unit, hidden: true, on: { item: poly, edge: e } }));
    measures.push(perM(poly));
    const stage = { w: W, h: H, map: IDENTITY, items, measures };
    const name = n === 3 ? 'triangle' : 'square';
    w.frame(0, { say: `Here is our ${name}. All ${n} sides are equal, and the walk all the way round is ${ps} ${u}.`, stage: [{ op: 'show', ids: [poly, 's0', 'per'] }] });
    const a = w.id('n'); const d = w.id('op'); const k = w.id('n'); const e1 = w.id('eq'); const r1 = w.id('r');
    const l1 = w.row('calc', [num(a, P), op(d, '÷'), num(k, q(n)), op(e1, '='), num(r1, s)]);
    const choices = [`${pt} ÷ ${n}`, `${pt} × ${n}`, `${pt} − ${n}`];
    w.frame(l1, {
      say: `${n} equal sides share the ${ps} ${u}.`,
      show: [a, d, k],
      from: { [a]: ['stage:per'], [k]: ['rule'] },
      stage: [{ op: 'light', ids: ['per'] }],
      ask: {
        prompt: 'How do we find one side?',
        choices,
        answer: 0,
        ifNot: `The ${n} equal sides make the perimeter together, so one side is the perimeter shared ${n} ways: ${choices[0]}.`,
        replies: { 1: 'Good try! One side is shorter than the walk all the way round, not longer. We share.', 2: `Good try! Taking away ${n} does not share the walk out. ${n} equal sides share it: we divide.` },
      },
    });
    w.frame(l1, { say: `${ps} divided by ${n} is ${w.say(s)}.`, show: [e1, r1], from: { [r1]: [] } });
    w.frame(l1, { say: `So each side is ${w.say(s)} ${u}.`, stage: [{ op: 'reveal', measure: 's0', from: `L${l1}:${r1}` }, { op: 'show', ids: ids.slice(1) }], ring: true });
    const c = w.id('n'); const x = w.id('op'); const s1 = w.id('n'); const e2 = w.id('eq'); const r2 = w.id('r');
    const l2 = w.row('check', [num(c, q(n)), op(x, '×'), num(s1, s), op(e2, '='), num(r2, P)]);
    w.frame(l2, { say: `Check: ${n} sides of ${w.say(s)} each.`, show: [c, x, s1], from: { [c]: ['rule'], [s1]: ['stage:s0'] }, stage: [{ op: 'light', ids }] });
    w.frame(l2, { say: `${n} times ${w.say(s)} is ${ps}, the perimeter. It matches.`, show: [e2, r2], from: { [r2]: ['stage:per'] }, tick: true });
    return scene(input.id, 'sideBack', n === 3 ? 'A side of an equilateral triangle' : 'A side of a square', w, stage,
      [{ kind: 'shape', poly, edges: ids, tol: 0.005 }, { kind: 'perimeter', edges: ids, total: 'per' }], [n],
      { measure: 's0', value: s, family: 'length', unit }, drawn.exact ? 'exact' : 'sketch');
  }

  if (input.shape === 'isosceles') {
    const e = input.equal;
    const two = add(e, e);
    const b = sub(P, two);
    if (b.n <= 0 || cmp(b, two) >= 0) return null; // the base must be shorter than the two equal sides together
    for (const v of [e, two, b]) w.t(v);
    const tri = triangleWithSides(toNumber(e), toNumber(b), toNumber(e), BACK_BOX);
    if (!tri) return null;
    const items: StageItem[] = [{ id: 'tri', kind: 'poly', pts: tri.pts, role: 'figure', ticks: [0, 2] }];
    const measures: Measure[] = [
      { id: 'ab', value: e, family: 'length', unit, on: { item: 'tri', edge: 0 } },
      { id: 'bc', value: b, family: 'length', unit, unknown: true, ask: '?', on: { item: 'tri', edge: 1 } },
      { id: 'ca', value: e, family: 'length', unit, on: { item: 'tri', edge: 2 } },
      perM('tri'),
    ];
    const stage = { w: W, h: H, map: IDENTITY, items, measures };
    const es = w.say(e);
    const et = w.t(e);
    w.frame(0, { say: `Here is our triangle. The two marked sides are equal, ${es} ${u} each, and the walk all the way round is ${ps} ${u}.`, stage: [{ op: 'show', ids: ['tri', 'ab', 'bc', 'ca', 'per'] }] });
    const a1 = w.id('n'); const p1 = w.id('op'); const a2 = w.id('n'); const e1 = w.id('eq'); const r1 = w.id('r');
    const l1 = w.row('calc', [num(a1, e), op(p1, '+'), num(a2, e), op(e1, '='), num(r1, two)]);
    w.frame(l1, { say: `First the two equal sides together: ${es} and ${es}.`, show: [a1, p1, a2], from: { [a1]: ['stage:ab'], [a2]: ['stage:ca'] }, stage: [{ op: 'light', ids: ['ab', 'ca'] }] });
    w.frame(l1, { say: `${es} plus ${es} is ${w.say(two)}.`, show: [e1, r1], from: { [r1]: [] } });
    const t1 = w.id('n'); const m1 = w.id('op'); const k1 = w.id('n'); const e2 = w.id('eq'); const r2 = w.id('r');
    const l2 = w.row('calc', [num(t1, P), op(m1, '−'), num(k1, two), op(e2, '='), num(r2, b)]);
    const tt = w.t(two);
    const choices = [`${pt} − ${tt}`, `${pt} − ${et}`, `${pt} + ${tt}`];
    w.frame(l2, {
      say: `The third side is what is left of the ${ps}.`,
      show: [t1, m1, k1],
      from: { [t1]: ['stage:per'], [k1]: [`L${l1}:${r1}`] },
      stage: [{ op: 'light', ids: ['per', 'bc'] }],
      ask: {
        prompt: 'Which sum finds the third side?',
        choices,
        answer: 0,
        ifNot: `Both equal sides are part of the walk, so both come off the perimeter: ${choices[0]}.`,
        replies: { 1: `Good try! There are two sides of ${et}, and both are part of the walk. Take away both: ${tt}.`, 2: 'Good try! The third side is part of the perimeter, so it is smaller. We take away.' },
      },
    });
    w.frame(l2, { say: `${ps} take away ${w.say(two)} is ${w.say(b)}.`, show: [e2, r2], from: { [r2]: [] } });
    w.frame(l2, { say: `So the third side is ${w.say(b)} ${u}.`, stage: [{ op: 'reveal', measure: 'bc', from: `L${l2}:${r2}` }], ring: true });
    const all = chain(w, [e, e, b], '+', 'c');
    const e3 = w.id('eq'); const r3 = w.id('r');
    const l3 = w.row('check', [...all.pieces, op(e3, '='), num(r3, P)]);
    w.frame(l3, { say: 'Check: walk all the way round.', show: [...all.ids, ...all.ops], from: { [all.ids[0]]: ['stage:ab'], [all.ids[1]]: ['stage:ca'], [all.ids[2]]: ['stage:bc'] }, stage: [{ op: 'light', ids: ['ab', 'ca', 'bc'] }] });
    w.frame(l3, { say: `${es}, ${es} and ${w.say(b)} make ${ps}, the perimeter. It matches.`, show: [e3, r3], from: { [r3]: ['stage:per'] }, tick: true });
    return scene(input.id, 'sideBack', 'The third side of an isosceles triangle', w, stage,
      [{ kind: 'shape', poly: 'tri', edges: ['ab', 'bc', 'ca'], tol: 0.005 }, { kind: 'perimeter', edges: ['ab', 'bc', 'ca'], total: 'per' }], [],
      { measure: 'bc', value: b, family: 'length', unit }, tri.exact ? 'exact' : 'sketch');
  }

  // Rectangles: half the perimeter is one length and one breadth.
  if (input.shape !== 'rectangle' && input.shape !== 'ratio') return null;
  const half = div(P, q(2));
  w.t(half);
  let L: Q;
  let B: Q;
  let k = 0;
  if (input.shape === 'rectangle') {
    const other = sub(half, input.known);
    if (other.n <= 0) return null;
    [L, B] = input.knownIs === 'length' ? [input.known, other] : [other, input.known];
  } else {
    k = input.k;
    if (!Number.isInteger(k) || k < 2 || k > 6) return null;
    B = div(half, q(k + 1));
    L = mul(B, q(k));
  }
  for (const v of [L, B]) { w.t(v); if (mul(v, q(100)).d !== 1) return null; }
  const blocks = k > 0 ? blocksOf(k) : null;
  const drawn = blocks ? { pts: blocks.pts, exact: true } : rectangleOf(toNumber(L), toNumber(B), BACK_BOX);
  const items: StageItem[] = [{ id: 'rect', kind: 'poly', pts: drawn.pts, role: 'figure', rightAngles: [0, 1, 2, 3] }];
  if (blocks) blocks.cuts.forEach((c, i) => items.push({ id: 'cut' + i, kind: 'seg', from: c[0], to: c[1], dashed: true }));
  const findL = input.shape === 'rectangle' ? input.knownIs === 'breadth' : true;
  const findB = input.shape === 'rectangle' ? input.knownIs === 'length' : true;
  const measures: Measure[] = [
    { id: 'len', value: L, family: 'length', unit, on: { item: 'rect', edge: 0 }, ...(findL ? { unknown: true, ask: '?' } : {}) },
    { id: 'wid2', value: B, family: 'length', unit, hidden: true, on: { item: 'rect', edge: 1 } },
    { id: 'len2', value: L, family: 'length', unit, hidden: true, on: { item: 'rect', edge: 2 } },
    { id: 'wid', value: B, family: 'length', unit, on: { item: 'rect', edge: 3 }, ...(findB ? { unknown: true, ask: '?' } : {}) },
    perM('rect'),
  ];
  const stage = { w: W, h: H, map: IDENTITY, items, measures };
  const cutIds = items.filter((i) => i.kind === 'seg').map((i) => i.id);
  const ls = w.say(L);
  const bs = w.say(B);
  const hs = w.say(half);
  w.frame(0, {
    say: input.shape === 'rectangle'
      ? `Here is our rectangle. Its ${input.knownIs} is ${w.say(input.known)} ${u}, and the walk all the way round is ${ps} ${u}.`
      : `Here is our rectangle. Its length is ${k} breadths: it is ${k} squares side by side. The walk all the way round is ${ps} ${u}.`,
    stage: [{ op: 'show', ids: ['rect', ...cutIds, 'len', 'wid', 'per'] }],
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

  const rulesOut = [2];
  let resultId: 'len' | 'wid';
  let checkFromHalf = false;
  if (input.shape === 'rectangle') {
    const known = input.known;
    const other = input.knownIs === 'length' ? B : L;
    const otherId = input.knownIs === 'length' ? 'wid' : 'len';
    const knownId = input.knownIs === 'length' ? 'len' : 'wid';
    const otherName = input.knownIs === 'length' ? 'breadth' : 'length';
    const h2 = w.id('n'); const m2 = w.id('op'); const k2 = w.id('n'); const e2 = w.id('eq'); const r2 = w.id('r');
    const l2 = w.row('calc', [num(h2, half), op(m2, '−'), num(k2, known), op(e2, '='), num(r2, other)]);
    w.frame(l2, { say: `Take away the ${input.knownIs}, ${w.say(known)}, and the ${otherName} is left.`, show: [h2, m2, k2], from: { [h2]: [`L${l1}:${r1}`], [k2]: ['stage:' + knownId] }, stage: [{ op: 'light', ids: [knownId, otherId] }] });
    w.frame(l2, { say: `${hs} take away ${w.say(known)} is ${w.say(other)}.`, show: [e2, r2], from: { [r2]: [] } });
    w.frame(l2, { say: `So the ${otherName} is ${w.say(other)} ${u}.`, stage: [{ op: 'reveal', measure: otherId, from: `L${l2}:${r2}` }, { op: 'show', ids: ['len2', 'wid2'] }], ring: true });
    resultId = otherId;
  } else {
    rulesOut.push(1, k);
    const kk = w.id('n'); const pl = w.id('op'); const one = w.id('n'); const e2 = w.id('eq'); const m = w.id('r');
    const l2 = w.row('calc', [num(kk, q(k)), op(pl, '+'), num(one, q(1)), op(e2, '='), num(m, q(k + 1))]);
    const c2 = [`${k} + 1`, String(k), `${k} × 2`];
    w.frame(l2, {
      say: `One length is ${k} breadths. Add the breadth itself.`,
      show: [kk, pl, one],
      from: { [kk]: ['rule'], [one]: ['rule'] },
      stage: [{ op: 'light', ids: ['len', 'wid', ...cutIds] }],
      ask: {
        prompt: 'How many breadths make one length and one breadth?',
        choices: c2,
        answer: 0,
        ifNot: `The length is ${k} breadths, and then there is the breadth itself: ${c2[0]}.`,
        replies: { 1: `Good try! ${k} breadths is only the length. The breadth itself is one more.`, 2: `Good try! The length is ${k} breadths, and the breadth adds just one more, not ${k} more.` },
      },
    });
    w.frame(l2, { say: `${k} plus 1 is ${k + 1}.`, show: [e2, m], from: { [m]: [] } });
    const h3 = w.id('n'); const d3 = w.id('op'); const m3 = w.id('n'); const e3 = w.id('eq'); const r3 = w.id('r');
    const l3 = w.row('calc', [num(h3, half), op(d3, '÷'), num(m3, q(k + 1)), op(e3, '='), num(r3, B)]);
    w.frame(l3, { say: `So ${k + 1} breadths make ${hs}.`, show: [h3, d3, m3], from: { [h3]: [`L${l1}:${r1}`], [m3]: [`L${l2}:${m}`] } });
    w.frame(l3, { say: `${hs} divided by ${k + 1} is ${bs}.`, show: [e3, r3], from: { [r3]: [] } });
    const lastIsB = input.result === 'breadth';
    w.frame(l3, { say: `So the breadth is ${bs} ${u}.`, stage: [{ op: 'reveal', measure: 'wid', from: `L${l3}:${r3}` }, { op: 'show', ids: ['wid2'] }], ...(lastIsB ? { ring: true } : {}) });
    resultId = 'wid';
    if (!lastIsB) {
      const k4 = w.id('n'); const x4 = w.id('op'); const b4 = w.id('n'); const e4 = w.id('eq'); const r4 = w.id('r');
      const l4 = w.row('calc', [num(k4, q(k)), op(x4, '×'), num(b4, B), op(e4, '='), num(r4, L)]);
      w.frame(l4, { say: `The length is ${k} breadths: ${k} times ${bs}.`, show: [k4, x4, b4], from: { [k4]: ['rule'], [b4]: ['stage:wid'] }, stage: [{ op: 'light', ids: ['len', ...cutIds] }] });
      w.frame(l4, { say: `${k} times ${bs} is ${ls}.`, show: [e4, r4], from: { [r4]: [] } });
      w.frame(l4, { say: `So the length is ${ls} ${u}.`, stage: [{ op: 'reveal', measure: 'len', from: `L${l4}:${r4}` }, { op: 'show', ids: ['len2'] }], ring: true });
      resultId = 'len';
    } else checkFromHalf = true;
    if (checkFromHalf) {
      const c1x = w.id('n'); const x5 = w.id('op'); const b5 = w.id('n'); const e5 = w.id('eq'); const r5 = w.id('r');
      const l5 = w.row('check', [num(c1x, q(k + 1)), op(x5, '×'), num(b5, B), op(e5, '='), num(r5, half)]);
      w.frame(l5, { say: `Check: ${k + 1} breadths of ${bs}.`, show: [c1x, x5, b5], from: { [c1x]: [`L${l2}:${m}`], [b5]: ['stage:wid'] }, stage: [{ op: 'light', ids: ['wid'] }] });
      w.frame(l5, { say: `${k + 1} times ${bs} is ${hs}, one length and one breadth. It matches.`, show: [e5, r5], from: { [r5]: [`L${l1}:${r1}`] }, tick: true });
    }
  }
  if (!checkFromHalf) {
    const c2 = w.id('n'); const x = w.id('op'); const ob = w.id('br'); const a = w.id('n'); const p = w.id('op'); const b = w.id('n'); const cb = w.id('br'); const e = w.id('eq'); const r = w.id('r');
    const l9 = w.row('check', [num(c2, q(2)), op(x, '×'), { id: ob, open: true }, num(a, L), op(p, '+'), num(b, B), { id: cb, close: true }, op(e, '='), num(r, P)]);
    w.frame(l9, { say: 'Check: one length and one breadth, then double it.', show: [c2, x, ob, a, p, b, cb], from: { [c2]: ['rule'], [a]: ['stage:len'], [b]: ['stage:wid'] }, stage: [{ op: 'light', ids: ['len', 'wid'] }] });
    w.frame(l9, { say: `That comes to ${ps}, the perimeter. It matches.`, show: [e, r], from: { [r]: ['stage:per'] }, tick: true });
  }
  const claims: Claim[] = [
    { kind: 'shape', poly: 'rect', edges: ['len', 'wid2', 'len2', 'wid'], tol: 0.005 },
    { kind: 'perimeter', edges: ['len', 'wid2', 'len2', 'wid'], total: 'per' },
  ];
  if (blocks) claims.push({ kind: 'blocks', poly: 'rect', cuts: cutIds, length: 'len', breadth: 'wid', parts: k });
  const value = resultId === 'len' ? L : B;
  return scene(input.id, 'sideBack', input.shape === 'ratio' ? 'A rectangle so many breadths long' : 'A side back from the perimeter', w, stage, claims,
    Array.from(new Set(rulesOut)), { measure: resultId, value, family: 'length', unit }, drawn.exact ? 'exact' : 'sketch');
}

// ── Safe entry points: anything a generator cannot write exactly gives no scene ──

export function buildIsoBase(input: IsoInput): GeoScene | null {
  try {
    return buildIsoBaseUnsafe(input);
  } catch {
    return null;
  }
}

export function buildAngleParts(input: PartsInput): GeoScene | null {
  try {
    return buildAnglePartsUnsafe(input);
  } catch {
    return null;
  }
}

export function buildCrossing(input: CrossingInput): GeoScene | null {
  try {
    return buildCrossingUnsafe(input);
  } catch {
    return null;
  }
}

export function buildTriPerimeter(input: TriPerimeterInput): GeoScene | null {
  try {
    return buildTriPerimeterUnsafe(input);
  } catch {
    return null;
  }
}

export function buildSideBack(input: SideBackInput): GeoScene | null {
  try {
    return buildSideBackUnsafe(input);
  } catch {
    return null;
  }
}
