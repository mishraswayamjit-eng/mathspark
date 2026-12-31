/**
 * Four mixed stories on the bar board (design/living-maths/boards/counting-boxes.md, part 2):
 * ages that move together (a sum after n years, a difference n years ago), ages in a ratio read
 * from the known side, averages as two tapes of one length (find the average, a missing number),
 * and a sum split with a gap. Every value is exact; a builder returns null when a value is not a
 * whole number or a part would be too thin. barProblems then checks the whole scene, facts
 * included. Nothing here calls a model.
 */

import * as R from '../build/rational';
import type { Q } from '../build/rational';
import { num } from './arith';
import { LONG_NAME_PX, NAME_W, textPx } from './board';
import { COUNT, MAX_DRAWN, braceWrite, card, fill, turn, unknown, type Base } from './recipes';
import type { BarChip, BarDef, BarFrame, BarScene, BraceDef } from './types';

const YEARS: BarChip = { id: 't', prefix: '', suffix: ' years' };

function n(v: Q): string {
  return num(v) as string;
}

function partWrite(id: string, v: Q) {
  return { at: 'part:' + id, value: v, text: n(v) };
}

function chipOf(c: BarChip, v: Q) {
  return { id: c.id, value: v, text: c.prefix + n(v) + c.suffix };
}

/**
 * A name these large-type scenes can draw whole: 8 letters, or a longer one at the long-name
 * size (board.ts nameFits, which barProblems checks again on the scene).
 */
function fitsName(x: string): boolean {
  return x.length >= 1 && (x.length <= 8 || textPx(x, LONG_NAME_PX) <= NAME_W - 4);
}

function whole(v: Q): boolean {
  return v.d === 1 && v.n >= 0;
}

// ── Ages that move together ──────────────────────────────────────────────────

export interface AgeShiftParams extends Base {
  names: [string, string];
  nows: [Q, Q];
  /** Years later (positive) or ago (negative). */
  shift: Q;
  /** The sum of the two ages then, or their difference then. */
  ask: 'sum' | 'gap';
}

export function buildAgeShift(p: AgeShiftParams): BarScene | null {
  const s = p.shift;
  const k = R.abs(s);
  if (![...p.nows, k].every(whole) || R.sign(s) === 0 || p.names.some((x) => !fitsName(x))) return null;
  const later = R.sign(s) > 0;
  const thens = p.nows.map((a) => R.add(a, s)) as [Q, Q];
  if (thens.some((v) => R.sign(v) <= 0)) return null;
  const ids = ['X', 'Y'] as const;
  // Later: the age now, then a piece of n years on the end. Ago: the age then, and the n years since.
  const bars: BarDef[] = ids.map((id, i) => ({
    id, name: p.names[i],
    parts: later
      ? [{ id: id.toLowerCase() + '0', units: p.nows[i] }, { id: id.toLowerCase() + '1', units: k }]
      : [{ id: id.toLowerCase() + '0', units: thens[i] }, { id: id.toLowerCase() + '1', units: k }],
  }));
  const braces: BraceDef[] = ids.map((id, i) => ({ id: 'b' + i, bar: id, parts: bars[i].parts.map((x) => x.id), place: 'below' as const }));
  const ksay = n(k);
  const [a, b] = p.nows.map(n);
  const [a2, b2] = thens.map(n);
  const sc: BarScene = {
    board: 'bar', id: p.id, title: p.ask === 'sum' ? `Sum of two ages ${ksay} years later` : `Difference of two ages ${ksay} years ago`,
    unit: COUNT, perUnit: R.ONE, bars, braces, givens: p.givens, answer: { brace: 'chip:t', value: R.ZERO }, lines: [], large: true,
    chips: [YEARS], facts: { ages: { people: ids.map((id, i) => ({ bar: id, now: p.nows[i] })), shift: s } },
  };
  const solve: BarFrame[] = [];
  const pieceIds = bars.map((x) => x.parts[1].id);
  if (later) {
    solve.push({
      say: `${p.names[0]} is ${a} and ${p.names[1]} is ${b}.`,
      show: ['X', 'Y'], cut: ['X', 'Y'], write: [partWrite('x0', p.nows[0]), partWrite('y0', p.nows[1])],
    });
    solve.push({
      say: `After ${ksay} years, each of them is ${ksay} years older: the same piece on both bars.`,
      shade: [{ parts: pieceIds, tone: 'b' }], write: [partWrite('x1', k), partWrite('y1', k)],
    });
  } else {
    const w0 = braceWrite('b0', p.nows[0], COUNT);
    const w1 = braceWrite('b1', p.nows[1], COUNT);
    if (!w0 || !w1) return null;
    solve.push({ say: `${p.names[0]} is ${a} and ${p.names[1]} is ${b}.`, show: ['X', 'Y'], write: [w0, w1] });
    solve.push({
      say: `${ksay} years ago, each of them was ${ksay} years younger: the same piece comes off both bars.`,
      cut: ['X', 'Y'], shade: [{ parts: pieceIds, tone: 'taken' }], write: [partWrite('x1', k), partWrite('y1', k)],
    });
  }
  for (let i = 0; i < 2; i++) {
    const nm = p.names[i];
    const now = n(p.nows[i]);
    const then = thens[i];
    if (later) {
      const w = braceWrite('b' + i, then, COUNT);
      if (!w) return null;
      solve.push({
        say: `${nm} will be ${now} and ${ksay}: ${n(then)}.`,
        note: { text: `${now} + ${ksay}`, from: ['part:' + bars[i].parts[0].id, 'part:' + bars[i].parts[1].id] },
        write: [w], ledger: `${now} + ${ksay} = ${n(then)}`,
      });
    } else {
      solve.push({
        say: `${nm} was ${now} take away ${ksay}: ${n(then)}.`,
        note: { text: `${now} − ${ksay}`, from: ['brace:b' + i] },
        write: [partWrite(bars[i].parts[0].id, then)], ledger: `${now} − ${ksay} = ${n(then)}`,
      });
    }
  }
  let answer: Q;
  if (p.ask === 'sum') {
    answer = R.add(thens[0], thens[1]);
    solve.push({
      say: `Together: ${a2} and ${b2} make ${n(answer)} years.`,
      note: { text: `${a2} + ${b2}`, from: later ? ['brace:b0', 'brace:b1'] : ['part:x0', 'part:y0'] },
      chip: chipOf(YEARS, answer), ledger: `${a2} + ${b2} = ${n(answer)}`, ring: 'chip:t',
    });
  } else {
    answer = R.abs(R.sub(thens[0], thens[1]));
    const [hi, lo] = R.cmp(thens[0], thens[1]) >= 0 ? [a2, b2] : [b2, a2];
    if (R.sign(answer) === 0) return null;
    solve.push({
      say: `${hi} take away ${lo} is ${n(answer)}. Both moved by the same ${ksay} years, so the gap stays ${n(answer)} years.`,
      note: { text: `${hi} − ${lo}`, from: later ? ['brace:b0', 'brace:b1'] : ['part:x0', 'part:y0'] },
      chip: chipOf(YEARS, answer), ledger: `${hi} − ${lo} = ${n(answer)}`, ring: 'chip:t',
    });
  }
  sc.answer = { brace: 'chip:t', value: answer };
  const nowSum = R.add(p.nows[0], p.nows[1]);
  const check: BarFrame = p.ask === 'sum'
    ? {
      say: `Check: today they make ${n(nowSum)}, and two lots of ${ksay} years add ${n(R.mul(k, R.q(2)))}. That is ${n(answer)}. It works.`,
      ledger: `${n(nowSum)} + ${n(R.mul(k, R.q(2)))} = ${n(answer)}`, tick: true,
    }
    : (() => {
      const [hi, lo] = R.cmp(p.nows[0], p.nows[1]) >= 0 ? [a, b] : [b, a];
      return { say: `Check: today, ${hi} take away ${lo} is ${n(answer)} too. It works.`, ledger: `${hi} − ${lo} = ${n(answer)}`, tick: true };
    })();
  sc.lines = [{ kind: 'solve', frames: solve }, { kind: 'check', frames: [check] }];
  return sc;
}

// ── Ages in a ratio, one age given ───────────────────────────────────────────

export interface AgeRatioParams extends Base {
  names: [string, string];
  ratio: [number, number];
  /** Which side's age is given (0 or 1), and that age. */
  known: 0 | 1;
  age: Q;
}

export function buildAgeRatio(p: AgeRatioParams): BarScene | null {
  const [ra, rb] = p.ratio;
  if (![ra, rb].every((x) => Number.isInteger(x) && x >= 1 && x <= MAX_DRAWN) || p.names.some((x) => !fitsName(x))) return null;
  const kr = p.ratio[p.known];
  const or = p.ratio[1 - p.known];
  const u = R.div(p.age, R.q(kr));
  if (!whole(u) || R.sign(u) <= 0) return null;
  const ans = R.mul(u, R.q(or));
  const ids = ['A', 'B'];
  const bars: BarDef[] = ids.map((id, i) => ({ id, name: p.names[i], parts: Array.from({ length: p.ratio[i] }, (_, j) => ({ id: id.toLowerCase() + j, units: R.ONE })) }));
  const kid = ids[p.known];
  const oid = ids[1 - p.known];
  const braces: BraceDef[] = [
    { id: 'known', bar: kid, parts: bars[p.known].parts.map((x) => x.id), place: 'below' },
    { id: 'ans', bar: oid, parts: bars[1 - p.known].parts.map((x) => x.id), place: 'below' },
  ];
  const sc: BarScene = {
    board: 'bar', id: p.id, title: `Ages in the ratio ${ra} : ${rb}, one age given`, unit: COUNT, perUnit: u,
    bars, braces, givens: p.givens, answer: { brace: 'ans', value: ans }, lines: [], large: true,
  };
  const kw = braceWrite('known', p.age, COUNT);
  const aw = braceWrite('ans', ans, COUNT);
  const c = card('1 part', R.ONE, u, COUNT);
  if (!kw || !aw || !c) return null;
  const ages = n(p.age);
  const us = n(u);
  const solve: BarFrame[] = [
    {
      say: `${p.names[0]} : ${p.names[1]} is ${ra} : ${rb}. ${p.names[0]} gets ${ra} equal parts and ${p.names[1]} gets ${rb}.`,
      show: ['A', 'B'], cut: ['A', 'B'],
    },
    { say: `${p.names[p.known]} is ${ages}: that is all ${kr} of ${p.names[p.known]}'s parts.`, write: [kw, unknown('ans')] },
    {
      say: `${kr} parts make ${ages}, so one part is ${ages} shared by ${kr}: ${us}.`,
      note: { text: `${ages} ÷ ${kr}`, from: ['brace:known'] }, card: c, ledger: `${ages} ÷ ${kr} = ${us}`,
      ask: turn(p.id, 'What is one part?', [`${ages} ÷ ${kr}`, `${ages} ÷ ${or}`],
        `${p.names[p.known]}'s ${ages} years are ${kr} parts, so we share ${ages} by ${kr}.`),
    },
  ];
  const fills = fill(sc, bars.flatMap((b) => b.parts.map((x) => x.id)));
  if (fills) solve.push({ say: `Every part is ${us}.`, write: fills });
  solve.push({
    say: `${p.names[1 - p.known]} has ${or} parts: ${or} times ${us} is ${n(ans)}.`,
    note: { text: `${or} × ${us}`, from: ['card'] }, write: [aw], ledger: `${or} × ${us} = ${n(ans)}`, ring: 'ans',
  });
  const check: BarFrame = { say: `Check: ${kr} parts of ${us} make ${ages}. It works.`, ledger: `${kr} × ${us} = ${ages}`, tick: true };
  sc.lines = [{ kind: 'solve', frames: solve }, { kind: 'check', frames: [check] }];
  return sc;
}

// ── Averages: two tapes of one length ────────────────────────────────────────

export interface AverageParams extends Base {
  /** The numbers known, in the story's order. */
  items: Q[];
  /** How many numbers there are in all (items, or items and one missing). */
  count: number;
  mean: Q;
  /** The lesson's sums of the known numbers, in order: each adds neighbouring items or earlier sums. */
  sums: Array<{ terms: Q[]; total: Q }>;
  ask: 'mean' | 'missing';
}

export function buildAverage(p: AverageParams): BarScene | null {
  const total = R.mul(p.mean, R.q(p.count));
  const known = p.items.reduce((s, x) => R.add(s, x), R.ZERO);
  const missing = R.sub(total, known);
  if (p.count < 2 || p.count > MAX_DRAWN || ![total, ...p.items].every(whole)) return null;
  if (p.ask === 'mean' && (p.items.length !== p.count || !R.eq(known, total))) return null;
  if (p.ask === 'missing' && (p.items.length !== p.count - 1 || R.sign(missing) <= 0 || !whole(missing))) return null;
  // Group the items as the lesson adds them: each sum covers neighbouring items (or earlier groups).
  type Group = { from: number; to: number; total: Q };
  const groups: Group[] = p.items.map((x, i) => ({ from: i, to: i, total: x }));
  const made: Array<{ group: Group; terms: Q[] }> = [];
  let pool = groups.slice();
  for (const s of p.sums) {
    // The terms must be neighbours in the pool, left to right.
    const at = pool.findIndex((g, i) => s.terms.every((t, j) => pool[i + j] && R.eq(pool[i + j].total, t)));
    if (at < 0 || s.terms.length < 2) return null;
    const span = pool.slice(at, at + s.terms.length);
    const sum = span.reduce((acc, g) => R.add(acc, g.total), R.ZERO);
    if (!R.eq(sum, s.total)) return null;
    const g: Group = { from: span[0].from, to: span[span.length - 1].to, total: s.total };
    made.push({ group: g, terms: s.terms });
    pool = [...pool.slice(0, at), g, ...pool.slice(at + s.terms.length)];
  }
  if (pool.length !== 1 || !R.eq(pool[0].total, known)) return null;
  // Braces for the sums: the last one (all known numbers) below2 when there are smaller ones below.
  if (made.length > 3) return null;
  const itemParts = p.items.map((x, i) => ({ id: 'i' + i, units: x }));
  const allItems = [...itemParts, ...(p.ask === 'missing' ? [{ id: 'miss', units: missing }] : [])];
  const levelParts = Array.from({ length: p.count }, (_, i) => ({ id: 'l' + i, units: p.mean }));
  const bars: BarDef[] = [
    { id: 'L', name: 'Level', parts: levelParts },
    { id: 'N', name: 'Numbers', parts: allItems },
  ];
  const braces: BraceDef[] = [{ id: 'tot', bar: 'L', parts: levelParts.map((x) => x.id), place: 'above' }];
  made.forEach((m, i) => {
    const last = i === made.length - 1;
    braces.push({ id: 's' + i, bar: 'N', parts: itemParts.slice(m.group.from, m.group.to + 1).map((x) => x.id), place: last && made.length > 1 ? 'below2' : 'below' });
  });
  if (p.ask === 'missing') braces.push({ id: 'miss', bar: 'N', parts: ['miss'], place: 'below' });
  const answer = p.ask === 'mean' ? { brace: 'avg', value: p.mean } : { brace: 'miss', value: missing };
  if (p.ask === 'mean') braces.push({ id: 'avg', bar: 'L', parts: ['l0'], place: 'below' });
  const sc: BarScene = {
    board: 'bar', id: p.id, title: p.ask === 'mean' ? `The average of ${p.count} numbers` : `The missing number from an average`,
    unit: COUNT, perUnit: R.ONE, bars, braces, givens: p.givens, answer, lines: [], large: true,
    facts: { average: { level: 'L', items: 'N', count: p.count, mean: p.mean } },
  };
  const tots = n(total);
  const ms = n(p.mean);
  const cnt = String(p.count);
  const listSay = p.items.map(n).join(', ');
  const solve: BarFrame[] = [];
  const sumFrames = (): BarFrame[] => made.map((m, i) => {
    const text = m.terms.map(n).join(' + ');
    const w = braceWrite('s' + i, m.group.total, COUNT);
    return {
      say: `${m.terms.map(n).join(' and ')} make ${n(m.group.total)}.`,
      note: { text }, write: w ? [w] : [], ledger: `${text} = ${n(m.group.total)}`,
    };
  });
  if (p.ask === 'mean') {
    solve.push({
      say: `Lay the ${cnt} numbers end to end: ${listSay}.`,
      show: ['N'], cut: ['N'], write: p.items.map((x, i) => partWrite('i' + i, x)),
    });
    solve.push(...sumFrames());
    solve.push({
      say: `Now level them out: a tape just as long, cut into ${cnt} equal parts.`,
      show: ['L'], cut: ['L'], write: [braceWrite('tot', total, COUNT) as NonNullable<ReturnType<typeof braceWrite>>],
    });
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
  const totW = braceWrite('tot', total, COUNT);
  const missW = braceWrite('miss', missing, COUNT);
  if (!totW || !missW) return null;
  solve.push({
    say: `${cnt} numbers with an average of ${ms}. Levelled out, each one would be ${ms}.`,
    show: ['L'], cut: ['L'], write: levelParts.map((x) => partWrite(x.id, p.mean)),
  });
  solve.push({
    say: `${cnt} times ${ms} is ${tots}: all ${cnt} add up to ${tots}.`,
    note: { text: `${cnt} × ${ms}` }, write: [totW], ledger: `${cnt} × ${ms} = ${tots}`,
    ask: turn(p.id, `So what do all ${cnt} add up to?`, [`${cnt} × ${ms}`, `${cnt} + ${ms}`],
      `${cnt} parts of ${ms} make ${cnt} times ${ms}.`),
  });
  solve.push({
    say: `Now lay the numbers we know end to end, under it: ${listSay}.`,
    show: ['N'], cut: ['N'], write: [...p.items.map((x, i) => partWrite('i' + i, x)), unknown('miss')],
  });
  solve.push(...sumFrames());
  const ks = n(known);
  solve.push({
    say: `${tots} take away ${ks} is ${n(missing)}. The missing number is ${n(missing)}.`,
    note: { text: `${tots} − ${ks}`, from: ['brace:tot'] }, write: [missW], ledger: `${tots} − ${ks} = ${n(missing)}`, ring: 'miss',
  });
  const check: BarFrame = { say: `Check: ${tots} shared by ${cnt} is ${ms}. It works.`, ledger: `${tots} ÷ ${cnt} = ${ms}`, tick: true };
  sc.lines = [{ kind: 'solve', frames: solve }, { kind: 'check', frames: [check] }];
  return sc;
}

// ── A sum split with a gap ───────────────────────────────────────────────────

export interface SumGapParams extends Base {
  /** The bigger share's name, the smaller's. */
  names: [string, string];
  total: Q;
  gap: Q;
  /** Which share is asked for. */
  ask: 'big' | 'small';
  /** Things counted (medals), or two ages (the gap between ages never changes). */
  kind: 'count' | 'age';
  /** The first thing said, when the story is neither (two neighbouring numbers). */
  opening?: string;
}

export function buildSumGap(p: SumGapParams): BarScene | null {
  const twice = R.sub(p.total, p.gap);
  const x = R.div(twice, R.q(2));
  if (![p.total, p.gap, twice, x].every(whole) || R.sign(x) <= 0 || p.names.some((nm) => !fitsName(nm))) return null;
  const big = R.add(x, p.gap);
  const bars: BarDef[] = [
    { id: 'G', name: p.names[0], parts: [{ id: 'g0', units: x }, { id: 'g1', units: p.gap }] },
    { id: 'S', name: p.names[1], parts: [{ id: 's0', units: x }] },
  ];
  const braces: BraceDef[] = [
    { id: 'big', bar: 'G', parts: ['g0', 'g1'], place: 'below' },
    { id: 'small', bar: 'S', parts: ['s0'], place: 'below' },
  ];
  const ans = p.ask === 'big' ? { brace: 'big', value: big } : { brace: 'small', value: x };
  const sc: BarScene = {
    board: 'bar', id: p.id, title: `A sum of ${n(p.total)} split with a gap of ${n(p.gap)}`, unit: COUNT, perUnit: R.ONE,
    bars, braces, givens: p.givens, answer: ans, lines: [], large: true,
    facts: { sumGap: { big: 'G', small: 'S', gap: p.gap, total: p.total } },
  };
  const ts = n(p.total);
  const gs = n(p.gap);
  const tw = n(twice);
  const xs = n(x);
  const c = card('2 shares', twice, R.ONE, COUNT);
  const smallW = braceWrite('small', x, COUNT);
  const bigW = braceWrite('big', big, COUNT);
  if (!c || !smallW || !bigW) return null;
  const solve: BarFrame[] = [
    {
      say: p.opening ?? (p.kind === 'age'
        ? `${p.names[0]} is ${gs} years older than ${p.names[1]}, now as later: the gap between two ages never changes. Together they make ${ts} now.`
        : `${p.names[0]} won ${gs} more than ${p.names[1]}. Together they make ${ts}.`),
      show: ['G', 'S'], cut: ['G'], shade: [{ parts: ['g1'], tone: 'b' }], write: [partWrite('g1', p.gap), unknown(ans.brace)],
    },
    {
      say: `Take the extra ${gs} away. What is left is two equal shares: ${ts} take away ${gs} is ${tw}.`,
      note: { text: `${ts} − ${gs}` }, card: c, ledger: `${ts} − ${gs} = ${tw}`,
    },
    {
      say: `One share is ${tw} shared by 2: ${xs}.`,
      note: { text: `${tw} ÷ 2`, from: ['card'] }, write: [smallW, partWrite('g0', x)], ledger: `${tw} ÷ 2 = ${xs}`,
      ...(p.ask === 'small' ? { ring: 'small' } : {}),
      ask: turn(p.id, 'What is one share?', [`${tw} ÷ 2`, `${ts} ÷ 2`],
        `The ${gs} extra is already taken away, so the two shares are equal: ${tw} shared by 2.`),
    },
  ];
  if (p.ask === 'big') {
    solve.push({
      say: `${p.names[0]} has the share and the ${gs} more: ${xs} and ${gs} make ${n(big)}.`,
      note: { text: `${xs} + ${gs}`, from: ['part:g0', 'part:g1'] }, write: [bigW], ledger: `${xs} + ${gs} = ${n(big)}`, ring: 'big',
    });
  }
  const check: BarFrame = { say: `Check: ${xs} and ${n(big)} make ${ts}. It works.`, ledger: `${xs} + ${n(big)} = ${ts}`, tick: true };
  sc.lines = [{ kind: 'solve', frames: solve }, { kind: 'check', frames: [check] }];
  return sc;
}
