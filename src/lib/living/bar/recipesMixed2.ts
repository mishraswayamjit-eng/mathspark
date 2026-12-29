/**
 * Three more mixed stories on the bar board (design/living-maths/boards/mixed-speed-round2.md):
 *   steps        one tape that moves in equal steps: ages given only as a sum (every person
 *                moves by the same years, so the sum moves by people × years), one person's
 *                age moved twice, or a balance put right by the same amount twice;
 *   averageJoin  an average before and after a newcomer joins: the old level with the
 *                newcomer on the end, and the new level, two tapes of one length;
 *   moreTotal    one share given and how many more (or fewer) the other has: find the other
 *                share, then both together.
 * Every value is exact; a builder returns null when a value is not a whole number or there is
 * no room. barProblems then checks the whole scene, facts included (./facts.ts). Nothing here
 * calls a model.
 */

import * as R from '../build/rational';
import type { Q } from '../build/rational';
import { num } from './arith';
import { BAR_W, LARGE_TYPE, labelWidthIn } from './board';
import { COUNT, braceWrite, said, turn, unknown, type Base } from './recipes';
import type { BarChip, BarDef, BarFrame, BarPart, BarScene, BarUnit, BarWrite, BraceDef } from './types';

function n(v: Q): string {
  return num(v) as string;
}

function partWrite(id: string, v: Q): BarWrite {
  return { at: 'part:' + id, value: v, text: n(v) };
}

function whole(v: Q): boolean {
  return v.d === 1 && v.n >= 0;
}

function cap(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

// ── One tape in equal steps ──────────────────────────────────────────────────

export interface StepsParams extends Base {
  kind: 'ages' | 'balance';
  /** The tape's name: the person (one), "Together" (two or three), "Balance". */
  name: string;
  /** Who moves, as the story says them ("Disha and Nisha", "Mr Joshi, his wife and his son"). */
  who: string;
  /** One name per person who moves, each a word of `who` (empty for a balance). */
  names: string[];
  /** Pieces each step adds or takes: the number of people (1 for a balance). */
  per: number;
  /** The total the story gives. */
  known: Q;
  /** When it holds ("now", "in 4 years", "in 2020"), for the words; empty when unsure. */
  knownWhen: string;
  /** Each step's size, in the order the story takes them from the known total. */
  steps: Q[];
  dir: 1 | -1;
  /** What the total between two steps stands for ("today"), for the words; empty when unsure. */
  midWhen: string;
  /** Ask at each step (at most two turns): false where the lesson has just asked the same. */
  asks: boolean[];
}

/** Room a piece needs around its label, px. */
const PIECE_PAD = 8;

export function buildSteps(p: StepsParams): BarScene | null {
  const { per, steps, dir } = p;
  const unit: BarUnit = p.kind === 'balance' ? { prefix: '₹', suffix: '' } : COUNT;
  if (!Number.isInteger(per) || per < 1 || per > 3 || steps.length < 1 || steps.length > 2) return null;
  if (![p.known, ...steps].every(whole) || steps.some((k) => R.sign(k) <= 0)) return null;
  // Two steps forward with several people has no room for its braces.
  if (dir > 0 && steps.length === 2 && per > 1) return null;
  if (p.kind === 'balance' && (per !== 1 || steps.length !== 2 || !R.eq(steps[0], steps[1]))) return null;
  const moves = steps.map((k) => R.mul(k, R.q(per)));
  const moved = moves.reduce((t, x) => R.add(t, x), R.ZERO);
  const asked = R.add(p.known, dir > 0 ? moved : R.neg(moved));
  if (R.sign(asked) <= 0) return null;
  const small = dir < 0 ? asked : p.known;
  const big = dir < 0 ? p.known : asked;

  // The tape: the smaller total, then per pieces for every step, from the smaller total outwards.
  const order = dir < 0 ? steps.map((k, i) => ({ k, i })).reverse() : steps.map((k, i) => ({ k, i }));
  const pieceIds: string[][] = steps.map(() => []);
  const parts: BarPart[] = [{ id: 's0', units: small }];
  for (const { k, i } of order) {
    for (let j = 0; j < per; j++) {
      const id = `p${i}${j}`;
      pieceIds[i].push(id);
      parts.push({ id, units: k });
    }
  }
  // A piece too thin to hold its value: the smaller total is drawn short (with a break mark),
  // never shorter than all the pieces together, so the pieces can be drawn readable.
  const minK = steps.reduce((m, k) => (R.cmp(k, m) < 0 ? k : m));
  const need = labelWidthIn(n(minK), LARGE_TYPE) + PIECE_PAD;
  if ((BAR_W * R.toNumber(minK)) / R.toNumber(big) < need) {
    if (R.cmp(moved, small) >= 0) return null;
    parts[0].drawn = moved;
  }
  const bar: BarDef = { id: 'T', name: p.name, parts };
  const braces: BraceDef[] = [{ id: 'all', bar: 'T', parts: parts.map((x) => x.id), place: 'above' }];
  if (dir > 0) braces.push({ id: 'kn', bar: 'T', parts: ['s0'], place: 'below' });
  if (per > 1) steps.forEach((_, i) => braces.push({ id: 'm' + i, bar: 'T', parts: pieceIds[i], place: 'below' }));
  const two = steps.length === 2;
  // Between two steps: one person or a balance puts it on a brace; several people on a chip.
  const midChip = two && per > 1;
  if (two && !midChip) {
    const nearIds = dir < 0 ? pieceIds[1] : pieceIds[0];
    braces.push({ id: 'mid', bar: 'T', parts: ['s0', ...nearIds], place: dir < 0 ? 'below' : 'below2' });
  }
  if (dir < 0) braces.push({ id: 'ans', bar: 'T', parts: ['s0'], place: two ? 'below2' : 'below' });
  const ansBrace = dir < 0 ? 'ans' : 'all';
  const chips: BarChip[] = [];
  if (midChip) chips.push({ id: 'mid', prefix: p.midWhen ? `${cap(p.midWhen)}: ` : '', suffix: ' years' });

  const names = p.names;
  const sc: BarScene = {
    board: 'bar', id: p.id,
    title: p.kind === 'balance' ? 'A balance put right' : per > 1 ? `The sum of ${per} ages, ${dir < 0 ? 'earlier' : 'later'}` : `One age, ${dir < 0 ? 'earlier' : 'later'}`,
    unit, perUnit: R.ONE, bars: [bar], braces, givens: p.givens, answer: { brace: ansBrace, value: asked }, lines: [], large: true,
    ...(chips.length > 0 ? { chips } : {}),
    facts: { steps: { bar: 'T', per, names, steps, dir, known: p.known, asked } },
  };

  const K = n(p.known);
  const solve: BarFrame[] = [];
  const kw = braceWrite(dir < 0 ? 'all' : 'kn', p.known, unit);
  if (!kw) return null;
  const when = p.knownWhen ? `${cap(p.knownWhen)}, ` : '';
  const opening = p.kind === 'balance'
    ? `The balance shows ${said(p.known, unit)}.`
    : per > 1
      ? `${when}the ages of ${p.who} add up to ${K} years: one tape for all of them together.`
      : `${when}${p.who}'s age is ${K} years.`;
  solve.push({ say: opening, show: ['T'], cut: ['T'], write: [kw, unknown(ansBrace)] });

  // The pieces.
  const allPieces = pieceIds.flat();
  const ks = steps.map(n);
  let piecesSay: string;
  if (p.kind === 'balance') {
    piecesSay = dir < 0
      ? `The ${ks[0]} was spent, but it was added as income. So ${ks[0]} comes off twice: once to undo the mistake, once because it was spent.`
      : `The ${ks[0]} came in, but it was taken off as spending. So ${ks[0]} goes on twice: once to undo the mistake, once because it came in.`;
  } else if (dir < 0) {
    const back = two ? `Going back ${ks[0]} years, then ${ks[1]} more` : `Going back ${ks[0]} years`;
    piecesSay = per > 1
      ? `${back}, every one of them is younger: ${two ? `a piece of ${ks[0]} and a piece of ${ks[1]}` : `a piece of ${ks[0]}`} come${two ? '' : 's'} off for each person.`
      : `${back}: ${two ? `a piece of ${ks[0]} and a piece of ${ks[1]} come` : `a piece of ${ks[0]} comes`} off ${p.who}'s age.`;
  } else {
    piecesSay = per > 1
      ? `In ${ks[0]} years, every one of them is ${ks[0]} years older: a piece of ${ks[0]} goes on the end for each person.`
      : `${two ? `${ks[0]} years on, then ${ks[1]} more` : `${ks[0]} years on`}: ${two ? 'a piece for each goes' : 'a piece goes'} on the end of ${p.who}'s age.`;
  }
  solve.push({
    say: piecesSay, shade: [{ parts: allPieces, tone: dir < 0 ? 'taken' : 'b' }],
    write: steps.flatMap((k, i) => pieceIds[i].map((id) => partWrite(id, k))),
  });

  // Each step: per people × the years (when there are several), then the total moves.
  let cur = p.known;
  let asks = 0;
  const sym = dir < 0 ? '−' : '+';
  for (let i = 0; i < steps.length; i++) {
    const k = steps[i];
    const mv = moves[i];
    const last = i === steps.length - 1;
    const ask = p.asks[i] && asks < 2;
    if (per > 1) {
      const w = braceWrite('m' + i, mv, unit);
      if (!w) return null;
      const f: BarFrame = {
        say: `${per} people, ${n(k)} years each: ${per} times ${n(k)} is ${n(mv)}.`,
        note: { text: `${per} × ${n(k)}`, from: pieceIds[i].map((id) => 'part:' + id) }, write: [w], ledger: `${per} × ${n(k)} = ${n(mv)}`,
      };
      if (ask) {
        f.ask = turn(p.id, `By how much does the sum go ${dir < 0 ? 'down' : 'up'}?`, [`${per} × ${n(k)}`, n(k)],
          `Every one of the ${per} moves by ${n(k)} years, so the sum moves by ${per} pieces of ${n(k)}.`);
        asks++;
      }
      solve.push(f);
    }
    const next = R.add(cur, dir < 0 ? R.neg(mv) : mv);
    const writes: BarWrite[] = [];
    let chip: BarFrame['chip'];
    if (last) {
      const w = braceWrite(ansBrace, next, unit);
      if (!w) return null;
      writes.push(w);
      if (dir < 0) writes.push(partWrite('s0', next));
    } else if (midChip) {
      const c = chips[0];
      chip = { id: c.id, value: next, text: c.prefix + n(next) + c.suffix };
    } else {
      const w = braceWrite('mid', next, unit);
      if (!w) return null;
      writes.push(w);
    }
    const from = i === 0 ? ['brace:' + (dir < 0 ? 'all' : 'kn')] : [midChip ? 'chip:mid' : 'brace:mid'];
    const head = p.kind === 'balance'
      ? (i === 0 ? 'First undo the mistake: ' : dir < 0 ? `Then take off the ${n(k)} really spent: ` : `Then add the ${n(k)} that really came in: `)
      : '';
    const tail = !last && p.midWhen ? ` That is ${p.midWhen}.` : '';
    const f: BarFrame = {
      say: `${head}${n(cur)} ${dir < 0 ? 'take away' : 'and'} ${n(mv)} ${dir < 0 ? 'is' : 'make'} ${n(next)}.${tail}`,
      note: { text: `${n(cur)} ${sym} ${n(mv)}`, from }, write: writes, ledger: `${n(cur)} ${sym} ${n(mv)} = ${n(next)}`,
      ...(chip ? { chip } : {}), ...(last ? { ring: ansBrace } : {}),
    };
    if (per === 1 && i === 1 && ask && p.kind === 'ages') {
      f.ask = turn(p.id, `Which number does the ${n(k)} come ${dir < 0 ? 'off' : 'onto'}?`, [`${n(cur)} ${sym} ${n(k)}`, `${K} ${sym} ${n(k)}`],
        `The ${n(k)} years are counted from ${p.midWhen || 'the age in between'}, which is ${n(cur)}.`);
      asks++;
    }
    solve.push(f);
    cur = next;
  }
  const back = dir < 0 ? '+' : '−';
  const tailMoves = [...moves].reverse().map(n).join(` ${back} `);
  const check: BarFrame = {
    say: dir < 0
      ? `Check: ${n(asked)} and the pieces that came off make ${K} again. It works.`
      : `Check: take the pieces off ${n(asked)} and we are back at ${K}. It works.`,
    ledger: `${n(asked)} ${back} ${tailMoves} = ${K}`, tick: true,
  };
  sc.lines = [{ kind: 'solve', frames: solve }, { kind: 'check', frames: [check] }];
  return sc;
}

// ── An average with a newcomer ───────────────────────────────────────────────

export interface AverageJoinParams extends Base {
  count: number;
  mean: Q;
  added: Q;
  /** The lesson asks how many share the new total just before it divides. */
  ask: boolean;
}

export function buildAverageJoin(p: AverageJoinParams): BarScene | null {
  const c = p.count;
  if (!Number.isInteger(c) || c < 2 || c > 11 || ![p.mean, p.added].every(whole) || R.sign(p.mean) <= 0 || R.sign(p.added) <= 0) return null;
  const total = R.mul(p.mean, R.q(c));
  const total2 = R.add(total, p.added);
  const newMean = R.div(total2, R.q(c + 1));
  if (!whole(newMean)) return null;
  const oldParts: BarPart[] = Array.from({ length: c }, (_, i) => ({ id: 'o' + i, units: p.mean }));
  const newParts: BarPart[] = Array.from({ length: c + 1 }, (_, i) => ({ id: 'l' + i, units: newMean }));
  const bars: BarDef[] = [
    { id: 'N', name: 'Before', parts: [...oldParts, { id: 'add', units: p.added }] },
    { id: 'L', name: 'After', parts: newParts },
  ];
  const braces: BraceDef[] = [
    { id: 'old', bar: 'N', parts: oldParts.map((x) => x.id), place: 'above' },
    { id: 'all', bar: 'N', parts: [...oldParts.map((x) => x.id), 'add'], place: 'below' },
    { id: 'avg', bar: 'L', parts: ['l0'], place: 'below' },
  ];
  const sc: BarScene = {
    board: 'bar', id: p.id, title: `A new number joins ${c} numbers`, unit: COUNT, perUnit: R.ONE, bars, braces,
    givens: p.givens, answer: { brace: 'avg', value: newMean }, lines: [], large: true,
    facts: { averageJoin: { before: 'N', after: 'L', count: c, mean: p.mean, added: p.added, newMean } },
  };
  const [M, A, T, T2, V] = [p.mean, p.added, total, total2, newMean].map(n);
  const c1 = String(c + 1);
  const oldW = braceWrite('old', total, COUNT);
  const allW = braceWrite('all', total2, COUNT);
  const avgW = braceWrite('avg', newMean, COUNT);
  if (!oldW || !allW || !avgW) return null;
  const divide: BarFrame = {
    say: `${T2} shared by ${c1} is ${V}. The new average is ${V}.`,
    note: { text: `${T2} ÷ ${c1}`, from: ['brace:all'] },
    write: [avgW, ...newParts.map((x) => partWrite(x.id, newMean))], ledger: `${T2} ÷ ${c1} = ${V}`, ring: 'avg',
  };
  if (p.ask) {
    divide.ask = turn(p.id, `How many numbers share the ${T2} now?`, [`${T2} ÷ ${c1}`, `${T2} ÷ ${c}`],
      `There were ${c} numbers and one more joined, so ${c1} numbers share it now.`);
  }
  const solve: BarFrame[] = [
    {
      say: `${c} numbers with an average of ${M}: levelled out, each one is ${M}.`,
      show: ['N'], cut: ['N'], write: oldParts.map((x) => partWrite(x.id, p.mean)),
    },
    {
      say: `${c} times ${M} is ${T}: the ${c} numbers add up to ${T}.`,
      note: { text: `${c} × ${M}` }, write: [oldW], ledger: `${c} × ${M} = ${T}`,
    },
    { say: `Along comes ${A}: one more piece on the end.`, shade: [{ parts: ['add'], tone: 'b' }], write: [partWrite('add', p.added)] },
    {
      say: `${T} and ${A} make ${T2}.`,
      note: { text: `${T} + ${A}`, from: ['brace:old', 'part:add'] }, write: [allW], ledger: `${T} + ${A} = ${T2}`,
    },
    {
      say: `Now level ${T2} out again, among ${c1} numbers this time: a tape just as long, cut into ${c1} equal parts.`,
      show: ['L'], cut: ['L'],
    },
    divide,
  ];
  const check: BarFrame = { say: `Check: ${c1} parts of ${V} make ${T2}. It works.`, ledger: `${c1} × ${V} = ${T2}`, tick: true };
  sc.lines = [{ kind: 'solve', frames: solve }, { kind: 'check', frames: [check] }];
  return sc;
}

// ── One share given, and how many more the other has ────────────────────────

export interface MoreTotalParams extends Base {
  /** The bigger share's name and the smaller's (bar names). */
  names: [string, string];
  /** Which share the story gives, and its size. */
  known: 'big' | 'small';
  value: Q;
  gap: Q;
  /** The first thing said: the story in a sentence. */
  opening: string;
}

export function buildMoreTotal(p: MoreTotalParams): BarScene | null {
  if (![p.value, p.gap].every(whole) || R.sign(p.gap) <= 0) return null;
  const x = p.known === 'big' ? R.sub(p.value, p.gap) : p.value;
  if (R.sign(x) <= 0) return null;
  const big = R.add(x, p.gap);
  const total = R.add(x, big);
  const other = p.known === 'big' ? x : big;
  const bars: BarDef[] = [
    { id: 'G', name: p.names[0], parts: [{ id: 'g0', units: x }, { id: 'g1', units: p.gap }] },
    { id: 'S', name: p.names[1], parts: [{ id: 's0', units: x }] },
  ];
  const braces: BraceDef[] = [
    { id: 'big', bar: 'G', parts: ['g0', 'g1'], place: 'below' },
    { id: 'small', bar: 'S', parts: ['s0'], place: 'below' },
  ];
  // A gap too thin to hold its value has it on a brace over it instead.
  const gapOnBrace = (BAR_W * R.toNumber(p.gap)) / R.toNumber(big) < labelWidthIn(n(p.gap), LARGE_TYPE) + 2;
  if (gapOnBrace) braces.push({ id: 'gap', bar: 'G', parts: ['g1'], place: 'above' });
  const gapW = gapOnBrace ? braceWrite('gap', p.gap, COUNT) : partWrite('g1', p.gap);
  const gapRef = gapOnBrace ? 'brace:gap' : 'part:g1';
  const TOTAL: BarChip = { id: 't', prefix: '', suffix: ' in all' };
  const sc: BarScene = {
    board: 'bar', id: p.id, title: `One share given, the other ${n(p.gap)} ${p.known === 'big' ? 'fewer' : 'more'}`, unit: COUNT, perUnit: R.ONE,
    bars, braces, givens: p.givens, answer: { brace: 'chip:t', value: total }, lines: [], large: true, chips: [TOTAL],
    facts: { moreTotal: { big: 'G', small: 'S', gap: p.gap, known: p.known, value: p.value, chip: 't' } },
  };
  const [K, G, O, T] = [p.value, p.gap, other, total].map(n);
  const knownBrace = p.known === 'big' ? 'big' : 'small';
  const otherBrace = p.known === 'big' ? 'small' : 'big';
  const kw = braceWrite(knownBrace, p.value, COUNT);
  const ow = braceWrite(otherBrace, other, COUNT);
  if (!kw || !ow) return null;
  const sym = p.known === 'big' ? '−' : '+';
  const anti = p.known === 'big' ? '+' : '−';
  const solve: BarFrame[] = [
    {
      say: p.opening, show: ['G', 'S'], cut: ['G'], shade: [{ parts: ['g1'], tone: 'b' }],
      write: [kw, gapW as BarWrite, ...(p.known === 'small' ? [partWrite('g0', x)] : []), unknown(otherBrace)],
    },
    {
      say: p.known === 'big'
        ? `${p.names[1]} have the same as ${p.names[0]} without the extra ${G}: ${K} take away ${G} is ${O}.`
        : `${p.names[0]} has the same as ${p.names[1]} and ${G} more: ${K} and ${G} make ${O}.`,
      note: { text: `${K} ${sym} ${G}`, from: ['brace:' + knownBrace, gapRef] }, write: [ow, ...(p.known === 'big' ? [partWrite('g0', x)] : [])], ledger: `${K} ${sym} ${G} = ${O}`,
      ask: turn(p.id, `How many ${p.known === 'big' ? p.names[1].toLowerCase() : `for ${p.names[0]}`}?`, [`${K} ${sym} ${G}`, `${K} ${anti} ${G}`],
        p.known === 'big' ? `Fewer means a shorter bar: take the ${G} away.` : `More means a longer bar: add the ${G} on.`),
    },
    {
      say: `The question asks for both together: ${K} and ${O} make ${T}.`,
      note: { text: `${K} + ${O}`, from: ['brace:' + knownBrace, 'brace:' + otherBrace] },
      chip: { id: 't', value: total, text: `${T}${TOTAL.suffix}` }, ledger: `${K} + ${O} = ${T}`, ring: 'chip:t',
    },
  ];
  const check: BarFrame = { say: `Check: ${T} take away ${K} leaves ${O}. It works.`, ledger: `${T} − ${K} = ${O}`, tick: true };
  sc.lines = [{ kind: 'solve', frames: solve }, { kind: 'check', frames: [check] }];
  return sc;
}
