/**
 * Living Maths generator for the multiples strip of the factor tree board (divTypes.ts):
 * counting tracks that meet at a common multiple, then a number line of multiples with hops
 * of one step, taught the way the lessons already teach it ("jump close with 57 × 20, then
 * step back one 57 at a time").
 *
 * Everything is worked out here in whole numbers; no model is called, ever. Narration comes
 * from fixed sentence templates. When the numbers do not fit a phone or a child (more than
 * four hops from a round anchor, a track of more than 20 dots, no multiple or more than one in
 * a range), `buildStripScene` returns null and the question keeps its ordinary lesson. Every
 * scene is checked by stripChecks.ts. Nothing here grades a child or touches XP or mastery.
 */

import type { StepAsk } from '../types';
import type { DivFrame, StripHop, StripPoint, StripScene, StripShape, StripTrack } from './divTypes';
import { CHIP_FONT, LINE_X0, LINE_X1, VALUE_FONT, numWidth } from './divLayout';
import { Lines, Refuse, cap, choicesOf, count, hash, label, lcmOf, listOf, num, op, pick, refuse, type Part } from './divKit';

/** The most dots on one counting track, and the largest common multiple the tracks run to. */
export const MAX_DOTS = 20;
export const MAX_MEET = 200;
/** The most hops from the round anchor to the multiple and one past it. */
export const MAX_HOPS = 4;
/** The most multiples drawn in one window. */
const MAX_ONE_WINDOW = 8;

export interface StripInput {
  /** The question id: names the scene and picks the phrasing (stable). */
  id: string;
  shape: StripShape;
  divisors: number[];
  bound?: number;
  strict?: boolean;
  above?: number;
  range?: { lo: number; loIn: boolean; hi: number; hiIn: boolean };
  remainders?: number[];
  /** remainder: the numbers the lesson picked, added to make the bound. */
  sumOf?: number[];
  digitSum?: boolean;
  but?: number;
  givens: number[];
}

/** remainder: the most whole steps counted up to the number (one window, every multiple drawn). */
export const MAX_REMAINDER_STEPS = 6;

export function whyNotStrip(input: StripInput): string | null {
  try {
    build(input);
    return null;
  } catch (e) {
    return e instanceof Error ? e.message : String(e);
  }
}

export function buildStripScene(input: StripInput): StripScene | null {
  try {
    return build(input);
  } catch (e) {
    if (e instanceof Refuse) return null;
    throw e;
  }
}

function build(input: StripInput): StripScene {
  const { divisors, shape } = input;
  const v = hash(input.id);
  if (divisors.length < 1 || divisors.length > 3) refuse('one to three numbers to divide by');
  if (new Set(divisors).size !== divisors.length) refuse('a number to divide by is given twice');
  for (const d of divisors) if (!Number.isInteger(d) || d < 2 || d > 100) refuse(`${d} is not a whole number from 2 to 100`);
  const step = lcmOf(divisors);
  if (divisors.length === 1 && shape === 'short') refuse('one short needs two or more numbers');
  if (shape === 'remainder' && divisors.length !== 1) refuse('a remainder is for one number to divide by');

  const L = new Lines();
  let asks = 0;
  const tracks: StripTrack[] = [];
  const points: StripPoint[] = [];
  const hops: StripHop[] = [];

  // ── One short: each remainder against its divisor ──
  let short = 0;
  let shortRow = -1;
  if (shape === 'short') {
    const rs = input.remainders ?? [];
    if (rs.length !== divisors.length) refuse('a remainder for every divisor');
    const gaps = divisors.map((d, i) => d - rs[i]);
    if (rs.some((r, i) => !Number.isInteger(r) || r < 0 || r >= divisors[i])) refuse('a remainder is not less than its divisor');
    if (new Set(gaps).size !== 1) refuse('the remainders are not all the same amount short');
    short = gaps[0];
    divisors.forEach((d, i) => {
      const row = L.row('work', [num(d, 'given'), op('−'), num(rs[i], 'given'), op('='), num(short)], {
        say: i === 0
          ? `Compare each remainder with the number we divide by: ${d} take away ${rs[i]} is ${short}.`
          : `${d} take away ${rs[i]} is ${short}.`,
      }, 'short');
      if (i === 0) shortRow = row;
    });
  }

  // ── Counting tracks, when two or three numbers must all divide ──
  if (divisors.length >= 2) {
    if (step > MAX_MEET) refuse(`the counts meet at ${step}, too far for one track`);
    divisors.forEach((d, i) => {
      const n = step / d;
      if (n > MAX_DOTS) refuse(`${n} dots of ${d} on one track`);
      tracks.push({ id: 'k' + i, step: d, count: n });
    });
    const frames: DivFrame[] = tracks.map((t, i) => ({
      say: i === 0
        ? (shape === 'short' ? `So the number and ${short} more is a multiple of ${listOf(divisors)}. Count in ${t.step}s.` : `Count in ${t.step}s.`)
        : i === tracks.length - 1 ? `And in ${t.step}s.` : `Then in ${t.step}s.`,
      dots: [t.id],
      lift: ['track:' + t.id],
    }));
    const product = divisors.reduce((p, d) => p * d, 1);
    const meet: DivFrame = { say: `The counts first meet at ${step}.`, meet: true };
    const wrong = [product !== step ? product : step * 2, step + divisors[0], step * 2].map(String);
    meet.ask = {
      prompt: 'Where do the counts first meet?',
      ...choicesOf(String(step), wrong, v),
      ifNot: `Follow the tracks along: ${step} is the first place with a dot on every one.`,
    };
    asks++;
    frames.push(meet);
    L.pic(frames);
    for (const t of tracks) {
      L.row('work', [num(t.step, 'track:' + t.id), op('×'), num(t.count, 'dots:' + t.id), op('='), num(step, 'meet')], {
        say: `${t.step} times ${t.count} is ${step}.`,
        lift: ['track:' + t.id],
      }, 'tracks');
    }
  }
  const kSrc = tracks.length > 0 ? 'meet' : 'given';
  const k = step;
  const now = tracks.length > 0 ? `Now count in ${k}s on a number line. ` : '';
  let answer: number;

  if (shape === 'below' || shape === 'from' || shape === 'add') {
    // ── Step to a multiple ──
    const B = input.bound;
    if (B === undefined || !Number.isInteger(B) || B < 1) refuse('no number to step to');
    const strict = shape === 'below' && !!input.strict;
    const top = strict ? B - 1 : B;
    const q = shape === 'below' ? Math.floor(top / k) : Math.ceil(B / k);
    if (q < 1) refuse('no multiple there');
    if (shape === 'add' && B % k === 0) refuse(`${B} is already a multiple of ${k}`);
    if (shape === 'below' && input.above !== undefined && k * q <= input.above) refuse(`no multiple above ${input.above}`);
    const inside = (m: number) => (shape === 'below' ? k * m <= top : k * m >= B);
    const pathFrom = (m0: number): number[] => {
      const out: number[] = [];
      if (shape === 'below') {
        if (m0 > q) for (let m = m0 - 1; m >= q; m--) out.push(m);
        else for (let m = m0 + 1; m <= q + 1; m++) out.push(m);
      } else if (m0 < q) for (let m = m0 + 1; m <= q; m++) out.push(m);
      else for (let m = m0 - 1; m >= q - 1; m--) out.push(m);
      return out;
    };
    const anchors = Array.from(new Set([Math.floor(q / 10) * 10, Math.ceil(q / 10) * 10])).filter((m) => m >= 10);
    if (anchors.length === 0) refuse('too small for a round anchor');
    const m0 = anchors.reduce((best, m) => (pathFrom(m).length < pathFrom(best).length ? m : best));
    const path = pathFrom(m0);
    if (path.length > MAX_HOPS) refuse(`${path.length} hops from ${k} times ${m0}`);
    if (path.some((m) => m < 1)) refuse('a hop below zero');

    points.push({ id: 'b', value: B, kind: 'bound', seg: 0, ...(strict ? { strict: true } : {}) });
    const pid = (m: number) => 'p' + m;
    for (const m of [m0, ...path]) points.push({ id: pid(m), value: k * m, kind: 'mult', place: m, seg: 0 });
    const outOf = (m: number) => (inside(m) ? undefined : [pid(m)]);

    L.pic([{
      say: now + (shape === 'below'
        ? strict ? `We want the greatest multiple of ${k} below ${B}.` : `We want the greatest multiple of ${k} that is not more than ${B}.`
        : shape === 'from' ? `We want the smallest multiple of ${k} that is ${B} or more.`
        : `Where does ${B} sit among the multiples of ${k}?`),
      points: ['b'],
      lift: ['pt:b'],
    }]);
    const where = (m: number): string => {
      const x = k * m;
      if (shape === 'below') return x === B ? (strict ? `${B} itself, which is not below it` : `${B} itself`) : inside(m) ? `below ${B}` : `past ${B}`;
      return x === B ? `${B} itself` : inside(m) ? `above ${B}` : `below ${B}`;
    };
    let prevRow = L.row('work', [num(k, kSrc), op('×'), pick(m0), op('='), num(k * m0)], {
      say: `Jump close with an easy one: ${k} times ${m0} is ${k * m0}, ${where(m0)}.`,
      points: [pid(m0)],
      out: outOf(m0),
    });
    let prev = m0;
    path.forEach((m, i) => {
      const pv = k * prev;
      const nv = k * m;
      const back = m < prev;
      const frame: Omit<DivFrame, 'show' | 'from'> = {
        say: back
          ? `${i === 0 ? 'Step back one' : 'Step back again'}: ${pv} take away ${k} is ${nv}, ${where(m)}.`
          : `One more ${k}: ${pv} and ${k} make ${nv}, ${where(m)}.`,
        hops: ['h' + i],
        points: [pid(m)],
        out: outOf(m),
      };
      if (i === 0 && asks < 2) {
        frame.ask = predict(pv, k, nv, back, v);
        asks++;
      }
      hops.push({ id: 'h' + i, from: pid(prev), to: pid(m) });
      prevRow = L.row('work', [num(pv, `L${prevRow}:v`), op(back ? '−' : '+'), num(k, kSrc), op('='), num(nv)], frame);
      prev = m;
    });
    const kq = k * q;
    const multKind = (shape === 'below' || shape === 'from') && !input.digitSum ? 'result' : 'work';
    const multRow = L.row(multKind, [num(k, kSrc), op('×'), num(q, 'mult:' + pid(q)), op('='), num(kq, 'pt:' + pid(q))], {
      say: shape === 'below'
        ? input.above !== undefined ? `So the greatest is ${k} times ${q}: ${kq}, more than ${input.above} and less than ${B}.` : `So the greatest is ${k} times ${q}: ${kq}.`
        : shape === 'from' ? `So the smallest is ${k} times ${q}: ${kq}.`
        : `The first multiple from ${B} is ${k} times ${q}: ${kq}.`,
      lift: ['pt:' + pid(q)],
    });
    answer = kq;
    if (shape === 'add') {
      answer = kq - B;
      const res = L.row('result', [num(kq, `L${multRow}:v`), op('−'), num(B, 'pt:b'), op('='), num(answer)], {
        say: `From ${B} up to ${kq} is ${kq} take away ${B}: ${answer}. That is what we add.`,
      });
      L.row('check', [num(B, 'pt:b'), op('+'), num(answer, `L${res}:v`), op('='), num(kq, `L${multRow}:v`)], {
        say: `Check: ${B} and ${answer} make ${kq}, which is ${k} times ${q}.`,
      });
    } else if (shape === 'below') {
      const g = B - kq;
      L.row('check', [num(B, 'pt:b'), op('−'), num(kq, `L${multRow}:v`), op('='), num(g)], {
        say: `Check: ${kq} is ${g} below ${B}. One more ${k} would ${strict ? 'not be below it' : 'go past it'}.`,
        lift: ['pt:b'],
      });
    } else {
      const g = kq - B;
      L.row('check', [num(kq, `L${multRow}:v`), op('−'), num(B, 'pt:b'), op('='), num(g)], {
        say: `Check: ${kq} is ${g} above ${B}. One ${k} less would drop below it.`,
        lift: ['pt:b'],
      });
    }
    if (input.digitSum) {
      if (shape !== 'below' && shape !== 'from') refuse('a digit sum only of the multiple found');
      const digits = String(kq).split('').map(Number);
      const parts: Part[] = [];
      digits.forEach((d, i) => {
        if (i > 0) parts.push(op('+'));
        parts.push(num(d, `digit:${i}:L${multRow}:v`));
      });
      answer = digits.reduce((a, b) => a + b, 0);
      parts.push(op('='), num(answer));
      L.row('result', parts, {
        say: `The question asks for the sum of the digits of ${kq}: ${listOf(digits.map(String), 'plus').replace(/, /g, ' plus ')} is ${answer}.`,
        lift: [`L${multRow}:v`],
      });
    }
  } else if (shape === 'remainder') {
    // ── Count in steps up to the number, then what is left over ──
    const S = input.bound;
    const rs = input.remainders ?? [];
    const parts = input.sumOf ?? [];
    if (S === undefined || !Number.isInteger(S) || S < 1) refuse('no number to divide');
    if (rs.length < 1 || parts.length !== rs.length) refuse('a picked number for every remainder');
    if (rs.some((r) => !Number.isInteger(r) || r < 0 || r >= k)) refuse('a remainder is not less than the number we divide by');
    if (parts.some((a, i) => !Number.isInteger(a) || a < 1 || a % k !== rs[i])) refuse('a picked number does not leave its remainder');
    if (parts.reduce((t, a) => t + a, 0) !== S) refuse(`the picked numbers do not make ${S}`);
    const q = Math.floor(S / k);
    const r = S % k;
    if (q < 1 || q > MAX_REMAINDER_STEPS) refuse(`${q} steps of ${k} up to ${S}`);
    if (r === 0) refuse(`${S} leaves nothing over`);
    const pid = (m: number) => 'p' + m;
    points.push({ id: 'b', value: S, kind: 'bound', seg: 0 });
    for (let m = 1; m <= q + 1; m++) points.push({ id: pid(m), value: k * m, kind: 'mult', place: m, seg: 0 });
    const frames: DivFrame[] = [
      { say: `Now divide ${S} by ${k}. Count in ${k}s and see how far we get before ${S}.`, points: ['b'], lift: ['pt:b'] },
      { say: `One ${k} is ${k}.`, points: [pid(1)] },
    ];
    for (let m = 2; m <= q + 1; m++) {
      hops.push({ id: 'h' + (m - 2), from: pid(m - 1), to: pid(m) });
      const past = m === q + 1;
      frames.push({
        say: past ? `${cap(count(m))} ${k}s would make ${k * m}, past ${S}. Too far.` : `${cap(count(m))} ${k}s make ${k * m}.`,
        hops: ['h' + (m - 2)],
        points: [pid(m)],
        ...(past ? { out: [pid(m)] } : {}),
      });
    }
    L.pic(frames);
    const kq = k * q;
    const w = L.row('work', [num(k, 'given'), op('×'), num(q, 'mult:' + pid(q)), op('='), num(kq, 'pt:' + pid(q))], {
      say: `So ${count(q)} ${k}s fit: ${k} times ${q} is ${kq}.`,
      lift: ['pt:' + pid(q)],
    });
    const sumRs = rs.reduce((t, x) => t + x, 0);
    if (rs.length !== 2) refuse('two remainders to add');
    if (sumRs < k) refuse(`the remainders make ${sumRs}, already less than ${k}`);
    if (sumRs - k !== r) refuse('the remainders do not give the same remainder');
    const left = L.row('work', [num(S, 'pt:b'), op('−'), num(kq, `L${w}:v`), op('='), num(r)], {
      say: `From ${kq} up to ${S} is ${S} take away ${kq}: ${r} left over.`,
      ask: {
        prompt: 'What is left over?',
        ...choicesOf(String(r), [String(sumRs), String(q), String(r + 1)], v),
        ifNot: `${kq} is the last multiple of ${k} before ${S}. From ${kq} up to ${S} is ${r}, so ${r} is left over.`,
      },
    });
    L.row('work', [num(S, 'pt:b'), op('='), num(k, 'given'), op('×'), num(q, `L${w}:n1`), op('+'), num(r, `L${left}:v`)], {
      say: `So ${S} is ${count(q)} ${k}s and ${r} more.`,
    });
    const add = L.row('work', [num(rs[0], 'given'), op('+'), num(rs[1], 'given'), op('='), num(sumRs)], {
      say: `Why does it work for any numbers? Each number is some ${k}s and its remainder, so the remainders add up: ${rs[0]} and ${rs[1]} make ${sumRs}.`,
    });
    answer = sumRs - k;
    const res = L.row('result', [num(sumRs, `L${add}:v`), op('−'), num(k, 'given'), op('='), num(answer)], {
      say: `But ${sumRs} still holds one more ${k}. Take it out: ${sumRs} take away ${k} is ${answer}. The remainder is ${answer}.`,
    });
    L.row('check', [num(k, 'given'), op('+'), num(answer, `L${res}:v`), op('='), num(sumRs, `L${add}:v`)], {
      say: `Check: ${sumRs} is one ${k} and ${answer} more, the same ${answer} that ${S} left.`,
    });
  } else if (shape === 'between') {
    // ── The one multiple inside a range ──
    const r = input.range;
    if (!r) refuse('no range');
    const inside = (x: number) => (r.loIn ? x >= r.lo : x > r.lo) && (r.hiIn ? x <= r.hi : x < r.hi);
    const first = Math.max(1, Math.floor(r.lo / k));
    const last = Math.ceil(r.hi / k);
    const places: number[] = [];
    for (let m = first; m <= last; m++) places.push(m);
    const ins = places.filter((m) => inside(k * m));
    if (ins.length !== 1) refuse(`${ins.length} multiples inside the range`);
    if (places.length > 5) refuse('too many multiples to draw');
    points.push({ id: 'lo', value: r.lo, kind: 'bound', seg: 0, ...(r.loIn ? {} : { strict: true }) });
    points.push({ id: 'hi', value: r.hi, kind: 'bound', seg: 0, ...(r.hiIn ? {} : { strict: true }) });
    for (const m of places) points.push({ id: 'p' + m, value: k * m, kind: 'mult', place: m, seg: 0 });
    L.pic([{
      say: now + `The number is ${r.loIn ? `${r.lo} or more` : `more than ${r.lo}`} and ${r.hiIn ? `${r.hi} or less` : `less than ${r.hi}`}.`,
      points: ['lo', 'hi'],
    }]);
    let res = -1;
    const answerPlace = ins[0];
    for (const m of places) {
      const x = k * m;
      const isIn = m === answerPlace;
      const say = isIn ? `${k} times ${m} is ${x}, more than ${r.lo} and less than ${r.hi}.`
        : x === r.lo ? `${k} times ${m} is ${x}: that is ${r.lo} itself, the edge, so it is not more than ${r.lo}.`
        : x < r.lo ? `${k} times ${m} is ${x}: too small.`
        : x === r.hi ? `${k} times ${m} is ${x}: that is ${r.hi} itself, the edge, so it is not less than ${r.hi}.`
        : `${k} times ${m} is ${x}: too big.`;
      const row = L.row(isIn ? 'result' : 'work', [num(k, kSrc), op('×'), pick(m), op('='), num(x)], {
        say,
        points: ['p' + m],
        out: isIn ? undefined : ['p' + m],
      });
      if (isIn) res = row;
    }
    answer = k * answerPlace;
    divisors.forEach((d, i) => {
      L.row('check', [num(answer, `L${res}:v`), op('÷'), num(d, tracks.length > 0 ? 'track:k' + i : 'given'), op('='), num(answer / d)], {
        say: i === 0 ? `Check: ${answer} divided by ${d} is ${answer / d}, with nothing left over.` : `And ${answer} divided by ${d} is ${answer / d}.`,
      }, 'checks');
    });
  } else if (shape === 'short') {
    // ── One short of the common multiple ──
    answer = step - short;
    if (answer < 1) refuse('nothing below the common multiple');
    const frame: Omit<DivFrame, 'show' | 'from'> = { say: `The number is ${short} short of ${step}: ${step} take away ${short} is ${answer}.` };
    if (asks < 2) {
      frame.ask = {
        prompt: 'So what is the number?',
        ...choicesOf(String(answer), [String(step + short), String(step)], v),
        ifNot: `We added ${short} to reach ${step}. Take it away again: ${answer}.`,
      };
      asks++;
    }
    const res = L.row('result', [num(step, 'meet'), op('−'), num(short, `L${shortRow}:v`), op('='), num(answer)], frame);
    const rs = input.remainders ?? [];
    divisors.forEach((d, i) => {
      const q = Math.floor(answer / d);
      L.row('check', [num(d, 'given'), op('×'), pick(q), op('+'), num(rs[i], 'given'), op('='), num(answer, `L${res}:v`)], {
        say: i === 0 ? `Check: ${d} times ${q} is ${d * q}, and ${rs[i]} more is ${answer}.` : `${d} times ${q} is ${d * q}, and ${rs[i]} more is ${answer}.`,
      }, 'checks');
    });
  } else {
    // ── Count the multiples in a range ──
    const r = input.range;
    if (!r) refuse('no range');
    const lo = r.loIn ? r.lo : r.lo + 1;
    const hi = r.hiIn ? r.hi : r.hi - 1;
    const a = Math.max(1, Math.ceil(lo / k));
    const b = Math.floor(hi / k);
    if (b < a) refuse('no multiple in the range');
    const pid = (m: number) => 'p' + m;
    const mult = (m: number, seg: number): StripPoint => ({ id: pid(m), value: k * m, kind: 'mult', place: m, seg });
    const below = a >= 2 ? a - 1 : 0;
    // One window when every multiple fits with its value and place readable.
    const values = [...(below ? [k * below] : []), r.lo, r.hi, k * (b + 1)];
    const span = Math.max(...values) - Math.min(...values, k * a);
    const room = ((LINE_X1 - LINE_X0) * k) / Math.max(1, span);
    const one = b - a + 1 <= MAX_ONE_WINDOW
      && room >= Math.max(numWidth(String(k * (b + 1)), VALUE_FONT), numWidth('×' + (b + 1), CHIP_FONT)) + 4;
    const seg1 = one ? 0 : 1;
    points.push({ id: 'lo', value: r.lo, kind: 'bound', seg: 0, ...(r.loIn ? {} : { strict: true }) });
    points.push({ id: 'hi', value: r.hi, kind: 'bound', seg: seg1, ...(r.hiIn ? {} : { strict: true }) });
    if (below) points.push(mult(below, 0));
    if (one) for (let m = a; m <= b; m++) points.push(mult(m, 0));
    else points.push(mult(a, 0), mult(b, 1));
    points.push(mult(b + 1, seg1));
    const butIds = input.but ? points.filter((p) => p.kind === 'mult' && p.value % input.but! === 0 && p.value >= lo && p.value <= hi).map((p) => p.id) : [];

    const ends = r.hiIn ? `${hi}` : `${hi}: below ${r.hi} means up to ${hi}`;
    L.pic([{ say: now + `We count the multiples of ${k} from ${lo} to ${ends}.`, points: ['lo', 'hi'] }]);
    let firstRow = -1;
    if (one) {
      const ms: number[] = [];
      for (let m = a; m <= b; m++) ms.push(m);
      L.pic([{
        say: `The multiples of ${k} in the range: ${listOf(ms.map((m) => k * m))}.`,
        points: [...(below ? [pid(below)] : []), ...ms.map(pid)],
        out: below ? [pid(below)] : undefined,
      }]);
    } else {
      if (below) {
        L.row('work', [num(k, kSrc), op('×'), pick(below), op('='), num(k * below)], {
          say: `${k} times ${below} is ${k * below}, too small.`,
          points: [pid(below)],
          out: [pid(below)],
        });
      }
      firstRow = L.row('work', [num(k, kSrc), op('×'), pick(a), op('='), num(k * a)], {
        say: a >= 2 ? `${k} times ${a} is ${k * a}: the first one in the range.` : `The first one is ${k} itself: ${k} times 1.`,
        points: [pid(a)],
      });
    }
    const lastRow = L.row('work', [num(k, kSrc), op('×'), pick(b), op('='), num(k * b)], {
      say: `${k} times ${b} is ${k * b}, still in the range.`,
      points: one ? undefined : [pid(b)],
      lift: ['pt:' + pid(b)],
    });
    const y = k * (b + 1);
    L.row('work', [num(k, kSrc), op('×'), pick(b + 1), op('='), num(y)], {
      say: `One more makes ${y}, ${r.hiIn ? `more than ${r.hi}` : y === r.hi ? `${r.hi} itself, which is not below it` : `past ${r.hi}`}.`,
      points: [pid(b + 1)],
      out: [pid(b + 1)],
    });
    const c = b - a + 1;
    const countKind = input.but ? 'work' : 'result';
    let countRow: number;
    if (a === 1) {
      countRow = L.row(countKind, [num(b, 'mult:' + pid(b)), label('numbers')], {
        say: `That is ${b} numbers: ${k} times 1 up to ${k} times ${b}.`,
      });
    } else {
      const frame: Omit<DivFrame, 'show' | 'from'> = {
        say: `From ${k} times ${a} to ${k} times ${b}: ${b} take away ${a}, and 1 more, is ${c}.`,
      };
      if (asks < 2) {
        frame.ask = {
          prompt: `How many multiples is that, from ${k} times ${a} to ${k} times ${b}?`,
          ...choicesOf(String(c), [String(c - 1), String(b)], v),
          ifNot: `Count both ends: ${b} take away ${a} is ${b - a}, and the first one makes ${c}.`,
        };
        asks++;
      }
      countRow = L.row(countKind, [num(b, 'mult:' + pid(b)), op('−'), num(a, 'mult:' + pid(a)), op('+'), pick(1), op('='), num(c)], frame);
    }
    answer = c;
    if (input.but) {
      const m = input.but;
      if (m % k !== 0 || m === k) refuse(`${m} is not a bigger multiple of ${k}`);
      const a2 = Math.ceil(lo / m);
      const b2 = Math.floor(hi / m);
      if (b2 < a2) refuse(`no multiple of ${m} in the range`);
      const c2 = b2 - a2 + 1;
      const f2 = points.find((p) => p.kind === 'mult' && p.value === m * a2);
      const l2 = points.find((p) => p.kind === 'mult' && p.value === m * b2);
      const r1 = L.row('work', [num(m, 'given'), op('×'), pick(a2), op('='), num(m * a2, f2 ? 'pt:' + f2.id : undefined)], {
        say: `${m / k === 2 ? `Every second multiple of ${k}` : m / k === 3 ? `Every third multiple of ${k}` : `Some multiples of ${k}`} is a multiple of ${m} too. They run from ${m} times ${a2}, which is ${m * a2},`,
        but: butIds,
      });
      const r2 = L.row('work', [num(m, 'given'), op('×'), pick(b2), op('='), num(m * b2, l2 ? 'pt:' + l2.id : undefined)], {
        say: `up to ${m} times ${b2}, which is ${m * b2}.`,
      });
      const cnt2 = L.row('work', [num(b2, `L${r2}:n1`), op('−'), num(a2, `L${r1}:n1`), op('+'), pick(1), op('='), num(c2)], {
        say: `So there are ${c2} multiples of ${m}: ${b2} take away ${a2}, and 1 more.`,
      });
      answer = c - c2;
      const res = L.row('result', [num(c, `L${countRow}:v`), op('−'), num(c2, `L${cnt2}:v`), op('='), num(answer)], {
        say: `They are not wanted: ${c} take away ${c2} is ${answer}.`,
      });
      L.row('check', [num(answer, `L${res}:v`), op('+'), num(c2, `L${cnt2}:v`), op('='), num(c, `L${countRow}:v`)], {
        say: `Check: the ${answer} we keep and the ${c2} we took away make all ${c}.`,
      });
    } else if (a === 1) {
      L.row('check', [num(k * b, `L${lastRow}:v`), op('÷'), num(k, kSrc), op('='), num(b)], {
        say: `Check: ${k * b} divided by ${k} is ${b}.`,
      });
    } else {
      L.row('check', [num(c, `L${countRow}:v`), op('+'), pick(a - 1), op('='), num(b, 'mult:' + pid(b))], {
        say: `Check: the ${c} we counted and the ${a - 1} smaller ones make all ${b}.`,
      });
    }
    void firstRow;
  }

  return {
    board: 'factors',
    goal: 'strip',
    shape,
    id: input.id,
    title: titleOf(input, step),
    divisors: [...divisors],
    step,
    ...(input.but !== undefined ? { but: input.but } : {}),
    ...(input.bound !== undefined ? { bound: input.bound } : {}),
    ...(input.strict ? { strict: true } : {}),
    ...(input.above !== undefined ? { above: input.above } : {}),
    ...(input.range ? { range: { ...input.range } } : {}),
    ...(input.remainders ? { remainders: [...input.remainders] } : {}),
    ...(input.sumOf ? { sumOf: [...input.sumOf] } : {}),
    ...(input.digitSum ? { digitSum: true } : {}),
    givens: [...input.givens],
    tracks,
    points,
    hops,
    answer,
    lines: L.lines,
  };
}

function titleOf(input: StripInput, step: number): string {
  const ds = listOf(input.divisors);
  switch (input.shape) {
    case 'below': return `Greatest multiple of ${step}`;
    case 'from': return `Smallest multiple of ${step} from ${input.bound}`;
    case 'add': return `Add to ${input.bound} to make a multiple of ${step}`;
    case 'between': return `A multiple of ${ds} in a range`;
    case 'short': return `Short of a multiple of ${ds}`;
    case 'count': return input.but ? `Multiples of ${ds} but not ${input.but}` : `Count the multiples of ${ds}`;
    case 'remainder': return `The remainder when ${input.bound} is divided by ${step}`;
  }
}

/** "What is 1140 take away 57?" with the answer and two near misses. */
function predict(pv: number, k: number, nv: number, back: boolean, v: number): StepAsk {
  return {
    prompt: `What is ${pv} ${back ? 'take away' : 'add'} ${k}?`,
    ...choicesOf(String(nv), [String(nv + 10), String(nv - 10)], v),
    ifNot: cap(`${pv} ${back ? 'take away' : 'and'} ${k} ${back ? 'is' : 'make'} ${nv}.`),
  };
}
