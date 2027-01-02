/**
 * Pairs (Grade 4 counting): how many handshakes, matches or lines a group makes when every pair
 * meets once. The group is drawn as dots on a ring. The first dot is joined to each of the
 * others (n − 1 new lines); the second has met the first already, so it makes n − 2 new ones;
 * and so on, down to 1 for the last but one. The new lines are added and ringed (or, when each
 * pair plays more than one game, the pairs are multiplied by the games). The check is the quick
 * rule the lesson writes: each of the n joins n − 1 others, which counts every line twice, so
 * n × (n − 1) is halved.
 *
 * The count is compared with a walk over every pair (checks.ts). Nothing here grades a child.
 */

import { tokenKey, type CountFrame, type CountLine, type CountRow, type CountScene, type CountToken, type PairsDef } from '../types';
import { listOf, refuse, rotated, row, tok, word, Word } from '../words';

export interface PairsInput {
  id: string;
  shape: 'pairs';
  n: number;
  names?: string[];
  times?: number;
  dot: { one: string; many: string };
  line: { one: string; many: string };
  game?: { one: string; many: string };
  check: 'two' | 'one';
  timesOrder?: 'pairs-first' | 'times-first';
  /** The other way round: the lines are told, the dots asked (PairsDef.grow). */
  grow?: 'run' | 'sum';
}

/** Most dots drawn on the ring (10 dots make 45 lines). */
export const MAX_DOTS = 10;

export function buildPairs(input: PairsInput): CountScene {
  if (input.grow) return buildGrow(input, input.grow);
  const n = input.n;
  if (!Number.isInteger(n) || n < 4 || n > MAX_DOTS) refuse('a group of 4 to 10');
  if (input.names && (input.names.length !== n || new Set(input.names).size !== n || input.names.some((x) => !/^[A-Z]$/.test(x)))) refuse('one letter for each dot');
  const times = input.times ?? 1;
  if (times !== 1 && times !== 2) refuse('one or two games a pair');
  if (times === 2 && !input.game) refuse('the games need a name');
  const fans = Array.from({ length: n - 1 }, (_, i) => n - 1 - i);
  const pairs = fans.reduce((t, x) => t + x, 0);
  if (pairs * 2 !== n * (n - 1)) refuse('the pairs are not half of n × (n − 1)');
  const total = pairs * times;
  const def: PairsDef = { n, fans, pairs, times, total, dot: input.dot, line: input.line, check: input.check };
  if (input.names) def.names = input.names;
  if (input.game) def.game = input.game;
  if (times === 2) def.timesOrder = input.timesOrder ?? 'pairs-first';
  const id = input.id;
  const L = input.line;
  const D = input.dot;
  // What is drawn for one pair: its own noun, or plain "line" when the pairs themselves are counted.
  const drawn = L.one === 'pair' ? 'line' : L.one;

  const rows: CountRow[] = [];
  const lines: CountLine[] = [];
  const add = (r: CountRow) => { rows.push(r); return r.id; };
  const who = (i: number) => (def.names ? def.names[i] : i === 0 ? 'the first one' : i === 1 ? 'the second one' : `dot ${i + 1}`);

  lines.push({
    kind: 'setup',
    frames: [{ say: `Here are the ${n} ${D.many} as dots. Every pair gets one ${drawn}.`, show: ['dots'] }],
  });

  // One dot at a time: its new lines.
  const fanFrames: CountFrame[] = [];
  fanFrames.push({
    say: def.names
      ? `Start with ${who(0)}. It joins each of the others: ${fans[0]} new ${L.many}.`
      : `Take them one at a time. The first one joins each of the others: ${fans[0]} new ${L.many}.`,
    show: ['fan:0'],
    light: ['fan:0'],
  });
  const second = rotated(id, 'pairs-second', String(fans[1]), [String(fans[0]), String(n)]);
  if (!second) refuse('the second turn choices are not distinct');
  fanFrames.push({
    say: `${def.names ? cap(who(1)) : 'The second one'} makes ${fans[1]} new ones. Its ${drawn} back to ${who(0)} is there already.`,
    show: ['fan:1'],
    light: ['fan:1'],
    ask: {
      prompt: `${def.names ? cap(who(1)) : 'The second one'} has already met ${who(0)}. How many new ${L.many} does it make?`,
      choices: second.choices,
      answer: second.answer,
      ifNot: `The ${drawn} to ${who(0)} is drawn already, so it is not new. Only the ${fans[1]} after it are new.`,
    },
  });
  const rest = fans.slice(2);
  if (rest.length > 0) {
    const restKeys = rest.map((_, i) => `fan:${i + 2}`);
    fanFrames.push({
      say: rest.length === 1
        ? `Then 1 more for the last but one. The last one has none left to join.`
        : `Then ${listOf(rest.slice(0, Math.min(3, rest.length - 1)).map(String))}${rest.length > 4 ? ', and so on,' : ','} down to 1 for the last but one.`,
      show: restKeys,
      light: restKeys,
    });
  }
  lines.push({ kind: 'fan', frames: fanFrames });

  // Add the new lines.
  const sumToks: CountToken[] = [];
  const sumFrom: Record<string, string[]> = {};
  fans.forEach((x, i) => {
    if (i > 0) sumToks.push(tok(`p${i}`, '+', 'op'));
    sumToks.push(tok(`t${i}`, x, 'num'));
  });
  sumToks.push(tok('eq', '=', 'op'), tok('v', pairs, 'num'));
  const sumRow = add(row('sum', 'pairsum', sumToks));
  fans.forEach((_, i) => { sumFrom[tokenKey(sumRow, `t${i}`)] = [`fan:${i}`]; });
  const pairWord = times === 2 ? 'pairs' : L.many;
  const addFrame: CountFrame = {
    say: `Add them all: ${pairs} ${pairWord}.`,
    rows: [sumRow],
    from: sumFrom,
  };
  const addFrames: CountFrame[] = [addFrame];
  let gamesRow = '';
  if (times === 2) {
    const G = input.game as { one: string; many: string };
    const first = def.timesOrder === 'times-first';
    gamesRow = add(row('games', 'games', first
      ? [tok('a', times, 'num'), tok('op', '×', 'op'), tok('b', pairs, 'num'), tok('eq', '=', 'op'), tok('v', total, 'num')]
      : [tok('a', pairs, 'num'), tok('op', '×', 'op'), tok('b', times, 'num'), tok('eq', '=', 'op'), tok('v', total, 'num')]));
    addFrames.push({
      say: `Every pair plays ${word(times)} ${G.many}. ${pairs} times ${times} is ${total} ${G.many}.`,
      rows: [gamesRow],
      from: first
        ? { [tokenKey(gamesRow, 'a')]: ['games'], [tokenKey(gamesRow, 'b')]: [tokenKey(sumRow, 'v')] }
        : { [tokenKey(gamesRow, 'a')]: [tokenKey(sumRow, 'v')], [tokenKey(gamesRow, 'b')]: ['games'] },
      ringRow: gamesRow,
    });
  } else {
    addFrame.ringRow = sumRow;
  }
  lines.push({ kind: 'add', frames: addFrames });
  const counted = times === 2 ? (input.game as { many: string }).many : L.many;
  lines.push({ kind: 'answer', frames: [{ say: `So there are ${total} ${counted}.` }] });

  // The check: n × (n − 1), halved.
  const both = n * (n - 1);
  // With one row the product is never written, so it is never said either.
  const say = input.check === 'one'
    ? `Check with a quick rule: each of the ${n} joins ${n - 1} others, and that counts every ${L.one} twice. ${Word(n)} times ${n - 1}, then half of that, is ${pairs}.`
    : `Check with a quick rule: each of the ${n} joins ${n - 1} others, and that counts every ${L.one} twice. ${Word(n)} times ${n - 1} is ${both}, and half of that is ${pairs}.`;
  if (input.check === 'one') {
    const r = add(row('both', 'both', [
      tok('a', n, 'num'), tok('op', '×', 'op'), tok('b', n - 1, 'num'), tok('op2', '÷', 'op'), tok('c', 2, 'num'), tok('eq', '=', 'op'), tok('v', pairs, 'num'),
    ]));
    lines.push({
      kind: 'check',
      frames: [{
        say,
        rows: [r],
        from: { [tokenKey(r, 'a')]: ['dots'], [tokenKey(r, 'b')]: ['fan:0'], [tokenKey(r, 'c')]: ['ends'] },
        tick: r,
      }],
    });
  } else {
    const r1 = add(row('both', 'both', [tok('a', n, 'num'), tok('op', '×', 'op'), tok('b', n - 1, 'num'), tok('eq', '=', 'op'), tok('v', both, 'num')]));
    const r2 = add(row('halve', 'halve', [tok('a', both, 'num'), tok('op', '÷', 'op'), tok('b', 2, 'num'), tok('eq', '=', 'op'), tok('v', pairs, 'num')], true));
    lines.push({
      kind: 'check',
      frames: [
        { say, rows: [r1], from: { [tokenKey(r1, 'a')]: ['dots'], [tokenKey(r1, 'b')]: ['fan:0'] } },
        { say: `${pairs} again.`, rows: [r2], from: { [tokenKey(r2, 'a')]: [tokenKey(r1, 'v')], [tokenKey(r2, 'b')]: ['ends'] }, tick: r2 },
      ],
    });
  }

  return {
    board: 'counting',
    id,
    title: times === 2 ? `${Word(n)} ${D.many}, ${word(times)} ${(input.game as { many: string }).many} a pair` : `${Word(n)} ${D.many}, every pair once`,
    shape: 'pairs',
    pairs: def,
    rows,
    answer: total,
    lines,
  };
}

function cap(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/**
 * The other way round: the lines are told ("15 segments"), the dots are asked. The dots arrive one
 * at a time, numbered; each new dot joins every dot before it, so dot 2 brings 1 line, dot 3
 * brings 2, and so on. The lesson keeps a running total until it reaches the lines told ('run'),
 * or adds 1 + 2 + … in one row and counts the last dot as one more than its new lines ('sum').
 * The check is the quick rule again: n × (n − 1), halved, is the lines told.
 */
function buildGrow(input: PairsInput, grow: 'run' | 'sum'): CountScene {
  const n = input.n;
  if (!Number.isInteger(n) || n < 4 || n > MAX_DOTS) refuse('a group of 4 to 10');
  if (input.names || (input.times ?? 1) !== 1 || input.game) refuse('the other way round has unnamed dots and one line a pair');
  const fans = Array.from({ length: n - 1 }, (_, i) => i + 1);
  const pairs = fans.reduce((t, x) => t + x, 0);
  if (pairs * 2 !== n * (n - 1)) refuse('the lines are not half of n × (n − 1)');
  const def: PairsDef = { n, fans, pairs, times: 1, total: pairs, dot: input.dot, line: input.line, check: input.check, grow };
  const id = input.id;
  const L = input.line;
  const D = input.dot;
  const drawn = L.one === 'pair' ? 'line' : L.one;
  const rows: CountRow[] = [];
  const lines: CountLine[] = [];
  const add = (r: CountRow) => { rows.push(r); return r.id; };

  lines.push({
    kind: 'setup',
    frames: [{
      say: `Put the ${D.many} down one at a time, until there are ${pairs} ${L.many}. Start with 2 ${D.many}: 1 ${drawn} joins them.`,
      show: ['dot:0', 'dot:1', 'fan:0'],
      light: ['fan:0'],
    }],
  });

  // Each new dot joins every dot before it.
  const third = rotated(id, 'pairs-grow', String(fans[1]), [String(fans[1] + 1), '1']);
  if (!third) refuse('the third turn choices are not distinct');
  const growFrames: CountFrame[] = [];
  let prev = '';
  for (let j = 2; j < n; j++) {
    const k = fans[j - 1];
    const f: CountFrame = {
      say: `${cap(D.one)} ${j + 1} joins each of the ${j} before it: ${k} new ${L.many}.`,
      show: [`dot:${j}`, `fan:${j - 1}`],
      light: [`fan:${j - 1}`],
    };
    if (grow === 'run') {
      const before = j === 2 ? 1 : fans.slice(0, j - 1).reduce((t, x) => t + x, 0);
      const so = before + k;
      const r = add(row(`g${j}`, 'grow', [tok('a', before, 'num'), tok('op', '+', 'op'), tok('b', k, 'num'), tok('eq', '=', 'op'), tok('v', so, 'num')]));
      f.rows = [r];
      f.from = { [tokenKey(r, 'a')]: [prev || 'fan:0'], [tokenKey(r, 'b')]: [`fan:${j - 1}`] };
      f.say += ` ${before} and ${k} make ${so}${so === pairs ? `: the ${pairs} ${L.many} we were told` : ''}.`;
      prev = tokenKey(r, 'v');
    }
    if (j === 2) {
      f.ask = {
        prompt: `${cap(D.one)} 3 joins each ${D.one} before it. How many new ${L.many} does it make?`,
        choices: third.choices,
        answer: third.answer,
        ifNot: `There are 2 ${D.many} before it, and it joins each of them once: 2 new ${L.many}.`,
      };
    }
    growFrames.push(f);
  }
  lines.push({ kind: 'fan', frames: growFrames });

  if (grow === 'run') {
    const r = add(row('dots', 'dotcount', [tok('v', n, 'num')]));
    lines.push({
      kind: 'answer',
      frames: [{ say: `We stop at ${pairs}. The last ${D.one} is number ${n}, so there are ${n} ${D.many}.`, rows: [r], from: { [tokenKey(r, 'v')]: [`dot:${n - 1}`] }, ringRow: r }],
    });
  } else {
    const sumToks: CountToken[] = [];
    const sumFrom: Record<string, string[]> = {};
    fans.forEach((x, i) => {
      if (i > 0) sumToks.push(tok(`p${i}`, '+', 'op'));
      sumToks.push(tok(`t${i}`, x, 'num'));
    });
    sumToks.push(tok('eq', '=', 'op'), tok('v', pairs, 'num'));
    const sumRow = add(row('sum', 'pairsum', sumToks));
    fans.forEach((_, i) => { sumFrom[tokenKey(sumRow, `t${i}`)] = [`fan:${i}`]; });
    const last = fans[fans.length - 1];
    const plus = add(row('plus1', 'plus1', [tok('a', last, 'num'), tok('op', '+', 'op'), tok('b', 1, 'num'), tok('eq', '=', 'op'), tok('v', n, 'num')]));
    lines.push({
      kind: 'add',
      frames: [
        { say: `Add the new ${L.many}: they make ${pairs}, the ${L.many} we were told.`, rows: [sumRow], from: sumFrom },
        {
          say: `The last ${D.one} joined the ${last} before it, so there are ${last} and 1 more: ${n} ${D.many}.`,
          rows: [plus],
          from: { [tokenKey(plus, 'a')]: [`fan:${fans.length - 1}`], [tokenKey(plus, 'b')]: ['self'] },
          ringRow: plus,
        },
      ],
    });
  }

  // The check: n × (n − 1), halved, is the lines told.
  const both = n * (n - 1);
  const say = input.check === 'one'
    ? `Check with the quick rule: each of the ${n} joins ${n - 1} others, and that counts every ${drawn} twice. ${Word(n)} times ${n - 1}, then half of that, is ${pairs}.`
    : `Check with the quick rule: each of the ${n} joins ${n - 1} others, and that counts every ${drawn} twice. ${Word(n)} times ${n - 1} is ${both}, and half of that is ${pairs}.`;
  const lastDot = `dot:${n - 1}`;
  const lastFan = `fan:${n - 2}`;
  if (input.check === 'one') {
    const r = add(row('both', 'both', [tok('a', n, 'num'), tok('op', '×', 'op'), tok('b', n - 1, 'num'), tok('op2', '÷', 'op'), tok('c', 2, 'num'), tok('eq', '=', 'op'), tok('v', pairs, 'num')]));
    lines.push({ kind: 'check', frames: [{ say, rows: [r], from: { [tokenKey(r, 'a')]: [lastDot], [tokenKey(r, 'b')]: [lastFan], [tokenKey(r, 'c')]: ['ends'] }, tick: r }] });
  } else {
    const r1 = add(row('both', 'both', [tok('a', n, 'num'), tok('op', '×', 'op'), tok('b', n - 1, 'num'), tok('eq', '=', 'op'), tok('v', both, 'num')]));
    const r2 = add(row('halve', 'halve', [tok('a', both, 'num'), tok('op', '÷', 'op'), tok('b', 2, 'num'), tok('eq', '=', 'op'), tok('v', pairs, 'num')], true));
    lines.push({
      kind: 'check',
      frames: [
        { say, rows: [r1], from: { [tokenKey(r1, 'a')]: [lastDot], [tokenKey(r1, 'b')]: [lastFan] } },
        { say: `${pairs} ${L.many}, just as we were told.`, rows: [r2], from: { [tokenKey(r2, 'a')]: [tokenKey(r1, 'v')], [tokenKey(r2, 'b')]: ['ends'] }, tick: r2 },
      ],
    });
  }
  return {
    board: 'counting',
    id,
    title: `${pairs} ${L.many}: how many ${D.many}?`,
    shape: 'pairs',
    pairs: def,
    rows,
    answer: n,
    lines,
  };
}
