/**
 * The Phase 0 prototype scene: the Grade 5 equation from the owner's reference
 * screen (LampoMaths_Reference screen.png), solved the way the reference does.
 *
 *   4(3x − 5) − 2(x + 7) = 3x + 15
 *   12x − 20 − 2x − 14 = 3x + 15
 *   10x − 34 = 3x + 15
 *   7x − 34 = 15
 *   7x = 49
 *   7x/7 = 49/7
 *   x = 7
 *
 * Every line is checked by src/lib/__tests__/livingEquation.test.ts: true at
 * x = 7, with x = 7 its only solution, and written exactly as its tokens.
 */

import type { Scene, Token } from '../types';

const term = (id: string, sign: '+' | '−', body: string): Token => ({ kind: 'term', id, sign, body });
const open = (id: string): Token => ({ kind: 'open', id });
const close = (id: string): Token => ({ kind: 'close', id });
const eq: Token = { kind: 'equals', id: 'eq' };
const frac = (id: string, num: string, den: string): Token => ({ kind: 'frac', id, sign: '+', num, den });

export const REFERENCE_EQUATION: Scene = {
  id: 'reference-equation',
  title: '4(3x − 5) − 2(x + 7) = 3x + 15',
  check: { variable: 'x', value: 7 },
  steps: [
    {
      text: '4(3x − 5) − 2(x + 7) = 3x + 15',
      tokens: [
        term('c4', '+', '4'), open('o1'), term('a3x', '+', '3x'), term('a5', '−', '5'), close('k1'),
        term('c2', '−', '2'), open('o2'), term('bx', '+', 'x'), term('b7', '+', '7'), close('k2'),
        eq, term('r3x', '+', '3x'), term('r15', '+', '15'),
      ],
      say: 'Here is our equation. Somewhere in it, a number called x is hiding. Let us find it, one move at a time.',
      scale: 'still',
    },
    {
      text: '12x − 20 − 2(x + 7) = 3x + 15',
      tokens: [
        term('n12x', '+', '12x'), term('n20', '−', '20'),
        term('c2', '−', '2'), open('o2'), term('bx', '+', 'x'), term('b7', '+', '7'), close('k2'),
        eq, term('r3x', '+', '3x'), term('r15', '+', '15'),
      ],
      arc: { from: 'c4', to: ['a3x', 'a5'] },
      ask: {
        prompt: 'The 4 multiplies everything in its bracket. What is 4 times − 5?',
        choices: ['− 20', '20', '− 1'],
        answer: 0,
        ifNot: 'Nearly. A plus times a minus gives a minus, so four times minus five is minus twenty.',
      },
      say: 'Four times three x is twelve x. Four times minus five is minus twenty.',
      from: { n12x: ['c4', 'a3x'], n20: ['c4', 'a5'] },
      into: { c4: 'n12x', a3x: 'n12x', a5: 'n20' },
      focus: ['n12x', 'n20'],
      scale: 'still',
    },
    {
      text: '12x − 20 − 2x − 14 = 3x + 15',
      tokens: [
        term('n12x', '+', '12x'), term('n20', '−', '20'), term('n2x', '−', '2x'), term('n14', '−', '14'),
        eq, term('r3x', '+', '3x'), term('r15', '+', '15'),
      ],
      arc: { from: 'c2', to: ['bx', 'b7'] },
      say: 'Now the minus two goes into its bracket. Minus two times x is minus two x, and minus two times seven is minus fourteen.',
      from: { n2x: ['c2', 'bx'], n14: ['c2', 'b7'] },
      into: { c2: 'n2x', bx: 'n2x', b7: 'n14' },
      focus: ['n2x', 'n14'],
      scale: 'still',
    },
    {
      text: '12x − 2x − 20 − 14 = 3x + 15',
      tokens: [
        term('n12x', '+', '12x'), term('n2x', '−', '2x'), term('n20', '−', '20'), term('n14', '−', '14'),
        eq, term('r3x', '+', '3x'), term('r15', '+', '15'),
      ],
      say: 'Let us slide the x terms together, and the plain numbers together.',
      focus: ['n12x', 'n2x'],
      scale: 'still',
    },
    {
      text: '10x − 34 = 3x + 15',
      tokens: [term('n10x', '+', '10x'), term('n34', '−', '34'), eq, term('r3x', '+', '3x'), term('r15', '+', '15')],
      say: 'Twelve x take away two x leaves ten x. Minus twenty and minus fourteen make minus thirty four.',
      from: { n10x: ['n12x', 'n2x'], n34: ['n20', 'n14'] },
      into: { n12x: 'n10x', n2x: 'n10x', n20: 'n34', n14: 'n34' },
      focus: ['n10x', 'n34'],
      scale: 'still',
    },
    {
      text: '10x − 3x − 34 = 15',
      tokens: [term('n10x', '+', '10x'), term('r3x', '−', '3x'), term('n34', '−', '34'), eq, term('r15', '+', '15')],
      ask: {
        prompt: 'We want all the x terms on one side. What should we do?',
        choices: ['Take 3x from both sides', 'Take 3x from the left side only', 'Add 15 to both sides'],
        answer: 0,
        ifNot: 'Good thinking. The neat move is to take three x from both sides. The x terms end up together, and the balance stays level.',
        replies: {
          1: 'Look, the balance tipped! We only changed one side. Take three x from both sides, and it stays level.',
          2: 'That keeps the balance level, but the x terms are still apart. The neat move is to take three x from both sides.',
        },
        tips: { 1: 'right' },
      },
      say: 'Take three x from both sides. Watch the three x cross the equals sign. It turns into minus three x.',
      flips: ['r3x'],
      focus: ['r3x'],
      scale: 'settle',
    },
    {
      text: '7x − 34 = 15',
      tokens: [term('n7x', '+', '7x'), term('n34', '−', '34'), eq, term('r15', '+', '15')],
      say: 'Ten x take away three x is seven x.',
      from: { n7x: ['n10x', 'r3x'] },
      into: { n10x: 'n7x', r3x: 'n7x' },
      focus: ['n7x'],
      scale: 'still',
    },
    {
      text: '7x = 15 + 34',
      tokens: [term('n7x', '+', '7x'), eq, term('r15', '+', '15'), term('n34', '+', '34')],
      say: 'Now add thirty four to both sides. Minus thirty four crosses over and becomes plus thirty four.',
      flips: ['n34'],
      focus: ['n34'],
      scale: 'settle',
    },
    {
      text: '7x = 49',
      tokens: [term('n7x', '+', '7x'), eq, term('n49', '+', '49')],
      say: 'Fifteen and thirty four make forty nine.',
      from: { n49: ['r15', 'n34'] },
      into: { r15: 'n49', n34: 'n49' },
      focus: ['n49'],
      scale: 'still',
    },
    {
      text: '7x/7 = 49/7',
      tokens: [frac('f7x', '7x', '7'), eq, frac('f49', '49', '7')],
      say: 'Seven x means seven lots of x. So we divide both sides by seven.',
      from: { f7x: ['n7x'], f49: ['n49'] },
      into: { n7x: 'f7x', n49: 'f49' },
      focus: ['f7x', 'f49'],
      scale: 'settle',
    },
    {
      text: 'x = 7',
      tokens: [term('vx', '+', 'x'), eq, term('v7', '+', '7')],
      say: 'Seven x divided by seven is x. Forty nine divided by seven is seven. So x equals seven!',
      from: { vx: ['f7x'], v7: ['f49'] },
      into: { f7x: 'vx', f49: 'v7' },
      focus: ['vx', 'v7'],
      scale: 'still',
      ring: true,
    },
    {
      text: 'x = 7',
      tokens: [term('vx', '+', 'x'), eq, term('v7', '+', '7')],
      say: 'Let us check. Put seven back in. The left side comes to sixty four take away twenty eight, which is thirty six. The right side is twenty one plus fifteen, also thirty six. Both sides match!',
      scale: 'still',
      ring: true,
    },
  ],
};
