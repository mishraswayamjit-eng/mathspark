/**
 * Simple interest as a per cent of the sum, round four of the number chapters (gr5_interest
 * only). No rupees at all: the story gives the interest only as a share of the sum ("it becomes
 * 4 times itself", "the interest is 3/5 of the sum"), and asks for the years or the rate.
 *
 *   buildInterestPctYears  the sum drawn as 100 per cent (and, for "n times itself", the amount
 *                          as n lots of 100 per cent, the interest being all but the first); then
 *                          the interest drawn as a strip of equal year blocks on a scale of its
 *                          own, each block one year's rate. Asked for the years: the blocks of the
 *                          rate are counted (or shared, past twelve), ringed as a chip. Asked for
 *                          the rate: the interest is shared over the years onto the card, and the
 *                          rate ringed as a chip and said as what each 100 rupees earns a year.
 *
 * Also here: buildInterestMonths (the interest for 1 to 11 months from a deposit and a yearly
 * rate) and buildInterestSplit (a sum split between two rates), each described where it is.
 *
 * Every value is worked out here in exact fractions; the builder returns null when a value is not
 * tidy, the years are not whole (or a whole and a half, when the years are asked for), or the
 * picture would not fit. barProblems then checks the whole scene, the per-cent facts included
 * (the sum and the amount are per cents of the same base; rate × years is the interest per cent).
 * Nothing here calls a model.
 */

import * as R from '../build/rational';
import type { Q } from '../build/rational';
import { num, withUnit } from './arith';
import { MAX_DRAWN, RUPEES, braceWrite, fill, run, said, turn, type Base } from './recipes';
import { INTEREST_CHIPS, chipText } from './recipesInterest';
import type { BarChip, BarDef, BarFrame, BarPart, BarScene, BarUnit, BraceDef, PercentFact } from './types';

export const PCT: BarUnit = { prefix: '', suffix: '%' };
const YEARS: BarChip = { id: 'n', prefix: '', suffix: ' years' };
const RATE: BarChip = { id: 'r', prefix: '', suffix: '%' };

/** The most years drawn (past twelve the strip is drawn short, three blocks, a gap, the last). */
const MAX_YEARS = 30;

/** How the story gives the interest as a share of the sum. */
export type PctFrom = { kind: 'times'; times: number } | { kind: 'fraction'; a: number; b: number };

export interface InterestPctYearsParams extends Base {
  from: PctFrom;
  ask: 'years' | 'rate';
  /** Given when the years are asked for: the rate, per cent a year. */
  rate?: Q;
  /** Given when the rate is asked for: the years (whole). */
  years?: number;
}

/** The interest as a per cent of the sum, exactly, or null when the share makes no sense. */
export function interestPct(from: PctFrom): Q | null {
  if (from.kind === 'times') {
    if (!Number.isInteger(from.times) || from.times < 2 || from.times > 6) return null;
    return R.q((from.times - 1) * 100);
  }
  const { a, b } = from;
  if (!Number.isInteger(a) || !Number.isInteger(b) || a < 1 || b < 2 || b > MAX_DRAWN || a >= b) return null;
  return R.q(a * 100, b);
}

function yearsSaid(T: Q): string {
  if (T.d === 1) return `${T.n} ${T.n === 1 ? 'year' : 'years'}`;
  return `${num(T)} years`;
}

/** The interest strip: whole year blocks, and half a block at the end when the years end in a half. */
function strip(T: Q): BarPart[] | null {
  if (T.d === 1) return run('y', T.n, R.ONE);
  if (T.d !== 2 || T.n < 3) return null;
  const whole = (T.n - 1) / 2;
  if (whole > MAX_DRAWN - 1) return null;
  return [...Array.from({ length: whole }, (_, i) => ({ id: 'y' + i, units: R.ONE })), { id: 'yh', units: R.q(1, 2) }];
}

export function buildInterestPctYears(p: InterestPctYearsParams): BarScene | null {
  const pct = interestPct(p.from);
  if (!pct || num(pct) === null) return null;
  let rate: Q;
  let T: Q;
  if (p.ask === 'years') {
    if (!p.rate || R.sign(p.rate) <= 0 || p.years !== undefined) return null;
    rate = p.rate;
    T = R.div(pct, rate);
  } else {
    if (p.years === undefined || !Number.isInteger(p.years) || p.years < 2 || p.rate !== undefined) return null;
    T = R.q(p.years);
    rate = R.div(pct, T);
  }
  // Whole years, or (asked for the years) a whole and a half; never more than MAX_YEARS.
  if (R.cmp(T, R.ONE) < 0 || R.cmp(T, R.q(MAX_YEARS)) > 0) return null;
  if (T.d !== 1 && (p.ask !== 'years' || T.d !== 2)) return null;
  if (!R.eq(R.mul(rate, T), pct)) return null;
  const Ps = num(pct);
  const Rs = num(rate);
  const Ts = num(T);
  if (Ps === null || Rs === null || Ts === null) return null;
  const parts = strip(T);
  if (!parts) return null;

  // The sum (and the amount) on the per-cent scale; the year blocks on a scale of their own.
  const times = p.from.kind === 'times' ? p.from.times : 0;
  const b = p.from.kind === 'fraction' ? p.from.b : 1;
  const a = p.from.kind === 'fraction' ? p.from.a : 0;
  const per = R.q(100, b);
  const perS = num(per);
  if (perS === null) return null;
  const bars: BarDef[] = [];
  const braces: BraceDef[] = [];
  let gainIds: string[];
  if (times) {
    bars.push({ id: 'S', name: 'Sum', scale: 'pct', parts: [{ id: 's0', units: R.ONE, name: '100%' }] });
    const amt = Array.from({ length: times }, (_, i) => ({ id: 'a' + i, units: R.ONE, name: '100%' }));
    bars.push({ id: 'A', name: 'Amount', scale: 'pct', parts: amt });
    gainIds = amt.slice(1).map((x) => x.id);
    braces.push({ id: 'amt', bar: 'A', parts: amt.map((x) => x.id), place: 'above' });
    braces.push({ id: 'gain', bar: 'A', parts: gainIds, place: 'below' });
  } else {
    const sum = Array.from({ length: b }, (_, i) => ({ id: 's' + i, units: R.ONE }));
    bars.push({ id: 'S', name: 'Sum', scale: 'pct', parts: sum });
    gainIds = sum.slice(0, a).map((x) => x.id);
    braces.push({ id: 'gain', bar: 'S', parts: gainIds, place: 'below' });
  }
  bars.push({ id: 'I', name: 'Interest', scale: 'yr', parts });
  braces.push({ id: 'int', bar: 'I', parts: parts.map((x) => x.id), place: 'below' });

  const base = 'the sum';
  const fact: PercentFact = {
    per,
    scale: 'pct',
    bars: [{ bar: 'S', base, pct: R.q(100) }, ...(times ? [{ bar: 'A', base, pct: R.q(times * 100) }] : [])],
    // Rate × years is the interest per cent (whole years only: the rule counts whole years).
    ...(T.d === 1 ? { interest: { rate, years: T.n, pct } } : {}),
  };
  const chip = p.ask === 'years' ? YEARS : RATE;
  const answer = p.ask === 'years' ? { brace: 'chip:n', value: T } : { brace: 'chip:r', value: rate };
  const sc: BarScene = {
    board: 'bar', id: p.id,
    title: p.ask === 'years' ? `Interest ${Ps}% of the sum at ${Rs}% a year: how many years?` : `Interest ${Ps}% of the sum in ${Ts} years: the rate`,
    unit: PCT, perUnit: per, bars, braces, givens: p.givens, answer, lines: [], large: true,
    scales: [{ id: 'pct', perUnit: per }, { id: 'yr', perUnit: rate }],
    chips: [chip],
    facts: { percent: fact },
  };

  const gainW = braceWrite('gain', pct, PCT);
  const intW = braceWrite('int', pct, PCT, ['brace:gain']);
  if (!gainW || !intW) return null;
  const solve: BarFrame[] = [];
  if (times) {
    const N = times * 100;
    const amtW = braceWrite('amt', R.q(N), PCT);
    if (!amtW) return null;
    solve.push({ say: 'Call the sum 100 per cent.', show: ['S'] });
    solve.push({
      say: `It becomes ${times} times itself: ${times} lots of 100 per cent, which is ${N} per cent.`,
      show: ['A'], cut: ['A'],
      note: { text: `${times} × 100` },
      write: [amtW],
      ledger: `${times} × 100 = ${N}`,
    });
    solve.push({
      say: `The first 100 per cent is the sum itself. The rest is interest: ${N} take away 100 is ${Ps} per cent.`,
      shade: [{ parts: gainIds, tone: 'a' }],
      note: { text: `${N} − 100`, from: ['brace:amt'] },
      write: [gainW],
      ledger: `${N} − 100 = ${Ps}`,
    });
  } else {
    solve.push({ say: `Call the sum 100 per cent, and cut it into ${b} equal parts.`, show: ['S'], cut: ['S'] });
    solve.push({
      say: `One part is 100 divided by ${b}: ${perS} per cent.`,
      note: { text: `100 ÷ ${b}` },
      card: { label: '1 part', units: R.ONE, value: per, text: `1 part = ${perS}%`, scale: 'pct' },
      ledger: `100 ÷ ${b} = ${perS}`,
    });
    if (a === 1) {
      solve.push({
        say: `The interest is 1 part of the sum: ${Ps} per cent.`,
        shade: [{ parts: gainIds, tone: 'a' }],
        write: [{ ...gainW, from: ['card'] }],
      });
    } else {
      solve.push({
        say: `The interest is ${a} parts of the sum: ${a} times ${perS} is ${Ps} per cent.`,
        shade: [{ parts: gainIds, tone: 'a' }],
        note: { text: `${a} × ${perS}`, from: ['card'] },
        write: [gainW],
        ledger: `${a} × ${perS} = ${Ps}`,
      });
    }
  }

  const yearCard = { label: '1 year', units: R.ONE, value: rate, text: `1 year = ${Rs}%`, scale: 'yr' };
  if (p.ask === 'years') {
    solve.push({
      say: `That interest comes ${Rs} per cent of the sum every year.`,
      show: ['I'], write: [intW], card: yearCard,
    });
    const cutFrame: BarFrame = { say: `Cut the interest into years of ${Rs} per cent.` };
    if (parts.length > 1) cutFrame.cut = ['I'];
    solve.push(cutFrame);
    const fills = fill(sc, parts.filter((x) => x.gap === undefined && R.eq(x.units, R.ONE)).map((x) => x.id));
    if (fills) cutFrame.write = fills;
    const counted = T.d === 1 && T.n <= MAX_DRAWN ? parts.map((x) => x.id) : null;
    const list = counted ? Array.from({ length: T.n }, (_, i) => i + 1).join(', ') : '';
    const half = T.d === 2 ? `${(T.n - 1) / 2} whole years and half a year` : '';
    solve.push({
      say: counted
        ? `How many years of ${Rs} per cent make ${Ps} per cent? Count them: ${list}. That is ${yearsSaid(T)}.`
        : half
          ? `How many years of ${Rs} per cent make ${Ps} per cent? ${Ps} shared into ${Rs}s is ${Ts}: ${half}.`
          : `How many years of ${Rs} per cent make ${Ps} per cent? ${Ps} shared into ${Rs}s is ${Ts}. That is ${yearsSaid(T)}.`,
      note: { text: `${Ps} ÷ ${Rs}`, from: ['brace:int', 'card'] },
      chip: { id: 'n', value: T, text: `${Ts} years`, ...(counted ? { count: counted } : {}) },
      ledger: `${Ps} ÷ ${Rs} = ${Ts}`,
      ring: 'chip:n',
      ask: turn(p.id, 'How many years?', [`${Ps} ÷ ${Rs}`, `${Ps} × ${Rs}`],
        `Each year adds ${Rs} per cent, so we see how many ${Rs}s fit into ${Ps}: ${Ps} ÷ ${Rs}.`),
    });
    // The check's sum in the other order when the working already wrote it this way ("4 × 20 = 80").
    const written = solve.map((f) => f.ledger);
    const ledger = written.includes(`${Ts} × ${Rs} = ${Ps}`) ? `${Rs} × ${Ts} = ${Ps}` : `${Ts} × ${Rs} = ${Ps}`;
    const check: BarFrame = { say: `Check: ${Ts} years of ${Rs} per cent is ${Ps} per cent. It works.`, ledger, tick: true };
    sc.lines = [{ kind: 'solve', frames: solve }, { kind: 'check', frames: [check] }];
    return sc;
  }

  solve.push({
    say: `That ${Ps} per cent comes over ${yearsSaid(T)}, the same every year.`,
    show: ['I'], write: [intW],
  });
  solve.push({ say: `Cut it into ${Ts} equal years.`, cut: ['I'] });
  solve.push({
    say: `One year is ${Ps} shared by ${Ts}: ${Rs} per cent of the sum.`,
    note: { text: `${Ps} ÷ ${Ts}`, from: ['brace:int'] },
    card: yearCard,
    ledger: `${Ps} ÷ ${Ts} = ${Rs}`,
    ask: turn(p.id, 'What is one year?', [`${Ps} ÷ ${Ts}`, `${Ps} × ${Ts}`],
      `The interest is the same every year, so we share ${Ps} equally over the ${Ts} years.`),
  });
  const fills = fill(sc, parts.filter((x) => x.gap === undefined).map((x) => x.id));
  if (fills) solve.push({ say: `Every year is ${Rs} per cent.`, write: fills });
  solve.push({
    say: `So the rate is ${Rs} per cent a year: each 100 rupees earns ${Rs} rupees a year.`,
    chip: { id: 'r', value: rate, text: `${Rs}%`, from: ['card'] },
    ring: 'chip:r',
  });
  const before = solve.map((f) => f.ledger);
  const ledger = before.includes(`${Rs} × ${Ts} = ${Ps}`) ? `${Ts} × ${Rs} = ${Ps}` : `${Rs} × ${Ts} = ${Ps}`;
  const check: BarFrame = { say: `Check: ${Rs} per cent for ${yearsSaid(T)} is ${Ps} per cent. It works.`, ledger, tick: true };
  sc.lines = [{ kind: 'solve', frames: solve }, { kind: 'check', frames: [check] }];
  return sc;
}

// ── Interest for some months ─────────────────────────────────────────────────

export interface InterestMonthsParams extends Base {
  principal: Q;
  /** Per cent per annum. */
  rate: Q;
  /** 1 (the interest each month) up to 11. */
  months: number;
}

/**
 *   buildInterestMonths    the deposit drawn as hundreds that each earn the rate a year (an earn
 *                          tag over each, as on the year strip); one year's interest drawn as a
 *                          strip of 12 equal month blocks on a scale of its own; one month is a
 *                          year shared by 12 (the card), and the months asked for are braced and
 *                          ringed. Fewer than 12 months only.
 */
export function buildInterestMonths(p: InterestMonthsParams): BarScene | null {
  const { months: m } = p;
  if (!Number.isInteger(m) || m < 1 || m > 11) return null;
  if (R.sign(p.principal) <= 0 || R.sign(p.rate) <= 0) return null;
  const Hq = R.div(p.principal, R.q(100));
  if (Hq.d !== 1 || Hq.n < 1) return null;
  const Y = R.mul(Hq, p.rate);
  const M = R.div(Y, R.q(12));
  const I = R.mul(M, R.q(m));
  // Tidy money everywhere: paise at most.
  if ([p.principal, p.rate, Y, M, I].some((v) => num(v) === null || R.decimalText(v, 2) === null)) return null;
  const [Ps, Rs, Ys, Ms, Is, Hs] = [num(p.principal), num(p.rate), num(Y), num(M), num(I), String(Hq.n)] as string[];
  const tag = withUnit(p.rate, RUPEES) as string;
  const monthParts = run('m', 12, R.ONE);
  const wantIds = monthParts.slice(0, m).map((x) => x.id);
  const bars: BarDef[] = [
    { id: 'D', name: 'Deposit', scale: 'dep', parts: run('h', Hq.n, R.ONE), tags: { value: p.rate, text: '+' + tag } },
    { id: 'M', name: '1 year', scale: 'mo', parts: monthParts },
  ];
  const braces: BraceDef[] = [
    { id: 'dep', bar: 'D', parts: bars[0].parts.map((x) => x.id), place: 'below' },
    { id: 'yr', bar: 'M', parts: monthParts.map((x) => x.id), place: 'above' },
    { id: 'want', bar: 'M', parts: wantIds, place: 'below' },
  ];
  const sc: BarScene = {
    board: 'bar', id: p.id,
    title: m === 1 ? `${Ps} at ${Rs}% a year: the interest each month` : `${Ps} at ${Rs}% a year: the interest for ${m} months`,
    unit: RUPEES, perUnit: R.q(100), bars, braces, givens: p.givens, answer: { brace: 'want', value: I }, lines: [], large: true,
    scales: [{ id: 'dep', perUnit: R.q(100) }, { id: 'mo', perUnit: M }],
    chips: [INTEREST_CHIPS.HUNDREDS],
    facts: { interest: [{ deposit: p.principal, rate: p.rate, hundreds: 'D' }] },
  };
  const depW = braceWrite('dep', p.principal, RUPEES);
  const yrW = braceWrite('yr', Y, RUPEES, ['card']);
  const wantW = braceWrite('want', I, RUPEES);
  if (!depW || !yrW || !wantW) return null;
  const monthCard = { label: '1 month', units: R.ONE, value: M, text: `1 month = ${withUnit(M, RUPEES)}`, scale: 'mo' };
  const solve: BarFrame[] = [
    { say: `${Ps} rupees earn ${Rs} per cent a year.`, show: ['D'], write: [depW] },
    {
      say: `${Ps} rupees is ${Hs} hundreds. Each hundred earns ${Rs} rupees a year.`,
      cut: ['D'], tags: ['D'],
      note: { text: `${Ps} ÷ 100`, from: ['brace:dep'] },
      chip: { id: 'h', value: Hq, text: chipText(INTEREST_CHIPS.HUNDREDS, Hq) },
      ledger: `${Ps} ÷ 100 = ${Hs}`,
    },
    {
      say: `So one year brings ${Hs} times ${Rs}: ${said(Y, RUPEES)}.`,
      note: { text: `${Hs} × ${Rs}`, from: ['chip:h'] },
      card: { label: '1 year', units: R.q(12), value: Y, text: `1 year = ${withUnit(Y, RUPEES)}`, scale: 'mo' },
      ledger: `${Hs} × ${Rs} = ${Ys}`,
      ask: turn(p.id, 'What does 1 year earn?', [`${Hs} × ${Rs}`, `${Hs} + ${Rs}`],
        `Each of the ${Hs} hundreds earns ${Rs} rupees, so one year brings ${Hs} times ${Rs}.`),
    },
    { say: `A year is 12 months, and every month earns the same.`, show: ['M'], cut: ['M'], write: [yrW] },
  ];
  if (m === 1) {
    solve.push({
      say: `One month is a year shared by 12: ${Ys} divided by 12 is ${said(M, RUPEES)}.`,
      shade: [{ parts: wantIds, tone: 'a' }],
      note: { text: `${Ys} ÷ 12`, from: ['brace:yr'] },
      card: monthCard,
      write: [wantW],
      ledger: `${Ys} ÷ 12 = ${Ms}`,
      ring: 'want',
      ask: turn(p.id, 'What is one month?', [`${Ys} ÷ 12`, `${Ys} × 12`],
        `A year has 12 months, each earning the same, so we share ${Ys} by 12.`),
    });
  } else {
    solve.push({
      say: `One month is a year shared by 12: ${Ys} divided by 12 is ${said(M, RUPEES)}.`,
      note: { text: `${Ys} ÷ 12`, from: ['brace:yr'] },
      card: monthCard,
      ledger: `${Ys} ÷ 12 = ${Ms}`,
    });
    solve.push({
      say: `${m} months earn ${m} times ${Ms}: ${said(I, RUPEES)}.`,
      shade: [{ parts: wantIds, tone: 'a' }],
      note: { text: `${m} × ${Ms}`, from: ['card'] },
      write: [wantW],
      ledger: `${m} × ${Ms} = ${Is}`,
      ring: 'want',
    });
  }
  const check: BarFrame = { say: `Check: 12 months of ${Ms} make ${Ys}, a year's interest. It works.`, ledger: `12 × ${Ms} = ${Ys}`, tick: true };
  sc.lines = [{ kind: 'solve', frames: solve }, { kind: 'check', frames: [check] }];
  return sc;
}

// ── A sum split between two rates ────────────────────────────────────────────

export interface InterestSplitParams extends Base {
  principal: Q;
  /** The rate the lesson pretends all of it earns. */
  pretend: Q;
  /** The other rate: the part asked for earns this. */
  other: Q;
  years: number;
  /** The real interest the story gives, both parts together. */
  interest: Q;
}

const HUNDREDS_UNIT: BarUnit = { prefix: '', suffix: ' hundreds' };
const PART_HUNDREDS: BarChip = { id: 'k', prefix: '', suffix: ' hundreds' };

/**
 *   buildInterestSplit     a sum lent partly at one rate and partly at another, the real interest
 *                          given, the part at the other rate asked. Pretend all of it earns one
 *                          rate (its hundreds times that rate, written as working); the pretend
 *                          interest and the real interest drawn as two bars on one scale, the gap between them braced;
 *                          that gap drawn again on a scale of its own and cut into pieces of what
 *                          one hundred at the other rate earns more (or less) over the years.
 *                          The pieces are the hundreds at the other rate, ringed as a count; the
 *                          lesson's own next line turns them into rupees (the scene hands back).
 */
export function buildInterestSplit(p: InterestSplitParams): BarScene | null {
  const T = p.years;
  if (!Number.isInteger(T) || T < 1 || T > 12) return null;
  if (R.sign(p.principal) <= 0 || R.sign(p.pretend) <= 0 || R.sign(p.other) <= 0 || R.eq(p.pretend, p.other)) return null;
  const Hq = R.div(p.principal, R.q(100));
  if (Hq.d !== 1 || Hq.n < 2) return null;
  const Y1 = R.mul(Hq, p.pretend);
  const Yall = R.mul(Y1, R.q(T));
  const D = R.sub(Yall, p.interest);
  const short = R.sign(D) > 0; // the pretend is more than the real interest
  const gap = short ? D : R.neg(D);
  if (R.sign(gap) <= 0) return null;
  const d = short ? R.sub(p.pretend, p.other) : R.sub(p.other, p.pretend);
  if (R.sign(d) <= 0) return null; // the gap and the rates must point the same way
  const e = R.mul(d, R.q(T));
  const h = R.div(gap, e);
  if (h.d !== 1 || h.n < 1 || h.n >= Hq.n) return null;
  const W = R.mul(h, R.q(100));
  const rest = R.sub(p.principal, W);
  // The split must really give the story's interest: each part's own interest, added.
  const IW = R.mul(R.mul(h, p.other), R.q(T));
  const IR = R.mul(R.mul(R.div(rest, R.q(100)), p.pretend), R.q(T));
  if (!R.eq(R.add(IW, IR), p.interest)) return null;
  const vals = [p.principal, p.pretend, p.other, Y1, Yall, p.interest, gap, d, e, W, rest, IW, IR];
  if (vals.some((v) => v.d !== 1)) return null;
  const s = (v: Q) => num(v) as string;
  const [Ps, Rp, Ro, Y1s, Ys, Is, Gs, ds, es, hs, Hs] = [p.principal, p.pretend, p.other, Y1, Yall, p.interest, gap, d, e, h, Hq].map(s);
  // The gap is a part of the bigger bar: never so thin it cannot be seen.
  const big = short ? Yall : p.interest;
  if (R.cmp(R.mul(gap, R.q(40)), big) < 0) return null;

  const small = short ? p.interest : Yall;
  const bars: BarDef[] = [
    short
      ? { id: 'A', name: 'Pretend', scale: 'int', parts: [{ id: 'a1', units: small }, { id: 'a2', units: gap }] }
      : { id: 'A', name: 'Pretend', scale: 'int', parts: [{ id: 'a1', units: small }] },
    short
      ? { id: 'I', name: 'Real', scale: 'int', parts: [{ id: 'i1', units: small }] }
      : { id: 'I', name: 'Real', scale: 'int', parts: [{ id: 'i1', units: small }, { id: 'i2', units: gap }] },
    { id: 'G', name: 'Gap', scale: 'gap', parts: run('g', h.n, R.ONE) },
  ];
  const gapPart = short ? { bar: 'A', part: 'a2' } : { bar: 'I', part: 'i2' };
  const braces: BraceDef[] = [
    { id: 'all', bar: 'A', parts: bars[0].parts.map((x) => x.id), place: 'above' },
    { id: 'real', bar: 'I', parts: bars[1].parts.map((x) => x.id), place: 'above' },
    { id: 'gap', bar: gapPart.bar, parts: [gapPart.part], place: 'below' },
    { id: 'g', bar: 'G', parts: bars[2].parts.map((x) => x.id), place: 'above' },
  ];
  const sc: BarScene = {
    board: 'bar', id: p.id,
    title: `${Ps} at two rates: the hundreds at ${Ro}%`,
    unit: RUPEES, perUnit: R.q(100), bars, braces, givens: p.givens, answer: { brace: 'chip:k', value: h }, lines: [], large: true,
    scales: [{ id: 'int', perUnit: R.ONE }, { id: 'gap', perUnit: e }, { id: 'hund', perUnit: R.ONE, unit: HUNDREDS_UNIT }],
    chips: [PART_HUNDREDS],
    facts: { interest: [{ deposit: p.principal, rate: p.pretend, years: T, interest: Yall }] },
  };
  const allW = braceWrite('all', Yall, RUPEES);
  const realW = braceWrite('real', p.interest, RUPEES);
  const gapW = braceWrite('gap', gap, RUPEES);
  const gW = braceWrite('g', gap, RUPEES, ['brace:gap']);
  if (!allW || !realW || !gapW || !gW) return null;
  const solve: BarFrame[] = [
    {
      say: `Part is at ${Ro} per cent and the rest at ${Rp} per cent. Pretend all ${Ps} rupees earn ${Rp} per cent: that is ${Hs} hundreds, each earning ${Rp} rupees a year.`,
      note: { text: `${Ps} ÷ 100` },
      card: { label: withUnit(p.principal, RUPEES) as string, units: Hq, value: Hq, text: `${withUnit(p.principal, RUPEES)} = ${Hs} hundreds`, scale: 'hund' },
      ledger: `${Ps} ÷ 100 = ${Hs}`,
    },
  ];
  if (T === 1) {
    solve.push({
      say: `So the pretend interest for the year is ${Hs} times ${Rp}: ${Ys} rupees.`,
      show: ['A'], write: [allW],
      note: { text: `${Hs} × ${Rp}`, from: ['card'] },
      ledger: `${Hs} × ${Rp} = ${Ys}`,
    });
  } else {
    solve.push({
      say: `So one year brings ${Hs} times ${Rp}: ${Y1s} rupees.`,
      note: { text: `${Hs} × ${Rp}`, from: ['card'] },
      card: { label: '1 year', units: Y1, value: Y1, text: `1 year = ${withUnit(Y1, RUPEES)}`, scale: 'int' },
      ledger: `${Hs} × ${Rp} = ${Y1s}`,
    });
    solve.push({
      say: `Over ${yearsPhrase(T)}, the pretend interest is ${Y1s} times ${T}: ${Ys} rupees.`,
      show: ['A'], write: [allW],
      note: { text: `${Y1s} × ${T}`, from: ['card'] },
      ledger: `${Y1s} × ${T} = ${Ys}`,
    });
  }
  solve.push({
    say: short ? `But the real interest is ${Is} rupees, less than ${Ys}.` : `But the real interest is ${Is} rupees, more than ${Ys}.`,
    show: ['I'], write: [realW],
  });
  solve.push({
    say: short ? `The gap is ${Ys} minus ${Is}: ${Gs} rupees.` : `The gap is ${Is} minus ${Ys}: ${Gs} rupees.`,
    cut: [gapPart.bar],
    shade: [{ parts: [gapPart.part], tone: 'a' }],
    note: { text: short ? `${Ys} − ${Is}` : `${Is} − ${Ys}`, from: ['brace:all', 'brace:real'] },
    write: [gapW],
    ledger: short ? `${Ys} − ${Is} = ${Gs}` : `${Is} − ${Ys} = ${Gs}`,
  });
  const diffLine = short ? `${Rp} − ${Ro} = ${ds}` : `${Ro} − ${Rp} = ${ds}`;
  const moreLess = short ? 'less' : 'more';
  const card = { label: '1 hundred', units: R.ONE, value: e, text: `1 hundred = ${withUnit(e, RUPEES)}`, scale: 'gap' };
  if (T === 1) {
    solve.push({
      say: `Each hundred at ${Ro} per cent earns ${ds} rupees ${moreLess} a year than at ${Rp} per cent.`,
      note: { text: short ? `${Rp} − ${Ro}` : `${Ro} − ${Rp}` },
      card, ledger: diffLine,
    });
  } else {
    solve.push({
      say: `Each hundred at ${Ro} per cent earns ${ds} rupees ${moreLess} a year than at ${Rp} per cent.`,
      note: { text: short ? `${Rp} − ${Ro}` : `${Ro} − ${Rp}` },
      card: { label: '1 hundred, 1 year', units: R.q(1, T), value: d, text: `1 hundred, 1 year = ${withUnit(d, RUPEES)}`, scale: 'gap' },
      ledger: diffLine,
    });
    solve.push({
      say: `Over ${yearsPhrase(T)}, that is ${ds} times ${T}: ${es} rupees ${moreLess} for each hundred.`,
      note: { text: `${ds} × ${T}`, from: ['card'] },
      card, ledger: `${ds} × ${T} = ${es}`,
    });
  }
  const counted = bars[2].parts.filter((x) => x.gap === undefined).map((x) => x.id);
  const fills = h.n <= MAX_DRAWN ? fill(sc, counted) : null;
  solve.push({
    say: `Every hundred at ${Ro} per cent makes up ${es} rupees of the gap. Cut the gap into pieces of ${es}.`,
    show: ['G'], cut: ['G'], write: [gW, ...(fills ?? [])],
  });
  solve.push({
    say: `How many pieces? ${Gs} divided by ${es} is ${hs}. So ${hs} hundreds are at ${Ro} per cent.`,
    note: { text: `${Gs} ÷ ${es}`, from: ['brace:g', 'card'] },
    chip: { id: 'k', value: h, text: chipText(PART_HUNDREDS, h), ...(h.n <= MAX_DRAWN ? { count: counted } : {}) },
    ledger: `${Gs} ÷ ${es} = ${hs}`,
    ring: 'chip:k',
    ask: turn(p.id, 'How many hundreds?', [`${Gs} ÷ ${es}`, `${Gs} × ${es}`],
      `Each hundred at ${Ro} per cent makes up ${es} rupees of the gap, so we share ${Gs} into ${es}s.`),
  });
  const check: BarFrame = { say: `Check: ${hs} pieces of ${es} make ${Gs}, the gap. It works.`, ledger: `${hs} × ${es} = ${Gs}`, tick: true };
  sc.lines = [{ kind: 'solve', frames: solve }, { kind: 'check', frames: [check] }];
  return sc;
}

function yearsPhrase(T: number): string {
  return T === 1 ? '1 year' : `${T} years`;
}
