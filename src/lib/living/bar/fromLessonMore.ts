/**
 * The bar board's newer lesson adapters: simple interest on the year strip, more per-cent bars
 * (design/living-maths/boards/money.md, parts B and C) and four shapes of mixed problems
 * (counting-boxes.md, part 2). Each reads a question's lesson (written and checked offline):
 * the quantities from the story the lesson tells before its working, the working from the
 * lesson's own finished sums (./ops.ts), each of which must be there, exact and in order. A
 * recipe returns no match when anything is uncertain: a number it cannot place, a sum the
 * lesson does not write, a value that disagrees. fromLesson.ts tries these only after every
 * first recipe, and splices and checks the scene exactly as it does for those.
 * Nothing here grades, scores or saves, and nothing calls a model.
 */

import * as R from '../build/rational';
import type { Q } from '../build/rational';
import type { TeachBeat } from '@/lib/teach/types';
import { keyedIs, numbersIn } from '../lessonParts';
import { numbersOf } from './arith';
import { givensBefore, startFor, storyText, type Line, type Match, type Recipe } from './lesson';
import { isOp, opsOf, seek, type Op } from './ops';
import { COUNT, RUPEES, buildInterest } from './recipes';
import { buildPercentBack, buildPercentCard } from './recipesPercent';
import { buildAgeRatio, buildAgeShift, buildAverage, buildSumGap } from './recipesMixed';
import { buildInterestPrincipal, buildInterestRate, buildInterestTime, buildInterestTwo } from './recipesInterest';

// ── Reading the story ────────────────────────────────────────────────────────

/** The story up to (not including) the beat of this line: what the child has heard. */
export function storyBefore(beats: TeachBeat[], line: Line): string {
  return storyText(beats, line.beat);
}

/** The number appears in the story, as a number on its own (not inside a longer one). */
export function told(story: string, v: Q): boolean {
  return numbersOf(story).some((n) => Math.abs(n - R.toNumber(v)) < 1e-9);
}

/** A per cent the story states: "4% a year", "5% p.a.". */
export function toldPct(story: string, v: Q): boolean {
  const t = String(R.toNumber(v)).replace('.', '\\.');
  return new RegExp(`(^|[^\\d.])${t}\\s*%`).test(story);
}

/**
 * The story names this number of years ("3 years", "after 5 years") and no other number of years
 * apart from one year (lessons often say "for 1 year: ..." on the way).
 */
function toldYears(story: string, T: number): boolean {
  const found = new Set<number>();
  const re = /(^|[^\d.])(\d+)\s*years?\b/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(story)) !== null) found.add(Number(m[2]));
  if (!found.has(T)) return false;
  return Array.from(found).every((n) => n === T || n === 1);
}

export function keyedOne(keyed: string): number | null {
  const n = numbersIn(keyed);
  return n.length === 1 ? n[0] : null;
}

const q = (n: number) => R.q(Math.round(n * 100), 100);

function match(scene: Match['scene'], line: Line, reached: Line, value: Q): Match {
  return { scene, line, reached, value };
}

/** The first line a scene replaces: the earliest of the ops it reads. */
export function firstOf(ops: Array<Op | undefined>): Op {
  return ops.filter((o): o is Op => !!o).reduce((m, o) => (o.i < m.i ? o : m));
}

// ── Simple interest, one account ─────────────────────────────────────────────

/** The interest from the amount: "A − P = I", with A told and P the deposit. */
export function amountOp(ops: Op[], P: Q, story: (o: Op) => string, before: number): Op | undefined {
  return ops.find((o) => o.i < before && isOp(o, '−', undefined, P) && told(story(o), o.a));
}

const interestTime: Recipe = (beats, lines, id, keyed) => {
  const T = keyedOne(keyed);
  if (T === null || !/years?/i.test(keyed) || !Number.isInteger(T)) return [];
  const ops = opsOf(lines);
  const out: Match[] = [];
  for (const div of ops.filter((o) => isOp(o, '÷', undefined, undefined, R.q(T)))) {
    const Y = div.b;
    const I = div.a;
    const yearOp = [...ops].reverse().find((o) => o.i < div.i && isOp(o, '×', undefined, undefined, Y));
    if (!yearOp) continue;
    for (const hOp of ops.filter((o) => o.i < yearOp.i && isOp(o, '÷', undefined, R.q(100)))) {
      const P = hOp.a;
      const H = hOp.c;
      const rate = R.eq(yearOp.a, H) ? yearOp.b : R.eq(yearOp.b, H) ? yearOp.a : null;
      if (!rate) continue;
      const amt = amountOp(ops, P, (o) => storyBefore(beats, o.line), div.i);
      if (amt && !R.eq(amt.c, I)) continue;
      const first = firstOf([hOp, amt]);
      const story = storyBefore(beats, first.line) + ' ' + storyText(beats, first.line.beat + 1);
      if (!/interest|amount|bank/i.test(story)) continue;
      if (!told(story, P) || !toldPct(story, rate)) continue;
      if (!amt && !told(story, I)) continue;
      if (!R.eq(R.div(R.mul(P, R.mul(rate, R.q(T))), R.q(100)), I)) continue;
      const start = startFor(beats, lines, first.line);
      const scene = buildInterestTime({ id, givens: givensBefore(beats, start), principal: P, rate, years: T, ...(amt ? { amount: amt.a } : {}) });
      out.push(match(scene, first.line, div.line, R.q(T)));
    }
  }
  return out;
};

const interestRate: Recipe = (beats, lines, id, keyed) => {
  const rate = keyedOne(keyed);
  if (rate === null || !/%|p\.?\s*c\.?/i.test(keyed)) return [];
  const ops = opsOf(lines);
  const out: Match[] = [];
  // "Y ÷ H = R": one year's interest shared over the hundreds.
  for (const share of ops.filter((o) => isOp(o, '÷', undefined, undefined, q(rate)))) {
    const Y = share.a;
    const H = share.b;
    const hOp = ops.find((o) => o.i < share.i && isOp(o, '÷', undefined, R.q(100), H));
    const yOp = ops.find((o) => o.i < share.i && isOp(o, '÷', undefined, undefined, Y) && !R.eq(o.b, R.q(100)));
    if (!hOp || !yOp) continue;
    const P = hOp.a;
    const I = yOp.a;
    const T = yOp.b;
    if (T.d !== 1) continue;
    const amt = amountOp(ops, P, (o) => storyBefore(beats, o.line), yOp.i);
    if (amt && !R.eq(amt.c, I)) continue;
    const first = firstOf([hOp, yOp, amt]);
    const story = storyBefore(beats, first.line) + ' ' + storyText(beats, first.line.beat + 1);
    if (!/interest|amount|borrow|bank|loan/i.test(story)) continue;
    if (!told(story, P) || !toldYears(story, T.n)) continue;
    if (!amt && !told(story, I)) continue;
    const start = startFor(beats, lines, first.line);
    const scene = buildInterestRate({ id, givens: givensBefore(beats, start), principal: P, years: T.n, ...(amt ? { amount: amt.a } : { interest: I }) });
    out.push(match(scene, first.line, share.line, q(rate)));
  }
  return out;
};

const interestPrincipal: Recipe = (beats, lines, id, keyed) => {
  const P = keyedOne(keyed);
  if (P === null) return [];
  const ops = opsOf(lines);
  const out: Match[] = [];
  for (const back of ops.filter((o) => isOp(o, '×', undefined, R.q(100), q(P)))) {
    const H = R.eq(back.a, R.q(100)) ? back.b : back.a;
    const hOp = [...ops].reverse().find((o) => o.i < back.i && isOp(o, '÷', undefined, undefined, H));
    if (!hOp) continue;
    const Y = hOp.a;
    const rate = hOp.b;
    const yOp = [...ops].reverse().find((o) => o.i < hOp.i && isOp(o, '÷', undefined, undefined, Y));
    if (!yOp) continue;
    const I = yOp.a;
    const T = yOp.b;
    if (T.d !== 1) continue;
    const story = storyBefore(beats, yOp.line) + ' ' + storyText(beats, yOp.line.beat + 1);
    if (!/interest/i.test(story) || !told(story, I) || !toldPct(story, rate) || !toldYears(story, T.n)) continue;
    const start = startFor(beats, lines, yOp.line);
    const scene = buildInterestPrincipal({ id, givens: givensBefore(beats, start), rate, years: T.n, interest: I });
    out.push(match(scene, yOp.line, back.line, q(P)));
  }
  return out;
};

/**
 * The amount from deposit, rate and years, read from the lesson's three steps and its sum, the
 * rule line (P × R × T ÷ 100) left as the check it is (the first reader took the rule line even
 * after the answer, and could not read a chained line).
 */
const interestAmount: Recipe = (beats, lines, id, keyed) => {
  const A = keyedOne(keyed);
  if (A === null) return [];
  const ops = opsOf(lines);
  const out: Match[] = [];
  for (const sum of ops.filter((o) => isOp(o, '+', undefined, undefined, q(A)))) {
    for (const [P, I] of [[sum.a, sum.b], [sum.b, sum.a]] as Array<[Q, Q]>) {
      const hOp = ops.find((o) => o.i < sum.i && isOp(o, '÷', P, R.q(100)));
      if (!hOp) continue;
      const H = hOp.c;
      const yOp = ops.find((o) => o.i > hOp.i && o.i < sum.i && o.sym === '×' && !o.pct && (R.eq(o.a, H) || R.eq(o.b, H)));
      if (!yOp) continue;
      const rate = R.eq(yOp.a, H) ? yOp.b : yOp.a;
      const Y = yOp.c;
      const iOp = ops.find((o) => o.i > yOp.i && o.i < sum.i && o.sym === '×' && !o.pct && R.eq(o.c, I) && (R.eq(o.a, Y) || R.eq(o.b, Y)));
      if (!iOp) continue;
      const T = R.eq(iOp.a, Y) ? iOp.b : iOp.a;
      if (T.d !== 1) continue;
      const story = storyBefore(beats, hOp.line) + ' ' + storyText(beats, hOp.line.beat + 1);
      if (!/interest/i.test(story) || !told(story, P) || !toldPct(story, rate) || !toldYears(story, T.n)) continue;
      if (rate.d !== 1) continue;
      const start = startFor(beats, lines, hOp.line);
      const scene = buildInterest({ id, givens: givensBefore(beats, start), principal: P, rate: rate.n, years: T.n, ask: 'amount', large: true });
      out.push(match(scene, hOp.line, sum.line, q(A)));
    }
  }
  return out;
};

// ── Simple interest, two accounts ────────────────────────────────────────────

/** The bank ("Bank A") the story names last before it first states this per cent, within a short clause. */
export function bankBefore(story: string, v: Q): string | null {
  const t = String(R.toNumber(v)).replace('.', '\\.');
  const m = new RegExp(`(^|[^\\d.])${t}\\s*%`).exec(story);
  if (!m) return null;
  const clause = story.slice(Math.max(0, m.index - 40), m.index + 1);
  const banks = Array.from(clause.matchAll(/Bank\s+([A-Z])\b/g));
  return banks.length > 0 ? `Bank ${banks[banks.length - 1][1]}` : null;
}

export interface Earned { yOp: Op; iOp: Op; hOp?: Op; P: Q; rate: Q; T: Q }

/** "H × R = Y" then "Y × T = I": one account's interest, read back from I. */
export function earned(ops: Op[], I: Q, before: number, story: (o: Op) => string): Earned[] {
  const out: Earned[] = [];
  for (const iOp of ops.filter((o) => o.i < before && isOp(o, '×', undefined, undefined, I))) {
    for (const [Y, T] of [[iOp.a, iOp.b], [iOp.b, iOp.a]] as Array<[Q, Q]>) {
      if (T.d !== 1) continue;
      const yOp = [...ops].reverse().find((o) => o.i < iOp.i && isOp(o, '×', undefined, undefined, Y));
      if (!yOp) continue;
      for (const [H, rate] of [[yOp.a, yOp.b], [yOp.b, yOp.a]] as Array<[Q, Q]>) {
        if (H.d !== 1) continue;
        const P = R.mul(H, R.q(100));
        const st = story(yOp);
        if (!told(st, P) || !toldPct(st, rate)) continue;
        const hOp = ops.find((o) => o.i < yOp.i && isOp(o, '÷', P, R.q(100), H));
        out.push({ yOp, iOp, ...(hOp ? { hOp } : {}), P, rate, T });
      }
    }
  }
  return out;
}

const interestTwo: Recipe = (beats, lines, id, keyed) => {
  const V = keyedOne(keyed);
  if (V === null) return [];
  const ops = opsOf(lines);
  const out: Match[] = [];
  const storyAt = (o: Op) => storyBefore(beats, o.line) + ' ' + storyText(beats, o.line.beat + 1);
  for (const fin of ops.filter((o) => (o.sym === '+' || o.sym === '−') && !o.pct && R.eq(o.c, q(V)))) {
    const sym = fin.sym as '+' | '−';
    const As = earned(ops, fin.a, fin.i, storyAt);
    const Bs = earned(ops, fin.b, fin.i, storyAt);
    if (As.length !== 1 || Bs.length !== 1) continue;
    const [A, B] = [As[0], Bs[0]];
    if (!R.eq(A.T, B.T) || A.yOp.i === B.yOp.i) continue;
    const first = firstOf([A.hOp, A.yOp, B.hOp, B.yOp, A.iOp, B.iOp]);
    const whole = storyText(beats, beats.length);
    if (!/interest/i.test(whole) || !/Bank\s+A\b/.test(whole) || !/Bank\s+B\b/.test(whole)) continue;
    // Each account's bank is the one the story names just before its rate ("Bank A at 4%").
    const nameA = bankBefore(whole, A.rate);
    const nameB = bankBefore(whole, B.rate);
    if (!nameA || !nameB || nameA === nameB) continue;
    if (!told(storyAt(first), A.T)) continue;
    const start = startFor(beats, lines, first.line);
    const accounts = [
      { name: nameA, principal: A.P, rate: A.rate },
      { name: nameB, principal: B.P, rate: B.rate },
    ] as [{ name: string; principal: Q; rate: Q }, { name: string; principal: Q; rate: Q }];
    // A total shows Bank A on top; a difference keeps the larger first, as the sum is written.
    if (sym === '+' && nameA > nameB) accounts.reverse();
    const scene = buildInterestTwo({ id, givens: givensBefore(beats, start), accounts, years: A.T.n, sym });
    out.push(match(scene, first.line, fin.line, q(V)));
  }
  return out;
};

// ── Back to 100 per cent ─────────────────────────────────────────────────────

/** Every per cent a text states ("40%", "12.5 %"). */
function pcts(text: string): Set<number> {
  return new Set(Array.from(text.matchAll(/(^|[^\d.])(\d+(?:\.\d+)?)\s*%/g)).map((m) => Number(m[2])));
}

/** The lesson's label lines up to a beat (its own words for the picture: "Cost price = 100%"). */
function labelsUpTo(beats: TeachBeat[], upto: number): string[] {
  return beats.slice(0, upto + 1).flatMap((b) => (b.board ?? []).flatMap((op) => (op.op === 'write' && op.label ? [op.text] : [])));
}

/** The base the lesson names: "All the students = 100%", else the unknown "The bill = ?". */
function baseOf(labels: string[]): string | null {
  for (const l of labels) {
    const m = /^\s*([A-Za-z][A-Za-z ]{1,28}?)\s*=\s*100\s*%\s*$/.exec(l);
    if (m) return m[1];
  }
  for (const l of labels) {
    const m = /^\s*([A-Za-z][A-Za-z ]{1,28}?)\s*=\s*\?\s*$/.exec(l);
    if (m) return m[1];
  }
  for (const l of labels) {
    const m = /^\s*\d+(?:\.\d+)?\s*%\s*of\s+([A-Za-z][A-Za-z ]{1,28}?)\s*=/.exec(l);
    if (m) return m[1];
  }
  return null;
}

const percentBack: Recipe = (beats, lines, id, keyed) => {
  const W = keyedOne(keyed);
  if (W === null) return [];
  const ops = opsOf(lines);
  const out: Match[] = [];
  const question = storyText(beats, 1);
  const unit = /₹|rs\.?|rupee/i.test(keyed) ? RUPEES : /^\s*\d[\d,]*(\.\d+)?\s*$/.test(keyed) ? COUNT : null;
  if (!unit) return [];
  for (const whole of ops.filter((o) => isOp(o, '×', undefined, undefined, q(W)))) {
    for (const [n, u] of [[whole.a, whole.b], [whole.b, whole.a]] as Array<[Q, Q]>) {
      if (n.d !== 1 || n.n < 2 || n.n > 12 || 100 % n.n !== 0) continue;
      const div = [...ops].reverse().find((o) => o.i < whole.i && isOp(o, '÷', undefined, undefined, u) && o.b.d === 1 && o.b.n >= 1 && o.b.n <= 12);
      if (!div) continue;
      const m = div.b.n;
      const V = div.a;
      const piece = 100 / n.n;
      const knownPct = m * piece;
      const story = storyBefore(beats, div.line) + ' ' + storyText(beats, div.line.beat + 1);
      if (!told(story, V) || !/%|per\s*cent/i.test(question)) continue;
      const qp = pcts(question);
      const sp = pcts(story);
      const selling = /\b(sold|sells?|selling)\b/i.test(question);
      const interestQ = /interest/i.test(question) && /amount|amounts? to/i.test(question);
      const labels = labelsUpTo(beats, div.line.beat);
      let params: Parameters<typeof buildPercentBack>[0] | null = null;
      const common = { id, givens: [] as number[], unit, piece, knownPct, known: V };
      if (selling && (knownPct > 100 ? qp.has(knownPct - 100) && /profit|gain/i.test(question) : qp.has(100 - knownPct) && /loss/i.test(question))) {
        const profit = knownPct > 100;
        params = { ...common, base: 'cost price', other: { name: 'Selling', words: 'the selling price', change: profit ? 'The profit' : 'The loss' } };
      } else if (interestQ && knownPct > 100 && sp.has(knownPct - 100)) {
        const base = baseOf(labels);
        if (!base) continue;
        params = { ...common, base, other: { name: 'Amount', words: 'the amount', change: 'The interest' } };
      } else if (!selling && knownPct < 100) {
        const base = baseOf(labels);
        if (!base) continue;
        if (qp.has(knownPct) || sp.has(knownPct) && !qp.has(100 - knownPct)) params = { ...common, base };
        else if (qp.has(100 - knownPct)) params = { ...common, base, toldPct: 100 - knownPct };
      }
      if (!params) continue;
      // Interest as a per cent of the deposit: "T × R% = p%" in the lesson.
      const ip = ops.find((o) => o.i < div.i && o.pct && o.sym === '×' && R.eq(o.c, R.q(params.other ? knownPct - 100 : knownPct)));
      if (ip && /interest/i.test(question)) {
        const [T, rate] = ip.a.d === 1 && qp.has(R.toNumber(ip.b)) ? [ip.a, ip.b] : [ip.b, ip.a];
        if (T.d === 1) params.interest = { rate, years: T.n };
      }
      const first = div;
      const start = startFor(beats, lines, first.line);
      params.givens = givensBefore(beats, start);
      out.push(match(buildPercentBack(params), first.line, whole.line, q(W)));
    }
  }
  return out;
};

/** "V ÷ p = c" (one per cent) then "n × c = W": a per cent that does not cut into tidy pieces. */
const percentCard: Recipe = (beats, lines, id, keyed) => {
  const W = keyedOne(keyed);
  if (W === null) return [];
  const unit = /₹|rs\.?|rupee/i.test(keyed) ? RUPEES : /^\s*\d[\d,]*(\.\d+)?\s*$/.test(keyed) ? COUNT : null;
  if (!unit) return [];
  const ops = opsOf(lines);
  const question = storyText(beats, 1);
  const qp = pcts(question);
  const out: Match[] = [];
  for (const whole of ops.filter((o) => isOp(o, '×', undefined, undefined, q(W)))) {
    for (const [n, c] of [[whole.a, whole.b], [whole.b, whole.a]] as Array<[Q, Q]>) {
      if (n.d !== 1 || !(n.n === 100 || qp.has(n.n))) continue;
      const div = [...ops].reverse().find((o) => o.i < whole.i && isOp(o, '÷', undefined, undefined, c) && o.b.d === 1 && qp.has(o.b.n) && o.b.n < 100);
      if (!div) continue;
      const story = storyBefore(beats, div.line) + ' ' + storyText(beats, div.line.beat + 1);
      if (!told(story, div.a) || /\b(sold|sells?|selling|interest)\b/i.test(question)) continue;
      const base = baseOf(labelsUpTo(beats, div.line.beat));
      if (!base) continue;
      const start = startFor(beats, lines, div.line);
      const scene = buildPercentCard({ id, givens: givensBefore(beats, start), unit, base, knownPct: div.b.n, known: div.a, wantPct: n.n });
      out.push(match(scene, div.line, whole.line, q(W)));
    }
  }
  return out;
};

// ── Mixed stories: ages, averages, a sum with a gap ─────────────────────────

/** "Diya is 39", "Nikhil is 20 years old": each name and age the question gives, in order. */
function agesIn(question: string): Array<{ name: string; age: Q }> {
  const out: Array<{ name: string; age: Q }> = [];
  for (const m of Array.from(question.matchAll(/\b([A-Z][a-z]{1,10}) is (\d+)(?: years old)?\b/g))) {
    const seen = out.find((x) => x.name === m[1]);
    if (seen && !R.eq(seen.age, R.q(Number(m[2])))) return []; // one name, two ages: not sure which
    if (!seen) out.push({ name: m[1], age: R.q(Number(m[2])) });
  }
  return out;
}

const ageShift: Recipe = (beats, lines, id, keyed) => {
  const V = keyedOne(keyed);
  if (V === null) return [];
  const question = storyText(beats, 1);
  const people = agesIn(question);
  if (people.length !== 2 || people[0].name === people[1].name) return [];
  const later = /\b(after|hence|later|will be|in \d+ years)\b/i.test(question);
  const ago = /\bago\b/i.test(question);
  if (later === ago) return [];
  const ask: 'sum' | 'gap' = /\bsum\b/i.test(question) ? 'sum' : /\bdifference\b/i.test(question) ? 'gap' : (null as never);
  if (!ask) return [];
  const ops = opsOf(lines);
  const out: Match[] = [];
  const step = later ? '+' : '−';
  for (const fin of ops.filter((o) => o.sym === (ask === 'sum' ? '+' : '−') && !o.pct && R.eq(o.c, q(V)))) {
    // Each person moves by the same years, and the two new ages are the ones the last sum uses.
    const movesOf = (age: Q) => ops.filter((o) => o.i < fin.i && isOp(o, step, age) && (R.eq(o.c, fin.a) || R.eq(o.c, fin.b)));
    const byK = (o: Op, age: Q) => (step === '+' ? (R.eq(o.a, age) ? o.b : o.a) : o.b);
    const pairs = movesOf(people[0].age).flatMap((x) => movesOf(people[1].age)
      .filter((y) => R.eq(byK(x, people[0].age), byK(y, people[1].age)) && x.i !== y.i
        && ((R.eq(x.c, fin.a) && R.eq(y.c, fin.b)) || (R.eq(x.c, fin.b) && R.eq(y.c, fin.a))))
      .map((y) => [x, y] as [Op, Op]));
    if (pairs.length !== 1) continue;
    const [m0, m1] = pairs[0];
    const k = byK(m0, people[0].age);
    if (!new RegExp(`(^|[^\\d.])${R.toNumber(k)}\\s*years?`).test(question)) continue;
    const first = firstOf([m0, m1]);
    const start = startFor(beats, lines, first.line);
    const scene = buildAgeShift({
      id, givens: givensBefore(beats, start), names: [people[0].name, people[1].name], nows: [people[0].age, people[1].age],
      shift: later ? k : R.neg(k), ask,
    });
    out.push(match(scene, first.line, fin.line, q(V)));
  }
  return out;
};

const ageRatio: Recipe = (beats, lines, id, keyed) => {
  const V = keyedOne(keyed);
  if (V === null) return [];
  const question = storyText(beats, 1);
  const rm = /\b([A-Z][a-z]{1,10}) : ([A-Z][a-z]{1,10}) = (\d+) : (\d+)/.exec(storyText(beats, 2));
  if (!rm || !/ratio/i.test(question) || !/\bages?\b/i.test(question)) return [];
  const names: [string, string] = [rm[1], rm[2]];
  const ratio: [number, number] = [Number(rm[3]), Number(rm[4])];
  const people = agesIn(question);
  if (people.length !== 1) return [];
  const known = names.indexOf(people[0].name);
  if (known < 0) return [];
  const ops = opsOf(lines);
  const out: Match[] = [];
  for (const end of ops.filter((o) => isOp(o, '×', R.q(ratio[1 - known]), undefined, q(V)))) {
    const u = R.eq(end.a, R.q(ratio[1 - known])) ? end.b : end.a;
    const div = ops.find((o) => o.i < end.i && isOp(o, '÷', people[0].age, R.q(ratio[known]), u));
    if (!div) continue;
    const start = startFor(beats, lines, div.line);
    const scene = buildAgeRatio({ id, givens: givensBefore(beats, start), names, ratio, known: known as 0 | 1, age: people[0].age });
    out.push(match(scene, div.line, end.line, q(V)));
  }
  return out;
};

/** "39 + 40 = 79", "20 + 59 + 77 = 156": a sum of two or more whole numbers. */
function sumLine(text: string): { terms: Q[]; total: Q } | null {
  const m = /^(\d+(?:\s*\+\s*\d+)+)\s*=\s*(\d+)$/.exec(text.trim());
  if (!m) return null;
  const terms = m[1].split('+').map((x) => R.q(Number(x.trim())));
  const total = R.q(Number(m[2]));
  return R.eq(terms.reduce((a, b) => R.add(a, b), R.ZERO), total) ? { terms, total } : null;
}

const average: Recipe = (beats, lines, id, keyed) => {
  const V = keyedOne(keyed);
  if (V === null || !Number.isInteger(V)) return [];
  const question = storyText(beats, 1);
  if (!/\baverage\b/i.test(question)) return [];
  const ops = opsOf(lines);
  const out: Match[] = [];
  // Find the average: "Find the average of: 20, 59, 77".
  const listM = /average of:?\s*((?:\d+,\s*)+\d+)/i.exec(question);
  // The lesson's own labels: "Average of 5 numbers = 70" and "78, 74, 76, 75, ?".
  const ofM = /average of (\d+) numbers\s*=\s*(\d+)/i.exec(question);
  const gapM = /((?:\d+,\s*)+\d+),\s*\?/.exec(question);
  const missM = ofM && gapM ? [ofM[0], ofM[1], ofM[2], String(gapM[1].split(',').length), gapM[1]] : null;
  if (listM) {
    const items = listM[1].split(',').map((x) => R.q(Number(x.trim())));
    const total = items.reduce((a, b) => R.add(a, b), R.ZERO);
    const div = ops.find((o) => isOp(o, '÷', total, R.q(items.length), R.q(V)));
    const sums = lines.map((l, i) => ({ l, i, s: sumLine(l.text) })).filter((x) => x.s && (!div || x.i < div.i));
    if (!div || sums.length === 0) return [];
    const first = sums[0];
    const start = startFor(beats, lines, first.l);
    const scene = buildAverage({ id, givens: givensBefore(beats, start), items, count: items.length, mean: R.q(V), sums: sums.map((x) => x.s as { terms: Q[]; total: Q }), ask: 'mean' });
    out.push(match(scene, first.l, div.line, R.q(V)));
  } else if (missM) {
    const count = Number(missM[1]);
    const mean = R.q(Number(missM[2]));
    const items = missM[4].split(',').map((x) => R.q(Number(x.trim())));
    if (items.length !== Number(missM[3]) || items.length !== count - 1) return [];
    const totOp = ops.find((o) => isOp(o, '×', R.q(count), mean));
    const end = ops.find((o) => totOp && o.i > totOp.i && isOp(o, '−', totOp.c, undefined, R.q(V)));
    if (!totOp || !end) return [];
    const sums = lines.map((l, i) => ({ l, i, s: sumLine(l.text) })).filter((x) => x.s && x.i > totOp.i && x.i < end.i);
    if (sums.length === 0) return [];
    const start = startFor(beats, lines, totOp.line);
    // The question's own numbers are on screen from the start.
    const givens = Array.from(new Set([...givensBefore(beats, start), ...givensBefore(beats, { beat: 1, op: 0 })]));
    const scene = buildAverage({ id, givens, items, count, mean, sums: sums.map((x) => x.s as { terms: Q[]; total: Q }), ask: 'missing' });
    out.push(match(scene, totOp.line, end.line, R.q(V)));
  }
  return out;
};

const sumAndGap: Recipe = (beats, lines, id, keyed) => {
  const V = keyedOne(keyed);
  if (V === null) return [];
  const question = storyText(beats, 1);
  const ops = opsOf(lines);
  const out: Match[] = [];
  for (const sub of ops.filter((o) => isOp(o, '−'))) {
    const half = ops.find((o) => o.i > sub.i && isOp(o, '÷', sub.c, R.q(2)));
    if (!half) continue;
    const S = sub.a;
    const g = sub.b;
    const x = half.c;
    const big = ops.find((o) => o.i > half.i && isOp(o, '+', x, g, q(V)));
    const ask: 'big' | 'small' | null = big ? 'big' : R.eq(x, q(V)) ? 'small' : null;
    if (!ask) continue;
    const story = storyBefore(beats, sub.line) + ' ' + storyText(beats, sub.line.beat + 1);
    if (!told(story, S) || !told(question, g)) continue;
    // The two shares' names: boys and girls, or two people whose ages add up ("Siya + Diya = 35").
    let names: [string, string] | null = null;
    let kind: 'count' | 'age' = 'count';
    const fewer = /\b(boys?|girls?)\b[^.]*?\b(\d+) (?:less|fewer)(?: [a-z]+)? than (?:those won by )?(?:the )?(boys?|girls?)\b/i.exec(question);
    if (fewer && R.eq(R.q(Number(fewer[2])), g)) names = [cap(fewer[3]), cap(fewer[1])];
    const older = /\b([A-Z][a-z]{1,10}) will be (\d+) years older than ([A-Z][a-z]{1,10})\b/.exec(question);
    if (older && R.eq(R.q(Number(older[2])), g)) { names = [older[1], older[3]]; kind = 'age'; }
    if (!names) continue;
    const start = startFor(beats, lines, sub.line);
    const scene = buildSumGap({ id, givens: givensBefore(beats, start), names, total: S, gap: g, ask, kind });
    out.push(match(scene, sub.line, (big ?? half).line, q(V)));
  }
  return out;
};

function cap(s: string): string {
  const t = s.toLowerCase().replace(/s?$/, 's');
  return t.charAt(0).toUpperCase() + t.slice(1);
}

/** Every newer recipe, in the order tried. */
export const MORE_RECIPES: Recipe[] = [interestTime, interestRate, interestPrincipal, interestAmount, interestTwo, percentBack, percentCard, ageShift, ageRatio, average, sumAndGap];

export { keyedIs };
