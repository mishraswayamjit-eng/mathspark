/**
 * The bar board's simple-interest readers, round four of the number chapters. gr5_interest only,
 * tried after every older recipe (fromLesson.ts), so every scene served before stays exactly as it
 * was. Two shapes, each read from the lesson's own finished lines, all of which must be there,
 * exact, in order and next to each other:
 *
 *   pctYears  the interest only as a share of the sum, no rupees: "n × 100% = N%" then
 *             "N% − 100% = p%" (the sum becomes n times itself), or "a/b = p/100" (the interest
 *             is a/b of the sum); then straight after, "p ÷ r = T" (the years, r the rate the story
 *             gives) or "p ÷ T = r" (the rate, T the years the story gives). The keyed answer is
 *             that last value, in years or per cent (recipesInterest4.ts draws it).
 *   yearBack  a year's interest from months, back to the sum: "12 × m = Y" (m one month's
 *             interest), "Y ÷ r = c" (r the one rate the story gives, per annum), "100 × c = W"
 *             (W the keyed sum). The story says months and a year of 12 months. Drawn as the 1%
 *             card on the sum (recipesPercent.ts buildPercentCard): a year's interest is r per
 *             cent of the sum.
 *   months    the interest for a few months, forward from the sum: "P ÷ 100 = H", "H × r = Y"
 *             (r the one rate the story gives, per annum), "Y ÷ 12 = M", then "m × M = W" (m the
 *             months the story gives, 2 to 11) or nothing more when the story asks for the
 *             interest each month. The keyed answer is W (or M). Drawn as the hundreds that earn
 *             a year's interest, and that year as 12 equal months (recipesInterest4.ts).
 *   split     a sum lent at two rates, the real interest given, one part asked: "P ÷ 100 = H",
 *             "H × a = Y" (a the rate the lesson pretends all of it earns), ["Y × T = Y'"], the
 *             gap "Y' − I = G" (or "I − Y' = G", I the real interest the story gives), the rates'
 *             difference "a − b = d" (or "b − a = d"), ["d × T = e"], "G ÷ e = k", "k × 100 = W"
 *             (W the keyed part, at rate b). The story gives exactly the two rates, the sum, the
 *             interest and the years (or "a year"). The scene rings the k hundreds and hands back
 *             to the lesson, whose next line is k × 100 = W.
 *
 * Nothing here grades, scores or saves, and nothing calls a model.
 */

import * as R from '../build/rational';
import type { Q } from '../build/rational';
import type { TeachBeat } from '@/lib/teach/types';
import { givensBefore, startFor, storyText, type Line, type Match, type Recipe } from './lesson';
import { isOp, opsOf, otherOf, type Op } from './ops';
import { keyedOne, told, toldPct } from './fromLessonMore';
import { RUPEES } from './recipes';
import { buildPercentCard } from './recipesPercent';
import { buildInterestMonths, buildInterestPctYears, buildInterestSplit, interestPct, type PctFrom } from './recipesInterest4';

const q = (n: number) => R.q(Math.round(n * 100), 100);

/** Every per cent a text states ("8%", "12.5 %", "8 per cent"). */
function ratesIn(text: string): Set<number> {
  return new Set(Array.from(text.matchAll(/(^|[^\d.])(\d+(?:\.\d+)?)\s*(?:%|per\s?cent\b|percent\b)/gi)).map((m) => Number(m[2])));
}

/** Every number of years a text states ("10 years", "for 4 years"). */
function yearsIn(text: string): Set<number> {
  return new Set(Array.from(text.matchAll(/(^|[^\d.])(\d+(?:\.\d+)?)\s*years?\b/gi)).map((m) => Number(m[2])));
}

// ── pctYears ─────────────────────────────────────────────────────────────────

const TIMES_WORD: Record<number, RegExp> = {
  2: /\b(double|doubles|twice|2 times|2 ×)\b/i,
  3: /\b(three times|3 times|3 ×|triple)/i,
  4: /\b(four times|4 times|4 ×)/i,
  5: /\b(five times|5 times|5 ×)/i,
  6: /\b(six times|6 times|6 ×)/i,
};

interface Share { from: PctFrom; first: Line; last: number; pct: Q }

/** Where the lesson writes the interest as a per cent of the sum, and how the story gives it. */
function sharesOf(lines: Line[], ops: Op[]): Share[] {
  const out: Share[] = [];
  for (const t1 of ops) {
    // "4 × 100% = 400%" then, next, "400% − 100% = 300%".
    if (t1.sym !== '×' || !t1.pct || t1.a.d !== 1 || !R.eq(t1.b, R.q(100)) || !R.eq(t1.c, R.mul(t1.a, R.q(100)))) continue;
    const t2 = ops.find((o) => o.i === t1.i + 1);
    if (!t2 || t2.sym !== '−' || !t2.pct || !R.eq(t2.a, t1.c) || !R.eq(t2.b, R.q(100))) continue;
    const from: PctFrom = { kind: 'times', times: t1.a.n };
    const pct = interestPct(from);
    if (pct && R.eq(pct, t2.c)) out.push({ from, first: t1.line, last: t2.i, pct });
  }
  lines.forEach((l, i) => {
    // "3/5 = 60/100" or "3/5 × 100 = 60".
    const m = /^(\d+)\/(\d+) = (\d+(?:\.\d+)?)\/100$/.exec(l.text) ?? /^(\d+)\/(\d+) × 100 = (\d+(?:\.\d+)?)$/.exec(l.text);
    if (!m) return;
    const from: PctFrom = { kind: 'fraction', a: Number(m[1]), b: Number(m[2]) };
    const pct = interestPct(from);
    if (pct && R.eq(pct, R.parseDecimal(m[3]))) out.push({ from, first: l, last: i, pct });
  });
  return out;
}

const pctYears: Recipe = (beats, lines, id, keyed) => {
  const K = keyedOne(keyed);
  if (K === null) return [];
  const askYears = /\byears?\b/i.test(keyed) && !/%/.test(keyed);
  const askRate = /%/.test(keyed);
  if (!askYears && !askRate) return [];
  const ops = opsOf(lines);
  const out: Match[] = [];
  for (const sh of sharesOf(lines, ops)) {
    const div = ops.find((o) => o.i === sh.last + 1);
    if (!div || !isOp(div, '÷', sh.pct) || !R.eq(div.c, q(K))) continue;
    const question = storyText(beats, 1);
    if (!/interest/i.test(question)) continue;
    // The story gives the share the way the lesson reads it.
    if (sh.from.kind === 'times') {
      if (!told(question, R.q(sh.from.times)) || !TIMES_WORD[sh.from.times]?.test(question)) continue;
    } else if (!question.includes(`${sh.from.a}/${sh.from.b}`)) continue;
    const start = startFor(beats, lines, sh.first);
    const givens = givensBefore(beats, start);
    let scene;
    if (askYears) {
      // "p ÷ r = T": r is the one rate the question gives.
      const rates = ratesIn(question);
      if (rates.size !== 1 || !toldPct(question, div.b)) continue;
      scene = buildInterestPctYears({ id, givens, from: sh.from, ask: 'years', rate: div.b });
    } else {
      // "p ÷ T = r": T is the one number of years the question gives.
      const years = yearsIn(question);
      if (div.b.d !== 1 || years.size !== 1 || !years.has(div.b.n)) continue;
      scene = buildInterestPctYears({ id, givens, from: sh.from, ask: 'rate', years: div.b.n });
    }
    out.push({ scene, line: sh.first, reached: div.line, value: div.c });
  }
  return out;
};

// ── yearBack ─────────────────────────────────────────────────────────────────

/** The unknown the lesson names on its card: "Sum invested = ?", "Sum = ?". */
function unknownName(beats: TeachBeat[], upto: number): string | null {
  for (const b of beats.slice(0, upto + 1)) {
    for (const op of b.board ?? []) {
      if (op.op !== 'write' || !op.label) continue;
      const m = /^\s*([A-Za-z][A-Za-z ]{1,28}?)\s*=\s*\?\s*$/.exec(op.text);
      if (m) return m[1];
    }
  }
  return null;
}

const yearBack: Recipe = (beats, lines, id, keyed) => {
  const W = keyedOne(keyed);
  if (W === null || !/₹|rs\.?|rupee/i.test(keyed)) return [];
  const ops = opsOf(lines);
  const out: Match[] = [];
  for (const whole of ops.filter((o) => isOp(o, '×', R.q(100), undefined, q(W)))) {
    const c = otherOf(whole, R.q(100));
    const div = ops.find((o) => o.i === whole.i - 1);
    if (!c || !div || !isOp(div, '÷', undefined, undefined, c)) continue;
    const Y = div.a;
    const rate = div.b;
    if (rate.d !== 1 || rate.n < 1 || rate.n >= 100) continue;
    // A year's interest from a month's, written just before.
    const year = ops.find((o) => o.i === div.i - 1);
    if (!year || !isOp(year, '×', R.q(12), undefined, Y)) continue;
    const story = storyText(beats, div.line.beat + 1);
    const question = storyText(beats, 1);
    if (!/interest/i.test(question) || !/month/i.test(question) || !/per annum|p\.\s?a\.|a year|per year/i.test(question)) continue;
    if (!/\b12 months\b/i.test(story)) continue;
    const rates = ratesIn(question);
    if (rates.size !== 1 || !toldPct(question, rate)) continue;
    const base = unknownName(beats, div.line.beat);
    if (!base) continue;
    const start = startFor(beats, lines, div.line);
    const scene = buildPercentCard({ id, givens: givensBefore(beats, start), unit: RUPEES, base, knownPct: rate.n, known: Y, wantPct: 100 });
    out.push({ scene, line: div.line, reached: whole.line, value: whole.c });
  }
  return out;
};

// ── months ───────────────────────────────────────────────────────────────────

const months: Recipe = (beats, lines, id, keyed) => {
  const K = keyedOne(keyed);
  if (K === null || !/₹|rs\.?|rupee/i.test(keyed)) return [];
  const ops = opsOf(lines);
  const out: Match[] = [];
  for (const hund of ops.filter((o) => isOp(o, '÷', undefined, R.q(100)))) {
    const P = hund.a;
    const H = hund.c;
    const year = ops.find((o) => o.i === hund.i + 1);
    if (!year || year.sym !== '×') continue;
    const rate = otherOf(year, H);
    if (!rate || rate.d !== 1 || rate.n < 1 || rate.n >= 100) continue;
    const Y = year.c;
    const month = ops.find((o) => o.i === year.i + 1);
    if (!month || !isOp(month, '÷', Y, R.q(12))) continue;
    const M = month.c;
    const scaled = ops.find((o) => o.i === month.i + 1);
    let m = 1;
    let last = month;
    if (scaled && scaled.sym === '×') {
      const k = otherOf(scaled, M);
      if (k && k.d === 1 && k.n >= 2 && k.n <= 11) { m = k.n; last = scaled; }
    }
    if (!R.eq(last.c, q(K))) continue;
    const question = storyText(beats, 1);
    if (!/interest/i.test(question) || !/per annum|p\.\s?a\.|a year|per year/i.test(question)) continue;
    const rates = ratesIn(question);
    if (rates.size !== 1 || !toldPct(question, rate) || !told(question, P)) continue;
    if (m === 1) {
      if (!/\b(each|every|per|a) month\b/i.test(question)) continue;
    } else if (!new RegExp(`(^|[^\\d.])${m}\\s*months\\b`, 'i').test(question)) continue;
    const start = startFor(beats, lines, hund.line);
    const scene = buildInterestMonths({ id, givens: givensBefore(beats, start), principal: P, rate, months: m });
    out.push({ scene, line: hund.line, reached: last.line, value: last.c });
  }
  return out;
};

// ── split ────────────────────────────────────────────────────────────────────

const split: Recipe = (beats, lines, id, keyed) => {
  const K = keyedOne(keyed);
  if (K === null || !/₹|rs\.?|rupee/i.test(keyed)) return [];
  const ops = opsOf(lines);
  const next = (o: Op) => ops.find((x) => x.i === o.i + 1);
  const out: Match[] = [];
  for (const hund of ops.filter((o) => isOp(o, '÷', undefined, R.q(100)))) {
    const P = hund.a;
    const H = hund.c;
    const year = next(hund);
    if (!year || year.sym !== '×') continue;
    const a = otherOf(year, H);
    if (!a || a.d !== 1) continue;
    let o = next(year);
    if (!o) continue;
    // Over T years, when the story is not one year.
    let T = 1;
    let Yall = year.c;
    if (o.sym === '×') {
      const t = otherOf(o, year.c);
      if (!t || t.d !== 1 || t.n < 2) continue;
      T = t.n; Yall = o.c;
      const o2 = next(o);
      if (!o2) continue;
      o = o2;
    }
    // The gap between the pretend interest and the real one.
    if (o.sym !== '−') continue;
    let I: Q;
    if (R.eq(o.a, Yall)) I = o.b;
    else if (R.eq(o.b, Yall)) I = o.a;
    else continue;
    const G = o.c;
    const rates = next(o);
    if (!rates || rates.sym !== '−') continue;
    let b: Q;
    if (R.eq(rates.a, a)) b = rates.b;
    else if (R.eq(rates.b, a)) b = rates.a;
    else continue;
    let per = rates;
    if (T > 1) {
      const scaled = next(rates);
      if (!scaled || !isOp(scaled, '×', rates.c, R.q(T))) continue;
      per = scaled;
    }
    const div = next(per);
    if (!div || !isOp(div, '÷', G, per.c)) continue;
    const whole = next(div);
    if (!whole || !isOp(whole, '×', div.c, R.q(100)) || !R.eq(whole.c, q(K))) continue;
    const question = storyText(beats, 1);
    if (!/interest/i.test(question)) continue;
    const told2 = ratesIn(question);
    if (told2.size !== 2 || !toldPct(question, a) || !toldPct(question, b)) continue;
    if (!told(question, P) || !told(question, I)) continue;
    if (T === 1 ? !/\b(a|1|one) year\b/i.test(question) : !yearsIn(question).has(T) || yearsIn(question).size !== 1) continue;
    const start = startFor(beats, lines, hund.line);
    const scene = buildInterestSplit({ id, givens: givensBefore(beats, start), principal: P, pretend: a, other: b, years: T, interest: I });
    // The scene ends on the hundreds at rate b; the lesson's own "k × 100 = W" ends on the key.
    out.push({ scene, line: hund.line, reached: div.line, value: div.c });
  }
  return out;
};

export const INTEREST4_RECIPES: Recipe[] = [pctYears, yearBack, months, split];
