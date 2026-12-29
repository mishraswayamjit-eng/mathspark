/**
 * Living Maths generator 1: a linear equation in one unknown, solved the way a
 * teacher writes it down the page.
 *
 *   open brackets        4(3x − 5)  →  12x − 20       (the 4 follows into each term)
 *                        x + (x + 5) →  x + x + 5     (nothing in front: the brackets go)
 *   collect like terms   12x − 2x   →  10x
 *   swap sides           when the right side has more of the unknown
 *   move the unknown     − 3x on both sides
 *   move the numbers     + 34 on both sides
 *   divide               both sides by 7
 *   square               "√x + 10 = 22": get √x alone, then square both sides (√x = 12 → x = 144)
 *   ring the answer, then check it: put the answer back into the first line
 *   finish               when the question asks for more ("4x + 1"), work that out
 *
 * Everything is worked out here, in exact fractions: no model is called, ever.
 * Narration comes from fixed sentence templates. When an equation does not fit
 * (two unknowns, x times x, a minus before a bracket, an answer that is not a
 * tidy decimal, a line too long for a phone, a square root of anything but the
 * unknown on its own), `buildLinearScene`
 * returns null and the question keeps its ordinary lesson.
 *
 * Every scene it makes is checked by src/lib/__tests__/livingGenerate.test.ts
 * against the same rules as the hand-made scenes. Nothing here grades a child
 * or touches XP or mastery.
 */

import { solveLinear, tokensToText } from '../equation';
import type { FlowAsk, FlowLine, FlowScene, Frame, Ink, Note } from '../flow';
import type { Token } from '../types';
import * as R from './rational';
import type { Q } from './rational';

/** The longest line (as text) a phone shows at a readable size. */
export const MAX_LINE_CHARS = 38;

interface Term {
  kind: 'term';
  id: string;
  coef: Q;
  x: boolean;
}

interface Group {
  kind: 'group';
  /** The id of the number in front of the bracket (the bracket's own id when `bare`). */
  id: string;
  open: string;
  close: string;
  mult: Q;
  /** No number in front, "x + (x + 5)": the brackets just go. `mult` is 1. */
  bare: boolean;
  terms: Term[];
}

type Item = Term | Group;

class Refuse extends Error {}

function refuse(why: string): never {
  throw new Refuse(why);
}

// ── Reading the equation ─────────────────────────────────────────────────────

type Lex = { t: 'num'; s: string } | { t: 'var'; s: string } | { t: 'op'; s: string };

function lexSide(src: string): Lex[] {
  const out: Lex[] = [];
  let i = 0;
  while (i < src.length) {
    const ch = src.charAt(i);
    if (ch === ' ') { i++; continue; }
    if (/[0-9]/.test(ch)) {
      let j = i;
      while (j < src.length && /[0-9.]/.test(src.charAt(j))) j++;
      out.push({ t: 'num', s: src.slice(i, j) });
      i = j;
      continue;
    }
    if (/[a-zA-Z]/.test(ch)) { out.push({ t: 'var', s: ch }); i++; continue; }
    if (ch === '−' || ch === '-') { out.push({ t: 'op', s: '−' }); i++; continue; }
    if (ch === '+' || ch === '(' || ch === ')') { out.push({ t: 'op', s: ch }); i++; continue; }
    refuse('character ' + ch);
  }
  return out;
}

interface Reader {
  next: () => Lex | undefined;
  peek: () => Lex | undefined;
}

function reader(toks: Lex[]): Reader {
  let pos = 0;
  return { next: () => toks[pos++], peek: () => toks[pos] };
}

/** A term like "3x", "x", "25", with the sign already read. */
function readTerm(r: Reader, negative: boolean, letter: { v: string }, newId: () => string): Term {
  const tok = r.next();
  if (!tok) refuse('missing term');
  let coef: Q;
  let x = false;
  if (tok.t === 'num') {
    coef = R.parseDecimal(tok.s);
    const after = r.peek();
    if (after && after.t === 'var') {
      r.next();
      if (letter.v && letter.v !== after.s) refuse('two letters');
      letter.v = after.s;
      x = true;
    }
  } else if (tok.t === 'var') {
    if (letter.v && letter.v !== tok.s) refuse('two letters');
    letter.v = tok.s;
    coef = R.ONE;
    x = true;
  } else {
    refuse('unexpected ' + tok.s);
  }
  if (R.isZero(coef)) refuse('zero term');
  return { kind: 'term', id: newId(), coef: negative ? R.neg(coef) : coef, x };
}

function readSign(r: Reader, required: boolean): boolean {
  const tok = r.peek();
  if (tok && tok.t === 'op' && (tok.s === '+' || tok.s === '−')) {
    r.next();
    return tok.s === '−';
  }
  if (required) refuse('missing sign');
  return false;
}

function readSide(src: string, letter: { v: string }, newId: () => string): Item[] {
  // A side that is just 0: "3x − 4(x + 6) = 0".
  if (src.trim() === '0') return [{ kind: 'term', id: newId(), coef: R.ZERO, x: false }];
  const r = reader(lexSide(src));
  const items: Item[] = [];
  let first = true;
  while (r.peek()) {
    const negative = readSign(r, !first);
    first = false;
    const tok = r.peek();
    if (tok && tok.t === 'op' && tok.s === '(') {
      // A bracket with nothing in front: "x + (x + 5)". After a minus every sign
      // inside would turn over, which this generator does not teach.
      if (negative) refuse('minus before a bracket');
      r.next();
      const open = newId();
      items.push(readGroup(r, { kind: 'group', id: open, open, close: '', mult: R.ONE, bare: true, terms: [] }, letter, newId));
      continue;
    }
    if (tok && tok.t === 'num') {
      const t = r.next() as Lex;
      const n2 = r.peek();
      if (n2 && n2.t === 'op' && n2.s === '(') {
        // A number straight before a bracket multiplies it: 4(3x − 5).
        r.next();
        const mult = R.parseDecimal(t.s);
        if (R.isZero(mult)) refuse('zero multiplier');
        const g: Group = { kind: 'group', id: newId(), open: newId(), close: '', mult: negative ? R.neg(mult) : mult, bare: false, terms: [] };
        items.push(readGroup(r, g, letter, newId));
        continue;
      }
      items.push(termFromNumber(t, r, negative, letter, newId));
      continue;
    }
    items.push(readTerm(r, negative, letter, newId));
    const p = r.peek();
    if (p && p.t !== 'op') refuse('two terms side by side');
    if (p && p.t === 'op' && p.s === '(') refuse('bracket after a term');
  }
  if (items.length === 0) refuse('empty side');
  return items;
}

/** The terms of a bracket whose "(" has been read, up to and including ")". */
function readGroup(r: Reader, g: Group, letter: { v: string }, newId: () => string): Group {
  let innerFirst = true;
  for (;;) {
    const p = r.peek();
    if (!p) refuse('unclosed bracket');
    if (p.t === 'op' && p.s === ')') { r.next(); break; }
    const neg2 = readSign(r, !innerFirst);
    innerFirst = false;
    g.terms.push(readTerm(r, neg2, letter, newId));
  }
  if (g.terms.length < 2) refuse('bracket with one term');
  g.close = newId();
  const p = r.peek();
  if (p && !(p.t === 'op' && (p.s === '+' || p.s === '−'))) refuse('something after a bracket');
  return g;
}

function termFromNumber(t: Lex, r: Reader, negative: boolean, letter: { v: string }, newId: () => string): Term {
  let coef = R.parseDecimal(t.s);
  let x = false;
  const after = r.peek();
  if (after && after.t === 'var') {
    r.next();
    if (letter.v && letter.v !== after.s) refuse('two letters');
    letter.v = after.s;
    x = true;
  }
  if (R.isZero(coef)) refuse('zero term');
  const p = r.peek();
  if (p && p.t !== 'op') refuse('two terms side by side');
  if (p && p.t === 'op' && p.s === '(') refuse('bracket after a term');
  coef = negative ? R.neg(coef) : coef;
  return { kind: 'term', id: newId(), coef, x };
}

// ── Writing it out ───────────────────────────────────────────────────────────

function num(a: Q): string {
  const s = R.decimalText(a, 3);
  if (s === null) refuse('not a tidy decimal');
  return s;
}

/** The term without its sign: "3x", "x", "25". */
function body(coef: Q, x: boolean, letter: string): string {
  const a = R.abs(coef);
  if (x) return R.isOne(a) ? letter : num(a) + letter;
  return num(a);
}

/** The term with its sign as a working note writes it: "−2x", "25". */
function signed(coef: Q, x: boolean, letter: string): string {
  return (R.sign(coef) < 0 ? '−' : '') + body(coef, x, letter);
}

/** A number for a working note: "16", "(−5)". */
function inBrackets(a: Q): string {
  return R.sign(a) < 0 ? '(−' + num(a) + ')' : num(a);
}

/** Terms joined the way they are written: "12x − 2x", "−20 − 14", "64 − 28". */
function joined(parts: Array<{ coef: Q; x: boolean }>, letter: string): string {
  return parts
    .map((p, i) => (i === 0 ? signed(p.coef, p.x, letter) : (R.sign(p.coef) < 0 ? ' − ' : ' + ') + body(p.coef, p.x, letter)))
    .join('');
}

// Spoken forms: words a voice can say, no symbols.

function sayNum(a: Q): string {
  return (R.sign(a) < 0 ? 'minus ' : '') + num(a);
}

function sayTerm(coef: Q, x: boolean, letter: string): string {
  const a = R.abs(coef);
  const core = x ? (R.isOne(a) ? letter : num(a) + ' ' + letter) : num(a);
  return (R.sign(coef) < 0 ? 'minus ' : '') + core;
}

/** "12 x and minus 2 x", "a, b and c". */
function sayList(parts: string[]): string {
  if (parts.length <= 1) return parts.join('');
  return parts.slice(0, -1).join(', ') + ' and ' + parts[parts.length - 1];
}

/** "3 times 7 take away 5". */
function sayWorking(parts: Array<{ text: string; negative: boolean }>): string {
  return parts
    .map((p, i) => (i === 0 ? (p.negative ? 'minus ' : '') + p.text : (p.negative ? ' take away ' : ' plus ') + p.text))
    .join('');
}

function cap(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

function termToken(id: string, coef: Q, x: boolean, letter: string): Token {
  return { kind: 'term', id, sign: R.sign(coef) < 0 ? '−' : '+', body: body(coef, x, letter) };
}

function sideTokens(items: Item[], letter: string): Token[] {
  const out: Token[] = [];
  for (const it of items) {
    if (it.kind === 'term') {
      out.push(termToken(it.id, it.coef, it.x, letter));
    } else {
      if (it.bare) {
        out.push({ kind: 'open', id: it.open, sign: '+' });
      } else {
        out.push(termToken(it.id, it.mult, false, letter));
        out.push({ kind: 'open', id: it.open });
      }
      for (const t of it.terms) out.push(termToken(t.id, t.coef, t.x, letter));
      out.push({ kind: 'close', id: it.close });
    }
  }
  return out;
}

const EQ: Token = { kind: 'equals', id: 'eq' };

function idsOf(items: Item[]): string[] {
  return sideTokens(items, 'x').map((t) => t.id);
}

/** Choices in a stable but varied order, so the one that works is not always first. */
function rotate(ask: FlowAsk, by: number): FlowAsk {
  const n = ask.choices.length;
  const r = ((by % n) + n) % n;
  if (r === 0) return ask;
  const at = (i: number) => (i + r) % n; // old index → new index
  const choices: string[] = new Array(n);
  ask.choices.forEach((c, i) => { choices[at(i)] = c; });
  const lopsided: FlowAsk['lopsided'] = {};
  for (const [k, v] of Object.entries(ask.lopsided ?? {})) lopsided[at(Number(k))] = v;
  return { ...ask, choices, answer: at(ask.answer), lopsided };
}

function hash(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return Math.abs(h);
}

// ── The generator ────────────────────────────────────────────────────────────

export interface LinearSceneInput {
  /** Used for the scene id and to vary the order of choices. */
  id: string;
  /** The equation as written: "9x + 25 = 133", "4(3x − 5) − 2(x + 7) = 3x + 15". */
  equation: string;
  /** What is said as the equation is written. Default: "Here is our equation…". */
  firstSay?: string;
  /**
   * What the question asks for, when it is more than the unknown: "4x + 1". After the
   * check, it is worked out with the answer put in (finish lines).
   */
  target?: string;
}

/** Why the generator will not teach this equation, or null when it will. For coverage reports. */
export function whyNot(input: LinearSceneInput): string | null {
  try {
    build(input);
    return null;
  } catch (e) {
    return e instanceof Error ? e.message : String(e);
  }
}

/** The scene, or null when the equation is not one this generator can teach. */
export function buildLinearScene(input: LinearSceneInput): FlowScene | null {
  try {
    return build(input);
  } catch (e) {
    if (e instanceof Refuse) return null;
    if (e instanceof Error && /Number too large|Division by zero|Not a number/.test(e.message)) return null;
    throw e;
  }
}

type Write = (tokens: Token[], frames: Frame[], kind?: 'check' | 'finish') => void;

/**
 * A square root of the unknown, "√x + 10 = 22": the letter, when the equation has one.
 * The unknown must appear only under the root, once, on its own (no number times it, no
 * bracket), so the steps are: get √x alone, then square both sides. Anything else with a
 * root in it is refused.
 */
function rootOf(equation: string): string | null {
  if (!equation.includes('√')) return null;
  const m = /^[^√]*√\s*([a-zA-Z])(?![a-zA-Z0-9])[^√]*$/.exec(equation);
  if (!m) refuse('root: not one square root of the unknown');
  const letter = m[1];
  if (equation.split(letter).length !== 2) refuse('root: the unknown outside its square root');
  if (/[0-9.)]\s*√/.test(equation)) refuse('root: a number times the square root');
  if (/[()]/.test(equation)) refuse('root: brackets');
  return letter;
}

function build(input: LinearSceneInput): FlowScene {
  const rootLetter = rootOf(input.equation);
  // With a root, the generator works with √x as its unknown, then squares at the end.
  const equation = rootLetter ? input.equation.replace(/√\s*/, '') : input.equation;
  const parts = equation.split('=');
  if (parts.length !== 2) refuse('not one equals sign');
  let idN = 0;
  let noteN = 0;
  const newId = () => 'n' + ++idN;
  const newNote = () => 'w' + ++noteN;
  const letterBox = { v: '' };
  let left: Item[] = readSide(parts[0], letterBox, newId);
  let right: Item[] = readSide(parts[1], letterBox, newId);
  const variable = letterBox.v;
  if (!variable) refuse('no unknown');
  /** How the unknown is written on the board ("x", or "√x") and said ("x", or "the square root of x"). */
  const letter = rootLetter ? '√' + variable : variable;
  const spoken = rootLetter ? 'the square root of ' + variable : variable;
  if (rootLetter) {
    const xs = [...left, ...right].filter((it) => it.kind === 'term' && it.x) as Term[];
    if (xs.length !== 1 || !R.isOne(xs[0].coef)) refuse('root: not √x on its own');
    if (input.target !== undefined) refuse('root: a finish after a square root');
  }
  const first = { left, right };
  const seed = hash(input.id);

  const lines: FlowLine[] = [];
  const write: Write = (tokens, frames, kind) => {
    const text = tokensToText(tokens);
    if (text.length > MAX_LINE_CHARS) refuse('line too long');
    lines.push({ ...(kind ? { kind } : {}), text, tokens, frames });
  };
  const push = (l: Item[], r: Item[], frames: Frame[]) => write([...sideTokens(l, letter), EQ, ...sideTokens(r, letter)], frames);

  push(left, right, [{
    say: input.firstSay ?? `Here is our equation. The two sides are equal. Let us find ${variable}.`,
    show: [...idsOf(left), 'eq', ...idsOf(right)],
  }]);

  let askedBothSides = false;

  // 1. Open the brackets ─────────────────────────────────────────────────────
  if ([...left, ...right].some((it) => it.kind === 'group')) {
    const frames: Frame[] = [];
    const straight = [...left, ...right].filter((it): it is Term => it.kind === 'term').map((t) => t.id);
    let eqShown = false;
    if (straight.length > 0) {
      frames.push({ say: 'The parts with no brackets come straight down.', show: [...straight, 'eq'] });
      eqShown = true;
    }
    // Brackets with nothing in front: the brackets are crossed out and what was inside comes down.
    const bare = [...left, ...right].filter((it): it is Group => it.kind === 'group' && it.bare);
    if (bare.length > 0) {
      frames.push({
        say: bare.length === 1
          ? 'No number multiplies the bracket, so we can just take the brackets away. What was inside comes straight down.'
          : 'No number multiplies these brackets, so we can just take the brackets away. What was inside comes straight down.',
        strike: bare.flatMap((g) => [g.open, g.close]),
        show: [...bare.flatMap((g) => g.terms.map((t) => t.id)), ...(eqShown ? [] : ['eq'])],
      });
      eqShown = true;
    }
    let gi = 0;
    const expand = (items: Item[]): Term[] => {
      const out: Term[] = [];
      for (const it of items) {
        if (it.kind === 'term') { out.push(it); continue; }
        if (it.bare) { out.push(...it.terms); continue; }
        const ink: Ink = gi++ % 2 === 0 ? 'a' : 'b';
        frames.push({
          say: `The ${sayNum(it.mult)} multiplies everything in its bracket.`,
          lift: [it.id],
          liftInk: ink,
          arcs: [{ from: it.id, to: it.terms.map((t) => t.id), ink }],
          ...(eqShown ? {} : { show: ['eq'] }),
        });
        eqShown = true;
        for (const t of it.terms) {
          const made: Term = { kind: 'term', id: newId(), coef: R.mul(it.mult, t.coef), x: t.x };
          const note = newNote();
          frames.push({
            say: cap(`${sayNum(it.mult)} times ${sayTerm(t.coef, t.x, letter)} is ${sayTerm(made.coef, made.x, letter)}.`),
            lift: [it.id, t.id],
            liftInk: ink,
            notes: [{
              id: note, place: 'slot', at: made.id, kind: 'value', ink, from: [it.id, t.id],
              text: `${signed(it.mult, false, letter)} × ${R.sign(t.coef) < 0 ? '(' + signed(t.coef, t.x, letter) + ')' : body(t.coef, t.x, letter)}`,
            }],
            show: [made.id],
            from: { [made.id]: ['note:' + note] },
            focus: [made.id],
            focusInk: ink,
          });
          out.push(made);
        }
      }
      return out;
    };
    left = expand(left);
    right = expand(right);
    push(left, right, frames);
  }

  let L = left as Term[];
  let Rt = right as Term[];

  // 2. Put like terms together ───────────────────────────────────────────────
  const needs = (side: Term[]) => side.filter((t) => t.x).length > 1 || side.filter((t) => !t.x).length > 1;
  if (needs(L) || needs(Rt)) {
    const frames: Frame[] = [];
    const opening: Frame = { say: '', show: ['eq'] };
    frames.push(opening);
    const sayParts: string[] = [];
    const collect = (side: Term[], name: string): Term[] => {
      if (!needs(side)) {
        opening.show!.push(...side.map((t) => t.id));
        sayParts.push(`The ${name} side comes down.`);
        return side;
      }
      const out: Term[] = [];
      const kinds: boolean[] = [];
      for (const t of side) if (!kinds.includes(t.x)) kinds.push(t.x);
      for (const isX of kinds) {
        const group = side.filter((t) => t.x === isX);
        if (group.length === 1) {
          opening.show!.push(group[0].id);
          out.push(group[0]);
          continue;
        }
        const total = group.reduce((s, t) => R.add(s, t.coef), R.ZERO);
        const ink: Ink = isX ? 'a' : 'b';
        const list = sayList(group.map((t) => sayTerm(t.coef, t.x, spoken)));
        if (R.isZero(total)) {
          frames.push({ say: cap(`On the ${name}, ${list} make nothing, so they cancel.`), lift: group.map((t) => t.id), liftInk: ink, strike: group.map((t) => t.id) });
          continue;
        }
        const made: Term = { kind: 'term', id: newId(), coef: total, x: isX };
        const note = newNote();
        frames.push({
          say: cap(`On the ${name}, ${list} make ${sayTerm(total, isX, spoken)}.`),
          lift: group.map((t) => t.id),
          liftInk: ink,
          notes: [{ id: note, place: 'slot', at: made.id, kind: 'value', ink, from: group.map((t) => t.id), text: joined(group, letter) }],
          show: [made.id],
          from: { [made.id]: ['note:' + note] },
          focus: [made.id],
          focusInk: ink,
        });
        out.push(made);
      }
      if (out.length === 0) refuse('a side cancels to nothing');
      return out;
    };
    L = collect(L, 'left');
    Rt = collect(Rt, 'right');
    opening.say = sayParts.length > 0
      ? sayParts.join(' ') + ' Now put the like terms together.'
      : 'Now we put the like terms together on each side.';
    push(L, Rt, frames);
  }

  const xCoef = (side: Term[]) => side.filter((t) => t.x).reduce((s, t) => R.add(s, t.coef), R.ZERO);
  const a0 = xCoef(L);
  const c0 = xCoef(Rt);
  if (R.eq(a0, c0)) refuse('no single answer');

  // 3. Keep the unknown on the left, with more of it there ───────────────────
  if (R.cmp(c0, a0) > 0) {
    [L, Rt] = [Rt, L];
    push(L, Rt, [{
      say: R.isZero(a0)
        ? `Let us swap the two sides, so ${rootLetter ? spoken : 'the ' + variable} is on the left. The two sides are still equal.`
        : `Let us swap the two sides, so the side with more ${letter} is on the left. The two sides are still equal.`,
      show: [...L.map((t) => t.id), 'eq', ...Rt.map((t) => t.id)],
    }]);
  }

  const askBoth = (prompt: string, b: string, take: boolean, ifNot: string, lop: string): FlowAsk => rotate({
    prompt,
    choices: take
      ? [`Take ${b} from both sides`, `Take ${b} from the left side only`, `Add ${b} to both sides`]
      : [`Add ${b} to both sides`, `Add ${b} to the left side only`, `Take ${b} from both sides`],
    answer: 0,
    ifNot,
    lopsided: { 1: { side: 'left', text: lop } },
  }, seed);

  // 4. Move the unknown off the right ───────────────────────────────────────
  const rx = Rt.find((t) => t.x);
  if (rx) {
    const take = R.sign(rx.coef) > 0;
    const b = body(rx.coef, true, letter);
    const sb = sayTerm(R.abs(rx.coef), true, letter);
    const op = (take ? '− ' : '+ ') + b;
    const lx = L.find((t) => t.x);
    const sL = newNote();
    const sR = newNote();
    const anchorL = lx ?? L[L.length - 1];
    const ask = askedBothSides ? undefined : askBoth(
      `We want all the ${letter} terms on one side. What should we do?`, b, take,
      take
        ? `To clear the ${sb} on the right, we take ${sb} away. We do it to both sides, so they stay equal.`
        : `To clear the minus ${sb} on the right, we add ${sb}. We do it to both sides, so they stay equal.`,
      op,
    );
    askedBothSides = true;
    const frames: Frame[] = [{
      say: `${take ? 'Take' : 'Add'} ${sb} ${take ? 'from' : 'to'} both sides. What we do to one side, we do to the other.`,
      notes: [
        { id: sL, text: op, place: 'above', at: anchorL.id, kind: 'op', ink: 'op' },
        { id: sR, text: op, place: 'above', at: rx.id, kind: 'op', ink: 'op' },
      ],
      ...(ask ? { ask } : {}),
    }];
    // The right side: the unknown cancels.
    let newRight = Rt.filter((t) => t !== rx);
    const rightFrame: Frame = {
      say: take ? `On the right, ${sb} take away ${sb} is nothing. They cancel.` : `On the right, minus ${sb} and plus ${sb} cancel.`,
      strike: [rx.id, 'note:' + sR],
      show: ['eq', ...newRight.map((t) => t.id)],
    };
    if (newRight.length === 0) {
      const zero: Term = { kind: 'term', id: newId(), coef: R.ZERO, x: false };
      const zn = newNote();
      rightFrame.say += ' That leaves 0.';
      rightFrame.notes = [{ id: zn, text: `${signed(rx.coef, true, letter)} ${op}`, place: 'slot', at: zero.id, kind: 'value', ink: 'b', from: [rx.id, 'note:' + sR] }];
      rightFrame.show!.push(zero.id);
      rightFrame.from = { [zero.id]: ['note:' + zn] };
      newRight = [zero];
    }
    frames.push(rightFrame);
    // The left side: the unknown grows, or arrives.
    const newCoef = R.sub(xCoef(L), rx.coef);
    if (R.sign(newCoef) <= 0) refuse('unknown vanished');
    const made: Term = { kind: 'term', id: newId(), coef: newCoef, x: true };
    const wn = newNote();
    // Everything else on the left comes down; a lone 0 makes way for the unknown.
    const others = L.filter((t) => t !== lx && (lx !== undefined || t.x || !R.isZero(t.coef)));
    frames.push(lx ? {
      say: `On the left, ${sayTerm(lx.coef, true, letter)} ${take ? 'take away' : 'plus'} ${sb} is ${sayTerm(newCoef, true, letter)}.`,
      lift: [lx.id],
      notes: [{ id: wn, text: `${signed(lx.coef, true, letter)} ${op}`, place: 'slot', at: made.id, kind: 'value', ink: 'a', from: [lx.id, 'note:' + sL] }],
      show: [made.id, ...others.map((t) => t.id)],
      from: { [made.id]: ['note:' + wn] },
      focus: [made.id],
    } : {
      say: `On the left, the ${sayTerm(newCoef, true, letter)} joins in.`,
      notes: [{ id: wn, text: body(newCoef, true, letter), place: 'slot', at: made.id, kind: 'value', ink: 'a', from: ['note:' + sL] }],
      show: [made.id, ...others.map((t) => t.id)],
      from: { [made.id]: ['note:' + wn] },
      focus: [made.id],
    });
    // A side that was just 0 is now just the unknown.
    L = lx ? L.map((t) => (t === lx ? made : t)) : [made, ...others];
    Rt = newRight;
    push(L, Rt, frames);
  }

  // 5. Move the numbers off the left ────────────────────────────────────────
  const lk = L.find((t) => !t.x);
  if (lk) {
    if (Rt.length !== 1 || Rt[0].x) refuse('right side is not one number');
    const rk = Rt[0];
    const take = R.sign(lk.coef) > 0;
    const b = num(lk.coef);
    const op = (take ? '− ' : '+ ') + b;
    const lx = L.find((t) => t.x);
    if (!lx) refuse('no unknown on the left');
    const sL = newNote();
    const sR = newNote();
    const ask = askedBothSides ? undefined : askBoth(
      `We want ${sayTerm(lx.coef, true, spoken)} on its own. What should we do?`, b, take,
      take
        ? `To clear the plus ${b}, we take ${b} away. We do it to both sides, so they stay equal.`
        : `To clear the minus ${b}, we add ${b}. We do it to both sides, so they stay equal.`,
      op,
    );
    askedBothSides = true;
    const after = R.sub(rk.coef, lk.coef);
    const made: Term = { kind: 'term', id: newId(), coef: after, x: false };
    const wn = newNote();
    push([lx], [made], [
      {
        say: take ? `Now take ${b} from both sides.` : `Now add ${b} to both sides.`,
        notes: [
          { id: sL, text: op, place: 'above', at: lk.id, kind: 'op', ink: 'op' },
          { id: sR, text: op, place: 'above', at: rk.id, kind: 'op', ink: 'op' },
        ],
        ...(ask ? { ask } : {}),
      },
      {
        say: `On the left, ${take ? 'plus' : 'minus'} ${b} and ${take ? 'minus' : 'plus'} ${b} cancel. ${cap(sayTerm(lx.coef, true, spoken))} comes down.`,
        strike: [lk.id, 'note:' + sL],
        show: [lx.id, 'eq'],
      },
      {
        say: `On the right, ${sayNum(rk.coef)} ${take ? 'take away' : 'plus'} ${b} is ${sayNum(after)}.`,
        lift: [rk.id],
        notes: [{ id: wn, text: `${signed(rk.coef, false, letter)} ${op}`, place: 'slot', at: made.id, kind: 'value', ink: 'a', from: [rk.id, 'note:' + sR] }],
        show: [made.id],
        from: { [made.id]: ['note:' + wn] },
        focus: [made.id],
      },
    ]);
    L = [lx];
    Rt = [made];
  }

  if (L.length !== 1 || !L[0].x || Rt.length !== 1 || Rt[0].x) refuse('not down to ax = b');
  const X = L[0];
  const V = Rt[0];
  /** What the unknown as written comes to: x, or √x when the equation has a square root. */
  const u = R.div(V.coef, X.coef);
  num(u); // refuses an answer that is not a tidy decimal

  // 6. Divide ─────────────────────────────────────────────────────────────────
  let valueId = V.id;
  if (!R.isOne(X.coef)) {
    const a = num(X.coef);
    const sx = sayTerm(X.coef, true, letter);
    const d1 = newNote();
    const d2 = newNote();
    const vx: Term = { kind: 'term', id: newId(), coef: R.ONE, x: true };
    const vv: Term = { kind: 'term', id: newId(), coef: u, x: false };
    valueId = vv.id;
    const ask: FlowAsk = rotate({
      prompt: `${cap(sx)} means ${a} lots of ${letter}. How do we get to just one ${letter}?`,
      choices: [`Divide both sides by ${a}`, `Take ${a} from both sides`, `Multiply both sides by ${a}`],
      answer: 0,
      ifNot: `${cap(sx)} means ${a} times ${letter}. Dividing undoes multiplying, so we divide both sides by ${a}.`,
    }, seed + 1);
    push([vx], [vv], [
      {
        say: `So we divide both sides by ${a}.`,
        notes: [
          { id: d1, text: a, place: 'under', at: 'left', kind: 'op', ink: 'op' },
          { id: d2, text: a, place: 'under', at: 'right', kind: 'op', ink: 'op' },
        ],
        ask,
      },
      { say: `${cap(sx)} divided by ${a} is ${letter}.`, lift: [X.id], show: [vx.id, 'eq'], from: { [vx.id]: [X.id, 'note:' + d1] }, focus: [vx.id] },
      { say: `${cap(sayNum(V.coef))} divided by ${a} is ${sayNum(u)}.`, lift: [V.id], show: [vv.id], from: { [vv.id]: [V.id, 'note:' + d2] }, focus: [vv.id] },
    ]);
  }

  // 6b. Square both sides, when it was the square root of the unknown ───────
  let value = u;
  if (rootLetter) {
    if (R.sign(u) <= 0) refuse('root: the square root is not more than 0');
    value = R.mul(u, u);
    const un = num(u);
    const vn = num(value);
    const s1 = newNote();
    const s2 = newNote();
    const w1 = newNote();
    const w2 = newNote();
    const vx: Term = { kind: 'term', id: newId(), coef: R.ONE, x: true };
    const vv: Term = { kind: 'term', id: newId(), coef: value, x: false };
    const ask: FlowAsk = rotate({
      prompt: `${cap(spoken)} is ${un}. How do we find ${variable} itself?`,
      choices: ['Square both sides', 'Divide both sides by 2', 'Square the left side only'],
      answer: 0,
      ifNot: 'Squaring undoes a square root. We square both sides, so they stay equal.',
    }, seed + 2);
    write([termToken(vx.id, R.ONE, true, variable), EQ, termToken(vv.id, value, false, variable)], [
      {
        say: 'To undo a square root, we square both sides: we multiply each side by itself.',
        notes: [
          // "( )²": square what is here. (A letter beside a × sign reads as two × signs in the board's font.)
          { id: s1, text: '( )²', place: 'above', at: X.id, kind: 'op', ink: 'op' },
          { id: s2, text: '( )²', place: 'above', at: valueId, kind: 'op', ink: 'op' },
        ],
        ask,
      },
      {
        say: `${cap(spoken)} times ${spoken} is ${variable}.`,
        lift: [X.id],
        notes: [{ id: w1, text: `(${letter})(${letter})`, place: 'slot', at: vx.id, kind: 'value', ink: 'a', from: [X.id, 'note:' + s1] }],
        show: [vx.id, 'eq'],
        from: { [vx.id]: ['note:' + w1] },
        focus: [vx.id],
      },
      {
        say: `${un} times ${un} is ${vn}.`,
        lift: [valueId],
        notes: [{ id: w2, text: `${un} × ${un}`, place: 'slot', at: vv.id, kind: 'value', ink: 'a', from: [valueId, 'note:' + s2] }],
        show: [vv.id],
        from: { [vv.id]: ['note:' + w2] },
        focus: [vv.id],
      },
    ]);
    valueId = vv.id;
  }
  lines[lines.length - 1].frames.push({ say: `So ${variable} equals ${sayNum(value)}!`, ring: true });

  const answerLine = lines.length - 1;

  // 7. Check: put the answer back into the first line ───────────────────────
  const total = buildCheck(first.left, first.right, value, rootLetter ? u : null, valueId, variable, newId, newNote, write);
  lines[lines.length - 1].frames.push({
    say: `Both sides come to ${sayNum(total)}. They match, so ${variable} equals ${sayNum(value)} is right!`,
    tick: true,
  });

  // 8. Finish: what the question asks for, with the answer put in ────────────
  let finish: FlowScene['finish'];
  if (input.target !== undefined) {
    const items = readSide(input.target, { v: variable }, newId);
    if (items.some((it) => it.kind === 'group')) refuse('a bracket in what is asked for');
    if (!items.some((it) => it.kind === 'term' && it.x)) refuse('what is asked for has no unknown');
    const terms = items as Term[];
    const result = buildFinish(terms, value, answerLine, valueId, variable, newId, newNote, write);
    lines[lines.length - 1].frames.push({ say: cap(`So ${sayExpression(terms, variable)} is ${sayNum(result)}!`), ring: true });
    finish = { expression: tokensToText(sideTokens(terms, variable)), value: R.toNumber(result) };
  }

  // A last guard: the equation as written has exactly this answer.
  // (With a square root: the first line, read with √x as its unknown, has exactly √x = u.)
  const solved = solveLinear(rootLetter ? lines[0].text.replace(letter, variable) : lines[0].text, variable);
  if (solved === null || Math.abs(solved - R.toNumber(u)) > 1e-9) refuse('answer does not check');
  return {
    id: input.id,
    title: input.equation,
    check: { variable, value: R.toNumber(value) },
    ...(finish ? { finish } : {}),
    lines,
  };
}

/** "4 x plus 1", "12 x take away 14". */
function sayExpression(terms: Term[], letter: string): string {
  return sayWorking(terms.map((t) => ({ text: sayTerm(R.abs(t.coef), t.x, letter), negative: R.sign(t.coef) < 0 })));
}

/**
 * Finish lines: what the question asks for ("4x + 1") on the left, and on the right
 * the same with the answer put in, worked out until it is one number. The left side
 * stays as it is on every line. Returns what it comes to.
 */
function buildFinish(
  terms: Term[], value: Q, answerLine: number, valueId: string, letter: string,
  newId: () => string, newNote: () => string, write: Write,
): Q {
  const k = (id: string) => 'f' + id;
  const left = sideTokens(terms, letter);
  const leftIds = left.map((t) => t.id);

  // Line 1: what is asked for, then the answer put in.
  const right1: Token[] = terms.map((t) => ({ kind: 'term', id: k(t.id), sign: tokenSign(t.coef), body: shownAt(t, value) }));
  const from1: Record<string, string[]> = {};
  for (const id of leftIds) from1[id] = [];
  const from2: Record<string, string[]> = {};
  for (const t of terms) from2[k(t.id)] = t.x ? ['L' + answerLine + ':' + valueId] : [];
  write([...left, EQ, ...right1], [
    { say: cap(`The question asks for ${sayExpression(terms, letter)}.`), show: [...leftIds, 'eq'], from: from1 },
    {
      say: `We know ${letter} is ${sayNum(value)}, so we put ${sayNum(value)} in place of ${letter}.`,
      show: right1.map((t) => t.id),
      from: from2,
      focus: terms.filter((t) => t.x).map((t) => k(t.id)),
    },
  ], 'finish');

  // Line 2: work out each "times".
  type Part = { id: string; v: Q };
  let parts: Part[] = terms.map((t) => ({ id: k(t.id), v: worthAt(t, value) }));
  const needsWork = (t: Term) => t.x && !R.isOne(R.abs(t.coef));
  if (terms.some(needsWork)) {
    const frames: Frame[] = [];
    const plain = terms.filter((t) => !needsWork(t)).map((t) => k(t.id));
    frames.push({ say: plain.length > 0 ? 'The plain numbers come straight down. Now work out each part.' : 'Now work out each part.', show: [...leftIds, 'eq', ...plain] });
    let ink: Ink = 'a';
    parts = terms.map((t) => {
      if (!needsWork(t)) return { id: k(t.id), v: worthAt(t, value) };
      const id = newId();
      const note = newNote();
      const w = workOut(t, value, k);
      frames.push({
        say: cap(w.say), lift: w.lift, liftInk: ink,
        notes: [{ id: note, text: w.text, place: 'slot', at: id, kind: 'value', ink, from: w.fromIds }],
        show: [id], from: { [id]: ['note:' + note] }, focus: [id], focusInk: ink,
      });
      ink = ink === 'a' ? 'b' : 'a';
      return { id, v: w.v };
    });
    write([...left, EQ, ...parts.map((p): Token => ({ kind: 'term', id: p.id, sign: tokenSign(p.v), body: num(p.v) }))], frames, 'finish');
  }

  // Line 3: add it up.
  const total = parts.reduce((s, p) => R.add(s, p.v), R.ZERO);
  if (parts.length > 1) {
    const id = newId();
    const note = newNote();
    const words = sayWorking(parts.map((p) => ({ text: num(p.v), negative: R.sign(p.v) < 0 })));
    write([...left, EQ, { kind: 'term', id, sign: tokenSign(total), body: num(total) }], [{
      say: cap(`${words} is ${sayNum(total)}.`),
      lift: parts.map((p) => p.id), liftInk: 'a',
      notes: [{ id: note, text: joined(parts.map((p) => ({ coef: p.v, x: false })), 'x'), place: 'slot', at: id, kind: 'value', ink: 'a', from: parts.map((p) => p.id) }],
      show: [...leftIds, 'eq', id], from: { [id]: ['note:' + note] }, focus: [id],
    }], 'finish');
  }
  return total;
}

function tokenSign(a: Q): '+' | '−' {
  return R.sign(a) < 0 ? '−' : '+';
}

/** A number as the check writes it: "7", "(−2)". */
function valueText(value: Q): string {
  return inBrackets(value);
}

/** What a term is worth with the answer put in. */
function worthAt(t: Term, value: Q): Q {
  return t.x ? R.mul(t.coef, value) : t.coef;
}

/** A term with the answer put in, without its sign: "3×7", "7", "(−2)", "15". */
function shownAt(t: Term, value: Q): string {
  if (!t.x) return num(t.coef);
  const a = R.abs(t.coef);
  return R.isOne(a) ? valueText(value) : num(a) + '×' + valueText(value);
}

/** The terms of a bracket with the answer put in, as a working note writes them: "3×7 + 5". */
function shownInside(terms: Term[], value: Q): string {
  return terms
    .map((t, i) => (i === 0 ? (R.sign(t.coef) < 0 ? '−' : '') : (R.sign(t.coef) < 0 ? ' − ' : ' + ')) + shownAt(t, value))
    .join('');
}

/**
 * One part of a line with the answer put in, worked out to a number: a bracket
 * ("4(3×7 − 5)" is 64), or a number of lots of the unknown ("3×7" is 21).
 * `k` gives the id the part's tokens have on the line being worked from.
 */
function workOut(it: Item, value: Q, k: (id: string) => string): { v: Q; text: string; say: string; lift: string[]; fromIds: string[] } {
  if (it.kind === 'term') {
    const v = worthAt(it, value);
    return {
      v,
      text: `${signed(it.coef, false, 'x')} × ${valueText(value)}`,
      say: `${sayNum(it.coef)} times ${sayNum(value)} is ${sayNum(v)}.`,
      lift: [k(it.id)],
      fromIds: [k(it.id)],
    };
  }
  const inner = it.terms.reduce((s, t) => R.add(s, worthAt(t, value)), R.ZERO);
  const working = sayWorking(it.terms.map((t) => {
    const a = R.abs(t.coef);
    return { text: t.x ? (R.isOne(a) ? sayNum(value) : `${num(a)} times ${sayNum(value)}`) : num(a), negative: R.sign(t.coef) < 0 };
  }));
  const inside = it.terms.map((t) => k(t.id));
  if (it.bare) {
    return {
      v: inner,
      text: shownInside(it.terms, value),
      say: `Inside the bracket, ${working} is ${sayNum(inner)}.`,
      lift: [k(it.open), ...inside, k(it.close)],
      fromIds: inside,
    };
  }
  const v = R.mul(it.mult, inner);
  return {
    v,
    text: `${signed(it.mult, false, 'x')} × ${inBrackets(inner)}`,
    say: `Inside the bracket, ${working} is ${sayNum(inner)}, and ${sayNum(it.mult)} times ${sayNum(inner)} is ${sayNum(v)}.`,
    lift: [k(it.id), k(it.open), ...inside, k(it.close)],
    fromIds: [k(it.id), ...inside],
  };
}

/**
 * The check: the first line again with the answer in place of the unknown,
 * then each part worked out (brackets, times), then each side added up.
 * Returns the number both sides come to.
 */
function buildCheck(
  left0: Item[], right0: Item[], value: Q, root: Q | null, valueId: string, letter: string,
  newId: () => string, newNote: () => string, write: Write,
): Q {
  const k = (id: string) => 'k' + id;
  // With a square root (√x = root, the unknown alone with no number times it): √value, worth root.
  const worth = (t: Term): Q => (root && t.x ? root : worthAt(t, value));
  const shown = (t: Term): string => (root && t.x ? '√' + num(value) : shownAt(t, value));

  // Line 1: the first line, with the answer flying into every unknown.
  const tokens1: Token[] = [];
  const from1: Record<string, string[]> = {};
  const focus1: string[] = [];
  const addTerm = (t: Term) => {
    tokens1.push({ kind: 'term', id: k(t.id), sign: tokenSign(t.coef), body: shown(t) });
    from1[k(t.id)] = t.x ? ['L0:' + t.id, valueId] : ['L0:' + t.id];
    if (t.x) focus1.push(k(t.id));
  };
  const addSide = (items: Item[]) => {
    for (const it of items) {
      if (it.kind === 'term') { addTerm(it); continue; }
      if (it.bare) {
        tokens1.push({ kind: 'open', id: k(it.open), sign: '+' });
      } else {
        tokens1.push({ kind: 'term', id: k(it.id), sign: tokenSign(it.mult), body: num(it.mult) });
        from1[k(it.id)] = ['L0:' + it.id];
        tokens1.push({ kind: 'open', id: k(it.open) });
      }
      from1[k(it.open)] = ['L0:' + it.open];
      it.terms.forEach(addTerm);
      tokens1.push({ kind: 'close', id: k(it.close) });
      from1[k(it.close)] = ['L0:' + it.close];
    }
  };
  addSide(left0);
  tokens1.push(EQ);
  from1.eq = ['L0:eq'];
  addSide(right0);
  write(tokens1, [{
    say: `Let us check. We write the first line again, and put ${sayNum(value)} in place of every ${letter}.`,
    lift: [valueId],
    show: tokens1.map((t) => t.id),
    from: from1,
    focus: focus1,
  }], 'check');

  // Line 2: work out each bracket and each "times".
  type Part = { id: string; v: Q; body: string; sign: '+' | '−' };
  const sides: Part[][] = [[], []];
  const needsWork = (it: Item) => it.kind === 'group' || (it.x && (root !== null || !R.isOne(R.abs(it.coef))));
  if ([...left0, ...right0].some(needsWork)) {
    const frames: Frame[] = [];
    const opening: Frame = { say: 'The plain numbers come straight down. Now work out each part.', show: ['eq'] };
    frames.push(opening);
    let ink: Ink = 'a';
    [left0, right0].forEach((items, si) => {
      for (const it of items) {
        if (!needsWork(it)) {
          const t = it as Term;
          sides[si].push({ id: k(t.id), v: worth(t), body: shown(t), sign: tokenSign(t.coef) });
          opening.show!.push(k(t.id));
          continue;
        }
        const id = newId();
        const note = newNote();
        const { v, text, say, lift, fromIds } = root && it.kind === 'term'
          ? { v: root, text: '√' + num(value), say: `the square root of ${num(value)} is ${num(root)}.`, lift: [k(it.id)], fromIds: [k(it.id)] }
          : workOut(it, value, k);
        sides[si].push({ id, v, body: num(v), sign: tokenSign(v) });
        frames.push({
          say: cap(say), lift, liftInk: ink,
          notes: [{ id: note, text, place: 'slot', at: id, kind: 'value', ink, from: fromIds }],
          show: [id], from: { [id]: ['note:' + note] }, focus: [id], focusInk: ink,
        });
        ink = ink === 'a' ? 'b' : 'a';
      }
    });
    if (opening.show!.length === 1) {
      frames.shift();
      frames[0].show = ['eq', ...(frames[0].show ?? [])];
    }
    const toTokens = (side: Part[]): Token[] => side.map((p) => ({ kind: 'term', id: p.id, sign: p.sign, body: p.body }));
    write([...toTokens(sides[0]), EQ, ...toTokens(sides[1])], frames, 'check');
  } else {
    [left0, right0].forEach((items, si) => items.forEach((it) => {
      const t = it as Term;
      sides[si].push({ id: k(t.id), v: worth(t), body: shown(t), sign: tokenSign(t.coef) });
    }));
  }

  // Line 3: add up each side.
  const totals = sides.map((side) => side.reduce((s, p) => R.add(s, p.v), R.ZERO));
  if (!R.eq(totals[0], totals[1])) refuse('check does not match');
  if (sides.some((side) => side.length > 1)) {
    const frames: Frame[] = [];
    const toks: Token[][] = [[], []];
    let eqShown = false;
    sides.forEach((side, si) => {
      const name = si === 0 ? 'left' : 'right';
      if (side.length === 1) {
        toks[si].push({ kind: 'term', id: side[0].id, sign: tokenSign(side[0].v), body: num(side[0].v) });
        frames.push({ say: `The ${name} side is just ${sayNum(side[0].v)}.`, show: eqShown ? [side[0].id] : ['eq', side[0].id] });
        eqShown = true;
        return;
      }
      const id = newId();
      const note = newNote();
      const ink: Ink = si === 0 ? 'a' : 'b';
      toks[si].push({ kind: 'term', id, sign: tokenSign(totals[si]), body: num(totals[si]) });
      const words = sayWorking(side.map((p) => ({ text: num(p.v), negative: R.sign(p.v) < 0 })));
      frames.push({
        say: cap(`On the ${name}, ${words} is ${sayNum(totals[si])}.`),
        lift: side.map((p) => p.id), liftInk: ink,
        notes: [{ id: note, text: joined(side.map((p) => ({ coef: p.v, x: false })), 'x'), place: 'slot', at: id, kind: 'value', ink, from: side.map((p) => p.id) }],
        show: eqShown ? [id] : [id, 'eq'], from: { [id]: ['note:' + note] }, focus: [id], focusInk: ink,
      });
      eqShown = true;
    });
    write([...toks[0], EQ, ...toks[1]], frames, 'check');
  }
  return totals[0];
}
