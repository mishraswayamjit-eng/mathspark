/**
 * The digit hunt (a listing grid): how many times a digit is written when every prime in a
 * range is written out. The numbers with the digit in the units place drop in as chips; those
 * that are not prime are struck out, each with two factors as its note; the primes left are
 * counted. Then the primes with the digit in the tens place. The two counts are added and
 * ringed; the check counts every such digit in the primes kept.
 *
 * The total is compared with a walk over every prime in the range (enumerate.ts digitInPrimes).
 * Only ranges below 100 (two places) are taken. Nothing here grades a child.
 */

import { digitInPrimes, isPrime } from '../enumerate';
import { chipKey, tokenKey, type CountLine, type CountRow, type CountScene, type HuntBand, type HuntDef } from '../types';
import { binary, listOf, refuse, rotated, row, Word } from '../words';

export interface HuntInput {
  id: string;
  shape: 'hunt';
  digit: number;
  lo: number;
  hi: number;
}

const DECADE = ['', 'teens', 'twenties', 'thirties', 'forties', 'fifties', 'sixties', 'seventies', 'eighties', 'nineties'];

function smallestPrime(n: number): number {
  for (let d = 2; d * d <= n; d++) if (n % d === 0) return d;
  return n;
}

export function buildHunt(input: HuntInput): CountScene {
  const { digit: d, lo, hi } = input;
  if (!Number.isInteger(d) || d < 1 || d > 9) refuse('a digit from 1 to 9');
  if (!Number.isInteger(lo) || !Number.isInteger(hi) || lo < 1 || hi > 100 || hi <= lo) refuse('a range within 1 to 100');
  const id = input.id;

  const unitsChips: number[] = [];
  for (let n = lo; n <= Math.min(hi, 99); n++) if (n % 10 === d) unitsChips.push(n);
  const units: HuntBand = { id: 'units', chips: unitsChips, kept: [], struck: [] };
  for (const n of unitsChips) {
    if (isPrime(n)) units.kept.push(n);
    else {
      if (n < 4) refuse(`${n} has no two factors to show`);
      const p = smallestPrime(n);
      units.struck.push({ n, factors: [p, n / p] });
    }
  }
  const tensKept: number[] = [];
  for (let n = 10 * d; n <= 10 * d + 9; n++) if (n >= lo && n <= hi && isPrime(n)) tensKept.push(n);
  const tens: HuntBand = { id: 'tens', chips: tensKept, kept: [...tensKept], struck: [] };
  if (units.struck.length === 0 || units.kept.length < 3 || tens.kept.length === 0) refuse('nothing to strike, or too few primes');
  if (unitsChips.length > 12) refuse('too many chips for a phone');
  const total = units.kept.length + tens.kept.length;
  if (total !== digitInPrimes(d, lo, hi)) refuse('the bands do not add to the walk');
  const def: HuntDef = { digit: d, lo, hi, bands: [units, tens], total };

  const rows: CountRow[] = [];
  const lines: CountLine[] = [];
  const s0 = units.struck[0];
  const twoDigitKept = units.kept.filter((n) => n >= 10);
  const pickKept = [twoDigitKept[1] ?? twoDigitKept[0], twoDigitKept[3] ?? twoDigitKept[2] ?? units.kept[0]];
  const r = rotated(id, 'strike', String(s0.n), pickKept.map(String));
  if (!r) refuse('the strike choices are not distinct');
  const struckList = units.struck.map((s) => s.n);
  lines.push({
    kind: 'list',
    frames: [
      { say: `Here are the numbers that end in ${d}. Not all of them are prime.`, show: ['list:units'] },
      {
        say: `${listOf(struckList)} can be divided, so they go.`,
        strike: struckList.map((n) => chipKey('units', n)),
        ask: {
          prompt: 'Which of these is not a prime?',
          choices: r.choices,
          answer: r.answer,
          ifNot: `${s0.n} is ${s0.factors[0]} times ${s0.factors[1]}, so it can be divided. ${listOf(pickKept)} are prime.`,
        },
      },
      { say: `${Word(units.kept.length)} primes are left, each with one ${d}.`, tally: units.kept.map((n) => chipKey('units', n)) },
      {
        say: `Now ${d} in the tens place: the ${DECADE[d]}. The primes there are ${listOf(tens.kept)}. ${Word(tens.kept.length)} more.`,
        show: ['list:tens'],
        tally: tens.kept.map((n) => chipKey('tens', n)),
      },
    ],
  });
  const sumRow = 'hunt';
  rows.push(row(sumRow, 'hunt', binary(units.kept.length, '+', tens.kept.length, total)));
  lines.push({
    kind: 'add',
    frames: [{
      say: `${units.kept.length} and ${tens.kept.length} make ${total}.`,
      rows: [sumRow],
      from: { [tokenKey(sumRow, 'a')]: ['kept:units'], [tokenKey(sumRow, 'b')]: ['kept:tens'] },
      ringRow: sumRow,
    }],
  });
  lines.push({ kind: 'answer', frames: [{ say: `So the digit ${d} is written ${total} times.` }] });
  const dd = 11 * d;
  const twice = dd >= lo && dd <= hi && !isPrime(dd)
    ? ` ${dd} has two ${d}s, but it is not prime, so nothing was counted twice.`
    : '';
  lines.push({
    kind: 'check',
    frames: [{
      say: `Check: count every ${d} in the primes we kept, one by one. ${total} again.${twice}`,
      tally: [...units.kept.map((n) => chipKey('units', n)), ...tens.kept.map((n) => chipKey('tens', n))],
      tick: sumRow,
    }],
  });

  const title = lo >= 10 && hi <= 99 ? `How many ${d}s in the 2-digit primes?` : `How many ${d}s in the primes from ${lo} to ${hi}?`;
  return { board: 'counting', id, title, shape: 'hunt', hunt: def, rows, answer: total, lines };
}
