/**
 * Simple interest on the year strip (design/living-maths/boards/money.md, part B): the
 * deposit drawn as hundreds that each earn ₹R a year (an earn tag over each), and the interest
 * drawn as equal year blocks on a scale of its own. Three single-account shapes (find the time,
 * the rate, the deposit) and the two-account shapes (total, difference, the same rate for a
 * second deposit). Every value is worked out here in exact fractions; a builder returns null
 * when a value would not be tidy money or the deposit is not a whole number of hundreds.
 * barProblems then checks the whole scene, facts included. Nothing here calls a model.
 */

import * as R from '../build/rational';
import type { Q } from '../build/rational';
import { num, withUnit } from './arith';
import { RUPEES, MAX_DRAWN, braceWrite, fill, run, said, turn, unknown, type Base } from './recipes';
import type { BarChip, BarDef, BarFrame, BarScene, BarScale, BraceDef, InterestFact } from './types';

const HUNDREDS: BarChip = { id: 'h', prefix: '', suffix: ' hundreds' };
const YEARS: BarChip = { id: 'n', prefix: '', suffix: ' years' };
const RATE: BarChip = { id: 'r', prefix: '', suffix: '%' };

/** The largest number of years drawn one block each (more are drawn short and not counted one by one). */
const MAX_YEARS = 24;

export function yearsWord(n: number): string {
  return `${n} ${n === 1 ? 'year' : 'years'}`;
}

export function chipText(c: BarChip, v: Q): string {
  return c.prefix + (num(v) as string) + c.suffix;
}

/** The numbers of one account, all exact, or null when any is untidy. */
export interface Account {
  P: Q;
  R: Q;
  T: number;
  I: Q;
  H: number;
  Y: Q;
}

export function account(P: Q, rate: Q, T: number): Account | null {
  if (R.sign(P) <= 0 || R.sign(rate) <= 0 || !Number.isInteger(T) || T < 1 || T > MAX_YEARS) return null;
  const Hq = R.div(P, R.q(100));
  if (Hq.d !== 1 || Hq.n < 1) return null; // the deposit must be a whole number of hundreds
  const Y = R.mul(Hq, rate);
  const I = R.mul(Y, R.q(T));
  if ([P, rate, Y, I].some((v) => num(v) === null)) return null;
  // Every value is tidy money: paise at most.
  return { P, R: rate, T, I, H: Hq.n, Y };
}

export function strings(a: Account) {
  return { P: num(a.P) as string, Rt: num(a.R) as string, Y: num(a.Y) as string, I: num(a.I) as string, H: String(a.H) };
}

interface SceneParts {
  scales: BarScale[];
  bars: BarDef[];
  braces: BraceDef[];
}

/** The deposit (hundreds, tagged) above, the year blocks below, each on its own scale. */
function picture(a: Account, depName: string, stripName: string): SceneParts {
  const tag = withUnit(a.R, RUPEES) as string;
  return {
    scales: [{ id: 'dep', perUnit: R.q(100) }, { id: 'yr', perUnit: a.Y }],
    bars: [
      { id: 'D', name: depName, scale: 'dep', parts: run('h', a.H, R.ONE), tags: { value: a.R, text: '+' + tag } },
      { id: 'Y', name: stripName, scale: 'yr', parts: run('y', a.T, R.ONE) },
    ],
    braces: [],
  };
}

function base(p: Base, title: string, sp: SceneParts, chips: BarChip[], answer: { brace: string; value: Q }, fact: InterestFact): BarScene {
  const braces: BraceDef[] = [
    { id: 'dep', bar: 'D', parts: sp.bars[0].parts.map((x) => x.id), place: 'below' },
    { id: 'int', bar: 'Y', parts: sp.bars[1].parts.map((x) => x.id), place: 'below' },
  ];
  return {
    board: 'bar', id: p.id, title, unit: RUPEES, perUnit: R.q(100), bars: sp.bars, braces, givens: p.givens, answer, lines: [],
    large: true, scales: sp.scales, chips, facts: { interest: [fact] },
  };
}

/** The year blocks with their values, when they fit (from the card). */
function yearFills(sc: BarScene): BarFrame['write'] {
  const ids = sc.bars[1].parts.filter((x) => x.gap === undefined).map((x) => x.id);
  return fill(sc, ids) ?? [];
}

export function checkFrame(a: Account): BarFrame {
  const s = strings(a);
  return {
    say: `Check with the rule: ${s.P} times ${s.Rt} times ${a.T}, divided by 100, is ${s.I}. It matches.`,
    ledger: `${s.P} × ${s.Rt} × ${a.T} ÷ 100 = ${s.I}`,
    tick: true,
  };
}

/** The interest first: given, or the amount take away the deposit. */
function interestFrame(a: Account, amount: Q | undefined): BarFrame | null {
  const s = strings(a);
  if (amount === undefined) {
    return { say: `The interest is ${s.I} rupees. It comes the same every year.`, show: ['Y'], write: [braceWrite('int', a.I, RUPEES) as NonNullable<ReturnType<typeof braceWrite>>] };
  }
  const A = num(amount);
  if (A === null || !R.eq(amount, R.add(a.P, a.I))) return null;
  const w = braceWrite('int', a.I, RUPEES);
  if (!w) return null;
  return {
    say: `The amount is the deposit with the interest on top. ${A} take away ${s.P} is ${s.I} rupees of interest.`,
    show: ['Y'],
    note: { text: `${A} − ${s.P}`, from: ['brace:dep'] },
    write: [w],
    ledger: `${A} − ${s.P} = ${s.I}`,
  };
}

// ── Find the time ────────────────────────────────────────────────────────────

export interface InterestTimeParams extends Base {
  principal: Q;
  rate: Q;
  years: number;
  /** Given in the question instead of the interest: the amount at the end. */
  amount?: Q;
}

export function buildInterestTime(p: InterestTimeParams): BarScene | null {
  const a = account(p.principal, p.rate, p.years);
  if (!a) return null;
  const s = strings(a);
  const sp = picture(a, 'Deposit', 'Interest');
  const sc = base(p, `${s.P} at ${s.Rt}% earns ${s.I}: how many years?`, sp, [HUNDREDS, YEARS],
    { brace: 'chip:n', value: R.q(a.T) },
    { deposit: a.P, rate: a.R, years: a.T, interest: a.I, ...(p.amount ? { amount: p.amount } : {}), hundreds: 'D', strip: 'Y' });
  const depW = braceWrite('dep', a.P, RUPEES);
  const intF = interestFrame(a, p.amount);
  if (!depW || !intF) return null;
  const counted = sc.bars[1].parts.filter((x) => x.gap === undefined).map((x) => x.id);
  const countAll = a.T <= MAX_DRAWN;
  const list = Array.from({ length: a.T }, (_, i) => i + 1).join(', ');
  const solve: BarFrame[] = [
    { say: `${s.P} rupees go in the bank at ${s.Rt} per cent a year.`, show: ['D'], write: [depW] },
    intF,
    {
      say: `${s.P} rupees is ${s.H} hundreds. Each hundred earns ${s.Rt} rupees a year.`,
      cut: ['D'], tags: ['D'],
      note: { text: `${s.P} ÷ 100`, from: ['brace:dep'] },
      chip: { id: 'h', value: R.q(a.H), text: chipText(HUNDREDS, R.q(a.H)) },
      ledger: `${s.P} ÷ 100 = ${s.H}`,
    },
    {
      say: `So one year brings ${s.H} times ${s.Rt}: ${s.Y} rupees.`,
      note: { text: `${s.H} × ${s.Rt}`, from: ['chip:h'] },
      card: { label: '1 year', units: R.ONE, value: a.Y, text: `1 year = ${withUnit(a.Y, RUPEES)}`, scale: 'yr' },
      ledger: `${s.H} × ${s.Rt} = ${s.Y}`,
      ask: turn(p.id, 'What does 1 year earn?', [`${s.H} × ${s.Rt}`, `${s.H} + ${s.Rt}`],
        `Each of the ${s.H} hundreds earns ${s.Rt} rupees, so one year brings ${s.H} times ${s.Rt}.`),
    },
  ];
  const fills = yearFills(sc);
  solve.push({ say: `Cut the interest into years of ${s.Y} rupees.`, cut: a.T > 1 ? ['Y'] : undefined, ...(fills && fills.length ? { write: fills } : {}) });
  solve.push({
    say: countAll
      ? `How many years of ${s.Y} make ${s.I}? Count them: ${list}. That is ${yearsWord(a.T)}.`
      : `How many years of ${s.Y} make ${s.I}? ${s.I} shared into ${s.Y}s is ${a.T}. That is ${yearsWord(a.T)}.`,
    note: { text: `${s.I} ÷ ${s.Y}`, from: ['brace:int', 'card'] },
    chip: { id: 'n', value: R.q(a.T), text: chipText(YEARS, R.q(a.T)), ...(countAll ? { count: counted } : {}) },
    ledger: `${s.I} ÷ ${s.Y} = ${a.T}`,
    ring: 'chip:n',
  });
  if (!solve[solve.length - 2].cut) delete solve[solve.length - 2].cut;
  sc.lines = [{ kind: 'solve', frames: solve }, { kind: 'check', frames: [checkFrame(a)] }];
  return sc;
}

// ── Find the rate ────────────────────────────────────────────────────────────

export interface InterestRateParams extends Base {
  principal: Q;
  years: number;
  /** One of these two is given. */
  interest?: Q;
  amount?: Q;
  /**
   * Number round three (number-round3.md): with `interest`, the story gives it as two parts
   * (spent and left), put together first. Left out, the scene is exactly as before.
   */
  interestParts?: [Q, Q];
}

export function buildInterestRate(p: InterestRateParams): BarScene | null {
  const I = p.interest ?? (p.amount ? R.sub(p.amount, p.principal) : null);
  if (!I || R.sign(I) <= 0) return null;
  const Hq = R.div(p.principal, R.q(100));
  if (Hq.d !== 1) return null;
  const rate = R.div(R.div(I, R.q(p.years)), Hq);
  const a = account(p.principal, rate, p.years);
  if (!a || !R.eq(a.I, I)) return null;
  const s = strings(a);
  const sp = picture(a, 'Deposit', 'Interest');
  const sc = base(p, `${s.P} earns ${s.I} in ${yearsWord(a.T)}: what rate?`, sp, [HUNDREDS, RATE],
    { brace: 'chip:r', value: a.R },
    { deposit: a.P, rate: a.R, years: a.T, interest: a.I, ...(p.amount ? { amount: p.amount } : {}), hundreds: 'D', strip: 'Y', ...(p.interestParts ? { parts: p.interestParts } : {}) });
  const depW = braceWrite('dep', a.P, RUPEES);
  let intF = interestFrame(a, p.amount);
  if (p.interestParts) {
    const [x, y] = p.interestParts;
    const w = braceWrite('int', a.I, RUPEES);
    if (p.amount || !w || num(x) === null || num(y) === null) return null;
    intF = {
      say: `Some of the interest was spent and some was left: ${num(x)} and ${num(y)} make ${s.I} rupees of interest.`,
      show: ['Y'],
      note: { text: `${num(x)} + ${num(y)}` },
      write: [w],
      ledger: `${num(x)} + ${num(y)} = ${s.I}`,
    };
  }
  if (!depW || !intF) return null;
  const story = p.amount
    ? `${s.P} rupees grows to ${num(p.amount)} rupees in ${yearsWord(a.T)}.`
    : p.interestParts
      ? `${s.P} rupees stays in the bank for ${yearsWord(a.T)}.`
      : `${s.P} rupees earns ${s.I} rupees of interest in ${yearsWord(a.T)}.`;
  const solve: BarFrame[] = [
    { say: story, show: ['D'], write: [depW] },
    intF,
  ];
  if (a.T > 1) solve.push({ say: `The interest comes the same every year: ${yearsWord(a.T)}, all equal.`, cut: ['Y'] });
  solve.push({
    say: a.T > 1 ? `${s.I} shared over ${a.T} years is ${s.Y} rupees a year.` : `That is ${s.Y} rupees in one year.`,
    ...(a.T > 1 ? { note: { text: `${s.I} ÷ ${a.T}`, from: ['brace:int'] }, ledger: `${s.I} ÷ ${a.T} = ${s.Y}` } : {}),
    card: { label: '1 year', units: R.ONE, value: a.Y, text: `1 year = ${withUnit(a.Y, RUPEES)}`, scale: 'yr', ...(a.T > 1 ? {} : { from: ['brace:int'] }) },
  });
  const fills = yearFills(sc);
  if (fills && fills.length) solve.push({ say: `Every year earns ${s.Y} rupees.`, write: fills });
  solve.push({
    say: `${s.P} rupees is ${s.H} hundreds.`,
    cut: a.H > 1 ? ['D'] : undefined,
    note: { text: `${s.P} ÷ 100`, from: ['brace:dep'] },
    chip: { id: 'h', value: R.q(a.H), text: chipText(HUNDREDS, R.q(a.H)) },
    ledger: `${s.P} ÷ 100 = ${s.H}`,
  });
  if (!solve[solve.length - 1].cut) delete solve[solve.length - 1].cut;
  solve.push({
    say: `${s.H} hundreds share ${s.Y} rupees a year, so each hundred gets ${s.Rt}. Each 100 rupees earns ${s.Rt} rupees a year: the rate is ${s.Rt} per cent a year.`,
    tags: ['D'],
    note: { text: `${s.Y} ÷ ${s.H}`, from: ['card', 'chip:h'] },
    chip: { id: 'r', value: a.R, text: chipText(RATE, a.R) },
    ledger: `${s.Y} ÷ ${s.H} = ${s.Rt}`,
    ring: 'chip:r',
    ask: turn(p.id, 'What does each hundred earn in a year?', [`${s.Y} ÷ ${s.H}`, `${s.Y} × ${s.H}`],
      `The ${s.Y} rupees of one year are shared out over all ${s.H} hundreds, so we divide: ${s.Y} ÷ ${s.H}.`),
  });
  sc.lines = [{ kind: 'solve', frames: solve }, { kind: 'check', frames: [checkFrame(a)] }];
  return sc;
}

// ── Find the deposit ─────────────────────────────────────────────────────────

export interface InterestPrincipalParams extends Base {
  rate: Q;
  years: number;
  interest: Q;
}

export function buildInterestPrincipal(p: InterestPrincipalParams): BarScene | null {
  const Y = R.div(p.interest, R.q(p.years));
  const Hq = R.div(Y, p.rate);
  if (Hq.d !== 1) return null;
  const a = account(R.mul(Hq, R.q(100)), p.rate, p.years);
  if (!a || !R.eq(a.I, p.interest)) return null;
  const s = strings(a);
  const sp = picture(a, 'Deposit', 'Interest');
  const sc = base(p, `${s.I} interest in ${yearsWord(a.T)} at ${s.Rt}%: the deposit`, sp, [HUNDREDS],
    { brace: 'dep', value: a.P },
    { deposit: a.P, rate: a.R, years: a.T, interest: a.I, hundreds: 'D', strip: 'Y' });
  const depW = braceWrite('dep', a.P, RUPEES);
  const intW = braceWrite('int', a.I, RUPEES);
  if (!depW || !intW) return null;
  const solve: BarFrame[] = [
    {
      say: `The bank pays ${s.Rt} per cent a year. After ${yearsWord(a.T)} the interest is ${s.I} rupees.`,
      show: ['Y'], write: [intW],
    },
  ];
  if (a.T > 1) solve.push({ say: `The interest comes the same every year: ${yearsWord(a.T)}, all equal.`, cut: ['Y'] });
  solve.push({
    say: a.T > 1 ? `${s.I} shared over ${a.T} years is ${s.Y} rupees a year.` : `That is ${s.Y} rupees in one year.`,
    ...(a.T > 1 ? { note: { text: `${s.I} ÷ ${a.T}`, from: ['brace:int'] }, ledger: `${s.I} ÷ ${a.T} = ${s.Y}` } : {}),
    card: { label: '1 year', units: R.ONE, value: a.Y, text: `1 year = ${withUnit(a.Y, RUPEES)}`, scale: 'yr', ...(a.T > 1 ? {} : { from: ['brace:int'] }) },
  });
  const fills = yearFills(sc);
  if (fills && fills.length) solve.push({ say: `Every year earns ${s.Y} rupees.`, write: fills });
  solve.push({ say: `${s.Rt} per cent means each 100 rupees earns ${s.Rt} rupees a year. How many hundreds were put in?`, show: ['D'], write: [unknown('dep')] });
  solve.push({
    say: `Each hundred earns ${s.Rt} rupees, so ${s.Y} rupees a year needs ${s.H} hundreds.`,
    cut: a.H > 1 ? ['D'] : undefined, tags: ['D'],
    note: { text: `${s.Y} ÷ ${s.Rt}`, from: ['card'] },
    chip: { id: 'h', value: R.q(a.H), text: chipText(HUNDREDS, R.q(a.H)) },
    ledger: `${s.Y} ÷ ${s.Rt} = ${s.H}`,
    ask: turn(p.id, 'How many hundreds earn that much?', [`${s.Y} ÷ ${s.Rt}`, `${s.Y} × ${s.Rt}`],
      `Each hundred brings ${s.Rt} rupees a year. We need enough hundreds to make ${s.Y}, so we divide: ${s.Y} ÷ ${s.Rt}.`),
  });
  if (!solve[solve.length - 1].cut) delete solve[solve.length - 1].cut;
  solve.push({
    say: `${s.H} hundreds is ${s.P} rupees. That is the deposit.`,
    note: { text: `${s.H} × 100`, from: ['chip:h'] },
    write: [depW],
    ledger: `${s.H} × 100 = ${s.P}`,
    ring: 'dep',
  });
  sc.lines = [{ kind: 'solve', frames: solve }, { kind: 'check', frames: [checkFrame(a)] }];
  return sc;
}

// ── Two accounts: total or how much more ─────────────────────────────────────

export interface InterestTwoParams extends Base {
  /** In the story's order: each account's name ("Bank A"), deposit and rate. */
  accounts: [{ name: string; principal: Q; rate: Q }, { name: string; principal: Q; rate: Q }];
  years: number;
  /** Both interests together, or how much more the first earns. */
  sym: '+' | '−';
  /**
   * Round three of the number chapters (design/living-maths/boards/number-round3.md): after the
   * interest together, the deposits together, then everything that comes back (the amount),
   * ringed. Only with '+'. Left out, the scene is exactly as before.
   */
  withDeposits?: boolean;
  /** With withDeposits: the deposits are put together before the interest, as the lesson does. */
  depositsFirst?: boolean;
}

/**
 * Each account's interest on its own strip of equal years, on a scale of its own (the rule
 * between them: they are never added as lengths), then the two put together in a chip.
 */
export function buildInterestTwo(p: InterestTwoParams): BarScene | null {
  const accs = p.accounts.map((x) => account(x.principal, x.rate, p.years));
  if (accs.some((a) => !a)) return null;
  const [a, b] = accs as [Account, Account];
  const total = p.sym === '+' ? R.add(a.I, b.I) : R.sub(a.I, b.I);
  if (R.sign(total) <= 0 || num(total) === null) return null;
  const ids = ['A', 'B'] as const;
  const braceIds = ['ia', 'ib'] as const;
  const scales: BarScale[] = [{ id: 'a', perUnit: a.Y }, { id: 'b', perUnit: b.Y }];
  const bars: BarDef[] = [
    { id: 'A', name: p.accounts[0].name, scale: 'a', parts: run('a', a.T, R.ONE) },
    { id: 'B', name: p.accounts[1].name, scale: 'b', parts: run('b', b.T, R.ONE) },
  ];
  const braces: BraceDef[] = bars.map((bar, i) => ({ id: braceIds[i], bar: bar.id, parts: bar.parts.map((x) => x.id), place: 'below' as const }));
  if (p.withDeposits && p.sym !== '+') return null;
  const TOTAL: BarChip = { id: 't', prefix: '₹', suffix: p.sym === '+' ? (p.withDeposits ? ' earned' : ' in all') : ' more' };
  const AMOUNT: BarChip = { id: 'm', prefix: '₹', suffix: ' back' };
  const sc: BarScene = {
    board: 'bar', id: p.id,
    title: p.sym === '+' ? `Interest from two accounts in ${yearsWord(a.T)}, together` : `How much more one account earns in ${yearsWord(a.T)}`,
    unit: RUPEES, perUnit: a.Y, bars, braces, givens: p.givens, answer: { brace: 'chip:t', value: total }, lines: [],
    large: true, scales, chips: p.withDeposits ? [TOTAL, AMOUNT] : [TOTAL],
    facts: {
      interest: [
        { deposit: a.P, rate: a.R, years: a.T, interest: a.I, strip: 'A' },
        { deposit: b.P, rate: b.R, years: b.T, interest: b.I, strip: 'B' },
      ],
      combine: { chip: 't', sym: p.sym, ...(p.withDeposits ? { deposits: R.add(a.P, b.P), amount: 'm' } : {}) },
    },
  };
  if (p.withDeposits) {
    sc.title = `Two accounts after ${yearsWord(a.T)}: everything that comes back`;
    sc.answer = { brace: 'chip:m', value: R.add(R.add(a.P, b.P), total) };
  }
  const solve: BarFrame[] = [];
  [a, b].forEach((acc, i) => {
    const s = strings(acc);
    const name = p.accounts[i].name;
    const first = i === 0 ? `${name} first: ${s.P} rupees at ${s.Rt} per cent.` : `Now ${name}: ${s.P} rupees at ${s.Rt} per cent.`;
    solve.push({
      say: `${first} ${s.P} rupees is ${s.H} hundreds, so one year brings ${s.H} times ${s.Rt}: ${s.Y} rupees.`,
      show: [ids[i]], write: [unknown(braceIds[i])],
      note: { text: `${s.H} × ${s.Rt}` },
      card: { label: `${name}, 1 year`, units: R.ONE, value: acc.Y, text: `${name}, 1 year = ${withUnit(acc.Y, RUPEES)}`, scale: scales[i].id },
      ledger: `${s.H} × ${s.Rt} = ${s.Y}`,
    });
    const ids2 = sc.bars[i].parts.filter((x) => x.gap === undefined).map((x) => x.id);
    const fills = fill(sc, ids2) ?? [];
    if (acc.T > 1) solve.push({ say: `The interest comes the same every year: ${s.Y} rupees each year.`, cut: [ids[i]], ...(fills.length ? { write: fills } : {}) });
    const w = braceWrite(braceIds[i], acc.I, RUPEES);
    if (!w) return;
    solve.push({
      say: acc.T > 1 ? `${yearsWord(acc.T)} of ${s.Y} rupees: ${s.I} rupees from ${name}.` : `${s.Y} rupees from ${name} in the year.`,
      ...(acc.T > 1 ? { note: { text: `${s.Y} × ${acc.T}`, from: ['card'] }, ledger: `${s.Y} × ${acc.T} = ${s.I}` } : {}),
      write: [w],
    });
  });
  if (solve.filter((f) => f.write?.some((w) => w.at === 'brace:ia' || w.at === 'brace:ib') && f.write.some((w) => w.value)).length !== 2) return null;
  const sa = strings(a);
  const sb = strings(b);
  const tt = num(total) as string;
  solve.push({
    say: p.sym === '+'
      ? `Put the two together: ${sa.I} and ${sb.I} make ${tt} rupees of interest.`
      : `${p.accounts[0].name} earns ${sa.I} and ${p.accounts[1].name} earns ${sb.I}. ${sa.I} take away ${sb.I} is ${tt} rupees more.`,
    note: { text: `${sa.I} ${p.sym} ${sb.I}`, from: ['brace:ia', 'brace:ib'] },
    chip: { id: 't', value: total, text: chipText(TOTAL, total) },
    ledger: `${sa.I} ${p.sym} ${sb.I} = ${tt}`,
    ring: 'chip:t',
  });
  if (p.withDeposits) {
    // Everything comes out: the deposits come back with the interest.
    delete solve[solve.length - 1].ring;
    const dep = R.add(a.P, b.P);
    const all = R.add(dep, total);
    const dt = num(dep);
    const at = num(all);
    if (dt === null || at === null) return null;
    const depFrame: BarFrame = {
      say: `All the money comes out of both banks, so the deposits come back too: ${sa.P} and ${sb.P} make ${dt} rupees.`,
      note: { text: `${sa.P} + ${sb.P}` },
      chip: { id: 'm', value: dep, text: chipText(AMOUNT, dep) },
      ledger: `${sa.P} + ${sb.P} = ${dt}`,
    };
    if (p.depositsFirst) solve.splice(solve.length - 1, 0, depFrame);
    else solve.push(depFrame);
    solve.push({
      say: `The deposits and the interest together: ${dt} and ${tt} make ${at} rupees. That is everything that comes back.`,
      note: { text: `${dt} + ${tt}`, from: ['chip:m', 'chip:t'] },
      chip: { id: 'm', value: all, text: chipText(AMOUNT, all) },
      ledger: `${dt} + ${tt} = ${at}`,
      ring: 'chip:m',
    });
  }
  const firstCheck = checkFrame(a);
  delete firstCheck.tick;
  sc.lines = [{ kind: 'solve', frames: solve }, { kind: 'check', frames: [firstCheck, checkFrame(b)] }];
  return sc;
}

export const INTEREST_CHIPS = { HUNDREDS, YEARS, RATE };
export { said };
