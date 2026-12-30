/**
 * The bar board's simple-interest readers, round three of the number chapters
 * (design/living-maths/boards/number-round3.md). gr5_interest only, tried after every older
 * recipe, so every scene served before stays exactly as it was. Three shapes, each read from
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
 *                ending takes it on.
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
import { isOp, opsOf, type Op } from './ops';
import { amountOp, bankBefore, earned, firstOf, keyedOne, storyBefore, told, type Earned } from './fromLessonMore';
import { buildInterestRate, buildInterestTwo } from './recipesInterest';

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

/** Tried in gr5_interest only, after every older recipe. */
export const INTEREST3_RECIPES: Recipe[] = [twoBack, twoHandBack, rateBack];
