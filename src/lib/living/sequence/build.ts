/**
 * The sequence strip generator: from the terms a question prints (read by
 * fromLesson.ts), works the rule out itself with exact fractions and builds the scene
 * for one of six modes (types.ts). Returns null whenever anything is uncertain: no rule
 * fits every given term, two rules disagree, a number cannot be printed truthfully, or
 * the strip would not fit a phone.
 *
 * The narration follows the design's fixed templates (design 6.1), with two phrasings
 * for some moves picked by a hash of the question id. Every number in a row says where
 * it came from. The truth rules live apart, in checks.ts. Pure; client-safe.
 */

import { add, cmp, div, eq, isZero, mul, neg, q, sign, sub, abs, type Q } from '../build/rational';
import { amountText, hash, listOf, ordinal, parseTerm, printQ, printStyle, refuse, Refuse, said } from './num';
import { isPrime, jumpAt, rulesFitting, theRule, tryPrimes, valueAt, type FoundRule, type Term } from './rule';
import type { RowToken, SeqArc, SeqAsk, SeqBox, SeqChip, SeqCounted, SeqFrame, SeqLine, SeqLineKind, SeqMode, SeqOffsets, SeqOp, SeqPair, SeqRule, SeqRun, SequenceScene } from './types';

export interface SequenceInput {
  /** The question id: names the scene and seeds the phrasing (stable). */
  id: string;
  mode: SeqMode;
  /** The terms as printed, by place: a number, or a gap the board fills. */
  terms: Array<{ pos: number; text: string } | { pos: number; gap: true }>;
  /** fill: the places the question asks for, in order (default: every gap). */
  asked?: number[];
  /** far: the place asked for. */
  target?: number;
  /** far: the place the lesson counts from (default the 1st). */
  startPos?: number;
  /** sum: how many terms, when the words say so. */
  count?: number;
  /** sum: the last term as printed ("… 50"); the count is worked out from it. */
  end?: string;
  /** A jump the question states in words ("+ 15 each match"). */
  statedJump?: Q;
  /** The lesson teaches with a row of jumps (growing is tried only then). */
  growingTaught?: boolean;
  /**
   * Number round three: the lesson calls its jumps the prime numbers. Growing mode tries the
   * primes rule then, and only when no other rule fits the printed terms.
   */
  primesTaught?: boolean;
  /** A multiply rule shown by only three terms: the lesson itself states it (lead's ruling 2). */
  statesMultiply?: boolean;
  /** sum of the first n natural, even or odd numbers (the strip is built from the words). */
  firstN?: 'natural' | 'even' | 'odd';
  /** middle: consecutive numbers from their average. */
  middle?: {
    count: number; average: Q; step: 1 | 2; kind: 'natural' | 'odd' | 'even'; pick: 'smallest' | 'largest';
    /**
     * Round three (gr5_mixed): the question gives the numbers' total, not their average, and asks
     * for the number at this place ("the fourth"). The middle is the total shared by the count,
     * every box is filled stepping out from it, the place is ringed, and the check adds them all.
     */
    sum?: Q;
    place?: number;
  };
  /** sum: what the terms are, for the narration ("rows", "days"). */
  unit?: string;
  /** far: the terms are the even or odd numbers counted from a number (the 1st is the nearest). */
  counted?: SeqCounted;
  /** far: steps from a start written with a letter (number round three). */
  offsets?: SeqOffsets;
  /** built: how each term is made from its rows (number round three). */
  built?: { maker: 'square' | 'cube' | 'frac' | 'repdigit' };
}

/** The nearest even or odd number strictly before (or after) a number. */
export function nearestOfKind(c: SeqCounted): number {
  const want = c.kind === 'even' ? 0 : 1;
  let v = c.dir === 'before' ? c.from - 1 : c.from + 1;
  if (Math.abs(v % 2) !== want) v += c.dir === 'before' ? -1 : 1;
  return v;
}

/** Limits from the design (3.2). */
const MAX_FILL_BOXES = 12;
const MAX_FAR = 200;
const MAX_GROWING = 12;
const MAX_SUM = 100;
const MAX_MULTIPLY_PAST = 4;

export function buildSequenceScene(input: SequenceInput): SequenceScene | null {
  try {
    return build(input);
  } catch (e) {
    if (e instanceof Refuse) return null;
    // Numbers too large for exact arithmetic, or a slip in a rule: refuse, never guess.
    if (e instanceof Error && /too large|Division by zero|No such place/.test(e.message)) return null;
    throw e;
  }
}

/** Why the generator refuses an input (for the tests and the developer gallery), or null when it builds. */
export function whyNotSequence(input: SequenceInput): string | null {
  try {
    build(input);
    return null;
  } catch (e) {
    return e instanceof Error ? e.message : String(e);
  }
}

// ── Small pieces ──────────────────────────────────────────────────────────────

interface Part {
  t: string;
  role: RowToken['role'];
  src?: string[];
}
const N = (t: string, ...src: string[]): Part => ({ t, role: 'num', src: src.length ? src : undefined });
const O = (t: string): Part => ({ t, role: 'op' });
const C = (t: '1' | '2'): Part => ({ t, role: 'const' });

/** Put the right choice at a place picked by the hash, keeping the others in order. */
function choose(id: string, salt: string, right: string, others: string[]): { choices: string[]; answer: number; at: (i: number) => number } {
  const pool = others.filter((o, i) => o !== right && others.indexOf(o) === i);
  if (pool.length === 0) refuse('a turn with nothing to choose between');
  const n = pool.length + 1;
  const answer = hash(id + salt) % n;
  const choices = [...pool];
  choices.splice(answer, 0, right);
  // Index in `choices` of the k-th entry of `others` (after de-duplication), for replies.
  const at = (k: number) => choices.indexOf(others[k]);
  return { choices, answer, at };
}

/** Sentence case: a line may start with a said number ("two halves take away …"). */
const cap = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);

const IF_NOT = ['Not quite. Let\'s look at it together.', 'Good try! Let\'s look at it another way.'];

class Draft {
  lines: SeqLine[] = [];
  asks = 0;
  constructor(readonly id: string, readonly style: 'whole' | 'frac' | 'dec') {}

  phrase(options: string[], salt = ''): string {
    return options[hash(this.id + salt) % options.length];
  }

  /** A line with no row: one or more frames. */
  move(kind: SeqLineKind, frames: SeqFrame[]): number {
    for (const f of frames) f.say = cap(f.say);
    this.lines.push({ kind, frames });
    return this.lines.length - 1;
  }

  /** A row, written in one frame. The number after "=" comes from the row itself unless a source is given. */
  row(kind: SeqLineKind, say: string, parts: Part[], extra: Partial<SeqFrame> = {}): { l: number; key: (i: number) => string; res: string } {
    const l = this.lines.length;
    const tokens: RowToken[] = parts.map((p, i) => ({ id: 't' + i, text: p.t, role: p.role }));
    const key = (i: number) => `L${l}:t${i}`;
    const eqAt = parts.findIndex((p) => p.t === '=');
    if (eqAt < 0) throw new Error('a row with no equals sign');
    const lhs = parts.map((p, i) => (i < eqAt && p.role !== 'op' ? key(i) : '')).filter(Boolean);
    const from: Record<string, string[]> = {};
    parts.forEach((p, i) => {
      if (p.role !== 'num') return;
      if (p.src) from['t' + i] = p.src;
      else if (i > eqAt) from['t' + i] = lhs;
      else throw new Error(`row "${parts.map((x) => x.t).join(' ')}": ${p.t} comes from nothing`);
    });
    const frame: SeqFrame = { say: cap(say), show: tokens.map((t) => t.id), from, ...extra };
    this.lines.push({ kind, text: tokens.map((t) => t.text).join(' '), tokens, frames: [frame] });
    return { l, key, res: key(parts.length - 1) };
  }

  ask(frame: SeqFrame, ask: SeqAsk): void {
    if (this.asks >= 2) return;
    this.asks++;
    frame.ask = ask;
  }

  lastFrame(): SeqFrame {
    const line = this.lines[this.lines.length - 1];
    return line.frames[line.frames.length - 1];
  }

  /** The frame a row's line was written in. */
  frameOf(l: number): SeqFrame {
    return this.lines[l].frames[0];
  }

  amount(v: Q): string {
    const t = amountText(abs(v), this.style);
    if (t === null) refuse('an amount that cannot be printed: ' + v.n + '/' + v.d);
    return t;
  }
}

function printOrRefuse(v: Q, style: 'whole' | 'frac' | 'dec'): string {
  const t = printQ(v, style);
  if (t === null) refuse('a term that cannot be printed truthfully');
  return t;
}

/** The op and amount of one tier-1 jump between two values. */
function jumpOf(rule: SeqRule, from: Q, to: Q): { op: SeqOp; by: Q } {
  if (rule.kind === 'multiply') {
    const r = div(to, from);
    if (cmp(r, q(1)) > 0) {
      if (r.d !== 1) refuse('a ratio that is not a whole number');
      return { op: '×', by: r };
    }
    const back = div(from, to);
    if (back.d !== 1) refuse('a ratio that is not a whole number');
    return { op: '÷', by: back };
  }
  const d = sub(to, from);
  if (isZero(d)) refuse('a jump of nothing');
  return sign(d) > 0 ? { op: '+', by: d } : { op: '−', by: neg(d) };
}

/** Words for an op and amount, spoken: "plus 4", "take away 42", "times 3", "divided by 10". */
function opWords(op: SeqOp, amount: string): string {
  const a = said(amount);
  return op === '+' ? `plus ${a}` : op === '−' ? `take away ${a}` : op === '×' ? `times ${a}` : `divided by ${a}`;
}

/** Words for a choice: "add 17", "take away 9", "times 3", "divide by 2". */
function choiceWords(op: SeqOp, amount: string): string {
  return op === '+' ? `add ${amount}` : op === '−' ? `take away ${amount}` : op === '×' ? `times ${amount}` : `divide by ${amount}`;
}

function apply(op: SeqOp, a: Q, b: Q): Q {
  return op === '+' ? add(a, b) : op === '−' ? sub(a, b) : op === '×' ? mul(a, b) : div(a, b);
}

const UNDO: Record<SeqOp, SeqOp> = { '+': '−', '−': '+', '×': '÷', '÷': '×' };

/** Whole numbers near `v` to offer beside it in a turn (never below 1). */
function near(v: number, step: number): string[] {
  const out: string[] = [];
  for (const d of [step, -step, 2 * step]) if (v + d >= 1) out.push(String(v + d));
  return out;
}

// ── The scene, common parts ────────────────────────────────────────────────────

interface Ctx {
  input: SequenceInput;
  d: Draft;
  found: FoundRule;
  style: 'whole' | 'frac' | 'dec';
  boxes: Map<number, SeqBox>;
  arcs: SeqArc[];
  chips: SeqChip[];
  pairs: SeqPair[];
  tagged: Set<string>;
  given: Array<{ pos: number; text: string; value: Q }>;
  run?: SeqRun;
}

const bid = (p: number) => 'b' + p;

function box(c: Ctx, pos: number, role?: SeqBox['role']): SeqBox {
  const have = c.boxes.get(pos);
  if (have) {
    if (role && !have.role) have.role = role;
    return have;
  }
  const g = c.given.find((t) => t.pos === pos);
  const value = valueAt(c.found.rule, c.found.first, pos);
  if (g && !eq(g.value, value)) refuse(`the rule does not give the ${ordinal(pos)} term`);
  const b: SeqBox = { id: bid(pos), pos, value, text: g ? g.text : printOrRefuse(value, c.style), given: !!g, ...(role ? { role } : {}) };
  c.boxes.set(pos, b);
  return b;
}

/** The tier-1 arc from place p to p + 1 (both boxes must exist). */
function arc(c: Ctx, p: number, opts: { fits?: boolean; fixed?: Q } = {}): SeqArc {
  const id = (opts.fixed ? 'f' : 'a') + p;
  const have = c.arcs.find((a) => a.id === id);
  if (have) return have;
  const from = c.boxes.get(p);
  const to = c.boxes.get(p + 1);
  if (!from || !to) throw new Error('an arc with a missing box');
  const odd = c.boxes.get(p)?.role === 'odd' ? 'from' : c.boxes.get(p + 1)?.role === 'odd' ? 'to' : null;
  const a = opts.fixed && odd === 'from' ? opts.fixed : from.value;
  const b = opts.fixed && odd === 'to' ? opts.fixed : to.value;
  const rule: SeqRule = c.found.rule.kind === 'growing' ? { kind: 'add', step: q(1) } : c.found.rule;
  const { op, by } = jumpOf(rule, a, b);
  const made: SeqArc = { id, from: from.id, to: to.id, op, by, text: op + c.d.amount(by), tier: 1, fits: opts.fits ?? true, ...(opts.fixed ? { fixed: true } : {}) };
  c.arcs.push(made);
  return made;
}

function finish(c: Ctx, mode: SeqMode, title: string, goal: SequenceScene['goal'], extra: Partial<SequenceScene> = {}): SequenceScene {
  const boxes = Array.from(c.boxes.values()).sort((a, b) => a.pos - b.pos);
  const printed = goal.boxes.map((id) => boxes.find((b) => b.id === id)!.text);
  const values = goal.boxes.map((id) => boxes.find((b) => b.id === id)!.value);
  return {
    board: 'sequence',
    id: c.input.id,
    title,
    mode,
    rule: c.found.rule,
    given: c.given.map((g) => ({ pos: g.pos, text: g.text })),
    print: c.style,
    boxes,
    arcs: c.arcs,
    chips: c.chips,
    pairs: c.pairs,
    tagged: Array.from(c.tagged),
    expect: { values, printed },
    goal,
    lines: c.d.lines,
    ...(c.input.statedJump ? { stated: { jump: c.input.statedJump } } : {}),
    ...extra,
  };
}

// ── Build ─────────────────────────────────────────────────────────────────────

function build(input: SequenceInput): SequenceScene {
  if (input.mode === 'middle') return buildMiddle(input);
  if (input.mode === 'sum' && input.firstN) return buildSum(input, firstNTerms(input.firstN));

  const given: Ctx['given'] = [];
  for (const t of input.terms) {
    if ('gap' in t) continue;
    const v = parseTerm(t.text);
    if (!v) refuse(`"${t.text}" is not a number the strip can hold`);
    given.push({ pos: t.pos, text: t.text, value: v });
  }
  if (given.length === 0) refuse('no terms');
  if (input.mode === 'sum') return buildSum(input, given);
  if (input.mode === 'odd') return buildOdd(input, given);
  if (input.mode === 'far') return buildFar(input, given);
  if (input.mode === 'growing') return buildGrowing(input, given);
  if (input.mode === 'built') return buildBuilt(input, given);
  return buildFill(input, given);
}

function context(input: SequenceInput, given: Ctx['given'], found: FoundRule): Ctx {
  const style = printStyle(given.map((g) => g.text));
  return { input, d: new Draft(input.id, style), found, style, boxes: new Map(), arcs: [], chips: [], pairs: [], tagged: new Set(), given };
}

function findRule(input: SequenceInput, given: Ctx['given'], asked: number[]): FoundRule {
  const terms: Term[] = given.map((g) => ({ pos: g.pos, value: g.value }));
  const one = theRule(terms, asked, { growingTaught: !!input.growingTaught, stated: input.statedJump });
  // Number round three: prime jumps, only when nothing else fits and the lesson names them.
  const found = one ?? (input.primesTaught && input.growingTaught && input.mode === 'growing' && !input.statedJump && rulesFitting(terms, { growingTaught: true }).length === 0 ? tryPrimes(terms) : null);
  if (!found) refuse('no single rule fits every given term');
  if (found.rule.kind === 'multiply' && given.length < 4 && !input.statesMultiply) refuse('three terms do not settle a multiply rule');
  const grows = found.rule.kind === 'growing' || found.rule.kind === 'primes';
  if (grows && input.mode !== 'growing') refuse('a growing rule outside growing mode');
  if (!grows && input.mode === 'growing') refuse('growing mode needs growing jumps');
  return found;
}

// ── fill: next or missing terms, add or multiply ────────────────────────────────

function buildFill(input: SequenceInput, given: Ctx['given']): SequenceScene {
  const gaps = input.terms.filter((t) => 'gap' in t).map((t) => t.pos);
  if (gaps.length === 0) refuse('nothing to fill');
  const last = Math.max(...input.terms.map((t) => t.pos));
  if (last > MAX_FILL_BOXES) refuse('more than 12 boxes');
  const asked = input.asked ?? gaps;
  const found = findRule(input, given, asked);
  if (found.rule.kind === 'growing') refuse('growing in fill mode');
  const lastGiven = Math.max(...given.map((g) => g.pos));
  if (found.rule.kind === 'multiply' && last - lastGiven > MAX_MULTIPLY_PAST) refuse('a multiply rule too far past the last term');
  const c = context(input, given, found);
  const { d } = c;
  for (let p = 1; p <= last; p++) box(c, p, asked.includes(p) ? 'answer' : undefined);
  const mult = found.rule.kind === 'multiply';
  const doubling3 = mult && given.length < 4;
  const B = (p: number) => c.boxes.get(p)!;
  const isGiven = (p: number) => given.some((g) => g.pos === p);
  const shown = (p: number) => B(p).text;

  const trailing = gaps.every((p) => p > lastGiven);
  const word = ['', 'one', 'two', 'three', 'four'][asked.length] ?? String(asked.length);
  d.move('strip', [{
    say: trailing && asked.length === gaps.length
      ? `Here is the pattern. We want the next ${asked.length === 1 ? 'number' : word + ' numbers'}.`
      : asked.length < gaps.length
        ? `Here is the pattern. We want the ${ordinal(asked[asked.length - 1])} number.`
        : d.phrase([`${gaps.length === 1 ? 'One box is' : 'Some boxes are'} hiding a number. The others will tell us the rule.`, `${gaps.length === 1 ? 'A box is hiding a number' : 'Boxes are hiding numbers'} here. The numbers we can see will tell us the rule.`], 'strip'),
    boxes: Array.from(c.boxes.values()).map((b) => b.id),
  }]);

  // Neighbours we can see, left to right.
  const pairs: number[] = [];
  for (let p = 1; p < last; p++) if (isGiven(p) && isGiven(p + 1)) pairs.push(p);
  if (pairs.length === 0) refuse('no two neighbours to read the rule from');
  const drawn = new Set<string>();
  const draw = (a: SeqArc) => { drawn.add(a.id); return a.id; };

  const p0 = pairs[0];
  const a0 = arc(c, p0);
  const amt = a0.text.slice(1);
  if (!mult) {
    // "51 − 34 = 17": the difference, then onto the arc.
    const up = a0.op === '+';
    const [hi, lo] = up ? [p0 + 1, p0] : [p0, p0 + 1];
    const r = d.row('diff', up
      ? `${said(shown(hi))} take away ${said(shown(lo))} is ${said(amt)}. The jump is plus ${said(amt)}.`
      : `${said(shown(hi))} take away ${said(shown(lo))} is ${said(amt)}. It goes down by ${said(amt)}.`,
    [N(shown(hi), 'b:' + bid(hi)), O('−'), N(shown(lo), 'b:' + bid(lo)), O('='), N(amt)]);
    const f = d.frameOf(r.l);
    f.arcs = [draw(a0)];
    f.arcFrom = { [a0.id]: [r.res] };
    f.lift = ['b:' + bid(p0), 'b:' + bid(p0 + 1)];
    // Turn: what takes a to b?
    if (B(p0).value.d === 1 && a0.by.d === 1 && B(p0 + 1).value.d === 1) {
      const a = B(p0).value.n;
      const j = a0.by.n;
      const others = (up ? [j - 2, a, j + 2] : [j - 2, j + 2, j + 1]).filter((x, i, all) => x > 0 && x !== j && all.indexOf(x) === i).slice(0, 2);
      const ch = choose(d.id, 'rule', choiceWords(a0.op, amt), others.map((x) => choiceWords(a0.op, String(x))));
      const replies: Record<number, string> = {};
      const shows: SeqAsk['shows'] = {};
      others.forEach((x, k) => {
        const i = ch.at(k);
        if (i < 0) return;
        const lands = up ? a + x : a - x;
        if (lands < 0) return;
        replies[i] = `${a} ${up ? 'plus' : 'take away'} ${x} is ${lands}, not ${B(p0 + 1).text}.`;
        shows[i] = { kind: 'ghostJump', from: bid(p0), next: bid(p0 + 1), text: a0.op + x, lands: String(lands) };
      });
      d.ask(f, { prompt: `What takes ${a} to ${B(p0 + 1).text}?`, choices: ch.choices, answer: ch.answer, ifNot: d.phrase(IF_NOT, 'n1'), replies, shows });
    }
    if (pairs.length > 1) {
      const p1 = pairs[1];
      const a1 = arc(c, p1);
      const [h1, l1] = up ? [p1 + 1, p1] : [p1, p1 + 1];
      const r1 = d.row('diff', `One pair is not enough. ${said(shown(h1))} take away ${said(shown(l1))} is ${said(amt)} as well.`,
        [N(shown(h1), 'b:' + bid(h1)), O('−'), N(shown(l1), 'b:' + bid(l1)), O('='), N(a1.text.slice(1))]);
      const f1 = d.frameOf(r1.l);
      f1.arcs = [draw(a1)];
      f1.arcFrom = { [a1.id]: [r1.res] };
    }
  } else {
    // "1 × 3 = 3": the arc first (the turn's answer), then the row.
    const others: string[] = [];
    const pNext = pairs.find((p) => p === p0 + 1);
    const diff = sub(B(p0 + 1).value, B(p0).value);
    if (a0.op === '×' && diff.n > 0) others.push(choiceWords('+', d.amount(diff)));
    if (a0.op === '÷' && diff.n < 0) others.push(choiceWords('−', d.amount(neg(diff))));
    others.push(choiceWords(a0.op, String(a0.by.n === 2 ? 3 : 2)));
    const ch = choose(d.id, 'rule', choiceWords(a0.op, amt), others);
    const replies: Record<number, string> = {};
    const shows: SeqAsk['shows'] = {};
    if (pNext && others.length > 1) {
      // Adding the first difference fits the first pair, not the next.
      const i = ch.at(0);
      const b = B(p0 + 1).value;
      const lands = a0.op === '×' ? add(b, diff) : add(b, diff);
      const landsText = printQ(lands, c.style);
      if (i >= 0 && landsText !== null) {
        replies[i] = `${said(B(p0 + 1).text)} ${a0.op === '×' ? 'plus' : 'take away'} ${said(d.amount(diff))} is ${said(landsText)}, not ${said(B(p0 + 2).text)}.`;
        shows[i] = { kind: 'ghostJump', from: bid(p0 + 1), next: bid(p0 + 2), text: (a0.op === '×' ? '+' : '−') + d.amount(diff), lands: landsText };
      }
    }
    const prompt = pNext
      ? `What turns ${said(B(p0).text)} into ${said(B(p0 + 1).text)}, then ${said(B(p0 + 1).text)} into ${said(B(p0 + 2).text)}?`
      : `What turns ${said(B(p0).text)} into ${said(B(p0 + 1).text)}?`;
    const r = d.row('diff', `${said(shown(p0))} ${opWords(a0.op, amt)} is ${said(shown(p0 + 1))}.`,
      [N(shown(p0), 'b:' + bid(p0)), O(a0.op), N(amt, 'a:' + a0.id), O('='), N(shown(p0 + 1), 'b:' + bid(p0 + 1))]);
    const f = d.frameOf(r.l);
    f.arcs = [draw(a0)];
    d.ask(f, { prompt, choices: ch.choices, answer: ch.answer, ifNot: d.phrase(IF_NOT, 'n1'), replies, shows });
    if (pairs.length > 1) {
      const p1 = pairs[1];
      const a1 = arc(c, p1);
      const r1 = d.row('diff', `${said(shown(p1))} ${opWords(a1.op, amt)} is ${said(shown(p1 + 1))} as well.`,
        [N(shown(p1), 'b:' + bid(p1)), O(a1.op), N(a1.text.slice(1), 'a:' + a1.id), O('='), N(shown(p1 + 1), 'b:' + bid(p1 + 1))]);
      d.frameOf(r1.l).arcs = [draw(a1)];
    }
  }

  // The rest of the arcs between boxes we can see; then the rule said once.
  const rest = pairs.slice(2).map((p) => arc(c, p));
  const ruleSay = doubling3
    ? a0.op === '×' && amt === '2'
      ? 'The rule comes from doubling each time: each number is double the one before.'
      : a0.op === '×'
        ? `The rule comes from multiplying by ${said(amt)} each time: each number is ${said(amt)} times the one before.`
        : `The rule comes from dividing by ${said(amt)} each time: each number is the one before, divided by ${said(amt)}.`
    : mult
      ? a0.op === '×' ? `So each number is the one before, times ${said(amt)}.` : `So each number is the one before, divided by ${said(amt)}.`
      : a0.op === '+' ? `So every jump is plus ${said(amt)}.` : `So it goes down by ${said(amt)} each time.`;
  const ruleFrames: SeqFrame[] = [];
  for (let i = 0; i < rest.length; i += 2) ruleFrames.push({ say: i === 0 ? ruleSay : 'And the same again.', arcs: rest.slice(i, i + 2).map(draw) });
  if (ruleFrames.length === 0) ruleFrames.push({ say: ruleSay, lift: Array.from(drawn).map((a) => 'a:' + a) });
  d.move('rule', ruleFrames);

  // Fill the gaps: the front ones by undoing the jump, the rest forwards.
  const ref = arc(c, p0);
  const ordered: Array<{ p: number; back: boolean }> = [];
  for (let p = Math.min(...given.map((g) => g.pos)) - 1; p >= 1; p--) ordered.push({ p, back: true });
  for (let p = 1; p <= last; p++) if (!isGiven(p) && !ordered.some((o) => o.p === p)) ordered.push({ p, back: false });
  ordered.forEach(({ p, back }, k) => {
    const a = back ? arc(c, p) : arc(c, p - 1);
    const known = back ? p + 1 : p - 1;
    const op = back ? UNDO[a.op] : a.op;
    const v = B(p);
    const say = back
      ? `This box comes before ${said(shown(known))}. To go back, we undo the jump: ${said(shown(known))} ${opWords(op, amt)} is ${said(v.text)}.`
      : `${said(shown(known))} ${opWords(op, amt)} is ${said(v.text)}. It drops into the box.`;
    const r = d.row('fill', say, [N(shown(known), 'b:' + bid(known)), O(op), N(amt, 'a:' + ref.id), O('='), N(v.text)]);
    const f = d.frameOf(r.l);
    f.fill = [{ box: v.id, from: [r.res] }];
    f.arcs = [draw(a)];
    // The last box to fill: a turn, when the numbers are whole.
    if (k === ordered.length - 1 && !back && v.value.d === 1 && B(known).value.d === 1) {
      const right = v.value.n;
      const others = mult ? [B(known).value.n + a.by.n, right + B(known).value.n] : near(right, 10).slice(0, 2);
      const ch = choose(d.id, 'fill', String(right), others.map(String));
      d.ask(f, { prompt: `What is ${shown(known)} ${opWords(op, amt)}?`, choices: ch.choices, answer: ch.answer, ifNot: d.phrase(IF_NOT, 'n2') });
    }
  });

  // Arcs still missing between boxes that are all known now.
  const leftover: string[] = [];
  for (let p = 1; p < last; p++) {
    const a = arc(c, p);
    if (!drawn.has(a.id) && !isLastCheckArc(p)) leftover.push(draw(a));
  }
  function isLastCheckArc(p: number): boolean {
    const lastAsk = asked[asked.length - 1];
    return p === lastAsk && lastAsk + 1 <= last && isGiven(lastAsk + 1);
  }
  const answerBoxes = asked.map(bid);
  const values = asked.map((p) => B(p).text);
  const ringSay = asked.length === 1
    ? (trailing ? `So the next number is ${said(values[0])}.` : `So the missing number is ${said(values[0])}.`)
    : trailing ? `So the next numbers are ${listOf(values.map(said))}.` : `So the hidden numbers are ${listOf(values.map(said))}.`;
  d.move('mark', [{ say: ringSay, ringBoxes: answerBoxes, ...(leftover.length > 0 && leftover.length <= 6 ? { arcs: leftover } : {}) }]);
  if (leftover.length > 6) refuse('too many arcs at once');

  // Check: the number after the last answer, or walking back.
  const lp = asked[asked.length - 1];
  const lv = B(lp);
  if (lp + 1 <= last && isGiven(lp + 1)) {
    const a = arc(c, lp);
    const r = d.row('check', `Check with the number after it: ${said(lv.text)} ${opWords(a.op, amt)} is ${said(shown(lp + 1))}. It fits.`,
      [N(lv.text, 'b:' + lv.id), O(a.op), N(amt, 'a:' + ref.id), O('='), N(shown(lp + 1), 'b:' + bid(lp + 1))], { tick: true });
    if (!drawn.has(a.id)) d.frameOf(r.l).arcs = [draw(a)];
  } else {
    const prevP = lp - 1;
    if (prevP < 1) refuse('nothing to check against');
    const a = arc(c, prevP);
    const op = UNDO[a.op];
    d.row('check', `Check by walking back: ${said(lv.text)} ${opWords(op, amt)} is ${said(shown(prevP))}, right where we came from.`,
      [N(lv.text, 'b:' + lv.id), O(op), N(amt, 'a:' + ref.id), O('='), N(shown(prevP), 'b:' + bid(prevP))], { tick: true });
  }
  return finish(c, 'fill', asked.length === 1 ? (trailing ? 'The next number' : 'The missing number') : trailing ? 'The next numbers' : 'The hidden numbers', { kind: 'terms', boxes: answerBoxes });
}

// ── growing: the jumps change by the same step ─────────────────────────────────

function buildGrowing(input: SequenceInput, given: Ctx['given']): SequenceScene {
  const g = Math.max(...given.map((t) => t.pos));
  const asked = input.target ? [input.target] : (input.asked ?? []);
  if (asked.length === 0) refuse('nothing asked');
  if (asked.some((p) => p < g)) return buildGrowingInside(input, given, asked);
  const last = Math.max(...asked);
  if (last > MAX_GROWING || last <= g) refuse('a growing rule past the 12th term');
  const found = findRule(input, given, asked);
  const c = context(input, given, found);
  if (found.rule.kind === 'primes') return buildPrimeJumps(c, asked, g, last);
  const { d } = c;
  for (let p = 1; p <= last; p++) box(c, p, asked.includes(p) ? 'answer' : undefined);
  const B = (p: number) => c.boxes.get(p)!;
  // Every jump goes the same way, and none is nothing.
  const jumps: Q[] = [];
  for (let p = 1; p < last; p++) jumps.push(jumpAt(found.rule, p));
  const s0 = sign(jumps[0]);
  if (jumps.some((j) => sign(j) !== s0 || isZero(j))) refuse('the jumps change direction');
  const down = s0 < 0;
  const second = found.rule.second!;
  const sAmt = d.amount(second);
  const growsBy = (sign(second) > 0) !== down ? 'bigger' : 'smaller';

  const allIds = Array.from(c.boxes.values()).map((b) => b.id);
  d.move('strip', [{
    say: input.target ? `Here are the first ${g} terms. We want the ${ordinal(input.target)}.` : `Here is the pattern. We want the next ${asked.length === 1 ? 'number' : ['', 'one', 'two', 'three'][asked.length] + ' numbers'}.`,
    boxes: allIds,
  }]);

  // The given jumps, two arcs a frame.
  const givenArcs: SeqArc[] = [];
  for (let p = 1; p < g; p++) givenArcs.push(arc(c, p));
  const frames: SeqFrame[] = [];
  for (let i = 0; i < givenArcs.length; i += 2) {
    const part = givenArcs.slice(i, i + 2);
    const words = part.map((a) => opWords(a.op, a.text.slice(1)));
    frames.push({
      say: i === 0 ? `From ${said(B(1).text)}, the jumps are ${listOf(words)}.` : i + 2 >= givenArcs.length ? `Then ${listOf(words)}. The jumps are not the same.` : `Then ${listOf(words)}.`,
      arcs: part.map((a) => a.id),
    });
  }
  if (givenArcs.length <= 2) frames[frames.length - 1].say += ' The jumps are not the same.';
  d.move('rule', frames);

  // The jumps row: chips drop, then the little arcs between them.
  const chipOf = (a: SeqArc, i: number): SeqChip => ({ id: 'c' + (i + 1), arc: a.id, value: a.by, text: a.text.slice(1) });
  givenArcs.forEach((a, i) => c.chips.push(chipOf(a, i)));
  const t2: SeqArc[] = [];
  const t2arc = (from: SeqChip, to: SeqChip): SeqArc => {
    const diff = sub(to.value, from.value);
    const made: SeqArc = { id: 'k' + to.id.slice(1), from: from.id, to: to.id, op: sign(diff) > 0 ? '+' : '−', by: abs(diff), text: (sign(diff) > 0 ? '+' : '−') + d.amount(diff), tier: 2, fits: true };
    c.arcs.push(made);
    return made;
  };
  for (let i = 1; i < c.chips.length; i++) t2.push(t2arc(c.chips[i - 1], c.chips[i]));
  const chipList = c.chips.map((ch) => said(ch.text));
  d.move('rule', [
    { say: `Look at the jumps on their own: ${listOf(chipList)}.`, chips: c.chips.map((ch) => ch.id) },
    { say: `Each jump is ${said(sAmt)} ${growsBy} than the last.`, arcs: t2.map((a) => a.id) },
  ]);

  // Each new box: its jump first, then the box.
  for (let p = g + 1; p <= last; p++) {
    const prevChip = c.chips[c.chips.length - 1];
    const a = arc(c, p - 1);
    const chip: SeqChip = { id: 'c' + (c.chips.length + 1), prev: prevChip.id, value: a.by, text: a.text.slice(1) };
    c.chips.push(chip);
    const k = t2arc(prevChip, chip);
    const jf: SeqFrame = { say: `So the next jump is ${said(chip.text)}.`, chips: [chip.id], arcs: [k.id] };
    if (p === g + 1 && chip.value.d === 1) {
      const right = chip.value.n;
      const others = [2 * right - prevChip.value.n, prevChip.value.n].filter((x) => x > 0 && x !== right);
      const ch = choose(d.id, 'jump', String(right), others.map(String));
      d.ask(jf, { prompt: 'What will the next jump be?', choices: ch.choices, answer: ch.answer, ifNot: d.phrase(IF_NOT, 'n1') });
    }
    d.move('rule', [jf]);
    const v = B(p);
    const r = d.row('fill', `${said(B(p - 1).text)} ${opWords(a.op, chip.text)} is ${said(v.text)}.`,
      [N(B(p - 1).text, 'b:' + bid(p - 1)), O(a.op), N(chip.text, 'c:' + chip.id), O('='), N(v.text)]);
    const f = d.frameOf(r.l);
    f.fill = [{ box: v.id, from: [r.res] }];
    f.arcs = [a.id];
    if (p === g + 2 && v.value.d === 1) {
      const right = v.value.n;
      const ch = choose(d.id, 'fill', String(right), near(right, 10).slice(0, 2));
      d.ask(f, { prompt: `What is ${B(p - 1).text} ${opWords(a.op, chip.text)}?`, choices: ch.choices, answer: ch.answer, ifNot: d.phrase(IF_NOT, 'n2') });
    }
  }
  const values = asked.map((p) => B(p).text);
  d.move('mark', [{
    say: input.target ? `So the ${ordinal(input.target)} term is ${said(values[0])}.` : asked.length === 1 ? `So the next number is ${said(values[0])}.` : `So the next numbers are ${listOf(values.map(said))}.`,
    ringBoxes: asked.map(bid),
  }]);
  d.move('check', [{
    say: `Read the jumps back: ${listOf(c.chips.map((ch) => said(ch.text)))}. Each one is ${said(sAmt)} ${growsBy === 'bigger' ? 'more' : 'less'} than the one before.`,
    tick: true,
    lift: c.arcs.filter((a) => a.tier === 2).map((a) => 'a:' + a.id),
  }]);
  return finish(c, 'growing', input.target ? `The ${ordinal(input.target)} term` : 'The jumps grow', { kind: 'terms', boxes: asked.map(bid) });
}

/**
 * Growing, with one box hiding inside (Grade 4, "2, 6, 12, 20, ?, 42, 56"): the first run of
 * printed terms gives the jumps row, the hidden box is filled from its jump, and every printed
 * term after it is then checked with the next jump ("30 + 12 = 42"). The rule is the one that
 * fits every printed term, the ones after the box included.
 */
function buildGrowingInside(input: SequenceInput, given: Ctx['given'], asked: number[]): SequenceScene {
  const sorted = [...given].sort((a, b) => a.pos - b.pos);
  let g = 0;
  while (g < sorted.length && sorted[g].pos === g + 1) g++;
  if (asked.length !== 1 || asked[0] !== g + 1 || g < 4) refuse('a hidden box that is not right after the first run');
  const last = Math.max(...input.terms.map((t) => t.pos));
  if (last > MAX_GROWING || last < g + 2) refuse('a growing strip past the 12th term, or nothing after the box');
  for (let p = g + 2; p <= last; p++) if (!given.some((t) => t.pos === p)) refuse('a second hidden box');
  const found = findRule(input, given, asked);
  if (found.rule.kind !== 'growing') refuse('growing mode needs growing jumps');
  const c = context(input, given, found);
  const { d } = c;
  const hidden = g + 1;
  for (let p = 1; p <= last; p++) box(c, p, p === hidden ? 'answer' : undefined);
  const B = (p: number) => c.boxes.get(p)!;
  const jumps: Q[] = [];
  for (let p = 1; p < last; p++) jumps.push(jumpAt(found.rule, p));
  const s0 = sign(jumps[0]);
  if (jumps.some((j) => sign(j) !== s0 || isZero(j))) refuse('the jumps change direction');
  const down = s0 < 0;
  const second = found.rule.second!;
  const sAmt = d.amount(second);
  const growsBy = (sign(second) > 0) !== down ? 'bigger' : 'smaller';

  d.move('strip', [{
    say: d.phrase(['One box is hiding a number. The numbers before it show us the jumps.', 'A box in the middle is hiding a number. The numbers before it will show us the jumps.'], 'strip'),
    boxes: Array.from(c.boxes.values()).map((b) => b.id),
  }]);

  // The jumps we can see, two arcs a frame.
  const givenArcs: SeqArc[] = [];
  for (let p = 1; p < g; p++) givenArcs.push(arc(c, p));
  const frames: SeqFrame[] = [];
  for (let i = 0; i < givenArcs.length; i += 2) {
    const part = givenArcs.slice(i, i + 2);
    const words = part.map((a) => opWords(a.op, a.text.slice(1)));
    frames.push({
      say: i === 0 ? `From ${said(B(1).text)}, the jumps are ${listOf(words)}.` : i + 2 >= givenArcs.length ? `Then ${listOf(words)}. The jumps are not the same.` : `Then ${listOf(words)}.`,
      arcs: part.map((a) => a.id),
    });
  }
  if (givenArcs.length <= 2) frames[frames.length - 1].say += ' The jumps are not the same.';
  d.move('rule', frames);

  // The jumps row.
  givenArcs.forEach((a, i) => c.chips.push({ id: 'c' + (i + 1), arc: a.id, value: a.by, text: a.text.slice(1) }));
  const t2arc = (from: SeqChip, to: SeqChip): SeqArc => {
    const diff = sub(to.value, from.value);
    const made: SeqArc = { id: 'k' + to.id.slice(1), from: from.id, to: to.id, op: sign(diff) > 0 ? '+' : '−', by: abs(diff), text: (sign(diff) > 0 ? '+' : '−') + d.amount(diff), tier: 2, fits: true };
    c.arcs.push(made);
    return made;
  };
  const t2: SeqArc[] = [];
  for (let i = 1; i < c.chips.length; i++) t2.push(t2arc(c.chips[i - 1], c.chips[i]));
  d.move('rule', [
    { say: `Look at the jumps on their own: ${listOf(c.chips.map((ch) => said(ch.text)))}.`, chips: c.chips.map((ch) => ch.id) },
    { say: `Each jump is ${said(sAmt)} ${growsBy} than the last.`, arcs: t2.map((a) => a.id) },
  ]);

  // The next jump, then the box it fills; then each printed term after it, checked the same way.
  const step = (p: number, first: boolean): { a: SeqArc; chip: SeqChip } => {
    const prevChip = c.chips[c.chips.length - 1];
    const a = arc(c, p - 1);
    const chip: SeqChip = { id: 'c' + (c.chips.length + 1), prev: prevChip.id, value: a.by, text: a.text.slice(1) };
    c.chips.push(chip);
    const k = t2arc(prevChip, chip);
    const jf: SeqFrame = { say: first ? `So the jump into the hidden box is ${said(chip.text)}.` : `The next jump is ${said(chip.text)}.`, chips: [chip.id], arcs: [k.id] };
    if (first) {
      // The jump after it, and the jump before it again: exact amounts, printed the strip's way.
      const right = d.amount(chip.value);
      const others = [sub(mul(q(2), chip.value), prevChip.value), prevChip.value]
        .filter((x) => sign(x) > 0 && !eq(x, chip.value))
        .map((x) => d.amount(x));
      const ch = choose(d.id, 'jump', right, others);
      d.ask(jf, { prompt: 'What will the next jump be?', choices: ch.choices, answer: ch.answer, ifNot: d.phrase(IF_NOT, 'n1') });
    }
    d.move('rule', [jf]);
    return { a, chip };
  };
  {
    const { a, chip } = step(hidden, true);
    const v = B(hidden);
    const r = d.row('fill', `${said(B(hidden - 1).text)} ${opWords(a.op, chip.text)} is ${said(v.text)}.`,
      [N(B(hidden - 1).text, 'b:' + bid(hidden - 1)), O(a.op), N(chip.text, 'c:' + chip.id), O('='), N(v.text)]);
    const f = d.frameOf(r.l);
    f.fill = [{ box: v.id, from: [r.res] }];
    f.arcs = [a.id];
  }
  d.move('mark', [{ say: `So the missing number is ${said(B(hidden).text)}.`, ringBoxes: [bid(hidden)] }]);
  for (let p = hidden + 1; p <= last; p++) {
    const { a, chip } = step(p, false);
    const lead = p === hidden + 1 ? 'Test it with the number after it: ' : 'And again: ';
    const r = d.row('check', `${lead}${said(B(p - 1).text)} ${opWords(a.op, chip.text)} is ${said(B(p).text)}. It fits.`,
      [N(B(p - 1).text, 'b:' + bid(p - 1)), O(a.op), N(chip.text, 'c:' + chip.id), O('='), N(B(p).text, 'b:' + bid(p))], { tick: true });
    d.frameOf(r.l).arcs = [a.id];
  }
  return finish(c, 'growing', 'The missing number', { kind: 'terms', boxes: [bid(hidden)] });
}

/**
 * Number round three: the jumps are the prime numbers in order (design/living-maths/boards/
 * number-round3.md). The strip and its arcs, the jumps row, which is the primes; each new jump is
 * the next prime (the odd numbers passed over are said with a factor pair), then its box.
 */
function buildPrimeJumps(c: Ctx, asked: number[], g: number, last: number): SequenceScene {
  const { d, input } = c;
  for (let p = 1; p <= last; p++) box(c, p, asked.includes(p) ? 'answer' : undefined);
  const B = (p: number) => c.boxes.get(p)!;
  const drops = sign(c.found.rule.step) < 0;
  const word = drops ? 'drops' : 'jumps';
  const allIds = Array.from(c.boxes.values()).map((b) => b.id);
  d.move('strip', [{
    say: input.target ? `Here are the first ${g} terms. We want the ${ordinal(input.target)}.` : `Here is the pattern. We want the next ${asked.length === 1 ? 'number' : ['', 'one', 'two', 'three'][asked.length] + ' numbers'}.`,
    boxes: allIds,
  }]);
  const givenArcs: SeqArc[] = [];
  for (let p = 1; p < g; p++) givenArcs.push(arc(c, p));
  const frames: SeqFrame[] = [];
  for (let i = 0; i < givenArcs.length; i += 2) {
    const part = givenArcs.slice(i, i + 2);
    const words = part.map((a) => opWords(a.op, a.text.slice(1)));
    frames.push({ say: i === 0 ? `From ${said(B(1).text)}, the ${word} are ${listOf(words)}.` : `Then ${listOf(words)}.`, arcs: part.map((a) => a.id) });
  }
  frames[frames.length - 1].say += ` The ${word} are not the same.`;
  d.move('rule', frames);
  givenArcs.forEach((a, i) => c.chips.push({ id: 'c' + (i + 1), arc: a.id, value: a.by, text: a.text.slice(1) }));
  const chipList = c.chips.map((ch) => said(ch.text));
  d.move('rule', [
    { say: `Look at the ${word} on their own: ${listOf(chipList)}.`, chips: c.chips.map((ch) => ch.id) },
    { say: `They are the prime numbers, in order. A prime has just two factors, 1 and itself.` },
  ]);
  for (let p = g + 1; p <= last; p++) {
    const prevChip = c.chips[c.chips.length - 1];
    const a = arc(c, p - 1);
    const chip: SeqChip = { id: 'c' + (c.chips.length + 1), prev: prevChip.id, value: a.by, text: a.text.slice(1) };
    if (a.by.d !== 1 || prevChip.value.d !== 1) refuse('a prime jump that is not a whole number');
    c.chips.push(chip);
    // The odd numbers passed over, each with a factor pair ("9 is 3 times 3").
    const passed: string[] = [];
    for (let k = prevChip.value.n + 1; k < a.by.n; k++) {
      if (k % 2 === 0 || isPrime(k)) continue;
      let f = 3;
      while (k % f !== 0) f++;
      passed.push(`${k} is ${f} times ${k / f}`);
    }
    const jf: SeqFrame = {
      say: `The next prime after ${said(prevChip.text)} is ${said(chip.text)}.` + (passed.length ? ` Not ${listOf(passed.map((x) => x.split(' ')[0]))}: ${listOf(passed)}.` : ''),
      chips: [chip.id],
    };
    if (p === g + 1) {
      const right = chip.value.n;
      const others = [prevChip.value.n + 2, prevChip.value.n + 1].filter((x) => x > 0 && x !== right);
      const ch = choose(d.id, 'prime', String(right), others.map(String));
      d.ask(jf, { prompt: `What is the next prime after ${prevChip.text}?`, choices: ch.choices, answer: ch.answer, ifNot: d.phrase(IF_NOT, 'n1') });
    }
    d.move('rule', [jf]);
    const v = B(p);
    const r = d.row('fill', `${said(B(p - 1).text)} ${opWords(a.op, chip.text)} is ${said(v.text)}.`,
      [N(B(p - 1).text, 'b:' + bid(p - 1)), O(a.op), N(chip.text, 'c:' + chip.id), O('='), N(v.text)]);
    const f = d.frameOf(r.l);
    f.fill = [{ box: v.id, from: [r.res] }];
    f.arcs = [a.id];
    if (p === g + 2 && v.value.d === 1) {
      const right = v.value.n;
      const ch = choose(d.id, 'fill', String(right), near(right, 10).slice(0, 2));
      d.ask(f, { prompt: `What is ${B(p - 1).text} ${opWords(a.op, chip.text)}?`, choices: ch.choices, answer: ch.answer, ifNot: d.phrase(IF_NOT, 'n2') });
    }
  }
  const values = asked.map((p) => B(p).text);
  d.move('mark', [{
    say: input.target ? `So the ${ordinal(input.target)} term is ${said(values[0])}.` : asked.length === 1 ? `So the next number is ${said(values[0])}.` : `So the next numbers are ${listOf(values.map(said))}.`,
    ringBoxes: asked.map(bid),
  }]);
  d.move('check', [{
    say: `Read the ${word} back: ${listOf(c.chips.map((ch) => said(ch.text)))}. The prime numbers in order, none left out.`,
    tick: true,
    lift: c.chips.map((ch) => 'c:' + ch.id),
  }]);
  return finish(c, 'growing', input.target ? `The ${ordinal(input.target)} term` : 'The jumps are primes', { kind: 'terms', boxes: asked.map(bid) });
}

// ── far: a far-away term, add rule, squeezed strip ─────────────────────────────

function buildFar(input: SequenceInput, given: Ctx['given']): SequenceScene {
  const N_ = input.target;
  if (!N_ || N_ > MAX_FAR) refuse('a far term out of range');
  const gp = given.map((t) => t.pos).sort((a, b) => a - b);
  const lastGiven = gp[gp.length - 1];
  if (N_ <= lastGiven) refuse('the target is already given');
  const found = findRule(input, given, [N_]);
  if (found.rule.kind !== 'add') refuse('far terms need an add rule');
  const p = input.startPos ?? 1;
  if (!gp.includes(p)) refuse('the lesson counts from a term it does not show');
  const c = context(input, given, found);
  const { d } = c;
  // Shown: up to three terms ending at the start (or the first three).
  const shownPos = p === 1 ? gp.filter((x) => x <= 3) : gp.filter((x) => x >= p - 2 && x <= p);
  if (shownPos.length < 2 || shownPos.some((x, i) => i > 0 && x !== shownPos[i - 1] + 1)) refuse('not enough neighbouring terms to show');
  for (const x of shownPos) box(c, x);
  const target = box(c, N_, 'answer');
  const start = c.boxes.get(p)!;
  c.tagged.add(start.id);
  c.tagged.add(target.id);
  const B = (x: number) => c.boxes.get(x)!;
  const step = found.rule.step;
  const up = sign(step) > 0;
  const amt = d.amount(step);
  const k = N_ - p;
  const J = mul(q(k), abs(step));
  const Jt = d.amount(J);
  const v = target.value;
  if (v.n < 0) refuse('the far term is below zero');
  const ct = input.counted;
  if (ct) {
    // Counted from a number: the strip starts at the nearest number of that kind, 2 apart.
    if (p !== 1 || !eq(start.value, q(nearestOfKind(ct))) || !eq(step, q(ct.dir === 'before' ? -2 : 2))) refuse('the strip does not count from the number');
  }
  const off = input.offsets;
  if (off) {
    // Steps from the start: the 1st of the other kind is 1 away, then 2 apart.
    if (ct || p !== 1 || off.startKind === off.kind || !eq(start.value, q(1)) || !eq(step, q(2))) refuse('the strip does not count steps from the start');
  }
  const word = off?.dir === 'before' ? 'less' : 'more';
  const named = ct ? `the ${ordinal(N_)} ${ct.kind} number ${ct.dir} ${ct.from}` : `the ${ordinal(N_)} term`;
  d.move('strip', [{
    say: off ? `Call ${off.startSaid} the start. The 1st ${off.kind} number ${off.dir} it is 1 ${word} than the start, the 2nd is 3 ${word}, the 3rd is 5 ${word}. We want the ${ordinal(N_)}.` : ct ? `The 1st ${ct.kind} number ${ct.dir} ${ct.from} is ${said(start.text)}. Here are the first few, 2 apart. We want the ${ordinal(N_)}.` : p === 1 ? `Here are the first ${gp.length >= 3 ? gp.length : 'few'} terms. We want the ${ordinal(N_)}.` : `Here are some of the terms. We want the ${ordinal(N_)}.`,
    boxes: [...shownPos.map(bid), target.id],
    tags: [start.id, target.id],
  }]);
  const ruleArcs = shownPos.slice(0, -1).map((x) => arc(c, x));
  const rf: SeqFrame = { say: up ? `Plus ${said(amt)}, every time.` : `Take away ${said(amt)}, every time.`, arcs: ruleArcs.map((a) => a.id) };
  if (input.statedJump && given.length < 3) {
    rf.say = up ? `The question says it goes up by ${said(amt)} each time.` : `The question says it goes down by ${said(amt)} each time.`;
  } else if (step.d === 1) {
    const j = abs(step).n;
    const a = B(shownPos[0]).value;
    const others = [j - 1, j + 1].filter((x) => x > 0);
    const ch = choose(d.id, 'rule', `${up ? 'plus' : 'take away'} ${j}`, others.map((x) => `${up ? 'plus' : 'take away'} ${x}`));
    const replies: Record<number, string> = {};
    const shows: SeqAsk['shows'] = {};
    if (a.d === 1) {
      others.forEach((x, i) => {
        const at = ch.at(i);
        const lands = up ? a.n + x : a.n - x;
        if (at < 0 || lands < 0) return;
        replies[at] = `${a.n} ${up ? 'plus' : 'take away'} ${x} is ${lands}, not ${B(shownPos[1]).text}.`;
        shows[at] = { kind: 'ghostJump', from: bid(shownPos[0]), next: bid(shownPos[1]), text: (up ? '+' : '−') + x, lands: String(lands) };
      });
    }
    d.ask(rf, { prompt: `How much does it go ${up ? 'up' : 'down'} each time?`, choices: ch.choices, answer: ch.answer, ifNot: d.phrase(IF_NOT, 'n1'), replies, shows });
  }
  d.move('rule', [rf]);
  const run: SeqRun = { id: 'run', from: start.id, to: target.id, jumps: k, each: ruleArcs[0].text, total: (up ? '+' : '−') + Jt };
  d.move('rule', [{ say: d.phrase(['We will not write every term. Let\'s count the jumps instead.', 'Writing every term would take ages. Let\'s count the jumps instead.'], 'run'), run: true }]);
  // How many jumps.
  const cr = p === 1
    ? d.row('count', `The jumps are one fewer than the place: ${N_} take away 1 is ${k}.`, [N(String(N_), 'tag:' + target.id), O('−'), N('1', 'tag:' + start.id), O('='), N(String(k))], { runLabel: 'count' })
    : d.row('count', `From the ${ordinal(p)} term to the ${ordinal(N_)} is ${N_} take away ${p}: ${k} jumps.`, [N(String(N_), 'tag:' + target.id), O('−'), N(String(p), 'tag:' + start.id), O('='), N(String(k))], { runLabel: 'count' });
  {
    const f = d.frameOf(cr.l);
    const over = add(start.value, mul(q(k + 1), step));
    const ch = choose(d.id, 'count', String(k), [String(k + 1), String(k - 1)].filter((x) => Number(x) > 0));
    const replies: Record<number, string> = {};
    const shows: SeqAsk['shows'] = {};
    const i = ch.at(0);
    const overText = printQ(over, c.style);
    if (i >= 0 && overText !== null) {
      replies[i] = `${k + 1} jumps lands on the ${ordinal(p + k + 1)} term. The jumps are one fewer than the place.`;
      shows[i] = { kind: 'overshoot', jumps: k + 1, tag: ordinal(p + k + 1), value: overText };
      if (p !== 1) replies[i] = `${k + 1} jumps from the ${ordinal(p)} term lands on the ${ordinal(p + k + 1)}.`;
    }
    d.ask(f, { prompt: `How many jumps from the ${ordinal(p)} term to the ${ordinal(N_)}?`, choices: ch.choices, answer: ch.answer, ifNot: d.phrase(IF_NOT, 'n2'), replies, shows });
  }
  const mr = d.row('multiply', `${k} jumps of ${said(amt)} is ${k} times ${said(amt)}, which is ${said(Jt)}.`,
    [N(String(k), cr.res), O('×'), N(amt, 'a:' + ruleArcs[0].id), O('='), N(Jt)], { runLabel: 'total' });
  const fr = d.row('fill', off
    ? `Start at ${said(start.text)} and add ${said(Jt)}. That makes ${said(target.text)}: the ${ordinal(N_)} ${off.kind} number ${off.dir} the start is ${said(target.text)} ${word} than the start.`
    : up
    ? `Start at ${said(start.text)} and add ${said(Jt)}. That makes ${said(target.text)}, so ${named} is ${said(target.text)}.`
    : `Start at ${said(start.text)} and take away ${said(Jt)}. That makes ${said(target.text)}, so ${named} is ${said(target.text)}.`,
  [N(start.text, 'b:' + start.id), O(up ? '+' : '−'), N(Jt, mr.res), O('='), N(target.text)], { ringBoxes: [target.id] });
  d.frameOf(fr.l).fill = [{ box: target.id, from: [fr.res] }];
  // Check on a term we can see.
  const a0 = B(shownPos[0]);
  const t = B(shownPos[shownPos.length - 1]);
  const m = t.pos - a0.pos;
  d.row('check', `Test the idea: ${said(a0.text)} ${up ? 'plus' : 'take away'} ${m} jumps of ${said(amt)} is ${said(t.text)}, and ${said(t.text)} is already on the strip.`,
    [N(a0.text, 'b:' + a0.id), O(up ? '+' : '−'), N(String(m), `hops:${a0.id}:${t.id}`), O('×'), N(amt, 'a:' + ruleArcs[0].id), O('='), N(t.text, 'b:' + t.id)], { tick: true });
  if (off) return finish(c, 'far', `The ${ordinal(N_)} ${off.kind} number ${off.dir} ${off.start}: how far`, { kind: 'terms', boxes: [target.id] }, { run, offsets: off });
  return finish(c, 'far', ct ? `The ${ordinal(N_)} ${ct.kind} number ${ct.dir} ${ct.from}` : `The ${ordinal(N_)} term`, { kind: 'terms', boxes: [target.id] }, ct ? { run, counted: ct } : { run });
}

// ── sum: pair the ends ────────────────────────────────────────────────────────

function firstNTerms(kind: 'natural' | 'even' | 'odd'): Ctx['given'] {
  const start = kind === 'even' ? 2 : 1;
  const step = kind === 'natural' ? 1 : 2;
  return [0, 1, 2].map((i) => ({ pos: i + 1, text: String(start + i * step), value: q(start + i * step) }));
}

function buildSum(input: SequenceInput, given: Ctx['given']): SequenceScene {
  const found = (() => {
    const f = findRule(input, given, []);
    if (f.rule.kind !== 'add') refuse('sums need an add rule');
    return f;
  })();
  const c = context(input, given, found);
  const { d } = c;
  const step = found.rule.step;
  const up = sign(step) > 0;
  const amt = d.amount(step);
  // How many terms.
  let n = input.count;
  let endGiven: { text: string; value: Q } | null = null;
  if (input.end !== undefined) {
    const v = parseTerm(input.end);
    if (!v) refuse('the last term is not a number');
    const k = div(sub(v, found.first), step);
    if (k.d !== 1 || k.n < 1) refuse('the last term is not on the sequence');
    if (n !== undefined && n !== k.n + 1) refuse('the count and the last term disagree');
    n = k.n + 1;
    endGiven = { text: input.end, value: v };
  }
  if (!n || n < 4 || n > MAX_SUM) refuse('a sum of a count out of range');
  const gp = given.map((g) => g.pos).sort((a, b) => a - b);
  if (gp.some((x, i) => x !== i + 1)) refuse('the given terms are not the first ones in a row');
  if (gp.length > n) refuse('more terms given than counted');
  if (endGiven) given.push({ pos: n, text: endGiven.text, value: endGiven.value });
  const all = n <= 6;
  const shownGiven = gp.filter((x) => x <= 3);
  // Boxes.
  for (const x of shownGiven) box(c, x);
  const B = (x: number) => box(c, x);
  const last = B(n);
  const first = B(1);
  c.tagged.add(first.id);
  c.tagged.add(last.id);
  const unit = input.unit ?? 'terms';
  const stripIds = [...shownGiven.map(bid), last.id];
  if (all) for (let x = 1; x <= n; x++) if (!stripIds.includes(bid(x))) stripIds.splice(x - 1, 0, B(x).id);
  const ordered = Array.from(new Set(stripIds)).sort((a, b) => Number(a.slice(1)) - Number(b.slice(1)));
  const knownN = !endGiven;
  const opening = input.firstN
    ? `Here are the first ${n} ${input.firstN} numbers: ${listOf(given.map((g) => g.text))} and so on. We want them all added together.`
    : endGiven
      ? `Here is the pattern, from ${said(first.text)} ${up ? 'up' : 'down'} to ${said(endGiven.text)}. We want them all added together.`
      : (gp.length === 1 ? 'Here is the first one.' : `Here are the first ${gp.length} ${unit}.`) + ` We want all ${n} ${unit} added together.`;
  d.move('strip', [{ say: opening, boxes: ordered, tags: knownN ? [first.id, last.id] : [first.id] }]);

  // The rule.
  const a1 = gp.length >= 2 || input.firstN ? arc(c, 1) : null;
  if (gp.length >= 2 || input.firstN) {
    const ruleArcs = shownGiven.slice(0, -1).map((x) => arc(c, x));
    d.move('rule', [{
      say: input.firstN
        ? `Each number is ${said(amt)} more than the one before.`
        : shownGiven.length >= 3
          ? up
            ? `${said(B(2).text)} take away ${said(B(1).text)} is ${said(amt)}, and ${said(B(3).text)} take away ${said(B(2).text)} is ${said(amt)}. Each one has ${said(amt)} more.`
            : `${said(B(1).text)} take away ${said(B(2).text)} is ${said(amt)}, and ${said(B(2).text)} take away ${said(B(3).text)} is ${said(amt)}. Each one has ${said(amt)} less.`
          : `Each one has ${said(amt)} ${up ? 'more' : 'less'}.`,
      arcs: ruleArcs.map((a) => a.id),
    }]);
  }
  // One term and a stated jump: the second box from the jump.
  let jumpArc = a1;
  if (gp.length === 1) {
    if (!input.statedJump) refuse('one term and no jump');
    const b2 = B(2);
    const a = arc(c, 1);
    jumpArc = a;
    const r = d.row('fill', `Each one is ${said(amt)} more: ${said(first.text)} plus ${said(amt)} is ${said(b2.text)}.`,
      [N(first.text, 'b:' + first.id), O('+'), N(amt, 'q:jump'), O('='), N(b2.text)]);
    const f = d.frameOf(r.l);
    if (!ordered.includes(b2.id)) f.boxes = [b2.id];
    f.fill = [{ box: b2.id, from: [r.res] }];
    f.arcs = [a.id];
    f.arcFrom = { [a.id]: ['q:jump'] };
  }
  const J = jumpArc!;
  // The last term (or the count).
  if (input.firstN) {
    const lt = last.text;
    // A short strip shows every box: the ones between the first three and the last fill forwards
    // (without this they stayed empty and the pairs read boxes that were never filled).
    if (all) {
      for (let x = gp.length + 1; x < n; x++) {
        const a = arc(c, x - 1);
        const v = B(x);
        const r = d.row('fill', `${said(B(x - 1).text)} ${opWords(a.op, amt)} is ${said(v.text)}.`, [N(B(x - 1).text, 'b:' + bid(x - 1)), O(a.op), N(amt, 'a:' + J.id), O('='), N(v.text)]);
        const f = d.frameOf(r.l);
        f.fill = [{ box: v.id, from: [r.res] }];
        f.arcs = [a.id];
      }
    }
    if (input.firstN === 'natural') {
      d.move('fill', [{ say: `The last of the first ${n} natural numbers is ${n} itself.`, fill: [{ box: last.id, from: ['tag:' + last.id] }] }]);
    } else if (input.firstN === 'even') {
      const r = d.row('fill', `The ${ordinal(n)} even number is 2 times ${n}: ${lt}.`, [N('2', 'a:' + J.id), O('×'), N(String(n), 'tag:' + last.id), O('='), N(lt)]);
      d.frameOf(r.l).fill = [{ box: last.id, from: [r.res] }];
    } else {
      const r = d.row('fill', `The ${ordinal(n)} odd number is 2 times ${n}, take away 1: ${lt}.`,
        [N('2', 'a:' + J.id), O('×'), N(String(n), 'tag:' + last.id), O('−'), N('1', 'b:' + first.id), O('='), N(lt)]);
      d.frameOf(r.l).fill = [{ box: last.id, from: [r.res] }];
    }
  } else if (endGiven) {
    // Count the terms from the last one.
    const c1 = up ? sub(last.value, first.value) : sub(first.value, last.value);
    const ct = d.amount(c1);
    const k = n - 1;
    const r1 = up
      ? d.row('count', `From ${said(first.text)} up to ${said(last.text)} is a climb of ${said(ct)}.`, [N(last.text, 'b:' + last.id), O('−'), N(first.text, 'b:' + first.id), O('='), N(ct)])
      : d.row('count', `From ${said(first.text)} down to ${said(last.text)} is a drop of ${said(ct)}.`, [N(first.text, 'b:' + first.id), O('−'), N(last.text, 'b:' + last.id), O('='), N(ct)]);
    const r2 = d.row('count', `In jumps of ${said(amt)}, that is ${k} jumps.`, [N(ct, r1.res), O('÷'), N(amt, 'a:' + J.id), O('='), N(String(k))]);
    const r3 = d.row('count', `${k} jumps means ${k} plus 1, so ${n} ${unit}.`, [N(String(k), r2.res), O('+'), C('1'), O('='), N(String(n))], { tags: [last.id] });
    const ch = choose(d.id, 'count', String(n), [String(k), String(n + 1)]);
    d.ask(d.frameOf(r3.l), { prompt: `${k} jumps. How many ${unit} is that?`, choices: ch.choices, answer: ch.answer, ifNot: d.phrase(IF_NOT, 'n2'), replies: { [ch.at(0)]: `${k} jumps join ${n} ${unit}: there is one more ${unit === 'terms' ? 'term' : unit.replace(/s$/, '')} than jumps.` } });
  } else if (all) {
    // Every box fits: fill forwards.
    for (let x = gp.length + 1; x <= n; x++) {
      if (x === 2 && gp.length === 1) continue;
      const a = arc(c, x - 1);
      const v = B(x);
      const r = d.row('fill', `${said(B(x - 1).text)} ${opWords(a.op, amt)} is ${said(v.text)}.`, [N(B(x - 1).text, 'b:' + bid(x - 1)), O(a.op), N(amt, 'a:' + J.id), O('='), N(v.text)]);
      const f = d.frameOf(r.l);
      f.fill = [{ box: v.id, from: [r.res] }];
      f.arcs = [a.id];
    }
  } else {
    // The far route: count the jumps to the last term.
    const k = n - 1;
    const Jv = mul(q(k), abs(step));
    const Jt = d.amount(Jv);
    d.move('rule', [{ say: 'For the shortcut we need the last one first.', run: true }]);
    const cr = d.row('count', `The jumps are one fewer than the place: ${n} take away 1 is ${k}.`, [N(String(n), 'tag:' + last.id), O('−'), N('1', 'tag:' + first.id), O('='), N(String(k))], { runLabel: 'count' });
    const over = add(first.value, mul(q(n), step));
    const overText = printQ(over, c.style);
    const ch = choose(d.id, 'count', String(k), [String(n), String(n + 1)]);
    const replies: Record<number, string> = {};
    const shows: SeqAsk['shows'] = {};
    if (overText !== null && ch.at(0) >= 0) {
      replies[ch.at(0)] = `${n} jumps lands on the ${ordinal(n + 1)}. The jumps are one fewer than the place.`;
      shows[ch.at(0)] = { kind: 'overshoot', jumps: n, tag: ordinal(n + 1), value: overText };
    }
    d.ask(d.frameOf(cr.l), { prompt: `How many jumps of ${said(amt)} from the 1st to the ${ordinal(n)}?`, choices: ch.choices, answer: ch.answer, ifNot: d.phrase(IF_NOT, 'n2'), replies, shows });
    const mr = d.row('multiply', `${k} jumps of ${said(amt)} is ${said(Jt)}.`, [N(String(k), cr.res), O('×'), N(amt, 'a:' + J.id), O('='), N(Jt)], { runLabel: 'total' });
    const fr = d.row('fill', `${said(first.text)} ${up ? 'plus' : 'take away'} ${said(Jt)} is ${said(last.text)}, so the ${ordinal(n)} is ${said(last.text)}.`,
      [N(first.text, 'b:' + first.id), O(up ? '+' : '−'), N(Jt, mr.res), O('='), N(last.text)]);
    d.frameOf(fr.l).fill = [{ box: last.id, from: [fr.res] }];
    c.run = { id: 'run', from: first.id, to: last.id, jumps: k, each: J.text, total: (up ? '+' : '−') + Jt };
  }
  // Step back from the last term (squeezed strips only).
  const sec = B(n - 1);
  if (!all) {
    const a = arc(c, n - 1);
    const op = UNDO[a.op];
    const r = d.row('fill', `Step back from ${said(last.text)} to see the one before it: ${said(last.text)} ${opWords(op, amt)} is ${said(sec.text)}.`,
      [N(last.text, 'b:' + last.id), O(op), N(amt, 'a:' + J.id), O('='), N(sec.text)]);
    const f = d.frameOf(r.l);
    f.boxes = [sec.id];
    f.fill = [{ box: sec.id, from: [r.res] }];
    f.arcs = [a.id];
  }
  // Pairs.
  const S = add(first.value, last.value);
  const St = printOrRefuse(S, c.style);
  const pairOf = (i: number): SeqPair => {
    const a = B(i);
    const b = B(n + 1 - i);
    const made: SeqPair = { id: 'p' + i, a: a.id, b: b.id, sum: add(a.value, b.value), text: printOrRefuse(add(a.value, b.value), c.style) };
    c.pairs.push(made);
    return made;
  };
  const p1 = pairOf(1);
  d.row('pair', `Pair the first with the last: ${said(first.text)} plus ${said(last.text)} is ${said(St)}.`,
    [N(first.text, 'b:' + first.id), O('+'), N(last.text, 'b:' + last.id), O('='), N(St)], { pairs: [p1.id] });
  const second = B(2);
  const p2 = pairOf(2);
  const pairsCount = Math.floor(n / 2);
  const pr2 = d.row('pair', `${said(second.text)} plus ${said(sec.text)} is ${said(St)} as well. Every pair, working inwards, makes ${said(St)}.`,
    [N(second.text, 'b:' + second.id), O('+'), N(sec.text, 'b:' + sec.id), O('='), N(St)], { pairs: [p2.id], ...(pairsCount > 2 && !all ? { faint: true } : {}) });
  {
    const ch = choose(d.id, 'pair', `${St} again`, [`more than ${St}`, `less than ${St}`]);
    d.ask(d.frameOf(pr2.l), { prompt: `What will ${said(second.text)} and ${said(sec.text)} make?`, choices: ch.choices, answer: ch.answer, ifNot: `One goes up by ${said(amt)} and the other comes down by ${said(amt)}, so the pair stays the same.` });
  }
  if (all && pairsCount > 2) {
    const p3 = pairOf(3);
    d.move('pair', [{ say: `And ${said(B(3).text)} with ${said(B(n - 2).text)} makes ${said(St)} too.`, pairs: [p3.id] }]);
  }
  // How many pairs.
  const odd = n % 2 === 1;
  const mid = odd ? B((n + 1) / 2) : null;
  if (mid) { mid.role = 'middle'; c.tagged.add(mid.id); }
  const pc = odd
    ? d.row('count', `${n} ${unit} make ${pairsCount} pairs, with one left in the middle.`, [O('('), N(String(n), 'tag:' + last.id), O('−'), C('1'), O(')'), O('÷'), C('2'), O('='), N(String(pairsCount))],
      mid && !all ? { boxes: [mid.id], tags: [mid.id] } : mid ? { tags: [mid.id] } : {})
    : d.row('count', `${n} ${unit} make ${pairsCount} pairs.`, [N(String(n), 'tag:' + last.id), O('÷'), C('2'), O('='), N(String(pairsCount))]);
  const P = mul(q(pairsCount), S);
  const Pt = printOrRefuse(P, c.style);
  const T = mid ? add(P, mid.value) : P;
  const Tt = printOrRefuse(T, c.style);
  const pm = d.row(odd ? 'multiply' : 'result', odd ? `${pairsCount} pairs of ${said(St)} is ${said(Pt)}.` : `${pairsCount} pairs of ${said(St)} is ${said(Pt)}. So the total is ${said(Pt)}.`,
    [N(String(pairsCount), pc.res), O('×'), N(St, 'p:' + p1.id), O('='), N(Pt)], odd ? {} : { ringRow: true });
  if (mid) {
    const mt = mid.text;
    const fromBox = mid.given;
    const mr = d.row('middle', `The middle one sits halfway between ${said(first.text)} and ${said(last.text)}, so it is half of ${said(St)}: ${said(mt)}.`,
      [N(St, 'p:' + p1.id), O('÷'), C('2'), O('='), fromBox ? N(mt, 'b:' + mid.id) : N(mt)]);
    if (!fromBox) d.frameOf(mr.l).fill = [{ box: mid.id, from: [mr.res] }];
    d.row('result', `${said(Pt)} plus ${said(mt)} is ${said(Tt)}. So the total is ${said(Tt)}.`,
      [N(Pt, pm.res), O('+'), N(mt, 'b:' + mid.id), O('='), N(Tt)], { ringRow: true });
  }
  const resultKey = `L${d.lines.length - 1}:t${(d.lines[d.lines.length - 1].tokens ?? []).length - 1}`;
  if (input.firstN === 'odd') {
    d.row('check', `Check with the odd numbers' own rule: ${n} times ${n} is ${said(Tt)} too.`,
      [N(String(n), 'tag:' + last.id), O('×'), N(String(n), 'tag:' + last.id), O('='), N(Tt, resultKey)], { tick: true });
  } else {
    d.row('check', `Check another way: write the list twice and halve. ${n} times ${said(St)}, halved, is ${said(Tt)} too.`,
      [N(String(n), 'tag:' + last.id), O('×'), N(St, 'p:' + p1.id), O('÷'), C('2'), O('='), N(Tt, resultKey)], { tick: true });
  }
  const scene = finish(c, 'sum', input.firstN ? `The sum of the first ${n} ${input.firstN} numbers` : `The total of ${n} ${unit}`, { kind: 'sum', boxes: [] }, {
    count: n,
    ...(input.firstN ? { firstN: input.firstN } : {}),
    ...(c.run ? { run: c.run } : {}),
  });
  scene.expect = { values: [T], printed: [Tt] };
  return scene;
}

// ── odd: the one number that spoils the pattern ─────────────────────────────────

function buildOdd(input: SequenceInput, given: Ctx['given']): SequenceScene {
  if (given.length < 5 || input.terms.some((t) => 'gap' in t)) refuse('odd one out needs 5 terms and no gaps');
  const sorted = [...given].sort((a, b) => a.pos - b.pos);
  if (sorted.some((t, i) => t.pos !== i + 1)) refuse('the terms are not in a row');
  // Exactly one term whose replacement makes every jump equal.
  const fixes: Array<{ j: number; found: FoundRule }> = [];
  for (let j = 0; j < sorted.length; j++) {
    const rest = sorted.filter((_, i) => i !== j).map((t) => ({ pos: t.pos, value: t.value }));
    const found = theRule(rest, [sorted[j].pos], { growingTaught: false });
    if (found && found.rule.kind === 'add' && !eq(valueAt(found.rule, found.first, sorted[j].pos), sorted[j].value)) fixes.push({ j, found });
  }
  if (fixes.length !== 1) refuse('not exactly one number spoils the pattern');
  const { j, found } = fixes[0];
  const oddPos = sorted[j].pos;
  // The box keeps the question's number; the rule's value is the fix.
  const c = context(input, given.filter((g) => g.pos !== oddPos), found);
  c.given = given;
  const { d } = c;
  const n = sorted.length;
  for (let p = 1; p <= n; p++) {
    if (p === oddPos) {
      c.boxes.set(p, { id: bid(p), pos: p, value: sorted[j].value, text: sorted[j].text, given: true, role: 'odd' });
    } else box(c, p);
  }
  const B = (p: number) => c.boxes.get(p)!;
  const fixV = valueAt(found.rule, found.first, oddPos);
  const fixT = printOrRefuse(fixV, c.style);
  const step = found.rule.step;
  const up = sign(step) > 0;
  const amt = d.amount(step);
  d.move('strip', [{ say: 'One of these numbers does not fit. Let\'s find the rule first.', boxes: Array.from(c.boxes.values()).map((b) => b.id) }]);
  // Arcs left to right: fitting ones two at a time, breaking ones alone.
  const ruleArc = (p: number) => {
    const a = c.boxes.get(p)!;
    const b = c.boxes.get(p + 1)!;
    const fits = eq(sub(b.value, a.value), step);
    const diff = sub(b.value, a.value);
    if (isZero(diff)) refuse('two equal neighbours');
    const op: SeqOp = sign(diff) > 0 ? '+' : '−';
    const made: SeqArc = { id: 'a' + p, from: a.id, to: b.id, op, by: abs(diff), text: op + d.amount(diff), tier: 1, fits };
    c.arcs.push(made);
    return made;
  };
  const arcsAll: SeqArc[] = [];
  for (let p = 1; p < n; p++) arcsAll.push(ruleArc(p));
  const frames: SeqFrame[] = [];
  let seen = false;
  for (let i = 0; i < arcsAll.length;) {
    const a = arcsAll[i];
    if (!a.fits) {
      const lo = c.boxes.get(i + 1)!;
      const hi = c.boxes.get(i + 2)!;
      frames.push({ say: `${said(hi.text)} take away ${said(lo.text)} is ${said(a.text.slice(1))}, not ${said(amt)}. Something is off here.`, arcs: [a.id] });
      i++;
      continue;
    }
    const group = [a];
    if (arcsAll[i + 1]?.fits) group.push(arcsAll[i + 1]);
    frames.push({ say: seen ? (up ? `Plus ${said(amt)} again.` : `Take away ${said(amt)} again.`) : up ? `The rule seems to be plus ${said(amt)}.` : `The rule seems to be take away ${said(amt)}.`, arcs: group.map((x) => x.id) });
    seen = true;
    i += group.length;
  }
  if (!seen) refuse('no jump fits the rule');
  d.move('rule', frames);
  const odd = B(oddPos);
  const neighbours = [oddPos - 1, oddPos + 1].filter((p) => p >= 1 && p <= n).map((p) => B(p).text);
  const sf: SeqFrame = { say: oddPos === 1 || oddPos === n ? `${said(odd.text)} spoils it: its jump is off.` : `${said(odd.text)} spoils it: both its jumps are off.`, strike: odd.id };
  {
    const ch = choose(d.id, 'odd', odd.text, neighbours);
    d.ask(sf, { prompt: 'Which number is spoiling the pattern?', choices: ch.choices, answer: ch.answer, ifNot: `Look for the jumps that are not ${said(amt)}.` });
  }
  d.move('mark', [sf]);
  // The fix, from the box before (or after, when the odd one is first).
  const fitting = arcsAll.find((a) => a.fits)!;
  const fixedArcs: SeqArc[] = [];
  if (oddPos > 1) fixedArcs.push(arc(c, oddPos - 1, { fixed: fixV }));
  if (oddPos < n) fixedArcs.push(arc(c, oddPos, { fixed: fixV }));
  const fr = oddPos > 1
    ? d.row('fill', `What should stand there? ${said(B(oddPos - 1).text)} ${opWords(up ? '+' : '−', amt)} is ${said(fixT)}.`,
      [N(B(oddPos - 1).text, 'b:' + bid(oddPos - 1)), O(up ? '+' : '−'), N(amt, 'a:' + fitting.id), O('='), N(fixT)])
    : d.row('fill', `What should stand there? ${said(B(2).text)} ${opWords(up ? '−' : '+', amt)} is ${said(fixT)}.`,
      [N(B(2).text, 'b:' + bid(2)), O(up ? '−' : '+'), N(amt, 'a:' + fitting.id), O('='), N(fixT)]);
  const f = d.frameOf(fr.l);
  f.fix = { box: odd.id, text: fixT, from: [fr.res] };
  f.arcs = fixedArcs.map((a) => a.id);
  // Check.
  if (oddPos < n) {
    const nx = B(oddPos + 1);
    d.row('check', `${said(fixT)} ${opWords(up ? '+' : '−', amt)} is ${said(nx.text)}. It fits.`,
      [N(fixT, fr.res), O(up ? '+' : '−'), N(amt, 'a:' + fitting.id), O('='), N(nx.text, 'b:' + nx.id)], { tick: true });
  } else {
    const k = oddPos - 1;
    d.row('check', `Test it from the start: ${said(B(1).text)} ${up ? 'plus' : 'take away'} ${k} jumps of ${said(amt)} is ${said(fixT)}. It fits.`,
      [N(B(1).text, 'b:' + bid(1)), O(up ? '+' : '−'), N(String(k), `hops:${bid(1)}:${odd.id}`), O('×'), N(amt, 'a:' + fitting.id), O('='), N(fixT, fr.res)], { tick: true });
  }
  d.move('mark', [{ say: `So ${said(odd.text)} does not belong.`, ringBoxes: [odd.id] }]);
  return finish(c, 'odd', 'The odd one out', { kind: 'odd', boxes: [odd.id] });
}

// ── middle: consecutive numbers from their average ─────────────────────────────

function buildMiddle(input: SequenceInput): SequenceScene {
  if (input.middle?.place !== undefined || input.middle?.sum !== undefined) return buildMiddlePlace(input);
  const m = input.middle;
  if (!m || m.count % 2 === 0 || m.count < 3 || m.count > 11) refuse('middle out needs an odd count');
  if (m.average.d !== 1) refuse('the average is not a whole number');
  const A = m.average.n;
  if (m.kind === 'odd' && A % 2 === 0) refuse('an even average for odd numbers');
  if (m.kind === 'even' && A % 2 === 1) refuse('an odd average for even numbers');
  const h = (m.count - 1) / 2;
  const midPos = h + 1;
  const firstV = A - h * m.step;
  if (firstV < 1) refuse('the numbers would go below 1');
  const found: FoundRule = { rule: { kind: 'add', step: q(m.step) }, first: q(firstV) };
  const c = context({ ...input, statedJump: q(m.step) }, [], found);
  const { d } = c;
  for (let p = 1; p <= m.count; p++) box(c, p, p === midPos ? 'middle' : undefined);
  const B = (p: number) => c.boxes.get(p)!;
  const endPos = m.pick === 'largest' ? m.count : 1;
  const end = B(endPos);
  end.role = 'answer';
  const mid = B(midPos);
  c.tagged.add(mid.id);
  const kindWord = m.kind === 'natural' ? '' : m.kind + ' ';
  d.move('strip', [{ say: `${m.count} consecutive ${kindWord}numbers, one in each box. Their average is ${A}.`, boxes: Array.from(c.boxes.values()).map((b) => b.id) }]);
  const mf: SeqFrame = { say: `With consecutive numbers the average sits right in the middle, so the middle box is ${A}.`, fill: [{ box: mid.id, from: ['q:average'] }], tags: [mid.id] };
  {
    const ch = choose(d.id, 'mid', 'in the middle box', ['in the first box', 'in the last box']);
    d.ask(mf, { prompt: 'Where does the average sit?', choices: ch.choices, answer: ch.answer, ifNot: 'Consecutive numbers are spread evenly, as many below the average as above it.' });
  }
  d.move('middle', [mf]);
  // Arcs from the middle to the asked end.
  const arcPs = m.pick === 'largest' ? Array.from({ length: h }, (_, i) => midPos + i) : Array.from({ length: h }, (_, i) => midPos - 1 - i);
  const arcs = arcPs.map((p) => arc(c, p));
  const frames: SeqFrame[] = [];
  const stepWord = m.kind === 'natural' ? 'Consecutive numbers go up by 1 each time.' : `Consecutive ${m.kind} numbers go up by 2 each time.`;
  for (let i = 0; i < arcs.length; i += 2) {
    const part = arcs.slice(i, i + 2);
    frames.push({ say: i === 0 ? stepWord : 'And again.', arcs: part.map((a) => a.id), arcFrom: Object.fromEntries(part.map((a) => [a.id, ['q:jump']])) });
  }
  d.move('rule', frames);
  const J = h * m.step;
  let jKey: string;
  const hopSrc = m.pick === 'largest' ? `hops:${mid.id}:${end.id}` : `hops:${end.id}:${mid.id}`;
  const endWord = m.pick === 'largest' ? 'last' : 'first';
  if (m.step === 1) {
    jKey = hopSrc;
  } else {
    const r = d.row('multiply', `From the middle box to the ${endWord} is ${h} jumps of ${m.step}: ${h} times ${m.step} is ${J}.`,
      [N(String(h), hopSrc), O('×'), N(String(m.step), 'a:' + arcs[0].id), O('='), N(String(J))]);
    jKey = r.res;
  }
  const big = m.pick === 'largest';
  const fr = d.row('fill', big ? `${A} plus ${J} is ${end.text}. So the largest is ${end.text}.` : `${A} take away ${J} is ${end.text}. So the smallest is ${end.text}.`,
    [N(String(A), 'b:' + mid.id), O(big ? '+' : '−'), N(String(J), jKey), O('='), N(end.text)], { ringBoxes: [end.id] });
  d.frameOf(fr.l).fill = [{ box: end.id, from: [fr.res] }];
  // Check: the two ends balance round the average.
  const other = B(big ? 1 : m.count);
  const or = d.row('fill', `Check: the two ends should balance. ${A} ${big ? 'take away' : 'plus'} ${J} is ${other.text}.`,
    [N(String(A), 'b:' + mid.id), O(big ? '−' : '+'), N(String(J), jKey), O('='), N(other.text)]);
  d.frameOf(or.l).fill = [{ box: other.id, from: [or.res] }];
  const lo = big ? other : end;
  const hi = big ? end : other;
  const sumT = String(lo.value.n + hi.value.n);
  const sr = d.row('diff', `${lo.text} plus ${hi.text} is ${sumT}.`, [N(lo.text, 'b:' + lo.id), O('+'), N(hi.text, 'b:' + hi.id), O('='), N(sumT)]);
  d.row('check', `Half of ${sumT} is ${A}, the average again.`, [N(sumT, sr.res), O('÷'), C('2'), O('='), N(String(A), 'b:' + mid.id)], { tick: true });
  return finish(c, 'middle', `The ${m.pick} of ${m.count} consecutive ${kindWord}numbers`, { kind: 'end', boxes: [end.id] }, {
    count: m.count,
    pick: m.pick,
    stated: { jump: q(m.step), average: m.average },
  });
}

// ── middle, from a total, to a place (round three) ────────────────────────────

function buildMiddlePlace(input: SequenceInput): SequenceScene {
  const m = input.middle;
  if (!m || m.sum === undefined || m.place === undefined) refuse('middle to a place needs the total and the place');
  if (m.count % 2 === 0 || m.count < 3 || m.count > 7) refuse('middle to a place needs an odd count up to 7');
  if (!Number.isInteger(m.place) || m.place < 1 || m.place > m.count) refuse('the place is not on the strip');
  if (m.sum.d !== 1) refuse('the total is not a whole number');
  const avg = div(m.sum, q(m.count));
  if (avg.d !== 1 || !eq(avg, m.average)) refuse('the total shared by the count is not the average');
  const A = avg.n;
  if (m.kind === 'odd' && A % 2 === 0) refuse('an even average for odd numbers');
  if (m.kind === 'even' && A % 2 === 1) refuse('an odd average for even numbers');
  const h = (m.count - 1) / 2;
  const midPos = h + 1;
  if (A - h * m.step < 1) refuse('the numbers would go below 1');
  const found: FoundRule = { rule: { kind: 'add', step: q(m.step) }, first: q(A - h * m.step) };
  const c = context({ ...input, statedJump: q(m.step) }, [], found);
  const { d } = c;
  for (let p = 1; p <= m.count; p++) box(c, p, p === midPos ? 'middle' : undefined);
  const B = (p: number) => c.boxes.get(p)!;
  const mid = B(midPos);
  const last = B(m.count);
  const goal = B(m.place);
  if (goal !== mid) goal.role = 'answer';
  c.tagged.add(mid.id);
  c.tagged.add(last.id);
  c.tagged.add(goal.id);
  const kindWord = m.kind === 'natural' ? '' : m.kind + ' ';
  const S = String(m.sum.n);
  d.move('strip', [{ say: `${m.count} consecutive ${kindWord}numbers, one in each box. Together they make ${S}.`, boxes: Array.from(c.boxes.values()).map((b) => b.id), tags: [last.id] }]);
  // The middle: the total shared equally by the count.
  const mr = d.row('middle', `Consecutive numbers are spread evenly round the middle one, so the middle one is their average: ${S} divided by ${m.count} is ${A}.`,
    [N(S, 'q:sum'), O('÷'), N(String(m.count), 'tag:' + last.id), O('='), N(String(A))], { tags: [mid.id] });
  d.frameOf(mr.l).fill = [{ box: mid.id, from: [mr.res] }];
  {
    const ch = choose(d.id, 'mid', 'in the middle box', ['in the first box', 'in the last box']);
    d.ask(d.frameOf(mr.l), { prompt: 'Where does the average sit?', choices: ch.choices, answer: ch.answer, ifNot: 'Consecutive numbers are spread evenly, as many below the average as above it.' });
  }
  // Arcs between every pair of neighbours.
  const arcs = Array.from({ length: m.count - 1 }, (_, i) => arc(c, i + 1));
  const stepWord = m.kind === 'natural' ? 'Consecutive numbers go up by 1 each time.' : `Consecutive ${m.kind} numbers go up by 2 each time.`;
  d.move('rule', [{ say: stepWord, arcs: arcs.map((a) => a.id), arcFrom: Object.fromEntries(arcs.map((a) => [a.id, ['q:jump']])) }]);
  // Step out from the middle: down to the first, then up to the last.
  const J = String(m.step);
  for (let p = midPos - 1; p >= 1; p--) {
    const from = B(p + 1);
    const to = B(p);
    const r = d.row('fill', `${p === midPos - 1 ? 'Step down from the middle: ' : ''}${said(from.text)} take away ${J} is ${said(to.text)}.`,
      [N(from.text, 'b:' + from.id), O('−'), N(J, 'a:' + arcs[p - 1].id), O('='), N(to.text)]);
    d.frameOf(r.l).fill = [{ box: to.id, from: [r.res] }];
  }
  for (let p = midPos + 1; p <= m.count; p++) {
    const from = B(p - 1);
    const to = B(p);
    const r = d.row('fill', `${p === midPos + 1 ? 'Now step up: ' : ''}${said(from.text)} plus ${J} is ${said(to.text)}.`,
      [N(from.text, 'b:' + from.id), O('+'), N(J, 'a:' + arcs[p - 2].id), O('='), N(to.text)]);
    d.frameOf(r.l).fill = [{ box: to.id, from: [r.res] }];
  }
  d.move('mark', [{ say: `Count along from the left: the ${ordinal(m.place)} number is ${said(goal.text)}.`, tags: [goal.id], ringBoxes: [goal.id] }]);
  // Check: they add up to the total.
  const all = Array.from({ length: m.count }, (_, i) => B(i + 1));
  const parts: Part[] = [];
  all.forEach((b, i) => {
    if (i > 0) parts.push(O('+'));
    parts.push(N(b.text, 'b:' + b.id));
  });
  parts.push(O('='), N(S));
  d.row('check', `Check: ${all.map((b) => said(b.text)).join(' plus ')} make ${S}, the total.`, parts, { tick: true });
  return finish(c, 'middle', `The ${ordinal(m.place)} of ${m.count} consecutive ${kindWord}numbers`, { kind: 'terms', boxes: [goal.id] }, {
    count: m.count,
    place: m.place,
    stated: { jump: q(m.step), average: avg, sum: m.sum },
  });
}

// ── built: each term made from one or two rows under its box (number round three) ──

type Maker = 'square' | 'cube' | 'frac' | 'repdigit';
const ROWS_OF: Record<Maker, number> = { square: 1, cube: 1, frac: 2, repdigit: 2 };

/** The term a maker makes from its row values, or null when it cannot be printed on the strip. */
export function makeTerm(maker: Maker, vals: number[]): { value: Q; text: string } | null {
  if (vals.some((v) => !Number.isInteger(v))) return null;
  const [a, b] = vals;
  let text: string;
  if (maker === 'square' || maker === 'cube') {
    if (a < 1) return null;
    text = String(maker === 'square' ? a * a : a * a * a);
  } else if (maker === 'frac') {
    if (a < 1 || b < 1 || b > 12) return null;
    text = `${a}/${b}`;
  } else {
    if (a < 1 || a > 9 || b < 1 || b > 6) return null;
    text = String(a).repeat(b);
  }
  const value = parseTerm(text);
  return value ? { value, text } : null;
}

/** A printed term's row values under a maker, or null when it is not made that way. */
function decompose(maker: Maker, text: string): number[] | null {
  if (maker === 'frac') {
    const m = /^(\d+)\/(\d+)$/.exec(text);
    return m ? [Number(m[1]), Number(m[2])] : null;
  }
  if (maker === 'repdigit') {
    const m = /^([1-9])\1*$/.exec(text);
    return m ? [Number(m[1]), text.length] : null;
  }
  if (!/^\d+$/.test(text)) return null;
  const v = Number(text);
  const k = maker === 'square' ? 2 : 3;
  const r = Math.round(Math.pow(v, 1 / k));
  for (const x of [r - 1, r, r + 1]) if (x >= 1 && Math.pow(x, k) === v) return [x];
  return null;
}

const BUILT_TITLE: Record<Maker, string> = {
  square: 'Numbers times themselves',
  cube: 'Numbers times themselves, twice',
  frac: 'Tops and bottoms',
  repdigit: 'A digit, written again and again',
};

function buildBuilt(input: SequenceInput, given: Ctx['given']): SequenceScene {
  const maker = input.built?.maker;
  if (!maker) refuse('built mode with no maker');
  const nRows = ROWS_OF[maker];
  const gaps = input.terms.filter((t) => 'gap' in t).map((t) => t.pos).sort((a, b) => a - b);
  if (gaps.length === 0) refuse('nothing to fill');
  const asked = input.asked ?? gaps;
  const last = Math.max(...input.terms.map((t) => t.pos));
  if (last > MAX_FILL_BOXES) refuse('more than 12 boxes');
  if (gaps[0] === 1) refuse('the first term is not printed');
  // Each printed term, taken apart by the maker.
  const parts = given.map((g) => ({ pos: g.pos, vals: decompose(maker, g.text) }));
  if (parts.some((x) => !x.vals)) refuse(`a printed term is not made that way (${maker})`);
  // Each row goes up or down by the same step, shown by three printed terms or more.
  if (parts.length < 3) refuse('fewer than three printed terms show the rows');
  const rows: Array<{ first: Q; step: Q }> = [];
  for (let r = 0; r < nRows; r++) {
    const pts = parts.map((x) => ({ pos: x.pos, v: q(x.vals![r]) })).sort((a, b) => a.pos - b.pos);
    const step = div(sub(pts[1].v, pts[0].v), q(pts[1].pos - pts[0].pos));
    if (step.d !== 1) refuse('a row that does not go up in whole steps');
    const first = sub(pts[0].v, mul(q(pts[0].pos - 1), step));
    if (pts.some((x) => !eq(x.v, add(first, mul(q(x.pos - 1), step))))) refuse('a row that does not go up by the same step');
    rows.push({ first, step });
  }
  const rowAt = (r: number, p: number): number => {
    const v = add(rows[r].first, mul(q(p - 1), rows[r].step));
    return v.n / v.d;
  };
  const made = new Map<number, { value: Q; text: string; vals: number[] }>();
  for (let p = 1; p <= last; p++) {
    const vals = Array.from({ length: nRows }, (_, r) => rowAt(r, p));
    const t = makeTerm(maker, vals);
    if (!t) refuse(`the rows make no term the strip can hold at place ${p}`);
    const g = given.find((x) => x.pos === p);
    if (g && g.text !== t.text) refuse(`the rows do not make the printed ${ordinal(p)} term`);
    made.set(p, { ...t, vals });
  }
  // Any other rule that fits the printed terms must agree on every box asked.
  for (const other of rulesFitting(given.map((g) => ({ pos: g.pos, value: g.value })), { growingTaught: true })) {
    if (asked.some((p) => !eq(valueAt(other.rule, other.first, p), made.get(p)!.value))) refuse(`a ${other.rule.kind} rule fits too, with a different answer`);
  }

  const found: FoundRule = { rule: { kind: 'built', step: q(0) }, first: made.get(1)!.value };
  const c = context(input, given, found);
  const { d } = c;
  for (let p = 1; p <= last; p++) {
    const m = made.get(p)!;
    const g = given.find((x) => x.pos === p);
    c.boxes.set(p, { id: bid(p), pos: p, value: m.value, text: g ? g.text : m.text, given: !!g, ...(asked.includes(p) ? { role: 'answer' as const } : {}) });
  }
  const B = (p: number) => c.boxes.get(p)!;
  const cid = (r: number, p: number) => `u${r}_${p}`;
  const chipAt = new Map<string, SeqChip>();
  const chip = (r: number, p: number, prev?: string): SeqChip => {
    const v = rowAt(r, p);
    const made2: SeqChip = { id: cid(r, p), under: bid(p), row: r, value: q(v), text: String(v), ...(prev ? { prev } : {}) };
    c.chips.push(made2);
    chipAt.set(made2.id, made2);
    return made2;
  };
  const joined = new Set<string>();
  const link = (r: number, p: number): SeqArc | null => {
    if (isZero(rows[r].step)) return null;
    const from = chipAt.get(cid(r, p));
    const to = chipAt.get(cid(r, p + 1));
    if (!from || !to || joined.has(to.id)) return null;
    const diff = sub(to.value, from.value);
    const made2: SeqArc = { id: 'k' + to.id, from: from.id, to: to.id, op: sign(diff) > 0 ? '+' : '−', by: abs(diff), text: (sign(diff) > 0 ? '+' : '−') + d.amount(diff), tier: 2, fits: true };
    c.arcs.push(made2);
    joined.add(to.id);
    return made2;
  };
  const inside = gaps.some((p) => p < Math.max(...given.map((g) => g.pos)));
  const which = inside ? 'missing' : 'next';

  d.move('strip', [{
    say: asked.length === 1 ? `Here is the pattern. We want the ${which} number.` : `Here is the pattern. We want the ${which} ${['', 'one', 'two', 'three', 'four'][asked.length] ?? asked.length} numbers.`,
    boxes: Array.from(c.boxes.values()).map((b) => b.id),
  }]);

  // 1. Take each printed term apart: its row values drop under it.
  const printed = given.map((g) => g.pos).sort((a, b) => a - b);
  const frames: SeqFrame[] = [];
  if (maker === 'square' || maker === 'cube') {
    const times = (b: number) => (maker === 'square' ? `${b} times ${b}` : `${b} times ${b} times ${b}`);
    for (let i = 0; i < printed.length; i += 2) {
      const ps = printed.slice(i, i + 2);
      const words = ps.map((p) => `${B(p).text} is ${times(rowAt(0, p))}`);
      const lead = i === 0 ? (maker === 'square' ? 'Each number is a number times itself. ' : 'Each number is a number times itself, and times itself again. ') : '';
      frames.push({ say: lead + listOf(words) + '.', chips: ps.map((p) => chip(0, p).id) });
    }
  } else if (maker === 'frac') {
    frames.push({ say: `Look at the tops: ${listOf(printed.map((p) => String(rowAt(0, p))))}.`, chips: printed.map((p) => chip(0, p).id) });
    frames.push({ say: `And the bottoms: ${listOf(printed.map((p) => String(rowAt(1, p))))}.`, chips: printed.map((p) => chip(1, p).id) });
  } else {
    for (const p of printed) {
      const n = rowAt(1, p);
      frames.push({ say: `${B(p).text} is the digit ${rowAt(0, p)}, written ${n === 1 ? 'once' : n + ' times'}.`, chips: [chip(0, p).id, chip(1, p).id] });
    }
  }
  if (frames.some((f) => (f.chips ?? []).length > 8)) refuse('too many chips at once');
  d.move('rule', frames);

  // 2. Each row's step, joining the printed neighbours.
  const NOUN: Record<Maker, string[]> = { square: ['number'], cube: ['number'], frac: ['top', 'bottom'], repdigit: ['digit', 'count'] };
  const ruleFrames: SeqFrame[] = [];
  for (let r = 0; r < nRows; r++) {
    const st = rows[r].step;
    const vals = printed.map((p) => String(rowAt(r, p)));
    if (isZero(st)) {
      ruleFrames.push({ say: `The ${NOUN[maker][r]}s are all ${vals[0]}.`, lift: printed.map((p) => 'c:' + cid(r, p)) });
      continue;
    }
    const arcs = printed.filter((p) => printed.includes(p + 1)).map((p) => link(r, p)).filter((a): a is SeqArc => !!a);
    const amt = d.amount(st);
    ruleFrames.push({
      say: maker === 'repdigit' && r === 1
        ? `They are written ${listOf(vals)} times: ${sign(st) > 0 ? 'up' : 'down'} by ${said(amt)} each time.`
        : `The ${NOUN[maker][r]}s go ${listOf(vals)}: ${sign(st) > 0 ? 'up' : 'down'} by ${said(amt)} each time.`,
      ...(arcs.length ? { arcs: arcs.map((a) => a.id) } : { lift: printed.map((p) => 'c:' + cid(r, p)) }),
    });
  }
  d.move('rule', ruleFrames);

  // 3. Each box we want: its rows first, then the box.
  let asksLeft = 1;
  for (const p of gaps) {
    for (let r = 0; r < nRows; r++) {
      const prev = chipAt.get(cid(r, p - 1));
      if (!prev) refuse('a row value with nothing before it');
      const ch = chip(r, p, prev.id);
      const st = rows[r].step;
      if (isZero(st)) {
        d.move('rule', [{ say: `The ${NOUN[maker][r]} stays ${ch.text}.`, chips: [ch.id] }]);
        continue;
      }
      const a = link(r, p - 1)!;
      d.move('rule', [{ say: `${prev.text} ${opWords(a.op, a.text.slice(1))} is ${ch.text}.`, chips: [ch.id], arcs: [a.id] }]);
    }
    const box = B(p);
    if (maker === 'square' || maker === 'cube') {
      const b = rowAt(0, p);
      const src = 'c:' + cid(0, p);
      const parts = maker === 'square'
        ? [N(String(b), src), O('×'), N(String(b), src), O('='), N(box.text)]
        : [N(String(b), src), O('×'), N(String(b), src), O('×'), N(String(b), src), O('='), N(box.text)];
      const r = d.row('fill', `${maker === 'square' ? `${b} times ${b}` : `${b} times ${b} times ${b}`} is ${box.text}.`, parts);
      const f = d.frameOf(r.l);
      f.fill = [{ box: box.id, from: [r.res] }];
      if (asksLeft > 0 && box.value.d === 1) {
        const right = box.value.n;
        const others = (maker === 'square' ? [b + b, b * (b + 1)] : [b * b, 3 * b]).filter((x) => x > 0 && x !== right);
        const ch = choose(d.id, 'built', String(right), others.map(String));
        d.ask(f, { prompt: maker === 'square' ? `What is ${b} times ${b}?` : `What is ${b} times ${b} times ${b}?`, choices: ch.choices, answer: ch.answer, ifNot: d.phrase(IF_NOT, 'b1') });
        asksLeft--;
      }
    } else {
      const [x, y] = made.get(p)!.vals;
      d.move('fill', [{
        say: maker === 'frac' ? `Top ${x}, bottom ${y}: the number is ${said(box.text)}.` : `The digit ${x}, written ${y === 1 ? 'once' : y + ' times'}: ${box.text}.`,
        fill: [{ box: box.id, from: ['c:' + cid(0, p), 'c:' + cid(1, p)] }],
      }]);
    }
  }
  const values = asked.map((p) => B(p).text);
  d.move('mark', [{
    say: asked.length === 1 ? `So the ${which} number is ${said(values[0])}.` : `So the ${which} numbers are ${listOf(values.map(said))}.`,
    ringBoxes: asked.map(bid),
  }]);
  // 4. The check: every row read back, the last links drawn.
  const rest: SeqArc[] = [];
  for (let r = 0; r < nRows; r++) for (let p = 1; p < last; p++) { const a = link(r, p); if (a) rest.push(a); }
  if (rest.length > 8) refuse('too many links at once');
  const readBack = Array.from({ length: nRows }, (_, r) => {
    const st = rows[r].step;
    const vals = Array.from({ length: last }, (_, i) => String(rowAt(r, i + 1)));
    return isZero(st) ? `the ${NOUN[maker][r]}s are all ${vals[0]}` : `${listOf(vals)}, ${sign(st) > 0 ? 'up' : 'down'} by ${said(d.amount(st))} every time`;
  });
  d.move('check', [{
    say: `Check: read the row${nRows > 1 ? 's' : ''} back. ${readBack.map((t) => t.charAt(0).toUpperCase() + t.slice(1)).join('. ')}.`,
    tick: true,
    ...(rest.length ? { arcs: rest.map((a) => a.id) } : {}),
    lift: c.chips.map((ch) => 'c:' + ch.id),
  }]);
  return finish(c, 'built', BUILT_TITLE[maker], { kind: 'terms', boxes: asked.map(bid) }, { built: { maker, rows } });
}
