/**
 * The place-value board's generator: deterministic code that turns a job (a
 * number and the digits a lesson asks about, a single column sum, a slide by
 * 10, 100 or 1000) into a scene. No model is called. Every claim the scene makes
 * is recorded as a fact and checked by ./checks.ts before a child sees it.
 *
 * It refuses (returns null) what the board cannot show truthfully or cannot fit on
 * a phone: a negative result, more than four numbers in one sum, × where neither
 * number is a single digit, × with a decimal, more than ten columns.
 *
 * Client-safe: no server imports.
 */

import type { StepAsk } from '../types';
import {
  add, cmp, decStr, digitsOf, eq, formatDec, fromInt, isWhole, mul, norm, parseDec, placeName, placeOne,
  shift, spoken, sub, worthText, HIGHEST_PLACE, LOWEST_PLACE, type Dec,
} from './num';
import type {
  PlaceAsk, PlaceCell, PlaceFact, PlaceFrame, PlaceMark, PlaceRow, PlaceScene, RowOp, RowRole,
} from './types';

/** At most this many columns: cells stay at least 28 px wide on a 390 px phone. */
export const MAX_COLUMNS = 10;
/** At most this many numbers in one sum. */
export const MAX_ADDENDS = 4;
/** At most two turns for the child in a scene. */
export const MAX_ASKS = 2;

export function cap(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/** "6", "6 and 9", "4, 2 and 8". */
export function listOf(items: string[]): string {
  if (items.length <= 1) return items.join('');
  return items.slice(0, -1).join(', ') + ' and ' + items[items.length - 1];
}

/** A run of columns that are all 0s, worked in one move: "Ones, tens and hundreds: 0 take away 0 is 0." */
class ZeroRun {
  places: number[] = [];
  cells: string[] = [];
  from: Record<string, string[]> = {};
  constructor(private m: Maker, private text: (names: string) => string) {}
  add(place: number, cell: string, sources: string[]): void {
    this.places.push(place);
    this.cells.push(cell);
    this.from[cell] = sources;
  }
  flush(): void {
    if (this.places.length === 0) return;
    const names = cap(listOf(this.places.map(placeName)));
    this.m.frame({ say: this.text(names), show: this.cells, from: this.from, light: { places: this.places } });
    this.places = [];
    this.cells = [];
    this.from = {};
  }
}

export const say = (d: Dec) => spoken(d);
export const written = (d: Dec) => formatDec(d);

export class Maker {
  rows: PlaceRow[] = [];
  lines: Array<{ frames: PlaceFrame[] }> = [];
  facts: PlaceFact[] = [];
  asks = 0;
  zoomed = false;
  /** Only the first regroup of a scene is asked about. */
  regroupAsked = false;
  private rowN = 0;
  private markN = 0;

  row(role: RowRole, value: Dec, block: number, opts: { low?: number; op?: RowOp; rule?: boolean } = {}): PlaceRow {
    const id = 'r' + this.rowN++;
    const cells: PlaceCell[] = digitsOf(value, opts.low).map((c) => ({ id: id + '.' + c.place, place: c.place, digit: c.digit }));
    const r: PlaceRow = { id, role, value: decStr(value), cells, block };
    if (opts.op) r.op = opts.op;
    if (opts.rule) r.rule = true;
    this.rows.push(r);
    return r;
  }

  line(): void {
    this.lines.push({ frames: [] });
  }

  frame(f: PlaceFrame): PlaceFrame {
    if (this.lines.length === 0) this.line();
    this.lines[this.lines.length - 1].frames.push(f);
    return f;
  }

  mark(kind: PlaceMark['kind'], row: string, place: number, text: string): PlaceMark {
    return { id: 'm' + this.markN++, kind, row, place, text };
  }

  /** May the scene ask the child something here? (Never on the very first frame.) */
  canAsk(): boolean {
    const frames = this.lines.reduce((n, l) => n + l.frames.length, 0);
    return this.asks < MAX_ASKS && frames > 0;
  }

  ask(a: PlaceAsk): PlaceAsk {
    this.asks += 1;
    return a;
  }

  scene(id: string, title: string, answer: PlaceRow, ends: PlaceScene['ends']): PlaceScene | null {
    const places = this.rows.flatMap((r) => r.cells.map((c) => c.place));
    if (places.length === 0) return null;
    const high = Math.max(...places);
    const low = Math.min(...places);
    if (high > HIGHEST_PLACE || low < LOWEST_PLACE || high - low + 1 > MAX_COLUMNS) return null;
    const lines = this.lines.filter((l) => l.frames.length > 0);
    return {
      board: 'place',
      id,
      title,
      system: 'indian',
      columns: { high, low },
      rows: this.rows,
      lines,
      facts: this.facts,
      answer: { row: answer.id, value: answer.value },
      ends,
    };
  }
}

export function cellAt(row: PlaceRow, place: number): PlaceCell | undefined {
  return row.cells.find((c) => c.place === place);
}
export function lowOf(row: PlaceRow): number {
  return Math.min(...row.cells.map((c) => c.place));
}
export function highOf(row: PlaceRow): number {
  return Math.max(...row.cells.map((c) => c.place));
}
export function valueOf(row: PlaceRow): Dec {
  return parseDec(row.value) as Dec;
}
function lowestPlace(d: Dec): number {
  return -norm(d).s;
}

// ── Column addition ──────────────────────────────────────────────────────────

function addColumns(m: Maker, rows: PlaceRow[], result: PlaceRow): void {
  const top = rows[0];
  const low = Math.min(...rows.map(lowOf));
  const high = Math.max(...rows.map(highOf));
  let carry = 0;
  let carryMark: PlaceMark | null = null;
  const zeros = new ZeroRun(m, (names) => `${names}: only 0s, so we write 0.`);
  for (let p = low; p <= high; p++) {
    const ds = rows.map((r) => cellAt(r, p)).filter((c): c is PlaceCell => !!c);
    const total = ds.reduce((s, c) => s + c.digit, 0) + carry;
    const out = total % 10;
    const next = Math.floor(total / 10);
    const res = cellAt(result, p);
    if (!res) return;
    const name = cap(placeName(p));
    const sources = ds.map((c) => c.id).concat(carryMark ? ['mark:' + carryMark.id] : []);
    if (total === 0 && ds.length > 1) {
      zeros.add(p, res.id, sources);
      continue;
    }
    zeros.flush();
    const frame: PlaceFrame = { say: '', show: [res.id], from: { [res.id]: sources }, light: { places: [p] } };
    let parts: string;
    if (ds.length === 1 && carry === 0) {
      frame.say = `${name}: the ${ds[0].digit} comes straight down.`;
      m.frame(frame);
      carry = 0;
      carryMark = null;
      continue;
    }
    const digits = ds.map((c) => String(c.digit));
    parts = carry > 0 ? listOf(digits.concat([`the carried ${carry}`])) : listOf(digits);
    if (next > 0) {
      const mk = m.mark('carry', top.id, p + 1, String(next));
      frame.marks = [mk];
      if (!m.zoomed && next === 1) {
        frame.zoom = { kind: 'carry', high: p + 1 };
        m.zoomed = true;
      }
      if (m.canAsk() && !m.regroupAsked) {
        m.regroupAsked = true;
        const ask: PlaceAsk = {
          prompt: `${name}: ${parts} make ${total}. What goes in the ${placeName(p)} box?`,
          choices: [`Write ${out}, carry ${next}`, `Write ${total}`],
          answer: 0,
          ifNot: `One box holds just one digit. The ${next} ${next === 1 ? placeOne(p + 1) : placeName(p + 1)} moves next door, so we write ${out} and carry ${next}.`,
          miss: { 1: { row: result.id, place: p, text: `${total} will not fit in one box` } },
        };
        frame.ask = m.ask(ask);
        frame.say = `Write ${out} in the ${placeName(p)}, and carry ${next} to the ${placeName(p + 1)}.`;
      } else {
        frame.say = `${name}: ${parts} make ${total}. Write ${out}, carry ${next}.`;
      }
      carryMark = mk;
    } else {
      frame.say = `${name}: ${parts} make ${total}.`;
      carryMark = null;
    }
    carry = next;
    m.frame(frame);
  }
  zeros.flush();
  // What is left of the carry comes down into the next column.
  if (carry > 0 && carryMark) {
    const res = cellAt(result, high + 1);
    if (!res) return;
    m.frame({
      say: `The carried ${carry} comes down into the ${placeName(high + 1)}.`,
      show: [res.id],
      from: { [res.id]: ['mark:' + carryMark.id] },
      light: { places: [high + 1] },
    });
  }
}

// ── Column subtraction ───────────────────────────────────────────────────────

function subtractColumns(m: Maker, a: PlaceRow, b: PlaceRow, result: PlaceRow): void {
  const low = Math.min(lowOf(a), lowOf(b));
  const high = highOf(a);
  const top = new Map<number, number>();
  a.cells.forEach((c) => top.set(c.place, c.digit));
  const markAt = new Map<number, PlaceMark>();
  const struck = new Set<string>();
  const source = (p: number): string => {
    const mk = markAt.get(p);
    if (mk) return 'mark:' + mk.id;
    return (cellAt(a, p) as PlaceCell).id;
  };
  const bHigh = highOf(b);
  const zeroRun = new ZeroRun(m, (names) => `${names}: 0 take away 0 is 0.`);
  for (let p = low; p <= Math.min(bHigh, high); p++) {
    const bc = cellAt(b, p);
    if (!bc) continue;
    const name = cap(placeName(p));
    let t = top.get(p) ?? 0;
    let borrowed = false;
    const here = cellAt(result, p);
    if (t === 0 && bc.digit === 0 && here && !markAt.has(p)) {
      zeroRun.add(p, here.id, [source(p), bc.id]);
      continue;
    }
    zeroRun.flush();
    if (t < bc.digit) {
      let q = p + 1;
      while (q <= high && (top.get(q) ?? 0) === 0) q++;
      if (q > high) return;
      const oldQ = top.get(q) as number;
      top.set(q, oldQ - 1);
      for (let r = p + 1; r < q; r++) top.set(r, 9);
      top.set(p, t + 10);
      const marks: PlaceMark[] = [];
      const strike: string[] = [];
      for (let r = q; r >= p; r--) {
        const mk = m.mark('borrow', a.id, r, String(top.get(r)));
        marks.push(mk);
        markAt.set(r, mk);
        const cell = cellAt(a, r);
        if (cell && !struck.has(cell.id)) {
          struck.add(cell.id);
          strike.push(cell.id);
        }
      }
      const zeros: number[] = [];
      for (let r = p + 1; r < q; r++) zeros.push(r);
      const frame: PlaceFrame = {
        say: '',
        marks,
        strike,
        light: { places: Array.from({ length: q - p + 1 }, (_, i) => p + i) },
        badge: { row: a.id, text: `still ${written(valueOf(a))}` },
      };
      if (zeros.length === 0) {
        frame.say = `${name}: ${t} is less than ${bc.digit}. Borrow 1 ${placeOne(q)} from the ${placeName(q)}: ${oldQ} becomes ${oldQ - 1}, and the ${placeName(p)} become ${t + 10}.`;
      } else {
        const zeroNames = listOf(zeros.map(placeName));
        frame.say = `${name}: ${t} is less than ${bc.digit}, and the ${zeroNames} have 0. Borrow from the ${placeName(q)}: ${oldQ} becomes ${oldQ - 1}, ${zeros.length === 1 ? 'the 0 becomes 9' : 'each 0 becomes 9'}, and the ${placeName(p)} become ${t + 10}.`;
      }
      if (!m.zoomed) {
        frame.zoom = { kind: 'borrow', high: p + 1 };
        m.zoomed = true;
      }
      if (m.canAsk() && !m.regroupAsked) {
        m.regroupAsked = true;
        const flip = bc.digit - t;
        frame.ask = m.ask({
          prompt: `${name}: ${t} take away ${bc.digit}. What do we do?`,
          choices: [`Borrow from the ${placeName(p + 1)}`, `Do ${bc.digit} take away ${t}`],
          answer: 0,
          ifNot: `If we turn it round, ${flip} and ${bc.digit} make ${flip + bc.digit}, not ${t}. So we borrow from the ${placeName(p + 1)} instead.`,
          miss: { 1: { row: a.id, place: p, text: `${flip} + ${bc.digit} = ${flip + bc.digit}, not ${t}` } },
        });
      }
      m.frame(frame);
      t += 10;
      borrowed = true;
    }
    const r = t - bc.digit;
    const res = cellAt(result, p);
    const from = { [res ? res.id : '']: [source(p), bc.id] };
    if (res) {
      m.frame({
        say: borrowed ? `${t} take away ${bc.digit} is ${r}.` : `${name}: ${t} take away ${bc.digit} is ${r}.`,
        show: [res.id],
        from,
        light: { places: [p] },
      });
    } else {
      m.frame({
        say: `${name}: ${t} take away ${bc.digit} leaves 0. A 0 at the front is not written.`,
        light: { places: [p] },
      });
    }
  }
  zeroRun.flush();
  // Above the bottom number: what is left on top comes straight down.
  const down: PlaceCell[] = [];
  const downDigits: number[] = [];
  for (let p = bHigh + 1; p <= high; p++) {
    const res = cellAt(result, p);
    if (res) {
      down.push(res);
      downDigits.push(top.get(p) ?? 0);
    }
  }
  if (down.length > 0) {
    const from: Record<string, string[]> = {};
    down.forEach((c) => { from[c.id] = [source(c.place)]; });
    const what = down.length === 1
      ? `The ${downDigits[0]} in the ${placeName(down[0].place)} comes straight down.`
      : `The rest come straight down: ${listOf(downDigits.slice().reverse().map(String))}.`;
    m.frame({ say: what, show: down.map((c) => c.id), from, light: { places: down.map((c) => c.place) } });
  } else if (high > bHigh && (top.get(high) ?? 0) === 0) {
    m.frame({ say: `The ${placeName(high)} now have 0, so nothing more is written.`, light: { places: [high] } });
  }
}

// ── Short multiplication (by one digit) ───────────────────────────────────────

export function multiplyColumns(m: Maker, a: PlaceRow, d: number, result: PlaceRow): void {
  let carry = 0;
  let carryMark: PlaceMark | null = null;
  const low = lowOf(a);
  const high = highOf(a);
  for (let p = low; p <= high; p++) {
    const cell = cellAt(a, p) as PlaceCell;
    const prod = d * cell.digit;
    const total = prod + carry;
    const out = total % 10;
    const next = Math.floor(total / 10);
    const res = cellAt(result, p);
    if (!res) return;
    const name = cap(placeName(p));
    const sources = [cell.id].concat(carryMark ? ['mark:' + carryMark.id] : []);
    let text = carry > 0
      ? `${name}: ${d} times ${cell.digit} is ${prod}, and the carried ${carry} makes ${total}.`
      : `${name}: ${d} times ${cell.digit} is ${total}.`;
    const frame: PlaceFrame = { say: '', show: [res.id], from: { [res.id]: sources }, light: { places: [p] } };
    if (next > 0) {
      const mk = m.mark('carry', a.id, p + 1, String(next));
      frame.marks = [mk];
      text += ` Write ${out}, carry ${next}.`;
      if (!m.zoomed && total >= 10 && total < 20) {
        frame.zoom = { kind: 'carry', high: p + 1 };
        m.zoomed = true;
      }
      carryMark = mk;
    } else {
      carryMark = null;
    }
    frame.say = text;
    carry = next;
    m.frame(frame);
  }
  if (carry > 0 && carryMark) {
    const res = cellAt(result, high + 1);
    if (!res) return;
    m.frame({
      say: `The carried ${carry} comes down into the ${placeName(high + 1)}.`,
      show: [res.id],
      from: { [res.id]: ['mark:' + carryMark.id] },
      light: { places: [high + 1] },
    });
  }
}

// ── A column sum, with its check ──────────────────────────────────────────────

export type ColumnOp = '+' | '−' | '×';

/** Can the board do this one operation as a column sum? (Not a slide: see slideBy.) */
export function columnable(op: ColumnOp, terms: Dec[]): boolean {
  if (terms.length < 2) return false;
  // Worth a written column method: a number of three or more digits, or a decimal.
  const wide = terms.some((t) => !isWhole(t) || t.n >= BigInt(100));
  if (op === '+') return wide && terms.length <= MAX_ADDENDS;
  if (terms.length !== 2) return false;
  if (op === '−') return wide && cmp(terms[0], terms[1]) >= 0;
  // ×: a whole number of two or more digits times one digit from 2 to 9.
  const [x, y] = terms;
  if (!isWhole(x) || !isWhole(y)) return false;
  // × 10, 100, 1000 is a slide, not a column sum.
  const ten = (d: Dec) => /^10+$/.test(decStr(d));
  if (ten(x) || ten(y)) return false;
  const single = (d: Dec) => d.n >= BigInt(2) && d.n <= BigInt(9);
  const multi = (d: Dec) => d.n >= BigInt(10);
  return (single(y) && multi(x)) || (single(x) && multi(y));
}

/** The result of one operation, exactly. */
export function resultOf(op: ColumnOp, terms: Dec[]): Dec | null {
  if (op === '+') return terms.reduce((s, t) => add(s, t), fromInt(0));
  if (op === '−') return sub(terms[0], terms[1]);
  return terms.reduce((s, t) => mul(s, t), fromInt(1));
}

export interface ColumnWork {
  operands: PlaceRow[];
  result: PlaceRow;
}

/**
 * Lay out and work a column sum in `block`. Operands equal to a row already on the
 * board (`reuse`, in order, the two rows just above) are worked in place; otherwise
 * each operand is written fresh, flying from a row with the same value when there is one.
 */
export function columnWork(
  m: Maker,
  op: ColumnOp,
  terms: Dec[],
  block: number,
  opts: { reuse?: PlaceRow[]; copyFrom?: PlaceRow[]; intro?: string },
): ColumnWork | null {
  const res = resultOf(op, terms);
  if (!res) return null;
  if (op === '×') {
    // The many-digit number on top, the one digit under it.
    const [x, y] = terms;
    const bigFirst = x.n >= BigInt(10);
    const big = bigFirst ? x : y;
    const digit = Number((bigFirst ? y : x).n);
    const a = m.row('operand', big, block);
    const b = m.row('operand', fromInt(digit), block, { op: '×' });
    const result = m.row('result', res, block, { rule: true });
    const from: Record<string, string[]> = {};
    copyCells(a, opts.copyFrom, from);
    copyCells(b, opts.copyFrom, from);
    m.frame({
      say: opts.intro ?? `Write ${say(big)}, and the ${digit} under its ones. Multiply each digit by ${digit}, starting with the ones.`,
      show: [a.id, b.id, 'op:' + b.id, 'rule:' + result.id],
      from: Object.keys(from).length ? from : undefined,
    });
    m.line();
    multiplyColumns(m, a, digit, result);
    m.facts.push({ kind: 'product', a: a.id, b: b.id, result: result.id });
    return { operands: [a, b], result };
  }
  const low = Math.min(...terms.map(lowestPlace), lowestPlace(res));
  let operands: PlaceRow[];
  const from: Record<string, string[]> = {};
  const show: string[] = [];
  const reuse = opts.reuse;
  if (reuse && reuse.length === terms.length && reuse.every((r, i) => eq(valueOf(r), terms[i])) && reuse.every((r) => lowOf(r) === low)) {
    operands = reuse;
    operands.forEach((r, i) => { if (i > 0) r.op = op; });
  } else {
    operands = terms.map((t, i) => m.row('operand', t, block, { low, op: i > 0 ? op : undefined }));
    operands.forEach((r) => {
      copyCells(r, opts.copyFrom, from);
      show.push(r.id);
    });
  }
  const result = m.row('result', res, block, { low, rule: true });
  operands.slice(1).forEach((r) => show.push('op:' + r.id));
  show.push('rule:' + result.id);
  const padded = terms.some((t) => lowestPlace(t) > low);
  const decimals = low < 0;
  let intro = opts.intro;
  if (!intro) {
    if (op === '+') {
      intro = terms.length === 2
        ? `Write ${say(terms[0])} and ${say(terms[1])} under each other, lined up ${decimals ? 'on the point' : 'by place'}. Add from the ${placeName(low)}.`
        : `Write the ${terms.length} numbers under each other, lined up ${decimals ? 'on the point' : 'by place'}. Add from the ${placeName(low)}.`;
    } else {
      intro = `Write ${say(terms[0])} on top and ${say(terms[1])} under it, lined up ${decimals ? 'on the point' : 'by place'}. Take away from the ${placeName(low)}.`;
    }
    if (padded) intro += ` Zeros fill the empty decimal places.`;
  }
  m.frame({ say: intro, show, from: Object.keys(from).length ? from : undefined });
  m.line();
  if (op === '+') {
    addColumns(m, operands, result);
    m.facts.push({ kind: 'sum', rows: operands.map((r) => r.id), result: result.id, top: operands[0].id });
  } else {
    subtractColumns(m, operands[0], operands[1], result);
    m.facts.push({ kind: 'difference', a: operands[0].id, b: operands[1].id, result: result.id });
  }
  return { operands, result };
}

/** Cells of `row` fly from the cells of an earlier row with the same value. */
export function copyCells(row: PlaceRow, candidates: PlaceRow[] | undefined, from: Record<string, string[]>): void {
  const src = (candidates ?? []).find((r) => r.value === row.value);
  if (!src) return;
  for (const c of row.cells) {
    const s = cellAt(src, c.place);
    if (s && s.digit === c.digit) from[c.id] = [s.id];
  }
}

/** The check, in a new block: the opposite operation rebuilds a number we started with. */
export function columnCheck(m: Maker, op: ColumnOp, work: ColumnWork, block: number): boolean {
  const { operands, result } = work;
  m.line();
  if (op === '−') {
    // a − b = c: c + b should give a.
    const [a, b] = operands;
    const low = Math.min(lowOf(result), lowOf(b));
    const c2 = m.row('check', valueOf(result), block, { low });
    const b2 = m.row('check', valueOf(b), block, { low, op: '+' });
    const s = m.row('check', valueOf(a), block, { low, rule: true });
    const from: Record<string, string[]> = {};
    copyCells(c2, [result], from);
    copyCells(b2, [b], from);
    m.frame({
      say: `Check: add ${say(valueOf(result))} and ${say(valueOf(b))}.`,
      show: [c2.id, b2.id, 'op:' + b2.id, 'rule:' + s.id],
      from,
    });
    const marks = carriesFor([c2, b2], c2.id, m);
    m.frame({ say: `They make ${say(valueOf(a))}, the number we started with.`, show: [s.id], marks, tick: s.id });
    m.facts.push({ kind: 'sum', rows: [c2.id, b2.id], result: s.id, top: c2.id });
    m.facts.push({ kind: 'same', a: s.id, b: a.id });
    return true;
  }
  if (op === '+') {
    // a + b (+ …) = c: c − (the last number) should leave the others.
    const last = operands[operands.length - 1];
    const rest = operands.slice(0, -1);
    const restValue = rest.reduce((t, r) => add(t, valueOf(r)), fromInt(0));
    const low = Math.min(lowOf(result), lowOf(last), lowestPlace(restValue));
    const c2 = m.row('check', valueOf(result), block, { low });
    const l2 = m.row('check', valueOf(last), block, { low, op: '−' });
    const s = m.row('check', restValue, block, { low, rule: true });
    const from: Record<string, string[]> = {};
    copyCells(c2, [result], from);
    copyCells(l2, [last], from);
    m.frame({
      say: `Check: take ${say(valueOf(last))} back off ${say(valueOf(result))}.`,
      show: [c2.id, l2.id, 'op:' + l2.id, 'rule:' + s.id],
      from,
    });
    const { marks, strike } = borrowsFor(c2, l2, m);
    m.frame({
      say: rest.length === 1
        ? `We are back to ${say(restValue)}, the number we started with.`
        : `${say(restValue)} is left: what the other numbers make together.`,
      show: [s.id],
      marks,
      strike,
      tick: s.id,
    });
    m.facts.push({ kind: 'difference', a: c2.id, b: l2.id, result: s.id });
    if (rest.length === 1) m.facts.push({ kind: 'same', a: s.id, b: rest[0].id });
    else m.facts.push({ kind: 'sumOf', rows: rest.map((r) => r.id), row: s.id });
    return true;
  }
  return false;
}

/** The carries of a column addition, as marks on `top`, all at once (the check). */
function carriesFor(rows: PlaceRow[], top: string, m: Maker): PlaceMark[] {
  const low = Math.min(...rows.map(lowOf));
  const high = Math.max(...rows.map(highOf));
  const out: PlaceMark[] = [];
  let carry = 0;
  for (let p = low; p <= high; p++) {
    const total = rows.reduce((s, r) => s + (cellAt(r, p)?.digit ?? 0), 0) + carry;
    carry = Math.floor(total / 10);
    if (carry > 0) out.push(m.mark('carry', top, p + 1, String(carry)));
  }
  return out;
}

/** The borrows of a column subtraction, as marks and crossings-out on `a`, all at once (the check). */
function borrowsFor(a: PlaceRow, b: PlaceRow, m: Maker): { marks: PlaceMark[]; strike: string[] } {
  const top = new Map<number, number>();
  a.cells.forEach((c) => top.set(c.place, c.digit));
  const latest = new Map<number, number>();
  const high = highOf(a);
  for (let p = lowOf(a); p <= high; p++) {
    const bd = cellAt(b, p)?.digit ?? 0;
    const t = top.get(p) ?? 0;
    if (t >= bd) continue;
    let q = p + 1;
    while (q <= high && (top.get(q) ?? 0) === 0) q++;
    if (q > high) break;
    top.set(q, (top.get(q) as number) - 1);
    for (let r = p + 1; r < q; r++) top.set(r, 9);
    top.set(p, t + 10);
    for (let r = p; r <= q; r++) latest.set(r, top.get(r) as number);
  }
  const marks: PlaceMark[] = [];
  const strike: string[] = [];
  Array.from(latest.keys()).sort((x, y) => y - x).forEach((p) => {
    marks.push(m.mark('borrow', a.id, p, String(latest.get(p))));
    const cell = cellAt(a, p);
    if (cell) strike.push(cell.id);
  });
  return { marks, strike };
}

// ── Jobs ─────────────────────────────────────────────────────────────────────

/** One column sum: `a + b (+ c + d)`, `a − b`, or a many-digit number × one digit. */
export interface ColumnJob {
  id: string;
  op: ColumnOp;
  terms: Dec[];
  /** 'handback': stop after the working (no ring, no check); the lesson's own ending follows. */
  ends?: PlaceScene['ends'];
  /**
   * Grade 4 only (design/living-maths/G4-PLAN.md, Phase 2): a small sum, + or − of whole numbers
   * under 100 with at least one of two digits, worked in the tens and ones columns. Left out,
   * only sums `columnable` takes (a number of three or more digits, or a decimal).
   */
  small?: boolean;
}

/** A Grade 4 small sum: two whole numbers under 100, at least one with two digits, + or − (never below 0). */
export function smallSum(op: ColumnOp, terms: Dec[]): boolean {
  if (terms.length !== 2 || (op !== '+' && op !== '−')) return false;
  if (!terms.every((t) => isWhole(t) && t.n >= BigInt(1) && t.n < BigInt(100))) return false;
  if (!terms.some((t) => t.n >= BigInt(10))) return false;
  return op === '+' || cmp(terms[0], terms[1]) >= 0;
}

export function buildColumnScene(job: ColumnJob): PlaceScene | null {
  if (!(job.small ? smallSum(job.op, job.terms) : columnable(job.op, job.terms))) return null;
  const m = new Maker();
  m.line();
  const work = columnWork(m, job.op, job.terms, 0, {});
  if (!work) return null;
  const res = valueOf(work.result);
  const title = job.terms.map(written).join(` ${job.op} `) + ' = ' + written(res);
  if (job.ends === 'handback') return m.scene(job.id, title, work.result, 'handback');
  m.line();
  const opWord = job.op === '+' ? 'plus' : job.op === '−' ? 'take away' : 'times';
  const sentence = job.terms.map(say).join(` ${opWord} `);
  m.frame({ say: `So ${sentence} is ${say(res)}.`, ring: work.result.id });
  if (job.op === '×') {
    if (!multiplyCheck(m, work)) return null;
  } else if (!columnCheck(m, job.op, work, 1)) return null;
  return m.scene(job.id, title, work.result, 'answer');
}

/** The check for × one digit: the number's parts times the digit add back to the answer. */
export function multiplyCheck(m: Maker, work: ColumnWork): boolean {
  const [a, b] = work.operands;
  const d = Number(valueOf(b).n);
  const parts = a.cells.filter((c) => c.digit > 0).map((c) => decStr(shift(fromInt(c.digit * d), c.place)));
  if (parts.length < 2) return false;
  const pieces = a.cells.filter((c) => c.digit > 0).map((c) => written(shift(fromInt(c.digit), c.place)));
  m.line();
  m.frame({
    say: `Check: break ${say(valueOf(a))} into ${listOf(pieces)}, and multiply each part by ${d}.`,
    expand: { row: work.result.id, parts, lead: `${written(valueOf(a))} × ${d} =` },
  });
  m.frame({ say: `The parts add up to ${say(valueOf(work.result))} again.`, tick: work.result.id });
  return true;
}

// ── Slides: × or ÷ 10, 100, 1000 ─────────────────────────────────────────────

export interface SlideJob {
  id: string;
  number: Dec;
  /** +2: × 100. −1: ÷ 10. */
  by: number;
  /** 'handback': stop after the slides (no ring, no check). */
  ends?: PlaceScene['ends'];
  /** The most places it may slide (3 unless said: × 10,000 is four slides). */
  maxBy?: number;
}

/** Slide a row one place at a time (or `by` places at once). Returns the new row. */
function slideRow(m: Maker, from: PlaceRow, by: number, role: RowRole, block: number): PlaceRow {
  const value = shift(valueOf(from), by);
  const to = m.row(role, value, block);
  m.facts.push({ kind: 'slide', from: from.id, to: to.id, by });
  return to;
}

export function slideFlights(from: PlaceRow, to: PlaceRow, by: number): { from: Record<string, string[]>; zeros: number } {
  const out: Record<string, string[]> = {};
  let zeros = 0;
  for (const c of to.cells) {
    const src = cellAt(from, c.place - by);
    if (src && src.digit === c.digit) out[c.id] = [src.id];
    else zeros += 1;
  }
  return { from: out, zeros };
}

export function buildSlideScene(job: SlideJob): PlaceScene | null {
  const { number, by } = job;
  if (by === 0 || Math.abs(by) > (job.maxBy ?? 3)) return null;
  if (norm(number).n === BigInt(0)) return null;
  const m = new Maker();
  m.line();
  const start = m.row('number', number, 0);
  m.frame({ say: `Here is ${say(number)} in the place value chart.`, show: [start.id] });
  const times = by > 0;
  const factor = shift(fromInt(1), Math.abs(by));
  m.line();
  let prev = start;
  const step = times ? 1 : -1;
  for (let i = 0; i < Math.abs(by); i++) {
    const next = slideRow(m, prev, step, 'result', 0);
    const { from, zeros } = slideFlights(prev, next, step);
    let text = times
      ? `${i === 0 ? 'Times 10' : 'Times 10 again'}: every digit moves one place to the left, worth ten times as much.`
      : `${i === 0 ? 'Share by 10' : 'Share by 10 again'}: every digit moves one place to the right, worth a tenth as much.`;
    if (zeros > 0) text += ` ${zeros === 1 ? 'A 0 holds' : 'Zeros hold'} the empty ${zeros === 1 ? 'place' : 'places'}.`;
    text += ` Now it is ${say(valueOf(next))}.`;
    const frame: PlaceFrame = { say: text, show: [next.id], from, light: { cells: next.cells.map((c) => c.id) } };
    if (i === 0 && m.canAsk()) {
      const other = shift(number, -by);
      const ask: PlaceAsk = {
        prompt: times
          ? `We multiply by ${written(factor)}. Which way will the digits slide?`
          : `We divide by ${written(factor)}. Which way will the digits slide?`,
        choices: ['Left, worth more', 'Right, worth less'],
        answer: times ? 0 : 1,
        ifNot: times
          ? `Times ${written(factor)} makes a number bigger, so the digits slide to the left.`
          : `Sharing by ${written(factor)} makes a number smaller, so the digits slide to the right.`,
        miss: {
          [times ? 1 : 0]: {
            row: start.id,
            place: digitsOf(number)[0].place,
            text: times
              ? `${written(number)} ÷ ${written(factor)} = ${written(other)}, smaller`
              : `${written(number)} × ${written(factor)} = ${written(other)}, bigger`,
          },
        },
      };
      frame.ask = m.ask(ask);
    }
    m.frame(frame);
    prev = next;
  }
  const result = prev;
  const title = `${written(number)} ${times ? '×' : '÷'} ${written(factor)} = ${written(valueOf(result))}`;
  if (job.ends === 'handback') return m.scene(job.id, title, result, 'handback');
  m.line();
  m.frame({
    say: `So ${say(number)} ${times ? 'times' : 'divided by'} ${written(factor)} is ${say(valueOf(result))}. The point stayed still; the digits moved.`,
    ring: result.id,
  });
  m.line();
  const back = slideRow(m, result, -by, 'check', 1);
  const fl = slideFlights(result, back, -by);
  const places = Math.abs(by) === 1 ? 'one place' : `${Math.abs(by)} places`;
  m.frame({
    say: times
      ? `Check: share ${say(valueOf(result))} by ${written(factor)}. Every digit slides ${places} back to the right.`
      : `Check: multiply ${say(valueOf(result))} by ${written(factor)}. Every digit slides ${places} back to the left.`,
    show: [back.id],
    from: fl.from,
  });
  m.frame({ say: `Back to ${say(number)}, where we started.`, tick: back.id });
  m.facts.push({ kind: 'same', a: back.id, b: start.id });
  return m.scene(job.id, title, result, 'answer');
}

// ── The chart: place value, face value, then one column sum ───────────────────

export type ChartStep =
  | { kind: 'value'; place: number }
  | { kind: 'face'; place: number }
  | { kind: 'column'; op: ColumnOp; terms: Dec[] };

export interface ChartJob {
  id: string;
  /** A whole number of at most 9 digits. */
  number: Dec;
  steps: ChartStep[];
  /** 'answer': the last step (or the number itself, with no steps) is the keyed answer. */
  ends: PlaceScene['ends'];
}

/** Choices for "what is each one in this column worth?": three columns next to each other. */
export function worthChoices(p: number): { choices: string[]; answer: number; places: number[] } {
  const first = p === 0 ? 0 : p - 1;
  const places = [first, first + 1, first + 2];
  return { choices: places.map(worthText), answer: places.indexOf(p), places };
}

export function buildChartScene(job: ChartJob): PlaceScene | null {
  const { number } = job;
  if (!isWhole(number) || norm(number).n === BigInt(0)) return null;
  const digits = digitsOf(number);
  if (digits.length > 9) return null;
  const m = new Maker();
  m.line();
  const numRow = m.row('number', number, 0);
  m.frame({ say: `Here is ${say(number)} in the place value chart.`, show: [numRow.id] });
  let last: PlaceRow = numRow;
  let valuesShown = 0;
  let block = 0;
  let columns = 0;
  let work: ColumnWork | null = null;
  let workOp: ColumnOp | null = null;
  const byValue: PlaceRow[] = [numRow];
  for (const step of job.steps) {
    if (step.kind === 'value' || step.kind === 'face') {
      if (columns > 0) return null; // values come before the sum
      const cell = cellAt(numRow, step.place);
      if (!cell || cell.digit === 0) return null;
      m.line();
      if (step.kind === 'face') {
        const row = m.row('face', fromInt(cell.digit), block);
        m.frame({
          say: `The face value of the ${cell.digit} in the ${placeName(step.place)} is just the digit: ${cell.digit}.`,
          show: [row.id],
          from: { [row.cells[0].id]: [cell.id] },
          light: { cells: [cell.id] },
        });
        m.facts.push({ kind: 'face', cell: cell.id, row: row.id });
        last = row;
        byValue.push(row);
        continue;
      }
      const value = shift(fromInt(cell.digit), step.place);
      const row = m.row('value', value, block);
      // Said the Indian way: "1 lakh", not "1,00,000".
      const worth = say(shift(fromInt(1), step.place));
      const fromDigit = { [row.cells[0].id]: [cell.id] };
      if (valuesShown === 0) {
        m.frame({
          say: `The ${cell.digit} we want is in the ${placeName(step.place)} column.`,
          light: { places: [step.place], cells: [cell.id] },
        });
        const worthFrame: PlaceFrame = {
          say: `Each one in the ${placeName(step.place)} column is worth ${worth}.`,
          worth: [step.place],
          light: { places: [step.place], cells: [cell.id] },
        };
        if (m.canAsk()) {
          const wc = worthChoices(step.place);
          const miss: PlaceAsk['miss'] = {};
          wc.places.forEach((q, i) => {
            if (i !== wc.answer) miss[i] = { row: numRow.id, place: step.place, text: `${worthText(q)} is for the ${placeName(q)}` };
          });
          worthFrame.ask = m.ask({
            prompt: `What is each one in the ${placeName(step.place)} column worth?`,
            choices: wc.choices,
            answer: wc.answer,
            ifNot: `Each column is worth ten times the one on its right. The ${placeName(step.place)} column is worth ${worth}.`,
            miss,
          });
        }
        m.frame(worthFrame);
        m.frame({
          say: step.place === 0
            ? `${cell.digit} ones is just ${say(value)}.`
            : `${cell.digit} ${placeName(step.place)}: ${cell.digit} times ${worth} is ${say(value)}. Zeros hold the places after it.`,
          show: [row.id],
          from: fromDigit,
          light: { cells: [cell.id] },
        });
      } else {
        m.frame({
          say: `The ${cell.digit} is in the ${placeName(step.place)}, where each one is worth ${worth}.`,
          worth: [step.place],
          light: { places: [step.place], cells: [cell.id] },
        });
        m.frame({
          say: `${cell.digit} times ${worth} is ${say(value)}.`,
          show: [row.id],
          from: fromDigit,
          light: { cells: [cell.id] },
        });
      }
      m.facts.push({ kind: 'value', cell: cell.id, row: row.id });
      valuesShown += 1;
      last = row;
      byValue.push(row);
      continue;
    }
    // One column sum.
    if (columns > 0) return null;
    if (!columnable(step.op, step.terms)) return null;
    columns += 1;
    m.line();
    const prior = m.rows.filter((r) => r.role === 'value' || r.role === 'face');
    const lastTwo = prior.slice(-2);
    const inPlace = step.op !== '×' && step.terms.length === 2 && lastTwo.length === 2 && m.rows[m.rows.length - 1] === lastTwo[1]
      && m.rows[m.rows.length - 2] === lastTwo[0];
    if (!inPlace) block += 1;
    const intro = inPlace
      ? step.op === '+'
        ? `Now add the two, column by column, from the ones.`
        : `Now take ${say(step.terms[1])} away from ${say(step.terms[0])}, column by column, from the ones.`
      : undefined;
    work = columnWork(m, step.op, step.terms, block, { reuse: inPlace ? lastTwo : undefined, copyFrom: byValue, intro });
    if (!work) return null;
    workOp = step.op;
    last = work.result;
  }
  if (job.ends === 'handback') {
    if (last === numRow) return null;
    return m.scene(job.id, written(number), last, 'handback');
  }
  // Ring the answer, then check it.
  m.line();
  const value = valueOf(last);
  if (last === numRow) {
    m.frame({ say: `So the number is ${say(number)}.`, ring: numRow.id });
  } else if (last.role === 'value') {
    const cell = numRow.cells.find((c) => eq(shift(fromInt(c.digit), c.place), value) && c.digit > 0) as PlaceCell;
    m.frame({ say: `So the place value of the ${cell.digit} is ${say(value)}.`, ring: last.id });
  } else if (last.role === 'face') {
    m.frame({ say: `So the face value is ${say(value)}.`, ring: last.id });
  } else if (work && workOp) {
    const opWord = workOp === '+' ? 'plus' : workOp === '−' ? 'take away' : 'times';
    const terms = work.operands.map((r) => valueOf(r));
    m.frame({ say: `So ${terms.map(say).join(` ${opWord} `)} is ${say(value)}.`, ring: last.id });
  }
  m.line();
  if (work && workOp) {
    if (workOp === '×') {
      if (!multiplyCheck(m, work)) return null;
    } else if (!columnCheck(m, workOp, work, block + 1)) return null;
  } else {
    // Expanded form: the number is the sum of its digits' place values.
    const nonzero = numRow.cells.filter((c) => c.digit > 0);
    if (nonzero.length < 2) return null;
    const parts = nonzero.map((c) => decStr(shift(fromInt(c.digit), c.place)));
    const lit = last.role === 'value' ? parts.indexOf(last.value) : undefined;
    m.frame({
      say: `Check: break ${say(number)} into the values of its digits.`,
      expand: { row: numRow.id, parts, lead: `${written(number)} =`, lit: lit !== undefined && lit >= 0 ? lit : undefined },
    });
    m.frame({
      say: last.role === 'value'
        ? `They add back to ${say(number)}, and our ${say(value)} is one of them.`
        : `They add back to ${say(number)}.`,
      tick: numRow.id,
    });
  }
  return m.scene(job.id, written(number), last, 'answer');
}

/** For tests and the adapter: "1,000" → exact. */
export function dec(text: string): Dec {
  const d = parseDec(text);
  if (!d) throw new Error('not a number: ' + text);
  return d;
}

export type { StepAsk };
