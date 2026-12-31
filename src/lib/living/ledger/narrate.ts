/**
 * The ledger board's spoken lines: fixed sentences with the numbers put in
 * (design/living-maths/boards/money.md A6). One or two short sentences a move. Numbers are
 * said the way they are written on the board ("1,560"), so the truth rules can check that
 * every number said is a given or already on the board. Pure, client-safe.
 */

import * as R from '../build/rational';
import type { Q } from '../build/rational';
import { plain, type Shape } from './money';
import type { Kind } from './read';
import type { LedgerBar } from './types';

/** An amount as said: "1,560". */
export function sayAmount(v: Q): string {
  return plain(v) ?? String(R.toNumber(v));
}

/** "the money spent", "the cost price": how a bar is talked about. */
export function noun(bar: Pick<LedgerBar, 'role'>): string {
  switch (bar.role) {
    case 'spent': return 'the money spent';
    case 'earned': return 'the money earned';
    case 'cost': return 'the cost price';
    case 'selling': return 'the selling price';
    case 'marked': return 'the marked price';
    case 'sale': return 'the sale price';
    case 'list': return 'the list price';
    case 'paid': return 'what was paid';
    case 'sold': return 'the selling price';
  }
}

export function cap(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/** A line of working as said: "200 take away 20 is 180." */
export function speakShape(s: Shape): string {
  switch (s.k) {
    case 'bin': {
      const w = s.op === '+' ? 'plus' : s.op === '−' ? 'take away' : s.op === '×' ? 'times' : 'divided by';
      return `${sayAmount(s.a)} ${w} ${sayAmount(s.b)} is ${sayAmount(s.r)}.`;
    }
    case 'sum':
      return `${s.terms.map(sayAmount).join(' plus ')} is ${sayAmount(s.r)}.`;
    case 'pctOf':
      return `${sayAmount(s.p)} per cent of ${sayAmount(s.of)} is ${sayAmount(s.r)}.`;
    case 'fracOf':
      return `${s.n} over ${s.d} of ${sayAmount(s.of)} is ${sayAmount(s.r)}.`;
    case 'frac':
      return `${s.chain.map(([n, d]) => `${n} out of ${d}`).join(' is ')}.`;
  }
}

export function opening(kind: Kind, stall: boolean): string {
  if (kind === 'discount') return 'A discount is the marked price take away the sale price.';
  if (stall) return 'Profit is the money that comes in, take away the money that goes out. So we need two totals.';
  return kind === 'profit'
    ? 'Profit is the selling price take away the cost price.'
    : 'A loss is the cost price take away the selling price.';
}

/** A bar that is one amount from the story. */
export function givenSide(bar: LedgerBar): string {
  const v = sayAmount(bar.total);
  switch (bar.role) {
    case 'spent': return `${v} rupees went out.`;
    case 'earned': return `${v} rupees came in.`;
    case 'sale': return `It sold for ${v} rupees.`;
    default: return `${cap(noun(bar))} is ${v} rupees.`;
  }
}

/** An item with a count, as it slides into its bar. */
export function countItem(side: 'out' | 'in', n: number, each: Q, value: Q): string {
  return side === 'in'
    ? `${n} at ${sayAmount(each)} rupees each brings in ${sayAmount(value)} rupees.`
    : `${n} at ${sayAmount(each)} rupees each costs ${sayAmount(value)} rupees.`;
}

/** Given amounts added by one line, and the bar's total. */
export function totalLine(side: 'out' | 'in', added: Q[], total: Q, hadItems: boolean): string {
  const all = side === 'in' ? `Everything that came in: ${sayAmount(total)} rupees.` : `Everything that went out: ${sayAmount(total)} rupees.`;
  if (added.length === 0) return all;
  const list = added.map(sayAmount);
  const joined = list.length === 1 ? `${list[0]} rupees` : `${list.slice(0, -1).join(', ')} and ${list[list.length - 1]} rupees`;
  if (hadItems) return `Then ${joined} more. ${all}`;
  return side === 'in' ? `${cap(joined)} come in. ${all}` : `${cap(joined)} go out. ${all}`;
}

export const DROP = 'Line the two bars up. Where the shorter one stops, look at what is left.';

export function gapFound(kind: Kind, long: LedgerBar, g: Q): string {
  const v = sayAmount(g);
  const word = kind === 'profit' ? 'a profit' : kind === 'loss' ? 'a loss' : 'a discount';
  return `${cap(noun(long))} is longer by ${v} rupees. That is ${word} of ${v} rupees.`;
}

export function unknownShown(bar: LedgerBar): string {
  return `We do not know ${noun(bar)} yet.`;
}

/** The given profit or loss drawn on the longer bar, when a total is the unknown. */
export function gapGiven(kind: Kind, unknown: LedgerBar, known: LedgerBar, g: Q): string {
  const v = sayAmount(g);
  const more = (kind === 'loss') === (unknown.side === 'out');
  const word = kind === 'profit' ? 'profit' : kind === 'loss' ? 'loss' : 'discount';
  return more
    ? `With a ${word}, ${noun(unknown)} is more than ${noun(known)}. The ${word}, ${v} rupees, sits past the end of ${noun(known)}.`
    : `With a ${word}, ${noun(unknown)} is less than ${noun(known)}. The ${word}, ${v} rupees, is the piece past the drop line.`;
}

export function unknownFound(op: '+' | '−', known: Q, g: Q, r: Q): string {
  return op === '+'
    ? `Put the ${sayAmount(g)} rupees back on: ${sayAmount(known)} plus ${sayAmount(g)} is ${sayAmount(r)}.`
    : `Take the ${sayAmount(g)} rupees off: ${sayAmount(known)} take away ${sayAmount(g)} is ${sayAmount(r)}.`;
}

export function kindWord(kind: Kind): string {
  return kind === 'profit' ? 'profit' : kind === 'loss' ? 'loss' : 'discount';
}

export function baseLine(kind: Kind, base: LedgerBar): string {
  return `${cap(kindWord(kind))} per cent is always out of ${noun(base)}, ${sayAmount(base.total)} rupees.`;
}

export function cutLine(kind: Kind, base: LedgerBar, k: number, m: number): string {
  return `Cut ${noun(base)} into ${k} equal parts. The ${kindWord(kind)} covers ${m} of them.`;
}

export function fractionAnswer(kind: Kind, base: LedgerBar, k: number, m: number, pSaid: string): string {
  return `${m} ${m === 1 ? 'part' : 'parts'} of ${k} is ${pSaid} out of 100. So the ${kindWord(kind)} is ${pSaid} per cent of ${noun(base)}.`;
}

export function onePercentCard(base: LedgerBar, card: Q): string {
  return `One per cent of ${sayAmount(base.total)} rupees is ${sayAmount(card)} rupees.`;
}

export function onePercentAnswer(kind: Kind, base: LedgerBar, g: Q, card: Q, pSaid: string): string {
  return `${sayAmount(g)} divided by ${sayAmount(card)} is ${pSaid}. So the ${kindWord(kind)} is ${pSaid} per cent of ${noun(base)}.`;
}

export function chainCard(chain: Array<[number, number]>): string {
  const parts = chain.map(([n, d]) => `${n} out of ${d}`);
  if (parts.length === 1) return `${cap(parts[0])}.`;
  return `${cap(parts[0])} is ${parts.slice(1, -1).map((p) => p + ', which is ').join('')}${parts[parts.length - 1]}.`;
}

export function chainAnswer(kind: Kind, base: LedgerBar, pSaid: string): string {
  return `So the ${kindWord(kind)} is ${pSaid} per cent of ${noun(base)}.`;
}

export function percentCheck(kind: Kind, base: LedgerBar, pSaid: string, g: Q): string {
  return `Check: ${pSaid} per cent of ${sayAmount(base.total)} is ${sayAmount(g)}, the ${kindWord(kind)}.`;
}

export function moneyCheck(a: Q, b: Q, r: Q, op: '+' | '−'): string {
  return op === '+'
    ? `Check: ${sayAmount(a)} plus ${sayAmount(b)} makes ${sayAmount(r)}. It fits.`
    : `Check: ${sayAmount(a)} take away ${sayAmount(b)} is ${sayAmount(r)}. It fits.`;
}
