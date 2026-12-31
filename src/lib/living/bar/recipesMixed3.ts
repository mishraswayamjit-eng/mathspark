/**
 * Two more mixed stories on the bar board (design/living-maths/boards/mixed-speed-round2.md):
 *   line   a queue or a staircase on one tape: a place counted from the front (or bottom) and
 *          one from the back (or top). With people between the two, the whole line is the three
 *          stretches added; with one person counted from both ends, it is the two counts less
 *          the one person counted twice (the lesson then finds the middle itself);
 *   sets   two groups that overlap, on one tape of everyone: only the first, both, only the
 *          second, neither. Who is in neither is everyone less those in at least one; who is in
 *          only the second (when everyone is in at least one) is everyone less the first group.
 * Every value is exact; a builder returns null when a value is not a whole number. barProblems
 * then checks the whole scene, facts included (./facts.ts). Nothing here calls a model.
 */

import * as R from '../build/rational';
import type { Q } from '../build/rational';
import { num } from './arith';
import { COUNT, braceWrite, turn, unknown, type Base } from './recipes';
import type { BarChip, BarDef, BarFrame, BarScene, BarWrite, BraceDef } from './types';

function n(v: Q | number): string {
  return typeof v === 'number' ? String(v) : (num(v) as string);
}

function partWrite(id: string, v: Q): BarWrite {
  return { at: 'part:' + id, value: v, text: n(v) };
}

function ord(k: number): string {
  const t = k % 100;
  if (t >= 11 && t <= 13) return `${k}th`;
  return `${k}${k % 10 === 1 ? 'st' : k % 10 === 2 ? 'nd' : k % 10 === 3 ? 'rd' : 'th'}`;
}

// ── A queue or a staircase ──────────────────────────────────────────────────

export interface LineParams extends Base {
  kind: 'between' | 'overlap';
  /** A queue of people or a staircase of steps. */
  stairs: boolean;
  /** Who is counted from the front (bottom) and who from the back (top): one name for 'overlap'. */
  frontName: string;
  backName: string;
  front: number;
  back: number;
  /** The words for the two ends, as the story says them ("front", "beginning"; "end", "back"). */
  frontEnd: string;
  backEnd: string;
  between?: number;
  /** Ask the child how to put the counts together (false where the lesson has just asked). */
  ask: boolean;
}

export function buildLine(p: LineParams): BarScene | null {
  const okNum = (x: number | undefined) => x !== undefined && Number.isInteger(x) && x >= 1;
  if (!okNum(p.front) || !okNum(p.back)) return null;
  if (p.kind === 'between' && !(p.between !== undefined && Number.isInteger(p.between) && p.between >= 1)) return null;
  if (p.kind === 'overlap' && (p.front < 2 || p.back < 2)) return null;
  const total = p.kind === 'between' ? p.front + (p.between as number) + p.back : p.front + p.back - 1;
  const T = R.q(total);
  const unitWord = p.stairs ? 'steps' : 'people';
  const parts = p.kind === 'between'
    ? [{ id: 'f', units: R.q(p.front) }, { id: 'm', units: R.q(p.between as number) }, { id: 'b', units: R.q(p.back) }]
    : [{ id: 'f', units: R.q(p.front - 1) }, { id: 'm', units: R.ONE }, { id: 'b', units: R.q(p.back - 1) }];
  const bars: BarDef[] = [{ id: 'T', name: p.stairs ? 'Stairs' : 'Queue', parts }];
  const braces: BraceDef[] = p.kind === 'between'
    ? [
      { id: 'fr', bar: 'T', parts: ['f'], place: 'above' },
      { id: 'mid', bar: 'T', parts: ['m'], place: 'above' },
      { id: 'bk', bar: 'T', parts: ['b'], place: 'above' },
      { id: 'all', bar: 'T', parts: ['f', 'm', 'b'], place: 'below' },
    ]
    : [
      { id: 'fr', bar: 'T', parts: ['f', 'm'], place: 'above' },
      { id: 'bk', bar: 'T', parts: ['m', 'b'], place: 'below' },
      { id: 'all', bar: 'T', parts: ['f', 'm', 'b'], place: 'below2' },
    ];
  const sc: BarScene = {
    board: 'bar', id: p.id, title: p.stairs ? 'Steps counted from both ends' : 'A queue counted from both ends', unit: COUNT, perUnit: R.ONE,
    bars, braces, givens: p.givens, answer: { brace: 'all', value: T }, lines: [], large: true,
    facts: {
      line: {
        bar: 'T', kind: p.kind, front: p.front, back: p.back, ...(p.kind === 'between' ? { between: p.between } : {}),
        frontBrace: 'fr', backBrace: 'bk', allBrace: 'all',
      },
    },
  };
  const fw = braceWrite('fr', R.q(p.front), COUNT);
  const bw = braceWrite('bk', R.q(p.back), COUNT);
  const aw = braceWrite('all', T, COUNT);
  if (!fw || !bw || !aw) return null;
  const [F, B, A] = [p.front, p.back, total].map(String);
  const solve: BarFrame[] = [];
  if (p.kind === 'between') {
    const mw = braceWrite('mid', R.q(p.between as number), COUNT);
    if (!mw) return null;
    const M = String(p.between);
    solve.push(
      {
        say: `${p.frontName} is ${ord(p.front)} from the ${p.frontEnd}: ${F} people up to ${p.frontName}, counting ${p.frontName} too.`,
        show: ['T'], cut: ['T'], write: [fw, unknown('all')],
      },
      { say: `${p.backName} is ${ord(p.back)} from the ${p.backEnd}: ${B} people from ${p.backName} to the ${p.backEnd}, counting ${p.backName} too.`, write: [bw] },
      { say: `And ${M} people stand between them.`, shade: [{ parts: ['m'], tone: 'b' }], write: [mw] },
    );
    const last: BarFrame = {
      say: `The whole queue is all three stretches: ${F} and ${M} and ${B} make ${A}.`,
      note: { text: `${F} + ${M} + ${B}`, from: ['brace:fr', 'brace:mid', 'brace:bk'] }, write: [aw], ledger: `${F} + ${M} + ${B} = ${A}`, ring: 'all',
    };
    if (p.ask) {
      last.ask = turn(p.id, 'How many people are in the queue?', [`${F} + ${M} + ${B}`, `${F} + ${B} − ${M}`],
        `${p.frontName} and ${p.backName} are already inside the ${F} and the ${B}, and the ${M} stand between them, so we add all three.`);
    }
    solve.push(last);
    const check: BarFrame = { say: `Check: ${A} take away the ${F} and the ${M} leaves ${B}, the stretch from ${p.backName}. It works.`, ledger: `${A} − ${F} − ${M} = ${B}`, tick: true };
    sc.lines = [{ kind: 'solve', frames: solve }, { kind: 'check', frames: [check] }];
    return sc;
  }
  const who = p.frontName;
  const place = p.stairs ? `${who}'s step` : who;
  solve.push(
    {
      say: p.stairs
        ? `${who} is on the ${ord(p.front)} step from the ${p.frontEnd}: ${F} steps up to and including that step.`
        : `${who} is ${ord(p.front)} from the ${p.frontEnd}: ${F} people up to ${who}, counting ${who} too.`,
      show: ['T'], cut: ['T'], shade: [{ parts: ['m'], tone: 'b' }], write: [fw, unknown('all')],
    },
    {
      say: p.stairs
        ? `It is also ${ord(p.back)} from the ${p.backEnd}: ${B} steps from that step to the ${p.backEnd}.`
        : `${who} is also ${ord(p.back)} from the ${p.backEnd}: ${B} people from ${who} to the ${p.backEnd}, ${who} too.`,
      write: [bw],
    },
  );
  const last: BarFrame = {
    say: `${place} is inside both counts, so it is counted twice. Add the two counts and take 1 away: ${A} ${unitWord} in all.`,
    note: { text: `${F} + ${B} − 1`, from: ['brace:fr', 'brace:bk'] }, write: [aw], ledger: `${F} + ${B} − 1 = ${A}`, ring: 'all',
  };
  if (p.ask) {
    last.ask = turn(p.id, `How many ${unitWord} in all?`, [`${F} + ${B} − 1`, `${F} + ${B}`],
      `${place} is in the ${F} and in the ${B}, so adding them counts it twice: take 1 away.`);
  }
  solve.push(last);
  const check: BarFrame = { say: `Check: ${A} take away the ${B}, and ${place} back, is ${F}. It works.`, ledger: `${A} − ${B} + 1 = ${F}`, tick: true };
  sc.lines = [{ kind: 'solve', frames: solve }, { kind: 'check', frames: [check] }];
  return sc;
}

// ── Two groups that overlap ─────────────────────────────────────────────────

export interface SetsParams extends Base {
  /** What everyone is ("students"), and what is said for the tape. */
  total: Q;
  /** The two groups' names as the story says them ("Delhi", "Kashmir"; "Hindi", "Marathi"). */
  names: [string, string];
  /** How the story says belonging ("have been to", "speak"). */
  verb: string;
  first: Q;
  /** The second group's size: given for 'neither', not drawn for 'onlySecond'. */
  second?: Q;
  both: Q;
  ask: 'neither' | 'onlySecond';
  /** The lesson asks the last step inside the working the scene replaces. */
  askTurn: boolean;
}

export function buildSets(p: SetsParams): BarScene | null {
  const whole = (x: Q) => x.d === 1 && x.n >= 0;
  if (![p.total, p.first, p.both].every(whole) || (p.second && !whole(p.second))) return null;
  const onlyFirst = R.sub(p.first, p.both);
  let onlySecond: Q;
  let neither: Q;
  if (p.ask === 'neither') {
    if (!p.second) return null;
    onlySecond = R.sub(p.second, p.both);
    neither = R.sub(p.total, R.add(R.add(onlyFirst, p.both), onlySecond));
  } else {
    onlySecond = R.sub(p.total, p.first);
    neither = R.ZERO;
  }
  if ([onlyFirst, onlySecond].some((x) => R.sign(x) <= 0) || R.sign(p.both) <= 0 || (p.ask === 'neither' && R.sign(neither) <= 0)) return null;
  const parts = [{ id: 'a', units: onlyFirst }, { id: 'ab', units: p.both }, { id: 'b', units: onlySecond }];
  if (p.ask === 'neither') parts.push({ id: 'z', units: neither });
  const bars: BarDef[] = [{ id: 'T', name: 'Class', parts }];
  const braces: BraceDef[] = p.ask === 'neither'
    ? [
      { id: 'A', bar: 'T', parts: ['a', 'ab'], place: 'above' },
      { id: 'ans', bar: 'T', parts: ['z'], place: 'above' },
      { id: 'B', bar: 'T', parts: ['ab', 'b'], place: 'below' },
      { id: 'some', bar: 'T', parts: ['a', 'ab', 'b'], place: 'below2' },
    ]
    : [
      { id: 'A', bar: 'T', parts: ['a', 'ab'], place: 'above' },
      { id: 'ans', bar: 'T', parts: ['b'], place: 'below' },
    ];
  const answer = p.ask === 'neither' ? neither : onlySecond;
  const ALL: BarChip = { id: 'all', prefix: '', suffix: ' in the class' };
  const sc: BarScene = {
    board: 'bar', id: p.id, title: `Two groups that overlap in a class of ${n(p.total)}`, unit: COUNT, perUnit: R.ONE,
    bars, braces, givens: p.givens, answer: { brace: 'ans', value: answer }, lines: [], large: true, chips: [ALL],
    facts: {
      sets: {
        bar: 'T', total: p.total, first: p.first, both: p.both, ...(p.ask === 'neither' ? { second: p.second } : {}),
        parts: { onlyFirst: 'a', both: 'ab', onlySecond: 'b', ...(p.ask === 'neither' ? { neither: 'z' } : {}) },
        firstBrace: 'A', ...(p.ask === 'neither' ? { secondBrace: 'B' } : {}), chip: 'all',
      },
    },
  };
  const [N, F, Bo, Ans] = [p.total, p.first, p.both, answer].map((x) => n(x));
  const [g1, g2] = p.names;
  const aw = braceWrite('A', p.first, COUNT);
  const ansW = braceWrite('ans', answer, COUNT);
  if (!aw || !ansW) return null;
  const chip = { id: 'all', value: p.total, text: `${N}${ALL.suffix}` };
  if (p.ask === 'neither') {
    const S = n(p.second as Q);
    const atLeast = R.add(R.add(onlyFirst, p.both), onlySecond);
    const L = n(atLeast);
    const bw = braceWrite('B', p.second as Q, COUNT);
    const sw = braceWrite('some', atLeast, COUNT);
    if (!bw || !sw) return null;
    const last: BarFrame = {
      say: `Everyone else has been to neither: ${N} take away ${L} is ${Ans}.`,
      note: { text: `${N} − ${L}`, from: ['chip:all', 'brace:some'] }, write: [ansW], ledger: `${N} − ${L} = ${Ans}`, ring: 'ans',
    };
    if (p.askTurn) {
      last.ask = turn(p.id, `How many have been to neither?`, [`${N} − ${L}`, `${L} − ${Bo}`],
        `${L} have been to at least one place, so the rest of the ${N} have been to neither.`);
    }
    const solve: BarFrame[] = [
      {
        say: `${N} in the class. ${F} ${p.verb} ${g1} and ${S} ${p.verb} ${g2}; ${Bo} ${p.verb} both, so they sit under both braces.`,
        show: ['T'], cut: ['T'], shade: [{ parts: ['ab'], tone: 'b' }], chip, write: [aw, bw, partWrite('ab', p.both), unknown('ans')],
      },
      {
        say: `${F} and ${S} count the ${Bo} who ${p.verb} both twice. Add them and take ${Bo} away: ${L} ${p.verb} at least one.`,
        note: { text: `${F} + ${S} − ${Bo}`, from: ['brace:A', 'brace:B', 'part:ab'] }, write: [sw], ledger: `${F} + ${S} − ${Bo} = ${L}`,
      },
      last,
    ];
    const check: BarFrame = { say: `Check: ${L} and ${Ans} make ${N}, the whole class. It works.`, ledger: `${L} + ${Ans} = ${N}`, tick: true };
    sc.lines = [{ kind: 'solve', frames: solve }, { kind: 'check', frames: [check] }];
    return sc;
  }
  const last: BarFrame = {
    say: `Everyone outside the ${g1} brace ${p.verb} only ${g2}: ${N} take away ${F} is ${Ans}.`,
    note: { text: `${N} − ${F}`, from: ['chip:all', 'brace:A'] }, write: [ansW], ledger: `${N} − ${F} = ${Ans}`, ring: 'ans',
  };
  if (p.askTurn) {
    last.ask = turn(p.id, `How many ${p.verb} only ${g2}?`, [`${N} − ${F}`, `${N} − ${Bo}`],
      `The ${Bo} who ${p.verb} both are inside the ${F} already, so the rest of the class ${p.verb} only ${g2}.`);
  }
  const solve: BarFrame[] = [
    {
      say: `${N} in the class, and every one ${p.verb === 'speak' ? 'speaks' : p.verb} ${g1}, ${g2} or both. ${F} ${p.verb} ${g1}, and ${Bo} of them ${p.verb} both.`,
      show: ['T'], cut: ['T'], shade: [{ parts: ['ab'], tone: 'b' }], chip, write: [aw, partWrite('ab', p.both), unknown('ans')],
    },
    last,
  ];
  const check: BarFrame = { say: `Check: ${F} and ${Ans} make ${N}, the whole class. It works.`, ledger: `${F} + ${Ans} = ${N}`, tick: true };
  sc.lines = [{ kind: 'solve', frames: solve }, { kind: 'check', frames: [check] }];
  return sc;
}
