/**
 * The bar board's simple-interest readers, round three of the number chapters
 * (design/living-maths/boards/number-round3.md). gr5_interest only, tried after every older
 * recipe, so every scene served before stays exactly as it was. Eight shapes, each read from
 * the lesson's own finished sums (./ops.ts), all of which must be there, exact and in order:
 *
 *   twoBack      two banks for the same years, then everything that comes back: each bank's
 *                interest (hundreds × rate, × years), the two interests together and the two
 *                deposits together (in the lesson's order), and the deposits and the interest
 *                together (the key);
 *   twoHandBack  two banks for the same years, put together (or one taken from the other), when
 *                the question then asks for more (a spend): the scene rings the total and the
 *                lesson's own ending takes it on;
 *   rateBack     one person's deposit, amount (or interest) and years give the rate, which the
 *                question then uses for someone else: the scene rings the rate, the lesson's own
 *                ending takes it on;
 *   sameRate     savings split between two banks that give the same interest in the same years:
 *                the second deposit is the rest, one year of the first bank, the same year from
 *                the second, and the second bank's rate (the key) (recipesInterest3.ts);
 *   restDeposit  the interest from two banks together, the first bank's deposit and rate: the
 *                first bank's years, the rest is the second bank's interest, each of its hundreds
 *                earns rate × years, and the hundreds give its deposit (the key);
 *   twoTimes     one deposit's amounts after two numbers of years: the difference is the years
 *                between, shared into one year; the early amount with its years taken off is the
 *                deposit; then, when the key is a rate, that year shared over its hundreds;
 *   partsRate    the interest as two parts the story gives (spent and left), put together, then
 *                the rate from it as rateBack does; the lesson's own ending takes the rate on;
 *   amountSpend  the deposit and its interest both given, everything taken out, then some of it
 *                spent: "P + I = A" then "A − S = L" (the key), straight after each other. The
 *                story card names the deposit, the interest and the spending in one line, and
 *                the rate the story gives must make the interest a whole number of years.
 *
 * Two rules for every shape, on top of the board's truth rules (barProblems):
 *   - the span rule: every maths line the lesson writes from the scene's first line to the one
 *     it rings is a sum the scene itself works out (nothing the lesson does is skipped);
 *   - rateBack's clause rule: one line of the lesson's own story names the deposit, the amount
 *     (or the interest) and the years of this person together, so the scene's numbers are one
 *     person's, not a mix of two.
 * Nothing here grades, scores or saves, and nothing calls a model.
 */

import * as R from '../build/rational';
import type { Q } from '../build/rational';
import type { TeachBeat } from '@/lib/teach/types';
import { givensBefore, startFor, storyText, type Line, type Match, type Recipe } from './lesson';
import { isOp, opsOf, otherOf, type Op } from './ops';
import { amountOp, bankBefore, earned, firstOf, keyedOne, storyBefore, told, toldPct, type Earned } from './fromLessonMore';
import { buildInterestRate, buildInterestTwo } from './recipesInterest';
import { buildInterestRest, buildInterestSame, buildInterestSpend, buildInterestTwoTimes } from './recipesInterest3';

const q = (n: number) => R.q(Math.round(n * 100), 100);

/**
 * The span rule: every maths line from `first` to `last` (both included) is one of `ops`. A
 * lesson that does something else in between (a step the scene would skip) is refused.
 */
export function spanCovered(lines: Line[], ops: Array<Op | undefined>, first: Op, last: Op): boolean {
  const mine = new Set(ops.filter((o): o is Op => !!o).map((o) => o.i));
  for (let i = first.i; i <= last.i; i++) if (!mine.has(i) || i >= lines.length) return false;
  return true;
}

/** The label lines the lesson writes before a line (its own story card). */
function labelsBefore(beats: TeachBeat[], line: Line): string[] {
  const out: string[] = [];
  beats.forEach((b, beat) => (b.board ?? []).forEach((op, i) => {
    if (op.op !== 'write' || !op.label) return;
    if (beat < line.beat || (beat === line.beat && i < line.op)) out.push(op.text.replace(/(\d),(\d{3})\b/g, '$1$2').replace(/(\d),(\d{3})\b/g, '$1$2'));
  }));
  return out;
}

/** The clause rule: one label names the deposit, the amount or the interest, and exactly these years. */
export function oneClause(labels: string[], P: Q, other: Q, T: number): boolean {
  return labels.some((l) => {
    const years = Array.from(l.matchAll(/(^|[^\d.])(\d+)\s*years?\b/gi)).map((m) => Number(m[2]));
    return told(l, P) && told(l, other) && years.length === 1 && years[0] === T;
  });
}

interface Two { A: Earned; B: Earned; fin: Op; sym: '+' | '−'; first: Op }

/** Two accounts put together by `fin`, read back exactly as the older reader does (interestTwo). */
function twoAccounts(beats: TeachBeat[], ops: Op[], fin: Op): Two | null {
  const storyAt = (o: Op) => storyBefore(beats, o.line) + ' ' + storyText(beats, o.line.beat + 1);
  const As = earned(ops, fin.a, fin.i, storyAt);
  const Bs = earned(ops, fin.b, fin.i, storyAt);
  if (As.length !== 1 || Bs.length !== 1) return null;
  const [A, B] = [As[0], Bs[0]];
  if (!R.eq(A.T, B.T) || A.yOp.i === B.yOp.i) return null;
  const first = firstOf([A.hOp, A.yOp, B.hOp, B.yOp, A.iOp, B.iOp]);
  if (!told(storyAt(first), A.T)) return null;
  return { A, B, fin, sym: fin.sym as '+' | '−', first };
}

/**
 * The bank a per cent belongs to: the one in brackets straight after it ("at 6% (Bank A)"), or
 * else the one the story names just before it ("Bank A at 4%"), as the older reader does.
 */
function bankOf(story: string, v: Q): string | null {
  const t = String(R.toNumber(v)).replace('.', '\\.');
  const m = new RegExp(`(^|[^\\d.])${t}\\s*%\\s*\\((Bank\\s+[A-Z])\\)`).exec(story);
  return m ? m[2].replace(/\s+/, ' ') : bankBefore(story, v);
}

function accountsOf(beats: TeachBeat[], t: Two): [{ name: string; principal: Q; rate: Q }, { name: string; principal: Q; rate: Q }] | null {
  const whole = storyText(beats, beats.length);
  if (!/interest/i.test(whole) || !/Bank\s+A\b/.test(whole) || !/Bank\s+B\b/.test(whole)) return null;
  const nameA = bankOf(whole, t.A.rate);
  const nameB = bankOf(whole, t.B.rate);
  if (!nameA || !nameB || nameA === nameB) return null;
  const accounts = [
    { name: nameA, principal: t.A.P, rate: t.A.rate },
    { name: nameB, principal: t.B.P, rate: t.B.rate },
  ] as [{ name: string; principal: Q; rate: Q }, { name: string; principal: Q; rate: Q }];
  if (t.sym === '+' && nameA > nameB) accounts.reverse();
  return accounts;
}

function scenesOps(t: Two): Op[] {
  return [t.A.hOp, t.A.yOp, t.A.iOp, t.B.hOp, t.B.yOp, t.B.iOp, t.fin].filter((o): o is Op => !!o);
}

const twoBack: Recipe = (beats, lines, id, keyed) => {
  const V = keyedOne(keyed);
  if (V === null) return [];
  const ops = opsOf(lines);
  const out: Match[] = [];
  for (const last of ops.filter((o) => isOp(o, '+', undefined, undefined, q(V)))) {
    for (const fin of ops.filter((o) => o.i < last.i && isOp(o, '+') && (R.eq(o.c, last.a) || R.eq(o.c, last.b)))) {
      const t = twoAccounts(beats, ops, fin);
      if (!t) continue;
      const P = R.add(t.A.P, t.B.P);
      // The deposits together, before the last sum, and the last sum is the deposits and the interest.
      const dep = ops.find((o) => o.i < last.i && o.i !== fin.i && isOp(o, '+', t.A.P, t.B.P, P));
      if (!dep || !isOp(last, '+', P, fin.c)) continue;
      const accounts = accountsOf(beats, t);
      if (!accounts) continue;
      if (!spanCovered(lines, [...scenesOps(t), dep, last], t.first, last)) continue;
      const start = startFor(beats, lines, t.first.line);
      const scene = buildInterestTwo({ id, givens: givensBefore(beats, start), accounts, years: t.A.T.n, sym: '+', withDeposits: true, depositsFirst: dep.i < fin.i });
      out.push({ scene, line: t.first.line, reached: last.line, value: q(V) });
    }
  }
  return out;
};

const twoHandBack: Recipe = (beats, lines, id, keyed) => {
  const V = keyedOne(keyed);
  if (V === null) return [];
  const ops = opsOf(lines);
  const out: Match[] = [];
  for (const fin of ops.filter((o) => (o.sym === '+' || o.sym === '−') && !o.pct && !R.eq(o.c, q(V)))) {
    const t = twoAccounts(beats, ops, fin);
    if (!t) continue;
    const accounts = accountsOf(beats, t);
    if (!accounts) continue;
    if (!spanCovered(lines, scenesOps(t), t.first, fin)) continue;
    const start = startFor(beats, lines, t.first.line);
    const scene = buildInterestTwo({ id, givens: givensBefore(beats, start), accounts, years: t.A.T.n, sym: t.sym });
    out.push({ scene, line: t.first.line, reached: fin.line, value: fin.c });
  }
  return out;
};

const rateBack: Recipe = (beats, lines, id, keyed) => {
  // The key is not the rate (the older reader takes those); the rate is a step on the way.
  if (/%|p\.?\s*c\.?/i.test(keyed)) return [];
  const ops = opsOf(lines);
  const out: Match[] = [];
  // "Y ÷ H = R": one year's interest shared over the hundreds.
  for (const share of ops.filter((o) => isOp(o, '÷'))) {
    const Y = share.a;
    const H = share.b;
    const rate = share.c;
    const hOp = ops.find((o) => o.i < share.i && isOp(o, '÷', undefined, R.q(100), H));
    const yOp = ops.find((o) => o.i < share.i && isOp(o, '÷', undefined, undefined, Y) && !R.eq(o.b, R.q(100)));
    if (!hOp || !yOp) continue;
    const P = hOp.a;
    const I = yOp.a;
    const T = yOp.b;
    if (T.d !== 1 || T.n < 2) continue;
    const amt = amountOp(ops, P, (o) => storyBefore(beats, o.line), yOp.i);
    if (amt && !R.eq(amt.c, I)) continue;
    const first = firstOf([hOp, yOp, amt]);
    const story = storyBefore(beats, first.line) + ' ' + storyText(beats, first.line.beat + 1);
    if (!/interest|amount|borrow|bank|loan/i.test(story)) continue;
    // The clause rule: this person's deposit, amount (or interest) and years, named together.
    if (!oneClause(labelsBefore(beats, first.line), P, amt ? amt.a : I, T.n)) continue;
    if (!amt && !told(story, I)) continue;
    if (!spanCovered(lines, [hOp, yOp, amt, share], first, share)) continue;
    const start = startFor(beats, lines, first.line);
    const scene = buildInterestRate({ id, givens: givensBefore(beats, start), principal: P, years: T.n, ...(amt ? { amount: amt.a } : { interest: I }) });
    out.push({ scene, line: first.line, reached: share.line, value: rate });
  }
  return out;
};

// ── Two accounts read together (recipesInterest3.ts) ─────────────────────────

const BANK = /Bank\s+[A-Z][a-z]*\b/g;

/** The banks the lesson's own story card names, in order, each once. */
function banksIn(labels: string[]): string[] {
  const out: string[] = [];
  for (const l of labels) for (const m of Array.from(l.matchAll(BANK))) if (!out.includes(m[0].replace(/\s+/, ' '))) out.push(m[0].replace(/\s+/, ' '));
  return out;
}

/** The bank named nearest before "R%" in one label (within that clause). */
function bankNear(labels: string[], rate: Q): string | null {
  const t = String(R.toNumber(rate)).replace('.', '\\.');
  for (const l of labels) {
    const m = new RegExp(`(^|[^\\d.])${t}\\s*%`).exec(l);
    if (!m) continue;
    const found = Array.from(l.slice(Math.max(0, m.index - 40), m.index + 1).matchAll(BANK));
    if (found.length > 0) return found[found.length - 1][0].replace(/\s+/, ' ');
  }
  return null;
}

/** The years the story card names: exactly one number of years. */
function yearsIn(labels: string[]): number | null {
  const found = new Set<number>();
  for (const l of labels) for (const m of Array.from(l.matchAll(/(^|[^\d.])(\d+)\s*years?\b/gi))) found.add(Number(m[2]));
  return found.size === 1 ? Array.from(found)[0] : null;
}

/**
 * sameRate: "W − Pa = Pb", "Pa ÷ 100 = Ha", "Ha × Ra = Y", "Pb ÷ 100 = Hb", "Y ÷ Hb = Rb", in this
 * order with nothing else between, the key the rate Rb. The story card says both banks give the
 * same interest, names the two banks, the savings, the first deposit and its rate, and one number
 * of years. The years never enter the working: equal interest over equal years is equal each year.
 */
const sameRate: Recipe = (beats, lines, id, keyed) => {
  const V = keyedOne(keyed);
  if (V === null || !/%/.test(keyed)) return [];
  const ops = opsOf(lines);
  const out: Match[] = [];
  for (const share of ops.filter((o) => isOp(o, '÷', undefined, undefined, q(V)))) {
    const [Y, Hb] = [share.a, share.b];
    const hB = ops.find((o) => o.i < share.i && isOp(o, '÷', undefined, R.q(100), Hb));
    if (!hB) continue;
    const Pb = hB.a;
    const rest = ops.find((o) => o.i < hB.i && isOp(o, '−', undefined, undefined, Pb));
    if (!rest) continue;
    const [W, Pa] = [rest.a, rest.b];
    const hA = ops.find((o) => o.i > rest.i && o.i < hB.i && isOp(o, '÷', Pa, R.q(100)));
    if (!hA) continue;
    const yA = ops.find((o) => o.i > hA.i && o.i < hB.i && isOp(o, '×', undefined, undefined, Y) && otherOf(o, hA.c) !== null);
    const rA = yA ? otherOf(yA, hA.c) : null;
    if (!yA || !rA) continue;
    if (!(rest.i < hA.i && hA.i < yA.i && yA.i < hB.i && hB.i < share.i)) continue;
    if (!spanCovered(lines, [rest, hA, yA, hB, share], rest, share)) continue;
    const labels = labelsBefore(beats, rest.line);
    const card = labels.join(' \n ');
    if (!labels.some((l) => /\bsame\b/i.test(l) && /\binterest\b/i.test(l))) continue;
    if (!told(card, W) || !told(card, Pa) || !toldPct(card, rA)) continue;
    const T = yearsIn(labels);
    const banks = banksIn(labels);
    const nameA = bankNear(labels, rA);
    if (T === null || banks.length !== 2 || !nameA) continue;
    const nameB = banks.find((b) => b !== nameA) as string;
    const start = startFor(beats, lines, rest.line);
    const scene = buildInterestSame({ id, givens: givensBefore(beats, start), whole: W, first: { name: nameA, principal: Pa, rate: rA }, second: { name: nameB }, years: T });
    out.push({ scene, line: rest.line, reached: share.line, value: q(V) });
  }
  return out;
};

/** "Bank A: ₹8000 at 5%" and "Bank B: ? at 8%": the two banks of the story card. */
const CLAUSE = /(Bank\s+[A-Z][a-z]*)\s*:\s*(?:₹\s*(\d+(?:\.\d+)?)|(\?))\s*at\s*(\d+(?:\.\d+)?)\s*%/g;

/**
 * restDeposit: "Ha × Ra = Ya", "Ya × T = Ia", "W − Ia = Ib", "Rb × T = E", "Ib ÷ E = Hb",
 * "Hb × 100 = Pb", in this order with nothing else between, the key the deposit Pb. The story card
 * names the first bank with its deposit and rate and the second with "?" and its rate, the
 * interest together, and the years.
 */
const restDeposit: Recipe = (beats, lines, id, keyed) => {
  const V = keyedOne(keyed);
  if (V === null || /%/.test(keyed)) return [];
  const ops = opsOf(lines);
  const out: Match[] = [];
  for (const back of ops.filter((o) => isOp(o, '×', undefined, R.q(100), q(V)))) {
    const Hb = otherOf(back, R.q(100));
    if (!Hb) continue;
    const count = ops.find((o) => o.i < back.i && isOp(o, '÷', undefined, undefined, Hb));
    if (!count) continue;
    const [Ib, E] = [count.a, count.b];
    const each = ops.find((o) => o.i < count.i && isOp(o, '×', undefined, undefined, E));
    const rest = ops.find((o) => o.i < count.i && isOp(o, '−', undefined, undefined, Ib));
    if (!each || !rest) continue;
    const [W, Ia] = [rest.a, rest.b];
    const iA = ops.find((o) => o.i < rest.i && isOp(o, '×', undefined, undefined, Ia));
    if (!iA) continue;
    const labels = labelsBefore(beats, iA.line);
    const T = yearsIn(labels);
    if (T === null) continue;
    const Ya = otherOf(iA, R.q(T));
    const rB = otherOf(each, R.q(T));
    if (!Ya || !rB) continue;
    const yA = ops.find((o) => o.i < iA.i && isOp(o, '×', undefined, undefined, Ya));
    if (!yA) continue;
    if (!(yA.i < iA.i && iA.i < rest.i && rest.i < each.i && each.i < count.i && count.i < back.i)) continue;
    if (!spanCovered(lines, [yA, iA, rest, each, count, back], yA, back)) continue;
    // The story card: the two banks, the first with its deposit, the second with "?".
    const clauses = labels.flatMap((l) => Array.from(l.matchAll(CLAUSE)));
    if (clauses.length !== 2) continue;
    const [c1, c2] = clauses;
    if (!c1[2] || !c2[3] || c1[1] === c2[1]) continue;
    const Pa = R.parseDecimal(c1[2]);
    const rA = R.parseDecimal(c1[4]);
    if (!R.eq(R.parseDecimal(c2[4]), rB)) continue;
    // "Ha × Ra = Ya" is this bank's hundreds and rate.
    const Ha = R.div(Pa, R.q(100));
    if (!isOp(yA, '×', Ha, rA, Ya)) continue;
    if (!labels.some((l) => told(l, W) && /\binterest\b/i.test(l) && /\b(total|together|both)\b/i.test(l))) continue;
    const start = startFor(beats, lines, yA.line);
    const scene = buildInterestRest({
      id, givens: givensBefore(beats, start), years: T, total: W,
      first: { name: c1[1].replace(/\s+/, ' '), principal: Pa, rate: rA }, second: { name: c2[1].replace(/\s+/, ' '), rate: rB },
    });
    out.push({ scene, line: yA.line, reached: back.line, value: q(V) });
  }
  return out;
};

/**
 * partsRate: "S + L = I" (the interest, spent and left), "I ÷ T = Y", "P ÷ 100 = H", "Y ÷ H = R",
 * in this order with nothing else between; the key is not the rate (the question then uses it),
 * so the scene rings the rate and the lesson's own ending takes it on. One label of the story card
 * names the deposit, the years and both parts (the clause rule).
 */
const partsRate: Recipe = (beats, lines, id, keyed) => {
  if (/%/.test(keyed)) return [];
  const ops = opsOf(lines);
  const out: Match[] = [];
  for (const sum of ops.filter((o) => isOp(o, '+'))) {
    const I = sum.c;
    const yOp = ops.find((o) => o.i > sum.i && isOp(o, '÷', I) && !R.eq(o.b, R.q(100)));
    if (!yOp || yOp.b.d !== 1 || yOp.b.n < 2) continue;
    const T = yOp.b.n;
    const hOp = ops.find((o) => o.i > yOp.i && isOp(o, '÷', undefined, R.q(100)));
    if (!hOp) continue;
    const share = ops.find((o) => o.i > hOp.i && isOp(o, '÷', yOp.c, hOp.c));
    if (!share) continue;
    const P = hOp.a;
    if (!spanCovered(lines, [sum, yOp, hOp, share], sum, share)) continue;
    const labels = labelsBefore(beats, sum.line);
    const clause = labels.some((l) => /\binterest\b/i.test(l) && /\bspent\b/i.test(l) && /\bleft\b/i.test(l)
      && told(l, sum.a) && told(l, sum.b) && oneClause([l], P, sum.a, T));
    if (!clause) continue;
    const start = startFor(beats, lines, sum.line);
    const scene = buildInterestRate({ id, givens: givensBefore(beats, start), principal: P, years: T, interest: I, interestParts: [sum.a, sum.b] });
    out.push({ scene, line: sum.line, reached: share.line, value: share.c });
  }
  return out;
};

/** "After 3 years: ₹7800. After 5 years: ₹9000": the story card's two amounts. */
const TIMES = /After (\d+) years: ₹(\d+)\.?\s+After (\d+) years: ₹(\d+)\.?/;

/**
 * twoTimes: "A2 − A1 = D", "D ÷ G = Y" (G the years between), "T1 × Y = I1", "A1 − I1 = P", and
 * for a rate key "P ÷ 100 = H", "Y ÷ H = R", in this order with nothing else between. The story
 * card gives the two amounts with their years, in one line.
 */
const twoTimes: Recipe = (beats, lines, id, keyed) => {
  const ops = opsOf(lines);
  const out: Match[] = [];
  for (const diff of ops.filter((o) => isOp(o, '−'))) {
    const labels = labelsBefore(beats, diff.line);
    const card = labels.map((l) => TIMES.exec(l)).filter((m): m is RegExpExecArray => !!m);
    if (card.length !== 1) continue;
    const [T1, A1, T2, A2] = card[0].slice(1).map(Number);
    const G = T2 - T1;
    if (G < 1 || !isOp(diff, '−', R.q(A2), R.q(A1))) continue;
    const share = ops.find((o) => o.i > diff.i && isOp(o, '÷', diff.c, R.q(G)));
    if (!share) continue;
    const Y = share.c;
    const i1 = ops.find((o) => o.i > share.i && isOp(o, '×', R.q(T1), Y));
    if (!i1) continue;
    const back = ops.find((o) => o.i > i1.i && isOp(o, '−', R.q(A1), i1.c));
    if (!back) continue;
    const P = back.c;
    const pct = /%/.test(keyed) ? keyedOne(keyed) : null;
    let last: Op = back;
    if (pct !== null) {
      const h = ops.find((o) => o.i > back.i && isOp(o, '÷', P, R.q(100)));
      const r = h ? ops.find((o) => o.i > h.i && isOp(o, '÷', Y, h.c, q(pct))) : undefined;
      if (!h || !r) continue;
      if (!spanCovered(lines, [diff, share, i1, back, h, r], diff, r)) continue;
      last = r;
    } else if (!spanCovered(lines, [diff, share, i1, back], diff, back)) continue;
    const start = startFor(beats, lines, diff.line);
    const scene = buildInterestTwoTimes({
      id, givens: givensBefore(beats, start), early: { years: T1, amount: R.q(A1) }, late: { years: T2, amount: R.q(A2) },
      ask: pct !== null ? 'rate' : 'deposit', yearFirst: R.eq(i1.a, Y),
    });
    out.push({ scene, line: diff.line, reached: last.line, value: last.c });
  }
  return out;
};

/** Tried in gr5_interest only, after every older recipe. */
/** A per cent the lesson says or writes: "6%", "6 percent", "6 per cent". */
const RATE_SAID = /(\d+(?:\.\d+)?)\s*(?:%|per\s?cent\b|percent\b)/gi;
/** The number straight after a word on the story card: "interest ₹1080", "Deposit ₹4500". */
const after = (word: string, label: string): number | null => {
  const m = new RegExp(`\\b${word}\\b[^\\d]{0,4}(\\d+)`, 'i').exec(label);
  return m ? Number(m[1]) : null;
};

/**
 * amountSpend: "P + I = A" then, as the very next line, "A − S = L". One label of the story card
 * names the deposit P (after "deposit"), the interest I (after "interest") and the spending S; the
 * story says everything is taken out and some is spent, and gives exactly one rate, which makes
 * the interest a whole number of years.
 */
const amountSpend: Recipe = (beats, lines, id, keyed) => {
  if (/%/.test(keyed)) return [];
  const ops = opsOf(lines);
  const out: Match[] = [];
  for (const take of ops.filter((o) => isOp(o, '−'))) {
    const sum = ops.find((o) => o.i === take.i - 1 && isOp(o, '+', undefined, undefined, take.a));
    if (!sum || !spanCovered(lines, [sum, take], sum, take)) continue;
    const S = take.b;
    const card = labelsBefore(beats, sum.line).filter((l) => {
      const P = after('deposit', l);
      const I = after('interest', l);
      return P !== null && I !== null && P !== I && isOp(sum, '+', R.q(P), R.q(I)) && told(l, S) && !R.eq(S, R.q(P)) && !R.eq(S, R.q(I));
    });
    if (card.length !== 1) continue;
    const P = R.q(after('deposit', card[0]) as number);
    const I = R.q(after('interest', card[0]) as number);
    const story = storyText(beats, take.line.beat + 1);
    if (!/\b(?:take|takes|took|taken) out\b|\bwithdr[ae]ws?\b/i.test(story) || !/\bspen(?:d|ds|t)\b|\bbuys?\b|\bbought\b/i.test(story)) continue;
    const rates = Array.from(new Set(Array.from(storyBefore(beats, sum.line).matchAll(RATE_SAID)).map((m) => Number(m[1]))));
    if (rates.length !== 1) continue;
    const start = startFor(beats, lines, sum.line);
    const scene = buildInterestSpend({ id, givens: givensBefore(beats, start), deposit: P, interest: I, rate: q(rates[0]), spend: S });
    out.push({ scene, line: sum.line, reached: take.line, value: take.c });
  }
  return out;
};

export const INTEREST3_RECIPES: Recipe[] = [twoBack, twoHandBack, rateBack, sameRate, restDeposit, twoTimes, partsRate, amountSpend];
