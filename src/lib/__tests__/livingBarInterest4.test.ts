import { describe, expect, it } from 'vitest';
import type { TeachBeat } from '@/lib/teach/types';
import { barFromLesson } from '@/lib/living/bar/fromLesson';
import { barProblems } from '@/lib/living/bar/checks';
import { framesOf } from '@/lib/living/bar/board';
import { buildInterestMonths, buildInterestPctYears, buildInterestSplit } from '@/lib/living/bar/recipesInterest4';
import type { BarScene } from '@/lib/living/bar/types';
import * as R from '@/lib/living/build/rational';

// Simple interest, round four of the bar board (recipesInterest4.ts, fromLessonInterest4.ts;
// gr5_interest only): the interest as a per cent of the sum, the interest for some months, and a
// sum split between two rates. Each family: scenes the checks pass, with the answer worked out
// again here in plain arithmetic, apart from the builders; refusals; and the readers on lessons
// written the way the Grade 5 generator writes them.

const base = { id: 'hand', givens: [] as number[] };

function ok(s: BarScene | null): BarScene {
  expect(s).not.toBeNull();
  expect(barProblems(s as BarScene)).toEqual([]);
  return s as BarScene;
}

function ledger(s: BarScene): string[] {
  return framesOf(s).map((f) => f.ledger).filter((l): l is string => !!l);
}

describe('interest as a per cent of the sum', () => {
  it('four times itself at 25% a year: 12 years', () => {
    const s = ok(buildInterestPctYears({ ...base, givens: [4, 25], from: { kind: 'times', times: 4 }, ask: 'years', rate: R.q(25) }));
    expect(s.answer.value).toEqual(R.q((4 - 1) * 100 / 25));
    expect(ledger(s)).toContain('300 ÷ 25 = 12');
  });
  it('interest 3/5 of the sum at 12% a year: 5 years', () => {
    const s = ok(buildInterestPctYears({ ...base, givens: [3, 5, 12], from: { kind: 'fraction', a: 3, b: 5 }, ask: 'years', rate: R.q(12) }));
    expect(s.answer.value).toEqual(R.q((3 / 5) * 100 / 12));
  });
  it('interest 1/2 of the sum at 20% a year: two and a half years', () => {
    const s = ok(buildInterestPctYears({ ...base, givens: [1, 2, 20], from: { kind: 'fraction', a: 1, b: 2 }, ask: 'years', rate: R.q(20) }));
    expect(R.toNumber(s.answer.value)).toBe(2.5);
  });
  it('interest 1/2 of the sum in 10 years: 5% a year, said as what each 100 earns', () => {
    const s = ok(buildInterestPctYears({ ...base, givens: [1, 2, 10], from: { kind: 'fraction', a: 1, b: 2 }, ask: 'rate', years: 10 }));
    expect(s.answer.value).toEqual(R.q(50 / 10));
    const ring = framesOf(s).find((f) => f.ring === s.answer.brace);
    expect(ring?.say).toMatch(/each 100 rupees earns 5 rupees a year/);
  });
  it('double in 8 years: 12.5% a year', () => {
    const s = ok(buildInterestPctYears({ ...base, givens: [2, 8], from: { kind: 'times', times: 2 }, ask: 'rate', years: 8 }));
    expect(R.toNumber(s.answer.value)).toBe(100 / 8);
  });
  it('refuses untidy shapes', () => {
    // A third of the sum at 7%: the years are not whole (nor a half).
    expect(buildInterestPctYears({ ...base, from: { kind: 'fraction', a: 1, b: 3 }, ask: 'years', rate: R.q(7) })).toBeNull();
    // More years than the strip draws.
    expect(buildInterestPctYears({ ...base, from: { kind: 'times', times: 5 }, ask: 'years', rate: R.q(1) })).toBeNull();
    // Cut into more parts than a bar can show.
    expect(buildInterestPctYears({ ...base, from: { kind: 'fraction', a: 1, b: 13 }, ask: 'years', rate: R.q(1) })).toBeNull();
  });
});

describe('interest for some months', () => {
  it('13700 at 18% a year for 8 months: 1644', () => {
    const s = ok(buildInterestMonths({ ...base, givens: [13700, 18, 8], principal: R.q(13700), rate: R.q(18), months: 8 }));
    expect(R.toNumber(s.answer.value)).toBe((13700 * 18 / 100 / 12) * 8);
    expect(ledger(s)).toEqual(['13700 ÷ 100 = 137', '137 × 18 = 2466', '2466 ÷ 12 = 205.5', '8 × 205.5 = 1644', '12 × 205.5 = 2466']);
  });
  it('21600 at 15% a year, each month: 270', () => {
    const s = ok(buildInterestMonths({ ...base, givens: [21600, 15], principal: R.q(21600), rate: R.q(15), months: 1 }));
    expect(R.toNumber(s.answer.value)).toBe(21600 * 15 / 100 / 12);
  });
  it('refuses untidy shapes', () => {
    // Not whole hundreds.
    expect(buildInterestMonths({ ...base, principal: R.q(1250), rate: R.q(12), months: 3 })).toBeNull();
    // A month's interest past paise.
    expect(buildInterestMonths({ ...base, principal: R.q(100), rate: R.q(7), months: 5 })).toBeNull();
    // A year or more: not this picture.
    expect(buildInterestMonths({ ...base, principal: R.q(3800), rate: R.q(24), months: 18 })).toBeNull();
  });
});

describe('a sum split between two rates', () => {
  it('21500, part at 5% and the rest at 8%, 1675 in a year: 15 hundreds at 5%', () => {
    const s = ok(buildInterestSplit({ ...base, givens: [21500, 5, 8, 1675], principal: R.q(21500), pretend: R.q(8), other: R.q(5), years: 1, interest: R.q(1675) }));
    // Plain check: 1500 at 5% and 20000 at 8% make 1675.
    const W = R.toNumber(s.answer.value) * 100;
    expect(W * 5 / 100 + (21500 - W) * 8 / 100).toBe(1675);
    expect(ledger(s)).toContain('45 ÷ 3 = 15');
  });
  it('12000 at 5% and 8%, 2340 in 3 years, pretending all at 5%: 60 hundreds at 8%', () => {
    const s = ok(buildInterestSplit({ ...base, givens: [12000, 5, 8, 3, 2340], principal: R.q(12000), pretend: R.q(5), other: R.q(8), years: 3, interest: R.q(2340) }));
    const W = R.toNumber(s.answer.value) * 100;
    expect(W * 8 * 3 / 100 + (12000 - W) * 5 * 3 / 100).toBe(2340);
    expect(ledger(s)).toEqual(['12000 ÷ 100 = 120', '120 × 5 = 600', '600 × 3 = 1800', '2340 − 1800 = 540', '8 − 5 = 3', '3 × 3 = 9', '540 ÷ 9 = 60', '60 × 9 = 540']);
  });
  it('refuses a story that does not add up and a gap too thin to see', () => {
    // No whole number of hundreds makes 1676.
    expect(buildInterestSplit({ ...base, principal: R.q(21500), pretend: R.q(8), other: R.q(5), years: 1, interest: R.q(1676) })).toBeNull();
    // The real interest more than all of it at the higher rate.
    expect(buildInterestSplit({ ...base, principal: R.q(10000), pretend: R.q(8), other: R.q(5), years: 1, interest: R.q(900) })).toBeNull();
    // A gap of 3 on 800: a sliver.
    expect(buildInterestSplit({ ...base, principal: R.q(10000), pretend: R.q(8), other: R.q(5), years: 1, interest: R.q(797) })).toBeNull();
  });
});

// ── The readers, on lessons written the way the Grade 5 generator writes them ──

const w = (id: string, text: string, label = false) => ({ op: 'write' as const, id, text, ...(label ? { label: true } : {}) });

const MONTH_LESSON: TeachBeat[] = [
  { say: '21600 rupees earns 15 per cent per annum. How much interest is that each month?', board: [w('g', '₹21600 at 15% per annum', true), w('q', 'Interest each month = ?', true)] },
  { say: 'First a whole year. 21600 is 216 hundreds, and each hundred earns 15 a year. 216 times 15 is 3240.', board: [w('s1', '21600 ÷ 100 = 216'), w('s2', '216 × 15 = 3240')] },
  { say: '3240 divided by 12 is 270.', board: [w('l', '1 year = 12 months', true), w('s3', '3240 ÷ 12 = 270')] },
  { say: 'So the money earns 270 rupees every month.', board: [w('a', 'Interest each month = ₹270', true)] },
  { say: 'Check: 12 months of 270 is 3240, a year\'s interest.', board: [w('c', '12 × 270 = 3240')] },
] as TeachBeat[];

const SPLIT_LESSON: TeachBeat[] = [
  { say: 'Anjali lends 21500 rupees, part at 5 per cent and the rest at 8 per cent. In a year the interest is 1675 rupees. How much is at 5 per cent?', board: [w('g', '₹21500: part at 5%, rest at 8%', true), w('q', 'Part at 5% = ?', true)] },
  { say: 'A neat trick: pretend all of it is lent at 8 per cent. 21500 is 215 hundreds, each earning 8. 215 times 8 is 1720.', board: [w('s1', '21500 ÷ 100 = 215'), w('s2', '215 × 8 = 1720')] },
  { say: 'The difference is 1720 minus 1675, which is 45.', board: [w('s3', '1720 − 1675 = 45')] },
  { say: 'Each hundred at 5 per cent earns 3 less than at 8 per cent. So 45 divided by 3 is the number of hundreds.', board: [w('s4', '8 − 5 = 3'), w('s5', '45 ÷ 3 = 15')] },
  { say: '15 hundreds is 1500 rupees. So 1500 rupees is lent at 5 per cent.', board: [w('s6', '15 × 100 = 1500'), w('a', 'Part at 5% = ₹1500', true)] },
  { say: 'So to split money between two rates, pretend it is all at one rate.' },
] as TeachBeat[];

describe('readers', () => {
  it('months: reads the lesson and rings the keyed answer', () => {
    const l = barFromLesson('hand-month', MONTH_LESSON, '₹270', 'gr5_interest');
    expect(l).not.toBeNull();
    expect(barProblems(l!.scene)).toEqual([]);
    expect(l!.scene.answer.value).toEqual(R.q(270));
    expect(l!.after).toEqual([]);
  });
  it('split: rings the hundreds and hands back to the lesson, which ends on the key', () => {
    const l = barFromLesson('hand-split', SPLIT_LESSON, '₹1500', 'gr5_interest');
    expect(l).not.toBeNull();
    expect(barProblems(l!.scene)).toEqual([]);
    expect(l!.scene.answer.value).toEqual(R.q(15));
    expect(l!.after[0].board?.some((op) => op.op === 'write' && op.text === '15 × 100 = 1500')).toBe(true);
  });
  it('is gr5_interest only', () => {
    expect(barFromLesson('hand-month', MONTH_LESSON, '₹270', 'gr5_percentage')?.scene.title ?? '').not.toMatch(/each month/);
    expect(barFromLesson('hand-split', SPLIT_LESSON, '₹1500', 'gr5_percentage')?.scene.title ?? '').not.toMatch(/two rates/);
  });
  it('refuses a split whose story names a third rate', () => {
    const third = SPLIT_LESSON.map((b, i) => (i === 0 ? { ...b, say: b.say.replace('In a year', 'A bank also pays 6 per cent. In a year') } : b));
    expect(barFromLesson('hand-split', third, '₹1500', 'gr5_interest')?.scene.title ?? '').not.toMatch(/two rates/);
  });
});
