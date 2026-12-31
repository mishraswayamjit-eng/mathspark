/**
 * Recipes for the ratio table: one small generator per family of question shapes, each
 * turning a few exact numbers (read from the lesson by fromLesson.ts) into a scene. Every
 * cell is worked out here again in exact fractions; a recipe returns null when a value would
 * not be a tidy decimal. The truth rules (checks.ts) then check the whole scene, including
 * that it fits a phone. Nothing here calls a model. Client-safe.
 *
 *   unitary   know → one → want, both rows ÷ then × (direct variation): price of one then of
 *             many, with a unit chip first, a split product, how many ones fit, part of one,
 *             a known share of a ratio, sharing three ways, and price of one given (total cost)
 *   bridge    two ratios joined by one person: two unitary tables and a carried cell
 *   inverse   workers and time: the twins have opposite signs; the product never changes
 *   three     two things change, one at a time (three rows)
 */

import * as R from '../build/rational';
import type { Q } from '../build/rational';
import { evalExpr } from '../bar/arith';
import { UNIT_FACTS, type UnitFactId } from '../units';
import { badgeRef, cellRef, colRef } from './board';
import { cellText, num, saidAs } from './format';
import type {
  RatioArrow, RatioAsk, RatioBadge, RatioCell, RatioCol, RatioFrame, RatioRow, RatioScene, RatioSame, RatioTable, RatioWrite,
} from './types';

// ── Small helpers ────────────────────────────────────────────────────────────

function hash(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
  return h;
}

/** Pick one of two phrasings by the question id. */
function pick(id: string, key: string, a: string, b: string): string {
  return hash(id + key) % 2 === 0 ? a : b;
}

export function cap(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

type Lop = { cell: string; value: Q; text: string };

/** A child's turn: the right choice first in `choices`, placed by the question id so it moves about. */
function turn(qid: string, prompt: string, choices: string[], ifNot: string, lopsided?: Record<number, Lop | undefined>): RatioAsk {
  const uniq = Array.from(new Set(choices));
  const shift = hash(qid + prompt) % uniq.length;
  const order = uniq.map((_, i) => (i + shift) % uniq.length);
  const placed = order.map((i) => uniq[i]);
  const ask: RatioAsk = { prompt, choices: placed, answer: order.indexOf(0), ifNot };
  if (lopsided) {
    const out: Record<number, Lop> = {};
    for (const [k, v] of Object.entries(lopsided)) {
      const i = uniq.indexOf(choices[Number(k)]);
      if (v && i > 0) out[order.indexOf(i)] = v;
    }
    if (Object.keys(out).length > 0) ask.lopsided = out;
  }
  return ask;
}

/** What a sum the child might pick would write in a cell, when it can be written. */
function lopOf(cell: string, choice: string, truth: Q, row: RatioRow): Lop | undefined {
  const v = evalExpr(choice);
  if (!v || R.eq(v, truth) || R.sign(v) <= 0) return undefined;
  const text = cellText(v, { money: row.money });
  return text === null ? undefined : { cell, value: v, text };
}

export interface RowSpec {
  name: string;
  unit?: string;
  money?: boolean;
  count: boolean;
  said: string;
  saidOne: string;
}

function row(id: string, s: RowSpec): RatioRow {
  const r: RatioRow = { id, name: s.name, count: s.count, said: s.said, saidOne: s.saidOne };
  if (s.unit) r.unit = s.unit;
  if (s.money) r.money = true;
  return r;
}

/** A person or group in a ratio, as the voice says it: "Kabir", "the girls", "the rest". */
const plural = (name: string) => name === 'the rest' || (/s$/i.test(name) && name.length > 3);
const who = (name: string) => (plural(name) && !name.startsWith('the ') ? `the ${name.toLowerCase()}` : name);
const has = (name: string) => (plural(name) ? 'have' : 'has');
const isAre = (name: string) => (plural(name) ? 'are' : 'is');
/** "Kabir has 90 rupees", "the girls are 260 children". */
const gets = (name: string) => (plural(name) ? 'are' : 'has');

/** A value said with its row's words. */
const sv = (v: Q, r: RowSpec) => saidAs(v, r);
const n = (v: Q) => num(v) as string;

function write(table: string, r: RatioRow, col: RatioCol, value: Q, from?: string[]): RatioWrite | null {
  const text = cellText(value, { money: r.money, part: col.part });
  if (text === null) return null;
  const w: RatioWrite = { at: cellRef(table, r.id, col.id), value, text };
  if (from && from.length) w.from = from;
  return w;
}

const unknown = (table: string, r: string, c: string): RatioWrite => ({ at: cellRef(table, r, c), text: '?' });

function arrowPair(table: string, from: string, to: string, top: RatioRow, bottom: RatioRow, opTop: '×' | '÷', opBottom: '×' | '÷', factor: Q): RatioArrow[] {
  const a = `${table}-${top.id}-${from}-${to}`;
  const b = `${table}-${bottom.id}-${from}-${to}`;
  return [
    { id: a, row: top.id, from, to, op: opTop, factor, twin: b },
    { id: b, row: bottom.id, from, to, op: opBottom, factor, twin: a },
  ];
}

function allOk<T>(xs: Array<T | null>): xs is T[] {
  return xs.every((x) => x !== null);
}

// ── Unitary: know → one → want (direct variation) ────────────────────────────

export interface ChipSpec {
  facts: UnitFactId[];
  /** The row whose know cell the chip rewrites. */
  row: 'top' | 'bottom';
  /** How many of the big unit the cell held ("3" dozen). */
  old: Q;
  /** The cell's old words: "3 dozen", "1 minute". */
  caption: string;
  /** The working the lesson writes for it ("3 × 12", "12 × 12", "10 × 1000"), if any. */
  note?: string;
}

export interface UnitaryParams {
  id: string;
  givens: number[];
  /** How the voice talks: a unit price ('unit'), shares of a ratio ('share'), a shop bill ('cost'). */
  flavour: 'unit' | 'share' | 'cost';
  top: RowSpec;
  bottom: RowSpec;
  /** The lesson's own verb, plural and one ("cost"/"costs"), or null to join with `prep`. */
  verb: [string, string] | null;
  /** "for", "in" or "on" (126 km on 12 litres) when there is no verb. */
  prep?: string;
  /** The know column's role: 'all' when its parts are a sum of the ratio (three ways). */
  knowRole?: 'know' | 'all';
  heads: { know?: string; one: string; want: string; want2?: string };
  /** What we know (absent: the price of one is given, a shop bill). */
  know?: { top: Q; bottom: Q; chip?: ChipSpec; topNote?: string; topNoteSay?: string };
  /** The bottom of the "one" column. */
  one: Q;
  want: { top: Q; bottom: Q; split?: [number, number]; half?: boolean };
  /** A second share worked from one part (three ways): no arrows, a note writes it. */
  want2?: { top: Q; bottom: Q };
  /** Which want cell is asked for. */
  find: 'bottom' | 'top';
  /** Names for the voice in a share: the known share, the wanted one, the second. */
  names?: { know: string; want: string; want2?: string };
  /** The table's title, when the reader has a better one than the default (Grade 4 readers). */
  title?: string;
}

/** "18 pencils cost 27 rupees", or "27 rupees for 18 pencils". */
function pair(p: UnitaryParams, top: Q, bottom: Q): string {
  if (p.verb) return `${sv(top, p.top)} ${R.isOne(top) ? p.verb[1] : p.verb[0]} ${sv(bottom, p.bottom)}`;
  return `${sv(bottom, p.bottom)} ${p.prep ?? 'for'} ${sv(top, p.top)}`;
}

interface UnitaryFrames {
  table: RatioTable;
  solve: RatioFrame[];
  check: RatioFrame;
  answer: { at: string; value: Q };
}

/** One unitary table and its frames (also used twice by the bridge). */
function unitaryFrames(p: UnitaryParams, tid: string, opts: { carried?: string; title?: string } = {}): UnitaryFrames | null {
  const top = row('top', p.top);
  const bottom = row('bot', p.bottom);
  const cols: RatioCol[] = [];
  if (p.know) cols.push({ id: 'k', head: p.heads.know ?? 'we know', role: p.knowRole ?? 'know' });
  cols.push({ id: 'o', head: p.heads.one, role: 'one' });
  const wantCol: RatioCol = { id: 'w', head: p.heads.want, role: p.flavour === 'share' ? 'share' : 'want' };
  if (p.want.half) wantCol.part = true;
  cols.push(wantCol);
  if (p.want2) cols.push({ id: 'w2', head: p.heads.want2 ?? '', role: 'share' });
  const col = (id: string) => cols.find((c) => c.id === id) as RatioCol;
  const U = p.one;
  // The ratio itself: every column's bottom ÷ top is U.
  const rate = (t: Q, b: Q) => R.eq(R.div(b, t), U);
  if (p.know && !rate(p.know.top, p.know.bottom)) return null;
  if (!rate(p.want.top, p.want.bottom)) return null;
  if (p.want2 && !rate(p.want2.top, p.want2.bottom)) return null;
  if (cellText(U, { money: p.bottom.money }) === null) return null;

  const cells: RatioCell[] = [];
  const put = (r: RatioRow, c: string, v: Q, caption?: string) => cells.push(caption ? { row: r.id, col: c, value: v, caption } : { row: r.id, col: c, value: v });
  if (p.know) {
    put(top, 'k', p.know.top, p.know.chip?.row === 'top' ? p.know.chip.caption : undefined);
    put(bottom, 'k', p.know.bottom, p.know.chip?.row === 'bottom' ? p.know.chip.caption : undefined);
  }
  put(top, 'o', R.ONE);
  put(bottom, 'o', U);
  put(top, 'w', p.want.top);
  put(bottom, 'w', p.want.bottom);
  if (p.want2) {
    put(top, 'w2', p.want2.top);
    put(bottom, 'w2', p.want2.bottom);
  }

  const arrows: RatioArrow[] = [];
  const B = p.know?.top;
  const toOne = B ? arrowPair(tid, 'k', 'o', top, bottom, '÷', '÷', B) : [];
  let onward: RatioArrow[];
  if (p.want.half) onward = arrowPair(tid, 'o', 'w', top, bottom, '÷', '÷', R.q(2));
  else onward = arrowPair(tid, 'o', 'w', top, bottom, '×', '×', p.want.top);
  arrows.push(...toOne, ...onward);
  // Factors are whole numbers from 2.
  for (const a of arrows) if (a.factor.d !== 1 || a.factor.n < 2) return null;
  const table: RatioTable = { id: tid, kind: 'direct', rows: [top, bottom], cols, cells, arrows };
  if (opts.title) table.title = opts.title;
  const cref = (r: RatioRow, c: string) => cellRef(tid, r.id, c);
  const W = (r: RatioRow, c: string, v: Q, from?: string[]) => write(tid, r, col(c), v, from);

  const solve: RatioFrame[] = [];
  const names = p.names;
  const id = p.id;
  const kn = names?.know ?? 'this share';
  const wn = names?.want ?? 'this share';
  const wn2 = names?.want2 ?? 'the other share';
  // Values as the rows write them ("1.50" for rupees).
  const wr = (v: Q) => cellText(v, { money: p.bottom.money }) as string;
  // 1. The table and what we know.
  if (p.know) {
    const k = p.know;
    const writes: Array<RatioWrite | null> = [];
    if (!(k.chip?.row === 'top') && !k.topNote) writes.push(W(top, 'k', k.top));
    if (!(k.chip?.row === 'bottom') && !opts.carried) writes.push(W(bottom, 'k', k.bottom));
    if (!allOk(writes)) return null;
    let say: string;
    if (p.flavour === 'share') {
      say = k.topNote
        ? (p.knowRole === 'all'
          ? `All the shares together are ${sv(k.bottom, p.bottom)}.`
          : `${cap(who(names?.know ?? 'the rest'))} ${isAre(names?.know ?? 'the rest')} ${sv(k.bottom, p.bottom)}.`)
        : pick(id, 'show', `${cap(who(kn))} ${has(kn)} ${n(k.top)} parts, and they are ${sv(k.bottom, p.bottom)}.`, `Start where we know a real number: ${who(kn)} ${has(kn)} ${n(k.top)} parts, ${sv(k.bottom, p.bottom)}.`);
    } else if (k.chip) {
      const c = k.chip;
      const fact0 = UNIT_FACTS[c.facts[0]];
      const things = fact0.small ? '' : fact0.big === 'gross' ? ` of ${p.top.said}` : ` ${p.top.said}`;
      say = c.row === 'top'
        ? `Let's put it in a table. ${cap(chipWords(c))}${things}: ${sv(k.bottom, p.bottom)}.`
        : `Let's put it in a table. ${cap(sv(k.top, p.top))}${p.verb ? ' ' + (R.isOne(k.top) ? p.verb[1] : p.verb[0]) : ':'} ${chipWords(c)}.`;
    } else {
      say = pick(id, 'show', `Here is what we know: ${pair(p, k.top, k.bottom)}.`, `Let's put it in a table. ${cap(pair(p, k.top, k.bottom))}.`);
    }
    if (opts.carried) {
      solve.push({ say: '', show: [`table:${tid}`, colRef(tid, 'k')], write: writes, carry: { from: opts.carried, to: cref(bottom, 'k') }, focus: tid });
    } else {
      solve.push({ say, show: [`table:${tid}`, colRef(tid, 'k')], write: writes });
    }
    // 2. A unit chip, or the parts worked out from the ratio.
    if (k.chip) {
      const c = k.chip;
      const r = c.row === 'top' ? top : bottom;
      const v = c.row === 'top' ? k.top : k.bottom;
      const fact = UNIT_FACTS[c.facts[0]];
      const w = W(r, 'k', v);
      if (!w) return null;
      const frame: RatioFrame = {
        say: c.note
          ? `${cap(fact.said)}${c.facts.length > 1 ? ', and ' + UNIT_FACTS[c.facts[1]].said : ''}. ${c.note} is ${sv(v, r)}.`
          : `${cap(fact.said)}, so we write ${sv(v, r)}.`,
        chip: { facts: c.facts, text: fact.text, into: cref(r, 'k'), old: c.old, value: v, caption: c.caption },
        write: [w],
      };
      if (c.note) {
        frame.note = { text: c.note, from: ['chip'] };
        frame.ledger = `${c.note} = ${n(v)}`;
      }
      solve.push(frame);
    }
    if (k.topNote) {
      const w = W(top, 'k', k.top);
      if (!w) return null;
      solve.push({
        say: k.topNoteSay ?? `${k.topNote.replace(/ \+ /g, ', ').replace(/, (\d+)$/, ' and $1')} make ${n(k.top)} parts in all.`,
        note: { text: k.topNote },
        write: [w],
        ledger: `${k.topNote} = ${n(k.top)}`,
      });
    }
  }

  // 3. What we want.
  const wantWrites: Array<RatioWrite | null> = p.find === 'bottom'
    ? [W(top, 'w', p.want.top), unknown(tid, bottom.id, 'w')]
    : [unknown(tid, top.id, 'w'), W(bottom, 'w', p.want.bottom)];
  if (p.want2) wantWrites.push(W(top, 'w2', p.want2.top), unknown(tid, bottom.id, 'w2'));
  if (!allOk(wantWrites)) return null;
  let wantSay: string;
  if (p.flavour === 'share') {
    wantSay = `${cap(who(wn))} ${has(wn)} ${n(p.want.top)} ${R.isOne(p.want.top) ? 'part' : 'parts'}.${p.want2 ? ` ${cap(who(wn2))} ${has(wn2)} ${n(p.want2.top)}.` : ''} How many ${p.bottom.said} is that?`;
  } else if (p.find === 'top') {
    wantSay = `We want the ${p.top.said} for ${sv(p.want.bottom, p.bottom)}.`;
  } else if (p.want.half) {
    wantSay = `We want half a ${p.top.saidOne}.`;
  } else {
    const clash = p.know && (R.eq(p.want.top, p.know.bottom) || (p.flavour !== 'cost' && R.eq(p.want.top, p.one)));
    wantSay = `We want ${sv(p.want.top, p.top)}.${clash ? ` Careful: this ${n(p.want.top)} is ${p.top.said}, not ${p.bottom.said}.` : ''}`;
  }
  const wantFrame: RatioFrame = { say: wantSay, show: [colRef(tid, 'w'), ...(p.want2 ? [colRef(tid, 'w2')] : [])], write: wantWrites };

  // 4. To one.
  if (p.know && B) {
    const A = p.know.bottom;
    solve.push(wantFrame);
    const noteText = `${wr(A)} ÷ ${n(B)}`;
    const w1 = W(top, 'o', R.ONE);
    const wU = W(bottom, 'o', U);
    if (!w1 || !wU) return null;
    const oneWords = p.flavour === 'share' ? 'one part' : `1 ${p.top.saidOne}`;
    const say = p.flavour === 'share'
      ? pick(id, 'one', `One part: divide both rows by ${n(B)}. ${noteText} is ${sv(U, p.bottom)}.`, `Share ${sv(A, p.bottom)} over ${n(B)} parts. One part is ${sv(U, p.bottom)}.`)
      : pick(id, 'one', `Let's find one first. Divide both rows by ${n(B)}: ${noteText} is ${sv(U, p.bottom)} for ${oneWords}.`, `Share ${sv(A, p.bottom)} over ${sv(B, p.top)}. That is ${sv(U, p.bottom)} for ${oneWords}.`);
    const wrong1 = `${wr(A)} × ${n(B)}`;
    const wrong2 = `${n(B)} ÷ ${wr(A)}`;
    solve.push({
      say,
      show: [colRef(tid, 'o')],
      note: { text: noteText, from: [cref(bottom, 'k')] },
      write: [w1, wU],
      arrows: toOne.map((a) => a.id),
      ledger: `${noteText} = ${cellText(U, { money: p.bottom.money })}`,
      ask: turn(id, p.flavour === 'share' ? 'Which sum gives one part?' : `Which sum gives the ${p.bottom.said} for ${oneWords}?`,
        [noteText, wrong1, wrong2],
        p.flavour === 'share' ? `The ${wr(A)} fill ${n(B)} parts, so one part is ${noteText}.` : `To find one, we share ${wr(A)} over ${n(B)}: ${noteText}.`,
        { 1: lopOf(cref(bottom, 'o'), wrong1, U, bottom) }),
    });
  } else {
    // Price of one is given: the table starts at one.
    const w1 = W(top, 'o', R.ONE);
    const wU = W(bottom, 'o', U);
    if (!w1 || !wU) return null;
    solve.push({ say: `Let's put it in a table. ${cap(pair(p, R.ONE, U))}.`, show: [`table:${tid}`, colRef(tid, 'o')], write: [w1, wU] });
    solve.push(wantFrame);
  }

  // 5. Onward to what we want.
  const V = p.want.bottom;
  const k = p.want.top;
  let onwardFrame: RatioFrame;
  if (p.find === 'top') {
    const C = p.want.bottom;
    const noteText = `${wr(C)} ÷ ${wr(U)}`;
    const wk = W(top, 'w', k);
    if (!wk) return null;
    const wrong = `${wr(C)} × ${wr(U)}`;
    onwardFrame = {
      say: `How many lots of ${wr(U)} are in ${wr(C)}? ${noteText} is ${n(k)}. So we need ${n(k)} times as many.`,
      note: { text: noteText, from: [cref(bottom, 'w'), cref(bottom, 'o')] },
      write: [wk],
      arrows: onward.map((a) => a.id),
      ledger: `${noteText} = ${n(k)}`,
      ask: turn(id, `How many lots of ${wr(U)} make ${wr(C)}?`, [noteText, wrong, `${wr(C)} − ${wr(U)}`],
        `We count how many times ${wr(U)} fits into ${wr(C)}, and that is a division.`, { 1: lopOf(cref(top, 'w'), wrong, k, top) }),
    };
  } else if (p.want.half) {
    const noteText = `${wr(U)} ÷ 2`;
    const wV = W(bottom, 'w', V);
    if (!wV) return null;
    const wrong = `${wr(U)} × 2`;
    onwardFrame = {
      say: `Half a ${p.top.saidOne}: halve both rows. ${noteText} is ${sv(V, p.bottom)}.`,
      note: { text: noteText, from: [cref(bottom, 'o')] },
      write: [wV],
      arrows: onward.map((a) => a.id),
      ledger: `${noteText} = ${cellText(V, { money: p.bottom.money })}`,
      ask: turn(id, `What do we do with the ${wr(U)}?`, [noteText, wrong], `Half the time means half as much, so we divide by 2.`, { 1: lopOf(cref(bottom, 'w'), wrong, V, bottom) }),
    };
  } else {
    const split = p.want.split;
    const uu = wr(U);
    const noteText = split ? `${split[0]} × ${uu} + ${split[1]} × ${uu}` : `${n(k)} × ${uu}`;
    const ledgerText = `${n(k)} × ${uu}`;
    const wV = W(bottom, 'w', V);
    if (!wV) return null;
    const right = `${n(k)} × ${uu}`;
    const wrong = `${n(k)} + ${uu}`;
    const say = p.flavour === 'share'
      ? `${cap(who(wn))} ${has(wn)} ${n(k)} ${R.isOne(k) ? 'part' : 'parts'}: ${n(k)} × ${uu} is ${sv(V, p.bottom)}.`
      : split
        ? `Now multiply both rows by ${n(k)}. ${n(k)} is ${split[0]} and ${split[1]}, so we work out ${split[0]} × ${uu} and ${split[1]} × ${uu} and add them: ${sv(V, p.bottom)}.`
        : pick(id, 'many', `Now multiply both rows by ${n(k)}: ${right} is ${sv(V, p.bottom)}.`, `${n(k)} lots of ${uu} make ${wr(V)}: ${sv(V, p.bottom)}.`);
    onwardFrame = {
      say,
      note: { text: noteText, from: [cref(bottom, 'o')] },
      write: [wV],
      arrows: onward.map((a) => a.id),
      ledger: `${ledgerText} = ${cellText(V, { money: p.bottom.money })}`,
      ask: turn(id, p.flavour === 'share' ? `Which sum gives the ${p.bottom.said} for ${who(wn)}?` : `Which sum gives the ${p.bottom.said} for ${sv(k, p.top)}?`, [right, wrong],
        p.flavour === 'share'
          ? `Each part is ${sv(U, p.bottom)}, and there are ${n(k)} parts, so we multiply.`
          : `1 ${p.top.saidOne} goes with ${sv(U, p.bottom)}, and there are ${n(k)} ${R.isOne(k) ? p.top.saidOne : p.top.said}, so we multiply.`,
        { 1: lopOf(cref(bottom, 'w'), wrong, V, bottom) }),
    };
  }
  solve.push(onwardFrame);
  if (p.want2) {
    const k2 = p.want2.top;
    const V2 = p.want2.bottom;
    const w2 = W(bottom, 'w2', V2);
    if (!w2) return null;
    const noteText = `${n(k2)} × ${wr(U)}`;
    solve.push({
      say: `${cap(who(wn2))} ${has(wn2)} ${n(k2)} parts: ${noteText} is ${sv(V2, p.bottom)}.`,
      note: { text: noteText, from: [cref(bottom, 'o')] },
      write: [w2],
      ledger: `${noteText} = ${cellText(V2, { money: p.bottom.money })}`,
    });
  }
  // With a second share, the scene rings the last one it works out (the lesson takes both on).
  const answerAt = p.want2 ? cref(bottom, 'w2') : p.find === 'top' ? cref(top, 'w') : cref(bottom, 'w');
  const answerValue = p.want2 ? p.want2.bottom : p.find === 'top' ? k : V;

  // The check: one part (or one) is the same in every column.
  const U_t = cellText(U, { money: p.bottom.money }) as string;
  const badges: RatioBadge[] = cols.map((c) => ({ at: badgeRef(tid, c.id), value: U, text: U_t }));
  let checkLine: string;
  if (p.want.half) checkLine = `${cellText(V, { money: p.bottom.money })} × 2 = ${U_t}`;
  else checkLine = `${cellText(V, { money: p.bottom.money })} ÷ ${n(k)} = ${U_t}`;
  const check: RatioFrame = {
    say: p.flavour === 'share'
      ? `Check: every column has ${sv(U, p.bottom)} in each part.`
      : p.want.half
        ? `Check: ${sv(V, p.bottom)} in half a ${p.top.saidOne} makes ${sv(U, p.bottom)} in a whole one again. Every column agrees.`
        : pick(id, 'check', `Check: every column gives ${sv(U, p.bottom)} for each ${p.top.saidOne}.`, `Check: ${wr(V)} shared by ${n(k)} gives ${wr(U)} again. Every column agrees.`),
    badges,
    ledger: checkLine,
    tick: true,
  };
  return { table, solve, check, answer: { at: answerAt, value: answerValue } };
}

function chipWords(c: ChipSpec): string {
  const fact = UNIT_FACTS[c.facts[0]];
  return R.isOne(c.old) ? `a ${fact.big}` : `${n(c.old)} ${fact.big}`;
}

function ringFrame(p: UnitaryParams, f: UnitaryFrames): RatioFrame {
  const say = p.flavour === 'share'
    ? (p.want2
      ? `So ${who(p.names?.want ?? 'one share')} ${gets(p.names?.want ?? 'one share')} ${sv(p.want.bottom, p.bottom)}, and ${who(p.names?.want2 ?? 'the other')} ${gets(p.names?.want2 ?? 'the other')} ${sv(p.want2.bottom, p.bottom)}.`
      : `So ${who(p.names?.want ?? 'this share')} ${gets(p.names?.want ?? 'this share')} ${sv(p.want.bottom, p.bottom)}.`)
    : p.find === 'top'
      ? `So we need ${sv(p.want.top, p.top)}.`
      // Never "that's our answer": a scene that hands back to the lesson rings a middle value.
      : `So ${pair(p, p.want.top, p.want.bottom)}.`;
  return { say, ring: f.answer.at };
}

export function buildUnitary(p: UnitaryParams): RatioScene | null {
  const f = unitaryFrames(p, 't');
  if (!f) return null;
  const title = p.title !== undefined ? p.title : p.flavour === 'cost'
    ? `${n(p.want.top)} at ${cellText(p.one, { money: p.bottom.money })} each`
    : p.know ? `${n(p.know.top)} ${p.top.said} : ${cellText(p.know.bottom, { money: p.bottom.money })} ${p.bottom.said}` : p.id;
  return {
    board: 'ratio',
    id: p.id,
    title,
    tables: [f.table],
    givens: p.givens,
    answer: f.answer,
    lines: [{ kind: 'solve', frames: [...f.solve, ringFrame(p, f)] }, { kind: 'check', frames: [f.check] }],
  };
}

// ── Bridge: two ratios with one person in both ───────────────────────────────

export interface BridgeParams {
  id: string;
  givens: number[];
  thing: RowSpec;
  /** First ratio: the known person, the bridge person; their parts; the known amount. */
  first: { known: string; bridge: string; knownParts: number; bridgeParts: number; amount: Q };
  /** Second ratio: the bridge person, the wanted person; their parts. */
  second: { bridge: string; want: string; bridgeParts: number; wantParts: number };
  /** The two ratios as the lesson writes them. */
  titles: [string, string];
}

export function buildBridge(p: BridgeParams): RatioScene | null {
  const parts: RowSpec = { name: 'parts', count: true, said: 'parts', saidOne: 'part' };
  const U1 = R.div(p.first.amount, R.q(p.first.knownParts));
  const Y = R.mul(U1, R.q(p.first.bridgeParts));
  const U2 = R.div(Y, R.q(p.second.bridgeParts));
  const Z = R.mul(U2, R.q(p.second.wantParts));
  if (R.eq(U1, U2)) return null;
  const a: UnitaryParams = {
    id: p.id, givens: p.givens, flavour: 'share', top: parts, bottom: p.thing, verb: null,
    heads: { know: p.first.known, one: '1 part', want: p.first.bridge },
    know: { top: R.q(p.first.knownParts), bottom: p.first.amount },
    one: U1, want: { top: R.q(p.first.bridgeParts), bottom: Y }, find: 'bottom',
    names: { know: p.first.known, want: p.first.bridge },
  };
  const b: UnitaryParams = {
    id: p.id, givens: p.givens, flavour: 'share', top: parts, bottom: p.thing, verb: null,
    heads: { know: p.second.bridge, one: '1 part', want: p.second.want },
    know: { top: R.q(p.second.bridgeParts), bottom: Y },
    one: U2, want: { top: R.q(p.second.wantParts), bottom: Z }, find: 'bottom',
    names: { know: p.second.bridge, want: p.second.want },
  };
  const fa = unitaryFrames(a, 't1', { title: p.titles[0] });
  if (!fa) return null;
  const fb = unitaryFrames(b, 't2', { carried: cellRef('t1', 'bot', 'w'), title: p.titles[1] });
  if (!fb) return null;
  // Table 1 with no turns (the lesson's own question is the second table's part size).
  const solve1 = fa.solve.map((fr) => {
    const { ask: _ask, ...rest } = fr;
    void _ask;
    return rest as RatioFrame;
  });
  const [carry, wantB, oneB, onB] = fb.solve;
  const Yt = cellText(Y, { money: p.thing.money }) as string;
  carry.say = `${cap(who(p.first.bridge))} ${has(p.first.bridge)} ${Yt} in both ratios. Let's carry ${Yt} across.`;
  carry.write = [...(carry.write ?? []), ...(wantB.write ?? [])];
  carry.show = [...(carry.show ?? []), ...(wantB.show ?? [])];
  const U2t = cellText(U2, { money: p.thing.money }) as string;
  const wrongNote = `${Yt} ÷ ${p.first.bridgeParts}`;
  const oneFrame: RatioFrame = {
    ...oneB,
    say: `Here ${who(p.first.bridge)} ${isAre(p.first.bridge)} ${p.second.bridgeParts} parts. One part is ${Yt} ÷ ${p.second.bridgeParts}: ${U2t}. A different size from before!`,
    ask: turn(p.id, 'What is one part in this ratio?', [`${Yt} ÷ ${p.second.bridgeParts}`, wrongNote],
      `${cap(who(p.first.bridge))} ${isAre(p.first.bridge)} ${p.second.bridgeParts} parts in this ratio, not ${p.first.bridgeParts}.`,
      { 1: lopOf(cellRef('t2', 'bot', 'o'), wrongNote, U2, row('bot', p.thing)) }),
  };
  const onFrame: RatioFrame = { ...onB, ask: undefined, ring: fb.answer.at };
  delete onFrame.ask;
  onFrame.say = `${cap(who(p.second.want))} ${has(p.second.want)} ${p.second.wantParts} parts. ${p.second.wantParts} × ${U2t} is ${cellText(Z, { money: p.thing.money })}. So ${who(p.second.want)} ${has(p.second.want)} ${sv(Z, p.thing)}.`;
  const U1t = cellText(U1, { money: p.thing.money }) as string;
  const check: RatioFrame = {
    say: `Check: each table keeps its own part size: ${U1t} in the first, ${U2t} in the second.`,
    badges: [...(fa.check.badges ?? []), ...(fb.check.badges ?? [])],
    ledger: fb.check.ledger,
    tick: true,
  };
  return {
    board: 'ratio',
    id: p.id,
    title: `${p.titles[0]}, ${p.titles[1]}`,
    tables: [fa.table, fb.table],
    givens: p.givens,
    answer: fb.answer,
    lines: [{ kind: 'solve', frames: [...solve1, carry, oneFrame, onFrame] }, { kind: 'check', frames: [check] }],
  };
}

// ── Inverse: workers and time ────────────────────────────────────────────────

export interface InverseParams {
  id: string;
  givens: number[];
  workers: RowSpec;
  time: RowSpec;
  know: { workers: Q; time: Q };
  want: { workers: Q; time: Q };
  find: 'time' | 'workers';
  /** A sum the lesson writes for the want column's given ("40 + 10"). */
  cellNote?: { text: string; say: string };
  /** The lesson's words for the middle column ("1 man alone"). */
  oneHead: string;
  /** Food that lasts (rice for students) rather than work that is finished. */
  food?: boolean;
}

export function buildInverse(p: InverseParams): RatioScene | null {
  const t = 't';
  const top = row('top', p.workers);
  const bottom = row('bot', p.time);
  const P = R.mul(p.know.workers, p.know.time);
  if (!R.eq(R.mul(p.want.workers, p.want.time), P)) return null;
  const x = p.know.workers;
  const y = p.know.time;
  const cols: RatioCol[] = [
    { id: 'k', head: 'we know', role: 'know' },
    { id: 'o', head: p.oneHead, role: 'one' },
    { id: 'w', head: 'we want', role: 'want' },
  ];
  const cells: RatioCell[] = [
    { row: 'top', col: 'k', value: x }, { row: 'bot', col: 'k', value: y },
    { row: 'top', col: 'o', value: R.ONE }, { row: 'bot', col: 'o', value: P },
    { row: 'top', col: 'w', value: p.want.workers }, { row: 'bot', col: 'w', value: p.want.time },
  ];
  const toOne = arrowPair(t, 'k', 'o', top, bottom, '÷', '×', x);
  const factor = p.want.workers;
  const onward = arrowPair(t, 'o', 'w', top, bottom, '×', '÷', factor);
  const arrows = [...toOne, ...onward];
  for (const a of arrows) if (a.factor.d !== 1 || a.factor.n < 2) return null;
  const table: RatioTable = { id: t, kind: 'inverse', rows: [top, bottom], cols, cells, arrows };
  const col = (id: string) => cols.find((c) => c.id === id) as RatioCol;
  const W = (r: RatioRow, c: string, v: Q) => write(t, r, col(c), v);
  const cref = (r: RatioRow, c: string) => cellRef(t, r.id, c);
  const ws = p.workers;
  const tm = p.time;
  const c = p.find === 'time' ? p.want.workers : p.want.time;
  const d = p.find === 'time' ? p.want.time : p.want.workers;
  const id = p.id;

  const solve: RatioFrame[] = [];
  const knowW = [W(top, 'k', x), W(bottom, 'k', y)];
  const givenW = p.find === 'time' ? W(top, 'w', c) : W(bottom, 'w', c);
  const unknownW = p.find === 'time' ? unknown(t, 'bot', 'w') : unknown(t, 'top', 'w');
  if (!allOk(knowW) || !givenW) return null;
  const wantWords = p.find === 'time' ? `the ${tm.said} for ${sv(c, ws)}` : `to know how many ${ws.said} finish it in ${sv(c, tm)}`;
  const knowSay = p.food ? `The food lasts ${sv(x, ws)} for ${sv(y, tm)}.` : `${cap(sv(x, ws))} finish the work in ${sv(y, tm)}.`;
  if (p.cellNote) {
    solve.push({ say: knowSay, show: [`table:${t}`, colRef(t, 'k')], write: knowW });
    solve.push({ say: p.cellNote.say, show: [colRef(t, 'w')], note: { text: p.cellNote.text }, write: [givenW, unknownW], ledger: `${p.cellNote.text} = ${n(c)}` });
  } else {
    solve.push({
      say: `${knowSay} We want ${wantWords}.`,
      show: [`table:${t}`, colRef(t, 'k'), colRef(t, 'w')],
      write: [...knowW, givenW, unknownW],
    });
  }
  // The other way round.
  const fewer = p.find === 'time' ? R.cmp(c, x) < 0 : R.cmp(c, y) < 0;
  const hint = p.find === 'time'
    ? (fewer ? `fewer ${ws.said} → more ${tm.said}` : `more ${ws.said} → fewer ${tm.said}`)
    : (fewer ? `fewer ${tm.said} → more ${ws.said}` : `more ${tm.said} → fewer ${ws.said}`);
  solve.push({
    say: p.find === 'time'
      ? pick(id, 'round', `${cap(fewer ? 'fewer' : 'more')} ${ws.said}, ${fewer ? 'more' : 'fewer'} ${tm.said}. These two go the other way round.`,
        p.food
          ? (fewer ? `Fewer ${ws.said} share the food, so it lasts more ${tm.said}.` : `More ${ws.said} share the food, so it lasts fewer ${tm.said}.`)
          : (fewer ? `Fewer ${ws.said} share the work, so it takes more ${tm.said}.` : `More ${ws.said} share the work, so it takes fewer ${tm.said}.`))
      : `To finish in ${fewer ? 'fewer' : 'more'} ${tm.said}, we need ${fewer ? 'more' : 'fewer'} ${ws.said}. These two go the other way round.`,
    hint,
  });
  // One worker alone.
  const noteOne = `${n(x)} × ${n(y)}`;
  const w1 = W(top, 'o', R.ONE);
  const wP = W(bottom, 'o', P);
  if (!w1 || !wP) return null;
  const wrongOne = `${n(y)} ÷ ${n(x)}`;
  solve.push({
    say: p.food
      ? `For 1 ${ws.saidOne} alone, the food lasts ${n(x)} times as long: ${noteOne} is ${sv(P, tm)}.`
      : `One ${ws.saidOne} alone must do the work of all ${n(x)}, so it takes ${n(x)} times as long: ${noteOne} is ${sv(P, tm)}.`,
    show: [colRef(t, 'o')],
    note: { text: noteOne, from: [cref(top, 'k'), cref(bottom, 'k')] },
    write: [w1, wP],
    arrows: toOne.map((a) => a.id),
    ledger: `${noteOne} = ${n(P)}`,
    ask: turn(id, `How long would 1 ${ws.saidOne} alone take?`, [noteOne, wrongOne],
      p.food ? `One ${ws.saidOne} eats far less than ${n(x)} ${ws.said}, so the food lasts longer, not less long.` : `One ${ws.saidOne} has far more to do than ${n(x)} ${ws.said}, so it needs more time, not less.`,
      { 1: lopOf(cref(bottom, 'o'), wrongOne, P, bottom) }),
  });
  solve.push({
    say: p.food ? `That is all the food: ${n(P)} ${tm.said} for 1 ${ws.saidOne}. It never changes.` : `That is the whole job: ${n(P)} ${tm.said} of work for 1 ${ws.saidOne}. It never changes.`,
    strip: { table: t, text: `${ws.said} × ${tm.said} = ${n(P)}`, value: P },
  });
  // Onward.
  const noteOn = `${n(P)} ÷ ${n(c)}`;
  const wrongOn = `${n(P)} × ${n(c)}`;
  if (p.find === 'time') {
    const wd = W(bottom, 'w', d);
    if (!wd) return null;
    solve.push({
      say: `Now ${n(c)} ${ws.said} share those ${n(P)} ${tm.said}: ${noteOn} is ${n(d)}.`,
      note: { text: noteOn, from: [cref(bottom, 'o'), cref(top, 'w')] },
      write: [wd],
      arrows: onward.map((a) => a.id),
      ledger: `${noteOn} = ${n(d)}`,
      ask: turn(id, `What do we do with the ${n(P)}?`, [noteOn, wrongOn],
        `${cap(n(c))} ${ws.said} share the ${p.food ? 'food' : 'work'} between them, so we divide: ${noteOn}.`, { 1: lopOf(cref(bottom, 'w'), wrongOn, d, bottom) }),
    });
  } else {
    const wd = W(top, 'w', d);
    if (!wd) return null;
    solve.push({
      say: `How many ${ws.said} give ${n(P)} ${tm.said} of work in ${sv(c, tm)}? ${noteOn} is ${n(d)}. So we need ${n(d)} times as many.`,
      note: { text: noteOn, from: [cref(bottom, 'o'), cref(bottom, 'w')] },
      write: [wd],
      arrows: onward.map((a) => a.id),
      ledger: `${noteOn} = ${n(d)}`,
      ask: turn(id, `How many lots of ${n(c)} are in ${n(P)}?`, [noteOn, wrongOn],
        `Each ${ws.saidOne} gives ${sv(c, tm)} of work, so we count how many times ${n(c)} goes into ${n(P)}.`, { 1: lopOf(cref(top, 'w'), wrongOn, d, top) }),
    });
  }
  const answerAt = p.find === 'time' ? cref(bottom, 'w') : cref(top, 'w');
  solve.push({
    say: p.find === 'time'
      ? `So for ${sv(c, ws)} it is ${sv(d, tm)}.${fewer ? ` That is more than ${n(y)}, just as we thought.` : ` That is fewer than ${n(y)}, just as we thought.`}`
      : `So we need ${sv(d, ws)}.`,
    ring: answerAt,
  });
  const badges: RatioBadge[] = cols.map((cc) => ({ at: badgeRef(t, cc.id), value: P, text: n(P) }));
  const check: RatioFrame = {
    say: `Check: ${ws.said} times ${tm.said} is ${n(P)} in every column. The ${p.food ? 'food' : 'work'} did not change.`,
    badges,
    ledger: `${n(p.want.workers)} × ${n(p.want.time)} = ${n(P)}`,
    tick: true,
  };
  return {
    board: 'ratio', id, title: `${n(x)} ${ws.said} in ${n(y)} ${tm.said}`, tables: [table], givens: p.givens,
    answer: { at: answerAt, value: d },
    lines: [{ kind: 'solve', frames: solve }, { kind: 'check', frames: [check] }],
  };
}

// ── Two things change (three rows) ───────────────────────────────────────────

export interface ThreeStep {
  /** The input row that changes (0 or 1). */
  row: 0 | 1;
  op: '×' | '÷';
  factor: Q;
  /** A note that finds the factor ("20 ÷ 5"), or one that writes the answer cell ("36 ÷ 9"). */
  note: { text: string; into: 'factor' | 'answer' };
  /** A unit fact the changing row's new value comes from (a week is 7 days). */
  chip?: UnitFactId;
  say: string;
}

export interface ThreeParams {
  id: string;
  givens: number[];
  rows: [RowSpec, RowSpec, RowSpec];
  know: [Q, Q, Q];
  steps: [ThreeStep, ThreeStep];
  heads: [string, string, string];
  showSay: string;
  ringSay: string;
  /** The rate the check badges show, said: "rice for 1 person for 1 day". */
  rateSaid: string;
  /** The same, for the inputs we were told, when the rate for one of each is not tidy: "rice for 6 people for 1 day". */
  rateSaidKnown: string;
  ask?: { step: 0 | 1; prompt: string; choices: string[]; ifNot: string };
}

export function buildThree(p: ThreeParams): RatioScene | null {
  const t = 't';
  const ids = ['a', 'b', 'v'];
  const rows = p.rows.map((r, i) => row(ids[i], r));
  const cols: RatioCol[] = [
    { id: 'k', head: p.heads[0], role: 'know' },
    { id: 's', head: p.heads[1], role: 'step' },
    { id: 'w', head: p.heads[2], role: 'want' },
  ];
  const colIds = ['k', 's', 'w'];
  const vals: Q[][] = [p.know.slice() as Q[]];
  for (const st of p.steps) {
    const prev = vals[vals.length - 1];
    const next = prev.slice();
    const apply = (v: Q) => (st.op === '×' ? R.mul(v, st.factor) : R.div(v, st.factor));
    next[st.row] = apply(prev[st.row]);
    next[2] = apply(prev[2]);
    vals.push(next);
  }
  const cells: RatioCell[] = [];
  vals.forEach((vs, ci) => vs.forEach((v, ri) => {
    const st = ci > 0 ? p.steps[ci - 1] : undefined;
    const caption = st?.chip && st.row === ri ? `1 ${UNIT_FACTS[st.chip].big}` : undefined;
    cells.push(caption ? { row: ids[ri], col: colIds[ci], value: v, caption } : { row: ids[ri], col: colIds[ci], value: v });
  }));
  const arrows: RatioArrow[] = [];
  const same: RatioSame[] = [];
  p.steps.forEach((st, i) => {
    const from = colIds[i];
    const to = colIds[i + 1];
    const a = `${t}-${ids[st.row]}-${from}-${to}`;
    const b = `${t}-v-${from}-${to}`;
    arrows.push({ id: a, row: ids[st.row], from, to, op: st.op, factor: st.factor, twin: b });
    arrows.push({ id: b, row: 'v', from, to, op: st.op, factor: st.factor, twin: a });
    const other = st.row === 0 ? 1 : 0;
    same.push({ id: `${t}-${ids[other]}-${from}-${to}`, row: ids[other], from, to });
  });
  for (const a of arrows) if (a.factor.d !== 1 || a.factor.n < 2) return null;
  // The check quotes the answer for one of each input when that is a tidy number, else for
  // the inputs we were told (1 kg for 6 people for a day).
  const unitRate = R.div(vals[0][2], R.mul(vals[0][0], vals[0][1]));
  const per: [Q, Q] = num(unitRate) !== null ? [R.ONE, R.ONE] : [vals[0][0], vals[0][1]];
  const table: RatioTable = { id: t, kind: 'three', rows, cols, cells, arrows, same, per };
  const W = (ri: number, ci: number) => write(t, rows[ri], cols[ci], vals[ci][ri]);
  const cref = (ri: number, ci: number) => cellRef(t, ids[ri], colIds[ci]);

  const solve: RatioFrame[] = [];
  const kw = [W(0, 0), W(1, 0), W(2, 0)];
  if (!allOk(kw)) return null;
  solve.push({ say: p.showSay, show: [`table:${t}`, colRef(t, 'k')], write: kw });
  for (let i = 0; i < 2; i++) {
    const st = p.steps[i];
    const ci = i + 1;
    const other = st.row === 0 ? 1 : 0;
    const writes = [W(st.row, ci), W(other, ci), W(2, ci)];
    if (!allOk(writes)) return null;
    const frame: RatioFrame = {
      say: st.say,
      show: [colRef(t, colIds[ci])],
      note: { text: st.note.text, from: st.note.into === 'answer' ? [cref(2, ci - 1)] : [] },
      write: writes,
      arrows: arrows.filter((a) => a.from === colIds[i]).map((a) => a.id),
      same: same.filter((s) => s.from === colIds[i]).map((s) => s.id),
      ledger: `${st.note.text} = ${n(evalExpr(st.note.text) as Q)}`,
    };
    if (!frame.note?.from?.length && frame.note) delete frame.note.from;
    if (st.chip) {
      const fact = UNIT_FACTS[st.chip];
      frame.chip = { facts: [st.chip], text: fact.text, into: cref(st.row, ci), old: R.ONE, value: vals[ci][st.row], caption: `1 ${fact.big}` };
    }
    if (p.ask && p.ask.step === i) frame.ask = turn(p.id, p.ask.prompt, p.ask.choices, p.ask.ifNot);
    solve.push(frame);
  }
  const answerAt = cref(2, 2);
  solve.push({ say: p.ringSay, ring: answerAt });
  // The check: the answer for `per` of each input is the same in every column.
  const rate = R.mul(unitRate, R.mul(per[0], per[1]));
  const rt = num(rate);
  if (rt === null) return null;
  const badges: RatioBadge[] = cols.map((c) => ({ at: badgeRef(t, c.id), value: rate, text: rt }));
  const end = vals[2];
  const scale = [R.div(end[0], per[0]), R.div(end[1], per[1])];
  if (scale.some((v) => v.d !== 1)) return null;
  const divs = scale.filter((v) => !R.isOne(v)).map((v) => ` ÷ ${n(v)}`).join('');
  const rateSaid = R.isOne(per[0]) && R.isOne(per[1]) ? p.rateSaid : p.rateSaidKnown;
  const check: RatioFrame = {
    say: `Check: in every column, the ${rateSaid} is ${rt}. Every column agrees.`,
    badges,
    ledger: `${n(end[2])}${divs} = ${rt}`,
    tick: true,
  };
  return {
    board: 'ratio', id: p.id, title: `${sv(p.know[0], p.rows[0])}, ${sv(p.know[1], p.rows[1])}`, tables: [table], givens: p.givens,
    answer: { at: answerAt, value: end[2] },
    lines: [{ kind: 'solve', frames: solve }, { kind: 'check', frames: [check] }],
  };
}
