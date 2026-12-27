/**
 * The owner's reference equation (LampoMaths_Reference screen.png) as a
 * flow-down scene: each line is built under the last, one move per phrase.
 *
 *   4(3x − 5) − 2(x + 7) = 3x + 15
 *   12x − 20 − 2x − 14 = 3x + 15
 *   10x − 34 = 3x + 15
 *   7x − 34 = 15
 *   7x = 49
 *   x = 7
 * and then the check, with 7 put back in:
 *   4(3×7 − 5) − 2(7 + 7) = 3×7 + 15
 *   64 − 28 = 21 + 15
 *   36 = 36
 *
 * Checked by src/lib/__tests__/livingFlow.test.ts: every line true at x = 7
 * with no other solution, every working note equal to the term it becomes.
 */

import type { FlowScene } from '../flow';
import type { Token } from '../types';

const term = (id: string, sign: '+' | '−', body: string): Token => ({ kind: 'term', id, sign, body });
const open = (id: string): Token => ({ kind: 'open', id });
const close = (id: string): Token => ({ kind: 'close', id });
const eq: Token = { kind: 'equals', id: 'eq' };

export const REFERENCE_FLOW: FlowScene = {
  id: 'reference-flow',
  title: '4(3x − 5) − 2(x + 7) = 3x + 15',
  check: { variable: 'x', value: 7 },
  lines: [
    {
      text: '4(3x − 5) − 2(x + 7) = 3x + 15',
      tokens: [
        term('c4', '+', '4'), open('o1'), term('a3x', '+', '3x'), term('a5', '−', '5'), close('k1'),
        term('c2', '−', '2'), open('o2'), term('bx', '+', 'x'), term('b7', '+', '7'), close('k2'),
        eq, term('r3x', '+', '3x'), term('r15', '+', '15'),
      ],
      frames: [
        {
          say: 'Here is our equation. The left side and the right side are equal. Let us find the number x.',
          show: ['c4', 'o1', 'a3x', 'a5', 'k1', 'c2', 'o2', 'bx', 'b7', 'k2', 'eq', 'r3x', 'r15'],
        },
      ],
    },
    {
      text: '12x − 20 − 2x − 14 = 3x + 15',
      tokens: [
        term('n12x', '+', '12x'), term('n20', '−', '20'), term('n2x', '−', '2x'), term('n14', '−', '14'),
        eq, term('r3x', '+', '3x'), term('r15', '+', '15'),
      ],
      frames: [
        {
          say: 'The right side has no brackets, so it comes straight down.',
          show: ['eq', 'r3x', 'r15'],
        },
        {
          say: 'On the left, the four multiplies everything in its bracket.',
          lift: ['c4'],
          arcs: [{ from: 'c4', to: ['a3x', 'a5'], ink: 'a' }],
        },
        {
          say: 'Four times three x is twelve x.',
          lift: ['c4', 'a3x'],
          notes: [{ id: 'w1', text: '4 × 3x', place: 'slot', at: 'n12x', kind: 'value', from: ['c4', 'a3x'], ink: 'a' }],
          show: ['n12x'],
          from: { n12x: ['note:w1'] },
          focus: ['n12x'],
        },
        {
          ask: {
            prompt: 'Now the 4 multiplies − 5. What is 4 × (− 5)?',
            choices: ['− 20', '20', '− 1'],
            answer: 0,
            ifNot: 'Nearly. A plus times a minus gives a minus, so four times minus five is minus twenty.',
          },
          say: 'Four times minus five is minus twenty.',
          lift: ['c4', 'a5'],
          notes: [{ id: 'w2', text: '4 × (−5)', place: 'slot', at: 'n20', kind: 'value', from: ['c4', 'a5'], ink: 'a' }],
          show: ['n20'],
          from: { n20: ['note:w2'] },
          focus: ['n20'],
        },
        {
          say: 'Next, the minus two multiplies its bracket.',
          lift: ['c2'],
          liftInk: 'b',
          arcs: [{ from: 'c2', to: ['bx', 'b7'], ink: 'b' }],
        },
        {
          say: 'Minus two times x is minus two x.',
          lift: ['c2', 'bx'],
          liftInk: 'b',
          notes: [{ id: 'w3', text: '−2 × x', place: 'slot', at: 'n2x', kind: 'value', from: ['c2', 'bx'], ink: 'b' }],
          show: ['n2x'],
          from: { n2x: ['note:w3'] },
          focus: ['n2x'],
          focusInk: 'b',
        },
        {
          say: 'And minus two times seven is minus fourteen.',
          lift: ['c2', 'b7'],
          liftInk: 'b',
          notes: [{ id: 'w4', text: '−2 × 7', place: 'slot', at: 'n14', kind: 'value', from: ['c2', 'b7'], ink: 'b' }],
          show: ['n14'],
          from: { n14: ['note:w4'] },
          focus: ['n14'],
          focusInk: 'b',
        },
      ],
    },
    {
      text: '10x − 34 = 3x + 15',
      tokens: [term('n10x', '+', '10x'), term('n34', '−', '34'), eq, term('r3x', '+', '3x'), term('r15', '+', '15')],
      frames: [
        {
          say: 'The right side comes down again. On the left, find the x terms.',
          show: ['eq', 'r3x', 'r15'],
          lift: ['n12x', 'n2x'],
        },
        {
          say: 'Twelve x take away two x is ten x.',
          lift: ['n12x', 'n2x'],
          notes: [{ id: 'w5', text: '12x − 2x', place: 'slot', at: 'n10x', kind: 'value', from: ['n12x', 'n2x'], ink: 'a' }],
          show: ['n10x'],
          from: { n10x: ['note:w5'] },
          focus: ['n10x'],
        },
        {
          say: 'Minus twenty and minus fourteen make minus thirty four.',
          lift: ['n20', 'n14'],
          liftInk: 'b',
          notes: [{ id: 'w6', text: '−20 − 14', place: 'slot', at: 'n34', kind: 'value', from: ['n20', 'n14'], ink: 'b' }],
          show: ['n34'],
          from: { n34: ['note:w6'] },
          focus: ['n34'],
          focusInk: 'b',
        },
      ],
    },
    {
      text: '7x − 34 = 15',
      tokens: [term('n7x', '+', '7x'), term('n34', '−', '34'), eq, term('r15', '+', '15')],
      frames: [
        {
          ask: {
            prompt: 'We want all the x terms on one side. What should we do?',
            choices: ['Take 3x from both sides', 'Take 3x from the left side only', 'Add 15 to both sides'],
            answer: 0,
            ifNot: 'Good thinking. The neat move is to take three x from both sides.',
            replies: {
              1: 'Look, the two sides are not equal any more! We only changed one side. Take three x from both sides.',
              2: 'That keeps both sides equal, but the x terms are still apart. Take three x from both sides.',
            },
            lopsided: { 1: { side: 'left', text: '− 3x' } },
          },
          say: 'Take three x from both sides. What we do to one side, we do to the other.',
          notes: [
            { id: 's1', text: '− 3x', place: 'above', at: 'n10x', kind: 'op', ink: 'op' },
            { id: 's2', text: '− 3x', place: 'above', at: 'r3x', kind: 'op', ink: 'op' },
          ],
        },
        {
          say: 'On the right, three x take away three x is nothing. They cancel.',
          strike: ['r3x', 'note:s2'],
          show: ['eq', 'r15'],
        },
        {
          say: 'On the left, ten x take away three x is seven x.',
          lift: ['n10x'],
          notes: [{ id: 'w7', text: '10x − 3x', place: 'slot', at: 'n7x', kind: 'value', from: ['n10x', 'note:s1'], ink: 'a' }],
          show: ['n7x', 'n34'],
          from: { n7x: ['note:w7'] },
          focus: ['n7x'],
        },
      ],
    },
    {
      text: '7x = 49',
      tokens: [term('n7x', '+', '7x'), eq, term('n49', '+', '49')],
      frames: [
        {
          say: 'Now add thirty four to both sides.',
          notes: [
            { id: 's3', text: '+ 34', place: 'above', at: 'n34', kind: 'op', ink: 'op' },
            { id: 's4', text: '+ 34', place: 'above', at: 'r15', kind: 'op', ink: 'op' },
          ],
        },
        {
          say: 'On the left, minus thirty four and plus thirty four cancel. Seven x comes down.',
          strike: ['n34', 'note:s3'],
          show: ['n7x', 'eq'],
        },
        {
          say: 'On the right, fifteen plus thirty four is forty nine.',
          lift: ['r15'],
          notes: [{ id: 'w8', text: '15 + 34', place: 'slot', at: 'n49', kind: 'value', from: ['r15', 'note:s4'], ink: 'a' }],
          show: ['n49'],
          from: { n49: ['note:w8'] },
          focus: ['n49'],
        },
      ],
    },
    {
      text: 'x = 7',
      tokens: [term('vx', '+', 'x'), eq, term('v7', '+', '7')],
      frames: [
        {
          say: 'Seven x means seven lots of x. So we divide both sides by seven.',
          notes: [
            { id: 'd1', text: '7', place: 'under', at: 'left', kind: 'op', ink: 'op' },
            { id: 'd2', text: '7', place: 'under', at: 'right', kind: 'op', ink: 'op' },
          ],
        },
        {
          say: 'Seven x divided by seven is x.',
          lift: ['n7x'],
          show: ['vx', 'eq'],
          from: { vx: ['n7x', 'note:d1'] },
          focus: ['vx'],
        },
        {
          say: 'Forty nine divided by seven is seven.',
          lift: ['n49'],
          show: ['v7'],
          from: { v7: ['n49', 'note:d2'] },
          focus: ['v7'],
        },
        { say: 'So x equals seven!', ring: true },
      ],
    },
    {
      kind: 'check',
      text: '4(3×7 − 5) − 2(7 + 7) = 3×7 + 15',
      tokens: [
        term('kc4', '+', '4'), open('ko1'), term('ka3x', '+', '3×7'), term('ka5', '−', '5'), close('kk1'),
        term('kc2', '−', '2'), open('ko2'), term('kbx', '+', '7'), term('kb7', '+', '7'), close('kk2'),
        eq, term('kr3x', '+', '3×7'), term('kr15', '+', '15'),
      ],
      frames: [
        {
          say: 'Let us check. We write the first line again, and put seven in place of every x.',
          lift: ['v7'],
          show: ['kc4', 'ko1', 'ka3x', 'ka5', 'kk1', 'kc2', 'ko2', 'kbx', 'kb7', 'kk2', 'eq', 'kr3x', 'kr15'],
          from: {
            kc4: ['L0:c4'], ko1: ['L0:o1'], ka3x: ['L0:a3x', 'v7'], ka5: ['L0:a5'], kk1: ['L0:k1'],
            kc2: ['L0:c2'], ko2: ['L0:o2'], kbx: ['L0:bx', 'v7'], kb7: ['L0:b7'], kk2: ['L0:k2'],
            eq: ['L0:eq'], kr3x: ['L0:r3x', 'v7'], kr15: ['L0:r15'],
          },
          focus: ['ka3x', 'kbx', 'kr3x'],
        },
      ],
    },
    {
      kind: 'check',
      text: '64 − 28 = 21 + 15',
      tokens: [term('m64', '+', '64'), term('m28', '−', '28'), eq, term('m21', '+', '21'), term('kr15', '+', '15')],
      frames: [
        {
          say: 'The left side first. Three times seven take away five is sixteen, and four times sixteen is sixty four.',
          lift: ['kc4', 'ko1', 'ka3x', 'ka5', 'kk1'],
          notes: [{ id: 'w9', text: '4 × 16', place: 'slot', at: 'm64', kind: 'value', from: ['kc4', 'ka3x', 'ka5'], ink: 'a' }],
          show: ['m64'],
          from: { m64: ['note:w9'] },
          focus: ['m64'],
        },
        {
          say: 'Seven plus seven is fourteen, and minus two times fourteen is minus twenty eight.',
          lift: ['kc2', 'ko2', 'kbx', 'kb7', 'kk2'],
          liftInk: 'b',
          notes: [{ id: 'w10', text: '−2 × 14', place: 'slot', at: 'm28', kind: 'value', from: ['kc2', 'kbx', 'kb7'], ink: 'b' }],
          show: ['m28'],
          from: { m28: ['note:w10'] },
          focus: ['m28'],
          focusInk: 'b',
        },
        {
          say: 'Now the right side. Three times seven is twenty one, and the fifteen comes down.',
          lift: ['kr3x'],
          notes: [{ id: 'w11', text: '3 × 7', place: 'slot', at: 'm21', kind: 'value', from: ['kr3x'], ink: 'a' }],
          show: ['eq', 'm21', 'kr15'],
          from: { m21: ['note:w11'] },
          focus: ['m21'],
        },
      ],
    },
    {
      kind: 'check',
      text: '36 = 36',
      tokens: [term('t36l', '+', '36'), eq, term('t36r', '+', '36')],
      frames: [
        {
          say: 'Sixty four take away twenty eight is thirty six.',
          lift: ['m64', 'm28'],
          notes: [{ id: 'w12', text: '64 − 28', place: 'slot', at: 't36l', kind: 'value', from: ['m64', 'm28'], ink: 'a' }],
          show: ['t36l', 'eq'],
          from: { t36l: ['note:w12'] },
          focus: ['t36l'],
        },
        {
          say: 'Twenty one plus fifteen is thirty six too.',
          lift: ['m21', 'kr15'],
          liftInk: 'b',
          notes: [{ id: 'w13', text: '21 + 15', place: 'slot', at: 't36r', kind: 'value', from: ['m21', 'kr15'], ink: 'b' }],
          show: ['t36r'],
          from: { t36r: ['note:w13'] },
          focus: ['t36r'],
          focusInk: 'b',
        },
        { say: 'Both sides come to thirty six. They match, so x equals seven is right!', tick: true },
      ],
    },
  ],
};
