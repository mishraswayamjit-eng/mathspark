/**
 * Two more mixed stories on the bar board (round three, design/living-maths/boards/mixed-round3.md):
 *   picture  the lesson's own bar: one bar with a whole and parts, some known and some not. The
 *            whole less the parts we know is what is left; shared by how many unknown parts
 *            there are (when more than one), that is one of them. The bar is the lesson's
 *            picture, redrawn true to scale;
 *   bundles  equal numbers of notes or stamps of different values: one of each makes a set,
 *            the set is worth the values together, and the whole amount is that many sets.
 * Every value is exact; a builder returns null when a value is not a whole number or there is
 * no room. barProblems then checks the whole scene, facts included (./facts.ts). Nothing here
 * calls a model.
 */

import * as R from '../build/rational';
import type { Q } from '../build/rational';
import { num } from './arith';
import { BAR_W, LARGE_TYPE, labelWidthIn } from './board';
import { braceWrite, run, turn, unknown, type Base } from './recipes';
import type { BarChip, BarDef, BarFrame, BarPart, BarScale, BarScene, BarUnit, BarWrite, BraceDef } from './types';

function n(v: Q): string {
  return num(v) as string;
}

function partWrite(id: string, v: Q): BarWrite {
  return { at: 'part:' + id, value: v, text: n(v) };
}

function whole(v: Q): boolean {
  return v.d === 1 && v.n > 0;
}

export const YEARS: BarUnit = { prefix: '', suffix: ' years' };

/** How a value is said in a unit: "15 rupees", "87 years", "34". */
function saidIn(v: Q, unit: BarUnit): string {
  if (unit.prefix === '₹') return n(v) + ' rupees';
  if (unit.suffix === ' years') return n(v) + ' years';
  if (unit.suffix === ' p') return n(v) + ' paise';
  return n(v);
}

/** Room a part needs around its label, px. */
const PART_PAD = 8;

// ── The lesson's own bar ────────────────────────────────────────────────────

export interface PictureParams extends Base {
  unit: BarUnit;
  /** The bar's name, short. */
  name: string;
  /** The whole, as the lesson's brace says it. */
  total: Q;
  /** The parts the story gives, all the same value, and how many. */
  known: { value: Q; count: number };
  /** How many equal parts are unknown, and a quiet name for each ("apple", "Suman"). */
  unknownCount: number;
  unknownName?: string;
  /** A person's name on the known part ("Aman"), for the words only. */
  knownName?: string;
  /** Which comes first on the lesson's bar. */
  unknownFirst: boolean;
  /** Ask the child how to find the part (false where the lesson has just asked). */
  ask: boolean;
}

export function buildPicture(p: PictureParams): BarScene | null {
  const { unit, total } = p;
  const k = p.known.count;
  const m = p.unknownCount;
  if (!Number.isInteger(k) || !Number.isInteger(m) || k < 1 || m < 1 || k > 6 || m > 6) return null;
  if (k > 1 && m === 1) return null;
  if (![total, p.known.value].every(whole)) return null;
  const knownSum = R.mul(p.known.value, R.q(k));
  const rest = R.sub(total, knownSum);
  if (R.sign(rest) <= 0) return null;
  const each = R.div(rest, R.q(m));
  if (!whole(each)) return null;

  const knownParts: BarPart[] = Array.from({ length: k }, (_, i) => ({ id: 'k' + i, units: p.known.value }));
  const unknownParts: BarPart[] = Array.from({ length: m }, (_, i) => ({ id: 'u' + i, units: each, ...(p.unknownName ? { name: p.unknownName } : {}) }));
  const parts = p.unknownFirst ? [...unknownParts, ...knownParts] : [...knownParts, ...unknownParts];
  // An unknown part too thin to hold its value: one known part (the only one) is drawn short,
  // with a break mark, never shorter than the rest of the bar together.
  const need = labelWidthIn(n(each), LARGE_TYPE) + PART_PAD;
  if ((BAR_W * R.toNumber(each)) / R.toNumber(total) < need) {
    if (k !== 1) return null;
    const drawn = R.mul(rest, R.q(2));
    if (R.cmp(drawn, p.known.value) >= 0) return null;
    knownParts[0].drawn = drawn;
  }
  const bar: BarDef = { id: 'T', name: p.name, parts };
  const kIds = knownParts.map((x) => x.id);
  const uIds = unknownParts.map((x) => x.id);
  const braces: BraceDef[] = [
    { id: 'ans', bar: 'T', parts: [uIds[0]], place: 'above' },
    { id: 'all', bar: 'T', parts: parts.map((x) => x.id), place: m > 1 ? 'below2' : 'below' },
  ];
  if (m > 1) {
    braces.push({ id: 'rest', bar: 'T', parts: uIds, place: 'below' });
    braces.push({ id: 'kn', bar: 'T', parts: kIds, place: 'below' });
  }
  const sc: BarScene = {
    board: 'bar', id: p.id, title: 'A whole and its parts', unit, perUnit: R.ONE, bars: [bar], braces,
    givens: p.givens, answer: { brace: 'ans', value: each }, lines: [], large: true,
    facts: {
      partWhole: {
        bar: 'T', total, known: kIds, unknown: uIds, wholeBrace: 'all', ansBrace: 'ans',
        ...(m > 1 ? { knownBrace: 'kn', restBrace: 'rest' } : {}),
      },
    },
  };
  const [W, V, KS, RS, E] = [total, p.known.value, knownSum, rest, each].map(n);
  const allW = braceWrite('all', total, unit);
  const ansW = braceWrite('ans', each, unit);
  if (!allW || !ansW) return null;
  const solve: BarFrame[] = [];
  const things = p.unknownName ? (m > 1 ? `${m} ${p.unknownName}s` : `${p.unknownName}'s part`) : (m > 1 ? `the ${m} equal parts` : 'the other part');
  const knownSay = k > 1 ? `${k} parts are ${saidIn(p.known.value, unit)} each` : p.knownName ? `${p.knownName}'s part is ${saidIn(p.known.value, unit)}` : `one part is ${saidIn(p.known.value, unit)}`;
  solve.push({
    say: `The whole bar is ${saidIn(total, unit)}. ${knownSay.charAt(0).toUpperCase() + knownSay.slice(1)}, and ${things} ${m > 1 ? 'are' : 'is'} what we want.`,
    show: ['T'], cut: ['T'], write: [allW, ...kIds.map((id) => partWrite(id, p.known.value)), unknown('ans')],
  });
  let asks = 0;
  if (k > 1) {
    const kw = braceWrite('kn', knownSum, unit);
    if (!kw) return null;
    solve.push({
      say: `${k} parts of ${V}: ${k} times ${V} is ${KS}.`,
      note: { text: `${k} × ${V}`, from: kIds.map((id) => 'part:' + id) }, write: [kw], ledger: `${k} × ${V} = ${KS}`,
    });
  }
  const takeAway: BarFrame = {
    say: m > 1
      ? `Take the parts we know away from the whole: ${W} take away ${KS} is ${RS}, for ${things}.`
      : `Take the part we know away from the whole: ${W} take away ${KS} is ${RS}.`,
    note: { text: `${W} − ${KS}`, from: ['brace:all', k > 1 ? 'brace:kn' : 'part:' + kIds[0]] },
    write: m > 1 ? [braceWrite('rest', rest, unit) as BarWrite] : [ansW, partWrite(uIds[0], each)],
    ledger: `${W} − ${KS} = ${RS}`,
    ...(m > 1 ? {} : { ring: 'ans' }),
  };
  if (m > 1 && !takeAway.write?.[0]) return null;
  if (p.ask) {
    takeAway.ask = turn(p.id, m > 1 ? `What is left for ${things}?` : 'How do we find the missing part?', [`${W} − ${KS}`, `${W} + ${KS}`],
      `The whole bar is ${W} and the part we know is ${KS}. Take the part we know away from the whole.`);
    asks++;
  }
  solve.push(takeAway);
  if (m > 1) {
    const share: BarFrame = {
      say: `${things.charAt(0).toUpperCase() + things.slice(1)} are equal parts, so share ${RS} between ${m}: ${RS} divided by ${m} is ${E}.`,
      note: { text: `${RS} ÷ ${m}`, from: ['brace:rest'] }, write: [ansW, ...uIds.map((id) => partWrite(id, each))],
      ledger: `${RS} ÷ ${m} = ${E}`, ring: 'ans',
    };
    if (asks < 2) {
      share.ask = turn(p.id, `What is one of them?`, [`${RS} ÷ ${m}`, `${RS} − ${m}`],
        `The ${RS} is shared equally between ${m} parts, so we divide by ${m}.`);
    }
    solve.push(share);
  }
  const check: BarFrame = m > 1
    ? { say: `Check: ${m} parts of ${E} and the ${KS} make ${W}, the whole bar. It works.`, ledger: `${m} × ${E} + ${KS} = ${W}`, tick: true }
    : { say: `Check: ${KS} and ${E} make ${W}, the whole bar. It works.`, ledger: `${KS} + ${E} = ${W}`, tick: true };
  sc.lines = [{ kind: 'solve', frames: solve }, { kind: 'check', frames: [check] }];
  return sc;
}

// ── Equal numbers of notes or stamps ────────────────────────────────────────

export interface BundlesParams extends Base {
  unit: BarUnit;
  /** What is bundled: "notes", "stamps". */
  what: string;
  /** The values, in the story's order (₹5, ₹10, ₹20). */
  items: Q[];
  /** The whole amount, in the same unit as the items. */
  total: Q;
  /** The question asks for the number of each kind (so the sets are the answer). */
  eachKind: boolean;
  ask: boolean;
}

export function buildBundles(p: BundlesParams): BarScene | null {
  const { unit, items, total } = p;
  if (items.length < 2 || items.length > 4 || !items.every(whole) || !whole(total)) return null;
  if (new Set(items.map((x) => n(x))).size !== items.length) return null;
  const set = items.reduce((t, x) => R.add(t, x), R.ZERO);
  const sets = R.div(total, set);
  if (!whole(sets) || R.toNumber(sets) < 2) return null;
  const count = R.toNumber(sets);
  const SET: BarScale = { id: 'one', perUnit: R.ONE };
  const ALL: BarScale = { id: 'all', perUnit: set };
  const setParts: BarPart[] = items.map((v, i) => ({ id: 'i' + i, units: v }));
  const allParts = run('s', count, R.ONE);
  const bars: BarDef[] = [
    { id: 'S', name: 'One set', parts: setParts, scale: 'one' },
    { id: 'A', name: 'All', parts: allParts, scale: 'all' },
  ];
  const braces: BraceDef[] = [
    { id: 'set', bar: 'S', parts: setParts.map((x) => x.id), place: 'above' },
    { id: 'all', bar: 'A', parts: allParts.map((x) => x.id), place: 'above' },
  ];
  const chips: BarChip[] = [{ id: 'sets', prefix: '', suffix: ' sets' }];
  const sc: BarScene = {
    board: 'bar', id: p.id, title: `Equal numbers of ${p.what}, in sets`, unit, perUnit: R.ONE, bars, braces,
    givens: p.givens, answer: { brace: 'chip:sets', value: sets }, lines: [], large: true, scales: [SET, ALL], chips,
    facts: { bundles: { set: 'S', all: 'A', items, setBrace: 'set', allBrace: 'all', chip: 'sets' } },
  };
  const vs = items.map(n);
  const S = n(set);
  const T = n(total);
  const C = n(sets);
  const setW = braceWrite('set', set, unit);
  const allW = braceWrite('all', total, unit);
  if (!setW || !allW) return null;
  const listSaid = vs.length === 2 ? `${vs[0]} and ${vs[1]}` : `${vs.slice(0, -1).join(', ')} and ${vs[vs.length - 1]}`;
  const solve: BarFrame[] = [
    {
      say: `There are equal numbers of each kind, so bundle them into sets: one of each, ${listSaid} ${unit.prefix === '₹' ? 'rupees' : 'paise'}, in every set.`,
      show: ['S'], cut: ['S'], write: [...items.map((v, i) => partWrite('i' + i, v)), unknown('set')],
    },
  ];
  const sum: BarFrame = {
    say: `One set is worth ${vs.join(' plus ')}, which is ${saidIn(set, unit)}.`,
    note: { text: vs.join(' + '), from: items.map((_, i) => 'part:i' + i) }, write: [setW], ledger: `${vs.join(' + ')} = ${S}`,
  };
  solve.push(sum);
  solve.push({ say: `All of them together are ${saidIn(total, unit)}, made of sets of ${S}.`, show: ['A'], write: [allW] });
  const count1: BarFrame = {
    say: `How many sets of ${S} make ${T}? ${T} divided by ${S} is ${C}: ${C} sets.`,
    note: { text: `${T} ÷ ${S}`, from: ['brace:all', 'brace:set'] }, cut: ['A'],
    chip: { id: 'sets', value: sets, text: `${C} sets` }, ledger: `${T} ÷ ${S} = ${C}`, ring: 'chip:sets',
  };
  if (p.eachKind) count1.say += ` Each set has one of each kind, so ${C} ${p.what} of each kind.`;
  if (p.ask) {
    count1.ask = turn(p.id, `How many sets make ${T}?`, [`${T} ÷ ${S}`, `${T} ÷ ${items.length}`],
      `Each set is worth ${S}, so we count how many times ${S} fits into ${T}.`);
  }
  solve.push(count1);
  const check: BarFrame = { say: `Check: ${C} sets of ${S} make ${T}. It works.`, ledger: `${C} × ${S} = ${T}`, tick: true };
  sc.lines = [{ kind: 'solve', frames: solve }, { kind: 'check', frames: [check] }];
  return sc;
}

