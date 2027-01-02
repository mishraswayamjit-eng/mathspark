/**
 * A chain of column sums on the place-value board (Grade 4, Release 4.3): the lesson works a
 * word problem in two or three written steps, each one a column sum the board can do, each
 * later step starting from a number an earlier step made ("28.75 + 12.50 = 41.25", then
 * "50.00 − 41.25 = 8.75"). Every step is worked in its own block, in the lesson's order, the
 * numbers a step takes from an earlier one flying down from where that step wrote them; the
 * last step's answer is ringed and checked by the opposite operation.
 *
 * A step may be:
 *   - + of two to four numbers, or − of two (a column sum as `columnable` takes it, or a
 *     Grade 4 small sum of tens and ones);
 *   - a whole number times one digit (short multiplication; one digit times one digit when it
 *     makes 10 or more, as the board's times-table scene writes it), or a decimal times one
 *     digit, lined up on the point;
 *   - × or ÷ by 10, 100 or 1000 (the digits slide).
 *
 * The generator refuses what it cannot show truthfully; every claim is a fact the board's own
 * truth rules check (./checks.ts). No model is called. Client-safe: no server imports.
 */

import {
  MAX_ASKS, Maker, cap, columnCheck, columnWork, columnable, copyCells, lowOf, multiplyCheck, multiplyColumns,
  say, slideFlights, smallSum, valueOf, written, type ColumnWork,
} from './build';
import { add, decStr, digitsOf, fromInt, isWhole, mul, norm, placeName, shift, sub, type Dec } from './num';
import type { StepAsk } from '../types';
import type { PlaceAsk, PlaceFrame, PlaceRow, PlaceScene } from './types';

/** One written step of the lesson: "a op b (op c …)". */
export interface ChainStep {
  op: '+' | '−' | '×' | '÷';
  terms: Dec[];
}

/** How the board works a step, or null when it cannot. */
export type ChainKind =
  | { kind: 'column'; op: '+' | '−'; terms: Dec[] }
  | { kind: 'product'; big: Dec; digit: number }
  | { kind: 'decProduct'; big: Dec; digit: number }
  | { kind: 'slide'; number: Dec; by: number };

/** 10^k for k = 1 to 3 → k, else null. */
function tenPower(d: Dec): number | null {
  const s = decStr(d);
  return /^10{1,3}$/.test(s) ? s.length - 1 : null;
}

function oneDigit(d: Dec): boolean {
  return isWhole(d) && d.n >= BigInt(2) && d.n <= BigInt(9);
}

export function chainKind(step: ChainStep): ChainKind | null {
  const { op, terms } = step;
  if (op === '+' || op === '−') {
    if (!columnable(op, terms) && !smallSum(op, terms)) return null;
    return { kind: 'column', op, terms };
  }
  if (terms.length !== 2) return null;
  const [x, y] = terms;
  if (op === '÷') {
    const k = tenPower(y);
    return k && norm(x).n > BigInt(0) ? { kind: 'slide', number: x, by: -k } : null;
  }
  const kx = tenPower(x);
  const ky = tenPower(y);
  if (ky && !kx && norm(x).n > BigInt(0)) return { kind: 'slide', number: x, by: ky };
  if (kx && !ky && norm(y).n > BigInt(0)) return { kind: 'slide', number: y, by: kx };
  if (kx || ky) return null;
  const pick = (big: Dec, d: Dec): ChainKind | null => {
    if (!oneDigit(d)) return null;
    // A whole number times one digit; one digit times one digit only when it makes 10 or more.
    if (isWhole(big)) return big.n >= BigInt(10) || (oneDigit(big) && big.n * d.n >= BigInt(10)) ? { kind: 'product', big, digit: Number(d.n) } : null;
    return { kind: 'decProduct', big, digit: Number(d.n) };
  };
  return pick(x, y) ?? pick(y, x);
}

/**
 * A beat of the lesson's own between two steps that writes nothing: what it says (why the next
 * step is done), and the child's turn when it asks one ("Now how do we find the change?").
 */
export interface ChainNote {
  say: string;
  ask?: StepAsk;
}

export interface ChainJob {
  id: string;
  /** Two or three steps, in the lesson's order. */
  steps: ChainStep[];
  /**
   * The lesson's beats before each step (notes[i] come before step i; notes[0] is unused), said
   * in their place. A note that asks must be the last before its step: the child's choice opens
   * that step. When any note asks, the board asks nothing of its own.
   */
  notes?: ChainNote[][];
}

/** At most three steps: each takes a block, and the check one more. */
export const MAX_CHAIN_STEPS = 3;

interface Worked {
  kind: ChainKind;
  /** The rows the step starts from (its numbers), and the row it makes. */
  operands: PlaceRow[];
  result: PlaceRow;
  /** The slide's steps, each a new row (slides only). */
  slides: PlaceRow[];
}

function lowest(d: Dec): number {
  return -norm(d).s;
}

/** The step's opening words: the first step starts, later ones go on ("Next, write …"). */
function opening(first: boolean, rest: string): string {
  return first ? cap(rest) : `Next, ${rest}`;
}

function workColumn(m: Maker, k: Extract<ChainKind, { kind: 'column' }>, block: number, first: boolean, earlier: PlaceRow[]): Worked | null {
  const values = k.terms;
  const result = k.op === '+' ? values.reduce((s, t) => add(s, t), fromInt(0)) : sub(values[0], values[1]);
  if (!result) return null;
  const low = Math.min(...values.map(lowest), lowest(result));
  const decimals = low < 0;
  const padded = values.some((t) => lowest(t) > low);
  let intro = k.op === '+'
    ? values.length === 2
      ? `write ${say(values[0])} and ${say(values[1])} under each other, lined up ${decimals ? 'on the point' : 'by place'}. Add from the ${placeName(low)}.`
      : `write the ${values.length} numbers under each other, lined up ${decimals ? 'on the point' : 'by place'}. Add from the ${placeName(low)}.`
    : `write ${say(values[0])} on top and ${say(values[1])} under it, lined up ${decimals ? 'on the point' : 'by place'}. Take away from the ${placeName(low)}.`;
  if (padded) intro += ' Zeros fill the empty decimal places.';
  const work = columnWork(m, k.op, values, block, { copyFrom: earlier, intro: opening(first, intro) });
  if (!work) return null;
  return { kind: k, operands: work.operands, result: work.result, slides: [] };
}

function workProduct(m: Maker, k: Extract<ChainKind, { kind: 'product' | 'decProduct' }>, block: number, first: boolean, earlier: PlaceRow[]): Worked | null {
  const { big, digit } = k;
  const a = m.row('operand', big, block);
  const b = m.row('operand', fromInt(digit), block, { op: '×' });
  const result = m.row('result', mul(big, fromInt(digit)), block, { low: lowOf(a), rule: true });
  const from: Record<string, string[]> = {};
  copyCells(a, earlier, from);
  copyCells(b, earlier, from);
  const intro = k.kind === 'product'
    ? big.n < BigInt(10)
      ? `write ${say(big)}, and the ${digit} under it. Multiply, starting with the ones.`
      : `write ${say(big)}, and the ${digit} under its ones. Multiply each digit by ${digit}, starting with the ones.`
    : `write ${say(big)}, and ${digit} under it. Multiply each digit by ${digit}, starting with the ${placeName(lowOf(a))}. The point in the answer stays in line with the point above.`;
  m.frame({
    say: opening(first, intro),
    show: [a.id, b.id, 'op:' + b.id, 'rule:' + result.id],
    from: Object.keys(from).length ? from : undefined,
  });
  m.line();
  multiplyColumns(m, a, digit, result);
  m.facts.push(k.kind === 'product'
    ? { kind: 'product', a: a.id, b: b.id, result: result.id }
    : { kind: 'decProduct', a: a.id, b: b.id, result: result.id });
  return { kind: k, operands: [a, b], result, slides: [] };
}

function workSlide(m: Maker, k: Extract<ChainKind, { kind: 'slide' }>, block: number, first: boolean, earlier: PlaceRow[], quiet: boolean): Worked | null {
  const { number, by } = k;
  const times = by > 0;
  const factor = shift(fromInt(1), Math.abs(by));
  const start = m.row('operand', number, block);
  const from: Record<string, string[]> = {};
  copyCells(start, earlier, from);
  m.frame({
    say: opening(first, `${times ? 'multiply' : 'divide'} ${say(number)} by ${written(factor)}. Here is ${say(number)} in the chart.`),
    show: [start.id],
    from: Object.keys(from).length ? from : undefined,
  });
  m.line();
  let prev = start;
  const step = times ? 1 : -1;
  const slides: PlaceRow[] = [];
  for (let i = 0; i < Math.abs(by); i++) {
    const next = m.row('result', shift(valueOf(prev), step), block);
    m.facts.push({ kind: 'slide', from: prev.id, to: next.id, by: step });
    const fl = slideFlights(prev, next, step);
    let text = times
      ? `${i === 0 ? 'Times 10' : 'Times 10 again'}: every digit moves one place to the left, worth ten times as much.`
      : `${i === 0 ? 'Share by 10' : 'Share by 10 again'}: every digit moves one place to the right, worth a tenth as much.`;
    if (fl.zeros > 0) text += ` ${fl.zeros === 1 ? 'A 0 holds' : 'Zeros hold'} the empty ${fl.zeros === 1 ? 'place' : 'places'}.`;
    text += ` Now it is ${say(valueOf(next))}.`;
    const frame: PlaceFrame = { say: text, show: [next.id], from: fl.from, light: { cells: next.cells.map((c) => c.id) } };
    if (i === 0 && !quiet && m.canAsk()) {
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
    slides.push(next);
    prev = next;
  }
  return { kind: k, operands: [start], result: prev, slides };
}

/** "So 50 take away 41.25 is 8.75." */
function sentence(w: Worked): string {
  const k = w.kind;
  const res = say(valueOf(w.result));
  if (k.kind === 'column') return `So ${k.terms.map(say).join(k.op === '+' ? ' plus ' : ' take away ')} is ${res}.`;
  if (k.kind === 'slide') return `So ${say(k.number)} ${k.by > 0 ? 'times' : 'divided by'} ${written(shift(fromInt(1), Math.abs(k.by)))} is ${res}. The point stayed still; the digits moved.`;
  return `So ${say(k.big)} times ${k.digit} is ${res}.`;
}

function stepTitle(k: ChainKind, result: Dec): string {
  if (k.kind === 'column') return `${k.terms.map(written).join(` ${k.op} `)} = ${written(result)}`;
  if (k.kind === 'slide') return `${written(k.number)} ${k.by > 0 ? '×' : '÷'} ${written(shift(fromInt(1), Math.abs(k.by)))} = ${written(result)}`;
  return `${written(k.big)} × ${k.digit} = ${written(result)}`;
}

export function buildChainScene(job: ChainJob): PlaceScene | null {
  if (job.steps.length < 2 || job.steps.length > MAX_CHAIN_STEPS) return null;
  const kinds = job.steps.map(chainKind);
  if (kinds.some((k) => !k)) return null;
  const notes = job.notes ?? [];
  if (notes.length > kinds.length || (notes[0] ?? []).length > 0) return null;
  const asked = notes.flat().filter((n) => n.ask).length;
  if (asked > MAX_ASKS) return null;
  // A note that asks is the last before its step.
  if (notes.some((ns) => ns.slice(0, -1).some((n) => n.ask))) return null;
  const m = new Maker();
  // The lesson's own turns replace the board's.
  const quiet = asked > 0;
  if (quiet) m.regroupAsked = true;
  m.line();
  const worked: Worked[] = [];
  const earlier: PlaceRow[] = [];
  for (let i = 0; i < kinds.length; i++) {
    const k = kinds[i] as ChainKind;
    if (i > 0) m.line();
    let ask: StepAsk | undefined;
    for (const n of notes[i] ?? []) {
      if (n.ask) ask = n.ask;
      else m.frame({ say: n.say });
    }
    const line = m.lines[m.lines.length - 1];
    const opensAt = line.frames.length;
    const w = k.kind === 'column' ? workColumn(m, k, i, i === 0, earlier)
      : k.kind === 'slide' ? workSlide(m, k, i, i === 0, earlier, quiet)
      : workProduct(m, k, i, i === 0, earlier);
    if (!w) return null;
    if (ask) {
      // The step's first frame (its numbers written) follows the child's choice.
      const opener = line.frames[opensAt];
      if (!opener || opener.ask) return null;
      opener.ask = m.ask({ ...ask });
    }
    worked.push(w);
    // Later steps take their numbers from what an earlier step made (results first).
    earlier.unshift(w.result, ...w.slides.filter((r) => r !== w.result), ...w.operands);
  }
  const last = worked[worked.length - 1];
  const block = kinds.length;
  m.line();
  m.frame({ say: sentence(last), ring: last.result.id });
  const k = last.kind;
  if (k.kind === 'column') {
    const work: ColumnWork = { operands: last.operands, result: last.result };
    if (!columnCheck(m, k.op, work, block)) return null;
  } else if (k.kind === 'product' || k.kind === 'decProduct') {
    if (!multiplyCheck(m, { operands: last.operands, result: last.result })) return null;
  } else {
    // Slide back: the digits return to where they started.
    m.line();
    const start = last.operands[0];
    const back = m.row('check', shift(valueOf(last.result), -k.by), block);
    m.facts.push({ kind: 'slide', from: last.result.id, to: back.id, by: -k.by });
    const fl = slideFlights(last.result, back, -k.by);
    const factor = written(shift(fromInt(1), Math.abs(k.by)));
    const places = Math.abs(k.by) === 1 ? 'one place' : `${Math.abs(k.by)} places`;
    m.frame({
      say: k.by > 0
        ? `Check: share ${say(valueOf(last.result))} by ${factor}. Every digit slides ${places} back to the right.`
        : `Check: multiply ${say(valueOf(last.result))} by ${factor}. Every digit slides ${places} back to the left.`,
      show: [back.id],
      from: fl.from,
    });
    m.frame({ say: `Back to ${say(valueOf(start))}, where we started.`, tick: back.id });
    m.facts.push({ kind: 'same', a: back.id, b: start.id });
  }
  const title = worked.map((w) => stepTitle(w.kind, valueOf(w.result))).join(', ');
  return m.scene(job.id, title, last.result, 'answer');
}

