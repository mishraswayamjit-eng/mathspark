/**
 * Short division on the place-value board, and the times-table fact it checks.
 *
 *   share: a whole number shared by 2 to 12, worked from the biggest place down. Each
 *          column's digits are shared; what is left over is written small by the next
 *          digit down ("1 ten left over is 10 ones"), the first time with the counters
 *          close-up. The quotient's digits sit in the columns they came from. Checked by
 *          multiplying back (a column product), which must land on the number shared.
 *   table: one digit times one digit (9 × 7) as a column product, with its carry into the
 *          tens. Checked by sharing the answer back by the same digit.
 *
 * Deterministic and exact (./num.ts). The truth rules are in ./checks.ts ('quotient').
 * It refuses (null) what it cannot show and check truthfully: a division that leaves a
 * remainder, a decimal, a divisor of 1, 10 or more than 12, a quotient below 2, a step
 * whose number reaches 100 (11 tens left over), or a check it could not do as a product
 * by one digit.
 *
 * Client-safe: no server imports.
 */

import { cap, cellAt, highOf, lowOf, Maker, multiplyColumns, say, valueOf, written } from './build';
import { digitsOf, fromInt, isWhole, mul, norm, placeName, placeOne, type Dec } from './num';
import type { PlaceFrame, PlaceMark, PlaceRow, PlaceScene } from './types';

/** Largest divisor shared column by column (the times tables a Grade 5 child knows). */
export const MAX_DIVISOR = 12;

function count(n: number, p: number): string {
  return `${n} ${n === 1 ? placeOne(p) : placeName(p)}`;
}

/** The working of a short division, column by column: quotient digits and what is left over. */
export interface ShareStep {
  place: number;
  /** The number shared in this column: what was left over, as tens of this place, and the digit. */
  shared: number;
  /** What was left over from the column above (0 at the top). */
  carried: number;
  digit: number;
  /** The quotient's digit here, or null for a 0 in front (not written). */
  q: number | null;
  left: number;
}

/**
 * Work a short division exactly. Null unless it comes out with nothing left over in the
 * number's own places. A decimal's quotient keeps a 0 in the ones before its point.
 */
export function shareSteps(a: Dec, d: number): ShareStep[] | null {
  if (d < 2 || d > MAX_DIVISOR || d === 10) return null;
  const cells = digitsOf(a);
  const out: ShareStep[] = [];
  let left = 0;
  let started = false;
  for (const c of cells) {
    const shared = left * 10 + c.digit;
    const q = Math.floor(shared / d);
    const carried = left;
    left = shared % d;
    if (q > 0 || c.place === 0) started = true;
    out.push({ place: c.place, shared, carried, digit: c.digit, q: started ? q : null, left });
  }
  return left === 0 ? out : null;
}

/** Can the board share `a` by `d` and check it? */
export function shareable(a: Dec, d: Dec): boolean {
  if (!isWhole(d) || d.n < BigInt(2) || d.n > BigInt(MAX_DIVISOR)) return false;
  const dv = Number(d.n);
  const steps = shareSteps(a, dv);
  if (!steps) return false;
  if (steps.some((s) => s.shared >= 100)) return false;
  const q = quotientOf(a, dv);
  if (q.s > 0 ? dv > 9 : q.n < BigInt(2)) return false;
  // The check multiplies back by one digit: the divisor, or else the quotient.
  return dv <= 9 || q.n <= BigInt(9);
}

/** a ÷ d in a's own places (the caller has checked it is exact). */
function quotientOf(a: Dec, d: number): Dec {
  const an = norm(a);
  return norm({ n: an.n / BigInt(d), s: an.s });
}

interface ShareOpts {
  /** No turns for the child, no close-up (inside a check). */
  quiet?: boolean;
  intro?: string;
  /** Where the dividend's cells fly in from (a row with the same value). */
  copyFrom?: PlaceRow;
}

/** Lay out and work a short division in `block`. Returns the rows, or null. */
function shareWork(m: Maker, a: Dec, d: number, block: number, opts: ShareOpts): { top: PlaceRow; by: PlaceRow; result: PlaceRow } | null {
  const steps = shareSteps(a, d);
  if (!steps) return null;
  const q = quotientOf(a, d);
  const top = m.row('operand', a, block);
  const by = m.row('operand', fromInt(d), block, { op: '÷' });
  const result = m.row('result', q, block, { low: lowOf(top), rule: true });
  const from: Record<string, string[]> = {};
  if (opts.copyFrom) {
    for (const c of top.cells) {
      const s = cellAt(opts.copyFrom, c.place);
      if (s && s.digit === c.digit) from[c.id] = [s.id];
    }
  }
  m.frame({
    say: opts.intro ?? `Write ${say(a)}, and ${d} under it. Share by ${d}, starting with the ${placeName(highOf(top))}.`,
    show: [top.id, by.id, 'op:' + by.id, 'rule:' + result.id],
    from: Object.keys(from).length ? from : undefined,
  });
  m.line();
  let mark: PlaceMark | null = null;
  for (const st of steps) {
    const p = st.place;
    const name = cap(placeName(p));
    const cell = cellAt(top, p);
    if (!cell) return null;
    const sources = [cell.id].concat(mark ? ['mark:' + mark.id] : []);
    const lead = st.carried === 0 ? ''
      : st.digit === 0 ? `${name}: ${count(st.shared, p)} in all.`
      : `${name}: ${st.carried * 10} ${placeName(p)} and ${st.digit} more make ${st.shared}.`;
    const frame: PlaceFrame = { say: '', light: { places: [p] } };
    let text: string;
    if (st.q === null) {
      text = lead
        ? `${lead} That is too few to share by ${d}.`
        : `${name}: ${count(st.shared, p)} ${st.shared === 1 ? 'is' : 'are'} too few to share by ${d}.`;
    } else {
      const res = cellAt(result, p);
      if (!res) return null;
      frame.show = [res.id];
      frame.from = { [res.id]: sources };
      const each = `${st.shared} shared by ${d} is ${st.q}`;
      text = lead ? `${lead} ${each}` : `${name}: ${each}`;
      text += st.left > 0 ? `, with ${st.left} left over.` : '.';
      if (st.q === 0 && st.left === 0) text = lead ? `${lead} ${each}: write 0 to hold the place.` : `${name}: ${each}. Write 0 to hold the place.`;
    }
    if (st.left > 0) {
      if (p - 1 < lowOf(top)) return null;
      const mk = m.mark('rem', top.id, p - 1, String(st.left));
      frame.marks = [mk];
      text += ` The ${count(st.left, p)} left over ${st.left === 1 ? 'becomes' : 'become'} ${st.left * 10} ${placeName(p - 1)}.`;
      if (!opts.quiet && !m.zoomed) {
        frame.zoom = { kind: 'borrow', high: p };
        m.zoomed = true;
      }
      if (!opts.quiet && m.canAsk() && !m.regroupAsked) {
        m.regroupAsked = true;
        frame.ask = m.ask({
          prompt: `${count(st.left, p)} ${st.left === 1 ? 'is' : 'are'} left over. What happens to ${st.left === 1 ? 'it' : 'them'}?`,
          choices: [`${st.left === 1 ? 'It becomes' : 'They become'} ${st.left * 10} ${placeName(p - 1)}`, `${st.left === 1 ? 'It is' : 'They are'} thrown away`],
          answer: 0,
          ifNot: `Nothing is thrown away when we share. 1 ${placeOne(p)} is 10 ${placeName(p - 1)}, so the ${count(st.left, p)} ${st.left === 1 ? 'joins' : 'join'} the next column.`,
          miss: { 1: { row: top.id, place: p, text: `that loses ${st.left * 10} ${placeName(p - 1)}` } },
        });
      }
      mark = mk;
    } else {
      mark = null;
    }
    frame.say = text;
    m.frame(frame);
  }
  m.facts.push({ kind: 'quotient', a: top.id, b: by.id, result: result.id });
  return { top, by, result };
}

/** The check of a share: multiply back by one digit and land on the number shared. */
function multiplyBack(m: Maker, work: { top: PlaceRow; by: PlaceRow; result: PlaceRow }, block: number): boolean {
  const q = valueOf(work.result);
  const d = valueOf(work.by);
  // The one digit goes underneath: the divisor when it is one digit, else the quotient.
  const [big, digit] = d.n <= BigInt(9) ? [q, d] : [d, q];
  if (digit.n < BigInt(2) || digit.n > BigInt(9)) return false;
  m.line();
  const a = m.row('check', big, block);
  const b = m.row('check', digit, block, { op: '×' });
  const res = m.row('check', mul(big, digit), block, { low: lowOf(a), rule: true });
  const from: Record<string, string[]> = {};
  const fly = (row: PlaceRow, src: PlaceRow) => {
    if (row.value !== src.value) return;
    for (const c of row.cells) {
      const s = cellAt(src, c.place);
      if (s && s.digit === c.digit) from[c.id] = [s.id];
    }
  };
  fly(a, work.result);
  fly(a, work.by);
  fly(b, work.by);
  fly(b, work.result);
  m.frame({
    say: `Check: multiply ${say(big)} by ${say(digit)}.`,
    show: [a.id, b.id, 'op:' + b.id, 'rule:' + res.id],
    from: Object.keys(from).length ? from : undefined,
  });
  m.line();
  multiplyColumns(m, a, Number(digit.n), res);
  // A decimal times one digit is lined up on the point: its own rule ('decProduct').
  m.facts.push(isWhole(big) ? { kind: 'product', a: a.id, b: b.id, result: res.id } : { kind: 'decProduct', a: a.id, b: b.id, result: res.id });
  m.line();
  m.frame({ say: `${say(big)} times ${say(digit)} is ${say(valueOf(res))}, the number we shared.`, tick: res.id });
  m.facts.push({ kind: 'same', a: res.id, b: work.top.id });
  return true;
}

export interface ShareJob {
  id: string;
  number: Dec;
  by: Dec;
}

/** `number` ÷ `by`, worked as a short division and checked by multiplying back. */
export function buildShareScene(job: ShareJob): PlaceScene | null {
  if (!shareable(job.number, job.by)) return null;
  const d = Number(job.by.n);
  const m = new Maker();
  m.line();
  const work = shareWork(m, job.number, d, 0, {});
  if (!work) return null;
  const q = valueOf(work.result);
  m.line();
  m.frame({ say: `So ${say(job.number)} shared by ${d} is ${say(q)}.`, ring: work.result.id });
  if (!multiplyBack(m, work, 1)) return null;
  return m.scene(job.id, `${written(job.number)} ÷ ${d} = ${written(q)}`, work.result, 'answer');
}

export interface TableJob {
  id: string;
  /** The number on top, then the digit it is multiplied by, as the lesson writes them. */
  a: number;
  b: number;
}

/** One digit times one digit (both 2 to 9, at least 10), checked by sharing back. */
export function buildTableScene(job: TableJob): PlaceScene | null {
  const { a, b } = job;
  if (!Number.isInteger(a) || !Number.isInteger(b) || a < 2 || a > 9 || b < 2 || b > 9 || a * b < 10) return null;
  const m = new Maker();
  m.line();
  const top = m.row('operand', fromInt(a), 0);
  const under = m.row('operand', fromInt(b), 0, { op: '×' });
  const res = m.row('result', fromInt(a * b), 0, { rule: true });
  m.frame({
    say: `Write ${a}, and the ${b} under it. Multiply, starting with the ones.`,
    show: [top.id, under.id, 'op:' + under.id, 'rule:' + res.id],
  });
  m.line();
  multiplyColumns(m, top, b, res);
  m.facts.push({ kind: 'product', a: top.id, b: under.id, result: res.id });
  m.line();
  m.frame({ say: `So ${a} times ${b} is ${a * b}.`, ring: res.id });
  // Check: share the answer back by the same digit; it gives the number on top.
  m.line();
  const work = shareWork(m, fromInt(a * b), b, 1, {
    quiet: true,
    intro: `Check: share ${a * b} by ${b}. It should give ${a} back.`,
    copyFrom: res,
  });
  if (!work) return null;
  m.line();
  m.frame({ say: `${a * b} shared by ${b} is ${a}, the number we started with.`, tick: work.result.id });
  m.facts.push({ kind: 'same', a: work.result.id, b: top.id });
  return m.scene(job.id, `${a} × ${b} = ${a * b}`, res, 'answer');
}

