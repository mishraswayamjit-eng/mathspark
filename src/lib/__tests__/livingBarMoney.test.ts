import { readFileSync } from 'fs';
import path from 'path';
import { describe, expect, it } from 'vitest';
import scripts from '@/data/teach/scripts.json';
import type { TeachBeat } from '@/lib/teach/types';
import { barFromLesson } from '@/lib/living/bar/fromLesson';
import { barProblems } from '@/lib/living/bar/checks';
import { barLayout, framesOf } from '@/lib/living/bar/board';
import { COUNT, RUPEES } from '@/lib/living/bar/recipes';
import { buildInterestPrincipal, buildInterestRate, buildInterestTime, buildInterestTwo } from '@/lib/living/bar/recipesInterest';
import { buildPercentBack, buildPercentCard } from '@/lib/living/bar/recipesPercent';
import { buildAgeRatio, buildAgeShift, buildAverage, buildSumGap } from '@/lib/living/bar/recipesMixed';
import type { BarScene } from '@/lib/living/bar/types';
import { livingPlan, livingSpokenLines } from '@/lib/living/beats';
import { numbersIn } from '@/lib/living/lessonParts';
import * as R from '@/lib/living/build/rational';

// The bar board's money and mixed recipes (design/living-maths/boards/money.md parts B and C,
// counting-boxes.md part 2): every bank question of the four chapters they serve, hand-picked
// scenes and refusals, an independent re-computation of each answer, and one broken scene for
// each truth rule they add.

interface BankQuestion { id: string; options: Array<{ id: string; text: string }>; correctAnswer: string }

const LESSONS = scripts as unknown as Record<string, { beats: TeachBeat[] }>;
const NODES = ['gr5_interest', 'gr5_percentage', 'gr5_profitloss', 'gr5_mixed'];

function bank(node: string): BankQuestion[] {
  return JSON.parse(readFileSync(path.join(process.cwd(), 'data', 'bank', 'grade5', `${node}.json`), 'utf8')) as BankQuestion[];
}

function correctText(q: BankQuestion): string {
  const opt = q.options.find((o) => o.id === q.correctAnswer) ?? q.options['ABCD'.indexOf(q.correctAnswer)];
  return opt ? opt.text : '';
}

/** Which newer recipe made a scene, from what the scene claims; null for the first recipes' scenes. */
function recipeOf(s: BarScene): string | null {
  const f = s.facts;
  // Number round four (recipesInterest4.ts): the interest as a per cent of the sum, the interest
  // for some months, and a sum split between two rates.
  if (f?.percent?.scale === 'pct' && s.scales?.some((g) => g.id === 'yr')) return 'interestPct';
  if (f?.interest && s.bars.some((b) => b.id === 'M' && b.scale === 'mo')) return 'interestMonths';
  if (f?.interest && s.bars.some((b) => b.id === 'G' && b.scale === 'gap')) return 'interestSplit';
  if (f?.interest && f.combine) return 'interestTwo';
  // Number round three (number-round3.md): two accounts read together.
  if (f?.interest && f.pair) return 'interestPair';
  if (f?.interest) return s.answer.brace === 'chip:n' ? 'interestTime' : s.answer.brace === 'chip:r' ? 'interestRate' : 'interestPrincipal';
  if (f?.percent) return R.eq(f.percent.per, R.ONE) ? 'percentCard' : 'percentBack';
  if (f?.ages) return 'ageShift';
  if (f?.average) return 'average';
  if (f?.sumGap) return 'sumGap';
  if (s.large && s.title.startsWith('Ages in the ratio')) return 'ageRatio';
  if (s.large && s.title.startsWith('Amount on')) return 'interestAmount';
  return null;
}

/**
 * The answer worked out again from what the scene says it shows, in plain floating point and
 * with the textbook formulas, written apart from the builders (which use exact fractions).
 */
function recompute(s: BarScene): number | null {
  const f = s.facts;
  const brace = (id: string): number | null => {
    for (const fr of framesOf(s)) for (const w of fr.write ?? []) if (w.at === 'brace:' + id && w.value) return R.toNumber(w.value);
    return null;
  };
  switch (recipeOf(s)) {
    case 'interestTime': { const a = f!.interest![0]; return (R.toNumber(a.interest!) * 100) / (R.toNumber(a.deposit) * R.toNumber(a.rate)); }
    case 'interestRate': { const a = f!.interest![0]; return (R.toNumber(a.interest!) * 100) / (R.toNumber(a.deposit) * a.years!); }
    case 'interestPrincipal': { const a = f!.interest![0]; return (R.toNumber(a.interest!) * 100) / (R.toNumber(a.rate) * a.years!); }
    case 'interestTwo': {
      const [a, b] = f!.interest!.map((x) => (R.toNumber(x.deposit) * R.toNumber(x.rate) * x.years!) / 100);
      // Number round three (number-round3.md): a scene that also brings the deposits back
      // answers deposits plus interest, so the plain sum of the two deposits is added here.
      if (f!.combine!.amount) return f!.interest!.reduce((t, x) => t + R.toNumber(x.deposit), 0) + a + b;
      return f!.combine!.sym === '+' ? a + b : a - b;
    }
    case 'interestPair': {
      // Number round three: the same interest from both (the second rate, from the first
      // account and the rest of the savings), or the interest together (the second deposit).
      const [a, b] = f!.interest!;
      const T = a.years!;
      const Ia = (R.toNumber(a.deposit) * R.toNumber(a.rate) * T) / 100;
      const W = R.toNumber(f!.pair!.whole);
      return f!.pair!.kind === 'same' ? (Ia * 100) / ((W - R.toNumber(a.deposit)) * T) : ((W - Ia) * 100) / (R.toNumber(b.rate) * T);
    }
    case 'percentBack': {
      const known = brace('known');
      const pct = f!.percent!.bars.length > 1 ? R.toNumber(f!.percent!.bars[1].pct) : (() => {
        const bar = s.bars[0];
        const ids = s.braces.find((b) => b.id === 'known')!.parts;
        return (ids.length / bar.parts.length) * 100;
      })();
      return known === null ? null : (known * 100) / pct;
    }
    case 'percentCard': {
      const known = brace('known');
      const ids = s.braces.find((b) => b.id === 'known')!.parts;
      const a = s.bars[0].parts.filter((p) => ids.includes(p.id)).reduce((t, p) => t + R.toNumber(p.units), 0);
      const want = s.braces.find((b) => b.id === s.answer.brace)!.parts;
      const b = s.bars[0].parts.filter((p) => want.includes(p.id)).reduce((t, p) => t + R.toNumber(p.units), 0);
      return known === null ? null : (known / a) * b;
    }
    case 'ageShift': {
      const g = f!.ages!;
      const thens = g.people.map((p) => R.toNumber(p.now) + R.toNumber(g.shift));
      return /Sum/.test(s.title) ? thens[0] + thens[1] : Math.abs(thens[0] - thens[1]);
    }
    case 'ageRatio': {
      const known = brace('known');
      const kb = s.braces.find((b) => b.id === 'known')!.parts.length;
      const ob = s.braces.find((b) => b.id === 'ans')!.parts.length;
      return known === null ? null : (known / kb) * ob;
    }
    case 'average': {
      const g = f!.average!;
      const items = s.bars.find((b) => b.id === g.items)!.parts.filter((p) => p.id !== 'miss').map((p) => R.toNumber(p.units));
      const sum = items.reduce((t, x) => t + x, 0);
      return s.answer.brace === 'miss' ? R.toNumber(g.mean) * g.count - sum : sum / items.length;
    }
    case 'sumGap': {
      const g = f!.sumGap!;
      const small = (R.toNumber(g.total) - R.toNumber(g.gap)) / 2;
      return s.answer.brace === 'small' ? small : small + R.toNumber(g.gap);
    }
    case 'interestAmount': {
      return brace('amt');
    }
    case 'interestPct': {
      // Years: the interest per cent over the rate (a year block). Rate: over the years drawn.
      const p = brace('int');
      const rate = R.toNumber(s.scales!.find((g) => g.id === 'yr')!.perUnit);
      const years = s.bars.find((b) => b.id === 'I')!.parts.reduce((t, x) => t + R.toNumber(x.units), 0);
      if (p === null) return null;
      return s.answer.brace === 'chip:n' ? p / rate : p / years;
    }
    case 'interestMonths': {
      // A year's interest on the deposit, shared by 12, times the months braced.
      const a = f!.interest![0];
      const months = s.braces.find((b) => b.id === 'want')!.parts.length;
      return ((R.toNumber(a.deposit) * R.toNumber(a.rate)) / 100 / 12) * months;
    }
    default:
      return null;
  }
}

// Served on 29 Dec 2026 (branch lm-bar): interest 100 of 128, percentage 154 of 231, profit and
// loss 15 of 75, mixed 20 of 65. Per newer recipe, a drop below these floors means it broke.
const RECIPE_FLOOR: Record<string, number> = {
  interestTime: 10,
  interestRate: 7,
  interestPrincipal: 2,
  interestAmount: 2,
  interestTwo: 4,
  percentBack: 7,
  percentCard: 2,
  ageShift: 10,
  ageRatio: 2,
  average: 6,
  sumGap: 2,
};

describe('money and mixed chapters: every question with a lesson', () => {
  const made: Record<string, string[]> = {};
  for (const node of NODES) {
    for (const q of bank(node)) {
      const lesson = LESSONS[q.id];
      if (!lesson) continue;
      const keyed = correctText(q);
      const living = barFromLesson(q.id, lesson.beats, keyed, node);
      if (!living) continue;
      const kind = recipeOf(living.scene);
      if (!kind) continue;
      (made[kind] ??= []).push(q.id);
      it(`${kind} ${q.id}: ${living.scene.title}`, () => {
        const s = living.scene;
        expect(barProblems(s)).toEqual([]);
        expect(s.large).toBe(true);
        expect(living.intro).toEqual(lesson.beats.slice(0, living.intro.length));
        if (living.after.length === 0) {
          // The scene rings the keyed answer, and the answer worked out again agrees with the key.
          const key = numbersIn(keyed);
          expect(key).toEqual([R.toNumber(s.answer.value)]);
          const again = recompute(s);
          expect(again).not.toBeNull();
          expect(Math.abs((again as number) - key[0])).toBeLessThan(1e-9);
        } else {
          expect(living.after).toEqual(lesson.beats.slice(lesson.beats.length - living.after.length));
        }
        for (const line of livingSpokenLines(livingPlan(living))) expect(line).not.toMatch(/\b(wrong|incorrect|failed|error)\b/i);
        expect(framesOf(s).filter((f) => f.ask).length).toBeLessThanOrEqual(2);
        // The phone layout holds every number at 20px: the large type tier is what the checks measured.
        expect(barLayout(s).height).toBeGreaterThan(0);
      });
    }
  }

  it('serves at least the floor for each newer recipe', () => {
    console.log('newer bar recipes: ' + Object.entries(made).map(([k, v]) => `${k} ${v.length}`).join(', '));
    for (const [k, floor] of Object.entries(RECIPE_FLOOR)) expect((made[k] ?? []).length, k).toBeGreaterThanOrEqual(floor);
  });

  it('refuses the shapes the designs refuse', () => {
    const refused = [
      ['gr5_percentage', 'G5A_PERCENTAGE_002'], // successive changes: two different wholes
      ['gr5_profitloss', 'EXT_G5_FP_2025_024'], // back to the cost then a new per cent: the lesson adds, not one product
      ['gr5_mixed', 'VAR_EXT_G5_WS_B2_012_04'], // an average whose smallest number is too thin to label on a phone
      ['gr5_mixed', 'EXT_G5_WS_B2_014'], // consecutive numbers: a later board
    ];
    for (const [node, id] of refused) {
      const q = bank(node).find((x) => x.id === id);
      const lesson = LESSONS[id];
      if (!q || !lesson) continue;
      const living = barFromLesson(id, lesson.beats, correctText(q), node);
      expect(living && recipeOf(living.scene), id).toBeFalsy();
    }
  });
});

// ── Hand-picked scenes ─────────────────────────────────────────────────────

const base = { id: 'hand', givens: [] as number[] };

describe('hand-picked money scenes', () => {
  it('finds the time: 8000 at 4% earning 1600 is 5 years', () => {
    const s = buildInterestTime({ ...base, givens: [8000, 4, 1600], principal: R.q(8000), rate: R.q(4), years: 5 });
    expect(s).not.toBeNull();
    expect(barProblems(s as BarScene)).toEqual([]);
    expect((s as BarScene).answer.value).toEqual(R.q(5));
  });
  it('finds the rate from an amount: 3200 grows to 3680 in 3 years at 5%', () => {
    const s = buildInterestRate({ ...base, givens: [3200, 3680, 3], principal: R.q(3200), years: 3, amount: R.q(3680) });
    expect(barProblems(s as BarScene)).toEqual([]);
    expect((s as BarScene).answer.value).toEqual(R.q(5));
  });
  it('finds the deposit: 800 interest in 4 years at 5% is 4000', () => {
    const s = buildInterestPrincipal({ ...base, givens: [800, 4, 5], rate: R.q(5), years: 4, interest: R.q(800) });
    expect(barProblems(s as BarScene)).toEqual([]);
    expect((s as BarScene).answer.value).toEqual(R.q(4000));
  });
  it('adds two accounts and takes one from another', () => {
    const accounts = [{ name: 'Bank A', principal: R.q(3000), rate: R.q(4) }, { name: 'Bank B', principal: R.q(2000), rate: R.q(7) }] as const;
    const sum = buildInterestTwo({ ...base, givens: [3000, 4, 2000, 7, 2], accounts: [...accounts] as never, years: 2, sym: '+' });
    expect(barProblems(sum as BarScene)).toEqual([]);
    expect((sum as BarScene).answer.value).toEqual(R.q(520));
    const diff = buildInterestTwo({ ...base, givens: [3000, 4, 2000, 7, 2], accounts: [accounts[1], accounts[0]] as never, years: 2, sym: '−' });
    expect(barProblems(diff as BarScene)).toEqual([]);
    expect((diff as BarScene).answer.value).toEqual(R.q(40));
  });
  it('goes back to 100%: 420 did not pass when 40% passed, so 700 sat the exam', () => {
    const s = buildPercentBack({ ...base, givens: [40, 60, 420], unit: COUNT, base: 'all the students', piece: 10, knownPct: 60, known: R.q(420), toldPct: 40 });
    expect(barProblems(s as BarScene)).toEqual([]);
    expect((s as BarScene).answer.value).toEqual(R.q(700));
  });
  it('goes over 100%: sold for 407 at 10% profit, the cost was 370', () => {
    const s = buildPercentBack({
      ...base, givens: [407, 10], unit: RUPEES, base: 'cost price', piece: 10, knownPct: 110, known: R.q(407),
      other: { name: 'Selling', words: 'the selling price', change: 'The profit' },
    });
    expect(barProblems(s as BarScene)).toEqual([]);
    expect((s as BarScene).answer.value).toEqual(R.q(370));
  });
  it('uses a 1% card: 36 is 12% of 300; 28% is 196 so 43% is 301', () => {
    const a = buildPercentCard({ ...base, givens: [36, 12], unit: COUNT, base: 'the number', knownPct: 12, known: R.q(36), wantPct: 100 });
    expect(barProblems(a as BarScene)).toEqual([]);
    expect((a as BarScene).answer.value).toEqual(R.q(300));
    const b = buildPercentCard({ ...base, givens: [28, 196, 43], unit: COUNT, base: 'a number', knownPct: 28, known: R.q(196), wantPct: 43 });
    expect(barProblems(b as BarScene)).toEqual([]);
    expect((b as BarScene).answer.value).toEqual(R.q(301));
  });
});

describe('hand-picked mixed scenes', () => {
  it('moves two ages on together, and back', () => {
    const later = buildAgeShift({ ...base, givens: [39, 20, 10], names: ['Diya', 'Nikhil'], nows: [R.q(39), R.q(20)], shift: R.q(10), ask: 'sum' });
    expect(barProblems(later as BarScene)).toEqual([]);
    expect((later as BarScene).answer.value).toEqual(R.q(79));
    const ago = buildAgeShift({ ...base, givens: [32, 20, 8], names: ['Dev', 'Tara'], nows: [R.q(32), R.q(20)], shift: R.q(-8), ask: 'gap' });
    expect(barProblems(ago as BarScene)).toEqual([]);
    expect((ago as BarScene).answer.value).toEqual(R.q(12));
  });
  it('reads a ratio from the known side', () => {
    const s = buildAgeRatio({ ...base, givens: [3, 4, 28], names: ['Meera', 'Aditya'], ratio: [3, 4], known: 1, age: R.q(28) });
    expect(barProblems(s as BarScene)).toEqual([]);
    expect((s as BarScene).answer.value).toEqual(R.q(21));
  });
  it('finds an average and a missing number on two tapes of one length', () => {
    const mean = buildAverage({ ...base, givens: [33, 31, 31, 37], items: [33, 31, 31, 37].map((x) => R.q(x)), count: 4, mean: R.q(33),
      sums: [{ terms: [R.q(33), R.q(31)], total: R.q(64) }, { terms: [R.q(31), R.q(37)], total: R.q(68) }, { terms: [R.q(64), R.q(68)], total: R.q(132) }], ask: 'mean' });
    expect(barProblems(mean as BarScene)).toEqual([]);
    expect((mean as BarScene).answer.value).toEqual(R.q(33));
    const miss = buildAverage({ ...base, givens: [5, 52, 39, 40, 42, 49], items: [39, 40, 42, 49].map((x) => R.q(x)), count: 5, mean: R.q(52),
      sums: [{ terms: [R.q(39), R.q(40)], total: R.q(79) }, { terms: [R.q(42), R.q(49)], total: R.q(91) }, { terms: [R.q(79), R.q(91)], total: R.q(170) }], ask: 'missing' });
    expect(barProblems(miss as BarScene)).toEqual([]);
    expect((miss as BarScene).answer.value).toEqual(R.q(90));
  });
  it('splits a sum with a gap', () => {
    const s = buildSumGap({ ...base, givens: [42, 6], names: ['Girls', 'Boys'], total: R.q(42), gap: R.q(6), ask: 'small', kind: 'count' });
    expect(barProblems(s as BarScene)).toEqual([]);
    expect((s as BarScene).answer.value).toEqual(R.q(18));
  });
});

describe('refusals', () => {
  it('refuses what it cannot draw truthfully', () => {
    // A deposit that is not a whole number of hundreds.
    expect(buildInterestTime({ ...base, principal: R.q(150), rate: R.q(4), years: 2 })).toBeNull();
    // More years than the strip draws.
    expect(buildInterestTime({ ...base, principal: R.q(100), rate: R.q(1), years: 40 })).toBeNull();
    // A rate that leaves a hundred earning an untidy amount.
    expect(buildInterestRate({ ...base, principal: R.q(300), years: 7, interest: R.q(100) })).toBeNull();
    // Pieces that do not divide 100, and a bar of more than 12 pieces.
    expect(buildPercentBack({ ...base, unit: COUNT, base: 'the whole', piece: 7, knownPct: 21, known: R.q(42) })).toBeNull();
    expect(buildPercentBack({ ...base, unit: COUNT, base: 'the whole', piece: 5, knownPct: 15, known: R.q(42) })).toBeNull();
    // A known per cent that is the whole.
    expect(buildPercentCard({ ...base, unit: COUNT, base: 'x', knownPct: 100, known: R.q(5), wantPct: 50 })).toBeNull();
    // A name too long for a phone even at the long-name size ("Siddharth" fits since 30 Dec 2026), an
    // age before birth, an untidy part.
    expect(buildAgeShift({ ...base, names: ['Chandrasekhar', 'Kavya'], nows: [R.q(24), R.q(9)], shift: R.q(4), ask: 'sum' })).toBeNull();
    expect(buildAgeShift({ ...base, names: ['Dev', 'Tara'], nows: [R.q(5), R.q(3)], shift: R.q(-8), ask: 'gap' })).toBeNull();
    expect(buildAgeRatio({ ...base, names: ['A', 'B'], ratio: [3, 4], known: 1, age: R.q(30) })).toBeNull();
    // A sum and gap that do not halve.
    expect(buildSumGap({ ...base, names: ['Girls', 'Boys'], total: R.q(41), gap: R.q(6), ask: 'small', kind: 'count' })).toBeNull();
  });
});

// ── One broken scene for each truth rule ───────────────────────────────────

function broken(s: BarScene | null, mutate: (x: BarScene) => void): string[] {
  if (!s) throw new Error('no scene');
  const copy = JSON.parse(JSON.stringify(s)) as BarScene;
  mutate(copy);
  return barProblems(copy);
}

describe('mutation: each new truth rule catches a broken scene', () => {
  const time = buildInterestTime({ ...base, givens: [8000, 4, 1600], principal: R.q(8000), rate: R.q(4), years: 5 });
  const amount = buildInterestTime({ ...base, givens: [2000, 5, 3500], principal: R.q(2000), rate: R.q(5), years: 15, amount: R.q(3500) });
  const two = buildInterestTwo({
    ...base, givens: [3000, 4, 2000, 7, 2], years: 2, sym: '+',
    accounts: [{ name: 'Bank A', principal: R.q(3000), rate: R.q(4) }, { name: 'Bank B', principal: R.q(2000), rate: R.q(7) }],
  });
  const back = buildPercentBack({ ...base, givens: [40, 60, 420], unit: COUNT, base: 'all the students', piece: 10, knownPct: 60, known: R.q(420), toldPct: 40 });
  const over = buildPercentBack({
    ...base, givens: [407, 10], unit: RUPEES, base: 'cost price', piece: 10, knownPct: 110, known: R.q(407),
    other: { name: 'Selling', words: 'the selling price', change: 'The profit' },
  });
  const ages = buildAgeShift({ ...base, givens: [39, 20, 10], names: ['Diya', 'Nikhil'], nows: [R.q(39), R.q(20)], shift: R.q(10), ask: 'sum' });
  const avg = buildAverage({ ...base, givens: [5, 52, 39, 40, 42, 49], items: [39, 40, 42, 49].map((x) => R.q(x)), count: 5, mean: R.q(52),
    sums: [{ terms: [R.q(39), R.q(40)], total: R.q(79) }, { terms: [R.q(42), R.q(49)], total: R.q(91) }, { terms: [R.q(79), R.q(91)], total: R.q(170) }], ask: 'missing' });
  const gap = buildSumGap({ ...base, givens: [42, 6], names: ['Girls', 'Boys'], total: R.q(42), gap: R.q(6), ask: 'small', kind: 'count' });

  it('years × one year = the interest', () => {
    expect(broken(time, (s) => { s.facts!.interest![0].interest = R.q(1700); }).join('\n')).toMatch(/years of one year's interest is not the interest/);
  });
  it('amount = deposit + interest', () => {
    expect(broken(amount, (s) => { s.facts!.interest![0].amount = R.q(3600); }).join('\n')).toMatch(/amount is not the deposit and the interest together/);
  });
  it('hundreds × rate = one year (the earn tags say the rate)', () => {
    expect(broken(time, (s) => { s.bars[0].tags = { value: R.q(5), text: '+₹5' }; }).join('\n')).toMatch(/each hundred must earn the rate/);
  });
  it('every part of the deposit is one hundred', () => {
    expect(broken(time, (s) => { s.scales![0].perUnit = R.q(50); }).join('\n')).toMatch(/one hundred rupees/);
  });
  it('the year blocks are equal and make the interest', () => {
    expect(broken(time, (s) => { s.bars[1].parts[0].units = R.q(2); }).join('\n')).toMatch(/year blocks are not equal/);
  });
  it('the rule P × R × T ÷ 100 is the check, never the working', () => {
    expect(broken(time, (s) => { s.lines[0].frames.push(s.lines[1].frames[0]); s.lines[1].frames = [{ say: 'It matches.', ledger: '1600 ÷ 320 = 5', tick: true }]; }).join('\n'))
      .toMatch(/written as working/);
  });
  it('two accounts put together make the chip', () => {
    expect(broken(two, (s) => { s.facts!.combine!.sym = '−'; }).join('\n')).toMatch(/the two accounts make/);
  });
  it("a per cent's base is said", () => {
    expect(broken(back, (s) => { s.facts!.percent!.bars[0].base = 'the bananas'; }).join('\n')).toMatch(/never said/);
  });
  it('pieces of a cut bar are equal and add to its per cent', () => {
    expect(broken(back, (s) => { s.facts!.percent!.per = R.q(20); }).join('\n')).toMatch(/do not make 100 per cent/);
  });
  it('two bars share pieces only on the same base', () => {
    expect(broken(over, (s) => { s.facts!.percent!.bars[1].base = 'selling price'; }).join('\n')).toMatch(/same base/);
  });
  it('ages keep their gap and move by the same years', () => {
    expect(broken(ages, (s) => { s.facts!.ages!.shift = R.q(9); }).join('\n')).toMatch(/does not move by 9 years/);
  });
  it('two average tapes are the same length and the levelled parts add to the total', () => {
    expect(broken(avg, (s) => { s.facts!.average!.mean = R.q(50); }).join('\n')).toMatch(/levelled part is not the average/);
    expect(broken(avg, (s) => { s.bars[1].parts[0].units = R.q(41); }).join('\n')).toMatch(/not the same length/);
  });
  it('a sum with a gap: the extra piece is the gap', () => {
    expect(broken(gap, (s) => { s.facts!.sumGap!.gap = R.q(7); }).join('\n')).toMatch(/extra piece is not the gap/);
  });
  it('the last line rings the answer', () => {
    expect(broken(time, (s) => { s.answer.value = R.q(6); }).join('\n')).toMatch(/not the answer/);
  });
});
