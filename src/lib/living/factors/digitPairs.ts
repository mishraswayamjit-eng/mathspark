/**
 * Living Maths generator for the 'pairs' digit-test scene: the factors of a number, found in
 * pairs from 1 upwards until the pairs meet, as the lessons teach it.
 *
 *   count    "How many factors does 72 have?": 1 × 72, 2 × 36, … 8 × 9; the next number, 9, is
 *            already a partner, so stop; 6 pairs, 6 × 2 = 12; "12 factors" is ringed; the
 *            factors in order are the check (each one flies down from its pair)
 *   between  "Team sizes more than 10 and fewer than 25": the pairs, the factors in order,
 *            the ones between picked out and counted; the check divides by one of them
 *   even     "How many factors of 120 are even?": the pairs, 8 × 2 = 16, the few odd ones,
 *            16 − 4 = 12; the even factors in order are the check
 *   most     "84 chocolates shared equally, more than 5 each: the most friends?": the pairs;
 *            the smallest share above 5 is 6, and its partner is 14; "84 ÷ 6 = 14" is
 *            ringed; the check is the next factor up, "84 ÷ 21 = 4", only 4 each
 *            (design/living-maths/boards/mixed-round3.md)
 *
 *   ways     Grade 4: "In how many ways can 98 be written as one number times another?": the
 *            pairs; each pair is one way, so the count of pairs is ringed ("3 ways"); the
 *            factors in order are the check
 *
 * A square number (one factor pairs with itself) is refused, except (Grade 4, `square`) when
 * counting its factors the way its lessons do: the pairs meet at 10 × 10, a pair that gives
 * one factor, so "5 × 2 − 1 = 9". Every number is worked out exactly; no model is called. Checked again, apart
 * from this file, by digitSolveChecks.ts (pairsProblems). Nothing here grades a child.
 */

import type { RowToken } from './types';
import { tokenKey, type DigitFrame, type DigitLine, type DigitRow, type DigitScene } from './digitTypes';
import { hash, listOf, refuse, row, tok, WORD } from './digitWords';

export type PairsAsk =
  | { kind: 'count' }
  | { kind: 'between'; above: number; below: number }
  | { kind: 'even' }
  /** The most equal groups when each group must get more than `more`. */
  | { kind: 'most'; more: number }
  /** Grade 4: how many ways the number is one number times another (the pairs). */
  | { kind: 'ways' };

export interface PairsInput {
  id: string;
  mode: 'pairs';
  n: number;
  ask: PairsAsk;
  /** Grade 4: a square number may be counted ('count' only), less 1 for the pair that is one number twice. */
  square?: boolean;
}

/** Most factor pairs a scene writes. */
export const MAX_PAIRS = 10;
/** Most numbers in one written list row. */
export const LIST_PIECE = 6;

/** List tokens: '1,', '2,', … '72' (the last without a comma). */
function listTokens(values: number[], last: boolean): RowToken[] {
  return values.map((x, i) => tok('n' + i, i === values.length - 1 && last ? String(x) : `${x},`, 'num'));
}

export function buildPairs(input: PairsInput): DigitScene {
  const N = input.n;
  if (!Number.isInteger(N) || N < 6 || N > 999) refuse(`${N} is not a whole number from 6 to 999`);
  const pairs: Array<[number, number]> = [];
  for (let a = 1; a * a <= N; a++) if (N % a === 0) pairs.push([a, N / a]);
  const [lastA, lastB] = pairs[pairs.length - 1];
  const square = lastA === lastB;
  if (square && !(input.square && input.ask.kind === 'count')) refuse('a square number: one factor pairs with itself');
  if (pairs.length < 2 || pairs.length > MAX_PAIRS) refuse('two to ten pairs');
  // A square's last pair is one number twice: it is one factor, listed once.
  const factors = pairs.map((p) => p[0]).concat(pairs.slice(0, square ? -1 : pairs.length).map((p) => p[1]).reverse());
  const v = hash(input.id);

  const rows: DigitRow[] = [];
  const lines: DigitLine[] = [];
  /** Where each factor sits on the board: its pair row's token. */
  const factorAt = new Map<number, string>();
  const pairRow = (a: number): string => {
    const id = 'q' + a;
    rows.push(row(id, 'pair', 'n0', N, [tok('a', a, 'num'), tok('x', '×', 'op'), tok('b', N / a, 'num'), tok('eq', '=', 'op'), tok('N', N, 'num')]));
    factorAt.set(a, tokenKey(id, 'a'));
    if (N / a !== a) factorAt.set(N / a, tokenKey(id, 'b'));
    return id;
  };

  // ── The pairs, from 1 up ──
  const first = pairRow(1);
  const frames: DigitFrame[] = [{
    say: `Factors come in pairs that multiply to make ${N}. Start with 1: 1 times ${N}.`,
    numbers: ['n0'],
    rows: [first],
    from: { [tokenKey(first, 'N')]: ['n:n0'] },
  }];
  type Seg = { pair: number } | { misses: number[] };
  let segs: Seg[] = [];
  let pairsIn = 0;
  let asked = 0;
  const flush = () => {
    if (segs.length === 0) return;
    const said: string[] = [];
    let run: string[] = [];
    const endRun = () => { if (run.length) { said.push(run.join(', ') + '.'); run = []; } };
    const frame: DigitFrame = { say: '', rows: [], from: {} };
    const misses: number[] = [];
    for (const s of segs) {
      if ('pair' in s) {
        const id = pairRow(s.pair);
        frame.rows!.push(id);
        frame.from![tokenKey(id, 'N')] = ['n:n0'];
        run.push(`${s.pair} times ${N / s.pair}`);
      } else {
        endRun();
        misses.push(...s.misses);
        said.push(`${listOf(s.misses)} ${s.misses.length === 1 ? "doesn't" : "don't"} divide ${N} exactly.`);
      }
    }
    endRun();
    frame.say = said.map((x) => x.charAt(0).toUpperCase() + x.slice(1)).join(' ');
    if (misses.length) frame.misses = misses;
    if (frame.rows!.length === 0) { delete frame.rows; delete frame.from; }
    if (asked === 0 && frame.rows) {
      const a = Number(rows.find((r) => r.id === frame.rows![0])!.tokens[0].text);
      const b = N / a;
      const choices = [b, b + a, b - a].filter((x, i, all) => x > 0 && all.indexOf(x) === i).map(String);
      const shift = v % choices.length;
      const shown = choices.map((_, i) => choices[(i + shift) % choices.length]);
      frame.ask = { prompt: `What is the partner of ${a}?`, choices: shown, answer: shown.indexOf(String(b)), ifNot: `${a} times ${b} is ${N}, so the partner of ${a} is ${b}.` };
      asked++;
    }
    frames.push(frame);
    segs = [];
    pairsIn = 0;
  };
  for (let d = 2; d <= lastA; d++) {
    if (N % d === 0) {
      segs.push({ pair: d });
      pairsIn++;
      if (pairsIn === 3) flush();
    } else {
      const prev = segs[segs.length - 1];
      if (prev && 'misses' in prev) prev.misses.push(d);
      else segs.push({ misses: [d] });
    }
  }
  flush();
  const gap: number[] = [];
  for (let d = lastA + 1; d < lastB; d++) gap.push(d);
  const lastRow = 'q' + lastA;
  const stop: DigitFrame = square ? {
    say: `${lastA} times ${lastA}: the two partners are the same number, so this pair gives only one factor. The pairs have met, so we stop.`,
    lift: [tokenKey(lastRow, 'a'), tokenKey(lastRow, 'b')],
    ask: {
      prompt: `After ${lastA}, do we need to keep trying numbers all the way to ${N}?`,
      choices: v % 2 === 0 ? ['No, only until the pairs meet', `Yes, all the way to ${N}`] : [`Yes, all the way to ${N}`, 'No, only until the pairs meet'],
      answer: v % 2 === 0 ? 0 : 1,
      ifNot: `${lastA} is paired with itself. Every number after it would only give a pair we already have.`,
    },
  } : {
    say: (gap.length ? `${listOf(gap)} ${gap.length === 1 ? "doesn't" : "don't"} divide ${N} exactly. ` : '') +
      `The next number, ${lastB}, is already in a pair, with ${lastA}. The pairs have met, so we stop.`,
    lift: [tokenKey(lastRow, 'b')],
    ask: {
      prompt: `After ${lastA}, do we need to keep trying numbers all the way to ${N}?`,
      choices: v % 2 === 0 ? ['No, only until the pairs meet', `Yes, all the way to ${N}`] : [`Yes, all the way to ${N}`, 'No, only until the pairs meet'],
      answer: v % 2 === 0 ? 0 : 1,
      ifNot: `Once we reach ${lastB}, it is already a partner, of ${lastA}. Every number after it would only give a pair we already have.`,
    },
  };
  if (gap.length) stop.misses = gap;
  frames.push(stop);
  lines.push({ kind: 'pairs', of: 'n0', frames });

  const k = pairs.length;
  const total = square ? 2 * k - 1 : 2 * k;
  const ask = input.ask;
  const writeList = (id: string, values: number[], say: string, extra: Partial<DigitFrame> = {}): DigitFrame => {
    const ids: string[] = [];
    const from: Record<string, string[]> = {};
    for (let i = 0; i < values.length; i += LIST_PIECE) {
      const piece = values.slice(i, i + LIST_PIECE);
      const rid = `${id}${i / LIST_PIECE}`;
      rows.push(row(rid, 'list', 'n0', N, listTokens(piece, i + LIST_PIECE >= values.length), { piece: i / LIST_PIECE }));
      piece.forEach((x, j) => { from[tokenKey(rid, 'n' + j)] = [factorAt.get(x)!]; });
      ids.push(rid);
    }
    return { say, rows: ids, from, ...extra };
  };
  const K = WORD[k] ? WORD[k].charAt(0).toUpperCase() + WORD[k].slice(1) : String(k);
  const doubleFrame = (): DigitFrame => {
    if (square) {
      rows.push(row('w', 'double', 'n0', N, [tok('k', k, 'num'), tok('x', '×', 'op'), tok('t', 2, 'num'), tok('mi', '−', 'op'), tok('o', 1, 'num'), tok('eq', '=', 'op'), tok('S', total, 'num')]));
      return { say: `${K} pairs, with 2 factors in each, but ${lastA} times ${lastA} gives only one: ${k} times 2 is ${2 * k}, less 1 is ${total}.`, rows: ['w'] };
    }
    rows.push(row('w', 'double', 'n0', N, [tok('k', k, 'num'), tok('x', '×', 'op'), tok('t', 2, 'num'), tok('eq', '=', 'op'), tok('S', total, 'num')]));
    return { say: `${K} pairs, with 2 factors in each: ${k} times 2 is ${total}.`, rows: ['w'] };
  };

  let answer: number;
  const end: DigitFrame[] = [];
  const check: DigitFrame[] = [];
  if (ask.kind === 'count') {
    answer = total;
    end.push(doubleFrame());
    rows.push(row('res', 'result', 'n0', N, [tok('v', total, 'num'), tok('w', 'factors', 'label')]));
    end.push({ say: `So ${N} has ${total} factors.`, rows: ['res'], from: { [tokenKey('res', 'v')]: [tokenKey('w', 'S')] }, ringRow: 'res' });
    const f = writeList('L', factors, `Check: here they are in order, ${listOf(factors)}. Count them: ${total}.`);
    f.tick = f.rows![f.rows!.length - 1];
    check.push(f);
  } else if (ask.kind === 'ways') {
    answer = k;
    rows.push(row('res', 'result', 'n0', N, [tok('v', k, 'num'), tok('w', 'ways', 'label')]));
    end.push({ say: `Each pair is one way to write ${N} as one number times another. ${K} pairs, so ${k} ways.`, rows: ['res'], ringRow: 'res' });
    const f = writeList('L', factors, `Check: the factors in order are ${listOf(factors)}. That is ${total} factors, two in each way: ${k} ways.`);
    f.tick = f.rows![f.rows!.length - 1];
    check.push(f);
  } else if (ask.kind === 'between') {
    const picked = factors.filter((x) => x > ask.above && x < ask.below);
    if (picked.length === 0) refuse('no factor in the range');
    answer = picked.length;
    end.push(writeList('L', factors, `In order, the factors are ${listOf(factors)}.`));
    rows.push(row('pk', 'pick', 'n0', N, listTokens(picked, true)));
    const pFrom: Record<string, string[]> = {};
    picked.forEach((x, j) => { pFrom[tokenKey('pk', 'n' + j)] = [tokenKey(`L${Math.floor(factors.indexOf(x) / LIST_PIECE)}`, 'n' + (factors.indexOf(x) % LIST_PIECE))]; });
    end.push({ say: `More than ${ask.above} and fewer than ${ask.below}: ${listOf(picked)}.`, rows: ['pk'], from: pFrom });
    rows.push(row('res', 'result', 'n0', N, [tok('v', answer, 'num'), tok('w', answer === 1 ? 'factor' : 'factors', 'label')]));
    end.push({ say: `So ${answer} of the factors fit.`, rows: ['res'], ringRow: 'res' });
    const f = picked[picked.length - 1];
    rows.push(row('c', 'check', 'n0', f, [tok('N', N, 'num'), tok('dv', '÷', 'op'), tok('D', f, 'num'), tok('eq', '=', 'op'), tok('Q', N / f, 'num')]));
    check.push({
      say: `Check one: ${N} divided by ${f} is ${N / f}, exactly.`,
      rows: ['c'],
      from: { [tokenKey('c', 'N')]: ['n:n0'], [tokenKey('c', 'D')]: [tokenKey('pk', 'n' + (picked.length - 1))] },
      tick: 'c',
    });
  } else if (ask.kind === 'most') {
    if (!Number.isInteger(ask.more) || ask.more < 1) refuse('no whole number each must be more than');
    // More groups means fewer each: the smallest share above the rule, and its partner.
    const share = factors.find((x) => x > ask.more);
    if (share === undefined || share === N) refuse(`no share more than ${ask.more} leaves two groups or more`);
    const g = N / share;
    const next = factors.find((x) => x > g);
    if (next === undefined) refuse('no bigger number of groups to check');
    const q = N / next;
    answer = g;
    end.push({
      say: `In each pair, one number can be how many groups, and the other is how many each group gets. More groups means fewer in each, so we want the smallest share that is more than ${ask.more}. That is ${share}, and its partner is ${g}.`,
      lift: [factorAt.get(share)!, factorAt.get(g)!],
    });
    rows.push(row('res', 'result', 'n0', N, [tok('N', N, 'num'), tok('dv', '÷', 'op'), tok('s', share, 'num'), tok('eq', '=', 'op'), tok('v', g, 'num')]));
    end.push({
      say: `${N} shared out, ${share} in each group: ${N} divided by ${share} is ${g} groups. So ${g} is the most.`,
      rows: ['res'],
      from: { [tokenKey('res', 'N')]: ['n:n0'], [tokenKey('res', 's')]: [factorAt.get(share)!], [tokenKey('res', 'v')]: [factorAt.get(g)!] },
      ringRow: 'res',
    });
    rows.push(row('c', 'check', 'n0', next, [tok('N', N, 'num'), tok('dv', '÷', 'op'), tok('D', next, 'num'), tok('eq', '=', 'op'), tok('Q', q, 'num')]));
    check.push({
      say: `Check the next factor up, ${next}: ${N} divided by ${next} is only ${q} each, and ${q} is not more than ${ask.more}.`,
      rows: ['c'],
      from: { [tokenKey('c', 'N')]: ['n:n0'], [tokenKey('c', 'D')]: [factorAt.get(next)!] },
      tick: 'c',
    });
  } else {
    const odd = factors.filter((x) => x % 2 === 1);
    const even = factors.filter((x) => x % 2 === 0);
    if (even.length === 0) refuse('no even factor');
    answer = even.length;
    end.push(doubleFrame());
    rows.push(row('pk', 'pick', 'n0', N, listTokens(odd, true)));
    const pFrom: Record<string, string[]> = {};
    odd.forEach((x, j) => { pFrom[tokenKey('pk', 'n' + j)] = [factorAt.get(x)!]; });
    end.push({ say: `The odd ones are few: ${listOf(odd)}. That is ${odd.length}.`, rows: ['pk'], from: pFrom });
    rows.push(row('ls', 'less', 'n0', N, [tok('T', total, 'num'), tok('mi', '−', 'op'), tok('o', odd.length, 'num'), tok('eq', '=', 'op'), tok('e', even.length, 'num')]));
    end.push({ say: `All the rest are even: ${total} take away ${odd.length} is ${even.length}.`, rows: ['ls'], from: { [tokenKey('ls', 'T')]: [tokenKey('w', 'S')] } });
    rows.push(row('res', 'result', 'n0', N, [tok('v', answer, 'num'), tok('w', 'even factors', 'label')]));
    end.push({ say: `So ${answer} of the factors of ${N} are even.`, rows: ['res'], from: { [tokenKey('res', 'v')]: [tokenKey('ls', 'e')] }, ringRow: 'res' });
    const f = writeList('E', even, `Check: here are the even ones, ${listOf(even)}. Count them: ${even.length}.`);
    f.tick = f.rows![f.rows!.length - 1];
    check.push(f);
  }
  lines.push({ kind: 'result', of: 'n0', frames: end });
  lines.push({ kind: 'check', of: 'n0', frames: check });

  return {
    board: 'factors',
    goal: 'digits',
    id: input.id,
    title: ask.kind === 'count' ? `How many factors does ${N} have?` : ask.kind === 'ways' ? `How many ways is ${N} one number times another?` : ask.kind === 'most' ? `The most equal groups of ${N}, more than ${ask.more} each` : ask.kind === 'even' ? `Even factors of ${N}` : `Factors of ${N} from ${ask.above + 1} to ${ask.below - 1}`,
    mode: 'pairs',
    divisor: N,
    factorAsk: ask,
    ...(square ? { square: true } : {}),
    numbers: [{ id: 'n0', digits: String(N).split('') }],
    rows,
    answer,
    lines,
  };
}
