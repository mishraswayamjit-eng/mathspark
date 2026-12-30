/**
 * Two accounts read together, round three of the number chapters
 * (design/living-maths/boards/number-round3.md). Two shapes, each a builder that works every
 * value out here in exact fractions and returns null when a value would not be tidy money, a
 * deposit is not a whole number of hundreds, or the numbers do not agree:
 *
 *   buildInterestSame  savings split between two banks; both give the same interest in the same
 *                      years. The second deposit is the rest of the savings, one year of the
 *                      first bank is drawn, the second bank gives the same each year, and its
 *                      rate is that year shared over its hundreds (ringed).
 *   buildInterestRest  the interest from two banks together is known, and the first bank's
 *                      deposit and rate. The first bank's years come off the whole, the rest is
 *                      the second bank's interest, each of its hundreds earns rate × years, and
 *                      the hundreds give its deposit (ringed).
 *
 *   buildInterestTwoTimes  one deposit seen at two times: the amounts after T1 and T2 years.
 *                      The difference is the years between, shared into one year; the early
 *                      amount with its years taken off is the deposit (ringed), and, when asked,
 *                      the rate is that year shared over its hundreds (ringed).
 *
 *   buildInterestSpend  the deposit and its interest are both given: everything taken out of the
 *                      bank is the two together, then some of it is spent, and what is left is
 *                      ringed. The rate is only a check that the story holds (a whole number of
 *                      years), as in the lesson; the picture never uses it.
 *
 * barProblems then checks the whole scene; the truth rules for these pictures are the `pair`,
 * `twoTimes` and `spend` rules in ./facts.ts. Nothing here calls a model.
 */

import * as R from '../build/rational';
import type { Q } from '../build/rational';
import { num, withUnit } from './arith';
import { RUPEES, braceWrite, fill, run, turn, unknown, type Base } from './recipes';
import { BAR_W, LARGE_TYPE, labelWidthIn, nameFits } from './board';
import { INTEREST_CHIPS, account, checkFrame, chipText, strings, yearsWord } from './recipesInterest';
import type { BarChip, BarDef, BarFrame, BarScene, BarScale, BarWrite, BraceDef } from './types';

const { HUNDREDS, RATE } = INTEREST_CHIPS;

/** A bank's name too long for a phone is written without "Bank" beside its bar ("Bharat"). */
function fitNames(sc: BarScene): void {
  for (const bar of sc.bars) if (!nameFits(sc, bar.name)) bar.name = bar.name.replace(/^Bank\s+/, '');
}

export interface PairAccount {
  /** As the story names it: "Bank A", "Bank Desh". */
  name: string;
  principal: Q;
  rate: Q;
}

// ── The same interest from both: the second bank's rate ─────────────────────

export interface InterestSameParams extends Base {
  /** The savings: both deposits together. */
  whole: Q;
  first: PairAccount;
  /** Its deposit is the rest of the savings; its rate is what the scene works out. */
  second: { name: string };
  years: number;
}

export function buildInterestSame(p: InterestSameParams): BarScene | null {
  const a = account(p.first.principal, p.first.rate, p.years);
  if (!a) return null;
  const Pb = R.sub(p.whole, a.P);
  if (R.sign(Pb) <= 0) return null;
  const Hb = R.div(Pb, R.q(100));
  if (Hb.d !== 1) return null;
  const b = account(Pb, R.div(a.Y, Hb), p.years);
  if (!b || !R.eq(b.I, a.I) || !R.eq(b.Y, a.Y)) return null;
  const sa = strings(a);
  const sb = strings(b);
  const W = num(p.whole);
  if (W === null) return null;
  const [nA, nB] = [p.first.name, p.second.name];
  const scales: BarScale[] = [{ id: 'sa', perUnit: R.q(100) }, { id: 'sb', perUnit: R.q(100) }, { id: 'yr', perUnit: a.Y }];
  const bars: BarDef[] = [
    { id: 'A', name: nA, scale: 'sa', parts: run('a', a.H, R.ONE), tags: { value: a.R, text: '+' + withUnit(a.R, RUPEES) } },
    { id: 'B', name: nB, scale: 'sb', parts: run('b', b.H, R.ONE), tags: { value: b.R, text: '+' + withUnit(b.R, RUPEES) } },
    { id: 'Y', name: '1 year', scale: 'yr', parts: [{ id: 'ya', units: R.ONE, name: nA }, { id: 'yb', units: R.ONE, name: nB }] },
  ];
  const braces: BraceDef[] = [
    { id: 'da', bar: 'A', parts: bars[0].parts.map((x) => x.id), place: 'below' },
    { id: 'db', bar: 'B', parts: bars[1].parts.map((x) => x.id), place: 'below' },
  ];
  const sc: BarScene = {
    board: 'bar', id: p.id, title: `The same interest from two banks: ${nB}'s rate`,
    unit: RUPEES, perUnit: R.q(100), bars, braces, givens: p.givens, answer: { brace: 'chip:r', value: b.R }, lines: [],
    large: true, scales, chips: [HUNDREDS, RATE],
    facts: {
      interest: [
        { deposit: a.P, rate: a.R, years: a.T, interest: a.I, hundreds: 'A' },
        { deposit: b.P, rate: b.R, years: b.T, interest: b.I, hundreds: 'B' },
      ],
      pair: { kind: 'same', whole: p.whole, bar: 'Y' },
    },
  };
  fitNames(sc);
  const daW = braceWrite('da', a.P, RUPEES);
  const dbW = braceWrite('db', b.P, RUPEES, ['brace:da']);
  if (!daW || !dbW) return null;
  const solve: BarFrame[] = [
    {
      say: `${W} rupees of savings: ${sa.P} go in ${nA} at ${sa.Rt} per cent a year, and the rest go in ${nB}.`,
      show: ['A', 'B'], write: [daW, unknown('db')],
    },
    {
      say: `The rest is ${W} take away ${sa.P}: ${sb.P} rupees in ${nB}.`,
      note: { text: `${W} − ${sa.P}`, from: ['brace:da'] },
      write: [dbW],
      ledger: `${W} − ${sa.P} = ${sb.P}`,
    },
    {
      say: `${sa.P} rupees is ${sa.H} hundreds. Each hundred in ${nA} earns ${sa.Rt} rupees a year.`,
      cut: a.H > 1 ? ['A'] : undefined, tags: ['A'],
      note: { text: `${sa.P} ÷ 100`, from: ['brace:da'] },
      chip: { id: 'h', value: R.q(a.H), text: chipText(HUNDREDS, R.q(a.H)) },
      ledger: `${sa.P} ÷ 100 = ${sa.H}`,
    },
    {
      say: `So one year in ${nA} brings ${sa.H} times ${sa.Rt}: ${sa.Y} rupees.`,
      show: ['Y'], cut: ['Y'],
      note: { text: `${sa.H} × ${sa.Rt}`, from: ['chip:h'] },
      write: [{ at: 'part:ya', value: a.Y, text: sa.Y }],
      ledger: `${sa.H} × ${sa.Rt} = ${sa.Y}`,
    },
    {
      say: `Both banks keep the money for ${yearsWord(a.T)} and give the same interest, so they give the same every year: ${nB} brings ${sa.Y} rupees a year too.`,
      write: [{ at: 'part:yb', value: b.Y, text: sb.Y, from: ['part:ya'] }],
    },
    {
      say: `${sb.P} rupees is ${sb.H} hundreds.`,
      cut: b.H > 1 ? ['B'] : undefined,
      note: { text: `${sb.P} ÷ 100`, from: ['brace:db'] },
      chip: { id: 'h', value: R.q(b.H), text: chipText(HUNDREDS, R.q(b.H)) },
      ledger: `${sb.P} ÷ 100 = ${sb.H}`,
    },
    {
      say: `${sb.H} hundreds share ${sb.Y} rupees a year, so each hundred gets ${sb.Rt}. Each 100 rupees in ${nB} earns ${sb.Rt} rupees a year: the rate is ${sb.Rt} per cent a year.`,
      tags: ['B'],
      note: { text: `${sb.Y} ÷ ${sb.H}`, from: ['part:yb', 'chip:h'] },
      chip: { id: 'r', value: b.R, text: chipText(RATE, b.R) },
      ledger: `${sb.Y} ÷ ${sb.H} = ${sb.Rt}`,
      ring: 'chip:r',
      ask: turn(p.id, `What does each hundred in ${nB} earn in a year?`, [`${sb.Y} ÷ ${sb.H}`, `${sb.Y} × ${sb.H}`],
        `The ${sb.Y} rupees of one year are shared out over all ${sb.H} hundreds, so we divide: ${sb.Y} ÷ ${sb.H}.`),
    },
  ];
  for (const f of solve) if (f.cut === undefined) delete f.cut;
  // The check comes back to the year on the board: the second bank's hundreds at its rate.
  sc.lines = [{ kind: 'solve', frames: solve }, {
    kind: 'check',
    frames: [{
      say: `Check: ${sb.H} hundreds, each earning ${sb.Rt} rupees, bring ${sb.Y} rupees a year, the same as ${nA}. It matches.`,
      ledger: `${sb.H} × ${sb.Rt} = ${sb.Y}`, tick: true,
    }],
  }];
  return sc;
}

// ── The interest together: the second bank's deposit ─────────────────────────

export interface InterestRestParams extends Base {
  first: PairAccount;
  /** Its deposit is what the scene works out. */
  second: { name: string; rate: Q };
  years: number;
  /** The interest from both banks together. */
  total: Q;
}

const EACH: BarChip = { id: 'e', prefix: '₹', suffix: ' each' };

export function buildInterestRest(p: InterestRestParams): BarScene | null {
  const a = account(p.first.principal, p.first.rate, p.years);
  if (!a) return null;
  const Ib = R.sub(p.total, a.I);
  if (R.sign(Ib) <= 0) return null;
  const E = R.mul(p.second.rate, R.q(p.years));
  const Hb = R.div(Ib, E);
  if (Hb.d !== 1 || Hb.n < 1) return null;
  const b = account(R.mul(Hb, R.q(100)), p.second.rate, p.years);
  if (!b || !R.eq(b.I, Ib)) return null;
  const sa = strings(a);
  const sb = strings(b);
  const W = num(p.total);
  const Es = num(E);
  if (W === null || Es === null) return null;
  const [nA, nB] = [p.first.name, p.second.name];
  const yearParts = run('y', a.T, R.ONE);
  if (yearParts.some((x) => x.gap !== undefined)) return null;
  const scales: BarScale[] = [{ id: 'int', perUnit: a.Y }, { id: 'dep', perUnit: R.q(100) }];
  const bars: BarDef[] = [
    { id: 'I', name: 'Interest', scale: 'int', parts: [...yearParts, { id: 'ib', units: R.div(Ib, a.Y) }] },
    { id: 'B', name: nB, scale: 'dep', parts: run('b', b.H, R.ONE), tags: { value: b.R, text: '+' + withUnit(b.R, RUPEES) } },
  ];
  const braces: BraceDef[] = [
    { id: 'all', bar: 'I', parts: bars[0].parts.map((x) => x.id), place: 'above' },
    { id: 'ia', bar: 'I', parts: yearParts.map((x) => x.id), place: 'below' },
    { id: 'ib', bar: 'I', parts: ['ib'], place: 'below' },
    { id: 'db', bar: 'B', parts: bars[1].parts.map((x) => x.id), place: 'below' },
  ];
  const sc: BarScene = {
    board: 'bar', id: p.id, title: `Interest from two banks together: the money in ${nB}`,
    unit: RUPEES, perUnit: a.Y, bars, braces, givens: p.givens, answer: { brace: 'db', value: b.P }, lines: [],
    large: true, scales, chips: [EACH, HUNDREDS],
    facts: {
      interest: [
        { deposit: a.P, rate: a.R, years: a.T, interest: a.I },
        { deposit: b.P, rate: b.R, years: b.T, interest: b.I, hundreds: 'B' },
      ],
      pair: { kind: 'rest', whole: p.total, bar: 'I' },
    },
  };
  fitNames(sc);
  const allW = braceWrite('all', p.total, RUPEES);
  const iaW = braceWrite('ia', a.I, RUPEES);
  const ibW = braceWrite('ib', Ib, RUPEES);
  const dbW = braceWrite('db', b.P, RUPEES);
  if (!allW || !iaW || !ibW || !dbW) return null;
  const fills = fill(sc, yearParts.map((x) => x.id)) ?? [];
  const solve: BarFrame[] = [
    {
      say: `${nA}: ${sa.P} rupees at ${sa.Rt} per cent. ${nB}: some money at ${sb.Rt} per cent. After ${yearsWord(a.T)} the two banks together give ${W} rupees of interest.`,
      show: ['I'], write: [allW],
    },
    {
      say: `${sa.P} rupees is ${sa.H} hundreds, so one year in ${nA} brings ${sa.H} times ${sa.Rt}: ${sa.Y} rupees.`,
      note: { text: `${sa.H} × ${sa.Rt}` },
      card: { label: `${nA}, 1 year`, units: R.ONE, value: a.Y, text: `${nA}, 1 year = ${withUnit(a.Y, RUPEES)}`, scale: 'int' },
      ledger: `${sa.H} × ${sa.Rt} = ${sa.Y}`,
    },
    { say: `${nA}'s interest comes the same every year: ${sa.Y} rupees each year.`, cut: ['I'], ...(fills.length ? { write: fills } : {}) },
    {
      say: `${yearsWord(a.T)} of ${sa.Y} rupees: ${sa.I} rupees from ${nA}.`,
      note: { text: `${sa.Y} × ${a.T}`, from: ['card'] },
      write: [iaW],
      ledger: `${sa.Y} × ${a.T} = ${sa.I}`,
    },
    {
      say: `The rest of the ${W} rupees comes from ${nB}: ${W} take away ${sa.I} is ${sb.I} rupees.`,
      note: { text: `${W} − ${sa.I}`, from: ['brace:all', 'brace:ia'] },
      write: [ibW],
      ledger: `${W} − ${sa.I} = ${sb.I}`,
    },
    { say: `How much money went into ${nB}?`, show: ['B'], write: [unknown('db')] },
    {
      say: `In ${nB} each 100 rupees earns ${sb.Rt} rupees a year, so in ${yearsWord(a.T)} each hundred earns ${sb.Rt} times ${a.T}: ${Es} rupees.`,
      note: { text: `${sb.Rt} × ${a.T}` },
      chip: { id: 'e', value: E, text: chipText(EACH, E) },
      ledger: `${sb.Rt} × ${a.T} = ${Es}`,
    },
    {
      say: `How many hundreds earn ${sb.I} rupees? Each earns ${Es}, so ${sb.I} shared into ${Es}s is ${sb.H} hundreds.`,
      cut: b.H > 1 ? ['B'] : undefined, tags: ['B'],
      note: { text: `${sb.I} ÷ ${Es}`, from: ['brace:ib', 'chip:e'] },
      chip: { id: 'h', value: R.q(b.H), text: chipText(HUNDREDS, R.q(b.H)) },
      ledger: `${sb.I} ÷ ${Es} = ${sb.H}`,
      ask: turn(p.id, `How many hundreds went into ${nB}?`, [`${sb.I} ÷ ${Es}`, `${sb.I} × ${Es}`],
        `Each hundred earns ${Es} rupees in all those years. We need enough hundreds to make ${sb.I}, so we divide: ${sb.I} ÷ ${Es}.`),
    },
    {
      say: `${sb.H} hundreds is ${sb.P} rupees. That is the money in ${nB}.`,
      note: { text: `${sb.H} × 100`, from: ['chip:h'] },
      write: [dbW],
      ledger: `${sb.H} × 100 = ${sb.P}`,
      ring: 'db',
    },
  ];
  for (const f of solve) if (f.cut === undefined) delete f.cut;
  const formula = checkFrame(b);
  delete formula.tick;
  sc.lines = [{ kind: 'solve', frames: solve }, {
    kind: 'check',
    frames: [formula, {
      say: `And ${sa.I} and ${sb.I} together make ${W} rupees, the interest from both. It matches.`,
      ledger: `${sa.I} + ${sb.I} = ${W}`, tick: true,
    }],
  }];
  return sc;
}

// ── One deposit at two times: the deposit, then the rate ─────────────────────

export interface InterestTwoTimesParams extends Base {
  early: { years: number; amount: Q };
  late: { years: number; amount: Q };
  /** What the scene rings: the deposit, or the rate after it. */
  ask: 'deposit' | 'rate';
  /** The lesson writes the early years' interest as "600 × 3" (true) or "3 × 600". */
  yearFirst?: boolean;
}

export function buildInterestTwoTimes(p: InterestTwoTimesParams): BarScene | null {
  const { early, late } = p;
  const G = late.years - early.years;
  if (!Number.isInteger(early.years) || early.years < 1 || G < 1) return null;
  const D = R.sub(late.amount, early.amount);
  const Y = R.div(D, R.q(G));
  const I1 = R.mul(Y, R.q(early.years));
  const P = R.sub(early.amount, I1);
  if (R.sign(Y) <= 0 || R.sign(P) <= 0) return null;
  const H = R.div(P, R.q(100));
  if (H.d !== 1) return null;
  const a = account(P, R.div(Y, H), late.years);
  if (!a || !R.eq(a.Y, Y)) return null;
  const s = strings(a);
  const [A1, A2, Ds, I1s] = [num(early.amount), num(late.amount), num(D), num(I1)];
  if (A1 === null || A2 === null || Ds === null || I1s === null) return null;
  const pUnits = R.div(P, Y);
  const eYears = run('e', early.years, R.ONE);
  const lYears = run('l', late.years, R.ONE);
  if ([...eYears, ...lYears].some((x) => x.gap !== undefined)) return null;
  const bars: BarDef[] = [
    { id: 'E', name: yearsWord(early.years), parts: [{ id: 'ep', units: pUnits }, ...eYears] },
    { id: 'L', name: yearsWord(late.years), parts: [{ id: 'lp', units: pUnits }, ...lYears] },
  ];
  const braces: BraceDef[] = [
    { id: 'ea', bar: 'E', parts: bars[0].parts.map((x) => x.id), place: 'above' },
    { id: 'la', bar: 'L', parts: bars[1].parts.map((x) => x.id), place: 'above' },
    { id: 'ep', bar: 'E', parts: ['ep'], place: 'below' },
    { id: 'ei', bar: 'E', parts: eYears.map((x) => x.id), place: 'below' },
    { id: 'gap', bar: 'L', parts: lYears.slice(early.years).map((x) => x.id), place: 'below' },
  ];
  const rate = p.ask === 'rate';
  const sc: BarScene = {
    board: 'bar', id: p.id, title: `One deposit after ${early.years} and ${yearsWord(late.years)}: ${rate ? 'the rate' : 'the deposit'}`,
    unit: RUPEES, perUnit: Y, bars, braces, givens: p.givens,
    answer: rate ? { brace: 'chip:r', value: a.R } : { brace: 'ep', value: P }, lines: [],
    large: true, chips: rate ? [HUNDREDS, RATE] : [],
    facts: {
      interest: [{ deposit: P, rate: a.R, years: late.years, interest: a.I, amount: late.amount }],
      twoTimes: { early: { bar: 'E', ...early }, late: { bar: 'L', ...late } },
    },
  };
  if (!rate) delete sc.chips;
  const eaW = braceWrite('ea', early.amount, RUPEES);
  const laW = braceWrite('la', late.amount, RUPEES);
  const gapW = braceWrite('gap', D, RUPEES);
  const eiW = braceWrite('ei', I1, RUPEES);
  const epW = braceWrite('ep', P, RUPEES);
  const yearCard = { label: '1 year', units: R.ONE, value: Y, text: `1 year = ${withUnit(Y, RUPEES)}` };
  if (!eaW || !laW || !gapW || !eiW || !epW) return null;
  const fills = fill(sc, [...eYears, ...lYears].map((x) => x.id)) ?? [];
  const i1Note = p.yearFirst ? `${s.Y} × ${early.years}` : `${early.years} × ${s.Y}`;
  const solve: BarFrame[] = [
    {
      say: `After ${yearsWord(early.years)} the amount is ${A1} rupees. After ${yearsWord(late.years)} it is ${A2} rupees.`,
      show: ['E', 'L'], write: [eaW, laW],
    },
    {
      say: `Each amount is the deposit and the interest so far. The deposit is the same in both, so the difference is the interest of the ${G} years between: ${A2} take away ${A1} is ${Ds} rupees.`,
      cut: ['E', 'L'],
      note: { text: `${A2} − ${A1}`, from: ['brace:la', 'brace:ea'] },
      write: [gapW],
      ledger: `${A2} − ${A1} = ${Ds}`,
    },
    {
      say: `Simple interest is the same every year: ${Ds} shared over ${G} years is ${s.Y} rupees a year.`,
      note: { text: `${Ds} ÷ ${G}`, from: ['brace:gap'] },
      card: yearCard,
      ledger: `${Ds} ÷ ${G} = ${s.Y}`,
    },
  ];
  if (fills.length) solve.push({ say: `Every year earns ${s.Y} rupees.`, write: fills });
  solve.push(
    {
      say: `In the first ${yearsWord(early.years)} the interest is ${early.years} times ${s.Y}: ${I1s} rupees.`,
      note: { text: i1Note, from: ['card'] },
      write: [eiW],
      ledger: `${i1Note} = ${I1s}`,
    },
    {
      say: `Take that interest off the amount after ${yearsWord(early.years)}: ${A1} take away ${I1s} is ${s.P} rupees. That is the deposit.`,
      note: { text: `${A1} − ${I1s}`, from: ['brace:ea', 'brace:ei'] },
      write: [epW],
      ledger: `${A1} − ${I1s} = ${s.P}`,
      ...(rate ? {} : { ring: 'ep' }),
      ask: turn(p.id, 'How do we get back to the deposit?', [`${A1} − ${I1s}`, `${A1} + ${I1s}`],
        `The amount after ${yearsWord(early.years)} already has ${yearsWord(early.years)} of interest inside it, so we take the interest away: ${A1} − ${I1s}.`),
    },
  );
  if (rate) {
    solve.push(
      {
        say: `${s.P} rupees is ${s.H} hundreds.`,
        note: { text: `${s.P} ÷ 100`, from: ['brace:ep'] },
        chip: { id: 'h', value: R.q(a.H), text: chipText(HUNDREDS, R.q(a.H)) },
        ledger: `${s.P} ÷ 100 = ${s.H}`,
      },
      {
        say: `${s.H} hundreds share ${s.Y} rupees a year, so each hundred gets ${s.Rt}. Each 100 rupees earns ${s.Rt} rupees a year: the rate is ${s.Rt} per cent a year.`,
        note: { text: `${s.Y} ÷ ${s.H}`, from: ['card', 'chip:h'] },
        chip: { id: 'r', value: a.R, text: chipText(RATE, a.R) },
        ledger: `${s.Y} ÷ ${s.H} = ${s.Rt}`,
        ring: 'chip:r',
      },
    );
  }
  sc.lines = [{ kind: 'solve', frames: solve }, {
    kind: 'check',
    frames: [{
      say: `Check: the deposit and ${yearsWord(late.years)} of ${s.Y} rupees make ${A2} rupees, as the question says. It matches.`,
      ledger: `${s.P} + ${late.years} × ${s.Y} = ${A2}`, tick: true,
    }],
  }];
  return sc;
}

// ── Deposit and interest taken out, then some spent ─────────────────────────

export interface InterestSpendParams extends Base {
  deposit: Q;
  interest: Q;
  /** Rupees a year on each ₹100, as the story gives it: only a check that the story holds. */
  rate: Q;
  spend: Q;
}

export function buildInterestSpend(p: InterestSpendParams): BarScene | null {
  const tidy = (v: Q) => v.d === 1 && R.sign(v) > 0;
  if (![p.deposit, p.interest, p.spend, p.rate].every(tidy)) return null;
  const A = R.add(p.deposit, p.interest);
  const L = R.sub(A, p.spend);
  if (R.sign(L) <= 0) return null;
  // The story holds: the interest is a whole number of years at the rate.
  const year = R.div(R.mul(p.deposit, p.rate), R.q(100));
  const T = R.div(p.interest, year);
  if (T.d !== 1 || T.n < 1) return null;
  const [P, I, S, AA, LL] = [p.deposit, p.interest, p.spend, A, L].map((v) => num(v) as string);
  // A part too thin to hold its value has it on a brace over it instead.
  const thin = (v: Q) => (BAR_W * R.toNumber(v)) / R.toNumber(A) < labelWidthIn(num(v) as string, LARGE_TYPE) + 2;
  const bars: BarDef[] = [
    { id: 'A', name: 'Amount', parts: [{ id: 'dep', units: p.deposit }, { id: 'int', units: p.interest }] },
    { id: 'B', name: 'Spends', parts: [{ id: 'sp', units: p.spend }, { id: 'left', units: L }] },
  ];
  const braces: BraceDef[] = [
    { id: 'amt', bar: 'A', parts: ['dep', 'int'], place: 'below' },
    { id: 'lf', bar: 'B', parts: ['left'], place: 'below' },
  ];
  const put = (part: string, bar: string, v: Q): BarWrite | null => {
    if (!thin(v)) return { at: 'part:' + part, value: v, text: num(v) as string };
    braces.push({ id: part + 'B', bar, parts: [part], place: 'above' });
    return braceWrite(part + 'B', v, RUPEES);
  };
  const ref = (w: BarWrite) => w.at;
  const dw = put('dep', 'A', p.deposit);
  const iw = put('int', 'A', p.interest);
  const sw = put('sp', 'B', p.spend);
  const aw = braceWrite('amt', A, RUPEES);
  const lw = braceWrite('lf', L, RUPEES);
  if (!dw || !iw || !sw || !aw || !lw) return null;
  const sc: BarScene = {
    board: 'bar', id: p.id, title: 'Deposit and interest taken out, then some spent', unit: RUPEES, perUnit: R.ONE,
    bars, braces, givens: p.givens, answer: { brace: 'lf', value: L }, lines: [], large: true,
    facts: { spend: { deposit: p.deposit, interest: p.interest, rate: p.rate, spend: p.spend, amountBar: 'A', spendBar: 'B', amountBrace: 'amt', leftBrace: 'lf' } },
  };
  const solve: BarFrame[] = [
    {
      say: `The deposit was ${P} rupees, and it earned ${I} rupees of interest. Everything taken out of the bank is both of them.`,
      show: ['A'], cut: ['A'], shade: [{ parts: ['int'], tone: 'b' }], write: [dw, iw, unknown('amt')],
    },
    {
      say: `The deposit and the interest together: ${P} and ${I} make ${AA} rupees.`,
      note: { text: `${P} + ${I}`, from: [ref(dw), ref(iw)] }, write: [aw], ledger: `${P} + ${I} = ${AA}`,
    },
    {
      say: `Then ${S} rupees are spent. The second bar is the same money: what is spent, and what is left.`,
      show: ['B'], cut: ['B'], shade: [{ parts: ['sp'], tone: 'b' }], write: [sw, unknown('lf')],
    },
    {
      say: `${AA} take away the ${S} spent leaves ${LL} rupees.`,
      note: { text: `${AA} − ${S}`, from: ['brace:amt', ref(sw)] }, write: [lw], ledger: `${AA} − ${S} = ${LL}`, ring: 'lf',
      ask: turn(p.id, 'Which sum gives the money left?', [`${AA} − ${S}`, `${P} − ${S}`],
        `Take the ${S} from everything taken out, ${AA}: the interest is money too.`),
    },
  ];
  const check: BarFrame = { say: `Check: ${LL} left and ${S} spent make ${AA} again. It works.`, ledger: `${LL} + ${S} = ${AA}`, tick: true };
  sc.lines = [{ kind: 'solve', frames: solve }, { kind: 'check', frames: [check] }];
  return sc;
}
