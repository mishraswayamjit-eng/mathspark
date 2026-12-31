/**
 * Round 2 generators for triangles (design: design/living-maths/boards/triangles-angles-round2.md).
 * Deterministic: no model, no randomness. Each returns null for anything it cannot teach truthfully,
 * and every scene is checked again by ./checks.ts (with ./claimsRound2.ts) before a child sees it.
 *
 *   triParts  the angles are so many equal parts of 180 (one may be a part and a known extra):
 *             tear the corners onto the straight line, take off the extra, share the rest
 *   reach     can three sides close up? Hinge the two shorter sides at the ends of the longest,
 *             lay them end to end underneath, then swing them towards each other
 *
 * The figure is built from the numbers the lesson states (the reader, ./fromLessonRound2.ts,
 * makes sure of that); nothing here is drawn from a lesson's picture sizes.
 */

import { add, cmp, div, eq, mul, q, sub, toNumber, ZERO, type Q } from '../build/rational';
import { H, IDENTITY, W, Writer, chain, dist, listSaid, meterAsk, num, op, round3, scene } from './build';
import { BACK_BOX, TEAR_AT, TRI_ANGLE_BOX, triangleWithAngles, triangleWithSides } from './buildMore';
import { exactCoord, unitSaid } from './numbers';
import type { Claim, GeoAsk, GeoScene, Measure, Pt, StageItem, Unit } from './types';

// ── The angles of a triangle as equal parts (and perhaps an extra) ────────────

export interface TriPartsAngle {
  /** How many equal parts it is. */
  parts: number;
  /** A known amount more than its parts (degrees), at most one angle has one. */
  extra?: Q;
  /** How the lesson writes it before it is found: "x", "3x", "x + 20", "3 parts". */
  label: string;
}

export interface TriPartsInput {
  id: string;
  /** The three angles, in the order the question gives them. */
  angles: [TriPartsAngle, TriPartsAngle, TriPartsAngle];
  /** Which of them the scene works out last (the answer): it must not be a single plain part. */
  result: number;
  /** The angles are a ratio (labels "3 parts"); else they are written with a letter. */
  ratio: boolean;
}

function buildTriPartsUnsafe(input: TriPartsInput): GeoScene | null {
  const T = q(180);
  const A = input.angles;
  if (A.filter((a) => a.extra).length > 1) return null;
  if (A.some((a) => !Number.isInteger(a.parts) || a.parts < 1 || a.parts > 12)) return null;
  const n = A.reduce((s, a) => s + a.parts, 0);
  const E = A.find((a) => a.extra)?.extra ?? ZERO;
  if (cmp(E, ZERO) < 0) return null;
  const rest = sub(T, E);
  if (rest.n <= 0) return null;
  const unit = div(rest, q(n));
  const vals = A.map((a) => add(mul(unit, q(a.parts)), a.extra ?? ZERO));
  const r0 = A[input.result];
  if (!r0 || (r0.parts === 1 && !r0.extra)) return null;
  // Whole degrees, or halves: a Grade 5 answer to show on the board.
  if (vals.some((v) => mul(v, q(2)).d !== 1) || mul(unit, q(2)).d !== 1) return null;
  if (vals.some((v) => cmp(v, ZERO) <= 0)) return null;
  const w = new Writer(false);
  for (const v of [...vals, unit, rest, q(n)]) w.t(v);

  // Draw: the largest angle at the top, the others bottom left and bottom right in their order.
  const top = vals.reduce((best, v, i) => (cmp(v, vals[best]) > 0 ? i : best), 0);
  const order = [top, ...[0, 1, 2].filter((i) => i !== top)]; // corner k of the triangle shows angle order[k]
  const cv = order.map((i) => vals[i]); // a (top), b (bottom left), c (bottom right)
  const [PA, PB, PC] = triangleWithAngles(cv, TRI_ANGLE_BOX);
  const shortest = Math.min(dist(PA, PB), dist(PB, PC), dist(PC, PA));
  const r = Math.max(14, Math.min(24, shortest * 0.3));
  const O = TEAR_AT;
  const names = ['a', 'b', 'c'];
  const wid = ['wA', 'wB', 'wC'];
  const starts = [add(T, cv[1]), ZERO, sub(T, cv[2])];
  const tornStarts = [cv[2], sub(T, cv[1]), ZERO];
  const at = [PA, PB, PC];
  const tones = ['a', 'b', 'c'] as const;
  const items: StageItem[] = [{ id: 'tri', kind: 'poly', pts: [PA, PB, PC], role: 'figure' }];
  const measures: Measure[] = [];
  let slice: { id: string; of: string } | null = null;
  for (let k = 0; k < 3; k++) {
    const i = order[k];
    const ang = A[i];
    items.push({
      id: wid[k], kind: 'wedge', at: at[k], start: starts[k], sweep: cv[k], r, tone: i === input.result ? 'u' : tones[k],
      measure: names[k], to: { at: O, start: tornStarts[k], r: 44 }, parts: ang.parts,
    });
    measures.push({ id: names[k], value: cv[k], family: 'angle', unit: 'deg', unknown: true, ask: ang.label, on: { item: 'tri', corner: k } });
  }
  // The extra: a slice at the far end of its corner (and of the corner's torn copy).
  for (let k = 0; k < 3; k++) {
    const ang = A[order[k]];
    if (!ang.extra) continue;
    const e = ang.extra;
    items.push({
      id: 'wX', kind: 'wedge', at: at[k], start: sub(add(starts[k], cv[k]), e), sweep: e, r: r + 6, tone: 'c',
      measure: 'x', to: { at: O, start: sub(add(tornStarts[k], cv[k]), e), r: 52 },
    });
    measures.push({ id: 'x', value: e, family: 'angle', unit: 'deg', on: { item: 'wX', wedge: true } });
    slice = { id: 'wX', of: wid[k] };
  }
  items.push({ id: 'line', kind: 'seg', from: [196, 128], to: [330, 128] });
  items.push({ id: 'meter', kind: 'meter', at: O, start: ZERO, total: T, r: 60, measure: 'total' });
  measures.push({ id: 'total', value: T, family: 'angle', unit: 'deg', on: { item: 'meter', meter: true } });
  const stage = { w: W, h: H, map: IDENTITY, items, measures };
  const kOf = (i: number) => order.indexOf(i); // the corner that shows angle i

  const labels = A.map((a) => a.label);
  const partsSaid = A.map((a) => (a.parts === 1 ? '1 part' : `${a.parts} parts`) + (a.extra ? ` and ${w.say(a.extra)}° more` : ''));
  w.frame(0, {
    say: input.ratio
      ? `Here is our triangle. Its angles are ${listSaid(partsSaid)}, all parts of the same size.`
      : `Here is our triangle. Its angles are ${listSaid(labels)}. Each x is one equal part, so they are ${listSaid(partsSaid)}.`,
    stage: [{ op: 'show', ids: ['tri', ...wid, ...names, ...(slice ? ['wX', 'x'] : [])] }],
  });
  w.frame(0, {
    say: 'Tear off the three corners and lay them side by side. They make a straight line, 180°.',
    stage: [{ op: 'show', ids: ['line'] }, { op: 'tear', ids: [...wid, ...(slice ? ['wX'] : [])] }, { op: 'sweep', meter: 'meter' }],
    ask: meterAsk(180, 'If we tear off the three corners and put them together, how much do they make?',
      'The three corners always make a straight line, and a straight line is a half turn, 180°.'),
  });

  // Take the extra off the straight line: what is left is all equal parts.
  let restSrc = 'stage:total';
  if (slice) {
    const t1 = w.id('t'); const o1 = w.id('op'); const x1 = w.id('k'); const e1 = w.id('eq'); const r1 = w.id('r');
    const l1 = w.row('calc', [num(t1, T), op(o1, '−'), num(x1, E), op(e1, '='), num(r1, rest)]);
    w.frame(l1, {
      say: `The extra ${w.say(E)}° is not an equal part. Take it off the 180° first.`,
      show: [t1, o1, x1],
      from: { [t1]: ['stage:total'], [x1]: ['stage:x'] },
      stage: [{ op: 'light', ids: ['total', 'x'] }],
    });
    w.frame(l1, { say: `180 take away ${w.say(E)} is ${w.say(rest)}. That is all the equal parts together.`, show: [e1, r1], from: { [r1]: [] } });
    restSrc = `L${l1}:${r1}`;
  }

  // Count the parts.
  const pc = chain(w, A.map((a) => q(a.parts)), '+', 'p');
  const e2 = w.id('eq'); const n2 = w.id('n');
  const l2 = w.row('calc', [...pc.pieces, op(e2, '='), num(n2, q(n))]);
  const pFrom: Record<string, string[]> = {};
  pc.ids.forEach((tid, i) => { pFrom[tid] = ['parts:' + wid[kOf(i)]]; });
  w.frame(l2, {
    say: `Count the equal parts: ${listSaid(A.map((a) => String(a.parts)))}.`,
    show: [...pc.ids, ...pc.ops],
    from: pFrom,
    stage: [{ op: 'light', ids: names }],
  });
  w.frame(l2, { say: `That makes ${n} equal parts.`, show: [e2, n2], from: { [n2]: [] } });

  // One part.
  const t3 = w.id('t'); const o3 = w.id('op'); const d3 = w.id('n'); const e3 = w.id('eq'); const u3 = w.id('u');
  const l3 = w.row('calc', [num(t3, rest), op(o3, '÷'), num(d3, q(n)), op(e3, '='), num(u3, unit)]);
  const rt = w.t(rest);
  const choices = [`${rt} ÷ ${n}`, `${rt} × ${n}`, slice ? `180 ÷ ${n}` : `${rt} − ${n}`];
  const plain = A.map((a, i) => i).filter((i) => A[i].parts === 1 && !A[i].extra);
  w.frame(l3, {
    say: `${n} equal parts share ${w.say(rest)}°.`,
    show: [t3, o3, d3],
    from: { [t3]: [restSrc], [d3]: [`L${l2}:${n2}`] },
    ask: {
      prompt: 'How big is one part?',
      choices,
      answer: 0,
      ifNot: `${n} equal parts share ${rt}°, so one part is ${choices[0]}.`,
      replies: slice
        ? { 1: 'Good try! One part is smaller than all of them together. We share, so we divide.', 2: `Good try! The extra ${w.say(E)}° is not shared out. Only ${rt}° is.` }
        : { 1: 'Good try! One part is smaller than all of them together. We share, so we divide.' },
    },
  });
  w.frame(l3, {
    say: `${w.say(rest)} divided by ${n} is ${w.say(unit)}. One part is ${w.say(unit)}°.`,
    show: [e3, u3],
    from: { [u3]: [] },
    stage: plain.map((i) => ({ op: 'reveal' as const, measure: names[kOf(i)], from: `L${l3}:${u3}` })),
  });

  // Every other angle, the answer last.
  const others = [0, 1, 2].filter((i) => !plain.includes(i) && i !== input.result);
  for (const i of [...others, input.result]) {
    const ang = A[i];
    const k = kOf(i);
    const last = i === input.result;
    const ids = { a: w.id('n'), o: w.id('op'), b: w.id('n'), o2: w.id('op'), c: w.id('n'), e: w.id('eq'), r: w.id('r') };
    let pieces;
    let from: Record<string, string[]>;
    let said: string;
    const pv = mul(unit, q(ang.parts));
    if (ang.parts > 1 && ang.extra) {
      pieces = [num(ids.a, q(ang.parts)), op(ids.o, '×'), num(ids.b, unit), op(ids.o2, '+'), num(ids.c, ang.extra), op(ids.e, '='), num(ids.r, vals[i])];
      from = { [ids.a]: ['parts:' + wid[k]], [ids.b]: [`L${l3}:${u3}`], [ids.c]: ['stage:x'] };
      said = `${ang.parts} parts and the extra ${w.say(ang.extra)}°`;
    } else if (ang.extra) {
      pieces = [num(ids.a, unit), op(ids.o, '+'), num(ids.c, ang.extra), op(ids.e, '='), num(ids.r, vals[i])];
      from = { [ids.a]: [`L${l3}:${u3}`], [ids.c]: ['stage:x'] };
      said = `1 part and the extra ${w.say(ang.extra)}°`;
    } else {
      pieces = [num(ids.a, q(ang.parts)), op(ids.o, '×'), num(ids.b, unit), op(ids.e, '='), num(ids.r, pv)];
      from = { [ids.a]: ['parts:' + wid[k]], [ids.b]: [`L${l3}:${u3}`] };
      said = `${ang.parts} parts of ${w.say(unit)}°`;
    }
    const line = w.row('calc', pieces);
    const tokens = pieces.map((p) => p.id);
    const head = tokens.slice(0, tokens.length - 2);
    w.frame(line, { say: `The angle ${ang.label} is ${said}.`, show: head, from, stage: [{ op: 'light', ids: [names[k]] }] });
    w.frame(line, { say: `That is ${w.say(vals[i])}°.`, show: [ids.e, ids.r], from: { [ids.r]: [] } });
    w.frame(line, {
      say: last ? `So the angle we want is ${w.say(vals[i])}°.` : `So ${ang.label} is ${w.say(vals[i])}°.`,
      stage: [{ op: 'reveal', measure: names[k], from: `L${line}:${ids.r}` }],
      ...(last ? { ring: true } : {}),
    });
  }

  // The check: the three corners fill the straight line.
  const all = chain(w, vals, '+', 'c');
  const e4 = w.id('eq'); const t4 = w.id('t');
  const l4 = w.row('check', [...all.pieces, op(e4, '='), num(t4, T)]);
  const cFrom: Record<string, string[]> = {};
  all.ids.forEach((tid, i) => { cFrom[tid] = ['stage:' + names[kOf(i)]]; });
  w.frame(l4, { say: 'Check: the three corners fill the straight line.', show: [...all.ids, ...all.ops], from: cFrom, stage: [{ op: 'fill', meter: 'meter', wedges: wid }] });
  w.frame(l4, { say: `${listSaid(vals.map((v) => w.say(v)))} make 180 exactly.`, show: [e4, t4], from: { [t4]: ['stage:total'] }, tick: true });

  const claims: Claim[] = [
    { kind: 'angles', poly: 'tri', corners: names },
    { kind: 'sum', meter: 'meter', wedges: wid, torn: true },
    { kind: 'tornParts', onto: 'meter', wedges: wid, extras: slice ? [{ slice: slice.id, of: slice.of }] : [] },
  ];
  return scene(input.id, 'triParts', 'Angles of a triangle in equal parts', w, stage, claims, [180],
    { measure: names[kOf(input.result)], value: vals[input.result], family: 'angle', unit: 'deg' }, 'exact');
}

export function buildTriParts(input: TriPartsInput): GeoScene | null {
  try { return buildTriPartsUnsafe(input); } catch { return null; }
}

// ── Can three sides close up? ─────────────────────────────────────────────────

export interface ReachInput {
  id: string;
  unit: Unit;
  fraction: boolean;
  /** The two sides tested, in the order the lesson adds them (left, right). */
  a: Q;
  b: Q;
  /** The longest side, laid flat. */
  c: Q;
}

/** Where the base sits and how tall a hinged side may stand, in pixels. */
const REACH_BASE_Y = 104;
const REACH_TALLY_DY = 24;
const REACH_MAX_W = 268;
const REACH_MAX_UP = 86;

function buildReachUnsafe(input: ReachInput): GeoScene | null {
  const { a, b, c, unit } = input;
  if ([a, b, c].some((v) => cmp(v, ZERO) <= 0)) return null;
  if (cmp(a, c) > 0 || cmp(b, c) > 0) return null;
  const s = add(a, b);
  const w = new Writer(input.fraction);
  for (const v of [a, b, c, s]) w.t(v);
  const an = toNumber(a); const bn = toNumber(b); const cn = toNumber(c);
  const across = Math.max(cn, an + bn);
  const px = Math.min(REACH_MAX_W / across, REACH_MAX_UP / Math.max(an, bn));
  const map = { ox: (W - across * px) / 2, oy: REACH_BASE_Y, sx: px, sy: px };
  // Model units are the question's units: the base runs from 0 to c along y = 0.
  const cx = exactCoord(cn);
  if (!cx || !eq(cx, c) || !exactCoord(an) || !exactCoord(bn)) return null;
  const tallyY = round3(REACH_TALLY_DY / px);
  const order = cmp(s, c);
  let toL = 0;
  let toR = 180;
  if (order > 0) {
    const thL = Math.acos((an * an + cn * cn - bn * bn) / (2 * an * cn)) * 180 / Math.PI;
    const thR = Math.acos((bn * bn + cn * cn - an * an) / (2 * bn * cn)) * 180 / Math.PI;
    toL = thL;
    toR = 180 - thR;
  }
  const items: StageItem[] = [
    { id: 'base', kind: 'seg', from: [0, 0], to: [cn, 0] },
    { id: 'armL', kind: 'arm', at: [0, 0], len: an, from: 90, to: toL, tone: 'a', measure: 'sa' },
    { id: 'armR', kind: 'arm', at: [cn, 0], len: bn, from: 90, to: toR, tone: 'b', measure: 'sb' },
    { id: 'tally', kind: 'seg', from: [0, tallyY], to: [round3(an + bn), tallyY], dashed: true },
  ];
  const measures: Measure[] = [
    { id: 'sc', value: c, family: 'length', unit, on: { item: 'base', seg: true } },
    { id: 'sa', value: a, family: 'length', unit, on: { item: 'armL', seg: true } },
    { id: 'sb', value: b, family: 'length', unit, on: { item: 'armR', seg: true } },
    { id: 'st', value: s, family: 'length', unit, unknown: true, ask: '?', on: { item: 'tally', seg: true } },
  ];
  const stage = { w: W, h: H, map, items, measures };
  const u = unitSaid('length', unit);
  const as = w.say(a); const bs = w.say(b); const cs = w.say(c); const ss = w.say(s);

  w.frame(0, {
    say: `Lay the longest side, ${cs} ${u}, flat. Hinge the ${as} ${u} side at one end and the ${bs} ${u} side at the other.`,
    stage: [{ op: 'show', ids: ['base', 'armL', 'armR', 'sc', 'sa', 'sb'] }],
  });
  w.frame(0, {
    say: 'Swung towards each other, can their tips meet? Only if the two shorter sides together are longer than the longest side.',
    stage: [{ op: 'light', ids: ['sa', 'sb', 'sc'] }],
  });

  const n1 = w.id('n'); const o1 = w.id('op'); const n2 = w.id('n'); const e1 = w.id('eq'); const r1 = w.id('r');
  const l1 = w.row('calc', [num(n1, a), op(o1, '+'), num(n2, b), op(e1, '='), num(r1, s)]);
  const at = w.t(a); const bt = w.t(b); const ct = w.t(c);
  const choices = Array.from(new Set([`${at} + ${bt}`, `${at} + ${ct}`, `${bt} + ${ct}`]));
  const ask: GeoAsk = {
    prompt: 'Which two sides do we add for the test?',
    choices,
    answer: 0,
    ifNot: `Add the two shorter sides and compare with the longest: ${choices[0]}.`,
    replies: Object.fromEntries(choices.slice(1).map((_, i) => [i + 1, 'Good try! A pair with the longest side in it always reaches past the third side, so it tells us nothing. Add the two shorter sides.'])),
  };
  w.frame(l1, {
    say: `Add the two shorter sides, ${as} and ${bs}.`,
    show: [n1, o1, n2],
    from: { [n1]: ['stage:sa'], [n2]: ['stage:sb'] },
    stage: [{ op: 'light', ids: ['sa', 'sb'] }],
    ask,
  });
  w.frame(l1, {
    say: `Laid end to end underneath, ${as} plus ${bs} is ${ss}.`,
    show: [e1, r1],
    from: { [r1]: [] },
    stage: [{ op: 'show', ids: ['tally', 'st'] }],
  });
  w.frame(l1, {
    say: `Together they reach ${ss} ${u}.`,
    stage: [{ op: 'reveal', measure: 'st', from: `L${l1}:${r1}` }, { op: 'light', ids: ['st', 'sc'] }],
    ring: true,
  });

  const verdict = order > 0
    ? `${ss} is more than ${cs}, so the tips meet above the base. These three sides make a triangle.`
    : order === 0
      ? `${ss} is exactly ${cs}, so the two sides only just reach, lying flat on the base. They cannot close up into a triangle.`
      : `${ss} is less than ${cs}, so even lying flat the tips do not reach each other. There is a gap: no triangle.`;
  const c1 = w.id('n'); const co = w.id('op'); const c2 = w.id('n'); const ce = w.id('eq'); const cr = w.id('r');
  const l2 = w.row('check', [num(c1, s), op(co, '−'), num(c2, b), op(ce, '='), num(cr, a)]);
  w.frame(l2, { say: `Now swing them towards each other. ${verdict}`, stage: [{ op: 'swing', ids: ['armL', 'armR'] }] });
  w.frame(l2, {
    say: `Check the tally: take the ${bs} back off ${ss}.`,
    show: [c1, co, c2],
    from: { [c1]: [`L${l1}:${r1}`], [c2]: ['stage:sb'] },
    stage: [{ op: 'light', ids: ['st', 'sb'] }],
  });
  w.frame(l2, { say: `That leaves ${as}, the other side. It matches.`, show: [ce, cr], from: { [cr]: ['stage:sa'] }, stage: [{ op: 'light', ids: ['sa'] }], tick: true });

  return scene(input.id, 'reach', 'Can three sides make a triangle?', w, stage,
    [{ kind: 'reach', base: 'base', arms: ['armL', 'armR'], tally: 'tally' }], [],
    { measure: 'st', value: s, family: 'length', unit }, 'exact');
}

export function buildReach(input: ReachInput): GeoScene | null {
  try { return buildReachUnsafe(input); } catch { return null; }
}


// ── An exterior angle is the two far corners together ─────────────────────────

export interface ExteriorInput {
  id: string;
  /** The exterior angle. */
  ext: Q;
  /** How much bigger one far corner is than the other. */
  diff: Q;
}

function buildExteriorUnsafe(input: ExteriorInput): GeoScene | null {
  const T = q(180);
  const { ext, diff } = input;
  if (cmp(ext, ZERO) <= 0 || cmp(ext, T) >= 0 || cmp(diff, ZERO) <= 0) return null;
  const twice = sub(ext, diff);
  const small = div(twice, q(2));
  const big = add(small, diff);
  const third = sub(T, ext);
  if (cmp(small, ZERO) <= 0 || cmp(third, ZERO) <= 0) return null;
  const w = new Writer(false);
  for (const v of [ext, diff, twice, small, big, third]) w.t(v);
  // A (top) is the bigger far corner, B (bottom left) the smaller, C (bottom right) the one beside the exterior angle.
  const vals = [big, small, third];
  const [PA, PB, PC] = triangleWithAngles(vals, { x: 14, y: 14, w: 150, h: 118 });
  const shortest = Math.min(dist(PA, PB), dist(PB, PC), dist(PC, PA));
  const r = Math.max(14, Math.min(22, shortest * 0.28));
  const items: StageItem[] = [
    { id: 'tri', kind: 'poly', pts: [PA, PB, PC], role: 'figure' },
    { id: 'ext', kind: 'seg', from: PC, to: [round3(Math.min(W - 8, PC[0] + 140)), PC[1]] },
    { id: 'wE', kind: 'wedge', at: PC, start: ZERO, sweep: ext, r: 50, tone: 'c', measure: 'e' },
    { id: 'wA', kind: 'wedge', at: PA, start: add(T, small), sweep: big, r, tone: 'a', measure: 'a', to: { at: PC, start: small, r: 38 }, parts: 1 },
    { id: 'wB', kind: 'wedge', at: PB, start: ZERO, sweep: small, r, tone: 'b', measure: 'b', to: { at: PC, start: ZERO, r: 38 }, parts: 1 },
    { id: 'wC', kind: 'wedge', at: PC, start: sub(T, third), sweep: third, r, tone: 'u', measure: 'c' },
    { id: 'wX', kind: 'wedge', at: PA, start: sub(add(add(T, small), big), diff), sweep: diff, r: r + 6, tone: 'c', measure: 'x', to: { at: PC, start: sub(ext, diff), r: 44 } },
    { id: 'meter', kind: 'meter', at: PC, start: ZERO, total: T, r: 62, measure: 'total' },
  ];
  const measures: Measure[] = [
    { id: 'a', value: big, family: 'angle', unit: 'deg', unknown: true, ask: '?', on: { item: 'tri', corner: 0 } },
    { id: 'b', value: small, family: 'angle', unit: 'deg', unknown: true, ask: '?', on: { item: 'tri', corner: 1 } },
    { id: 'c', value: third, family: 'angle', unit: 'deg', unknown: true, ask: '?', on: { item: 'tri', corner: 2 } },
    { id: 'e', value: ext, family: 'angle', unit: 'deg', on: { item: 'wE', wedge: true } },
    { id: 'x', value: diff, family: 'angle', unit: 'deg', on: { item: 'wX', wedge: true } },
    { id: 'total', value: T, family: 'angle', unit: 'deg', on: { item: 'meter', meter: true } },
  ];
  const stage = { w: W, h: H, map: IDENTITY, items, measures };
  const es = w.say(ext); const ds = w.say(diff); const ts = w.say(twice); const ss = w.say(small); const bs = w.say(big); const cs = w.say(third);

  w.frame(0, {
    say: `Here is our triangle, with an exterior angle of ${es}° at one corner. The two far corners differ by ${ds}°: one is the other and ${ds}° more.`,
    stage: [{ op: 'show', ids: ['tri', 'ext', 'wE', 'wA', 'wB', 'wC', 'wX', 'a', 'b', 'c', 'e', 'x'] }],
  });
  w.frame(0, {
    say: 'Tear off the two far corners and lay them in the exterior angle. Together they fill it exactly.',
    stage: [{ op: 'tear', ids: ['wA', 'wB', 'wX'] }, { op: 'light', ids: ['e'] }],
  });

  const t1 = w.id('t'); const o1 = w.id('op'); const x1 = w.id('k'); const e1 = w.id('eq'); const r1 = w.id('r');
  const l1 = w.row('calc', [num(t1, ext), op(o1, '−'), num(x1, diff), op(e1, '='), num(r1, twice)]);
  w.frame(l1, { say: `Take off the extra ${ds}°.`, show: [t1, o1, x1], from: { [t1]: ['stage:e'], [x1]: ['stage:x'] }, stage: [{ op: 'light', ids: ['e', 'x'] }] });
  w.frame(l1, { say: `${es} take away ${ds} is ${ts}. What is left is two equal parts.`, show: [e1, r1], from: { [r1]: [] } });

  const n2 = w.id('n'); const o2 = w.id('op'); const d2 = w.id('n'); const e2 = w.id('eq'); const r2 = w.id('r');
  const l2 = w.row('calc', [num(n2, twice), op(o2, '÷'), num(d2, q(2)), op(e2, '='), num(r2, small)]);
  const tt = w.t(twice);
  const choices = [`${tt} ÷ 2`, `${tt} × 2`, `${w.t(ext)} ÷ 2`];
  w.frame(l2, {
    say: `The two equal parts share ${ts}°.`,
    show: [n2, o2, d2],
    from: { [n2]: [`L${l1}:${r1}`], [d2]: ['parts'] },
    stage: [{ op: 'light', ids: ['a', 'b'] }],
    ask: {
      prompt: 'How big is the smaller far corner?',
      choices,
      answer: 0,
      ifNot: `Two equal parts share ${tt}°, so each is half of it: ${choices[0]}.`,
      replies: { 1: 'Good try! One part is smaller than the two together. We halve.', 2: `Good try! The extra ${ds}° belongs to one corner only, so take it off before halving.` },
    },
  });
  w.frame(l2, { say: `${ts} divided by 2 is ${ss}. The smaller far corner is ${ss}°.`, show: [e2, r2], from: { [r2]: [] }, stage: [{ op: 'reveal', measure: 'b', from: `L${l2}:${r2}` }] });

  const n3 = w.id('n'); const o3 = w.id('op'); const x3 = w.id('k'); const e3 = w.id('eq'); const r3 = w.id('r');
  const l3 = w.row('calc', [num(n3, small), op(o3, '+'), num(x3, diff), op(e3, '='), num(r3, big)]);
  w.frame(l3, { say: `The other is ${ds}° more.`, show: [n3, o3, x3], from: { [n3]: [`L${l2}:${r2}`], [x3]: ['stage:x'] }, stage: [{ op: 'light', ids: ['x'] }] });
  w.frame(l3, { say: `${ss} plus ${ds} is ${bs}.`, show: [e3, r3], from: { [r3]: [] }, stage: [{ op: 'reveal', measure: 'a', from: `L${l3}:${r3}` }] });

  const t4 = w.id('t'); const o4 = w.id('op'); const k4 = w.id('k'); const e4 = w.id('eq'); const r4 = w.id('r');
  const l4 = w.row('calc', [num(t4, T), op(o4, '−'), num(k4, ext), op(e4, '='), num(r4, third)]);
  w.frame(l4, {
    say: 'The third corner sits beside the exterior angle on a straight line: 180°.',
    stage: [{ op: 'sweep', meter: 'meter' }],
    ask: meterAsk(180, 'How much do the exterior angle and the corner beside it make together?', 'They sit side by side on a straight line, and a straight line is a half turn, 180°.'),
  });
  w.frame(l4, { say: `Take the ${es}° away from 180°.`, show: [t4, o4, k4], from: { [t4]: ['stage:total'], [k4]: ['stage:e'] }, stage: [{ op: 'light', ids: ['total', 'e'] }] });
  w.frame(l4, { say: `180 take away ${es} is ${cs}.`, show: [e4, r4], from: { [r4]: [] } });
  w.frame(l4, { say: `So the third corner is ${cs}°.`, stage: [{ op: 'reveal', measure: 'c', from: `L${l4}:${r4}` }], ring: true });

  const all = chain(w, [small, big, third], '+', 'c');
  const e5 = w.id('eq'); const t5 = w.id('t');
  const l5 = w.row('check', [...all.pieces, op(e5, '='), num(t5, T)]);
  w.frame(l5, {
    say: 'Check: the two far corners fill the exterior angle, and with the third corner they fill the straight line.',
    show: [...all.ids, ...all.ops],
    from: { [all.ids[0]]: ['stage:b'], [all.ids[1]]: ['stage:a'], [all.ids[2]]: ['stage:c'] },
    stage: [{ op: 'fill', meter: 'meter', wedges: ['wE', 'wC'] }],
  });
  w.frame(l5, { say: `${ss}, ${bs} and ${cs} make 180 exactly.`, show: [e5, t5], from: { [t5]: ['stage:total'] }, tick: true });

  return scene(input.id, 'exterior', 'An exterior angle of a triangle', w, stage,
    [
      { kind: 'angles', poly: 'tri', corners: ['a', 'b', 'c'] },
      { kind: 'sum', meter: 'meter', wedges: ['wE', 'wC'] },
      { kind: 'tornParts', onto: 'wE', wedges: ['wA', 'wB'], extras: [{ slice: 'wX', of: 'wA' }] },
    ],
    [180], { measure: 'c', value: third, family: 'angle', unit: 'deg' }, 'exact');
}

export function buildExterior(input: ExteriorInput): GeoScene | null {
  try { return buildExteriorUnsafe(input); } catch { return null; }
}

// ── An isosceles triangle whose third side is the equal side and a bit more ───

export interface IsoPlusInput {
  id: string;
  unit: Unit;
  /** The perimeter, and how much longer the third side is than each equal side. */
  per: Q;
  extra: Q;
}

function buildIsoPlusUnsafe(input: IsoPlusInput): GeoScene | null {
  const { per, extra, unit } = input;
  if (cmp(extra, ZERO) <= 0 || cmp(per, extra) <= 0) return null;
  const left = sub(per, extra);
  const side = div(left, q(3));
  const base = add(side, extra);
  // The two equal sides must reach round the third.
  if (cmp(base, mul(side, q(2))) >= 0) return null;
  if (mul(side, q(100)).d !== 1) return null;
  const w = new Writer(false);
  for (const v of [per, extra, left, side, base]) w.t(v);
  const tri = triangleWithSides(toNumber(side), toNumber(base), toNumber(side), BACK_BOX);
  if (!tri) return null;
  const [PA, PB, PC] = tri.pts;
  // The extra: a dashed line just under the third side, from where the equal length ends to the corner.
  const f = 1 - toNumber(extra) / toNumber(base);
  const below = 9;
  const xs: Pt = [round3(PB[0] + (PC[0] - PB[0]) * f), round3(PB[1] + (PC[1] - PB[1]) * f + below)];
  const xe: Pt = [PC[0], round3(PC[1] + below)];
  const items: StageItem[] = [
    { id: 'tri', kind: 'poly', pts: [PA, PB, PC], role: 'figure', ticks: [0, 2] },
    { id: 'xs', kind: 'seg', from: xs, to: xe, dashed: true },
  ];
  const measures: Measure[] = [
    { id: 'ab', value: side, family: 'length', unit, unknown: true, ask: 's', on: { item: 'tri', edge: 0 } },
    { id: 'bc', value: base, family: 'length', unit, unknown: true, ask: 's + ' + w.t(extra), on: { item: 'tri', edge: 1 } },
    { id: 'ca', value: side, family: 'length', unit, unknown: true, ask: 's', on: { item: 'tri', edge: 2 } },
    { id: 'x', value: extra, family: 'length', unit, on: { item: 'xs', seg: true } },
    { id: 'per', value: per, family: 'length', unit, prefix: 'Perimeter = ', on: { item: 'tri', inside: true } },
  ];
  const stage = { w: W, h: H, map: IDENTITY, items, measures };
  const u = unitSaid('length', unit);
  const ps = w.say(per); const xs2 = w.say(extra); const ls = w.say(left); const ss = w.say(side);

  w.frame(0, {
    say: `Here is our isosceles triangle. Its perimeter is ${ps} ${u}. The two equal sides are s, and the third side is s and ${xs2} ${u} more.`,
    stage: [{ op: 'show', ids: ['tri', 'xs', 'ab', 'bc', 'ca', 'x', 'per'] }],
  });

  const t1 = w.id('t'); const o1 = w.id('op'); const x1 = w.id('k'); const e1 = w.id('eq'); const r1 = w.id('r');
  const l1 = w.row('calc', [num(t1, per), op(o1, '−'), num(x1, extra), op(e1, '='), num(r1, left)]);
  w.frame(l1, { say: `Take the extra ${xs2} ${u} off the perimeter.`, show: [t1, o1, x1], from: { [t1]: ['stage:per'], [x1]: ['stage:x'] }, stage: [{ op: 'light', ids: ['per', 'x'] }] });
  w.frame(l1, { say: `${ps} take away ${xs2} is ${ls}. That is three equal lengths: s, s and s.`, show: [e1, r1], from: { [r1]: [] } });

  const n2 = w.id('n'); const o2 = w.id('op'); const d2 = w.id('n'); const e2 = w.id('eq'); const r2 = w.id('r');
  const l2 = w.row('calc', [num(n2, left), op(o2, '÷'), num(d2, q(3)), op(e2, '='), num(r2, side)]);
  const lt = w.t(left);
  const choices = [`${lt} ÷ 3`, `${lt} ÷ 2`, `${w.t(per)} ÷ 3`];
  w.frame(l2, {
    say: `Three equal lengths share ${ls} ${u}.`,
    show: [n2, o2, d2],
    from: { [n2]: [`L${l1}:${r1}`], [d2]: ['rule'] },
    stage: [{ op: 'light', ids: ['ab', 'ca'] }],
    ask: {
      prompt: 'How long is each equal side?',
      choices,
      answer: 0,
      ifNot: `With the extra taken off, three equal lengths are left: ${choices[0]}.`,
      replies: { 1: `Good try! With the extra ${xs2} ${u} off, the third side is an s too. That makes three equal lengths.`, 2: `Good try! The extra ${xs2} ${u} belongs to one side only. Take it off before sharing.` },
    },
  });
  w.frame(l2, { say: `${ls} divided by 3 is ${ss}.`, show: [e2, r2], from: { [r2]: [] } });
  w.frame(l2, {
    say: `So each equal side is ${ss} ${u}.`,
    stage: [{ op: 'reveal', measure: 'ab', from: `L${l2}:${r2}` }, { op: 'reveal', measure: 'ca', from: `L${l2}:${r2}` }],
    ring: true,
  });

  const c1 = w.id('c'); const p1 = w.id('op'); const c2 = w.id('c'); const p2 = w.id('op'); const c3 = w.id('c'); const p3 = w.id('op'); const c4 = w.id('c'); const ce = w.id('eq'); const ct = w.id('t');
  const l3 = w.row('check', [num(c1, side), op(p1, '+'), num(c2, side), op(p2, '+'), num(c3, side), op(p3, '+'), num(c4, extra), op(ce, '='), num(ct, per)]);
  w.frame(l3, {
    say: `Check: three equal lengths and the extra ${xs2} ${u} make the perimeter.`,
    show: [c1, p1, c2, p2, c3, p3, c4],
    from: { [c1]: [`L${l2}:${r2}`], [c2]: [`L${l2}:${r2}`], [c3]: [`L${l2}:${r2}`], [c4]: ['stage:x'] },
    stage: [{ op: 'light', ids: ['ab', 'ca', 'bc'] }],
  });
  w.frame(l3, { say: `That is ${ps} ${u}. It matches.`, show: [ce, ct], from: { [ct]: ['stage:per'] }, stage: [{ op: 'light', ids: ['per'] }], tick: true });

  return scene(input.id, 'isoPlus', 'An isosceles triangle from its perimeter', w, stage,
    [
      { kind: 'shape', poly: 'tri', edges: ['ab', 'bc', 'ca'], tol: 0.01 },
      { kind: 'perimeter', edges: ['ab', 'bc', 'ca'], total: 'per' },
      { kind: 'extraSide', poly: 'tri', edge: 1, seg: 'xs', whole: 'bc', part: 'x' },
    ],
    [3], { measure: 'ab', value: side, family: 'length', unit }, tri.exact ? 'exact' : 'sketch');
}

export function buildIsoPlus(input: IsoPlusInput): GeoScene | null {
  try { return buildIsoPlusUnsafe(input); } catch { return null; }
}
