/**
 * The fractions board's generator: a question (already parsed and agreed with its
 * lesson, src/lib/living/fractions/fromLesson.ts) and its keyed answer become a
 * fraction-wall scene. Pure and deterministic: exact rationals, fixed sentence
 * templates, fraction names from a fixed table. Returns null for anything it cannot
 * teach truthfully; the question then keeps its ordinary lesson.
 *
 * Shapes: add or subtract with the same bottom (and subtract when one bottom goes
 * into the other), compare two fractions, a missing top in an equivalent fraction,
 * a fraction of an amount, and "gives away a fraction, how many are left?".
 */

import * as R from '../build/rational';
import { tokensText } from './board';
import type {
  BarPicture, Breakage, FracAsk, FracFrame, FracLine, FracQuestion, FractionsScene, GroupPicture, Note, Run, SymToken,
} from './types';
import { cap, fracName, inSets, mixedName, numberName, pieceName, pieces, piecesName } from './words';

/**
 * The most pieces in one whole. The owner allows down to 1/48 (Dec 2026), but a whole is
 * about 240 px wide on a 390 px phone, and the shared tape needs pieces of at least 6 px
 * (MIN_PART_PX): forty-eighths would be 5 px and their cuts vanish in the colour. So 40.
 */
export const MAX_PARTS = 40;
/** Counters are drawn as dots up to this many; bigger sets show numbers in the groups. */
export const MAX_COUNTERS = 60;
export const MAX_GROUPS = 10;

// ── Small builders ───────────────────────────────────────────────────────────

export const F = (n: number, d: number): SymToken => ({ kind: 'frac', n, d });
export const N = (v: number): SymToken => ({ kind: 'num', v });
export const O = (op: '+' | '−' | '=' | '>' | '<' | '×' | '÷' | 'of'): SymToken => ({ kind: 'op', op });

export function run(id: string, count: number, ink: Run['ink']): Run {
  return { id, count, ink };
}

/** A bar of `parts` pieces per whole with these runs; two wholes when the runs need them. */
export function bar(parts: number, runs: Run[]): BarPicture {
  const shaded = runs.reduce((s, r) => s + r.count, 0);
  return { kind: 'bar', parts, wholes: shaded > parts ? 2 : 1, runs: runs.filter((r) => r.count > 0) };
}

function groupsPic(total: number, groups: number, runs: Run[], counts: GroupPicture['counts'], brace?: string): GroupPicture {
  return {
    kind: 'groups',
    total,
    groups,
    runs: runs.filter((r) => r.count > 0),
    show: total <= MAX_COUNTERS ? 'counters' : 'numbers',
    counts,
    ...(brace ? { brace } : {}),
  };
}

export function line(kind: FracLine['kind'], tokens: SymToken[], frames: FracFrame[], extra: Partial<FracLine> = {}): FracLine {
  return { kind, tokens, text: tokensText(tokens), frames, ...extra };
}

/** A stable small number from the question id, so the right choice is not always first. */
function hash(s: string): number {
  let h = 7;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
  return h;
}

/**
 * A turn's choices: the right one and the others, all different, with the right one
 * placed by the question id. Null when fewer than two different choices are left.
 */
export function choose(seed: string, right: string, others: string[], ask: Omit<FracAsk, 'choices' | 'answer'>, keepOrder = false): FracAsk | null {
  const rest: string[] = [];
  for (const o of others) if (o !== right && !rest.includes(o) && o.trim() !== '') rest.push(o);
  if (rest.length === 0) return null;
  const all = [right, ...rest.slice(0, 2)];
  const at = keepOrder ? 0 : hash(seed) % all.length;
  const choices = all.slice(1);
  choices.splice(at, 0, right);
  return { ...ask, choices, answer: at };
}

/** Numbers as choices: the right one, then the others that are whole and not negative. */
export function chooseNumbers(seed: string, right: number, others: number[], ask: Omit<FracAsk, 'choices' | 'answer'>): FracAsk | null {
  return choose(seed, String(right), others.filter((n) => Number.isInteger(n) && n >= 0).map(String), ask);
}

export function gcd(a: number, b: number): number {
  while (b) [a, b] = [b, a % b];
  return Math.abs(a);
}

/** The keyed option as a fraction or a whole number, written plainly; null for anything else. */
export function parseKeyed(text: string): SymToken | null {
  const t = text.replace(/\s+/g, ' ').trim();
  let m = /^(\d+) ?\/ ?(\d+)$/.exec(t);
  if (m) return Number(m[2]) > 0 ? F(Number(m[1]), Number(m[2])) : null;
  m = /^(\d+)$/.exec(t);
  return m ? N(Number(m[1])) : null;
}

/** As parseKeyed, and also a mixed number, "3 6/17" (its fraction part less than one whole). */
export function parseKeyedOrMixed(text: string): SymToken | null {
  const plain = parseKeyed(text);
  if (plain) return plain;
  const m = /^(\d+) (\d+)\/(\d+)$/.exec(text.replace(/\s+/g, ' ').trim());
  return m && Number(m[3]) > 0 && Number(m[2]) < Number(m[3]) ? { kind: 'mixed', w: Number(m[1]), n: Number(m[2]), d: Number(m[3]) } : null;
}

/** "So two tenths and six tenths make ..." : how Sparky says a value that may be over one whole. */
export function valueName(t: SymToken): string | null {
  if (t.kind === 'num') return t.v === 1 ? 'one whole' : numberName(t.v);
  if (t.kind !== 'frac') return null;
  const name = fracName(t.n, t.d);
  if (!name) return null;
  const mixed = t.n > t.d ? mixedName(t.n, t.d) : null;
  return mixed ? name + ', ' + mixed : name;
}

// ── The "make it simpler" row (shared by add and subtract) ───────────────────

/**
 * Glue the pieces of line `from` (s shaded pieces of d) in `g`s, so it reads as the
 * keyed fraction. With the turn "biggest number that goes into both".
 */
function simplifyLine(seed: string, from: number, s: number, d: number, g: number): FracLine | null {
  const nameS = fracName(s, d);
  const nameK = fracName(s / g, d / g);
  const glue = inSets(g);
  if (!nameS || !nameK || !glue) return null;
  const smaller: number[] = [];
  for (let k = 2; k < g; k++) if (s % k === 0 && d % k === 0) smaller.push(k);
  const onlyOne: number[] = [];
  for (let k = 2; k <= Math.max(s, d); k++) if ((s % k === 0) !== (d % k === 0) && k !== g) onlyOne.push(k);
  const ask = chooseNumbers(seed + ':simplify', g, [...smaller.slice(-1), ...onlyOne.slice(0, 2), g + 1], {
    prompt: `Can we use bigger pieces? What is the biggest number that goes into both ${s} and ${d}?`,
    ifNot: `${g} goes into ${s} and into ${d}, and no bigger number goes into both.`,
  });
  if (!ask) return null;
  const note: Note = { top: `${s} ÷ ${g}`, bottom: `${d} ÷ ${g}` };
  return line('picture', [F(s / g, d / g)], [
    { say: `Glue the pieces together in ${glue}.`, ask, picture: bar(d / g, [run('a', s / g, 'a')]), move: { kind: 'join', from, by: g } },
    { say: `${cap(nameS)} is ${nameK}.`, showSym: true, showNote: true },
  ], { note });
}

/** How the keyed answer is reached from s/d: as it is, glued in g's, or one whole. Null when it can't be. */
function finishOf(s: number, d: number, keyed: SymToken): { kind: 'same' } | { kind: 'simplify'; g: number } | { kind: 'whole' } | null {
  if (keyed.kind === 'num') return keyed.v === 1 && s === d ? { kind: 'whole' } : null;
  if (keyed.kind !== 'frac') return null;
  if (keyed.n === s && keyed.d === d) return { kind: 'same' };
  if (d % keyed.d !== 0) return null;
  const g = d / keyed.d;
  if (g < 2 || s % g !== 0 || s / g !== keyed.n) return null;
  return { kind: 'simplify', g };
}

// ── Add and subtract, same bottom ────────────────────────────────────────────

function buildLike(id: string, q: Extract<FracQuestion, { shape: 'add' | 'subtract' }>, keyed: SymToken): FracLine[] | null {
  const { x, y } = q;
  const d = x.d;
  const add = q.shape === 'add';
  const s = add ? x.n + y.n : x.n - y.n;
  if (s <= 0 || s > 2 * d || s === 2 * d) return null;
  const finish = finishOf(s, d, keyed);
  if (!finish) return null;
  const nameX = fracName(x.n, d);
  const nameY = fracName(y.n, d);
  const nameS = fracName(s, d);
  const plural = piecesName(d);
  if (!nameX || !nameY || !nameS || !plural) return null;

  const lines: FracLine[] = [];
  lines.push(line('picture', [F(x.n, d)], [{
    say: `${cap(nameX)}: a bar cut into ${d} equal pieces, with ${x.n} coloured.`,
    picture: bar(d, [run('a', x.n, 'a')]), move: { kind: 'draw' }, showSym: true,
  }]));

  let sumLine: number;
  if (add) {
    lines.push(line('picture', [F(y.n, d)], [{
      say: `And ${nameY}: the same bar, with ${y.n} coloured. Every piece is the same size.`,
      picture: bar(d, [run('b', y.n, 'b')]), move: { kind: 'draw' }, showSym: true,
    }]));
    const bigger = x.n >= y.n ? 0 : 1;
    const ghost: Breakage | undefined = 2 * d <= MAX_PARTS
      ? { against: bigger, picture: bar(2 * d, [run('g', s, 'a')]), sym: [F(s, 2 * d)], claim: R.cmp(R.q(s, 2 * d), R.q(Math.max(x.n, y.n), d)) < 0 ? 'shorter' : 'same' }
      : undefined;
    const ask1 = choose(id + ':bottom', `It stays ${d}`, [`It becomes ${2 * d}`], {
      prompt: 'When we add, what happens to the bottom number?',
      ifNot: `The bottom number is the name of the pieces: ${plural}. Adding more ${plural} keeps them ${plural}, so it stays ${d}.`,
    });
    if (!ask1) return null;
    if (ghost) ask1.breaks = { [ask1.answer === 0 ? 1 : 0]: ghost };
    const spill = s > d ? ' They fill the bar and spill into a second one.' : '';
    const total = finish.kind === 'same' && s <= 99
      ? chooseNumbers(id + ':count', s, [s + 1, s - 1, Math.abs(x.n - y.n)], {
        prompt: 'How many pieces is that altogether?',
        ifNot: `Count them: ${x.n} pieces and ${y.n} more make ${s}.`,
      })
      : null;
    const sayS = s === d
      ? `${x.n} pieces and ${y.n} pieces make ${s} pieces: ${nameS}, the whole bar.`
      : s > d
        ? `${x.n} pieces and ${y.n} pieces make ${s} pieces: ${nameS}. That is ${mixedName(s, d) ?? nameS}.`
        : `${x.n} pieces and ${y.n} pieces make ${s} pieces: ${nameS}.`;
    lines.push(line('picture', [F(s, d)], [
      { say: `The ${x.n === 1 ? 'coloured piece comes' : x.n + ' coloured pieces come'} down first.`, ask: ask1, picture: bar(d, [run('a', x.n, 'a')]), move: { kind: 'gather', from: [{ line: 0, run: 'a' }] }, glow: [[0, 'a']] },
      { say: `Then the ${y.n === 1 ? 'other piece joins' : y.n + ' pieces join'} them.${spill}`, picture: bar(d, [run('a', x.n, 'a'), run('b', y.n, 'b')]), move: { kind: 'gather', from: [{ line: 1, run: 'b' }] }, glow: [[1, 'b']] },
      { say: sayS, showSym: true, showNote: true, ...(total ? { ask: total } : {}) },
    ], { note: { top: `${x.n} + ${y.n}`, bottom: String(d) } }));
    sumLine = 2;
  } else {
    const ask1 = chooseNumbers(id + ':left', s, [x.n + y.n, s + 1, s - 1 > 0 ? s - 1 : s + 2], {
      prompt: `We take away ${nameY}. How many pieces will be left?`,
      ifNot: `We start with ${x.n} pieces and take ${y.n} away. ${x.n} take away ${y.n} is ${s}.`,
    });
    if (!ask1) return null;
    lines.push(line('picture', [F(s, d)], [
      { say: `${cap(nameX)} comes straight down.`, ask: ask1, picture: bar(d, [run('a', x.n, 'a')]), move: { kind: 'down', from: 0 } },
      { say: `Take away ${y.n === 1 ? 'one piece' : y.n + ' pieces'}: ${nameY}.`, picture: bar(d, [run('a', s, 'a'), run('t', y.n, 'taken')]), move: { kind: 'take', count: y.n }, glow: [[1, 't']] },
      { say: `${x.n} pieces take away ${y.n} leaves ${pieces(s)}: ${nameS}.`, picture: bar(d, [run('a', s, 'a')]), move: { kind: 'drop' }, showSym: true, showNote: true },
    ], { note: { top: `${x.n} − ${y.n}`, bottom: String(d) } }));
    sumLine = 1;
  }

  const op = add ? O('+') : O('−');
  if (finish.kind === 'simplify') {
    const simple = simplifyLine(id, sumLine, s, d, finish.g);
    if (!simple) return null;
    lines.push(simple);
  }
  const keyName = valueName(keyed);
  if (!keyName) return null;
  lines.push(line('answer', [F(x.n, d), op, F(y.n, d), O('='), keyed], [{
    say: add ? `So ${nameX} and ${nameY} make ${keyName}.` : `So ${nameX} take away ${nameY} is ${keyName}.`,
    showSym: true, ring: true,
  }], { ringAt: { token: 4 } }));

  if (finish.kind === 'simplify') {
    const simpleLine = lines.length - 2;
    const k = keyed as Extract<SymToken, { kind: 'frac' }>;
    lines.push(line('check', [F(k.n, k.d), O('='), F(s, d)], [{
      say: `Check: does ${fracName(k.n, k.d)} reach as far as ${nameS}? Exactly as far.`,
      showSym: true, lineUp: { rows: [sumLine, simpleLine], claim: 'same' }, tick: true,
    }]));
  } else {
    const whole = finish.kind === 'whole';
    const start: SymToken = whole ? N(1) : F(s, d);
    lines.push(add
      ? line('check', [start, O('−'), F(y.n, d), O('='), F(x.n, d)], [{
        say: `Check: take the ${y.n === 1 ? 'piece' : y.n + ' pieces'} away again, and ${nameX} is left, where we started.`,
        showSym: true, tick: true,
      }])
      : line('check', [F(s, d), O('+'), F(y.n, d), O('='), F(x.n, d)], [{
        say: `Check: put the ${y.n === 1 ? 'piece' : y.n + ' pieces'} back, and we have ${nameX} again.`,
        showSym: true, tick: true,
      }]));
  }
  return lines;
}

// ── Subtract, one bottom goes into the other ─────────────────────────────────

function buildUnlikeSubtract(id: string, q: Extract<FracQuestion, { shape: 'add' | 'subtract' }>, keyed: SymToken): FracLine[] | null {
  const { x, y } = q;
  if (x.d % y.d !== 0 || x.d > MAX_PARTS) return null;
  const L = x.d;
  const k = L / y.d;
  const yn = y.n * k;
  const s = x.n - yn;
  if (s <= 0) return null;
  const finish = finishOf(s, L, keyed);
  if (!finish || finish.kind === 'whole') return null;
  const nameX = fracName(x.n, x.d);
  const nameY = fracName(y.n, y.d);
  const nameY2 = fracName(yn, L);
  const nameS = fracName(s, L);
  const big = piecesName(y.d);
  const small = piecesName(L);
  const onePiece = pieceName(y.d);
  if (!nameX || !nameY || !nameY2 || !nameS || !big || !small || !onePiece) return null;

  const ask1 = choose(id + ':fair', 'No, the pieces are different sizes', ['Yes, subtract tops and bottoms'], {
    prompt: `Can we take ${nameY} from ${nameX} straight away?`,
    ifNot: `${cap(big)} are bigger pieces than ${small}. We can only take away pieces of the same size.`,
  }, true);
  if (!ask1) return null;
  const lines: FracLine[] = [
    line('picture', [F(x.n, x.d)], [{ say: `${cap(nameX)}: a bar cut into ${x.d} equal pieces, with ${x.n} coloured.`, picture: bar(x.d, [run('a', x.n, 'a')]), move: { kind: 'draw' }, showSym: true }]),
    line('picture', [F(y.n, y.d)], [{ say: `And ${nameY}: the same bar cut into ${y.d}, with ${y.n} coloured.`, picture: bar(y.d, [run('b', y.n, 'b')]), move: { kind: 'draw' }, showSym: true }]),
    line('picture', [F(yn, L)], [
      { say: `Make the pieces the same size. Cut every ${onePiece} into ${k}.`, ask: ask1, picture: bar(L, [run('b', yn, 'b')]), move: { kind: 'cut', from: 1, by: k } },
      { say: `${cap(nameY)} is ${nameY2}.`, showSym: true, showNote: true },
    ], { note: { top: `${y.n} × ${k}`, bottom: `${y.d} × ${k}` } }),
    line('picture', [F(s, L)], [
      { say: `${cap(nameX)} comes straight down.`, picture: bar(L, [run('a', x.n, 'a')]), move: { kind: 'down', from: 0 } },
      { say: `Take away ${yn} pieces: ${nameY2}.`, picture: bar(L, [run('a', s, 'a'), run('t', yn, 'taken')]), move: { kind: 'take', count: yn }, glow: [[3, 't']] },
      { say: `${x.n} pieces take away ${yn} leaves ${pieces(s)}: ${nameS}.`, picture: bar(L, [run('a', s, 'a')]), move: { kind: 'drop' }, showSym: true, showNote: true },
    ], { note: { top: `${x.n} − ${yn}`, bottom: String(L) } }),
  ];
  if (finish.kind === 'simplify') {
    const simple = simplifyLine(id, 3, s, L, finish.g);
    if (!simple) return null;
    lines.push(simple);
  }
  const keyName = valueName(keyed);
  if (!keyName) return null;
  lines.push(line('answer', [F(x.n, x.d), O('−'), F(y.n, y.d), O('='), keyed], [{ say: `So ${nameX} take away ${nameY} is ${keyName}.`, showSym: true, ring: true }], { ringAt: { token: 4 } }));
  if (finish.kind === 'simplify') {
    const kf = keyed as Extract<SymToken, { kind: 'frac' }>;
    lines.push(line('check', [F(kf.n, kf.d), O('='), F(s, L)], [{
      say: `Check: does ${fracName(kf.n, kf.d)} reach as far as ${nameS}? Exactly as far.`,
      showSym: true, lineUp: { rows: [3, 4], claim: 'same' }, tick: true,
    }]));
  } else {
    lines.push(line('check', [F(s, L), O('+'), F(yn, L), O('='), F(x.n, x.d)], [{ say: `Check: put the ${yn} pieces back, and we have ${nameX} again.`, showSym: true, tick: true }]));
  }
  return lines;
}

// ── Add or subtract, both bottoms cut to a common one (Grade 4: "1/3 + 1/4") ──

/**
 * Two fractions with different bottoms, added or taken away: both bars are cut into the
 * smallest pieces both bottoms go into (each cut, or straight down when already in them),
 * then gathered (add) or taken away (subtract). Only when those pieces fit the wall.
 */
function buildUnlike(id: string, q: Extract<FracQuestion, { shape: 'add' | 'subtract' }>, keyed: SymToken): FracLine[] | null {
  const { x, y } = q;
  const add = q.shape === 'add';
  if (x.d === y.d || x.n < 1 || y.n < 1 || x.n > x.d || y.n > y.d) return null;
  const L = lcm(x.d, y.d);
  if (L > MAX_PARTS) return null;
  const kx = L / x.d;
  const ky = L / y.d;
  const vx = x.n * kx;
  const vy = y.n * ky;
  const s = add ? vx + vy : vx - vy;
  if (s <= 0 || s >= 2 * L) return null;
  const finish = finishOf(s, L, keyed);
  if (!finish || finish.kind === 'whole') return null;
  const nameX = fracName(x.n, x.d);
  const nameY = fracName(y.n, y.d);
  const nameX2 = fracName(vx, L);
  const nameY2 = fracName(vy, L);
  const nameS = fracName(s, L);
  const small = piecesName(L);
  const px = piecesName(x.d);
  const py = piecesName(y.d);
  if (!nameX || !nameY || !nameX2 || !nameY2 || !nameS || !small || !px || !py) return null;

  const ask1 = choose(id + ':fair', 'No, the pieces are different sizes', [add ? 'Yes, add the tops and the bottoms' : 'Yes, take away the tops and the bottoms'], {
    prompt: add ? `Can we add ${nameX} and ${nameY} straight away?` : `Can we take ${nameY} from ${nameX} straight away?`,
    ifNot: `${cap(px)} and ${py} are different sizes. We can only ${add ? 'add' : 'take away'} pieces of the same size, so first we cut them into ${small}.`,
  }, true);
  const ask2 = add
    ? chooseNumbers(id + ':count', s, [s + 1, Math.abs(vx - vy), x.n + y.n], {
      prompt: `How many ${small} is that altogether?`,
      ifNot: `Count them: ${vx} pieces and ${vy} more make ${s}.`,
    })
    : chooseNumbers(id + ':left', s, [vx + vy, s + 1, x.n - y.n], {
      prompt: `We take away ${vy} ${small}. How many will be left?`,
      ifNot: `We start with ${vx} pieces and take ${vy} away. ${vx} take away ${vy} is ${s}.`,
    });
  if (!ask1 || !ask2) return null;

  /** The row that brings one fraction to L pieces: cut, or straight down. */
  const convert = (src: number, f: { n: number; d: number }, k: number, v: number, name: string, name2: string, ink: Run['ink'], first: boolean): FracLine | null => {
    const one = pieceName(f.d);
    if (!one) return null;
    if (k === 1) {
      return line('picture', [F(v, L)], [{
        say: `${cap(name)} is already in ${small}, so it comes straight down.`,
        picture: bar(L, [run(ink, v, ink)]), move: { kind: 'down', from: src }, showSym: true, ...(first ? { ask: ask1 } : {}),
      }]);
    }
    const lead = first ? `Let's make every piece one ${pieceName(L)}. ` : '';
    return line('picture', [F(v, L)], [
      { say: `${lead}Cut every ${one} into ${k}.`, picture: bar(L, [run(ink, v, ink)]), move: { kind: 'cut', from: src, by: k }, ...(first ? { ask: ask1 } : {}) },
      { say: `${cap(name)} is ${name2}.`, showSym: true, showNote: true },
    ], { note: { top: `${f.n} × ${k}`, bottom: `${f.d} × ${k}` } });
  };

  const lines: FracLine[] = [
    line('picture', [F(x.n, x.d)], [{ say: `${cap(nameX)}: a bar cut into ${x.d} equal pieces, with ${x.n} coloured.`, picture: bar(x.d, [run('a', x.n, 'a')]), move: { kind: 'draw' }, showSym: true }]),
    line('picture', [F(y.n, y.d)], [{ say: `And ${nameY}: a bar just as long, cut into ${y.d}, with ${y.n} coloured.`, picture: bar(y.d, [run('b', y.n, 'b')]), move: { kind: 'draw' }, showSym: true }]),
  ];
  const rowX = convert(0, x, kx, vx, nameX, nameX2, 'a', true);
  const rowY = convert(1, y, ky, vy, nameY, nameY2, 'b', false);
  if (!rowX || !rowY) return null;
  lines.push(rowX, rowY);

  if (add) {
    const spill = s > L ? ' They fill the bar and spill into a second one.' : '';
    const sayS = s > L
      ? `${vx} pieces and ${vy} pieces make ${s} pieces: ${nameS}. That is ${mixedName(s, L) ?? nameS}.`
      : s === L ? `${vx} pieces and ${vy} pieces make ${s} pieces: ${nameS}, the whole bar.` : `${vx} pieces and ${vy} pieces make ${s} pieces: ${nameS}.`;
    lines.push(line('picture', [F(s, L)], [
      { say: `Now the pieces match. ${cap(nameX2)} comes down first.`, picture: bar(L, [run('a', vx, 'a')]), move: { kind: 'gather', from: [{ line: 2, run: 'a' }] }, glow: [[2, 'a']] },
      { say: `Then ${nameY2} joins it.${spill}`, picture: bar(L, [run('a', vx, 'a'), run('b', vy, 'b')]), move: { kind: 'gather', from: [{ line: 3, run: 'b' }] }, glow: [[3, 'b']] },
      { say: sayS, ask: ask2, showSym: true, showNote: true },
    ], { note: { top: `${vx} + ${vy}`, bottom: String(L) } }));
  } else {
    lines.push(line('picture', [F(s, L)], [
      { say: `Now the pieces match. ${cap(nameX2)} comes straight down.`, ask: ask2, picture: bar(L, [run('a', vx, 'a')]), move: { kind: 'down', from: 2 } },
      { say: `Take away ${vy === 1 ? 'one piece' : vy + ' pieces'}: ${nameY2}.`, picture: bar(L, [run('a', s, 'a'), run('t', vy, 'taken')]), move: { kind: 'take', count: vy }, glow: [[4, 't']] },
      { say: `${vx} pieces take away ${vy} leaves ${pieces(s)}: ${nameS}.`, picture: bar(L, [run('a', s, 'a')]), move: { kind: 'drop' }, showSym: true, showNote: true },
    ], { note: { top: `${vx} − ${vy}`, bottom: String(L) } }));
  }
  const sumRow = 4;
  if (finish.kind === 'simplify') {
    const simple = simplifyLine(id, sumRow, s, L, finish.g);
    if (!simple) return null;
    // simplifyLine brings its own turn: keep to two in all.
    const turns = lines.reduce((t, l) => t + l.frames.filter((f) => f.ask).length, 0) + simple.frames.filter((f) => f.ask).length;
    if (turns > 2) simple.frames.forEach((f) => { delete f.ask; });
    lines.push(simple);
  }
  const keyName = valueName(keyed);
  if (!keyName) return null;
  const op = add ? O('+') : O('−');
  lines.push(line('answer', [F(x.n, x.d), op, F(y.n, y.d), O('='), keyed], [{
    say: add ? `So ${nameX} and ${nameY} make ${keyName}.` : `So ${nameX} take away ${nameY} is ${keyName}.`,
    showSym: true, ring: true,
  }], { ringAt: { token: 4 } }));
  if (finish.kind === 'simplify') {
    const k = keyed as Extract<SymToken, { kind: 'frac' }>;
    lines.push(line('check', [F(k.n, k.d), O('='), F(s, L)], [{
      say: `Check: does ${fracName(k.n, k.d)} reach as far as ${nameS}? Exactly as far.`,
      showSym: true, lineUp: { rows: [sumRow, sumRow + 1], claim: 'same' }, tick: true,
    }]));
  } else {
    lines.push(add
      ? line('check', [F(s, L), O('−'), F(y.n, y.d), O('='), F(x.n, x.d)], [{
        say: `Check: take ${nameY} away again, and ${nameX} is left, where we started.`, showSym: true, tick: true,
      }])
      : line('check', [F(s, L), O('+'), F(y.n, y.d), O('='), F(x.n, x.d)], [{
        say: `Check: put ${nameY} back, and we have ${nameX} again.`, showSym: true, tick: true,
      }]));
  }
  return lines;
}

// ── Compare ──────────────────────────────────────────────────────────────────

export function lcm(a: number, b: number): number {
  return (a / gcd(a, b)) * b;
}

function buildCompare(id: string, q: Extract<FracQuestion, { shape: 'compare' }>, keyed: SymToken): FracLine[] | null {
  const { x, y } = q;
  if (x.d === y.d) return null;
  const L = lcm(x.d, y.d);
  if (L > MAX_PARTS) return null;
  const kx = L / x.d;
  const ky = L / y.d;
  const vx = x.n * kx;
  const vy = y.n * ky;
  if (vx === vy || x.n > x.d || y.n > y.d) return null;
  const xBig = vx > vy;
  const G = xBig ? x : y;
  // The key is the greater fraction, exactly as written.
  if (keyed.kind !== 'frac' || keyed.n !== G.n || keyed.d !== G.d) return null;
  const nameX = fracName(x.n, x.d);
  const nameY = fracName(y.n, y.d);
  const nameX2 = fracName(vx, L);
  const nameY2 = fracName(vy, L);
  const small = piecesName(L);
  if (!nameX || !nameY || !nameX2 || !nameY2 || !small) return null;
  const px = piecesName(x.d);
  const py = piecesName(y.d);
  if (!px || !py) return null;

  const lines: FracLine[] = [
    line('picture', [F(x.n, x.d)], [{ say: `${cap(nameX)}: a bar cut into ${x.d} equal pieces, with ${x.n} coloured.`, picture: bar(x.d, [run('a', x.n, 'a')]), move: { kind: 'draw' }, showSym: true }]),
    line('picture', [F(y.n, y.d)], [{ say: `And ${nameY}: a bar just as long, cut into ${y.d}, with ${y.n} coloured.`, picture: bar(y.d, [run('b', y.n, 'b')]), move: { kind: 'draw' }, showSym: true }]),
  ];
  const ask1 = choose(id + ':fair', 'No, the pieces are different sizes', [x.n === y.n ? 'Yes, the same number of pieces' : 'Yes, the bigger top always wins'], {
    prompt: x.n === y.n ? `Both have ${x.n} coloured. Is that the same amount?` : `Is it fair to compare the tops, ${x.n} and ${y.n}, straight away?`,
    ifNot: `${cap(px)} and ${py} are different sizes, so counting pieces is not fair yet. First we make the pieces the same size.`,
  }, true);
  if (!ask1) return null;

  /** The row that brings one fraction to L pieces: cut, or straight down. */
  const convert = (src: number, f: { n: number; d: number }, k: number, v: number, name: string, name2: string, ink: Run['ink'], first: boolean): FracLine | null => {
    const one = pieceName(f.d);
    if (!one) return null;
    if (k === 1) {
      return line('picture', [F(v, L)], [{
        say: first ? `${cap(name)} is already in ${small}, so it comes straight down.` : `${cap(name)} comes straight down.`,
        picture: bar(L, [run(ink, v, ink)]), move: { kind: 'down', from: src }, showSym: true, ...(first ? { ask: ask1 } : {}),
      }]);
    }
    const lead = first ? `Let's make every piece one ${pieceName(L)}. ` : '';
    return line('picture', [F(v, L)], [
      { say: `${lead}Cut every ${one} into ${k}.`, picture: bar(L, [run(ink, v, ink)]), move: { kind: 'cut', from: src, by: k }, ...(first ? { ask: ask1 } : {}) },
      { say: `${cap(name)} is ${name2}.`, showSym: true, showNote: true },
    ], { note: { top: `${f.n} × ${k}`, bottom: `${f.d} × ${k}` } });
  };
  const rowX = convert(0, x, kx, vx, nameX, nameX2, 'a', true);
  const rowY = convert(1, y, ky, vy, nameY, nameY2, 'b', false);
  if (!rowX || !rowY) return null;
  lines.push(rowX, rowY);

  const [gv, lv, gRow, lRow] = xBig ? [vx, vy, 2, 3] : [vy, vx, 3, 2];
  const ask2 = choose(id + ':which', `${gv}/${L}`, [`${lv}/${L}`, 'They are equal'], {
    prompt: `Now the pieces match. Which is greater, ${nameX2} or ${nameY2}?`,
    ifNot: `The pieces are the same size now, so just count them. ${gv} pieces is more than ${lv} pieces.`,
  });
  if (!ask2) return null;
  lines.push(line('statement', [F(gv, L), O('>'), F(lv, L)], [{
    say: `Line them up. ${gv} pieces reach further than ${lv}.`, ask: ask2, showSym: true, lineUp: { rows: [gRow, lRow], claim: 'greater' },
  }]));
  const Ls = xBig ? y : x;
  const nameG = xBig ? nameX : nameY;
  const nameL = xBig ? nameY : nameX;
  lines.push(line('answer', [F(G.n, G.d), O('>'), F(Ls.n, Ls.d)], [{ say: `So ${nameG} is greater than ${nameL}.`, showSym: true, ring: true }], { ringAt: { token: 0 } }));
  // Check with a fraction that was cut: it reaches exactly as far as before.
  const gCut = (xBig ? kx : ky) > 1;
  const useX = xBig ? gCut : !gCut;
  const [orig, conv, origRow, convRow, nameO, nameC] = useX
    ? [x, F(vx, L), 0, 2, nameX, nameX2]
    : [y, F(vy, L), 1, 3, nameY, nameY2];
  lines.push(line('check', [F(orig.n, orig.d), O('='), conv], [{
    say: `Check: ${nameO} reaches exactly as far as ${nameC}.`, showSym: true, lineUp: { rows: [origRow, convRow], claim: 'same' }, tick: true,
  }]));
  return lines;
}

// ── Equivalent fraction, missing top ─────────────────────────────────────────

function buildEquivalent(id: string, q: Extract<FracQuestion, { shape: 'equivalent' }>, keyed: SymToken): FracLine[] | null {
  const { x, d } = q;
  if (d % x.d !== 0 || d > MAX_PARTS || x.n >= x.d) return null;
  const k = d / x.d;
  if (k < 2) return null;
  const top = x.n * k;
  if (keyed.kind !== 'num' || keyed.v !== top) return null;
  const nameX = fracName(x.n, x.d);
  const nameT = fracName(top, d);
  const one = pieceName(x.d);
  const many = piecesName(d);
  if (!nameX || !nameT || !one || !many) return null;
  const ask1 = chooseNumbers(id + ':times', k, [d - x.d, k + 1, d], {
    prompt: `We want ${many}. ${x.d} times what makes ${d}?`,
    ifNot: `${x.d} times ${k} is ${d}, so every piece is cut into ${k}.`,
  });
  const ask2 = chooseNumbers(id + ':top', top, [x.n, x.n + k], {
    prompt: `Every coloured piece became ${k} pieces. So how many pieces are coloured now?`,
    ifNot: `Each of the ${x.n} coloured pieces is now ${k} smaller pieces, and ${x.n} times ${k} is ${top}.`,
  });
  if (!ask1 || !ask2) return null;
  const stays = ask2.choices.indexOf(String(x.n));
  if (stays >= 0) ask2.breaks = { [stays]: { against: 0, picture: bar(d, [run('g', x.n, 'a')]), sym: [F(x.n, d)], claim: 'shorter' } };
  return [
    line('picture', [F(x.n, x.d)], [{ say: `${cap(nameX)}: a bar cut into ${x.d} equal pieces, with ${x.n} coloured.`, picture: bar(x.d, [run('a', x.n, 'a')]), move: { kind: 'draw' }, showSym: true }]),
    line('picture', [F(top, d)], [
      { say: `Cut every ${one} into ${k} pieces.`, ask: ask1, picture: bar(d, [run('a', top, 'a')]), move: { kind: 'cut', from: 0, by: k } },
      { say: `${x.n === 1 ? 'One piece' : x.n + ' pieces'} became ${top} pieces: ${nameT}.`, ask: ask2, showSym: true, showNote: true, glow: [[1, 'a']] },
    ], { note: { top: `${x.n} × ${k}`, bottom: `${x.d} × ${k}` } }),
    line('answer', [F(x.n, x.d), O('='), F(top, d)], [{ say: `So ${nameX} is the same as ${nameT}. The missing number is ${top}.`, showSym: true, ring: true }], { ringAt: { token: 2, top: true } }),
    line('check', [F(top, d), O('='), F(x.n, x.d)], [{ say: `Check: ${nameT} reaches exactly as far as ${nameX}.`, showSym: true, lineUp: { rows: [0, 1], claim: 'same' }, tick: true }]),
  ];
}

// ── A fraction of an amount, and "how many are left?" ────────────────────────

function buildOf(id: string, q: Extract<FracQuestion, { shape: 'ofAmount' | 'setLeft' }>, keyed: SymToken): FracLine[] | null {
  const { x, total } = q;
  const b = x.d;
  const a = x.n;
  if (a < 1 || a >= b || b < 2 || b > MAX_GROUPS || total % b !== 0) return null;
  const per = total / b;
  const part = a * per;
  const left = total - part;
  const setLeft = q.shape === 'setLeft';
  const answer = setLeft ? left : part;
  if (keyed.kind !== 'num' || keyed.v !== answer) return null;
  const name = fracName(a, b);
  if (!name) return null;
  const item = setLeft ? q.item : '';
  // What a fraction of an amount counts, when the question names it ("3/5 of 25 sweets").
  const named = q.shape === 'ofAmount' && q.item ? q.item : '';
  const counters = total <= MAX_COUNTERS;
  const brace = setLeft ? `${total} ${item}` : named ? `${total} ${named}` : counters ? `${total} counters` : String(total);
  const who = setLeft ? q.who : '';

  const lines: FracLine[] = [];
  lines.push(line('picture', [N(total)], [{
    say: setLeft
      ? `${who} has ${total} ${item}. Here they are, in one long bar.`
      : named ? `Here are ${total} ${named}, in one long bar.`
        : counters ? `Here are ${total} counters, in one long bar.` : `Here is ${total}, as one long bar.`,
    picture: groupsPic(total, 1, [], 'all', brace), move: { kind: 'draw' }, showSym: true,
  }]));

  const others = [`Multiply ${total} by ${b}`, a > 1 ? `Divide ${total} by ${a}` : `Take ${b} away from ${total}`];
  const ask1 = choose(id + ':first', `Divide ${total} by ${b}`, others, {
    prompt: setLeft ? `${who} gives away ${name}. What do we do to the ${total} first?` : `What do we do to the ${total} first?`,
    ifNot: `The bottom number, ${b}, tells us how many equal groups to make. Sharing into ${b} equal groups means dividing by ${b}.`,
  });
  if (!ask1) return null;
  const holds = setLeft ? `${per} ${item}` : named && per > 1 ? `${per} ${named}` : String(per);
  lines.push(line('picture', [N(per)], [
    { say: `The bottom number, ${b}, means ${b} equal groups. Share the bar into ${b} groups.`, ask: ask1, picture: groupsPic(total, b, [], 'group'), move: { kind: 'group', from: 0, groups: b } },
    { say: `${total} divided by ${b} is ${per}. Each group holds ${holds}.`, showSym: true, showNote: true },
  ], { note: { top: `${total} ÷ ${b}` } }));

  const groupsSaid = a === 1 ? 'one group' : `${a} groups`;
  if (!setLeft) {
    const ask2 = chooseNumbers(id + ':take', part, [per, part + per, total - part], {
      prompt: `The top number is ${a}. So what is ${name} of ${total}?`,
      ifNot: `One group is ${per}, and the top number says take ${a} of them. So we need ${a} times ${per}.`,
    });
    if (!ask2) return null;
    lines.push(line('picture', [N(part)], [
      { say: `Take ${a === 1 ? 'one of the groups' : a + ' of the groups'}.`, ask: ask2, picture: groupsPic(total, b, [run('a', a, 'a')], 'shaded'), move: { kind: 'pick', from: 1 }, glow: [[2, 'a']] },
      { say: a === 1 ? `One group is ${per}.` : `${a} groups of ${per} make ${part}.`, showSym: true, ...(a > 1 ? { showNote: true } : {}) },
    ], a > 1 ? { note: { top: `${a} × ${per}` } } : {}));
    lines.push(line('answer', [F(a, b), O('of'), N(total), O('='), N(part)], [{ say: `So ${name} of ${total} is ${part}.`, showSym: true, ring: true }], { ringAt: { token: 4 } }));
    lines.push(line('check', [N(b), O('×'), N(per), O('='), N(total)], [{ say: `Check: ${b} groups of ${per} make ${total} again.`, showSym: true, tick: true }]));
    return lines;
  }

  lines.push(line('picture', [N(part)], [
    { say: `${who} gives away ${groupsSaid}.`, picture: groupsPic(total, b, [run('t', a, 'taken')], 'taken'), move: { kind: 'pick', from: 1 }, glow: [[2, 't']] },
    { say: a === 1 ? `That is ${per} ${item}.` : `${a} groups of ${per} is ${part} ${item}.`, showSym: true, ...(a > 1 ? { showNote: true } : {}) },
  ], a > 1 ? { note: { top: `${a} × ${per}` } } : {}));
  const ask2 = chooseNumbers(id + ':left', left, [part, total + part], {
    prompt: `So how many ${item} are left?`,
    ifNot: `${who} started with ${total} and gave away ${part}, so what is left is ${total} take away ${part}.`,
  });
  if (!ask2) return null;
  const rest = b - a;
  lines.push(line('picture', [N(left)], [
    { say: `The other ${rest === 1 ? 'group stays' : rest + ' groups stay'} with ${who}.`, ask: ask2, picture: groupsPic(total, b, [run('t', a, 'taken'), run('a', rest, 'a')], 'shaded'), move: { kind: 'pick', from: 2 }, glow: [[3, 'a']] },
    { say: `${total} take away ${part} leaves ${left}.`, showSym: true, showNote: true },
  ], { note: { top: `${total} − ${part}` } }));
  lines.push(line('answer', [N(total), O('−'), N(part), O('='), N(left)], [{ say: `So ${who} has ${left} ${item} left.`, showSym: true, ring: true }], { ringAt: { token: 4 } }));
  lines.push(line('check', [N(part), O('+'), N(left), O('='), N(total)], [{ say: `Check: ${part} given away and ${left} left make ${total} again.`, showSym: true, tick: true }]));
  return lines;
}

// ── The scene ────────────────────────────────────────────────────────────────

export interface FracSceneInput {
  id: string;
  /** The lesson's given line, shown as the scene's title. */
  title: string;
  question: FracQuestion;
  /** The correct option's text. */
  keyed: string;
}

/** The fraction-wall scene for a parsed question, or null when it cannot be taught truthfully. */
export function buildFractionsScene(input: FracSceneInput): FractionsScene | null {
  const keyed = parseKeyedOrMixed(input.keyed);
  if (!keyed) return null;
  const q = input.question;
  let lines: FracLine[] | null = null;
  try {
    switch (q.shape) {
      case 'add':
        lines = q.x.d === q.y.d ? buildLike(input.id, q, keyed) : buildUnlike(input.id, q, keyed);
        break;
      case 'subtract':
        lines = q.x.d === q.y.d ? buildLike(input.id, q, keyed) : buildUnlikeSubtract(input.id, q, keyed) ?? buildUnlike(input.id, q, keyed);
        break;
      case 'compare':
        lines = buildCompare(input.id, q, keyed);
        break;
      case 'equivalent':
        lines = buildEquivalent(input.id, q, keyed);
        break;
      case 'ofAmount':
      case 'setLeft':
        lines = buildOf(input.id, q, keyed);
        break;
    }
  } catch {
    // Exact arithmetic refuses numbers too large to be safe: no scene, the ordinary lesson plays.
    return null;
  }
  if (!lines) return null;
  const value = keyed.kind === 'frac' ? { n: keyed.n, d: keyed.d } : keyed.kind === 'num' ? { n: keyed.v, d: 1 } : null;
  if (!value) return null;
  return {
    board: 'fractions',
    id: 'fractions-' + input.id,
    title: input.title,
    question: q,
    answer: { keyed: input.keyed.replace(/\s+/g, ' ').trim(), value },
    lines,
  };
}
