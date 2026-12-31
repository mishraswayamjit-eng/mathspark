/**
 * The circle stage of the geometry board (Grade 4, design/living-maths/G4-PLAN.md section 3).
 * Deterministic: no model, no randomness. Every value is an exact fraction, and pi is the 22/7
 * Grade 4 uses, worked the Grade 4 way with whole numbers: cut the diameter into 7 equal parts,
 * and the rim is 22 of them.
 *
 *   circleDia   the diameter from the radius: two radii, end to end
 *   circleRad   the radius from the diameter: half of it
 *   circleRim   the circumference: roll the circle one turn, its rim lies flat; 22/7 of the diameter
 *   circleArea  the area: 22/7 of the square on the radius
 *   circleBack  the diameter (then the radius) back from the circumference
 *
 * Returns null for anything it cannot teach truthfully (a part that is not a whole number, a value
 * it cannot write). The scene is checked again by ./checks.ts (the 'circle' claim, ./claimsG4.ts).
 */

import { add, div, mul, q, toNumber, type Q } from '../build/rational';
import { exactCoord, unitSaid } from './numbers';
import { fit, H, IDENTITY, num, op, scene, W, Writer } from './build';
import type { RowPiece } from './work';
import type { Claim, GeoAsk, GeoFrame, GeoKind, GeoScene, Measure, StageItem, Unit } from './types';

export type CircleKind = Extract<GeoKind, 'circleDia' | 'circleRad' | 'circleRim' | 'circleArea' | 'circleBack'>;

export interface Given {
  value: Q;
  unit: Unit;
  fraction: boolean;
}

export interface CircleInput {
  id: string;
  kind: CircleKind;
  /** What the question gives: exactly one of these. */
  radius?: Given;
  diameter?: Given;
  circumference?: Given;
  /** circleBack: how far back to go. */
  backTo?: 'diameter' | 'radius';
  /** How the mystery reads before it is found ("?", "Radius = ?"). */
  ask?: string;
}

const BOX = { x: 20, y: 14, w: 300, h: 118 };
const PI = q(22, 7);

type Piece = Q | '+' | '−' | '×' | '÷' | '=';

/** A row from numbers and signs; returns its line and the id of every piece, in order. */
function row(w: Writer, kind: 'calc' | 'check', pieces: Piece[]): { line: number; ids: string[] } {
  const ids: string[] = [];
  const out: RowPiece[] = pieces.map((p) => {
    if (typeof p === 'string') {
      const id = w.id(p === '=' ? 'eq' : 'op');
      ids.push(id);
      return op(id, p);
    }
    const id = w.id('n');
    ids.push(id);
    return num(id, p);
  });
  return { line: w.row(kind, out), ids };
}

const isWhole = (v: Q) => v.d === 1 && v.n > 0;

export function buildCircleScene(input: CircleInput): GeoScene | null {
  try {
    return build(input);
  } catch {
    return null;
  }
}

function build(input: CircleInput): GeoScene | null {
  const g = input.radius ?? input.diameter ?? input.circumference;
  if (!g || [input.radius, input.diameter, input.circumference].filter(Boolean).length !== 1) return null;
  const unit = g.unit;
  const w = new Writer(g.fraction);
  const u = unitSaid('length', unit);
  const ua = unitSaid('area', unit);

  // The circle's size, exactly.
  let r: Q;
  if (input.radius) r = input.radius.value;
  else if (input.diameter) r = div(input.diameter.value, q(2));
  else r = div(div(input.circumference!.value, PI), q(2));
  const d = mul(r, q(2));
  const C = mul(PI, d);
  const rn = toNumber(r);
  const k = input.kind;
  const rolled = k === 'circleRim' || k === 'circleBack';
  for (const v of [r, d]) w.t(v);
  if (!exactCoord(rn) || !exactCoord(2 * rn)) return null;

  // The stage, in the question's units: the circle sits on the ground, its rim rolls out to the right.
  const items: StageItem[] = [{ id: 'disc', kind: 'disc', at: [rn, rn], r: rn }];
  const measures: Measure[] = [];
  const radSeg: StageItem = { id: 'radSeg', kind: 'seg', from: [rn, rn], to: [rn, 0] };
  const diaSeg: StageItem = { id: 'diaSeg', kind: 'seg', from: [0, rn], to: [2 * rn, rn] };
  const L = (id: string, v: Q, item: string, extra: Partial<Measure> = {}): Measure => ({ id, value: v, family: 'length', unit, on: { item, seg: true }, ...extra });
  const claim: Extract<Claim, { kind: 'circle' }> = { kind: 'circle', disc: 'disc' };
  const rules = new Set<number>();
  const ask = input.ask && input.ask.trim() ? input.ask.trim() : '?';

  if (rolled) {
    const cn = toNumber(C);
    if (!exactCoord(rn + cn)) return null;
    items.push({ id: 'rimSeg', kind: 'seg', from: [rn, 2 * rn], to: [rn + cn, 2 * rn], parts: 22 });
    w.t(C);
  }

  const rs = w.say(r);
  const ds = w.say(d);

  if (k === 'circleDia' || k === 'circleRad') {
    if (k === 'circleDia' ? !input.radius : !input.diameter) return null;
    items.push(radSeg, { ...diaSeg, parts: 2 });
    rules.add(2);
    const dia = k === 'circleDia';
    measures.push(dia ? L('rad', r, 'radSeg') : L('rad', r, 'radSeg', { unknown: true, ask }));
    measures.push(dia ? L('dia', d, 'diaSeg', { unknown: true, ask }) : L('dia', d, 'diaSeg'));
    claim.radius = 'rad';
    claim.diameter = 'dia';
    if (dia) {
      w.frame(0, { say: `Here is our circle. Its radius, from the centre to the edge, is ${rs} ${u}.`, stage: [{ op: 'show', ids: ['disc', 'radSeg', 'rad'] }] });
      w.frame(0, { say: 'The diameter goes right across the circle, through the centre.', stage: [{ op: 'show', ids: ['diaSeg', 'dia'] }, { op: 'light', ids: ['diaSeg'] }] });
      const a = row(w, 'calc', [q(2), '×', r, '=', d]);
      const rt = w.t(r);
      w.frame(a.line, {
        say: `It is two radii, end to end: 2 times ${rs}.`,
        show: a.ids.slice(0, 3),
        from: { [a.ids[0]]: ['rule'], [a.ids[2]]: ['stage:rad'] },
        stage: [{ op: 'cut', seg: 'diaSeg' }, { op: 'light', ids: ['rad', 'diaSeg'] }],
        ask: {
          prompt: 'How long is the diameter?',
          choices: [`2 × ${rt}`, `${rt} + 2`, `${rt} ÷ 2`],
          answer: 0,
          ifNot: 'The diameter is one radius from the edge to the centre, and another radius on to the far edge: two radii.',
          replies: {
            1: 'Good try! Adding 2 makes it only a little longer. The diameter is two whole radii.',
            2: 'Good try! Halving makes it shorter, but the diameter is longer than the radius. It is two radii.',
          },
        } satisfies GeoAsk,
      });
      w.frame(a.line, { say: `2 times ${rs} is ${ds}.`, show: a.ids.slice(3), from: { [a.ids[4]]: [] } });
      w.frame(a.line, { say: `So the diameter is ${ds} ${u}.`, stage: [{ op: 'reveal', measure: 'dia', from: `L${a.line}:${a.ids[4]}` }], ring: true });
      const c = row(w, 'check', [d, '÷', q(2), '=', r]);
      w.frame(c.line, { say: 'Check: half of the diameter should be the radius.', show: c.ids.slice(0, 3), from: { [c.ids[0]]: [`L${a.line}:${a.ids[4]}`], [c.ids[2]]: ['rule'] } });
      w.frame(c.line, { say: `${ds} divided by 2 is ${rs}, the radius. It matches.`, show: c.ids.slice(3), from: { [c.ids[4]]: ['stage:rad'] }, stage: [{ op: 'light', ids: ['rad'] }], tick: true });
      return done(input.id, k, 'The diameter of a circle', w, items, measures, claim, rules, 'dia', d, unit);
    }
    w.frame(0, { say: `Here is our circle. Its diameter, right across through the centre, is ${ds} ${u}.`, stage: [{ op: 'show', ids: ['disc', 'diaSeg', 'dia'] }] });
    w.frame(0, { say: 'The radius goes from the centre to the edge.', stage: [{ op: 'show', ids: ['radSeg', 'rad'] }, { op: 'light', ids: ['radSeg'] }] });
    const a = row(w, 'calc', [d, '÷', q(2), '=', r]);
    const dt = w.t(d);
    w.frame(a.line, {
      say: `The diameter is two radii, so the radius is half of it: ${ds} divided by 2.`,
      show: a.ids.slice(0, 3),
      from: { [a.ids[0]]: ['stage:dia'], [a.ids[2]]: ['rule'] },
      stage: [{ op: 'cut', seg: 'diaSeg' }, { op: 'light', ids: ['dia', 'diaSeg'] }],
      ask: {
        prompt: 'How do we find the radius?',
        choices: [`${dt} ÷ 2`, `${dt} × 2`, `${dt} − 2`],
        answer: 0,
        ifNot: 'The diameter is made of two radii, so one radius is half of it.',
        replies: {
          1: 'Good try! Doubling makes it longer, but the radius is shorter than the diameter. It is half.',
          2: 'Good try! Taking away 2 is not the same as halving. The radius is half of the diameter.',
        },
      },
    });
    w.frame(a.line, { say: `${ds} divided by 2 is ${rs}.`, show: a.ids.slice(3), from: { [a.ids[4]]: [] } });
    w.frame(a.line, { say: `So the radius is ${rs} ${u}.`, stage: [{ op: 'reveal', measure: 'rad', from: `L${a.line}:${a.ids[4]}` }], ring: true });
    const c = row(w, 'check', [r, '+', r, '=', d]);
    w.frame(c.line, { say: 'Check: two radii, end to end, make the diameter.', show: c.ids.slice(0, 3), from: { [c.ids[0]]: [`L${a.line}:${a.ids[4]}`], [c.ids[2]]: [`L${a.line}:${a.ids[4]}`] } });
    w.frame(c.line, { say: `${rs} and ${rs} make ${ds}. It matches.`, show: c.ids.slice(3), from: { [c.ids[4]]: ['stage:dia'] }, stage: [{ op: 'light', ids: ['dia'] }], tick: true });
    return done(input.id, k, 'The radius of a circle', w, items, measures, claim, rules, 'rad', r, unit);
  }

  if (k === 'circleRim') {
    if (!input.radius && !input.diameter) return null;
    const part = div(d, q(7));
    if (!isWhole(part)) return null;
    const cs = w.say(C);
    const ks = w.say(part);
    const kt = w.t(part);
    rules.add(3).add(7).add(22);
    items.push(...(input.radius ? [radSeg] : []), { ...diaSeg, parts: 7 });
    if (input.radius) {
      measures.push(L('rad', r, 'radSeg'), L('dia', d, 'diaSeg', { hidden: true }));
      claim.radius = 'rad';
    } else measures.push(L('dia', d, 'diaSeg'));
    measures.push(L('circ', C, 'rimSeg', { unknown: true, ask }));
    claim.diameter = 'dia';
    claim.rim = 'circ';
    w.frame(0, input.radius
      ? { say: `Here is our circle. Its radius is ${rs} ${u}.`, stage: [{ op: 'show', ids: ['disc', 'radSeg', 'rad'] }] }
      : { say: `Here is our circle. Its diameter is ${ds} ${u}.`, stage: [{ op: 'show', ids: ['disc', 'diaSeg', 'dia'] }] });
    w.frame(0, {
      say: 'Roll it along the ground for one whole turn. Its rim lies flat: that length is the circumference.',
      stage: [{ op: 'unroll', disc: 'disc', seg: 'rimSeg' }, { op: 'show', ids: ['circ'] }],
    });
    let diaSrc = 'stage:dia';
    if (input.radius) {
      rules.add(2);
      const a = row(w, 'calc', [q(2), '×', r, '=', d]);
      w.frame(a.line, {
        say: 'First the diameter: right across through the centre, that is two radii.',
        show: a.ids.slice(0, 3),
        from: { [a.ids[0]]: ['rule'], [a.ids[2]]: ['stage:rad'] },
        stage: [{ op: 'show', ids: ['diaSeg'] }, { op: 'light', ids: ['rad', 'diaSeg'] }],
      });
      w.frame(a.line, { say: `2 times ${rs} is ${ds}.`, show: a.ids.slice(3), from: { [a.ids[4]]: [] } });
      w.frame(a.line, { say: `So the diameter is ${ds} ${u}.`, stage: [{ op: 'reveal', measure: 'dia', from: `L${a.line}:${a.ids[4]}` }] });
      diaSrc = 'stage:dia';
    }
    const b = row(w, 'calc', [d, '÷', q(7), '=', part]);
    w.frame(b.line, {
      say: 'We use 22 over 7 for pi. Cut the diameter into 7 equal parts.',
      show: b.ids.slice(0, 3),
      from: { [b.ids[0]]: [diaSrc], [b.ids[2]]: ['rule'] },
      stage: [{ op: 'cut', seg: 'diaSeg' }, { op: 'light', ids: ['dia', 'diaSeg'] }],
    });
    w.frame(b.line, { say: `${ds} divided by 7 is ${ks}. Each part is ${ks} ${u}.`, show: b.ids.slice(3), from: { [b.ids[4]]: [] } });
    const c = row(w, 'calc', [q(22), '×', part, '=', C]);
    w.frame(c.line, {
      say: 'The rim is 22 of those parts.',
      show: c.ids.slice(0, 3),
      from: { [c.ids[0]]: ['rule'], [c.ids[2]]: [`L${b.line}:${b.ids[4]}`] },
      stage: [{ op: 'cut', seg: 'rimSeg' }, { op: 'light', ids: ['rimSeg'] }],
      ask: {
        prompt: 'How long is the rim?',
        choices: [`22 × ${kt}`, `7 × ${kt}`, `22 + ${kt}`],
        answer: 0,
        ifNot: 'The diameter is 7 parts and the rim is 22 parts of the same size, so we take 22 parts.',
        replies: {
          1: 'Good try! 7 parts make the diameter. The rim is longer: 22 parts.',
          2: 'Good try! We want 22 parts of that size, so we multiply.',
        },
      },
    });
    w.frame(c.line, { say: `22 times ${ks} is ${cs}.`, show: c.ids.slice(3), from: { [c.ids[4]]: [] } });
    w.frame(c.line, { say: `So the circumference is ${cs} ${u}.`, stage: [{ op: 'reveal', measure: 'circ', from: `L${c.line}:${c.ids[4]}` }], ring: true });
    const ck = row(w, 'check', [q(3), '×', d, '+', part, '=', C]);
    w.frame(ck.line, {
      say: 'Check: the rim is 3 diameters and 1 part more.',
      show: ck.ids.slice(0, 5),
      from: { [ck.ids[0]]: ['rule'], [ck.ids[2]]: ['stage:dia'], [ck.ids[4]]: [`L${b.line}:${b.ids[4]}`] },
      stage: [{ op: 'light', ids: ['dia', 'rimSeg'] }],
    });
    w.frame(ck.line, { say: `That makes ${cs} again. It matches.`, show: ck.ids.slice(5), from: { [ck.ids[6]]: [`L${c.line}:${c.ids[4]}`] }, tick: true });
    return done(input.id, k, 'The circumference of a circle', w, items, measures, claim, rules, 'circ', C, unit);
  }

  if (k === 'circleArea') {
    if (!input.radius && !input.diameter) return null;
    const s = mul(r, r);
    const part = div(s, q(7));
    const A = mul(PI, s);
    if (!isWhole(part)) return null;
    w.t(s);
    w.t(A);
    const ss = w.say(s);
    const ks = w.say(part);
    const kt = w.t(part);
    const as = w.say(A);
    rules.add(3).add(7).add(22);
    items.push(radSeg, { id: 'sq', kind: 'poly', pts: [[rn, rn], [2 * rn, rn], [2 * rn, 0], [rn, 0]], role: 'box' });
    if (input.diameter) items.push(diaSeg);
    measures.push(input.radius ? L('rad', r, 'radSeg') : L('rad', r, 'radSeg', { hidden: true }));
    if (input.diameter) { measures.push(L('dia', d, 'diaSeg')); claim.diameter = 'dia'; }
    measures.push(
      { id: 'sqArea', value: s, family: 'area', unit, hidden: true, on: { item: 'sq', inside: true } },
      { id: 'area', value: A, family: 'area', unit, unknown: true, ask, on: { item: 'disc', inside: true } },
    );
    Object.assign(claim, { radius: 'rad', square: 'sq', squareArea: 'sqArea', area: 'area' });
    if (input.radius) {
      w.frame(0, { say: `Here is our circle. Its radius is ${rs} ${u}. Its area is the space inside.`, stage: [{ op: 'show', ids: ['disc', 'radSeg', 'rad', 'area'] }] });
    } else {
      rules.add(2);
      w.frame(0, { say: `Here is our circle. Its diameter is ${ds} ${u}. Its area is the space inside.`, stage: [{ op: 'show', ids: ['disc', 'diaSeg', 'dia', 'area'] }] });
      const a = row(w, 'calc', [d, '÷', q(2), '=', r]);
      w.frame(a.line, { say: `First the radius, half of the diameter: ${ds} divided by 2.`, show: a.ids.slice(0, 3), from: { [a.ids[0]]: ['stage:dia'], [a.ids[2]]: ['rule'] }, stage: [{ op: 'show', ids: ['radSeg'] }, { op: 'light', ids: ['dia'] }] });
      w.frame(a.line, { say: `${ds} divided by 2 is ${rs}.`, show: a.ids.slice(3), from: { [a.ids[4]]: [] } });
      w.frame(a.line, { say: `So the radius is ${rs} ${u}.`, stage: [{ op: 'reveal', measure: 'rad', from: `L${a.line}:${a.ids[4]}` }] });
    }
    const b = row(w, 'calc', [r, '×', r, '=', s]);
    w.frame(b.line, {
      say: `Draw a square on the radius. Its area is ${rs} times ${rs}.`,
      show: b.ids.slice(0, 3),
      from: { [b.ids[0]]: ['stage:rad'], [b.ids[2]]: ['stage:rad'] },
      stage: [{ op: 'show', ids: ['sq'] }, { op: 'light', ids: ['rad', 'sq'] }],
    });
    w.frame(b.line, { say: `${rs} times ${rs} is ${ss}.`, show: b.ids.slice(3), from: { [b.ids[4]]: [] } });
    w.frame(b.line, { say: `The square is ${ss} ${ua}.`, stage: [{ op: 'reveal', measure: 'sqArea', from: `L${b.line}:${b.ids[4]}` }] });
    const c = row(w, 'calc', [s, '÷', q(7), '=', part]);
    w.frame(c.line, { say: 'We use 22 over 7 for pi: the circle is 22 sevenths of this square.', stage: [{ op: 'light', ids: ['sq', 'disc'] }] });
    w.frame(c.line, { say: `First one seventh of the square: ${ss} divided by 7.`, show: c.ids.slice(0, 3), from: { [c.ids[0]]: ['stage:sqArea'], [c.ids[2]]: ['rule'] }, stage: [{ op: 'light', ids: ['sqArea'] }] });
    w.frame(c.line, { say: `${ss} divided by 7 is ${ks}.`, show: c.ids.slice(3), from: { [c.ids[4]]: [] } });
    const e = row(w, 'calc', [q(22), '×', part, '=', A]);
    w.frame(e.line, {
      say: '22 sevenths is 22 of those.',
      show: e.ids.slice(0, 3),
      from: { [e.ids[0]]: ['rule'], [e.ids[2]]: [`L${c.line}:${c.ids[4]}`] },
      stage: [{ op: 'light', ids: ['disc'] }],
      ask: {
        prompt: 'How big is the circle, then?',
        choices: [`22 × ${kt}`, `7 × ${kt}`, `22 + ${kt}`],
        answer: 0,
        ifNot: 'One seventh is the part we found. 22 sevenths is 22 of those parts, so we multiply by 22.',
        replies: {
          1: 'Good try! 7 sevenths make just the square. The circle is 22 sevenths.',
          2: 'Good try! We want 22 of those sevenths, so we multiply.',
        },
      },
    });
    w.frame(e.line, { say: `22 times ${ks} is ${as}.`, show: e.ids.slice(3), from: { [e.ids[4]]: [] } });
    w.frame(e.line, { say: `So the area of the circle is ${as} ${ua}.`, stage: [{ op: 'reveal', measure: 'area', from: `L${e.line}:${e.ids[4]}` }], ring: true });
    const ck = row(w, 'check', [q(3), '×', s, '+', part, '=', A]);
    w.frame(ck.line, {
      say: 'Check: that is 3 whole squares and one seventh more.',
      show: ck.ids.slice(0, 5),
      from: { [ck.ids[0]]: ['rule'], [ck.ids[2]]: ['stage:sqArea'], [ck.ids[4]]: [`L${c.line}:${c.ids[4]}`] },
      stage: [{ op: 'light', ids: ['sqArea'] }],
    });
    w.frame(ck.line, { say: `That makes ${as} again. It matches.`, show: ck.ids.slice(5), from: { [ck.ids[6]]: [`L${e.line}:${e.ids[4]}`] }, tick: true });
    return done(input.id, k, 'The area of a circle', w, items, measures, claim, rules, 'area', A, unit, 'area');
  }

  // circleBack: from the circumference.
  if (!input.circumference) return null;
  const toRadius = input.backTo === 'radius';
  const part = div(C, q(22));
  if (!isWhole(part)) return null;
  const cs = w.say(C);
  const ks = w.say(part);
  const kt = w.t(part);
  rules.add(7).add(22);
  items.push({ ...diaSeg, parts: 7 }, ...(toRadius ? [radSeg] : []));
  measures.push(L('circ', C, 'rimSeg'));
  measures.push(toRadius ? L('dia', d, 'diaSeg', { hidden: true }) : L('dia', d, 'diaSeg', { unknown: true, ask }));
  if (toRadius) { measures.push(L('rad', r, 'radSeg', { unknown: true, ask })); claim.radius = 'rad'; }
  claim.diameter = 'dia';
  claim.rim = 'circ';
  w.frame(0, {
    say: `Here is our circle. Roll it along the ground for one whole turn: its rim lies flat, ${cs} ${u} long. That is its circumference.`,
    stage: [{ op: 'show', ids: ['disc'] }, { op: 'unroll', disc: 'disc', seg: 'rimSeg' }, { op: 'show', ids: ['circ'] }],
  });
  w.frame(0, {
    say: toRadius ? 'We want the radius, from the centre to the edge. First the diameter, right across.' : 'We want the diameter, right across through the centre.',
    stage: [{ op: 'show', ids: toRadius ? ['diaSeg', 'radSeg', 'rad'] : ['diaSeg', 'dia'] }, { op: 'light', ids: ['diaSeg'] }],
  });
  const a = row(w, 'calc', [C, '÷', q(22), '=', part]);
  w.frame(a.line, {
    say: `We use 22 over 7 for pi: the rim is 22 equal parts. ${cs} divided by 22.`,
    show: a.ids.slice(0, 3),
    from: { [a.ids[0]]: ['stage:circ'], [a.ids[2]]: ['rule'] },
    stage: [{ op: 'cut', seg: 'rimSeg' }, { op: 'light', ids: ['circ', 'rimSeg'] }],
  });
  w.frame(a.line, { say: `${cs} divided by 22 is ${ks}. Each part is ${ks} ${u}.`, show: a.ids.slice(3), from: { [a.ids[4]]: [] } });
  const b = row(w, 'calc', [q(7), '×', part, '=', d]);
  w.frame(b.line, {
    say: 'The diameter is 7 of those parts.',
    show: b.ids.slice(0, 3),
    from: { [b.ids[0]]: ['rule'], [b.ids[2]]: [`L${a.line}:${a.ids[4]}`] },
    stage: [{ op: 'cut', seg: 'diaSeg' }, { op: 'light', ids: ['diaSeg'] }],
    ask: {
      prompt: 'How long is the diameter?',
      choices: [`7 × ${kt}`, `22 × ${kt}`, `7 + ${kt}`],
      answer: 0,
      ifNot: 'The rim is 22 parts and the diameter is 7 parts of the same size, so we take 7 parts.',
      replies: {
        1: 'Good try! 22 parts make the whole rim. The diameter is shorter: 7 parts.',
        2: 'Good try! We want 7 parts of that size, so we multiply.',
      },
    },
  });
  w.frame(b.line, { say: `7 times ${ks} is ${ds}.`, show: b.ids.slice(3), from: { [b.ids[4]]: [] } });
  const revealDia: GeoFrame = { say: `So the diameter is ${ds} ${u}.`, stage: [{ op: 'reveal', measure: 'dia', from: `L${b.line}:${b.ids[4]}` }] };
  if (!toRadius) {
    w.frame(b.line, { ...revealDia, ring: true });
    const ck = row(w, 'check', [q(22), '×', part, '=', C]);
    w.frame(ck.line, { say: `Check: 22 parts of ${ks} should make the whole rim.`, show: ck.ids.slice(0, 3), from: { [ck.ids[0]]: ['rule'], [ck.ids[2]]: [`L${a.line}:${a.ids[4]}`] }, stage: [{ op: 'light', ids: ['rimSeg'] }] });
    w.frame(ck.line, { say: `22 times ${ks} is ${cs}. It matches.`, show: ck.ids.slice(3), from: { [ck.ids[4]]: ['stage:circ'] }, stage: [{ op: 'light', ids: ['circ'] }], tick: true });
    return done(input.id, k, 'Back from the circumference', w, items, measures, claim, rules, 'dia', d, unit);
  }
  rules.add(2);
  w.frame(b.line, revealDia);
  const c = row(w, 'calc', [d, '÷', q(2), '=', r]);
  w.frame(c.line, { say: `The radius is half of the diameter: ${ds} divided by 2.`, show: c.ids.slice(0, 3), from: { [c.ids[0]]: ['stage:dia'], [c.ids[2]]: ['rule'] }, stage: [{ op: 'light', ids: ['dia', 'radSeg'] }] });
  w.frame(c.line, { say: `${ds} divided by 2 is ${rs}.`, show: c.ids.slice(3), from: { [c.ids[4]]: [] } });
  w.frame(c.line, { say: `So the radius is ${rs} ${u}.`, stage: [{ op: 'reveal', measure: 'rad', from: `L${c.line}:${c.ids[4]}` }], ring: true });
  const ck = row(w, 'check', [r, '+', r, '=', d]);
  w.frame(ck.line, { say: 'Check: two radii, end to end, make the diameter.', show: ck.ids.slice(0, 3), from: { [ck.ids[0]]: [`L${c.line}:${c.ids[4]}`], [ck.ids[2]]: [`L${c.line}:${c.ids[4]}`] } });
  w.frame(ck.line, { say: `${rs} and ${rs} make ${ds}. It matches.`, show: ck.ids.slice(3), from: { [ck.ids[4]]: ['stage:dia'] }, stage: [{ op: 'light', ids: ['dia'] }], tick: true });
  return done(input.id, k, 'Back from the circumference', w, items, measures, claim, rules, 'rad', r, unit);
}

function done(
  id: string, kind: CircleKind, title: string, w: Writer, items: StageItem[], measures: Measure[],
  claim: Extract<Claim, { kind: 'circle' }>, rules: Set<number>, measure: string, value: Q, unit: Unit, family: 'length' | 'area' = 'length',
): GeoScene {
  // Drawn to scale: the circle (and its rim rolled out flat) as big as the stage allows.
  const xs: number[] = [];
  const ys: number[] = [];
  for (const it of items) {
    if (it.kind === 'disc') { xs.push(it.at[0] - it.r, it.at[0] + it.r); ys.push(it.at[1] - it.r, it.at[1] + it.r); }
    if (it.kind === 'seg') { xs.push(it.from[0], it.to[0]); ys.push(it.from[1], it.to[1]); }
    if (it.kind === 'poly') for (const p of it.pts) { xs.push(p[0]); ys.push(p[1]); }
  }
  const wide = Math.max(...xs) - Math.min(...xs);
  const high = Math.max(...ys) - Math.min(...ys);
  const placed = wide > 0 && high > 0 ? fit(exactOf(wide), exactOf(high), BOX, 0, 0, true) : { map: IDENTITY };
  const stage = { w: W, h: H, map: placed.map, items, measures };
  return scene(id, kind, title, w, stage, [claim], Array.from(rules).sort((a, b) => a - b), { measure, value, family, unit }, 'exact');
}

function exactOf(x: number): Q {
  const v = exactCoord(x);
  if (!v) throw new Error('not exact');
  return add(v, q(0));
}
