/**
 * Bar-board scenes for Grade 4 lessons (design/living-maths/G4-PLAN.md, section 3, agent D).
 * Grade 4 lessons work in plain sums, in their own order, so these builders follow them:
 *   averageRun   the average of a list, or the one missing number, when the lesson adds the
 *                numbers one after another (a running total, shown on a "so far" chip);
 *   times        one age a number of times another ("3 times as old", "one-third as old"):
 *                one part and k parts, from the two ages added up or from one age;
 *   groups       equal groups on one bar: how many in all ("2 dozen"), how many groups
 *                ("36 is how many dozen?"), half a group ("half a dozen").
 * Every value is exact; a builder returns null when a value is not a whole number or a part would
 * be too thin. barProblems then checks the whole scene. Nothing here calls a model.
 */

import * as R from '../build/rational';
import type { Q } from '../build/rational';
import { num } from './arith';
import { LONG_NAME_PX, NAME_W, textPx } from './board';
import { COUNT, MAX_DRAWN, braceWrite, card, turn, unknown, type Base } from './recipes';
import type { BarChip, BarDef, BarFrame, BarScene, BarUnit, BraceDef } from './types';

function n(v: Q): string {
  return num(v) as string;
}

function partWrite(id: string, v: Q) {
  return { at: 'part:' + id, value: v, text: n(v) };
}

function whole(v: Q): boolean {
  return v.d === 1 && v.n >= 0;
}

/** A name the large type can draw whole (board.ts nameFits, checked again by barProblems). */
function fitsName(x: string): boolean {
  return x.length >= 1 && (x.length <= 8 || textPx(x, LONG_NAME_PX) <= NAME_W - 4);
}

/** "44, 26 and 51". */
function listSaid(xs: string[]): string {
  return xs.length <= 1 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`;
}

// ── Averages, with the lesson's running total ────────────────────────────────

export interface AverageRunParams extends Base {
  /** The numbers known, in the story's order. */
  items: Q[];
  /** How many numbers there are in all (the items, or the items and one missing). */
  count: number;
  mean: Q;
  /**
   * The lesson's sums, in order: the first adds the first few numbers, each later one adds the
   * next numbers to the total so far. The last total is all the known numbers.
   */
  steps: Array<{ terms: Q[]; total: Q }>;
  ask: 'mean' | 'missing';
}

const RUN: BarChip = { id: 'run', prefix: 'So far ', suffix: '' };

/** The steps really are a running total over the items, in order, ending on their sum. */
function runningTotal(items: Q[], steps: AverageRunParams['steps']): boolean {
  let at = 0;
  let total: Q | null = null;
  for (const s of steps) {
    const terms = s.terms.slice();
    if (total !== null) {
      if (!terms[0] || !R.eq(terms[0], total)) return false;
      terms.shift();
    }
    if (terms.length < (total === null ? 2 : 1)) return false;
    for (const t of terms) {
      if (!items[at] || !R.eq(items[at], t)) return false;
      at++;
    }
    const sum = s.terms.reduce((a, b) => R.add(a, b), R.ZERO);
    if (!R.eq(sum, s.total)) return false;
    total = s.total;
  }
  return at === items.length && total !== null;
}

export function buildAverageRun(p: AverageRunParams): BarScene | null {
  const total = R.mul(p.mean, R.q(p.count));
  const known = p.items.reduce((s, x) => R.add(s, x), R.ZERO);
  const missing = R.sub(total, known);
  if (p.count < 2 || p.count > MAX_DRAWN || ![total, ...p.items].every(whole) || p.items.some((x) => R.sign(x) <= 0)) return null;
  if (p.ask === 'mean' && (p.items.length !== p.count || !R.eq(known, total))) return null;
  if (p.ask === 'missing' && (p.items.length !== p.count - 1 || R.sign(missing) <= 0 || !whole(missing))) return null;
  if (p.steps.length === 0 || p.steps.length > 6 || !runningTotal(p.items, p.steps)) return null;
  const itemParts = p.items.map((x, i) => ({ id: 'i' + i, units: x }));
  const allItems = [...itemParts, ...(p.ask === 'missing' ? [{ id: 'miss', units: missing }] : [])];
  const levelParts = Array.from({ length: p.count }, (_, i) => ({ id: 'l' + i, units: p.mean }));
  const bars: BarDef[] = [
    { id: 'L', name: 'Level', parts: levelParts },
    { id: 'N', name: 'Numbers', parts: allItems },
  ];
  const braces: BraceDef[] = [
    { id: 'tot', bar: 'L', parts: levelParts.map((x) => x.id), place: 'above' },
    { id: 'sum', bar: 'N', parts: itemParts.map((x) => x.id), place: p.ask === 'missing' ? 'below2' : 'below' },
  ];
  if (p.ask === 'missing') braces.push({ id: 'miss', bar: 'N', parts: ['miss'], place: 'below' });
  else braces.push({ id: 'avg', bar: 'L', parts: ['l0'], place: 'below' });
  const answer = p.ask === 'mean' ? { brace: 'avg', value: p.mean } : { brace: 'miss', value: missing };
  const chain = p.steps.length > 1;
  const sc: BarScene = {
    board: 'bar', id: p.id, title: p.ask === 'mean' ? `The average of ${p.count} numbers` : 'The missing number from an average',
    unit: COUNT, perUnit: R.ONE, bars, braces, givens: p.givens, answer, lines: [], large: true,
    ...(chain ? { chips: [RUN] } : {}),
    facts: { average: { level: 'L', items: 'N', count: p.count, mean: p.mean } },
  };
  const tots = n(total);
  const ms = n(p.mean);
  const cnt = String(p.count);
  const ks = n(known);
  const sumW = braceWrite('sum', known, COUNT);
  const totW = braceWrite('tot', total, COUNT);
  if (!sumW || !totW) return null;
  // One move per sum the lesson writes; the running total so far sits on the chip.
  const sumFrames: BarFrame[] = p.steps.map((s, i) => {
    const text = s.terms.map(n).join(' + ');
    const last = i === p.steps.length - 1;
    const f: BarFrame = {
      say: last && chain
        ? `${s.terms.map(n).join(' and ')} make ${n(s.total)}. All the numbers we know add up to ${ks}.`
        : `${s.terms.map(n).join(' and ')} make ${n(s.total)}.`,
      note: { text }, ledger: `${text} = ${n(s.total)}`,
    };
    if (chain) f.chip = { id: RUN.id, value: s.total, text: RUN.prefix + n(s.total) + RUN.suffix };
    if (last) f.write = [sumW];
    return f;
  });
  const solve: BarFrame[] = [];
  if (p.ask === 'mean') {
    solve.push({
      say: `Lay the ${cnt} numbers end to end: ${listSaid(p.items.map(n))}.`,
      show: ['N'], cut: ['N'], write: p.items.map((x, i) => partWrite('i' + i, x)),
    });
    solve.push(...sumFrames);
    solve.push({ say: `Now level them out: a tape just as long, cut into ${cnt} equal parts.`, show: ['L'], cut: ['L'], write: [totW] });
    const w = braceWrite('avg', p.mean, COUNT);
    if (!w) return null;
    solve.push({
      say: `${tots} shared by ${cnt} is ${ms}. Each part is ${ms}: that is the average.`,
      note: { text: `${tots} ÷ ${cnt}`, from: ['brace:tot'] },
      write: [w, ...levelParts.slice(1).map((x) => partWrite(x.id, p.mean))], ledger: `${tots} ÷ ${cnt} = ${ms}`, ring: 'avg',
      ask: turn(p.id, `How do we level ${tots} into ${cnt} equal parts?`, [`${tots} ÷ ${cnt}`, `${tots} × ${cnt}`],
        `Levelling out shares the total equally, so we divide ${tots} by ${cnt}.`),
    });
    const check: BarFrame = { say: `Check: ${cnt} parts of ${ms} make ${tots}. It works.`, ledger: `${cnt} × ${ms} = ${tots}`, tick: true };
    sc.lines = [{ kind: 'solve', frames: solve }, { kind: 'check', frames: [check] }];
    return sc;
  }
  const missW = braceWrite('miss', missing, COUNT);
  if (!missW) return null;
  solve.push({
    say: `${cnt} numbers with an average of ${ms}. Levelled out, each one would be ${ms}.`,
    show: ['L'], cut: ['L'], write: levelParts.map((x) => partWrite(x.id, p.mean)),
  });
  solve.push({
    say: `${cnt} times ${ms} is ${tots}: all ${cnt} add up to ${tots}.`,
    note: { text: `${cnt} × ${ms}` }, write: [totW], ledger: `${cnt} × ${ms} = ${tots}`,
    ask: turn(p.id, `So what do all ${cnt} add up to?`, [`${cnt} × ${ms}`, `${cnt} + ${ms}`], `${cnt} parts of ${ms} make ${cnt} times ${ms}.`),
  });
  solve.push({
    say: `Now lay the numbers we know end to end, under it: ${listSaid(p.items.map(n))}.`,
    show: ['N'], cut: ['N'], write: [...p.items.map((x, i) => partWrite('i' + i, x)), unknown('miss')],
  });
  solve.push(...sumFrames);
  solve.push({
    say: `${tots} take away ${ks} is ${n(missing)}. The missing number is ${n(missing)}.`,
    note: { text: `${tots} − ${ks}`, from: ['brace:tot', 'brace:sum'] }, write: [missW], ledger: `${tots} − ${ks} = ${n(missing)}`, ring: 'miss',
  });
  const check: BarFrame = { say: `Check: ${tots} shared by ${cnt} is ${ms}. It works.`, ledger: `${tots} ÷ ${cnt} = ${ms}`, tick: true };
  sc.lines = [{ kind: 'solve', frames: solve }, { kind: 'check', frames: [check] }];
  return sc;
}

// ── The missing part of a table's total (round 43) ───────────────────────────

export interface MissingPartParams extends Base {
  /** The bar's name: what is counted ("Children", "Glasses"). */
  name: string;
  /** The known parts, in the table's order, with their names as the table writes them ("Mon"). */
  items: Array<{ name: string; value: Q }>;
  /** The missing part's name ("Fri", "Kabaddi"). */
  missing: string;
  total: Q;
  /** The lesson's running total over the known parts, as in averageRun. */
  steps: Array<{ terms: Q[]; total: Q }>;
}

/**
 * A total and all its parts but one ("Total 139. Mon 41, Tue 29, Wed 25, Thu 24, Fri ?"): the
 * parts laid end to end under the total, the known ones added in the lesson's own running sums,
 * and the missing part is the total take away what we know.
 */
export function buildMissingPart(p: MissingPartParams): BarScene | null {
  const values = p.items.map((x) => x.value);
  const known = values.reduce((s, x) => R.add(s, x), R.ZERO);
  const missing = R.sub(p.total, known);
  if (p.items.length < 2 || p.items.length + 1 > MAX_DRAWN || !fitsName(p.name)) return null;
  if (![p.total, ...values, missing].every(whole) || [...values, missing].some((x) => R.sign(x) <= 0)) return null;
  if (p.steps.length === 0 || p.steps.length > 6 || !runningTotal(values, p.steps)) return null;
  const itemParts = values.map((x, i) => ({ id: 'i' + i, units: x }));
  const parts = [...itemParts, { id: 'miss', units: missing }];
  const bars: BarDef[] = [{ id: 'N', name: p.name, parts }];
  const braces: BraceDef[] = [
    { id: 'tot', bar: 'N', parts: parts.map((x) => x.id), place: 'above' },
    { id: 'sum', bar: 'N', parts: itemParts.map((x) => x.id), place: 'below2' },
    { id: 'miss', bar: 'N', parts: ['miss'], place: 'below' },
  ];
  const chain = p.steps.length > 1;
  const sc: BarScene = {
    board: 'bar', id: p.id, title: 'The missing part of a total',
    unit: COUNT, perUnit: R.ONE, bars, braces, givens: p.givens, answer: { brace: 'miss', value: missing }, lines: [], large: true,
    ...(chain ? { chips: [RUN] } : {}),
  };
  const tots = n(p.total);
  const ks = n(known);
  const ms = n(missing);
  const totW = braceWrite('tot', p.total, COUNT);
  const sumW = braceWrite('sum', known, COUNT);
  const missW = braceWrite('miss', missing, COUNT);
  if (!totW || !sumW || !missW) return null;
  const solve: BarFrame[] = [];
  solve.push({
    say: `All the parts together make ${tots}. Lay them end to end: ${listSaid(p.items.map((x) => `${x.name} ${n(x.value)}`))}, and ${p.missing} is missing.`,
    show: ['N'], cut: ['N'], write: [totW, ...values.map((x, i) => partWrite('i' + i, x)), unknown('miss')],
  });
  p.steps.forEach((s, i) => {
    const text = s.terms.map(n).join(' + ');
    const last = i === p.steps.length - 1;
    const f: BarFrame = {
      say: last && chain
        ? `${s.terms.map(n).join(' and ')} make ${n(s.total)}. The parts we know add up to ${ks}.`
        : `${s.terms.map(n).join(' and ')} make ${n(s.total)}.`,
      note: { text }, ledger: `${text} = ${n(s.total)}`,
    };
    if (chain) f.chip = { id: RUN.id, value: s.total, text: RUN.prefix + n(s.total) + RUN.suffix };
    if (last) f.write = [sumW];
    solve.push(f);
  });
  solve.push({
    say: `${tots} take away ${ks} is ${ms}. So ${p.missing} is ${ms}.`,
    note: { text: `${tots} − ${ks}`, from: ['brace:tot', 'brace:sum'] }, write: [missW], ledger: `${tots} − ${ks} = ${ms}`, ring: 'miss',
    ask: turn(p.id, `How do we find the missing part?`, [`${tots} − ${ks}`, `${tots} + ${ks}`],
      `The parts we know and the missing part make ${tots} together, so we take ${ks} away from ${tots}.`),
  });
  const check: BarFrame = { say: `Check: ${ks} and ${ms} make ${tots} again. It works.`, ledger: `${ks} + ${ms} = ${tots}`, tick: true };
  sc.lines = [{ kind: 'solve', frames: solve }, { kind: 'check', frames: [check] }];
  return sc;
}

// ── One age a number of times another ────────────────────────────────────────

export interface TimesParams extends Base {
  /** The younger's name and the older's (bar names: "Son", "Father"). */
  names: [string, string];
  /** The older is this many times as old as the younger. */
  times: number;
  /** What the story gives: the two ages added up, or one of the ages. */
  given: { kind: 'sum'; value: Q } | { kind: 'age'; who: 0 | 1; value: Q };
  /** Which age is ringed: the younger's (0) or the older's (1). */
  ask: 0 | 1;
  /** The sum is today's, worked out by the lesson from a sum at another time. */
  today?: boolean;
}

const TOGETHER: BarChip = { id: 'tot', prefix: 'Together ', suffix: '' };
const PARTS: BarChip = { id: 'parts', prefix: '', suffix: ' parts' };

export function buildTimes(p: TimesParams): BarScene | null {
  const k = p.times;
  if (!Number.isInteger(k) || k < 2 || k > MAX_DRAWN || p.names.some((x) => !fitsName(x)) || p.names[0] === p.names[1]) return null;
  const u = p.given.kind === 'sum'
    ? R.div(p.given.value, R.q(k + 1))
    : p.given.who === 0 ? p.given.value : R.div(p.given.value, R.q(k));
  if (!whole(u) || R.sign(u) <= 0) return null;
  const big = R.mul(u, R.q(k));
  const bigParts = Array.from({ length: k }, (_, i) => ({ id: 'b' + i, units: R.ONE }));
  const bars: BarDef[] = [
    { id: 'S', name: p.names[0], parts: [{ id: 's0', units: R.ONE }] },
    { id: 'B', name: p.names[1], parts: bigParts },
  ];
  const braces: BraceDef[] = [
    { id: 'small', bar: 'S', parts: ['s0'], place: 'below' },
    { id: 'big', bar: 'B', parts: bigParts.map((x) => x.id), place: 'below' },
  ];
  const answer = p.ask === 0 ? { brace: 'small', value: u } : { brace: 'big', value: big };
  const sc: BarScene = {
    board: 'bar', id: p.id, title: `One age ${k} times another`, unit: COUNT, perUnit: u, bars, braces,
    givens: p.givens, answer, lines: [], large: true,
    ...(p.given.kind === 'sum' ? { chips: [TOGETHER, PARTS] } : {}),
  };
  const [yn, on] = p.names;
  const us = n(u);
  const bs = n(big);
  const smallW = braceWrite('small', u, COUNT);
  const bigW = braceWrite('big', big, COUNT);
  if (!smallW || !bigW) return null;
  const solve: BarFrame[] = [];
  const opening = `${on} is ${k} times as old as ${yn}. ${yn} gets 1 part, and ${on} gets ${k} parts of the same size.`;
  if (p.given.kind === 'sum') {
    const T = n(p.given.value);
    const c = card('1 part', R.ONE, u, COUNT);
    if (!c) return null;
    solve.push({
      say: `${opening} ${p.today ? 'Today, together' : 'Together'} they make ${T}.`, show: ['S', 'B'], cut: ['B'], write: [unknown(answer.brace)],
      chip: { id: TOGETHER.id, value: p.given.value, text: TOGETHER.prefix + T },
    });
    solve.push({
      say: `How many parts in all? 1 and ${k} make ${k + 1} parts.`,
      note: { text: `1 + ${k}` }, chip: { id: PARTS.id, value: R.q(k + 1), text: `${k + 1}${PARTS.suffix}` }, ledger: `1 + ${k} = ${k + 1}`,
    });
    solve.push({
      say: `${k + 1} equal parts make ${T}, so one part is ${T} shared by ${k + 1}: ${us}.`,
      note: { text: `${T} ÷ ${k + 1}` }, card: c, write: [smallW], ledger: `${T} ÷ ${k + 1} = ${us}`,
      ...(p.ask === 0 ? { ring: 'small' } : {}),
      ask: turn(p.id, 'What is one part?', [`${T} ÷ ${k + 1}`, `${T} ÷ ${k}`], `${yn}'s 1 part and ${on}'s ${k} parts make ${k + 1} parts together.`),
    });
    if (p.ask === 1) {
      solve.push({
        say: `${on} has ${k} parts: ${k} times ${us} is ${bs}.`,
        note: { text: `${k} × ${us}`, from: ['card'] }, write: [bigW], ledger: `${k} × ${us} = ${bs}`, ring: 'big',
      });
    }
    const check: BarFrame = { say: `Check: ${us} and ${bs} make ${T}. It works.`, ledger: `${us} + ${bs} = ${T}`, tick: true };
    sc.lines = [{ kind: 'solve', frames: solve }, { kind: 'check', frames: [check] }];
    return sc;
  }
  if (p.given.who === 0) {
    if (p.ask !== 1) return null;
    solve.push({ say: `${opening} ${yn} is ${us}.`, show: ['S', 'B'], cut: ['B'], write: [smallW, unknown('big')] });
    const fills = bigParts.map((x) => ({ ...partWrite(x.id, u), from: ['brace:small'] }));
    solve.push({ say: `So each of ${on}'s parts is ${us} too.`, write: fills });
    solve.push({
      say: `${k} parts of ${us}: ${us} times ${k} is ${bs}.`,
      note: { text: `${us} × ${k}`, from: ['brace:small'] }, write: [bigW], ledger: `${us} × ${k} = ${bs}`, ring: 'big',
      ask: turn(p.id, `How old is ${on}?`, [`${us} × ${k}`, `${us} + ${k}`], `${on} is ${k} times as old, so we multiply ${us} by ${k}.`),
    });
    const check: BarFrame = { say: `Check: ${bs} shared by ${k} is ${us}. It works.`, ledger: `${bs} ÷ ${k} = ${us}`, tick: true };
    sc.lines = [{ kind: 'solve', frames: solve }, { kind: 'check', frames: [check] }];
    return sc;
  }
  if (p.ask !== 0) return null;
  const c = card('1 part', R.ONE, u, COUNT);
  if (!c) return null;
  solve.push({ say: `${opening} ${on} is ${bs}.`, show: ['S', 'B'], cut: ['B'], write: [bigW, unknown('small')] });
  solve.push({
    say: `${k} equal parts make ${bs}, so one part is ${bs} shared by ${k}: ${us}. ${yn} is ${us}.`,
    note: { text: `${bs} ÷ ${k}`, from: ['brace:big'] }, card: c, write: [smallW], ledger: `${bs} ÷ ${k} = ${us}`, ring: 'small',
    ask: turn(p.id, `How old is ${yn}?`, [`${bs} ÷ ${k}`, `${bs} − ${k}`], `${on}'s ${bs} years are ${k} equal parts, and ${yn} has just one of them.`),
  });
  const check: BarFrame = { say: `Check: ${k} times ${us} is ${bs}. It works.`, ledger: `${k} × ${us} = ${bs}`, tick: true };
  sc.lines = [{ kind: 'solve', frames: solve }, { kind: 'check', frames: [check] }];
  return sc;
}

// ── Equal groups on one bar ──────────────────────────────────────────────────

export interface GroupsParams extends Base {
  /** The bar's name: what is counted ("Eggs", "Juice"). */
  name: string;
  /** One group, as the voice says it: "1 dozen", "1 bottle". And many: "dozen", "bottles". */
  groupOne: string;
  groupMany: string;
  /** How the values are written ("" for things counted, " litres"). */
  unit: BarUnit;
  /** The size of one group. */
  size: Q;
  /** How many in all ('total'), how many groups ('groups'), or one of `count` equal shares of one group ('share'). */
  ask: 'total' | 'groups' | 'share';
  /** 'total': how many groups; 'groups': how many in all; 'share': into how many shares (2: a half). */
  given: Q;
  /** The lesson's way to the total ('total'): adding the groups ("12 + 12") or multiplying. */
  route?: 'add' | 'times';
}

export function buildGroups(p: GroupsParams): BarScene | null {
  if (!whole(p.size) || !whole(p.given) || R.sign(p.size) <= 0 || !fitsName(p.name)) return null;
  const size = p.size;
  const sz = n(size);
  const solve: BarFrame[] = [];
  if (p.ask === 'total' || p.ask === 'groups') {
    const count = p.ask === 'total' ? p.given : R.div(p.given, size);
    if (!whole(count) || count.n < 2 || count.n > MAX_DRAWN) return null;
    const c = count.n;
    const total = R.mul(size, count);
    const parts = Array.from({ length: c }, (_, i) => ({ id: 'g' + i, units: size }));
    const bars: BarDef[] = [{ id: 'G', name: p.name, parts }];
    const braces: BraceDef[] = [{ id: 'all', bar: 'G', parts: parts.map((x) => x.id), place: 'below' }];
    const allW = braceWrite('all', total, p.unit);
    if (!allW) return null;
    const ts = n(total);
    const chips: BarChip[] = [{ id: 'groups', prefix: '', suffix: ' ' + p.groupMany }];
    const sc: BarScene = {
      board: 'bar', id: p.id, title: p.ask === 'total' ? `${c} equal groups of ${sz}` : `How many groups of ${sz} in ${ts}`,
      unit: p.unit, perUnit: R.ONE, bars, braces, givens: p.givens, lines: [], large: true,
      answer: p.ask === 'total' ? { brace: 'all', value: total } : { brace: 'chip:groups', value: count },
      ...(p.ask === 'groups' ? { chips } : {}),
    };
    if (p.ask === 'total') {
      const route = p.route ?? 'times';
      const text = route === 'add' ? Array.from({ length: c }, () => sz).join(' + ') : `${c} × ${sz}`;
      solve.push({
        say: `${c} ${c === 1 ? p.groupOne : p.groupMany}: ${c} equal parts, and each part is ${sz}.`,
        show: ['G'], cut: ['G'], write: [...parts.map((x) => partWrite(x.id, size)), unknown('all')],
      });
      solve.push({
        say: route === 'add' ? `Add the parts: ${listSaid(Array.from({ length: c }, () => sz))} make ${ts}.` : `${c} lots of ${sz}: ${c} times ${sz} is ${ts}.`,
        note: { text, from: parts.map((x) => 'part:' + x.id) }, write: [allW], ledger: `${text} = ${ts}`, ring: 'all',
        ...(route === 'times' ? {
          ask: turn(p.id, `How many in ${c} ${p.groupMany}?`, [`${c} × ${sz}`, `${c} + ${sz}`], `There are ${c} equal parts of ${sz}, so we multiply.`),
        } : {}),
      });
      const check: BarFrame = route === 'add'
        ? { say: `Check: ${c} times ${sz} is ${ts} too. It works.`, ledger: `${c} × ${sz} = ${ts}`, tick: true }
        : { say: `Check: ${ts} shared into ${c} equal parts is ${sz}. It works.`, ledger: `${ts} ÷ ${c} = ${sz}`, tick: true };
      sc.lines = [{ kind: 'solve', frames: solve }, { kind: 'check', frames: [check] }];
      return sc;
    }
    solve.push({ say: `Here are all ${ts}.`, show: ['G'], write: [allW] });
    solve.push({ say: `Cut it into equal parts of ${sz}.`, cut: ['G'], write: parts.map((x) => partWrite(x.id, size)) });
    solve.push({
      say: `How many parts of ${sz}? ${ts} divided by ${sz} is ${c}. That is ${c} ${p.groupMany}.`,
      note: { text: `${ts} ÷ ${sz}`, from: ['brace:all'] }, chip: { id: 'groups', value: count, text: `${c} ${p.groupMany}`, count: parts.map((x) => x.id) },
      ledger: `${ts} ÷ ${sz} = ${c}`, ring: 'chip:groups',
      ask: turn(p.id, `How many ${p.groupMany} make ${ts}?`, [`${ts} ÷ ${sz}`, `${ts} − ${sz}`], `We count how many times ${sz} fits into ${ts}, and that is a division.`),
    });
    const check: BarFrame = { say: `Check: ${c} times ${sz} is ${ts}. It works.`, ledger: `${c} × ${sz} = ${ts}`, tick: true };
    sc.lines = [{ kind: 'solve', frames: solve }, { kind: 'check', frames: [check] }];
    return sc;
  }
  // One of `given` equal shares of one group (half a dozen).
  const k = p.given;
  if (k.n < 2 || k.n > MAX_DRAWN) return null;
  const share = R.div(size, k);
  if (!whole(share) || R.sign(share) <= 0) return null;
  const parts = Array.from({ length: k.n }, (_, i) => ({ id: 'h' + i, units: share }));
  const bars: BarDef[] = [{ id: 'G', name: p.name, parts }];
  const braces: BraceDef[] = [
    { id: 'one', bar: 'G', parts: parts.map((x) => x.id), place: 'above' },
    { id: 'share', bar: 'G', parts: ['h0'], place: 'below' },
  ];
  const oneW = braceWrite('one', size, p.unit);
  const shW = braceWrite('share', share, p.unit);
  if (!oneW || !shW) return null;
  const sc: BarScene = {
    board: 'bar', id: p.id, title: `One of ${k.n} equal shares of ${sz}`, unit: p.unit, perUnit: R.ONE, bars, braces,
    givens: p.givens, answer: { brace: 'share', value: share }, lines: [], large: true,
  };
  const half = k.n === 2;
  const shs = n(share);
  solve.push({ say: `${p.groupOne} is ${sz}.`.replace(/^./, (c) => c.toUpperCase()), show: ['G'], write: [oneW] });
  solve.push({
    say: half ? `Half means 2 equal parts. ${sz} shared by 2 is ${shs}.` : `Cut it into ${k.n} equal parts. ${sz} shared by ${k.n} is ${shs}.`,
    cut: ['G'], note: { text: `${sz} ÷ ${k.n}`, from: ['brace:one'] }, write: [shW, ...parts.slice(1).map((x) => partWrite(x.id, share))],
    ledger: `${sz} ÷ ${k.n} = ${shs}`, ring: 'share',
  });
  const check: BarFrame = half
    ? { say: `Check: ${shs} and ${shs} make ${sz}. It works.`, ledger: `${shs} + ${shs} = ${sz}`, tick: true }
    : { say: `Check: ${k.n} times ${shs} is ${sz}. It works.`, ledger: `${k.n} × ${shs} = ${sz}`, tick: true };
  sc.lines = [{ kind: 'solve', frames: solve }, { kind: 'check', frames: [check] }];
  return sc;
}
