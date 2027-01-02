/**
 * A rectangle's other side back from its area (Grade 4, design/living-maths/G4-PLAN.md): the area
 * is the length times the breadth, so the side the question does not give is the area divided by
 * the side it gives. Deterministic: no model, no randomness, exact fractions.
 *
 * The rectangle is drawn with both sides as long as their labels (the 'sides' claim, ./checks.ts),
 * the area written inside it. The check multiplies the two sides back to the area. Returns null
 * for anything it cannot teach truthfully (a side it cannot write or draw).
 */

import { div, mul, q, toNumber, type Q } from '../build/rational';
import { fit, H, num, op, scene, W, Writer } from './build';
import { exactCoord, unitSaid } from './numbers';
import type { Claim, GeoScene, Measure, StageItem, Unit } from './types';

const RECT_BOX = { x: 50, y: 22, w: 240, h: 104 };

export interface G4RectBackInput {
  id: string;
  unit: Unit;
  fraction: boolean;
  area: Q;
  known: Q;
  knownIs: 'length' | 'breadth';
}

function buildUnsafe(input: G4RectBackInput): GeoScene | null {
  const { area: A, known: K, unit } = input;
  if (A.n <= 0 || K.n <= 0) return null;
  const other = div(A, K);
  if (mul(other, q(100)).d !== 1) return null;
  const [L, B] = input.knownIs === 'length' ? [K, other] : [other, K];
  const lw = toNumber(L);
  const bh = toNumber(B);
  if (!exactCoord(lw) || !exactCoord(bh)) return null;
  const w = new Writer(input.fraction);
  for (const v of [A, K, other]) w.t(v);
  const placed = fit(L, B, RECT_BOX, 56, 34);
  const items: StageItem[] = [{ id: 'rect', kind: 'poly', pts: [[0, 0], [lw, 0], [lw, bh], [0, bh]], role: 'figure', rightAngles: [0, 1, 2, 3] }];
  const knownId = input.knownIs === 'length' ? 'len' : 'wid';
  const otherId = input.knownIs === 'length' ? 'wid' : 'len';
  const side = (id: string, v: Q, edge: number): Measure => ({ id, value: v, family: 'length', unit, on: { item: 'rect', edge }, ...(id === otherId ? { unknown: true, ask: '?' } : {}) });
  const measures: Measure[] = [
    side('len', L, 0),
    side('wid', B, 3),
    { id: 'area', value: A, family: 'area', unit, prefix: 'Area = ', on: { item: 'rect', inside: true } },
  ];
  const stage = { w: W, h: H, map: placed.map, items, measures };
  const claims: Claim[] = [{ kind: 'sides', poly: 'rect', edges: ['len', null, null, 'wid'] }];

  const u = unitSaid('length', unit);
  const au = unitSaid('area', unit);
  const As = w.say(A);
  const At = w.t(A);
  const Ks = w.say(K);
  const Kt = w.t(K);
  const knownWord = input.knownIs;
  const otherWord = input.knownIs === 'length' ? 'breadth' : 'length';
  w.frame(0, { say: `Here is our rectangle. Its ${knownWord} is ${Ks} ${u}, and its area is ${As} ${au}.`, stage: [{ op: 'show', ids: ['rect', 'len', 'wid', 'area'] }] });
  const a1 = w.id('n'); const d1 = w.id('op'); const k1 = w.id('n'); const e1 = w.id('eq'); const r1 = w.id('r');
  const l1 = w.row('calc', [num(a1, A), op(d1, '÷'), num(k1, K), op(e1, '='), num(r1, other)]);
  const choices = [`${At} ÷ ${Kt}`, `${At} − ${Kt}`, `${At} × ${Kt}`];
  w.frame(l1, {
    say: `Area is length times breadth. So ${Ks} times the ${otherWord} makes ${As}.`,
    show: [a1, d1, k1],
    from: { [a1]: ['stage:area'], [k1]: [`stage:${knownId}`] },
    stage: [{ op: 'light', ids: ['area', knownId] }],
    ask: {
      prompt: `Which sum gives the ${otherWord}?`,
      choices,
      answer: 0,
      ifNot: `${Kt} times the ${otherWord} makes ${At}, so the ${otherWord} is ${At} shared into ${Kt} equal parts: ${choices[0]}.`,
      replies: {
        1: `Good try! Taking away does not undo times. To undo times, we divide.`,
        2: `Good try! Multiplying makes it bigger still. To undo times, we divide.`,
      },
    },
  });
  w.frame(l1, { say: `${As} divided by ${Ks} is ${w.say(other)}.`, show: [e1, r1], from: { [r1]: [] } });
  w.frame(l1, { say: `So the ${otherWord} is ${w.say(other)} ${u}.`, stage: [{ op: 'reveal', measure: otherId, from: `L${l1}:${r1}` }], ring: true });
  const c1 = w.id('n'); const cx = w.id('op'); const c2 = w.id('n'); const ce = w.id('eq'); const cr = w.id('r');
  const l2 = w.row('check', [num(c1, K), op(cx, '×'), num(c2, other), op(ce, '='), num(cr, A)]);
  w.frame(l2, { say: `Check: ${Ks} times ${w.say(other)}.`, show: [c1, cx, c2], from: { [c1]: [`stage:${knownId}`], [c2]: [`stage:${otherId}`] }, stage: [{ op: 'light', ids: ['len', 'wid'] }] });
  w.frame(l2, { say: `That is ${As}, the area. It matches.`, show: [ce, cr], from: { [cr]: ['stage:area'] }, stage: [{ op: 'light', ids: ['area'] }], tick: true });
  return scene(input.id, 'rectBack', `The ${otherWord} of a rectangle`, w, stage, claims, [],
    { measure: otherId, value: other, family: 'length', unit }, placed.exact ? 'exact' : 'sketch');
}

export function buildG4RectBack(input: G4RectBackInput): GeoScene | null {
  try {
    return buildUnsafe(input);
  } catch {
    return null;
  }
}
