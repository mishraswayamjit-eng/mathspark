/**
 * Recipes: one small generator per question shape, each turning a few exact numbers
 * (read from the lesson by fromLesson.ts) into a bar scene. Every value is worked out
 * here again in exact fractions; a recipe returns null when a value would not be a
 * tidy decimal or the picture would not fit a phone. The truth rules (checks.ts) then
 * check the whole scene. Nothing here calls a model. Client-safe.
 *
 * Shapes: ratio share, per cent of a number, profit or loss per cent to a selling price,
 * simple interest (interest or amount), unit cost, equal bags in grams, a : b = c : x.
 */

import * as R from '../build/rational';
import type { Q } from '../build/rational';
import type { TapeTone } from '../tape/layout';
import { num, withUnit } from './arith';
import { MIN_PART_PX } from '../tape/layout';
import { BAR_W, FIRST_TYPE, barLayout, breakMarkXIn, fitsPartIn, labelWidthIn, perUnitOf, typeOf, type BarType } from './board';
import { barProblems } from './checks';
import type { BarAsk, BarCard, BarDef, BarFrame, BarPart, BarScene, BarUnit, BarWrite, BraceDef } from './types';

export const RUPEES: BarUnit = { prefix: '₹', suffix: '' };
export const COUNT: BarUnit = { prefix: '', suffix: '' };
export const GRAMS: BarUnit = { prefix: '', suffix: ' g' };

/** The most equal parts drawn one by one; a longer run is drawn short (three, a gap, the last). */
export const MAX_DRAWN = 12;

// ── Small helpers ────────────────────────────────────────────────────────────

export function hash(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
  return h;
}

/**
 * n equal parts of `size`, ids prefix0…; a run longer than MAX_DRAWN is drawn short: three
 * parts, a gap, the last. The gap is drawn as long as the four parts together (with a break
 * mark), not at its full size, so the drawn parts stay wide enough to hold their values.
 */
export function run(prefix: string, n: number, size: Q): BarPart[] {
  if (n <= MAX_DRAWN) return Array.from({ length: n }, (_, i) => ({ id: prefix + i, units: size }));
  return [
    { id: prefix + 0, units: size },
    { id: prefix + 1, units: size },
    { id: prefix + 2, units: size },
    { id: prefix + 'gap', units: R.mul(size, R.q(n - 4)), gap: n - 4, drawn: R.mul(size, R.q(4)) },
    { id: prefix + (n - 1), units: size },
  ];
}

/** A year of interest narrower than this is hard to read on a phone, in px. */
const READABLE_PX = 24;

/**
 * How long the principal is drawn next to `years` parts of one unit each (its true size is
 * 100 ÷ rate units): its size when every year part is readable; otherwise shorter, with a break
 * mark, so each year part is wide enough for its value, but never shorter than the years
 * together. Undefined: drawn at its size.
 */
function principalDrawn(principalUnits: Q, years: number, yearText: string, principalText: string, t: BarType = FIRST_TYPE): Q | undefined {
  const want = Math.max(READABLE_PX, labelWidthIn(yearText, t));
  if (BAR_W / R.toNumber(R.add(principalUnits, R.q(years))) >= want) return undefined;
  const d = Math.max(years, Math.floor(BAR_W / want) - years);
  if (d >= R.toNumber(principalUnits)) return undefined;
  // The principal keeps its value and a break mark beside it.
  const w = Math.round((d * BAR_W) / (d + years));
  return fitsPartIn(principalText, w, t) && breakMarkXIn(w, principalText, t) !== null ? R.q(d) : undefined;
}

/** A child's turn: the right choice first in `choices`, placed by the question id so it moves about. */
export function turn(qid: string, prompt: string, choices: string[], ifNot: string, lopsided?: Record<number, { brace: string; perUnit: Q }>): BarAsk {
  const shift = hash(qid + prompt) % choices.length;
  const order = choices.map((_, i) => (i + shift) % choices.length);
  const placed = order.map((i) => choices[i]);
  const ask: BarAsk = { prompt, choices: placed, answer: order.indexOf(0), ifNot };
  if (lopsided) {
    const out: Record<number, { brace: string; perUnit: Q }> = {};
    for (const [k, v] of Object.entries(lopsided)) out[order.indexOf(Number(k))] = v;
    ask.lopsided = out;
  }
  return ask;
}

/** A lopsided entry only when the broken value can be written. */
export function lop(brace: string, perUnit: Q | null): { brace: string; perUnit: Q } | undefined {
  return perUnit && num(perUnit) !== null ? { brace, perUnit } : undefined;
}

export function card(label: string, units: Q, perUnit: Q, unit: BarUnit, from?: string[]): BarCard | null {
  const value = R.mul(units, perUnit);
  const v = withUnit(value, unit);
  if (v === null) return null;
  return { label, units, value, text: label + ' = ' + v, from };
}

export function braceWrite(id: string, value: Q, unit: BarUnit, from?: string[]): BarWrite | null {
  const t = withUnit(value, unit);
  return t === null ? null : { at: 'brace:' + id, value, text: t, from };
}

export const unknown = (id: string): BarWrite => ({ at: 'brace:' + id, text: '?' });

/** How a value is said: "15 rupees", "10750 grams", "13". */
export function said(v: Q, unit: BarUnit): string {
  const n = num(v) ?? '';
  if (unit.prefix === '₹') return n + ' rupees';
  if (unit.suffix === ' g') return n + ' grams';
  return n;
}

/** Labels for these parts with their values, from the card; null when any would not fit. */
export function fill(skeleton: BarScene, ids: string[]): BarWrite[] | null {
  const layout = barLayout(skeleton);
  const tier = typeOf(skeleton);
  const writes: BarWrite[] = [];
  for (const id of ids) {
    const bar = skeleton.bars.find((b) => b.parts.some((x) => x.id === id));
    const p = bar?.parts.find((x) => x.id === id);
    const g = layout.bars.flatMap((b) => b.parts).find((x) => x.id === id);
    if (!bar || !p || !g || p.gap !== undefined) continue;
    const v = R.mul(p.units, perUnitOf(skeleton, bar.id));
    const t = num(v);
    if (t === null || !fitsPartIn(t, g.w, tier)) return null;
    writes.push({ at: 'part:' + id, value: v, text: t, from: ['card'] });
  }
  return writes.length > 0 ? writes : null;
}

export interface Base {
  id: string;
  givens: number[];
  /** Large type on a phone (the money and mixed recipes): every number a child reads at least 20px. */
  large?: boolean;
}

function scene(b: Base, title: string, unit: BarUnit, perUnit: Q, bars: BarDef[], braces: BraceDef[], answer: { brace: string; value: Q }): BarScene {
  const sc: BarScene = { board: 'bar', id: b.id, title, unit, perUnit, bars, braces, givens: b.givens, answer, lines: [] };
  if (b.large) sc.large = true;
  return sc;
}

// ── Ratio share: T in the ratio a : b ────────────────────────────────────────

export interface RatioParams extends Base {
  total: Q;
  a: number;
  b: number;
  /** Which share is worked out: the first (a) or second (b). */
  want: 'a' | 'b';
  names: [string, string];
  unit: BarUnit;
}

export function buildRatio(p: RatioParams): BarScene | null {
  const { a, b, total, unit } = p;
  if (!Number.isInteger(a) || !Number.isInteger(b) || a < 1 || b < 1 || a > MAX_DRAWN || b > MAX_DRAWN) return null;
  const s = a + b;
  const one = R.div(total, R.q(s));
  if (num(one) === null) return null;
  const bars: BarDef[] = [
    { id: 'A', name: p.names[0], parts: run('a', a, R.ONE) },
    { id: 'B', name: p.names[1], parts: run('b', b, R.ONE) },
  ];
  const braces: BraceDef[] = [
    { id: 'tA', bar: 'A', parts: bars[0].parts.map((x) => x.id), place: 'below' },
    { id: 'tB', bar: 'B', parts: bars[1].parts.map((x) => x.id), place: 'below' },
  ];
  const wantBrace = p.want === 'a' ? 'tA' : 'tB';
  const otherBrace = p.want === 'a' ? 'tB' : 'tA';
  const k = p.want === 'a' ? a : b;
  const other = p.want === 'a' ? b : a;
  const value = R.mul(R.q(k), one);
  const otherValue = R.mul(R.q(other), one);
  const sc = scene(p, `${num(total)} in the ratio ${a} : ${b}`, unit, one, bars, braces, { brace: wantBrace, value });
  const T = num(total) as string;
  const u = num(one) as string;
  const allCard = card('All', R.q(s), one, unit);
  const totalCard = card(s + ' parts', R.q(s), one, unit);
  const unitCard = card('1 part', R.ONE, one, unit, ['card']);
  const fills = fill(sc, [...bars[0].parts, ...bars[1].parts].map((x) => x.id));
  const wantW = braceWrite(wantBrace, value, unit);
  const otherW = braceWrite(otherBrace, otherValue, unit);
  if (!allCard || !totalCard || !unitCard || !wantW || !otherW) return null;
  const wantSay = p.want === 'a' ? 'top' : 'bottom';
  const otherSay = p.want === 'a' ? 'bottom' : 'top';

  const solve: BarFrame[] = [
    { say: `Two bars, one for each share. Together they make ${said(total, unit)}.`, show: ['A', 'B'], card: allCard, write: [unknown('tA'), unknown('tB')] },
    { say: `The top share is ${a} equal ${a === 1 ? 'part' : 'parts'}.`, ...(a > 1 ? { cut: ['A'] } : {}) },
    { say: `The bottom share is ${b} ${b === 1 ? 'part' : 'parts'}. Every part is the same size.`, ...(b > 1 ? { cut: ['B'] } : {}) },
    {
      say: `${a} and ${b} make ${s} parts, and all ${s} parts together are ${said(total, unit)}.`,
      card: totalCard,
      ledger: `${a} + ${b} = ${s}`,
      ask: turn(p.id, 'How many equal parts are there altogether?', [s, ...Array.from(new Set([Math.max(a, b), a * b, s + 1, s + 2])).filter((n) => n !== s).slice(0, 2)].map((n) => `${n} parts`),
        `Count every part, in both bars. ${a} and ${b} together make ${s} parts.`),
    },
    {
      say: `One part is ${T} shared by ${s}. That is ${u}.`,
      note: { text: `${T} ÷ ${s}`, from: ['card'] },
      card: { ...unitCard, from: undefined },
      ledger: `${T} ÷ ${s} = ${u}`,
      ask: turn(p.id, 'What is one part worth?', [`${T} ÷ ${s}`, `${T} ÷ ${Math.max(a, b)}`],
        `The ${T} fills all ${s} parts, not just one bar. So we share ${T} by ${s}.`),
    },
  ];
  if (fills) solve.push({ say: `Every part is ${u}.`, write: fills });
  solve.push({
    say: `The ${wantSay} share is ${k} ${k === 1 ? 'part' : 'parts'} of ${u}: that makes ${said(value, unit)}.`,
    ...(k > 1 ? { note: { text: `${k} × ${u}`, from: ['card'] }, ledger: `${k} × ${u} = ${num(value)}` } : {}),
    write: [k > 1 ? wantW : { ...wantW, from: ['card'] }],
    ring: wantBrace,
  });
  const check: BarFrame[] = [
    {
      say: `Check: the ${otherSay} share is ${other} ${other === 1 ? 'part' : 'parts'} of ${u}, which is ${said(otherValue, unit)}.`,
      ...(other > 1 ? { note: { text: `${other} × ${u}`, from: ['card'] }, ledger: `${other} × ${u} = ${num(otherValue)}` } : {}),
      write: [other > 1 ? otherW : { ...otherW, from: ['card'] }],
    },
    {
      say: `${num(p.want === 'a' ? value : otherValue)} and ${num(p.want === 'a' ? otherValue : value)} make ${T}, just what we started with.`,
      ledger: `${num(p.want === 'a' ? value : otherValue)} + ${num(p.want === 'a' ? otherValue : value)} = ${T}`,
      tick: true,
    },
  ];
  sc.lines = [{ kind: 'solve', frames: solve }, { kind: 'check', frames: check }];
  return sc;
}

// ── Per cent: P% of N, and profit or loss per cent to a selling price ────────

export interface PercentParams extends Base {
  base: Q;
  pct: number;
  /** Parts in the whole bar: 10 (the 10% route, halved for 5%), or 100 ÷ P for 50% and 25%. */
  k: number;
  unit: BarUnit;
  kind: 'of' | 'profit' | 'loss';
  /** Bar name for a plain per cent: "Whole", "Marks". */
  name?: string;
}

interface PctShape {
  /** Full parts in P%, and whether a half part is added. */
  m: number;
  half: boolean;
  partPct: number;
}

function pctShape(pct: number, k: number): PctShape | null {
  if (!Number.isInteger(pct) || pct <= 0 || pct >= 100) return null;
  const partPct = 100 / k;
  if (!Number.isInteger(partPct)) return null;
  if (k !== 10 && pct % partPct !== 0) return null;
  const m = Math.floor(pct / partPct);
  const rest = pct - m * partPct;
  if (rest !== 0 && !(k === 10 && rest === 5)) return null;
  return { m, half: rest === 5, partPct };
}

/** The whole bar: k parts, with part m cut in two when a half is needed. Ids prefix0…, halves prefix<m>a/b. */
function pctParts(prefix: string, k: number, shape: PctShape): BarPart[] {
  const out: BarPart[] = [];
  for (let i = 0; i < k; i++) {
    if (shape.half && i === shape.m) {
      out.push({ id: `${prefix}${i}a`, units: R.q(1, 2) }, { id: `${prefix}${i}b`, units: R.q(1, 2) });
    } else out.push({ id: prefix + i, units: R.ONE });
  }
  return out;
}

/** "2 × 50 + 25", "50", or null when there is nothing to work out (one part straight from the card). */
function partsSum(m: number, t: string, half: string | null): string | null {
  const terms: string[] = [];
  if (m > 1) terms.push(`${m} × ${t}`);
  else if (m === 1) terms.push(t);
  if (half !== null) terms.push(half);
  if (terms.length === 1 && m <= 1) return null;
  return terms.join(' + ');
}

function pctWords(shape: PctShape): string {
  const { m, half } = shape;
  if (m === 0) return 'half a part';
  const parts = `${m} ${m === 1 ? 'part' : 'parts'}`;
  return half ? `${parts} and a half` : parts;
}

/**
 * A per cent scene. When the cost bar's parts are too narrow for their values (a profit of
 * 30 or 40 per cent puts 13 or 14 parts on the selling bar), one cost part gets a brace of its
 * own with its value, so the child still sees what each part is worth; if that brace would
 * not sit cleanly, the scene is built without it, as before.
 */
export function buildPercent(p: PercentParams): BarScene | null {
  const withBrace = buildPercentWith(p, true);
  if (withBrace && barProblems(withBrace).length === 0) return withBrace;
  return buildPercentWith(p, false);
}

function buildPercentWith(p: PercentParams, onePart: boolean): BarScene | null {
  const shape = pctShape(p.pct, p.k);
  if (!shape) return null;
  if (p.kind === 'loss' && (shape.m >= p.k || (shape.m === p.k - 1 && shape.half))) return null;
  const { unit } = p;
  const tenth = R.div(p.base, R.q(p.k));
  const halfV = R.div(tenth, R.q(2));
  if (num(tenth) === null || (shape.half && num(halfV) === null)) return null;
  const partPct = shape.partPct;
  const value = R.div(R.mul(p.base, R.q(p.pct)), R.q(100));
  if (num(value) === null) return null;
  const N = num(p.base) as string;
  const t = num(tenth) as string;
  const h = num(halfV) as string;
  const V = num(value) as string;
  const pctCard = card(`${partPct}%`, R.ONE, tenth, unit);
  if (!pctCard) return null;

  // The first move's question: what one part (10%, or 25%, 50%) is.
  const askPart = (brace: string) => turn(
    p.id,
    `What is ${partPct} per cent of ${N}?`,
    p.k === 10 ? [`${N} ÷ 10`, `${N} ÷ 100`] : [`${N} ÷ ${p.k}`, `${N} ÷ ${partPct}`],
    p.k === 10
      ? `10 per cent is one part out of 10, so we share ${N} by 10.`
      : `${partPct} per cent is one part out of ${p.k}, so we share ${N} by ${p.k}.`,
    { 1: lop(brace, p.k === 10 ? R.div(p.base, R.q(100)) : R.div(p.base, R.q(partPct))) as { brace: string; perUnit: Q } },
  );
  /** Half a part: the card becomes the 5% fact, worked out from the 10% card. */
  const halfFrame = (): BarFrame | null => {
    const c = card('5%', R.q(1, 2), tenth, unit);
    if (!c) return null;
    return {
      say: `Half a part is 5 per cent: ${t} shared by 2 is ${said(halfV, unit)}.`,
      note: { text: `${t} ÷ 2`, from: ['card'] },
      card: c,
      ledger: `${t} ÷ 2 = ${h}`,
    };
  };
  const cutSay = p.k === 10
    ? `Cut it into 10 equal parts. Each part is 10 per cent${shape.half ? ', and one part is cut in half' : ''}.`
    : `Cut it into ${p.k} equal parts. Each part is ${partPct} per cent.`;
  const cardFrame = (brace: string): BarFrame => {
    const ask = askPart(brace);
    if (ask.lopsided && Object.values(ask.lopsided).some((x) => !x)) delete ask.lopsided;
    return {
      say: `${partPct} per cent is ${N} shared by ${p.k}. That is ${said(tenth, unit)}.`,
      note: { text: `${N} ÷ ${p.k}`, from: ['brace:' + brace] },
      card: pctCard,
      ledger: `${N} ÷ ${p.k} = ${t}`,
      ask,
    };
  };

  if (p.kind === 'of') {
    const parts = pctParts('w', p.k, shape);
    const wantIds = parts.slice(0, shape.m + (shape.half ? 1 : 0)).map((x) => x.id);
    const restIds = parts.slice(wantIds.length).map((x) => x.id);
    const halfId = shape.half ? `w${shape.m}a` : null;
    const bars: BarDef[] = [{ id: 'W', name: p.name ?? 'Whole', parts }];
    const braces: BraceDef[] = [
      { id: 'all', bar: 'W', parts: parts.map((x) => x.id), place: 'above' },
      { id: 'want', bar: 'W', parts: wantIds, place: 'below' },
      { id: 'rest', bar: 'W', parts: restIds, place: 'below' },
    ];
    const sc = scene(p, `${p.pct}% of ${N}`, unit, tenth, bars, braces, { brace: 'want', value });
    const rest = R.sub(p.base, value);
    const allW = braceWrite('all', p.base, unit);
    const wantW = braceWrite('want', value, unit);
    const restW = braceWrite('rest', rest, unit);
    if (!allW || !wantW || !restW) return null;
    const fullIds = parts.filter((x) => R.eq(x.units, R.ONE)).map((x) => x.id);
    const fills = fill(sc, fullIds);
    const solve: BarFrame[] = [
      { say: `The whole bar is ${said(p.base, unit)}. That is 100 per cent.`, show: ['W'], write: [allW] },
      { say: cutSay, cut: ['W'] },
      cardFrame('all'),
    ];
    if (fills) solve.push({ say: `Every part is ${said(tenth, unit)}.`, write: fills });
    if (halfId && shape.m > 0) {
      const hf = halfFrame();
      if (!hf) return null;
      solve.push(hf);
    }
    solve.push({ say: `${p.pct} per cent is ${pctWords(shape)}.`, shade: [{ parts: wantIds, tone: 'a' }], write: [unknown('want')] });
    const sum = shape.m === 0 ? `${t} ÷ 2` : partsSum(shape.m, t, shape.half ? h : null);
    const wantFrom = ['card'];
    solve.push({
      say: shape.m === 0
        ? `5 per cent is half a part: ${t} shared by 2 is ${said(value, unit)}.`
        : shape.half
          ? `${pctWords(shape)}: ${sum ? 'that makes' : 'that is'} ${said(value, unit)}.`
          : `${shape.m} ${shape.m === 1 ? 'part' : 'parts'} of ${t} ${shape.m === 1 ? 'is' : 'make'} ${said(value, unit)}.`,
      ...(sum ? { note: { text: sum, from: wantFrom }, ledger: `${sum} = ${V}` } : {}),
      write: [sum ? wantW : { ...wantW, from: wantFrom }],
      ring: 'want',
    });
    // The check: the other parts, and the two together make the whole.
    const restFull = restIds.filter((id) => !id.endsWith('b')).length;
    const restHalf = restIds.some((id) => id.endsWith('b'));
    const restSum = partsSum(restFull, t, restHalf ? h : null);
    const restCount = restFull + (restHalf ? 1 : 0);
    const check: BarFrame[] = [
      {
        say: restHalf
          ? `Check: the other ${restFull} parts and a half make ${said(rest, unit)}.`
          : `Check: the other ${restCount} ${restCount === 1 ? 'part is' : 'parts are'} ${said(rest, unit)}.`,
        ...(restSum ? { note: { text: restSum, from: ['card'] }, ledger: `${restSum} = ${num(rest)}` } : {}),
        write: [restSum ? restW : { ...restW, from: ['card'] }],
      },
      { say: `${V} and ${num(rest)} make ${N}, the whole bar. It checks out.`, ledger: `${V} + ${num(rest)} = ${N}`, tick: true },
    ];
    if (restHalf && !shape.half) return null;
    sc.lines = [{ kind: 'solve', frames: solve }, { kind: 'check', frames: check }];
    return sc;
  }

  // Profit or loss: a cost bar, and a selling bar under it on the same scale.
  const profit = p.kind === 'profit';
  const sp = profit ? R.add(p.base, value) : R.sub(p.base, value);
  if (num(sp) === null || R.sign(sp) <= 0) return null;
  const S = num(sp) as string;
  // Cost parts: for a loss the half sits where the kept part ends, so the taken parts are the last ones.
  const keepUnits = profit ? null : R.sub(R.q(p.k), R.div(R.q(p.pct), R.q(partPct)));
  const lossShape: PctShape | null = profit ? null : { m: Math.floor(R.toNumber(keepUnits as Q)), half: shape.half, partPct };
  const cost = pctParts('c', p.k, profit ? shape : (lossShape as PctShape));
  const halfCost = shape.half ? (profit ? `c${shape.m}a` : `c${(lossShape as PctShape).m}b`) : null;
  const takenIds = profit ? [] : cost.slice(cost.findIndex((x) => x.id === (halfCost ?? 'c' + (lossShape as PctShape).m))).map((x) => x.id);
  const selling: BarPart[] = profit
    ? [...run('s', p.k, R.ONE), ...Array.from({ length: shape.m }, (_, i) => ({ id: 'e' + i, units: R.ONE })), ...(shape.half ? [{ id: 'eh', units: R.q(1, 2) }] : [])]
    : [...Array.from({ length: (lossShape as PctShape).m }, (_, i) => ({ id: 's' + i, units: R.ONE })), ...(shape.half ? [{ id: 'sh', units: R.q(1, 2) }] : [])];
  if (selling.length > 16 || cost.length > 16) return null;
  const extraIds = selling.filter((x) => x.id.startsWith('e')).map((x) => x.id);
  const bars: BarDef[] = [
    { id: 'C', name: 'Cost', parts: cost },
    { id: 'S', name: 'Selling', parts: selling },
  ];
  const braces: BraceDef[] = [{ id: 'cost', bar: 'C', parts: cost.map((x) => x.id), place: 'above' }];
  if (profit) {
    braces.push({ id: 'gain', bar: 'S', parts: extraIds, place: 'below' });
    braces.push({ id: 'sell', bar: 'S', parts: selling.map((x) => x.id), place: 'below2' });
  } else {
    braces.push({ id: 'loss', bar: 'C', parts: takenIds, place: 'below' });
    braces.push({ id: 'sell', bar: 'S', parts: selling.map((x) => x.id), place: 'below' });
  }
  const sc = scene(p, `${profit ? 'Profit' : 'Loss'} of ${p.pct}% on ${N}`, unit, tenth, bars, braces, { brace: 'sell', value: sp });
  const costW = braceWrite('cost', p.base, unit);
  const diffId = profit ? 'gain' : 'loss';
  const diffW = braceWrite(diffId, value, unit);
  const sellW = braceWrite('sell', sp, unit);
  if (!costW || !diffW || !sellW) return null;
  const fullCost = cost.filter((x) => R.eq(x.units, R.ONE)).map((x) => x.id);
  const fills = fill(sc, fullCost);
  const word = profit ? 'profit' : 'loss';
  const solve: BarFrame[] = [
    { say: `The cost price is ${said(p.base, unit)}. That is 100 per cent.`, show: ['C'], write: [costW] },
    { say: cutSay, cut: ['C'] },
    cardFrame('cost'),
  ];
  if (fills) solve.push({ say: `Every part is ${said(tenth, unit)}.`, write: fills });
  else if (onePart && fullCost.length > 0 && !(takenIds.length === 1 && fullCost.includes(takenIds[0]))) {
    // Too narrow to write in: the first cost part gets a brace of its own, under the bar
    // (not when the loss is one whole part: its brace already shows what a part is worth).
    const partW = braceWrite('one', tenth, unit, ['card']);
    if (partW) {
      braces.push({ id: 'one', bar: 'C', parts: [fullCost[0]], place: 'below' });
      solve.push({ say: `Every part is ${said(tenth, unit)}.`, write: [partW] });
    }
  }
  if (halfCost) {
    const hf = halfFrame();
    if (!hf) return null;
    solve.push(hf);
  }
  const diffSum = shape.m === 0 ? null : partsSum(shape.m, t, shape.half ? h : null);
  const diffFrom = ['card'];
  const diffFrame: BarFrame = {
    say: `${pctWords(shape)} ${shape.m === 1 && !shape.half ? 'is' : 'make'} ${said(value, unit)}: that is the ${word}.`,
    ...(diffSum ? { note: { text: diffSum, from: diffFrom }, ledger: `${diffSum} = ${V}` } : {}),
    write: [diffSum ? diffW : { ...diffW, from: diffFrom }],
  };
  const sellAsk = turn(p.id, 'How do we find the selling price?', profit ? [`${N} + ${V}`, `${N} − ${V}`] : [`${N} − ${V}`, `${N} + ${V}`],
    profit
      ? `A profit means we sell for more than we paid, so we add it on: ${N} + ${V}.`
      : `A loss means we sell for less than we paid, so we take it away: ${N} − ${V}.`);
  const sellFrame: BarFrame = {
    say: `${N} ${profit ? 'and' : 'take away'} ${V} ${profit ? 'make' : 'is'} ${said(sp, unit)}: the selling price.`,
    note: { text: `${N} ${profit ? '+' : '−'} ${V}`, from: ['brace:cost', 'brace:' + diffId] },
    write: [sellW],
    ledger: `${N} ${profit ? '+' : '−'} ${V} = ${S}`,
    ring: 'sell',
    ask: sellAsk,
  };
  if (profit) {
    const extraFill = fill(sc, extraIds.filter((id) => id !== 'eh'));
    solve.push(
      { say: 'The selling price is the whole cost price, and the profit on the end.', show: ['S'], cut: ['S'], write: [unknown('sell')] },
      {
        say: `A profit of ${p.pct} per cent is ${pctWords(shape)} more on the end.`,
        shade: [{ parts: extraIds, tone: 'b' }],
        write: [unknown('gain'), ...(extraFill ?? [])],
      },
      diffFrame,
      sellFrame,
    );
  } else {
    solve.push(
      { say: `A loss of ${p.pct} per cent takes away ${pctWords(shape)}.`, shade: [{ parts: takenIds, tone: 'taken' }], write: [unknown('loss')] },
      diffFrame,
      {
        say: `The selling price is what is left.`,
        show: ['S'],
        ...(selling.length > 1 ? { cut: ['S'] } : {}),
        write: [unknown('sell'), ...(fills ? fill(sc, selling.filter((x) => R.eq(x.units, R.ONE)).map((x) => x.id)) ?? [] : [])],
      },
      sellFrame,
    );
  }
  // The check: count the selling bar's parts.
  const fullSell = selling.filter((x) => R.eq(x.units, R.ONE)).length;
  const halfSell = selling.some((x) => !R.eq(x.units, R.ONE));
  const checkSum = partsSum(fullSell, t, halfSell ? h : null) ?? t;
  if (checkSum === t) return null;
  const check: BarFrame[] = [{
    say: halfSell
      ? `Check: the selling bar is ${fullSell} parts of ${t} and a half part of ${h}. Together they make ${S}.`
      : `Check: the selling bar is ${fullSell} parts of ${said(tenth, unit)}. ${fullSell} times ${t} is ${S}.`,
    ledger: `${checkSum} = ${S}`,
    tick: true,
  }];
  sc.lines = [{ kind: 'solve', frames: solve }, { kind: 'check', frames: check }];
  return sc;
}

// ── Simple interest: interest, or amount ─────────────────────────────────────

export interface InterestParams extends Base {
  principal: Q;
  rate: number;
  years: number;
  /** 'interest': the interest only; 'amount': principal and interest together. */
  ask: 'interest' | 'amount';
}

export function buildInterest(p: InterestParams): BarScene | null {
  const { principal, rate, years } = p;
  if (!Number.isInteger(rate) || rate < 1 || rate > 50 || !Number.isInteger(years) || years < 1 || years > MAX_DRAWN) return null;
  const onePct = R.div(principal, R.q(100));
  const year = R.mul(onePct, R.q(rate));
  const interest = R.mul(year, R.q(years));
  const amount = R.add(principal, interest);
  if ([onePct, year, interest, amount].some((v) => num(v) === null)) return null;
  const P = num(principal) as string;
  const o = num(onePct) as string;
  const y = num(year) as string;
  const I = num(interest) as string;
  const A = num(amount) as string;
  const unit = RUPEES;
  const amountQ = p.ask === 'amount';
  const yearsParts = run('y', years, R.ONE);
  const pUnits = R.div(R.q(100), R.q(rate));
  // A year too thin to see even at true size is refused, as before: drawing short is for reading, not for reach.
  if (amountQ && BAR_W / R.toNumber(R.add(pUnits, R.q(years))) < MIN_PART_PX) return null;
  const pDrawn = principalDrawn(pUnits, years, y, P, p.large ? typeOf({ large: true } as BarScene) : FIRST_TYPE);
  const parts: BarPart[] = amountQ ? [{ id: 'p', units: pUnits, ...(pDrawn ? { drawn: pDrawn } : {}) }, ...yearsParts] : yearsParts;
  const bars: BarDef[] = [{ id: 'I', name: amountQ ? 'Amount' : 'Interest', parts }];
  const braces: BraceDef[] = [{ id: 'int', bar: 'I', parts: yearsParts.map((x) => x.id), place: 'below' }];
  if (amountQ) braces.push({ id: 'amt', bar: 'I', parts: parts.map((x) => x.id), place: 'below2' });
  const sc = scene(p, amountQ ? `Amount on ${P} at ${rate}% for ${years} years` : `Interest on ${P} at ${rate}% for ${years} years`,
    unit, year, bars, braces, amountQ ? { brace: 'amt', value: amount } : { brace: 'int', value: interest });
  const pctCard = card('1%', R.div(R.ONE, R.q(rate)), year, unit);
  const yearCard = card('1 year', R.ONE, year, unit, ['card']);
  const intW = braceWrite('int', interest, unit);
  const amtW = braceWrite('amt', amount, unit);
  if (!pctCard || !yearCard || !intW || !amtW) return null;
  const fills = fill(sc, yearsParts.map((x) => x.id));
  const yrs = `${years} ${years === 1 ? 'year' : 'years'}`;
  const solve: BarFrame[] = [];
  if (amountQ) {
    solve.push(
      {
        say: `The amount is the ${P} rupees put in, and the interest on top.`,
        show: ['I'],
        write: [unknown('amt')],
      },
      {
        say: `Simple interest adds the same each year: one equal part for each of the ${yrs}.`,
        cut: ['I'],
        shade: [{ parts: yearsParts.map((x) => x.id), tone: 'b' }],
        write: [{ at: 'part:p', value: principal, text: P }, unknown('int')],
      },
    );
  } else {
    solve.push(
      { say: `Simple interest adds the same amount every year. Here are the ${yrs} of interest.`, show: ['I'], write: [unknown('int')] },
      ...(years > 1 ? [{ say: `One equal part for each of the ${yrs}.`, cut: ['I'], shade: [{ parts: yearsParts.map((x) => x.id), tone: 'b' as TapeTone }] }] : []),
    );
  }
  solve.push(
    {
      say: `1 per cent of ${P} rupees is ${P} shared by 100. That is ${o} rupees.`,
      note: { text: `${P} ÷ 100` },
      card: pctCard,
      ledger: `${P} ÷ 100 = ${o}`,
    },
    {
      say: `The rate is ${rate} per cent a year, so 1 year earns ${rate} times ${o}: ${y} rupees.`,
      note: { text: `${rate} × ${o}`, from: ['card'] },
      card: { ...yearCard, from: undefined },
      ledger: `${rate} × ${o} = ${y}`,
      ask: turn(p.id, 'What does 1 year earn?', [`${rate} × ${o}`, `${rate} + ${o}`], `Every 1 per cent is ${o} rupees, and we need ${rate} of them: ${rate} times ${o}.`),
    },
  );
  if (fills) solve.push({ say: `Every year earns ${y} rupees.`, write: fills });
  solve.push({
    say: `${yrs} of ${y} rupees: ${years} times ${y} is ${I} rupees of interest.`,
    ...(years > 1 ? { note: { text: `${years} × ${y}`, from: ['card'] }, ledger: `${years} × ${y} = ${I}` } : {}),
    write: [years > 1 ? intW : { ...intW, from: ['card'] }],
    ...(amountQ ? {} : { ring: 'int' }),
  });
  if (amountQ) {
    solve.push({
      say: `The amount is ${P} and ${I}: ${A} rupees.`,
      note: { text: `${P} + ${I}`, from: ['part:p', 'brace:int'] },
      write: [amtW],
      ledger: `${P} + ${I} = ${A}`,
      ring: 'amt',
      ask: turn(p.id, 'So what is the amount?', [`${P} + ${I}`, `${I}`, `${P} − ${I}`],
        `The interest is only the extra money. The amount is what was put in, plus the interest: ${P} + ${I}.`),
    });
  }
  const check: BarFrame[] = [{
    say: `Check with the rule: ${P} times ${rate} times ${years}, divided by 100, is ${I} too.`,
    ledger: `${P} × ${rate} × ${years} ÷ 100 = ${I}`,
    tick: true,
  }];
  sc.lines = [{ kind: 'solve', frames: solve }, { kind: 'check', frames: check }];
  return sc;
}

// ── Unit cost: n things cost T; one costs? ───────────────────────────────────

export interface UnitCostParams extends Base {
  total: Q;
  count: number;
  unit: BarUnit;
}

export function buildUnitCost(p: UnitCostParams): BarScene | null {
  const { total, count, unit } = p;
  if (!Number.isInteger(count) || count < 2 || count > 24) return null;
  const one = R.div(total, R.q(count));
  if (num(one) === null) return null;
  const T = num(total) as string;
  const u = num(one) as string;
  const parts = run('u', count, R.ONE);
  const bars: BarDef[] = [{ id: 'U', name: 'All', parts }];
  const braces: BraceDef[] = [
    { id: 'all', bar: 'U', parts: parts.map((x) => x.id), place: 'above' },
    { id: 'one', bar: 'U', parts: [parts[0].id], place: 'below' },
  ];
  const sc = scene(p, `${count} cost ${T}`, unit, one, bars, braces, { brace: 'one', value: one });
  const allW = braceWrite('all', total, unit);
  const oneW = braceWrite('one', one, unit, ['card']);
  const c = card('1 part', R.ONE, one, unit);
  if (!allW || !oneW || !c) return null;
  const fills = fill(sc, parts.map((x) => x.id));
  const solve: BarFrame[] = [
    { say: `All ${count} together cost ${said(total, unit)}.`, show: ['U'], write: [allW] },
    { say: `Cut the bar into ${count} equal parts, one for each.`, cut: ['U'] },
    {
      say: `One part is ${T} shared by ${count}. That is ${said(one, unit)}.`,
      note: { text: `${T} ÷ ${count}`, from: ['brace:all'] },
      card: c,
      ledger: `${T} ÷ ${count} = ${u}`,
      ask: turn(p.id, 'How do we find the cost of one?', [`${T} ÷ ${count}`, `${T} − ${count}`, `${T} × ${count}`],
        `${T} is shared equally by all ${count}, so we divide: ${T} ÷ ${count}.`,
        { 2: lop('all', R.mul(total, R.q(count))) as { brace: string; perUnit: Q } }),
    },
  ];
  if (fills) solve.push({ say: `Every part is ${u}.`, write: fills });
  solve.push({ say: `So one costs ${said(one, unit)}.`, write: [oneW], ring: 'one' });
  const check: BarFrame[] = [{ say: `Check: ${count} parts of ${u} make ${T}.`, ledger: `${count} × ${u} = ${T}`, tick: true }];
  sc.lines = [{ kind: 'solve', frames: solve }, { kind: 'check', frames: check }];
  return sc;
}

// ── Equal bags: n bags of a kg b g, in grams ─────────────────────────────────

export interface BagsParams extends Base {
  kg: number;
  g: number;
  count: number;
}

export function buildBags(p: BagsParams): BarScene | null {
  const { kg, g, count } = p;
  if (![kg, g, count].every(Number.isInteger) || count < 2 || count > MAX_DRAWN || g < 0 || g >= 1000) return null;
  const each = R.q(kg * 1000 + g);
  const total = R.mul(each, R.q(count));
  const E = num(each) as string;
  const T = num(total) as string;
  const parts = run('g', count, R.ONE);
  const bars: BarDef[] = [{ id: 'G', name: 'Bags', parts }];
  const braces: BraceDef[] = [{ id: 'all', bar: 'G', parts: parts.map((x) => x.id), place: 'below' }];
  const sc = scene(p, `${count} bags of ${kg} kg ${g} g`, GRAMS, each, bars, braces, { brace: 'all', value: total });
  const c = card('1 bag', R.ONE, each, GRAMS);
  const allW = braceWrite('all', total, GRAMS);
  if (!c || !allW) return null;
  const fills = fill(sc, parts.map((x) => x.id));
  const solve: BarFrame[] = [
    { say: `Put the ${count} bags end to end.`, show: ['G'], write: [unknown('all')] },
    { say: `${count} bags, all the same weight.`, cut: ['G'] },
    {
      say: `1 kilogram is 1000 grams, so ${kg} kilograms and ${g} grams is ${E} grams.`,
      note: { text: `${kg} × 1000 + ${g}` },
      card: c,
      ledger: `${kg} × 1000 + ${g} = ${E}`,
    },
  ];
  if (fills) solve.push({ say: `Every bag is ${E} grams.`, write: fills });
  solve.push({
    say: `${count} bags of ${E} grams: ${count} times ${E} is ${T} grams.`,
    note: { text: `${count} × ${E}`, from: ['card'] },
    write: [allW],
    ledger: `${count} × ${E} = ${T}`,
    ring: 'all',
    ask: turn(p.id, `How do we find all ${count} bags together?`, [`${count} × ${E}`, `${E} + ${count}`],
      `Each of the ${count} bags is ${E} grams, so we need ${E}, ${count} times over: ${count} × ${E}.`),
  });
  const check: BarFrame[] = [{ say: `Check: ${T} grams shared by ${count} bags is ${E} grams each.`, ledger: `${T} ÷ ${count} = ${E}`, tick: true }];
  sc.lines = [{ kind: 'solve', frames: solve }, { kind: 'check', frames: check }];
  return sc;
}

// ── a : b = c : x ────────────────────────────────────────────────────────────

export interface ProportionParams extends Base {
  a: number;
  b: number;
  c: Q;
}

export function buildProportion(p: ProportionParams): BarScene | null {
  const { a, b, c } = p;
  if (!Number.isInteger(a) || !Number.isInteger(b) || a < 1 || b < 1 || a > MAX_DRAWN || b > MAX_DRAWN || a === b) return null;
  const one = R.div(c, R.q(a));
  const x = R.mul(one, R.q(b));
  if (num(one) === null || num(x) === null) return null;
  const C = num(c) as string;
  const u = num(one) as string;
  const X = num(x) as string;
  const bars: BarDef[] = [
    { id: 'A', name: 'First', parts: run('a', a, R.ONE) },
    { id: 'B', name: 'Second', parts: run('b', b, R.ONE) },
  ];
  const braces: BraceDef[] = [
    { id: 'c', bar: 'A', parts: bars[0].parts.map((q) => q.id), place: 'below' },
    { id: 'x', bar: 'B', parts: bars[1].parts.map((q) => q.id), place: 'below' },
  ];
  const sc = scene(p, `${a} : ${b} = ${C} : x`, COUNT, one, bars, braces, { brace: 'x', value: x });
  const cW = braceWrite('c', c, COUNT);
  const xW = braceWrite('x', x, COUNT);
  const cd = card('1 part', R.ONE, one, COUNT);
  if (!cW || !xW || !cd) return null;
  const fills = fill(sc, [...bars[0].parts, ...bars[1].parts].map((q) => q.id));
  const wrong = R.div(c, R.q(b));
  const solve: BarFrame[] = [
    { say: `${a} is to ${b} is the same as ${C} is to x. So ${C} is ${a} equal ${a === 1 ? 'part' : 'parts'}.`, show: ['A'], ...(a > 1 ? { cut: ['A'] } : {}), write: [cW] },
    { say: `And x is ${b} ${b === 1 ? 'part' : 'parts'} of the same size.`, show: ['B'], ...(b > 1 ? { cut: ['B'] } : {}), write: [unknown('x')] },
    {
      say: `One part is ${C} shared by ${a}. That is ${u}.`,
      note: { text: `${C} ÷ ${a}`, from: ['brace:c'] },
      card: cd,
      ledger: `${C} ÷ ${a} = ${u}`,
      ask: turn(p.id, 'What is one part worth?', [`${C} ÷ ${a}`, `${C} ÷ ${b}`],
        `${C} goes with ${a} in the ratio, so ${C} is ${a} parts. We share ${C} by ${a}.`,
        { 1: lop('c', wrong) as { brace: string; perUnit: Q } }),
    },
  ];
  const ask = solve[2].ask as BarAsk;
  if (ask.lopsided && Object.values(ask.lopsided).some((v) => !v)) delete ask.lopsided;
  if (fills) solve.push({ say: `Every part is ${u}.`, write: fills });
  solve.push({
    say: `So x is ${b} parts of ${u}: ${X}.`,
    ...(b > 1 ? { note: { text: `${b} × ${u}`, from: ['card'] }, ledger: `${b} × ${u} = ${X}` } : {}),
    write: [b > 1 ? xW : { ...xW, from: ['card'] }],
    ring: 'x',
  });
  const check: BarFrame[] = [{ say: `Check: ${X} in parts of ${u} is ${b} parts, just as the ratio says.`, ledger: `${X} ÷ ${u} = ${b}`, tick: true }];
  sc.lines = [{ kind: 'solve', frames: solve }, { kind: 'check', frames: check }];
  return sc;
}
