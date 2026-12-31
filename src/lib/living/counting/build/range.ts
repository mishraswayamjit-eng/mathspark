/**
 * The range strip: how many odd numbers, even numbers or multiples of k lie between two
 * bounds. Posts at the bounds (solid when a bound counts if it fits, hollow for "between"),
 * the first and last terms marked, the jumps drawn, "last − first", "÷ step", the fence-post
 * card ("two jumps, three numbers"), "jumps + 1", ringed. The check is the lesson's other
 * route: runs of ten (odd and even), the times table, or every term listed when there are 12
 * or fewer.
 *
 * Every term is found by walking the range in code (enumerate.ts); the strip's numbers are
 * read off that walk, never worked out by formula alone. Nothing here grades a child.
 */

import { fits, rangeTerms } from '../enumerate';
import { tokenKey, type CountAsk, type CountFrame, type CountLine, type CountRow, type CountScene, type RangeCheck, type RangeDef, type RangeRule } from '../types';
import { binary, listOf, ordinal, refuse, rotated, row, tok, Word } from '../words';

export interface RangeInput {
  id: string;
  shape: 'range';
  from: number;
  to: number;
  inclusive: boolean;
  wording: RangeDef['wording'];
  rule: RangeRule;
  /** Which check the lesson's other route is: runs of ten, "m − t", "m − n + 1", or a list. */
  check: RangeCheck['kind'];
}

/** Most jumps drawn one by one; a longer run is drawn short. */
export const MAX_DRAWN = 12;
/** Most terms in a listing check. */
export const MAX_LIST = 12;

function adj(rule: RangeRule): string {
  return rule.kind === 'multiple' ? `multiple of ${rule.k}` : rule.kind;
}

function other(rule: RangeRule): string {
  return rule.kind === 'odd' ? 'even' : rule.kind === 'even' ? 'odd' : `not in the ${rule.kind === 'multiple' ? rule.k : ''} times table`;
}

function plural(rule: RangeRule): string {
  return rule.kind === 'multiple' ? `multiples of ${rule.k}` : `${rule.kind} numbers`;
}

export function rangeTitle(input: Pick<RangeInput, 'from' | 'to' | 'wording' | 'rule'>): string {
  const what = input.rule.kind === 'multiple' ? `Multiples of ${input.rule.k}` : `${input.rule.kind === 'odd' ? 'Odd' : 'Even'} numbers`;
  if (input.wording === 'digits') return `Two-digit multiples of ${input.rule.kind === 'multiple' ? input.rule.k : ''}`.trim();
  return input.wording === 'between' ? `${what} between ${input.from} and ${input.to}` : `${what} from ${input.from} to ${input.to}`;
}

export function buildRange(input: RangeInput): CountScene {
  const { from, to, inclusive, rule } = input;
  if (!Number.isInteger(from) || !Number.isInteger(to) || from < 0 || to <= from) refuse('bounds are not two whole numbers, lower first');
  if (input.wording === 'digits' && (from !== 10 || to !== 99 || !inclusive)) refuse('two-digit numbers run from 10 to 99');
  if (input.wording === 'between' && inclusive) refuse('between never counts its ends');
  if (rule.kind === 'multiple' && (!Number.isInteger(rule.k) || rule.k < 2 || rule.k > 12)) refuse('k from 2 to 12');
  const terms = rangeTerms(from, to, inclusive, rule);
  if (terms.length < 3) refuse('fewer than three terms');
  const step = rule.kind === 'multiple' ? rule.k : 2;
  const first = terms[0];
  const last = terms[terms.length - 1];
  const count = terms.length;
  const gap = last - first;
  if (gap % step !== 0) refuse('the terms are not a whole number of jumps apart');
  const jumps = gap / step;
  if (jumps + 1 !== count) refuse('jumps + 1 does not match the walk');
  const drawn = jumps <= MAX_DRAWN ? 'all' : 'short';
  const k = rule.kind === 'multiple' ? rule.k : 0;
  const n = k ? first / k : undefined;
  const m = k ? last / k : undefined;
  const id = input.id;

  let check: RangeCheck;
  switch (input.check) {
    case 'runs': {
      if (rule.kind === 'multiple' || !inclusive) refuse('runs of ten are for odd and even numbers from … to');
      if ((to - from) % 10 !== 0) refuse('the range is not whole runs of ten');
      const runs = (to - from) / 10;
      const extra = fits(to, rule) ? 1 : 0;
      check = { kind: 'runs', runs, extra };
      break;
    }
    case 'less':
      if (!k || !n || !m || n < 2) refuse('the "too small" check needs multiples that start above k');
      check = { kind: 'less', m, t: n - 1 };
      break;
    case 'span':
      if (!k || !n || !m) refuse('the times-table check needs multiples');
      check = { kind: 'span', n, m };
      break;
    case 'list':
      if (count > MAX_LIST) refuse('too many terms to list');
      check = { kind: 'list', terms };
      break;
  }

  const fence = rule.kind === 'odd' ? [1, 3, 5] : rule.kind === 'even' ? [2, 4, 6] : [k, 2 * k, 3 * k];
  const def: RangeDef = { from, to, inclusive, wording: input.wording, rule, step, first, last, gap, jumps, count, drawn, check, fence };
  if (k) { def.n = n; def.m = m; }

  const rows: CountRow[] = [];
  const lines: CountLine[] = [];
  const add = (r: CountRow) => { rows.push(r); return r.id; };

  // ── The strip and its posts ──
  const setupSay = input.wording === 'between'
    ? `Here are the numbers between ${from} and ${to}. Between means ${from} and ${to} are not counted.`
    : input.wording === 'digits'
    ? `Two-digit numbers run from ${from} to ${to}. Both ends count, if they fit.`
    : `Here are the numbers from ${from} to ${to}. From means both ends count, if they fit.`;
  lines.push({ kind: 'setup', frames: [{ say: setupSay, show: ['strip', 'post:from', 'post:to'] }] });

  // ── First and last ──
  const ends: CountFrame[] = [];
  if (!k) {
    const right = String(first);
    const others = first === from ? [String(first + 1), String(first + 2)] : [String(from), String(first + step)];
    const r = rotated(id, 'first', right, others);
    if (!r) refuse('the first-term choices are not distinct');
    const ask: CountAsk = {
      prompt: `Which is the first ${adj(rule)} number in the range?`,
      choices: r.choices,
      answer: r.answer,
      ifNot: first === from
        ? `${from} itself is ${adj(rule)}, and it is inside the range, so it counts. Our list starts right at ${from}.`
        : `${from} is ${other(rule)}, so it does not count. The very next number, ${first}, is the first ${adj(rule)} one.`,
    };
    if (first !== from) ask.lopsided = { [r.choices.indexOf(String(from))]: { kind: 'boundCounted', at: from } };
    ends.push({
      say: first === from ? `${from} fits, so the list starts right there.` : `${first} is the first one.`,
      show: ['mark:first'],
      ask,
    });
    ends.push({
      say: last === to ? `And the last one is ${to} itself, because ${to} is ${adj(rule)}.` : `And the last one is ${last}, because ${to} is ${other(rule)}.`,
      show: ['mark:last'],
    });
  } else {
    const r = rotated(id, 'last', String(last), [String(last + k), String(last - k)]);
    if (!r) refuse('the last-multiple choices are not distinct');
    const past = last + k > to ? `past ${to}` : `${to} itself, which between leaves out`;
    const ask: CountAsk = {
      prompt: inclusive ? `Which is the last multiple of ${k} that doesn't go past ${to}?` : `Which is the last multiple of ${k} before ${to}?`,
      choices: r.choices,
      answer: r.answer,
      ifNot: `${last + k} is ${past}, and ${last - k} is not the last one we can reach. The last multiple of ${k} inside the range is ${last}.`,
    };
    const lastRow = add(row('last', 'last', binary(k, '×', m!, last)));
    ends.push({
      say: last === to
        ? `${k} times ${m} is exactly ${to}. It lands right on the end, so it counts.`
        : `${k} times ${m} is ${last}. One more step is ${past}.`,
      show: ['mark:last'],
      rows: [lastRow],
      from: { [tokenKey(lastRow, 'a')]: ['k'] },
      ask,
    });
    const firstRow = add(row('first', 'first', binary(k, '×', n!, first), true));
    let firstSay: string;
    if (n === 1) firstSay = `The first multiple, ${k}, is already inside: ${k} times 1 is ${k}.`;
    else if (first === from) firstSay = `${from} itself is in the ${k} times table, so it counts: ${k} times ${n} is ${from}.`;
    else if (!inclusive && fits(from, rule)) firstSay = `${from} itself is not counted, so the first one in is ${k} times ${n}, ${first}.`;
    else firstSay = `At the start, the first multiple inside is ${k} times ${n}, ${first}.`;
    ends.push({ say: firstSay, show: ['mark:first'], rows: [firstRow], from: { [tokenKey(firstRow, 'a')]: ['k'] } });
  }
  lines.push({ kind: 'ends', frames: ends });

  // ── The jumps ──
  const gapRow = add(row('gap', 'gap', binary(last, '−', first, gap)));
  const jumpsRow = add(row('jumps', 'jumps', binary(gap, '÷', step, jumps), true));
  lines.push({
    kind: 'jumps',
    frames: [
      { say: `${rule.kind === 'multiple' ? `Multiples of ${k}` : rule.kind === 'odd' ? 'Odd numbers' : 'Even numbers'} go up in jumps of ${step}.`, hops: true, show: ['step'] },
      { say: `From ${first} to ${last} is ${gap}.`, rows: [gapRow], from: { [tokenKey(gapRow, 'a')]: ['mark:last'], [tokenKey(gapRow, 'b')]: ['mark:first'] } },
      { say: `${gap} in jumps of ${step} is ${jumps} jumps.`, rows: [jumpsRow], from: { [tokenKey(jumpsRow, 'a')]: [tokenKey(gapRow, 'v')], [tokenKey(jumpsRow, 'b')]: ['step'] } },
    ],
  });

  // ── The fence post ──
  const fenceOthers = gap !== count ? [String(jumps), String(gap)] : [String(jumps), String(count + 1)];
  const fr = rotated(id, 'fence', String(count), fenceOthers);
  if (!fr) refuse('the fence-post choices are not distinct');
  const countRow = add(row('count', 'count', binary(jumps, '+', 1, count)));
  lines.push({
    kind: 'fence',
    frames: [
      {
        say: `Look at a tiny one: ${fence[0]}, ${fence[1]}, ${fence[2]}. Two jumps, but three numbers.`,
        card: true,
        ask: {
          prompt: `${jumps} jumps. So how many numbers are on our list?`,
          choices: fr.choices,
          answer: fr.answer,
          ifNot: 'Think of fence posts. One jump joins two numbers, and two jumps join three. There is always one more number than jumps.',
          lopsided: { [fr.choices.indexOf(String(jumps))]: { kind: 'noFirstChip' } },
        },
      },
      {
        say: `${jumps} jumps join ${count} numbers. The extra one is where we started.`,
        card: false,
        rows: [countRow],
        from: { [tokenKey(countRow, 'a')]: [tokenKey(jumpsRow, 'v')], [tokenKey(countRow, 'b')]: ['fence'] },
        ringRow: countRow,
      },
    ],
  });

  // ── The answer ──
  const answerSay = input.wording === 'digits'
    ? `So there are ${count} two-digit multiples of ${k}.`
    : input.wording === 'between'
    ? `So there are ${count} ${plural(rule)} between ${from} and ${to}.`
    : `So there are ${count} ${plural(rule)} from ${from} to ${to}.`;
  lines.push({ kind: 'answer', frames: [{ say: answerSay }] });

  // ── The check ──
  const checkFrames: CountFrame[] = [];
  if (check.kind === 'runs') {
    const toks = [tok('a', check.runs, 'num'), tok('op', '×', 'op'), tok('b', 5, 'num')];
    if (check.extra) toks.push(tok('pl', '+', 'op'), tok('c', 1, 'num'));
    toks.push(tok('eq', '=', 'op'), tok('v', count, 'num'));
    const runsRow = add(row('runs', 'runs', toks));
    const from: Record<string, string[]> = { [tokenKey(runsRow, 'a')]: ['runs'], [tokenKey(runsRow, 'b')]: ['run'] };
    if (check.extra) from[tokenKey(runsRow, 'c')] = ['extra'];
    checkFrames.push({ say: `Check another way. Every ten numbers in a row hold five ${adj(rule)} ones.`, show: ['runs'], shade: true });
    checkFrames.push({
      say: check.extra
        ? `${Word(check.runs)} runs of ten hold ${check.runs} times 5, and ${to} is ${adj(rule)}, so it adds one more. ${count} again.`
        : `${Word(check.runs)} runs of ten give ${count}. ${to} is ${other(rule)}, so it adds nothing. ${count} again.`,
      rows: [runsRow],
      from,
      tick: runsRow,
    });
  } else if (check.kind === 'less') {
    const smallRow = add(row('small', 'small', binary(k, '×', check.t, k * check.t)));
    const lessRow = add(row('less', 'less', binary(check.m, '−', check.t, count), true));
    checkFrames.push({
      say: `Check with the times table. ${last} is ${k} times ${check.m}, so the table has ${check.m} multiples up to ${to}.`,
      light: [tokenKey('last', 'b')],
    });
    checkFrames.push({ say: `${k} times ${check.t} is ${k * check.t}, too small, so ${check.t} of them ${check.t === 1 ? 'goes' : 'go'}.`, rows: [smallRow], from: { [tokenKey(smallRow, 'a')]: ['k'] } });
    checkFrames.push({
      say: `${check.m} take away ${check.t} is ${count}. ${count} again.`,
      rows: [lessRow],
      from: { [tokenKey(lessRow, 'a')]: [tokenKey('last', 'b')], [tokenKey(lessRow, 'b')]: [tokenKey(smallRow, 'b')] },
      tick: lessRow,
    });
  } else if (check.kind === 'span') {
    const spanRow = add(row('span', 'span', [
      tok('a', check.m, 'num'), tok('op', '−', 'op'), tok('b', check.n, 'num'), tok('pl', '+', 'op'), tok('c', 1, 'num'), tok('eq', '=', 'op'), tok('v', count, 'num'),
    ]));
    checkFrames.push({
      say: `Check with the times table. ${first} is ${k} times ${check.n}, and ${last} is ${k} times ${check.m}.`,
      light: [tokenKey('first', 'b'), tokenKey('last', 'b')],
    });
    checkFrames.push({
      say: `From the ${ordinal(check.n)} to the ${ordinal(check.m)}: ${check.m} take away ${check.n}, plus 1, is ${count}.`,
      rows: [spanRow],
      from: { [tokenKey(spanRow, 'a')]: [tokenKey('last', 'b')], [tokenKey(spanRow, 'b')]: [tokenKey('first', 'b')], [tokenKey(spanRow, 'c')]: ['fence'] },
      tick: spanRow,
    });
  } else {
    checkFrames.push({
      say: `Let's count them all: ${listOf(check.terms)}. That's ${count}.`,
      show: ['list:terms'],
      tally: check.terms.map((t) => `chip:terms:${t}`),
      tick: 'list:terms',
    });
  }
  lines.push({ kind: 'check', frames: checkFrames });

  return {
    board: 'counting',
    id,
    title: rangeTitle(input),
    shape: 'range',
    range: def,
    rows,
    answer: count,
    lines,
  };
}
