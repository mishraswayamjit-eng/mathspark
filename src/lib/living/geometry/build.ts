/**
 * Generators for the geometry board: a lesson's first figure (its labels, never its drawn
 * sizes) → a twin-stage scene. Deterministic: no model, no randomness.
 *
 *   angles     one mystery part on a straight line (180) or in a right angle (90)
 *   angleSum   the third angle of a triangle (tear the corners onto a straight line)
 *   rectArea   rectangle or square: rows of unit squares when they are to scale
 *   rectPerimeter  walk round the edge
 *   triArea    box it in: the corners turn over onto the triangle, so it is half the box
 *
 * Every generator returns null for anything it cannot teach truthfully (a label that is
 * not one number, mixed units, a value it cannot write exactly). The scene it returns is
 * checked again by ./checks.ts before a child sees it.
 */

import type { AnglesFigure, FigureSpec, RectangleFigure, TriangleFigure } from '@/lib/figures/types';
import { add, cmp, div, eq, mul, q, sub, toNumber, ZERO, type Q } from '../build/rational';
import { exactCoord, isMystery, numText, parseAngle, parseLength, sayNum, unitSaid } from './numbers';
import { makeRow, type RowPiece } from './work';
import type { Claim, Family, GeoAsk, GeoFrame, GeoKind, GeoLine, GeoScene, Measure, Pt, StageItem, Unit } from './types';

export interface GeoInput {
  id: string;
  figure: FigureSpec;
  /** What the question asks for, when it is a shape: its area or its perimeter. */
  asks: 'area' | 'perimeter' | null;
}

export const W = 340;
export const H = 150;
/** Where a rectangle or a boxed triangle is drawn: the stage less room for a label on every side. */
const RECT_BOX = { x: 50, y: 22, w: 240, h: 104 };
const TRI_BOX = { x: 44, y: 22, w: 252, h: 104 };

export function buildGeoScene(input: GeoInput): GeoScene | null {
  try {
    const f = input.figure;
    if (f.kind === 'angles') return buildAngles(input.id, f);
    if (f.kind === 'triangle') {
      const hasAngles = !!f.angles && Object.values(f.angles).some((v) => v !== undefined);
      if (hasAngles) return buildAngleSum(input.id, f);
      if (input.asks === 'area') return buildTriArea(input.id, f);
      return null;
    }
    if (f.kind === 'rectangle') {
      if (input.asks === 'area') return buildRect(input.id, f, 'rectArea');
      if (input.asks === 'perimeter') return buildRect(input.id, f, 'rectPerimeter');
      return null;
    }
    return null;
  } catch {
    // A number too big for exact arithmetic, or anything unexpected: no scene.
    return null;
  }
}

// ── Shared pieces ─────────────────────────────────────────────────────────────

/** Writes a scene's lines; token ids are unique across the scene. */
export class Writer {
  lines: GeoLine[] = [{ frames: [] }];
  private n = 0;
  constructor(readonly fractions: boolean) {}
  id(prefix: string): string {
    this.n += 1;
    return prefix + this.n;
  }
  /** Start a new line of working. */
  row(kind: 'calc' | 'check', pieces: RowPiece[]): number {
    this.lines.push({ work: makeRow(kind, pieces, this.fractions), frames: [] });
    return this.lines.length - 1;
  }
  frame(line: number, frame: GeoFrame): void {
    this.lines[line].frames.push(frame);
  }
  t(v: Q): string {
    const s = numText(v, this.fractions);
    if (s === null) throw new Error('cannot write ' + v.n + '/' + v.d);
    return s;
  }
  say(v: Q): string {
    return sayNum(v, this.fractions);
  }
  /** An angle to say: "156°" when whole, "98 and a quarter degrees" otherwise. */
  deg(v: Q): string {
    return this.say(v) + (v.d === 1 ? '°' : ' degrees');
  }
}

export function num(id: string, v: Q): RowPiece {
  return { id, v };
}
export function op(id: string, s: '+' | '−' | '×' | '÷' | '='): RowPiece {
  return { id, s };
}
/** "a + b + c" as row pieces, with the ids of the numbers. */
export function chain(w: Writer, values: Q[], sign: '+' | '−' | '×', prefix: string): { pieces: RowPiece[]; ids: string[]; ops: string[] } {
  const pieces: RowPiece[] = [];
  const ids: string[] = [];
  const ops: string[] = [];
  values.forEach((v, i) => {
    if (i > 0) {
      const o = w.id('op');
      ops.push(o);
      pieces.push(op(o, sign));
    }
    const id = w.id(prefix);
    ids.push(id);
    pieces.push(num(id, v));
  });
  return { pieces, ids, ops };
}

export function scene(
  id: string, kind: GeoKind, title: string, w: Writer, stage: GeoScene['stage'], claims: Claim[], rules: number[],
  result: GeoScene['result'], scale: GeoScene['scale'],
): GeoScene {
  return { board: 'geometry', id: 'geo-' + id, title, kind, scale, fractions: w.fractions, stage, lines: w.lines, claims, rules, result };
}

export const IDENTITY = { ox: 0, oy: 0, sx: 1, sy: 1 };

export function listSaid(values: string[]): string {
  if (values.length <= 1) return values.join('');
  return values.slice(0, -1).join(', ') + ' and ' + values[values.length - 1];
}

/** The turn that asks how big the whole turn is. */
export function meterAsk(total: 90 | 180, prompt: string, ifNot: string): GeoAsk {
  const choices = ['90°', '180°', '360°'];
  const answer = total === 90 ? 0 : 1;
  const miss: GeoAsk['miss'] = {};
  const replies: Record<number, string> = {};
  choices.forEach((_, i) => {
    if (i === answer) return;
    const t = ([90, 180, 360] as const)[i];
    miss[i] = { kind: 'meter', total: t };
    if (total === 180 && t === 90) replies[i] = 'Good try! 90° is a square corner, a quarter turn. A straight line is a half turn, 180°.';
    if (t === 360) replies[i] = 'Good try! 360° is a full turn, all the way round. ' + (total === 180 ? 'A straight line is only a half turn, 180°.' : 'A square corner is only a quarter turn, 90°.');
    if (total === 90 && t === 180) replies[i] = 'Good try! 180° is a straight line. A square corner is a quarter turn, 90°.';
  });
  return { prompt, choices, answer, ifNot, replies, miss };
}

// ── Angles on a straight line, or in a right angle ───────────────────────────

function buildAngles(id: string, f: AnglesFigure): GeoScene | null {
  const total = f.layout === 'onLine' ? 180 : f.layout === 'inRightAngle' ? 90 : null;
  if (total === null || f.parts.length < 2 || f.parts.length > 4) return null;
  const mysteries = f.parts.filter((p) => isMystery(p.label));
  if (mysteries.length !== 1) return null;
  const known: Array<{ value: Q; fraction: boolean } | null> = f.parts.map((p) => (isMystery(p.label) ? null : parseAngle(p.label)));
  if (known.some((k, i) => k === null && !isMystery(f.parts[i].label))) return null;
  const fractions = known.some((k) => k?.fraction);
  const w = new Writer(fractions);
  const T = q(total);
  let sumKnown = ZERO;
  for (const k of known) if (k) sumKnown = add(sumKnown, k.value);
  const u = sub(T, sumKnown);
  if (u.n <= 0) return null;
  const values = known.map((k) => (k ? k.value : u));
  for (const v of values) w.t(v);
  const ui = known.findIndex((k) => k === null);

  // Stage: the parts laid from the left end of the line (or the upright arm) going round.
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
    const mystery = i === ui;
    const tone = mystery ? 'u' : (['a', 'b', 'c'] as const)[Math.min(2, i > ui ? i - 1 : i)];
    items.push({ id: wid, kind: 'wedge', at: O, start: at, sweep: v, r: mystery ? 46 : 38, tone, measure: 'p' + i, arms: true });
    measures.push(mystery
      ? { id: 'p' + i, value: v, family: 'angle', unit: 'deg', unknown: true, ask: f.parts[i].label.trim(), on: { item: wid, wedge: true } }
      : { id: 'p' + i, value: v, family: 'angle', unit: 'deg', on: { item: wid, wedge: true } });
  });
  items.push({ id: 'meter', kind: 'meter', at: O, start: ZERO, total: T, r: total === 180 ? 106 : 112, measure: 'total' });
  measures.push({ id: 'total', value: T, family: 'angle', unit: 'deg', on: { item: 'meter', meter: true } });
  const stage = { w: W, h: H, map: IDENTITY, items, measures };

  const knownIdx = values.map((_, i) => i).filter((i) => i !== ui);
  const knownSaid = knownIdx.map((i) => w.deg(values[i]));
  const where = total === 180 ? 'on a straight line' : 'in a square corner';
  const L = 0;
  w.frame(L, {
    say: knownIdx.length === 1
      ? `Here is ${knownSaid[0]} ${where}. The other part is our mystery.`
      : `Here are ${listSaid(knownSaid)} ${where}. The part left over is our mystery.`,
    stage: [{ op: 'show', ids: [...items.filter((i) => i.kind !== 'meter').map((i) => i.id), ...measures.filter((m) => m.id !== 'total').map((m) => m.id)] }],
  });
  w.frame(L, {
    say: total === 180
      ? 'A straight line is a half turn. Watch the arm turn: 180°.'
      : 'A square corner is a quarter turn. Watch the arm turn: 90°.',
    stage: [{ op: 'sweep', meter: 'meter' }],
    ask: meterAsk(total, 'How much do all the parts make together?', total === 180
      ? 'Look at the line. Turning from one end of a straight line to the other is a half turn, 180°.'
      : 'Look at the corner. A square corner is a quarter turn, 90°.'),
  });

  // The working.
  let takeFrom: { v: Q; src: string; said: string };
  if (knownIdx.length === 1) {
    const k = knownIdx[0];
    takeFrom = { v: values[k], src: 'stage:p' + k, said: knownSaid[0] };
  } else {
    const c = chain(w, knownIdx.map((i) => values[i]), '+', 'k');
    const eqId = w.id('eq');
    const sId = w.id('s');
    const line = w.row('calc', [...c.pieces, op(eqId, '='), num(sId, sumKnown)]);
    const from: Record<string, string[]> = {};
    c.ids.forEach((tid, j) => { from[tid] = ['stage:p' + knownIdx[j]]; });
    w.frame(line, {
      say: `First add the parts we know: ${listSaid(knownSaid)}.`,
      show: [...c.ids, ...c.ops],
      from,
      stage: [{ op: 'light', ids: knownIdx.map((i) => 'p' + i) }],
    });
    w.frame(line, {
      say: knownIdx.length === 2
        ? `${w.say(values[knownIdx[0]])} plus ${w.say(values[knownIdx[1]])} is ${w.say(sumKnown)}.`
        : `Together they make ${w.say(sumKnown)}.`,
      show: [eqId, sId],
      from: { [sId]: [] },
    });
    takeFrom = { v: sumKnown, src: `L${line}:${sId}`, said: w.deg(sumKnown) };
  }
  const tT = w.id('t');
  const mOp = w.id('op');
  const tK = w.id('k');
  const eq2 = w.id('eq');
  const tU = w.id('u');
  const work = w.row('calc', [num(tT, T), op(mOp, '−'), num(tK, takeFrom.v), op(eq2, '='), num(tU, u)]);
  const other = total === 180 ? 360 : 180;
  const firstKnown = values[knownIdx[0]];
  const choices = [`${total} − ${w.t(takeFrom.v)}`, `${total} + ${w.t(takeFrom.v)}`,
    knownIdx.length > 1 ? `${total} − ${w.t(firstKnown)}` : `${other} − ${w.t(takeFrom.v)}`];
  w.frame(work, {
    say: knownIdx.length === 1
      ? `The whole turn is ${total}°. Take away the ${takeFrom.said} we know.`
      : `Take the ${takeFrom.said} away from the whole ${total}°.`,
    show: [tT, mOp, tK],
    from: { [tT]: ['stage:total'], [tK]: [takeFrom.src] },
    stage: [{ op: 'light', ids: knownIdx.length === 1 ? ['total', 'p' + knownIdx[0]] : ['total'] }],
    ask: {
      prompt: 'Which sum finds the mystery part?',
      choices,
      answer: 0,
      ifNot: `We know the whole, ${total}°, and the part we have. Take the part away from the whole: ${choices[0]}.`,
      replies: knownIdx.length > 1
        ? { 2: `Good try! Both parts we know take up room, so both come off. That is ${choices[0]}.` }
        : { 1: `Good try! Adding makes it bigger than the whole turn. The mystery part is what is left, so we take away.` },
    },
  });
  w.frame(work, {
    say: `${total} take away ${w.say(takeFrom.v)} is ${w.say(u)}.`,
    show: [eq2, tU],
    from: { [tU]: [] },
  });
  w.frame(work, {
    say: `So the mystery part is ${w.deg(u)}.`,
    stage: [{ op: 'reveal', measure: 'p' + ui, from: `L${work}:${tU}` }],
    ring: true,
  });

  // The check: every part back on the protractor.
  const all = chain(w, values, '+', 'c');
  const eq3 = w.id('eq');
  const tT2 = w.id('t');
  const check = w.row('check', [...all.pieces, op(eq3, '='), num(tT2, T)]);
  const from: Record<string, string[]> = {};
  all.ids.forEach((tid, i) => { from[tid] = ['stage:p' + i]; });
  w.frame(check, {
    say: 'Check: lay all the parts on the protractor.',
    show: [...all.ids, ...all.ops],
    from,
    stage: [{ op: 'fill', meter: 'meter', wedges: wedgeIds }],
  });
  w.frame(check, {
    say: `${listSaid(values.map((v) => w.say(v)))} make ${total}. They fill the ${total === 180 ? 'straight line' : 'square corner'} exactly.`,
    show: [eq3, tT2],
    from: { [tT2]: ['stage:total'] },
    tick: true,
  });

  return scene(id, 'angles', total === 180 ? 'Angles on a straight line' : 'Angles in a right angle', w, stage,
    [{ kind: 'sum', meter: 'meter', wedges: wedgeIds }], [total],
    { measure: 'p' + ui, value: u, family: 'angle', unit: 'deg' }, 'exact');
}

// ── The third angle of a triangle ─────────────────────────────────────────────

function buildAngleSum(id: string, f: TriangleFigure): GeoScene | null {
  const labels = [f.angles?.a, f.angles?.b, f.angles?.c];
  if (labels.filter((l) => isMystery(l)).length !== 1) return null;
  const parsed = labels.map((l) => (isMystery(l) ? null : parseAngle(l)));
  if (parsed.some((p, i) => p === null && !isMystery(labels[i]))) return null;
  const fractions = parsed.some((p) => p?.fraction);
  const w = new Writer(fractions);
  const T = q(180);
  const ui = parsed.findIndex((p) => p === null);
  let sumKnown = ZERO;
  for (const p of parsed) if (p) sumKnown = add(sumKnown, p.value);
  const u = sub(T, sumKnown);
  if (u.n <= 0) return null;
  const vals = parsed.map((p) => (p ? p.value : u)); // a (top), b (bottom left), c (bottom right)
  for (const v of vals) w.t(v);
  const [alpha, beta, gamma] = vals.map(toNumber);
  if (f.shape === 'right' && !eq(vals[1], q(90))) {
    // The figure draws the square corner at B: its label must say so.
    return null;
  }

  // Draw the triangle with its true angles: B bottom left, C bottom right, A on top.
  const rad = Math.PI / 180;
  const ab = Math.sin(gamma * rad) / Math.sin(alpha * rad);
  const A0: Pt = [ab * Math.cos(beta * rad), ab * Math.sin(beta * rad)];
  const xs = [A0[0], 0, 1];
  const ys = [A0[1], 0, 0];
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const maxY = Math.max(...ys);
  const box = { x: 16, y: 12, w: 170, h: 122 };
  const s = Math.min(box.w / (maxX - minX), box.h / maxY);
  const ox = box.x + (box.w - (maxX - minX) * s) / 2 - minX * s;
  const base = box.y + box.h;
  const P = (p: Pt): Pt => [round3(ox + p[0] * s), round3(base - p[1] * s)];
  const A = P(A0);
  const B = P([0, 0]);
  const C = P([1, 0]);
  const shortest = Math.min(dist(A, B), dist(B, C), dist(C, A));
  const r = Math.max(12, Math.min(22, shortest * 0.28));

  const O: Pt = [262, 128];
  const items: StageItem[] = [
    { id: 'tri', kind: 'poly', pts: [A, B, C], role: 'figure', rightAngles: f.shape === 'right' ? [1] : undefined },
    { id: 'wA', kind: 'wedge', at: A, start: add(q(180), vals[1]), sweep: vals[0], r, tone: ui === 0 ? 'u' : 'a', measure: 'a', to: { at: O, start: vals[2], r: 44 } },
    { id: 'wB', kind: 'wedge', at: B, start: ZERO, sweep: vals[1], r, tone: ui === 1 ? 'u' : 'b', measure: 'b', to: { at: O, start: sub(T, vals[1]), r: 44 } },
    { id: 'wC', kind: 'wedge', at: C, start: sub(T, vals[2]), sweep: vals[2], r, tone: ui === 2 ? 'u' : 'c', measure: 'c', to: { at: O, start: ZERO, r: 44 } },
    { id: 'line', kind: 'seg', from: [196, 128], to: [330, 128] },
    { id: 'meter', kind: 'meter', at: O, start: ZERO, total: T, r: 60, measure: 'total' },
  ];
  const names = ['a', 'b', 'c'];
  const measures: Measure[] = vals.map((v, i) => (i === ui
    ? { id: names[i], value: v, family: 'angle', unit: 'deg', unknown: true, ask: (labels[i] ?? '?').trim(), on: { item: 'tri', corner: i } }
    : { id: names[i], value: v, family: 'angle', unit: 'deg', on: { item: 'tri', corner: i } }));
  measures.push({ id: 'total', value: T, family: 'angle', unit: 'deg', on: { item: 'meter', meter: true } });
  const stage = { w: W, h: H, map: IDENTITY, items, measures };

  const knownIdx = [0, 1, 2].filter((i) => i !== ui);
  const ks = knownIdx.map((i) => vals[i]);
  const ksSaid = ks.map((v) => w.say(v));
  w.frame(0, {
    say: `Here is our triangle. Two of its angles are ${w.deg(ks[0])} and ${w.deg(ks[1])}. The third is our mystery.`,
    stage: [{ op: 'show', ids: ['tri', 'wA', 'wB', 'wC', 'a', 'b', 'c'] }],
  });
  w.frame(0, {
    say: 'Tear off the three corners and lay them side by side. They make a straight line, 180°.',
    stage: [{ op: 'show', ids: ['line'] }, { op: 'tear', ids: ['wA', 'wB', 'wC'] }, { op: 'sweep', meter: 'meter' }],
    ask: meterAsk(180, 'If we tear off the three corners and put them together, how much do they make?',
      'The three corners always make a straight line, and a straight line is a half turn, 180°.'),
  });

  const c = chain(w, ks, '+', 'k');
  const e1 = w.id('eq');
  const sId = w.id('s');
  const l1 = w.row('calc', [...c.pieces, op(e1, '='), num(sId, sumKnown)]);
  w.frame(l1, {
    say: `First add the two angles we know: ${ksSaid[0]} and ${ksSaid[1]}.`,
    show: [...c.ids, ...c.ops],
    from: { [c.ids[0]]: ['stage:' + names[knownIdx[0]]], [c.ids[1]]: ['stage:' + names[knownIdx[1]]] },
    stage: [{ op: 'light', ids: knownIdx.map((i) => names[i]) }],
  });
  w.frame(l1, { say: `${ksSaid[0]} plus ${ksSaid[1]} is ${w.say(sumKnown)}.`, show: [e1, sId], from: { [sId]: [] } });

  const tT = w.id('t');
  const mOp = w.id('op');
  const tS = w.id('k');
  const e2 = w.id('eq');
  const tU = w.id('u');
  const l2 = w.row('calc', [num(tT, T), op(mOp, '−'), num(tS, sumKnown), op(e2, '='), num(tU, u)]);
  const choices = [`180 − ${w.t(sumKnown)}`, `180 + ${w.t(sumKnown)}`, `180 − ${w.t(ks[0])}`];
  w.frame(l2, {
    say: `Take that away from the whole 180°.`,
    show: [tT, mOp, tS],
    from: { [tT]: ['stage:total'], [tS]: [`L${l1}:${sId}`] },
    stage: [{ op: 'light', ids: ['total'] }],
    ask: {
      prompt: 'Which sum finds the third angle?',
      choices,
      answer: 0,
      ifNot: `The two angles we know use up ${w.say(sumKnown)} of the 180°. What is left is ${choices[0]}.`,
      replies: { 2: `Good try! Both angles we know take up room on the line, so both come off. That is ${choices[0]}.` },
    },
  });
  w.frame(l2, { say: `180 take away ${w.say(sumKnown)} is ${w.say(u)}.`, show: [e2, tU], from: { [tU]: [] } });
  w.frame(l2, {
    say: `So the third angle is ${w.deg(u)}.`,
    stage: [{ op: 'reveal', measure: names[ui], from: `L${l2}:${tU}` }],
    ring: true,
  });

  const all = chain(w, vals, '+', 'c');
  const e3 = w.id('eq');
  const tT2 = w.id('t');
  const l3 = w.row('check', [...all.pieces, op(e3, '='), num(tT2, T)]);
  w.frame(l3, {
    say: 'Check: the three corners fill the straight line.',
    show: [...all.ids, ...all.ops],
    from: { [all.ids[0]]: ['stage:a'], [all.ids[1]]: ['stage:b'], [all.ids[2]]: ['stage:c'] },
    stage: [{ op: 'fill', meter: 'meter', wedges: ['wA', 'wB', 'wC'] }],
  });
  w.frame(l3, {
    say: `${listSaid(vals.map((v) => w.say(v)))} make 180 exactly.`,
    show: [e3, tT2],
    from: { [tT2]: ['stage:total'] },
    tick: true,
  });

  return scene(id, 'angleSum', 'The angles of a triangle', w, stage,
    [{ kind: 'angles', poly: 'tri', corners: ['a', 'b', 'c'] }, { kind: 'sum', meter: 'meter', wedges: ['wA', 'wB', 'wC'], torn: true }],
    [180], { measure: names[ui], value: u, family: 'angle', unit: 'deg' }, 'exact');
}

// ── Rectangles and squares: area and perimeter ───────────────────────────────

/**
 * Fit a shape of size (a × b) model units into a box, to scale when it can be seen, else a fair sketch.
 * The box uses the whole stage between the labels (one above, one below, one each side), and a very
 * thin or very flat shape is widened (or heightened) to a sketch so its labels and pieces stay readable.
 * `keepExact` keeps it to scale whatever its shape (rows of unit squares are only drawn to scale).
 */
export function fit(a: Q, b: Q, box: { x: number; y: number; w: number; h: number }, minW: number, minH: number, keepExact = false) {
  const an = toNumber(a);
  const bn = toNumber(b);
  const s = Math.min(box.w / an, box.h / bn);
  let wpx = an * s;
  let hpx = bn * s;
  let exact = true;
  if (!keepExact && (wpx < minW || hpx < minH)) {
    exact = false;
    wpx = Math.max(wpx, minW);
    hpx = Math.max(hpx, minH);
  }
  const sx = exact ? s : wpx / an;
  const sy = exact ? s : hpx / bn;
  return { exact, s, map: { ox: box.x + (box.w - wpx) / 2, oy: box.y + (box.h - hpx) / 2, sx, sy } };
}

function buildRect(id: string, f: RectangleFigure, kind: 'rectArea' | 'rectPerimeter'): GeoScene | null {
  let L: { value: Q; unit: Unit; fraction: boolean } | null;
  let B: { value: Q; unit: Unit; fraction: boolean } | null;
  const square = !!f.square;
  if (square) {
    const a = parseLength(f.length);
    const b = parseLength(f.breadth);
    if (f.length !== undefined && !a) return null;
    if (f.breadth !== undefined && !b) return null;
    L = a ?? b;
    if (a && b && (!eq(a.value, b.value) || a.unit !== b.unit)) return null;
    B = L;
  } else {
    L = parseLength(f.length);
    B = parseLength(f.breadth);
  }
  if (!L || !B || L.unit !== B.unit) return null;
  const unit = L.unit;
  const w = new Writer(L.fraction || B.fraction);
  const lv = L.value;
  const bv = B.value;
  w.t(lv);
  w.t(bv);
  const area = mul(lv, bv);
  const perim = square ? mul(q(4), lv) : mul(q(2), add(lv, bv));
  const result = kind === 'rectArea' ? area : perim;
  // More than two decimal places is not a Grade 5 answer to show on a board.
  if (mul(result, q(100)).d !== 1) return null;
  w.t(result);

  const lw = toNumber(lv);
  const bh = toNumber(bv);
  const cx = exactCoord(lw);
  const cy = exactCoord(bh);
  if (!cx || !cy) return null;
  // Rows of unit squares when, on the first stage layout (228 × 96, to scale only from 30 × 22 px), a square
  // would be at least 8 px. The choice stays on that measure, so drawing bigger never changes which
  // lessons count squares.
  const s0 = Math.min(228 / lw, 96 / bh);
  const grid = kind === 'rectArea' && Number.isInteger(lw) && Number.isInteger(bh) && lw <= 30 && bh <= 30 && s0 >= 8 && lw * s0 >= 30 && bh * s0 >= 22;
  const placed = fit(lv, bv, RECT_BOX, 56, 34, grid);
  const items: StageItem[] = [{ id: 'rect', kind: 'poly', pts: [[0, 0], [lw, 0], [lw, bh], [0, bh]], role: 'figure', rightAngles: [0, 1, 2, 3] }];
  if (grid) items.push({ id: 'grid', kind: 'grid', poly: 'rect', cols: lw, rows: bh });
  if (kind === 'rectPerimeter') items.push({ id: 'walker', kind: 'walker', poly: 'rect' });
  const fam: Family = 'length';
  const m = (mid: string, v: Q, edge: number, hidden = false): Measure => ({ id: mid, value: v, family: fam, unit, on: { item: 'rect', edge }, ...(hidden ? { hidden: true } : {}) });
  const measures: Measure[] = [m('len', lv, 0), m('wid', bv, 3)];
  if (kind === 'rectPerimeter') measures.push(m('len2', lv, 2, true), m('wid2', bv, 1, true));
  measures.push(kind === 'rectArea'
    ? { id: 'res', value: area, family: 'area', unit, unknown: true, ask: 'Area = ?', on: { item: 'rect', inside: true } }
    : { id: 'res', value: perim, family: 'length', unit, unknown: true, ask: 'Perimeter = ?', on: { item: 'rect', inside: true } });
  const stage = { w: W, h: H, map: placed.map, items, measures };

  const u = unitSaid('length', unit);
  const ls = w.say(lv);
  const bs = w.say(bv);
  const shape = square ? 'square' : 'rectangle';
  const intro = square ? `Here is our square. Each side is ${ls} ${u}.` : `Here is our rectangle: ${ls} ${u} long and ${bs} ${u} wide.`;
  const claims: Claim[] = [{ kind: 'sides', poly: 'rect', edges: kind === 'rectPerimeter' ? ['len', 'wid2', 'len2', 'wid'] : ['len', null, null, 'wid'] }];

  if (kind === 'rectArea') {
    w.frame(0, { say: intro + ' Its area is the space inside.', stage: [{ op: 'show', ids: ['rect', 'len', 'wid', 'res'] }] });
    if (grid) {
      claims.push({ kind: 'squares', grid: 'grid', length: 'len', breadth: 'wid' });
      w.frame(0, { say: `Fill it with squares of 1 ${u.replace(/s$/, '')}. One row along the top holds ${ls} squares.`, stage: [{ op: 'rows', grid: 'grid', upTo: 1 }, { op: 'light', ids: ['len'] }] });
      w.frame(0, { say: `There is room for ${bs} rows.`, stage: [{ op: 'rows', grid: 'grid', upTo: bh }, { op: 'light', ids: ['wid'] }] });
    }
    const a1 = w.id('n');
    const x1 = w.id('op');
    const a2 = w.id('n');
    const e1 = w.id('eq');
    const r1 = w.id('r');
    const l1 = w.row('calc', [num(a1, lv), op(x1, '×'), num(a2, bv), op(e1, '='), num(r1, area)]);
    const choices = square ? [`${w.t(lv)} × ${w.t(lv)}`, `${w.t(lv)} + ${w.t(lv)}`, `4 × ${w.t(lv)}`]
      : [`${w.t(lv)} × ${w.t(bv)}`, `${w.t(lv)} + ${w.t(bv)}`, `2 × (${w.t(lv)} + ${w.t(bv)})`];
    w.frame(l1, {
      say: grid
        ? (square ? `${bs} rows of ${ls} squares: ${ls} times ${bs}.` : `${bs} rows of ${ls} squares: ${ls} times ${bs}.`)
        : (square ? `Area is side times side: ${ls} times ${bs}.` : `Area is length times breadth: ${ls} times ${bs}.`),
      show: [a1, x1, a2],
      from: { [a1]: ['stage:len'], [a2]: ['stage:wid'] },
      stage: [{ op: 'light', ids: ['len', 'wid'] }],
      ask: {
        prompt: grid ? 'How do we count all the squares quickly?' : `How do we find the space inside the ${shape}?`,
        choices,
        answer: 0,
        ifNot: 'The space inside is made of equal rows of squares, so we multiply: squares in a row, times the number of rows.',
        replies: {
          1: 'Good try! Adding counts only along the edges. We want every square inside, so we multiply.',
          2: 'Good try! That is the walk round the edge, the perimeter. The space inside is rows times squares in a row.',
        },
        miss: { 1: { kind: 'light', ids: ['len', 'wid'] }, 2: { kind: 'light', ids: ['rect'] } },
      },
    });
    w.frame(l1, { say: `${ls} times ${bs} is ${w.say(area)}.`, show: [e1, r1], from: { [r1]: [] } });
    w.frame(l1, {
      say: `So the area is ${w.say(area)} ${unitSaid('area', unit)}.`,
      stage: [{ op: 'reveal', measure: 'res', from: `L${l1}:${r1}` }],
      ring: true,
    });
    if (grid && !square) {
      const c1 = w.id('n');
      const cx1 = w.id('op');
      const c2 = w.id('n');
      const ce = w.id('eq');
      const cr = w.id('r');
      const l2 = w.row('check', [num(c1, bv), op(cx1, '×'), num(c2, lv), op(ce, '='), num(cr, area)]);
      w.frame(l2, {
        say: `Check: count it the other way, ${ls} columns of ${bs}.`,
        show: [c1, cx1, c2],
        from: { [c1]: ['stage:wid'], [c2]: ['stage:len'] },
        stage: [{ op: 'columns', grid: 'grid' }],
      });
      w.frame(l2, { say: `${bs} times ${ls} is ${w.say(area)} again. It matches.`, show: [ce, cr], from: { [cr]: [`L${l1}:${r1}`] }, tick: true });
    } else {
      const c1 = w.id('n');
      const cd = w.id('op');
      const c2 = w.id('n');
      const ce = w.id('eq');
      const cr = w.id('r');
      const l2 = w.row('check', [num(c1, area), op(cd, '÷'), num(c2, bv), op(ce, '='), num(cr, lv)]);
      const back = square ? 'the side' : 'the length';
      w.frame(l2, {
        say: `Check: ${w.say(area)} divided by ${bs} should give back ${back}.`,
        show: [c1, cd, c2],
        from: { [c1]: [`L${l1}:${r1}`], [c2]: ['stage:wid'] },
        stage: [{ op: 'light', ids: ['res', 'wid'] }],
      });
      w.frame(l2, {
        say: `${w.say(area)} divided by ${bs} is ${ls}, ${back}. It matches.`,
        show: [ce, cr],
        from: { [cr]: ['stage:len'] },
        stage: [{ op: 'light', ids: ['len'] }],
        tick: true,
      });
    }
    return scene(id, 'rectArea', square ? 'Area of a square' : 'Area of a rectangle', w, stage, claims, [],
      { measure: 'res', value: area, family: 'area', unit }, placed.exact ? 'exact' : 'sketch');
  }

  // Perimeter: walk round the edge.
  claims.push({ kind: 'walk', walker: 'walker', poly: 'rect', edges: ['len', 'wid2', 'len2', 'wid'] });
  w.frame(0, { say: intro + ' Its perimeter is the walk all the way round.', stage: [{ op: 'show', ids: ['rect', 'len', 'wid', 'res'] }] });
  w.frame(0, {
    say: square ? `All four sides of a square are equal, ${ls} ${u} each.` : `Opposite sides are equal, so the other two sides are ${ls} ${u} and ${bs} ${u} too.`,
    stage: [{ op: 'show', ids: ['len2', 'wid2'] }],
  });
  const n1 = w.id('n');
  const o1 = w.id('op');
  const n2 = w.id('n');
  const o2 = w.id('op');
  const n3 = w.id('n');
  const o3 = w.id('op');
  const n4 = w.id('n');
  const e1 = w.id('eq');
  const r1 = w.id('r');
  const l1 = w.row('calc', [num(n1, lv), op(o1, '+'), num(n2, bv), op(o2, '+'), num(n3, lv), op(o3, '+'), num(n4, bv), op(e1, '='), num(r1, perim)]);
  const t4 = `${w.t(lv)} + ${w.t(bv)} + ${w.t(lv)} + ${w.t(bv)}`;
  const choices = [t4, `${w.t(lv)} + ${w.t(bv)}`, `${w.t(lv)} × ${w.t(bv)}`];
  w.frame(l1, {
    say: `Walk along the top, ${ls}, then down the side, ${bs}.`,
    show: [n1, o1, n2],
    from: { [n1]: ['stage:len'], [n2]: ['stage:wid2'] },
    stage: [{ op: 'walk', walker: 'walker', edges: [0, 1] }],
    ask: {
      prompt: 'Which sum takes us all the way round?',
      choices,
      answer: 0,
      ifNot: 'The walk goes along all four sides, so we add all four.',
      replies: {
        1: 'Good try! That only takes us halfway round. The walk goes along all four sides.',
        2: 'Good try! Multiplying fills the inside, that is the area. The walk adds up the sides.',
      },
      miss: { 1: { kind: 'light', ids: ['len', 'wid2'] }, 2: { kind: 'spill' } },
    },
  });
  w.frame(l1, {
    say: `Along the bottom, ${ls}, and back up, ${bs}.`,
    show: [o2, n3, o3, n4],
    from: { [n3]: ['stage:len2'], [n4]: ['stage:wid'] },
    stage: [{ op: 'walk', walker: 'walker', edges: [2, 3] }],
  });
  w.frame(l1, { say: `${ls} plus ${bs} plus ${ls} plus ${bs} is ${w.say(perim)}.`, show: [e1, r1], from: { [r1]: [] } });
  w.frame(l1, {
    say: `So the perimeter is ${w.say(perim)} ${u}.`,
    stage: [{ op: 'reveal', measure: 'res', from: `L${l1}:${r1}` }],
    ring: true,
  });
  if (square) {
    const c1 = w.id('n');
    const cx = w.id('op');
    const c2 = w.id('n');
    const ce = w.id('eq');
    const cr = w.id('r');
    const l2 = w.row('check', [num(c1, q(4)), op(cx, '×'), num(c2, lv), op(ce, '='), num(cr, perim)]);
    w.frame(l2, {
      say: `Check: 4 equal sides, so 4 times ${ls}.`,
      show: [c1, cx, c2],
      from: { [c1]: ['rule'], [c2]: ['stage:len'] },
      stage: [{ op: 'light', ids: ['len', 'wid', 'len2', 'wid2'] }],
    });
    w.frame(l2, { say: `That is ${w.say(perim)} again. It matches.`, show: [ce, cr], from: { [cr]: [`L${l1}:${r1}`] }, tick: true });
  } else {
    const c1 = w.id('n');
    const cx = w.id('op');
    const ob = w.id('br');
    const c2 = w.id('n');
    const cp = w.id('op');
    const c3 = w.id('n');
    const cb = w.id('br');
    const ce = w.id('eq');
    const cr = w.id('r');
    const l2 = w.row('check', [num(c1, q(2)), op(cx, '×'), { id: ob, open: true }, num(c2, lv), op(cp, '+'), num(c3, bv), { id: cb, close: true }, op(ce, '='), num(cr, perim)]);
    w.frame(l2, {
      say: 'Check: one length and one breadth, then double it.',
      show: [c1, cx, ob, c2, cp, c3, cb],
      from: { [c1]: ['rule'], [c2]: ['stage:len'], [c3]: ['stage:wid'] },
      stage: [{ op: 'light', ids: ['len', 'wid'] }],
    });
    w.frame(l2, { say: `That comes to ${w.say(perim)} again. It matches.`, show: [ce, cr], from: { [cr]: [`L${l1}:${r1}`] }, tick: true });
  }
  return scene(id, 'rectPerimeter', square ? 'Perimeter of a square' : 'Perimeter of a rectangle', w, stage, claims, [square ? 4 : 2],
    { measure: 'res', value: perim, family: 'length', unit }, placed.exact ? 'exact' : 'sketch');
}

// ── Triangle area: box it in ──────────────────────────────────────────────────

function buildTriArea(id: string, f: TriangleFigure): GeoScene | null {
  let base: ReturnType<typeof parseLength>;
  let height: ReturnType<typeof parseLength>;
  let hyp: ReturnType<typeof parseLength> = null;
  let right = false;
  if (f.height !== undefined) {
    base = parseLength(f.sides?.bc);
    height = parseLength(f.height);
    if (f.sides?.ab !== undefined || f.sides?.ca !== undefined) return null;
  } else if (f.shape === 'right') {
    right = true;
    base = parseLength(f.sides?.bc);
    height = parseLength(f.sides?.ab);
    if (f.sides?.ca !== undefined) {
      hyp = parseLength(f.sides.ca);
      if (!hyp) return null;
    }
  } else return null;
  if (!base || !height || base.unit !== height.unit || (hyp && hyp.unit !== base.unit)) return null;
  const b = base.value;
  const h = height.value;
  if (hyp && !eq(add(mul(b, b), mul(h, h)), mul(hyp.value, hyp.value))) return null;
  const unit = base.unit;
  const w = new Writer(base.fraction || height.fraction);
  const boxArea = mul(b, h);
  const area = div(boxArea, q(2));
  for (const v of [b, h, boxArea, area]) w.t(v);
  if (mul(area, q(100)).d !== 1) return null;

  // The apex: over the base, two fifths along (half way for an isosceles triangle), or at the square corner.
  const pQ = right ? ZERO : f.shape === 'isosceles' || f.shape === 'equilateral' ? div(b, q(2)) : mul(b, q(2, 5));
  const bn = toNumber(b);
  const hn = toNumber(h);
  const p = toNumber(pQ);
  const pts: Pt[] = [[p, 0], [bn, hn], [0, hn]];
  const items: StageItem[] = [{ id: 'tri', kind: 'poly', pts, role: 'figure', rightAngles: right ? [2] : undefined }];
  if (!right) items.push({ id: 'hgt', kind: 'seg', from: [p, 0], to: [p, hn], dashed: true });
  items.push({ id: 'box', kind: 'poly', pts: [[0, 0], [bn, 0], [bn, hn], [0, hn]], role: 'box' });
  const pieces: string[] = [];
  if (cmp(pQ, ZERO) > 0) {
    items.push({ id: 'cornerL', kind: 'poly', pts: [[0, 0], [p, 0], [0, hn]], role: 'piece', turn: { about: [p / 2, hn / 2] } });
    pieces.push('cornerL');
  }
  if (cmp(pQ, b) < 0) {
    items.push({ id: 'cornerR', kind: 'poly', pts: [[p, 0], [bn, 0], [bn, hn]], role: 'piece', turn: { about: [(p + bn) / 2, hn / 2] } });
    pieces.push('cornerR');
  }
  for (const it of items) {
    const all: Pt[] = it.kind === 'poly' ? [...it.pts, ...(it.turn ? [it.turn.about] : [])] : it.kind === 'seg' ? [it.from, it.to] : [];
    for (const pt of all) if (!exactCoord(pt[0]) || !exactCoord(pt[1])) return null;
  }
  const measures: Measure[] = [
    { id: 'base', value: b, family: 'length', unit, on: { item: 'tri', edge: 1 } },
    { id: 'height', value: h, family: 'length', unit, on: right ? { item: 'tri', edge: 2 } : { item: 'hgt', seg: true } },
  ];
  if (hyp) measures.push({ id: 'hyp', value: hyp.value, family: 'length', unit, on: { item: 'tri', edge: 0 } });
  measures.push(
    { id: 'boxArea', value: boxArea, family: 'area', unit, hidden: true, prefix: 'Box = ', on: { item: 'box', edge: 0 } },
    { id: 'res', value: area, family: 'area', unit, unknown: true, ask: 'Area = ?', on: { item: 'tri', inside: true } },
  );
  const placed = fit(b, h, TRI_BOX, 60, 40);
  const stage = { w: W, h: H, map: placed.map, items, measures };

  const u = unitSaid('length', unit);
  const bs = w.say(b);
  const hs = w.say(h);
  const shown = ['tri', ...(right ? [] : ['hgt']), 'base', 'height', ...(hyp ? ['hyp'] : []), 'res'];
  w.frame(0, {
    say: right
      ? `Here is our right-angled triangle. Its base is ${bs} ${u} and its height, the upright side, is ${hs} ${u}.`
      : `Here is our triangle. Its base is ${bs} ${u} and its height is ${hs} ${u}.`,
    stage: [{ op: 'show', ids: shown }],
  });
  w.frame(0, { say: 'Box it in: a rectangle with the same base and the same height.', stage: [{ op: 'show', ids: ['box'] }] });

  const a1 = w.id('n');
  const x1 = w.id('op');
  const a2 = w.id('n');
  const e1 = w.id('eq');
  const r1 = w.id('r');
  const l1 = w.row('calc', [num(a1, b), op(x1, '×'), num(a2, h), op(e1, '='), num(r1, boxArea)]);
  const bt = w.t(b);
  const ht = w.t(h);
  w.frame(l1, {
    say: `The box is ${bs} by ${hs}, so its area is ${bs} times ${hs}.`,
    show: [a1, x1, a2],
    from: { [a1]: ['stage:base'], [a2]: ['stage:height'] },
    stage: [{ op: 'light', ids: ['base', 'height'] }],
    ask: {
      prompt: 'How do we find the area of the box?',
      choices: [`${bt} × ${ht}`, `${bt} + ${ht}`, `2 × (${bt} + ${ht})`],
      answer: 0,
      ifNot: 'The space inside a rectangle is its length times its breadth. Here that is base times height.',
      replies: {
        1: 'Good try! Adding the sides is for the walk round the edge. The space inside is length times breadth.',
        2: 'Good try! That is the walk round the box, its perimeter. We want the space inside.',
      },
    },
  });
  w.frame(l1, { say: `${bs} times ${hs} is ${w.say(boxArea)}.`, show: [e1, r1], from: { [r1]: [] } });
  w.frame(l1, {
    say: `That is the whole box: ${w.say(boxArea)} ${unitSaid('area', unit)}.`,
    stage: [{ op: 'reveal', measure: 'boxArea', from: `L${l1}:${r1}` }],
  });

  const d1 = w.id('n');
  const dv = w.id('op');
  const d2 = w.id('n');
  const e2 = w.id('eq');
  const r2 = w.id('r');
  const l2 = w.row('calc', [num(d1, boxArea), op(dv, '÷'), num(d2, q(2)), op(e2, '='), num(r2, area)]);
  const two = pieces.length === 2;
  w.frame(l2, {
    say: two ? 'Look at the two corners of the box outside the triangle.' : 'Look at the part of the box outside the triangle.',
    stage: [{ op: 'show', ids: pieces }, { op: 'light', ids: pieces }],
  });
  w.frame(l2, {
    say: two ? 'Turn each one over. Together they fit exactly on the triangle!' : 'Turn it over. It fits exactly on the triangle!',
    stage: [{ op: 'turn', ids: pieces }],
  });
  const bat = w.t(boxArea);
  w.frame(l2, {
    say: `The triangle is half the box: ${w.say(boxArea)} divided by 2.`,
    show: [d1, dv, d2],
    from: { [d1]: [`L${l1}:${r1}`], [d2]: ['rule'] },
    stage: [{ op: 'light', ids: ['boxArea'] }],
    ask: {
      prompt: 'So how much of the box does the triangle cover?',
      choices: [`half: ${bat} ÷ 2`, `all of it: ${bat}`, `double: ${bat} × 2`],
      answer: 0,
      ifNot: `The triangle and the ${two ? 'corners' : 'part outside'} are the same size, so the triangle is half the box: ${bat} ÷ 2.`,
      replies: {
        1: `Good try! ${bat} is the whole box, ${two ? 'corners' : 'the part outside'} and all. The triangle is only half of it.`,
        2: 'Good try! The triangle is smaller than the box, not bigger. It is half.',
      },
      miss: { 1: { kind: 'spill' } },
    },
  });
  w.frame(l2, { say: `${w.say(boxArea)} divided by 2 is ${w.say(area)}.`, show: [e2, r2], from: { [r2]: [] } });
  w.frame(l2, {
    say: `So the area of the triangle is ${w.say(area)} ${unitSaid('area', unit)}.`,
    stage: [{ op: 'reveal', measure: 'res', from: `L${l2}:${r2}` }],
    ring: true,
  });

  const k1 = w.id('n');
  const kp = w.id('op');
  const k2 = w.id('n');
  const e3 = w.id('eq');
  const r3 = w.id('r');
  const l3 = w.row('check', [num(k1, area), op(kp, '+'), num(k2, area), op(e3, '='), num(r3, boxArea)]);
  w.frame(l3, {
    say: `Check: the triangle is ${w.say(area)}, and the ${two ? 'corners together are' : 'part outside is'} ${w.say(area)} too.`,
    show: [k1, kp, k2],
    from: { [k1]: [`L${l2}:${r2}`], [k2]: [`L${l2}:${r2}`] },
    stage: [{ op: 'light', ids: ['tri', ...pieces] }],
  });
  w.frame(l3, {
    say: `${w.say(area)} and ${w.say(area)} make ${w.say(boxArea)}, the whole box.`,
    show: [e3, r3],
    // From the box's own label, which is always in sight (its row of working may have scrolled up).
    from: { [r3]: ['stage:boxArea'] },
    stage: [{ op: 'light', ids: ['box', 'boxArea'] }],
    tick: true,
  });

  return scene(id, 'triArea', 'Area of a triangle', w, stage,
    [
      { kind: 'sides', poly: 'tri', edges: right ? [hyp ? 'hyp' : null, 'base', 'height'] : [null, 'base', null] },
      { kind: 'half', part: 'tri', whole: 'box' },
      { kind: 'fits', pieces, target: 'tri' },
    ],
    [2], { measure: 'res', value: area, family: 'area', unit }, placed.exact ? 'exact' : 'sketch');
}

export function round3(x: number): number {
  return Math.round(x * 1000) / 1000;
}

export function dist(a: Pt, b: Pt): number {
  return Math.hypot(a[0] - b[0], a[1] - b[1]);
}
