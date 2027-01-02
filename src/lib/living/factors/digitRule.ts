/**
 * Living Maths generator for the 'rule' digit-test scene (Grade 4): the other number from the
 * HCF, the LCM and one number, by the rule the lessons teach: for two numbers, the HCF times
 * the LCM is the two numbers multiplied together.
 *
 *   number   the HCF and the LCM as tiles, side by side with a times sign between (in the
 *            order the lesson multiplies them); under them the rule, "HCF × LCM = 48 × ?";
 *            then "24 × 144 = 3456"
 *   result   a turn: how do we find the other number? "3456 ÷ 48 = 72"; "other number = 72"
 *            is ringed
 *   check    "48 × 72 = 3456", the same product, ticked
 *
 * Refused unless the three numbers really belong to two numbers: the other number is whole,
 * and the two numbers' HCF and LCM, worked out here by Euclid, are the ones given. Every number
 * is worked out exactly; no model is called. Checked again, apart from this file, by
 * digitRuleChecks.ts. Nothing here grades a child.
 */

import type { DigitLine, DigitNum, DigitRow, DigitScene } from './digitTypes';
import { hash, refuse, row, tok } from './digitWords';

export interface RuleInput {
  id: string;
  mode: 'rule';
  hcf: number;
  lcm: number;
  /** The one number we know. */
  known: number;
  /** The lesson multiplies the LCM first ("2040 × 8"). */
  lcmFirst?: boolean;
}

const gcd = (a: number, b: number): number => (b === 0 ? a : gcd(b, a % b));

export function buildRule(input: RuleInput): DigitScene {
  const { hcf: h, lcm: l, known: a } = input;
  for (const n of [h, l, a]) if (!Number.isInteger(n) || n < 1 || n > 99999) refuse(`${n} is not a whole number from 1 to 99999`);
  if (a % h !== 0 || l % a !== 0) refuse(`${a} is not a multiple of the HCF and a factor of the LCM`);
  const P = h * l;
  if (P % a !== 0) refuse('the other number is not whole');
  const b = P / a;
  if (gcd(a, b) !== h || (a / h) * b !== l) refuse(`${a} and ${b} do not have HCF ${h} and LCM ${l}`);
  if (b === a) refuse('the two numbers are the same');
  const v = hash(input.id);
  const [first, second] = input.lcmFirst ? [l, h] : [h, l];

  const numbers: DigitNum[] = [
    { id: 'n0', digits: String(first).split('') },
    { id: 'n1', digits: String(second).split('') },
  ];
  const rows: DigitRow[] = [
    row('ru', 'rule', 'n0', a, input.lcmFirst
      ? [tok('L', 'LCM', 'label'), tok('x', '×', 'op'), tok('H', 'HCF', 'label'), tok('eq', '=', 'op'), tok('a', a, 'num'), tok('y', '×', 'op'), tok('q', '?', 'label')]
      : [tok('H', 'HCF', 'label'), tok('x', '×', 'op'), tok('L', 'LCM', 'label'), tok('eq', '=', 'op'), tok('a', a, 'num'), tok('y', '×', 'op'), tok('q', '?', 'label')]),
    row('pr', 'prod', 'n0', a, [tok('f', first, 'num'), tok('t', '×', 'op'), tok('s', second, 'num'), tok('eq', '=', 'op'), tok('P', P, 'num')]),
    row('dv', 'divide', 'n0', a, [tok('P', P, 'num'), tok('dv', '÷', 'op'), tok('a', a, 'num'), tok('eq', '=', 'op'), tok('b', b, 'num')]),
    row('res', 'result', 'n0', a, [tok('w', 'other number', 'label'), tok('eq', '=', 'op'), tok('v', b, 'num')]),
    row('c', 'check', 'n0', a, [tok('a', a, 'num'), tok('t', '×', 'op'), tok('b', b, 'num'), tok('eq', '=', 'op'), tok('P', P, 'num')]),
  ];

  const sayFirst = input.lcmFirst ? `The L C M is ${l} and the H C F is ${h}.` : `The H C F is ${h} and the L C M is ${l}.`;
  const choices = [`Divide ${P} by ${a}`, `Take ${a} away from ${P}`, `Multiply ${P} by ${a}`];
  const shift = v % choices.length;
  const shown = choices.map((_, i) => choices[(i + shift) % choices.length]);

  const lines: DigitLine[] = [
    {
      kind: 'number',
      of: 'n0',
      frames: [
        {
          say: `${sayFirst} For two numbers, the H C F times the L C M is the same as the two numbers multiplied together. One of them is ${a}.`,
          numbers: ['n0', 'n1'],
          rows: ['ru'],
          from: { 'r:ru:a': ['given'] },
        },
        {
          say: `${first} times ${second} is ${P}. So ${P} is ${a} times the other number.`,
          rows: ['pr'],
          from: { 'r:pr:f': ['n:n0'], 'r:pr:s': ['n:n1'] },
        },
      ],
    },
    {
      kind: 'result',
      of: 'n0',
      frames: [
        {
          say: `${P} divided by ${a} is ${b}.`,
          rows: ['dv'],
          from: { 'r:dv:P': ['r:pr:P'], 'r:dv:a': ['r:ru:a'] },
          ask: {
            prompt: `${P} is ${a} times the other number. How do we find the other number?`,
            choices: shown,
            answer: shown.indexOf(choices[0]),
            ifNot: `${a} times the other number makes ${P}, so we undo the times by dividing.`,
          },
        },
        {
          say: `So the other number is ${b}.`,
          rows: ['res'],
          from: { 'r:res:v': ['r:dv:b'] },
          ringRow: 'res',
        },
      ],
    },
    {
      kind: 'check',
      of: 'n0',
      frames: [{
        say: `Check: ${a} times ${b} is ${P}, the same as ${first} times ${second}.`,
        rows: ['c'],
        from: { 'r:c:a': ['r:ru:a'], 'r:c:b': ['r:res:v'] },
        lift: ['r:pr:P'],
        tick: 'c',
      }],
    },
  ];

  return {
    board: 'factors',
    goal: 'digits',
    id: input.id,
    title: `HCF ${h}, LCM ${l}, one number ${a}: the other number`,
    mode: 'rule',
    divisor: a,
    rule: { hcf: h, lcm: l, lcmFirst: !!input.lcmFirst },
    numbers,
    rows,
    answer: b,
    lines,
  };
}
