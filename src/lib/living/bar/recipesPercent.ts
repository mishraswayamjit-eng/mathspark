/**
 * Back to 100 per cent on the bar (design/living-maths/boards/money.md, part C): a known per cent
 * of a stated base holds a given number, one equal piece is found from it, and the whole base is
 * built from pieces. One bar when the known per cent is part of the base (the part itself, or
 * "the others": the complement); two bars on one scale when the known amount is over or under
 * the base (selling price against cost price, the amount against the sum put in), because both
 * are per cents of the same base and so share one piece size. Every value is exact; a builder
 * returns null when a piece or the whole would not be a tidy number. barProblems then checks the
 * whole scene, facts included. Nothing here calls a model.
 */

import * as R from '../build/rational';
import type { Q } from '../build/rational';
import { num } from './arith';
import { MAX_DRAWN, braceWrite, card, fill, said, turn, unknown, type Base } from './recipes';
import type { BarDef, BarFrame, BarScene, BarUnit, BraceDef, PercentFact } from './types';

export interface PercentBackParams extends Base {
  unit: BarUnit;
  /** The base, as the story names it ("all the students", "cost price"): the 100%. */
  base: string;
  /** Per cent of one piece: 100 ÷ pieces in the base. */
  piece: number;
  /** The per cent the given number is (60, 110, 65) and the number. */
  knownPct: number;
  known: Q;
  /**
   * One bar: the per cent the story told when the given number is the other part ("40% passed"
   * and 420 did not). Absent: the given number is the per cent the story told.
   */
  toldPct?: number;
  /** Two bars: the second bar's short name and how it is said ("Selling", "the selling price"). */
  other?: { name: string; words: string; change: string };
  /** Interest as a per cent of the deposit: the rate and years that make it. */
  interest?: { rate: Q; years: number };
}

function cap(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

function pieces(prefix: string, n: number): BarDef['parts'] {
  return Array.from({ length: n }, (_, i) => ({ id: prefix + i, units: R.ONE }));
}

function piecesWord(n: number): string {
  return `${n} ${n === 1 ? 'piece' : 'pieces'}`;
}

export function buildPercentBack(p: PercentBackParams): BarScene | null {
  const k = 100 / p.piece;
  const m = p.knownPct / p.piece;
  if (!Number.isInteger(k) || !Number.isInteger(m) || k < 2 || k > MAX_DRAWN || m < 1 || m > MAX_DRAWN) return null;
  if (!p.other && m >= k) return null;
  if (p.other && m === k) return null;
  const u = R.div(p.known, R.q(m));
  const W = R.mul(u, R.q(k));
  const us = num(u);
  const Ws = num(W);
  const Vs = num(p.known);
  if (us === null || Ws === null || Vs === null) return null;
  const pc = card(`${p.piece}%`, R.ONE, u, p.unit);
  if (!pc) return null;
  const base = p.base.trim().toLowerCase();
  if (!base) return null;
  const Base = cap(base);

  const bars: BarDef[] = [];
  const braces: BraceDef[] = [];
  let knownIds: string[];
  let takenIds: string[] = [];
  if (!p.other) {
    const parts = pieces('w', k);
    // The other part's pieces first (taken, star wash) when the given number is "the others".
    const told = p.toldPct !== undefined ? p.toldPct / p.piece : 0;
    if (p.toldPct !== undefined && (!Number.isInteger(told) || told + m !== k)) return null;
    takenIds = parts.slice(0, told).map((x) => x.id);
    knownIds = p.toldPct !== undefined ? parts.slice(told).map((x) => x.id) : parts.slice(0, m).map((x) => x.id);
    bars.push({ id: 'W', name: 'Whole', parts });
    braces.push({ id: 'all', bar: 'W', parts: parts.map((x) => x.id), place: 'above' });
    braces.push({ id: 'known', bar: 'W', parts: knownIds, place: 'below' });
  } else {
    const cost = pieces('c', k);
    const other = pieces('s', m);
    knownIds = other.map((x) => x.id);
    bars.push({ id: 'C', name: shortName(base), parts: cost });
    bars.push({ id: 'S', name: p.other.name, parts: other });
    braces.push({ id: 'all', bar: 'C', parts: cost.map((x) => x.id), place: 'above' });
    braces.push({ id: 'known', bar: 'S', parts: knownIds, place: 'below' });
  }
  const pctFact: PercentFact = {
    per: R.q(p.piece),
    bars: [
      { bar: bars[0].id, base, pct: R.q(100) },
      ...(p.other ? [{ bar: 'S', base, pct: R.q(p.knownPct) }] : []),
    ],
    ...(p.interest ? { interest: { rate: p.interest.rate, years: p.interest.years, pct: R.q(p.other ? p.knownPct - 100 : p.knownPct) } } : {}),
  };
  const sc: BarScene = {
    board: 'bar', id: p.id, title: `${p.knownPct}% of ${base} is ${Vs}: the whole`, unit: p.unit, perUnit: u,
    bars, braces, givens: p.givens, answer: { brace: 'all', value: W }, lines: [], large: true,
    facts: { percent: pctFact },
  };
  const knownW = braceWrite('known', p.known, p.unit);
  const allW = braceWrite('all', W, p.unit);
  if (!knownW || !allW) return null;
  const solve: BarFrame[] = [];
  if (!p.other) {
    solve.push({ say: `${Base} is 100 per cent.`, show: ['W'], write: [unknown('all')] });
    solve.push({ say: `Cut it into ${k} pieces of ${p.piece} per cent.`, cut: ['W'] });
    if (p.toldPct !== undefined) {
      solve.push({
        say: `Careful: ${Vs} is not the ${p.toldPct} per cent. It is the other part, ${p.knownPct} per cent.`,
        shade: [{ parts: takenIds, tone: 'taken' }, { parts: knownIds, tone: 'a' }],
        write: [knownW],
      });
    } else {
      solve.push({ say: `${p.knownPct} per cent of ${base} is ${said(p.known, p.unit)}.`, shade: [{ parts: knownIds, tone: 'a' }], write: [knownW] });
    }
  } else {
    const o = p.other;
    solve.push({ say: `${Base} is 100 per cent: ${k} pieces of ${p.piece} per cent.`, show: ['C'], cut: ['C'], write: [unknown('all')] });
    solve.push({
      say: `${o.change} is ${Math.abs(p.knownPct - 100)} per cent of ${base}, so ${o.words} is ${m} of the same pieces: ${said(p.known, p.unit)}.`,
      show: ['S'], cut: ['S'], shade: [{ parts: knownIds, tone: 'a' }], write: [knownW],
    });
  }
  solve.push({
    say: `${p.other ? cap(p.other.words) : `${p.knownPct} per cent`} is ${piecesWord(m)}. One piece is ${Vs} divided by ${m}: ${said(u, p.unit)}.`,
    note: { text: `${Vs} ÷ ${m}`, from: ['brace:known'] },
    card: pc,
    ledger: `${Vs} ÷ ${m} = ${us}`,
    ask: turn(p.id, 'What is one piece?', [`${Vs} ÷ ${m}`, `${Vs} × ${m}`],
      `${Vs} is ${m} equal pieces, so we share it by ${m}.`),
  });
  const fills = fill(sc, bars.flatMap((b) => b.parts.map((x) => x.id)));
  if (fills) solve.push({ say: `Every piece is ${said(u, p.unit)}.`, write: fills });
  solve.push({
    say: `${Base} is ${k} pieces. ${k} times ${us} is ${said(W, p.unit)}.`,
    note: { text: `${k} × ${us}`, from: ['card'] },
    write: [allW],
    ledger: `${k} × ${us} = ${Ws}`,
    ring: 'all',
  });
  const check: BarFrame = { say: `Check: ${m} pieces of ${us} make ${Vs}. It works.`, ledger: `${m} × ${us} = ${Vs}`, tick: true };
  sc.lines = [{ kind: 'solve', frames: solve }, { kind: 'check', frames: [check] }];
  return sc;
}

/** A short bar name for a base: "Cost price" → "Cost", "the sum" → "Sum". */
function shortName(base: string): string {
  const b = base.replace(/^(the|a|an) /, '');
  if (/^cost/.test(b)) return 'Cost';
  const w = b.split(/\s+/)[0] ?? b;
  return cap(w).slice(0, 8);
}

// ── The 1% card ──────────────────────────────────────────────────────────────

export interface PercentCardParams extends Base {
  unit: BarUnit;
  base: string;
  /** The per cent the given number is (12), and the number (36). */
  knownPct: number;
  known: Q;
  /** The per cent asked for: 100 (the whole) or another per cent of the same base (43). */
  wantPct: number;
}

/**
 * A per cent that does not cut into tidy pieces (12%, 28%): the bar drawn as its per cents true
 * to scale (no hundred tiny pieces), one per cent found on a card, then the per cent asked for.
 */
export function buildPercentCard(p: PercentCardParams): BarScene | null {
  const { knownPct: a, wantPct: b } = p;
  if (![a, b].every((x) => Number.isInteger(x) && x >= 1 && x <= 100) || a >= 100 || a === b) return null;
  const c = R.div(p.known, R.q(a));
  const W = R.mul(c, R.q(b));
  const cs = num(c);
  const Ws = num(W);
  const Vs = num(p.known);
  if (cs === null || Ws === null || Vs === null) return null;
  const base = p.base.trim().toLowerCase();
  if (!base) return null;
  const Base = cap(base);
  // Parts in order along the bar: the known per cent, then up to the one asked for, then the rest.
  const cuts = Array.from(new Set([0, a, b, 100])).sort((x, y) => x - y);
  const parts = cuts.slice(1).map((end, i) => ({ id: 'p' + end, units: R.q(end - cuts[i]), name: `${end - cuts[i]}%` }));
  const upTo = (pct: number) => parts.filter((x) => Number(x.id.slice(1)) <= pct).map((x) => x.id);
  const knownIds = upTo(a);
  const wantIds = upTo(b);
  const bars: BarDef[] = [{ id: 'W', name: 'Whole', parts }];
  const braces: BraceDef[] = [{ id: 'known', bar: 'W', parts: knownIds, place: 'below' }];
  if (b === 100) braces.push({ id: 'all', bar: 'W', parts: wantIds, place: 'above' });
  else braces.push({ id: 'want', bar: 'W', parts: wantIds, place: b > a ? 'below2' : 'above' });
  const ans = b === 100 ? 'all' : 'want';
  const sc: BarScene = {
    board: 'bar', id: p.id, title: `${a}% of ${base} is ${Vs}: ${b === 100 ? 'the whole' : `${b}%`}`, unit: p.unit, perUnit: c,
    bars, braces, givens: p.givens, answer: { brace: ans, value: W }, lines: [], large: true,
    facts: { percent: { per: R.ONE, bars: [{ bar: 'W', base, pct: R.q(100) }] } },
  };
  const knownW = braceWrite('known', p.known, p.unit);
  const ansW = braceWrite(ans, W, p.unit);
  const oneCard = card('1%', R.ONE, c, p.unit);
  if (!knownW || !ansW || !oneCard) return null;
  const solve: BarFrame[] = [
    {
      say: `${Base} is 100 per cent. ${Vs} is ${a} per cent of it.`,
      show: ['W'], cut: ['W'], shade: [{ parts: knownIds, tone: 'a' }], write: [knownW, unknown(ans)],
    },
    {
      say: `One per cent is ${Vs} divided by ${a}: ${said(c, p.unit)}.`,
      note: { text: `${Vs} ÷ ${a}`, from: ['brace:known'] },
      card: oneCard,
      ledger: `${Vs} ÷ ${a} = ${cs}`,
      ask: turn(p.id, 'What is one per cent?', [`${Vs} ÷ ${a}`, `${Vs} ÷ 100`],
        `${Vs} is ${a} per cent, so one per cent is ${Vs} shared by ${a}.`),
    },
    {
      say: b === 100 ? `${Base} is 100 per cent: 100 times ${cs} is ${said(W, p.unit)}.` : `${b} per cent is ${b} times ${cs}: ${said(W, p.unit)}.`,
      note: { text: `${b} × ${cs}`, from: ['card'] },
      write: [ansW],
      ledger: `${b} × ${cs} = ${Ws}`,
      ring: ans,
    },
  ];
  const check: BarFrame = { say: `Check: ${a} times ${cs} is ${Vs}. It works.`, ledger: `${a} × ${cs} = ${Vs}`, tick: true };
  sc.lines = [{ kind: 'solve', frames: solve }, { kind: 'check', frames: [check] }];
  return sc;
}
