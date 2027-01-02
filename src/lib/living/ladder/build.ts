/**
 * Recipes for the unit ladder: a few exact numbers (read from the lesson by fromLesson.ts)
 * become a scene. Every value is worked out here again in exact fractions; a recipe returns
 * null when a step would not be one rung, a value would not be a tidy decimal, or the numbers
 * do not fit the shape. The truth rules (checks.ts) then check the whole scene, including that
 * it fits a phone. Nothing here calls a model. Client-safe.
 *
 *   convert     one step up or down the ladder, with the grouping strip; ends on the key
 *   containers  litres poured into glasses of so many millilitres: per litre, sharing the
 *               millilitres, or with some left over; ends on the key
 *   prelude     one change of unit (one or two tokens), or a mixed amount joined into the small
 *               unit; hands back to the lesson
 *   Grade 4     buildJoinUp (a mixed amount in its big unit), buildSplit (a decimal amount as a
 *               mixed one), buildConvert2 (two rungs, one step at a time); all end on the key
 */

import * as R from '../build/rational';
import type { Q } from '../build/rational';
import { LADDERS, factorBetween, familyOf, rungIndex, rungOf, stepFact, type Family, type UnitId } from '../units';
import { num } from '../ratio/format';
import type { FillStrip, GroupStrip, LadderAsk, LadderFrame, LadderLop, LadderScene, LadderStage } from './types';

// ── Small helpers ────────────────────────────────────────────────────────────

function hash(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
  return h;
}

export function cap(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/** A child's turn: the right choice is `choices[0]`, placed by the question id so it moves about. */
function turn(qid: string, prompt: string, choices: string[], ifNot: string, extra: { lopsided?: Record<number, LadderLop | undefined>; replies?: Record<number, string> } = {}): LadderAsk {
  const uniq = Array.from(new Set(choices));
  const shift = hash(qid + prompt) % uniq.length;
  const order = uniq.map((_, i) => (i + shift) % uniq.length);
  const ask: LadderAsk = { prompt, choices: order.map((i) => uniq[i]), answer: order.indexOf(0), ifNot };
  const remap = <T>(m: Record<number, T | undefined> | undefined): Record<number, T> | undefined => {
    if (!m) return undefined;
    const out: Record<number, T> = {};
    for (const [k, v] of Object.entries(m)) {
      const i = uniq.indexOf(choices[Number(k)]);
      if (v !== undefined && i > 0) out[order.indexOf(i)] = v;
    }
    return Object.keys(out).length > 0 ? out : undefined;
  };
  const lop = remap(extra.lopsided);
  if (lop) ask.lopsided = lop;
  const rep = remap(extra.replies);
  if (rep) ask.replies = rep;
  return ask;
}

const n = (v: Q) => num(v) as string;

/** Spoken with its unit: "1400 centimetres", "1 metre". */
export function saidUnit(v: Q, u: UnitId): string {
  const r = rungOf(u);
  return `${n(v)} ${R.isOne(v) ? r.saidOne : r.said}`;
}

const LADDER_NAME: Record<Family, string> = { length: 'length', mass: 'weight', capacity: 'capacity', time: 'time' };

function tidy(v: Q): boolean {
  return R.sign(v) > 0 && num(v) !== null;
}

function plural(word: string): string {
  if (/(s|sh|ch|x)$/i.test(word)) return word + 'es';
  if (/[^aeiou]y$/i.test(word)) return word.slice(0, -1) + 'ies';
  return word + 's';
}

/** One step between two rungs of a family: its index (the bigger rung), factor and direction; null when not one rung. */
function oneStep(from: UnitId, to: UnitId): { step: number; f: number; up: boolean; family: Family } | null {
  const a = rungIndex(from);
  const b = rungIndex(to);
  if (Math.abs(a - b) !== 1) return null;
  const big = a < b ? from : to;
  const small = a < b ? to : from;
  const f = factorBetween(big, small);
  if (f === null) return null;
  return { step: Math.min(a, b), f, up: a > b, family: familyOf(from) };
}

function sceneBase(id: string, title: string, family: Family): Pick<LadderScene, 'board' | 'id' | 'title' | 'family' | 'rungs'> {
  return { board: 'ladder', id: `ladder-${id}`, title, family, rungs: LADDERS[family].rungs.map((r) => r.unit) };
}

// ── convert ──────────────────────────────────────────────────────────────────

export interface ConvertParams {
  id: string;
  from: UnitId;
  to: UnitId;
  value: Q;
  givens: number[];
}

/** Convert N of one unit to the next unit up or down: the token moves one rung. */
export function buildConvert(p: ConvertParams): LadderScene | null {
  const s = oneStep(p.from, p.to);
  if (!s || !tidy(p.value)) return null;
  const { step, f, up, family } = s;
  const F = R.q(f);
  const N = p.value;
  const M = up ? R.div(N, F) : R.mul(N, F);
  if (!tidy(M)) return null;
  const L = LADDERS[family];
  const big = L.rungs[step];
  const small = L.rungs[step + 1];
  const fromR = rungOf(p.from);
  const toR = rungOf(p.to);

  const whole = up ? N : M;
  const count = up ? M : N;
  const group: GroupStrip | undefined = count.d === 1 && count.n >= 1 ? { whole, unit: small.unit, block: F, count: count.n, big: big.unit } : undefined;

  const wrongV = up ? R.mul(N, F) : R.div(N, F);
  const wrongT = num(wrongV);
  const lop: LadderLop | undefined = wrongT !== null && R.sign(wrongV) > 0 ? { token: { rung: p.to, col: 0, value: wrongV, text: wrongT } } : undefined;
  const ask = up
    ? turn(p.id, `${cap(big.said)} are bigger. Will the number of ${big.said} be bigger or smaller than ${n(N)}?`, ['Smaller', 'Bigger'],
      `A ${big.saidOne} is a big unit. We need fewer of them, not more.`, { lopsided: { 1: lop } })
    : turn(p.id, `${cap(small.said)} are smaller. Will the number of ${small.said} be bigger or smaller than ${n(N)}?`, ['Bigger', 'Smaller'],
      `A ${small.saidOne} is a small unit. We need more of them, not fewer.`, { lopsided: { 1: lop } });

  const solve: LadderFrame[] = [
    {
      say: `Here is the ${LADDER_NAME[family]} ladder. Big units at the top, small ones at the bottom. Our ${n(N)} is on the ${fromR.saidOne} step.`,
      show: ['ladder'],
      place: [{ id: 'a', rung: p.from, value: N, col: 0 }],
    },
    {
      say: `1 ${big.saidOne} is ${f} ${small.said}. Going down a step we multiply by ${f}; going up we divide by ${f}.`,
      fact: { text: stepFact(family, step), step },
    },
    {
      say: up ? 'Bigger units, so fewer of them.' : 'Smaller units, so more of them.',
      ask,
      ...(group ? { show: ['strip'] as Array<'strip'> } : {}),
    },
  ];
  if (group) {
    solve.push({
      say: up
        ? `Every ${f} ${small.said} make 1 ${big.saidOne}, so we count the lots of ${f} in ${n(whole)}.`
        : `Each ${big.saidOne} is a block of ${f} ${small.said}, and we have ${n(N)} of them.`,
      group: true,
    });
  }
  solve.push({
    say: up ? `Up one step: ${n(N)} ÷ ${f} is ${n(M)}.` : `Down one step: ${n(N)} × ${f} is ${n(M)}.`,
    note: `${n(N)} ${up ? '÷' : '×'} ${f}`,
    move: { token: 'a', to: p.to, op: up ? '÷' : '×', factor: F, value: M },
    ledger: `${n(N)} ${up ? '÷' : '×'} ${f} = ${n(M)}`,
  });
  solve.push({
    say: `So ${saidUnit(N, p.from)} is the same ${L.measure} as ${saidUnit(M, p.to)}.`,
    card: { text: `${n(N)} ${fromR.short} = ${n(M)} ${toR.short}`, value: M },
    ring: ['card'],
  });
  const check: LadderFrame[] = [{
    say: `Check: back ${up ? 'down' : 'up'} the step, ${n(M)} ${up ? '×' : '÷'} ${f} is ${n(N)}, just where we started.`,
    back: { id: 'chk', token: 'a', to: p.from, op: up ? '×' : '÷', factor: F, value: N },
    ledger: `${n(M)} ${up ? '×' : '÷'} ${f} = ${n(N)}`,
    tick: true,
  }];
  return {
    ...sceneBase(p.id, `${n(N)} ${fromR.short} in ${toR.short}`, family),
    shape: 'convert',
    ...(group ? { group } : {}),
    givens: p.givens,
    answer: { at: 'card', value: M, unit: p.to },
    lines: [{ kind: 'solve', frames: solve }, { kind: 'check', frames: check }],
  };
}

// ── containers ───────────────────────────────────────────────────────────────

export interface ContainersParams {
  id: string;
  container: string;
  glassName: string;
  litres: Q;
  glass: Q;
  route: 'perLitre' | 'share' | 'leftover';
  /** share and leftover: the lesson's simpler sum "a ÷ b" (zeros crossed off). */
  simpler?: [Q, Q];
  /**
   * Per litre, Grade 4: how the lesson counts every glass once it knows a litre's. 'times' (the
   * default): "litres × glasses in a litre"; 'share': the millilitres shared out, "X ÷ g".
   */
  total?: 'times' | 'share';
  givens: number[];
}

/** Litres into glasses of so many millilitres. */
export function buildContainers(p: ContainersParams): LadderScene | null {
  const Lq = p.litres;
  const g = p.glass;
  if (!tidy(Lq) || !tidy(g) || g.d !== 1) return null;
  const X = R.mul(Lq, R.q(1000));
  if (X.d !== 1) return null;
  const q = Math.floor(X.n / g.n);
  const r = X.n - q * g.n;
  if (q < 1) return null;
  const glasses = plural(p.glassName);
  const gl = (k: number) => (k === 1 ? p.glassName : glasses);
  const route = p.route;
  if ((route === 'leftover') !== (r > 0)) return null;
  let fill: FillStrip;
  const solve: LadderFrame[] = [
    {
      say: `The ${p.container} holds ${saidUnit(Lq, 'l')}. Each ${p.glassName} holds ${n(g)} millilitres. Two different units.`,
      show: ['ladder'],
      place: [{ id: 'a', rung: 'l', value: Lq, col: 0 }],
      chip: `1 ${p.glassName} = ${n(g)} ml`,
    },
    {
      say: `1 litre is 1000 millilitres. Down one step: ${n(Lq)} × 1000 is ${n(X)} millilitres.`,
      fact: { text: stepFact('capacity', 0), step: 0 },
      note: `${n(Lq)} × 1000`,
      move: { token: 'a', to: 'ml', op: '×', factor: R.q(1000), value: X },
      ledger: `${n(Lq)} × 1000 = ${n(X)}`,
    },
    { say: `Now pour the ${n(X)} millilitres into ${glasses} of ${n(g)}.`, show: ['strip'] },
  ];
  const check: LadderFrame[] = [];
  if (route === 'perLitre') {
    if (1000 % g.n !== 0 || Lq.d !== 1) return null;
    const k = 1000 / g.n;
    const total = Lq.n * k;
    if (total !== q) return null;
    fill = { whole: X, glass: g, glassName: p.glassName, route, glasses: q, left: R.ZERO, perLitre: k, litres: Lq.n };
    const wrong = [k * 10, k > 2 ? k - 1 : k + 1].filter((w) => w !== k);
    const replies: Record<number, string> = {};
    wrong.forEach((w, i) => { replies[i + 1] = `${n(g)} × ${w} is ${g.n * w}, not 1000.`; });
    solve.push({
      say: `1 litre is 1000 millilitres, and ${n(g)} × ${k} is 1000. So 1 litre fills ${k} ${gl(k)}.`,
      ask: turn(p.id, `How many ${n(g)} ml ${glasses} fill 1 litre?`, [String(k), ...wrong.map(String)], `Count the ${glasses} in 1000 millilitres.`, { replies }),
      fill: { open: true },
      card: { text: `1 litre fills ${k} ${gl(k)}`, value: R.q(k) },
      ledger: `${n(g)} × ${k} = 1000`,
    });
    if (p.total === 'share') {
      solve.push({
        say: `Share the ${n(X)} millilitres into ${glasses} of ${n(g)}: ${n(X)} ÷ ${n(g)} is ${total} ${gl(total)}. That is ${k} in each of the ${n(Lq)} litres.`,
        fill: { glasses: total, perLitre: true },
        count: { text: `${total} ${gl(total)}`, value: R.q(total) },
        ledger: `${n(X)} ÷ ${n(g)} = ${total}`,
      });
    } else {
      solve.push({
        say: `${n(Lq)} litres, ${k} ${gl(k)} in each: ${n(Lq)} × ${k} is ${total} ${gl(total)}.`,
        fill: { glasses: total, perLitre: true },
        count: { text: `${total} ${gl(total)}`, value: R.q(total) },
        ledger: `${n(Lq)} × ${k} = ${total}`,
      });
    }
    solve.push({ say: `So we can fill ${total} ${gl(total)}.`, ring: ['count'] });
    check.push({ say: `Check: ${total} ${gl(total)} of ${n(g)} millilitres make ${n(X)}, the whole ${p.container}.`, ledger: `${total} × ${n(g)} = ${n(X)}`, tick: true });
  } else {
    const sim = p.simpler;
    if (!sim || !R.eq(R.div(sim[0], sim[1]), R.div(X, g))) return null;
    const [a, b] = sim;
    if (route === 'share') {
      fill = { whole: X, glass: g, glassName: p.glassName, route, glasses: q, left: R.ZERO };
      const wrong = `${n(R.mul(a, R.q(10)))} ÷ ${n(b)}`;
      solve.push({
        say: `${n(X)} ÷ ${n(g)} is the same as ${n(a)} ÷ ${n(b)}.`,
        ask: turn(p.id, `Which sum has the same answer as ${n(X)} ÷ ${n(g)}?`, [`${n(a)} ÷ ${n(b)}`, wrong],
          `Cross off the same number of zeros from both numbers.`),
        note: `${n(X)} ÷ ${n(g)} = ${n(a)} ÷ ${n(b)}`,
      });
      solve.push({
        say: `${n(a)} ÷ ${n(b)} is ${q}: ${q} ${gl(q)}.`,
        fill: { glasses: q },
        count: { text: `${q} ${gl(q)}`, value: R.q(q) },
        ledger: `${n(a)} ÷ ${n(b)} = ${q}`,
      });
      solve.push({ say: `So we can fill ${q} ${gl(q)}.`, ring: ['count'] });
      check.push({ say: `Check: ${q} ${gl(q)} of ${n(g)} millilitres make ${n(X)}, the whole ${p.container}.`, ledger: `${q} × ${n(g)} = ${n(X)}`, tick: true });
    } else {
      if (b.d !== 1 || a.d !== 1) return null;
      fill = { whole: X, glass: g, glassName: p.glassName, route, glasses: q, left: R.q(r) };
      const used = q * g.n;
      const Y = (q + 1) * g.n;
      solve.push({
        say: `${n(X)} ÷ ${n(g)} is the same as ${n(a)} ÷ ${n(b)}. ${n(a)} ÷ ${n(b)} is ${q}, with some left over.`,
        note: `${n(X)} ÷ ${n(g)} = ${n(a)} ÷ ${n(b)}`,
        ledger: `${n(b)} × ${q} = ${b.n * q}`,
      });
      solve.push({
        say: `${q} ${gl(q)} use ${n(g)} × ${q}: ${used} millilitres.`,
        fill: { glasses: q },
        ledger: `${n(g)} × ${q} = ${used}`,
      });
      solve.push({
        say: `That leaves ${r} millilitres. Not enough for another ${p.glassName}.`,
        fill: { left: true },
        ledger: `${n(X)} − ${used} = ${r}`,
      });
      solve.push({
        say: `Another ${p.glassName} would need ${n(g)} × ${q + 1}, that is ${Y} millilitres: more than we have. So we can fill ${q} ${gl(q)}.`,
        ask: turn(p.id, `How many ${glasses} can be filled?`, [String(q), String(q + 1)],
          `Look: that ${p.glassName} is outside the ${p.container}. We only have ${r} millilitres for it.`, { lopsided: { 1: { ghost: true } } }),
        fill: { ghost: true },
        ledger: `${n(g)} × ${q + 1} = ${Y}`,
        count: { text: `${q} ${gl(q)}`, value: R.q(q) },
        ring: ['count'],
      });
      check.push({ say: `Check: ${q} ${gl(q)} and ${r} millilitres make the whole ${n(X)}.`, ledger: `${n(g)} × ${q} + ${r} = ${n(X)}`, tick: true });
    }
  }
  return {
    ...sceneBase(p.id, `${n(Lq)} litres in ${glasses}`, 'capacity'),
    shape: 'containers',
    container: p.container,
    fill,
    givens: p.givens,
    answer: { at: 'count', value: R.q(q), unit: 'glasses' },
    lines: [{ kind: 'solve', frames: solve }, { kind: 'check', frames: check }],
  };
}

// ── prelude ──────────────────────────────────────────────────────────────────

const STEP_CHOICES = [10, 100, 1000];

function factTurn(qid: string, big: { saidOne: string }, small: { said: string }, f: number, up: boolean): LadderAsk {
  const others = STEP_CHOICES.filter((c) => c !== f);
  const prompt = up ? `How many ${small.said} make 1 ${big.saidOne}?` : `1 ${big.saidOne} is how many ${small.said}?`;
  return turn(qid, prompt, [String(f), ...others.map(String)], `Each step on this ladder has its own number. This one is ${f}.`);
}

export interface ChangeParams {
  id: string;
  /** One or two amounts in the same unit, each moved one rung to `to`. */
  values: Q[];
  from: UnitId;
  to: UnitId;
  givens: number[];
}

/** One change of unit before the lesson's own working; hands back. */
export function buildChange(p: ChangeParams): LadderScene | null {
  const s = oneStep(p.from, p.to);
  if (!s || p.values.length < 1 || p.values.length > 2 || !STEP_CHOICES.includes(s.f)) return null;
  const { step, f, up, family } = s;
  const F = R.q(f);
  const L = LADDERS[family];
  const big = L.rungs[step];
  const small = L.rungs[step + 1];
  const outs = p.values.map((v) => (up ? R.div(v, F) : R.mul(v, F)));
  if (!p.values.every(tidy) || !outs.every(tidy)) return null;
  const ids = ['a', 'b'];
  const fromR = rungOf(p.from);
  const toR = rungOf(p.to);
  const op = up ? '÷' : '×';
  const start = p.values.length === 1
    ? `We start with ${saidUnit(p.values[0], p.from)}.`
    : `We start with ${n(p.values[0])} and ${n(p.values[1])} ${fromR.said}.`;
  const solve: LadderFrame[] = [{
    say: `Here is the ${LADDER_NAME[family]} ladder. ${start}`,
    show: ['ladder'],
    place: p.values.map((v, i) => ({ id: ids[i], rung: p.from, value: v, col: i })),
  }];
  p.values.forEach((v, i) => {
    const line = `${n(v)} ${op} ${f} = ${n(outs[i])}`;
    const move = { token: ids[i], to: p.to, op: op as '×' | '÷', factor: F, value: outs[i] };
    if (i === 0) {
      solve.push({
        say: `1 ${big.saidOne} is ${f} ${small.said}. ${up ? 'Up' : 'Down'} one step: ${n(v)} ${op} ${f} is ${n(outs[i])}.`,
        ask: factTurn(p.id, big, small, f, up),
        fact: { text: stepFact(family, step), step },
        note: `${n(v)} ${op} ${f}`,
        move,
        ledger: line,
      });
    } else {
      solve.push({ say: `And ${n(v)} ${op} ${f} is ${n(outs[i])}.`, note: `${n(v)} ${op} ${f}`, move, ledger: line });
    }
  });
  const lines: LadderStage[] = [];
  if (p.values.length === 1) {
    solve.push({ say: `So it is ${saidUnit(outs[0], p.to)}.`, ring: ['token:a'] });
    lines.push({ kind: 'solve', frames: solve });
    const back = up ? '×' : '÷';
    lines.push({
      kind: 'check',
      frames: [{
        say: `Check: back ${up ? 'down' : 'up'} the step, ${n(outs[0])} ${back} ${f} is ${n(p.values[0])}, just where we started. Now the rest of the story.`,
        back: { id: 'chk', token: 'a', to: p.from, op: back, factor: F, value: p.values[0] },
        ledger: `${n(outs[0])} ${back} ${f} = ${n(p.values[0])}`,
        tick: true,
      }],
    });
  } else {
    solve.push({ say: `So they are ${n(outs[0])} and ${n(outs[1])} ${toR.said}. Now the rest of the story.`, ring: ['token:a', 'token:b'] });
    lines.push({ kind: 'solve', frames: solve });
  }
  const last = outs[outs.length - 1];
  return {
    ...sceneBase(p.id, `${p.values.map(n).join(' and ')} ${fromR.short} in ${toR.short}`, family),
    shape: 'prelude',
    givens: p.givens,
    answer: { at: `token:${ids[outs.length - 1]}`, value: last, unit: p.to },
    lines,
  };
}

export interface JoinParams {
  id: string;
  big: { value: Q; unit: UnitId };
  small: { value: Q; unit: UnitId };
  givens: number[];
}

/** A mixed amount (1 kg 350 g) joined into the small unit; hands back. */
export function buildJoin(p: JoinParams): LadderScene | null {
  const s = oneStep(p.big.unit, p.small.unit);
  if (!s || s.up) return null;
  const { step, f, family } = s;
  const F = R.q(f);
  const a = p.big.value;
  const c = p.small.value;
  if (!tidy(a) || !tidy(c) || R.cmp(c, F) >= 0) return null;
  const af = R.mul(a, F);
  const b = R.add(af, c);
  if (!tidy(af) || !tidy(b)) return null;
  const L = LADDERS[family];
  const big = L.rungs[step];
  const small = L.rungs[step + 1];
  const solve: LadderFrame[] = [
    {
      say: `Here is the ${LADDER_NAME[family]} ladder. We have ${saidUnit(a, p.big.unit)} and ${saidUnit(c, p.small.unit)}: one part on each step.`,
      show: ['ladder'],
      place: [{ id: 'a', rung: p.big.unit, value: a, col: 0 }, { id: 'c', rung: p.small.unit, value: c, col: 1 }],
    },
    {
      say: `1 ${big.saidOne} is ${f} ${small.said}. Down one step: ${n(a)} × ${f} is ${n(af)}.`,
      ask: factTurn(p.id, big, small, f, false),
      fact: { text: stepFact(family, step), step },
      note: `${n(a)} × ${f}`,
      move: { token: 'a', to: p.small.unit, op: '×', factor: F, value: af },
      ledger: `${n(a)} × ${f} = ${n(af)}`,
    },
    {
      say: `Now both parts are ${small.said}. ${n(af)} and ${n(c)} make ${saidUnit(b, p.small.unit)}.`,
      join: { tokens: ['a', 'c'], into: { id: 'b', rung: p.small.unit, value: b, col: 0 } },
      note: `${n(af)} + ${n(c)}`,
      ledger: `${n(af)} + ${n(c)} = ${n(b)}`,
      ring: ['token:b'],
    },
  ];
  const check: LadderFrame[] = [{
    say: `Check: ${saidUnit(b, p.small.unit)} is ${saidUnit(a, p.big.unit)}, with ${saidUnit(c, p.small.unit)} over. Now the rest of the story.`,
    ledger: `${n(a)} × ${f} + ${n(c)} = ${n(b)}`,
    tick: true,
  }];
  return {
    ...sceneBase(p.id, `${n(a)} ${big.short} ${n(c)} ${small.short} in ${small.short}`, family),
    shape: 'prelude',
    givens: p.givens,
    answer: { at: 'token:b', value: b, unit: p.small.unit },
    lines: [{ kind: 'solve', frames: solve }, { kind: 'check', frames: check }],
  };
}

// ── Grade 4: mixed amounts in one unit, and decimal amounts as mixed ones ────

export interface JoinUpParams {
  id: string;
  big: { value: Q; unit: UnitId };
  small: { value: Q; unit: UnitId };
  givens: number[];
}

/**
 * Grade 4: a mixed amount (18 kg 84 g) written in the big unit. The small part goes up one step
 * (84 ÷ 1000 = 0.084) and joins the big part (18 + 0.084 = 18.084). Ends on the key.
 */
export function buildJoinUp(p: JoinUpParams): LadderScene | null {
  const s = oneStep(p.big.unit, p.small.unit);
  if (!s || s.up || !STEP_CHOICES.includes(s.f)) return null;
  const { step, f, family } = s;
  const F = R.q(f);
  const a = p.big.value;
  const c = p.small.value;
  if (!tidy(a) || !tidy(c) || R.cmp(c, F) >= 0) return null;
  const v = R.div(c, F);
  const w = R.add(a, v);
  const back = R.mul(w, F);
  if (!tidy(v) || !tidy(w) || !tidy(back)) return null;
  const L = LADDERS[family];
  const big = L.rungs[step];
  const small = L.rungs[step + 1];
  const solve: LadderFrame[] = [
    {
      say: `Here is the ${LADDER_NAME[family]} ladder. We have ${saidUnit(a, p.big.unit)} and ${saidUnit(c, p.small.unit)}: one part on each step.`,
      show: ['ladder'],
      place: [{ id: 'a', rung: p.big.unit, value: a, col: 0 }, { id: 'c', rung: p.small.unit, value: c, col: 1 }],
    },
    {
      say: `We want it all in ${big.said}. 1 ${big.saidOne} is ${f} ${small.said}. Up one step: ${n(c)} ÷ ${f} is ${n(v)}.`,
      ask: factTurn(p.id, big, small, f, true),
      fact: { text: stepFact(family, step), step },
      note: `${n(c)} ÷ ${f}`,
      move: { token: 'c', to: p.big.unit, op: '÷', factor: F, value: v },
      ledger: `${n(c)} ÷ ${f} = ${n(v)}`,
    },
    {
      say: `Now both parts are ${big.said}. ${n(a)} and ${n(v)} make ${saidUnit(w, p.big.unit)}.`,
      join: { tokens: ['a', 'c'], into: { id: 'b', rung: p.big.unit, value: w, col: 0 } },
      note: `${n(a)} + ${n(v)}`,
      ledger: `${n(a)} + ${n(v)} = ${n(w)}`,
      ring: ['token:b'],
    },
  ];
  const check: LadderFrame[] = [{
    say: `Check: back down the step, ${n(w)} × ${f} is ${saidUnit(back, p.small.unit)}. That is ${saidUnit(a, p.big.unit)} and ${saidUnit(c, p.small.unit)}, just what we had.`,
    ledger: `${n(w)} × ${f} = ${n(back)}`,
    tick: true,
  }];
  return {
    ...sceneBase(p.id, `${n(a)} ${big.short} ${n(c)} ${small.short} in ${big.short}`, family),
    shape: 'mixed',
    givens: p.givens,
    answer: { at: 'token:b', value: w, unit: p.big.unit },
    lines: [{ kind: 'solve', frames: solve }, { kind: 'check', frames: check }],
  };
}

export interface SplitParams {
  id: string;
  /** The decimal amount (2.5) in the big unit. */
  value: Q;
  big: UnitId;
  small: UnitId;
  givens: number[];
}

/**
 * Grade 4: a decimal amount (2.5 kg) written as a mixed one. It splits into its whole units and
 * the part left (2 + 0.5 = 2.5); the part goes down one step (0.5 × 1000 = 500). Ends on the key,
 * "2 kg 500 g".
 */
export function buildSplit(p: SplitParams): LadderScene | null {
  const s = oneStep(p.big, p.small);
  if (!s || s.up || !STEP_CHOICES.includes(s.f)) return null;
  const { step, f, family } = s;
  const F = R.q(f);
  const x = p.value;
  if (!tidy(x)) return null;
  const whole = R.q(Math.floor(R.toNumber(x)));
  const part = R.sub(x, whole);
  if (R.sign(whole) <= 0 || R.sign(part) <= 0 || R.cmp(part, R.ONE) >= 0) return null;
  const small = R.mul(part, F);
  if (!tidy(part) || !tidy(small)) return null;
  const L = LADDERS[family];
  const bigR = L.rungs[step];
  const smallR = L.rungs[step + 1];
  const solve: LadderFrame[] = [
    {
      say: `Here is the ${LADDER_NAME[family]} ladder. Our ${n(x)} is on the ${bigR.saidOne} step.`,
      show: ['ladder'],
      place: [{ id: 'a', rung: p.big, value: x, col: 0 }],
    },
    {
      say: `${n(x)} ${bigR.said} is ${saidUnit(whole, p.big)} and ${n(part)} of a ${bigR.saidOne} more.`,
      split: { token: 'a', into: [{ id: 'w', rung: p.big, value: whole, col: 0 }, { id: 'c', rung: p.big, value: part, col: 1 }] },
      ledger: `${n(whole)} + ${n(part)} = ${n(x)}`,
    },
    {
      say: `The ${n(part)} is less than 1 ${bigR.saidOne}, so we write it in ${smallR.said}. 1 ${bigR.saidOne} is ${f} ${smallR.said}. Down one step: ${n(part)} × ${f} is ${n(small)}.`,
      ask: factTurn(p.id, bigR, smallR, f, false),
      fact: { text: stepFact(family, step), step },
      note: `${n(part)} × ${f}`,
      move: { token: 'c', to: p.small, op: '×', factor: F, value: small },
      ledger: `${n(part)} × ${f} = ${n(small)}`,
    },
    {
      say: `So ${saidUnit(x, p.big)} is ${saidUnit(whole, p.big)} ${saidUnit(small, p.small)}.`,
      ring: ['token:w', 'token:c'],
    },
  ];
  const check: LadderFrame[] = [{
    say: `Check: back up the step, ${n(small)} ÷ ${f} is ${n(part)}, and ${n(whole)} and ${n(part)} make ${n(x)}.`,
    ledger: `${n(small)} ÷ ${f} = ${n(part)}`,
    tick: true,
  }];
  return {
    ...sceneBase(p.id, `${n(x)} ${bigR.short} in ${bigR.short} and ${smallR.short}`, family),
    shape: 'mixed',
    givens: p.givens,
    answer: { at: 'token:c', value: small, unit: p.small },
    lines: [{ kind: 'solve', frames: solve }, { kind: 'check', frames: check }],
  };
}

export interface Convert2Params {
  id: string;
  from: UnitId;
  to: UnitId;
  value: Q;
  givens: number[];
}

/** A unit as a card writes it: "cm", "7200 seconds" (the time and capacity rungs are words). */
function cardUnit(v: Q, u: UnitId): string {
  const r = rungOf(u);
  return /^[a-z]{1,2}$/.test(r.short) ? r.short : R.isOne(v) ? r.saidOne : r.said;
}

/**
 * Grade 4: a conversion two rungs apart (2 hours = ? seconds), one step at a time, as the lesson
 * writes it: "2 × 60 = 120", then "120 × 60 = 7200". Ends on the key.
 */
export function buildConvert2(p: Convert2Params): LadderScene | null {
  const a = rungIndex(p.from);
  const b = rungIndex(p.to);
  if (familyOf(p.from) !== familyOf(p.to) || Math.abs(a - b) !== 2) return null;
  const family = familyOf(p.from);
  const L = LADDERS[family];
  const mid = L.rungs[(a + b) / 2].unit;
  const s1 = oneStep(p.from, mid);
  const s2 = oneStep(mid, p.to);
  if (!s1 || !s2 || s1.up !== s2.up || !tidy(p.value)) return null;
  const up = s1.up;
  const op = up ? '÷' : '×';
  const N = p.value;
  const F1 = R.q(s1.f);
  const F2 = R.q(s2.f);
  const M1 = up ? R.div(N, F1) : R.mul(N, F1);
  const M2 = up ? R.div(M1, F2) : R.mul(M1, F2);
  if (!tidy(M1) || !tidy(M2)) return null;
  const fromR = rungOf(p.from);
  const midR = rungOf(mid);
  const toR = rungOf(p.to);
  const stepSay = (big: { saidOne: string }, small: { said: string }, f: number) => `1 ${big.saidOne} is ${f} ${small.said}.`;
  const ask = up
    ? turn(p.id, `${cap(toR.said)} are bigger. Will the number of ${toR.said} be bigger or smaller than ${n(N)}?`, ['Smaller', 'Bigger'],
      `A ${toR.saidOne} is a big unit. We need fewer of them, not more.`)
    : turn(p.id, `${cap(toR.said)} are smaller. Will the number of ${toR.said} be bigger or smaller than ${n(N)}?`, ['Bigger', 'Smaller'],
      `A ${toR.saidOne} is a small unit. We need more of them, not fewer.`);
  const big1 = up ? midR : fromR;
  const small1 = up ? fromR : midR;
  const big2 = up ? toR : midR;
  const small2 = up ? midR : toR;
  const solve: LadderFrame[] = [
    {
      say: `Here is the ${LADDER_NAME[family]} ladder. Big units at the top, small ones at the bottom. Our ${n(N)} is on the ${fromR.saidOne} step.`,
      show: ['ladder'],
      place: [{ id: 'a', rung: p.from, value: N, col: 0 }],
    },
    { say: `We go ${up ? 'up' : 'down'} two steps, one at a time. ${up ? 'Bigger units, so fewer of them.' : 'Smaller units, so more of them.'}`, ask },
    {
      say: `${stepSay(big1, small1, s1.f)} ${up ? 'Up' : 'Down'} one step: ${n(N)} ${op} ${s1.f} is ${n(M1)} ${midR.said}.`,
      fact: { text: stepFact(family, s1.step), step: s1.step },
      note: `${n(N)} ${op} ${s1.f}`,
      move: { token: 'a', to: mid, op, factor: F1, value: M1 },
      ledger: `${n(N)} ${op} ${s1.f} = ${n(M1)}`,
    },
    {
      say: `${stepSay(big2, small2, s2.f)} ${up ? 'Up' : 'Down'} one more step: ${n(M1)} ${op} ${s2.f} is ${n(M2)}.`,
      fact: { text: stepFact(family, s2.step), step: s2.step },
      note: `${n(M1)} ${op} ${s2.f}`,
      move: { token: 'a', to: p.to, op, factor: F2, value: M2 },
      ledger: `${n(M1)} ${op} ${s2.f} = ${n(M2)}`,
    },
    {
      say: `So ${saidUnit(N, p.from)} is the same ${L.measure} as ${saidUnit(M2, p.to)}.`,
      card: { text: `${n(N)} ${cardUnit(N, p.from)} = ${n(M2)} ${cardUnit(M2, p.to)}`, value: M2 },
      ring: ['card'],
    },
  ];
  const back = up ? '×' : '÷';
  const check: LadderFrame[] = [{
    say: `Check: back ${up ? 'down' : 'up'} the steps, ${n(M2)} ${back} ${s2.f} is ${n(M1)}, and ${n(M1)} ${back} ${s1.f} is ${n(N)}, just where we started.`,
    ledger: `${n(M2)} ${back} ${s2.f} = ${n(M1)}`,
    tick: true,
  }];
  return {
    ...sceneBase(p.id, `${n(N)} ${fromR.short} in ${toR.short}`, family),
    shape: 'convert',
    givens: p.givens,
    answer: { at: 'card', value: M2, unit: p.to },
    lines: [{ kind: 'solve', frames: solve }, { kind: 'check', frames: check }],
  };
}
