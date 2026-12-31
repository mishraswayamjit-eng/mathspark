/**
 * The money ledger's lesson adapter (design/living-maths/boards/money.md, Part A): reads a
 * profit-and-loss lesson (written and checked offline, src/data/teach/scripts.json) and
 * builds the ledger scene from the lesson's own lines.
 *
 * How it reads (A2):
 *   - The scene starts at the lesson's rule ("Profit = money earned − money spent") when it
 *     has its own beat, else at the first line of working. Givens are the numbers of the
 *     story before that (read.ts): money when written ₹n / Rs.n or said "n rupees".
 *   - Every line of working is one exact operation (money.ts). Each number in it is a given
 *     or the result of an earlier line (a result is used once); nothing else is allowed.
 *   - The money line is the first take-away whose working covers every line before it
 *     (earned − spent, or spent − earned), or a line that adds or takes a profit or loss the
 *     story gives to or from one total (cost price = selling price + loss). Which is profit
 *     and which is loss is what the lesson says at that line, never guessed; the words of
 *     each side's lines must say money going out or coming in to match.
 *   - Each side is cut into items from its lines: n × price is an item with a count; amounts
 *     added by a line are items; a count worked out by take-away or division is a chip; a
 *     price worked out first (20% of 10 = 2, 10 − 2 = 8) is a note in the book.
 *   - A per cent after it is measured on its base bar by the lesson's own route: a fraction
 *     chain (100/400 = 1/4 = 25/100: cut into 4 when the fraction's bottom is at most 12),
 *     or one per cent first (400 ÷ 100 = 4, then 76 ÷ 4 = 19).
 *   - One item's profit times a count (12 − 8 = 4, then 4 × 25 = 100) is the card.
 *
 * A scene is returned only when every line of the working is placed exactly once, the
 * ringed value is the keyed answer (or the lesson carries on from the gap to it), and the
 * scene passes every truth rule (checks.ts). Otherwise null, and the next board (the bar
 * board) or the ordinary lesson plays. Nothing here grades, scores or saves, and nothing
 * calls a model.
 */

import * as R from '../build/rational';
import type { Q } from '../build/rational';
import type { TeachBeat } from '@/lib/teach/types';
import { answeredAt, assembleLesson, type LivingLesson } from '../lessonParts';
import { keyedValue, money, percentSaid, percentText, plain, type Shape } from './money';
import { IN_WORDS, OUT_WORDS, bookText, kindIn, labelKey, linesOf, readStory, ruleLine, type Kind, type Line, type Story } from './read';
import * as T from './narrate';
import { ledgerProblems } from './checks';
import { MIN_PART, PHONE, barLength } from './layout';
import type { BookEntry, LedgerBar, LedgerChip, LedgerFrame, LedgerItem, LedgerPercent, LedgerScene, LedgerStage } from './types';

/** Chapters (topic-tree nodes) the ledger serves. In percentage, only a discount from two prices. */
export const LEDGER_NODES: ReadonlySet<string> = new Set(['gr5_profitloss', 'gr5_percentage']);

class Refusal extends Error {}
function no(why: string): never {
  throw new Refusal(why);
}

type Ty = 'money' | 'count';
type Src = { k: 'given'; v: Q } | { k: 'node'; n: number };
type Op = Extract<Shape, { k: 'bin' | 'sum' | 'pctOf' }>;

interface Node {
  n: number;
  line: Line;
  shape: Op;
  /** The operands, in order (for 'pctOf': the amount only). */
  args: Src[];
  argTys: Ty[];
  ty: Ty;
  r: Q;
}

const num = (v: Q) => R.toNumber(v);

function argsOf(s: Op): Q[] {
  if (s.k === 'bin') return [s.a, s.b];
  if (s.k === 'sum') return s.terms;
  return [s.of];
}

function opOf(s: Op): '+' | '−' | '×' | '÷' | '%' {
  if (s.k === 'bin') return s.op;
  if (s.k === 'sum') return '+';
  return '%';
}

/** Which kinds each operand may be, and so what the line's result is. Null when it cannot be read one way. */
function typeLine(s: Op, tys: Array<Set<Ty>>, saidMoney: boolean): { ty: Ty; argTys: Ty[] } | null {
  const can = (i: number, t: Ty) => tys[i].has(t);
  const op = opOf(s);
  if (op === '×') {
    const cm = can(0, 'count') && can(1, 'money');
    const mc = can(0, 'money') && can(1, 'count');
    const cc = can(0, 'count') && can(1, 'count');
    // A count times a count, or a count times a price: the lesson says which ("is 600 rupees").
    if (cc && !saidMoney) return { ty: 'count', argTys: ['count', 'count'] };
    if (cm && mc) {
      // Both could be either: the count is the whole number, when only one is.
      const w0 = s.k === 'bin' && s.a.d === 1;
      const w1 = s.k === 'bin' && s.b.d === 1;
      if (w0 && !w1) return { ty: 'money', argTys: ['count', 'money'] };
      if (w1 && !w0) return { ty: 'money', argTys: ['money', 'count'] };
      return null;
    }
    if (cm) return { ty: 'money', argTys: ['count', 'money'] };
    if (mc) return { ty: 'money', argTys: ['money', 'count'] };
    if (cc) return { ty: 'count', argTys: ['count', 'count'] };
    return null;
  }
  if (op === '÷') return can(0, 'count') && can(1, 'count') ? { ty: 'count', argTys: ['count', 'count'] } : null;
  if (op === '%') {
    if (can(0, 'money') && (saidMoney || !can(0, 'count'))) return { ty: 'money', argTys: ['money'] };
    if (can(0, 'count') && Number.isInteger(num(s.r))) return { ty: 'count', argTys: ['count'] };
    return null;
  }
  const allMoney = tys.every((t) => t.has('money'));
  const allCount = tys.every((t) => t.has('count'));
  // Amounts that could each be money or a count are taken as money; the bars and the
  // lesson's words then have to agree.
  if (allMoney) return { ty: 'money', argTys: tys.map(() => 'money') };
  if (allCount) return { ty: 'count', argTys: tys.map(() => 'count') };
  return null;
}

function givenKinds(story: Story, v: Q): Set<Ty> | null {
  const k = story.givens.get(num(v));
  return k ? new Set(k) : null;
}

interface Reading {
  nodes: Node[];
  /** The money line. */
  m: number;
  kind: Kind;
  /** 'gap': both totals are worked out and the line finds the gap; 'unknown': a total is found from a given gap. */
  form: 'gap' | 'unknown';
}

/** Lines that only split a product to work it out ("100 × 5 = 500" and "80 × 5 = 400" for "180 × 5 = 900"). */
function helperLines(work: Line[]): Set<number> {
  const out = new Set<number>();
  for (let t = 2; t < work.length; t++) {
    const T = work[t].shape;
    const h1 = work[t - 2].shape;
    const h2 = work[t - 1].shape;
    if (T?.k !== 'bin' || T.op !== '×' || h1?.k !== 'bin' || h1.op !== '×' || h2?.k !== 'bin' || h2.op !== '×') continue;
    for (const f of [T.a, T.b]) {
      const other = (s: { a: Q; b: Q }) => (R.eq(s.a, f) ? s.b : R.eq(s.b, f) ? s.a : null);
      const X = other(T);
      const x1 = other(h1);
      const x2 = other(h2);
      if (X && x1 && x2 && R.eq(R.add(x1, x2), X) && R.eq(R.add(h1.r, h2.r), T.r)) {
        out.add(work[t - 2].i);
        out.add(work[t - 1].i);
      }
    }
  }
  return out;
}

/** One of these numbers is said as rupees where the line is written ("is 1,800 rupees", "costs 2 rupees"). */
function saidAsRupees(line: Line, values: Q[]): boolean {
  const said = line.say.replace(/(\d),(?=\d)/g, '$1');
  return values.some((v) => {
    const t = v.d === 1 ? String(v.n) : (R.decimalText(v, 2) ?? '');
    if (!t) return false;
    const esc = t.replace('.', '\\.');
    return new RegExp(`(?<![\\d.])${esc}0?(?![\\d])\\s*rupees?`, 'i').test(said);
  });
}

/** Read the working, line by line, up to the money line. `flips` makes an operand a given where an earlier result also fits. */
function readWorking(all: Line[], story: Story, node: string, later: string, flips: Set<string>, trace: string[]): Reading {
  const nodes: Node[] = [];
  const used = new Set<number>();
  const skip = helperLines(all);
  const work = all.filter((l) => !skip.has(l.i));
  for (const line of work) {
    const shape = line.shape;
    if (!shape || shape.k === 'frac' || shape.k === 'fracOf') no(`"${line.text}" is not a line the ledger reads`);
    const s = shape as Op;
    if (s.k === 'pctOf' && !story.percents.has(num(s.p))) no(`"${line.text}": ${num(s.p)}% is not in the story`);
    const vals = argsOf(s);
    // Each operand: an earlier result not yet used (counts may be used again), or a given.
    const options: Array<Array<{ src: Src; tys: Set<Ty> }>> = vals.map((v, k) => {
      const opts: Array<{ src: Src; tys: Set<Ty> }> = [];
      for (let i = nodes.length - 1; i >= 0; i--) {
        if (!used.has(i) && R.eq(nodes[i].r, v)) { opts.push({ src: { k: 'node', n: i }, tys: new Set([nodes[i].ty]) }); break; }
      }
      const g = givenKinds(story, v);
      if (g) opts.push({ src: { k: 'given', v }, tys: g });
      if (opts.length === 2) {
        const key = `${line.i}:${k}`;
        trace.push(key);
        if (flips.has(key)) opts.reverse();
      }
      if (opts.length === 0) no(`"${line.text}": ${plain(v) ?? num(v)} is not a given or an earlier result`);
      return opts;
    });
    // The first choice (earlier results first) that reads one way.
    let chosen: { srcs: Src[]; typed: { ty: Ty; argTys: Ty[] } } | null = null;
    const pick = (k: number, acc: Array<{ src: Src; tys: Set<Ty> }>): void => {
      if (chosen) return;
      if (k === options.length) {
        const nodesUsed = acc.filter((a) => a.src.k === 'node').map((a) => (a.src as { n: number }).n);
        if (new Set(nodesUsed).size !== nodesUsed.length) return;
        const typed = typeLine(s, acc.map((a) => a.tys), saidAsRupees(line, [s.r, ...vals]));
        if (typed) chosen = { srcs: acc.map((a) => a.src), typed };
        return;
      }
      for (const o of options[k]) pick(k + 1, [...acc, o]);
    };
    pick(0, []);
    if (!chosen) no(`"${line.text}": cannot tell money from counts`);
    const { srcs, typed } = chosen as { srcs: Src[]; typed: { ty: Ty; argTys: Ty[] } };
    // A money result is used once; a per cent "of" an amount does not use it up.
    if (s.k !== 'pctOf') srcs.forEach((src, k) => { if (src.k === 'node' && typed.argTys[k] === 'money') used.add(src.n); });
    const n: Node = { n: nodes.length, line, shape: s, args: srcs, argTys: typed.argTys, ty: typed.ty, r: s.r };
    nodes.push(n);

    // Is this the money line?
    if (n.ty !== 'money' || s.k !== 'bin' || (s.op !== '+' && s.op !== '−')) continue;
    const gapArgs = srcs
      .map((src, i) => ({ src, i }))
      .filter(({ src }) => src.k === 'given' && story.gapGiven.has(num(src.v)));
    const covers = closure(nodes, n.n).size === nodes.length;
    if (gapArgs.length === 1 && (s.op === '+' || gapArgs[0].i === 1)) {
      if (!covers) no(`"${line.text}": a line before it is not part of it`);
      const kind = story.gapGiven.get(num((gapArgs[0].src as { v: Q }).v)) as Kind;
      checkKindForNode(kind, node);
      return { nodes, m: n.n, kind, form: 'unknown' };
    }
    if (s.op === '−' && covers) {
      // What the lesson says at this line, else what it says up to its answer.
      const kind = kindIn(line.say) ?? kindIn(later.slice(later.indexOf(line.say) + line.say.length));
      if (!kind) no(`"${line.text}": the lesson does not say profit, loss or discount here`);
      checkKindForNode(kind, node);
      return { nodes, m: n.n, kind, form: 'gap' };
    }
  }
  no('no line finds a profit, a loss or a discount');
}

function checkKindForNode(kind: Kind, node: string) {
  if (node === 'gr5_percentage' && kind !== 'discount') no('in percentage, the ledger teaches a discount only');
}

/** Every node the working of node n uses, with n. */
function closure(nodes: Node[], n: number): Set<number> {
  const out = new Set<number>();
  const visit = (i: number) => {
    if (out.has(i)) return;
    out.add(i);
    for (const a of nodes[i].args) if (a.k === 'node') visit(a.n);
  };
  visit(n);
  return out;
}

// ── Building the bars from the working ──────────────────────────────────────

interface Placed {
  entry: BookEntry;
  /** Items that slide in when this line is written. */
  adds: string[];
  /** Given amounts this line adds (said in its frame). */
  addedGivens: Q[];
  /** Book entries for given amounts, written just before this line's own. */
  givenEntries: string[];
  chips: string[];
  totals: string[];
  side: 'out' | 'in';
}

interface Build {
  story: Story;
  nodes: Node[];
  placed: Map<number, Placed>;
  items: Map<string, LedgerItem & { side: 'out' | 'in'; given: boolean; node?: number }>;
  chips: LedgerChip[];
  book: BookEntry[];
  counter: { item: number; chip: number; entry: number };
  /** Chips whose count is the count of more than one part: not drawn. */
  sharedChips: Set<string>;
  /** What is said at each beat of the lesson. */
  beatSays: string[];
}

function entryId(b: Build): string {
  b.counter.entry += 1;
  return `b${b.counter.entry}`;
}

function place(b: Build, n: number, side: 'out' | 'in', kind: BookEntry['kind'], value?: Q, item?: string): Placed {
  if (b.placed.has(n)) no(`"${b.nodes[n].line.text}" would be used twice`);
  const entry: BookEntry = { id: entryId(b), col: side, text: bookText(b.nodes[n].line.text), kind, value, item };
  const p: Placed = { entry, adds: [], addedGivens: [], givenEntries: [], chips: [], totals: [], side };
  b.placed.set(n, p);
  return p;
}

function newItem(b: Build, side: 'out' | 'in', value: Q, given: boolean, extra: Partial<LedgerItem> = {}, node?: number): string {
  b.counter.item += 1;
  const id = `${side === 'out' ? 'o' : 'i'}${b.counter.item}`;
  const label = b.story.labelFor.get(labelKey(value, extra.count));
  b.items.set(id, { id, value, ...(label ? { label } : {}), ...extra, side, given, node });
  return id;
}

/** The word after a count in what is said ("180 diyas"), for its chip; else a plain word. */
function chipText(say: string, n: number, fallback: string): string {
  const re = new RegExp(`(?:^|[^\\d,.])${String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ',?')}\\s+([a-z]+)`, 'gi');
  const stop = /^(rupees?|per|is|are|of|and|times|minus|plus|take|so|the|at|each|left|more|was|were|in|to|for|out|by|from|with|still|that|this|but|or|lots|a|an)$/i;
  let m: RegExpExecArray | null;
  while ((m = re.exec(say)) !== null) {
    if (m[1] && /^[a-z]+$/.test(m[1]) && !stop.test(m[1]) && m[1].length <= 9) return `${n} ${m[1].toLowerCase()}`;
  }
  return `${n} ${fallback}`;
}

/** A count from a line: a chip when worked out by take-away or division, else a note in the book. */
function expandCount(b: Build, src: Src, side: 'out' | 'in', bar: string): void {
  if (src.k === 'given' || b.placed.has(src.n)) return;
  const node = b.nodes[src.n];
  if (node.ty !== 'count') no(`"${node.line.text}" should be a count`);
  const op = opOf(node.shape);
  node.args.forEach((a) => expandCount(b, a, side, bar));
  if ((op === '−' || op === '÷' || op === '%') && Number.isInteger(num(node.r))) {
    const p = place(b, node.n, side, 'count', node.r);
    b.counter.chip += 1;
    const id = `c${b.counter.chip}`;
    b.chips.push({ id, bar, item: '', n: num(node.r), text: chipText(node.line.say, num(node.r), op === '÷' ? 'groups' : side === 'in' ? 'sold' : 'bought'), entry: p.entry.id });
    p.chips.push(id);
  } else {
    place(b, node.n, side, 'count', node.r);
  }
}

/** A price worked out before it is used (20% of 10 = 2, 10 − 2 = 8): notes in the book. */
function expandNote(b: Build, src: Src, side: 'out' | 'in', bar: string): void {
  if (src.k === 'given' || b.placed.has(src.n)) return;
  const node = b.nodes[src.n];
  if (node.ty === 'count') { expandCount(b, src, side, bar); return; }
  if (opOf(node.shape) === '÷') no(`"${node.line.text}": a price shared out is not drawn on the ledger`);
  node.args.forEach((a) => expandNote(b, a, side, bar));
  place(b, node.n, side, 'note', node.r);
}

/** One part (or several, for a sum inside a sum) of a bar. Returns the item ids. */
function expandItem(b: Build, src: Src, side: 'out' | 'in', bar: string, parent: Placed | null): string[] {
  if (src.k === 'given') {
    const kinds = givenKinds(b.story, src.v);
    if (!kinds?.has('money')) no(`${num(src.v)} is not an amount of money in the story`);
    const id = newItem(b, side, src.v, true);
    if (!parent) return [id];
    const it = b.items.get(id) as LedgerItem;
    const e: BookEntry = { id: entryId(b), col: side, text: it.label ? `${it.label} ${money(src.v)}` : (money(src.v) as string), kind: 'item', item: id, value: src.v };
    b.book.push(e);
    parent.adds.push(id);
    parent.addedGivens.push(src.v);
    parent.givenEntries.push(e.id);
    return [id];
  }
  const node = b.nodes[src.n];
  if (node.ty !== 'money') no(`"${node.line.text}" is a count, not an amount of money`);
  const op = opOf(node.shape);
  if (op === '+') {
    const p = place(b, node.n, side, 'note', node.r);
    const ids = node.args.flatMap((a) => expandItem(b, a, side, bar, p));
    return ids;
  }
  if (op === '×') {
    const ci = node.argTys.indexOf('count');
    const mi = 1 - ci;
    const countV = argsOf(node.shape)[ci];
    const each = argsOf(node.shape)[mi];
    if (!Number.isInteger(num(countV))) no(`"${node.line.text}": the count is not a whole number`);
    expandCount(b, node.args[ci], side, bar);
    expandNote(b, node.args[mi], side, bar);
    const p = place(b, node.n, side, 'item', node.r);
    const id = newItem(b, side, node.r, false, { count: { n: num(countV), each } }, node.n);
    p.entry.item = id;
    p.adds.push(id);
    // A chip made from this count's line is the count of this part.
    const cs = node.args[ci];
    if (cs.k === 'node') {
      for (const cid of b.placed.get(cs.n)?.chips ?? []) {
        const c = b.chips.find((x) => x.id === cid);
        if (!c) continue;
        if (c.item === '') c.item = id;
        else b.sharedChips.add(cid);
      }
    }
    return [id];
  }
  if (op === '−' || op === '%') {
    node.args.forEach((a) => expandNote(b, a, side, bar));
    const p = place(b, node.n, side, 'item', node.r);
    const id = newItem(b, side, node.r, false, {}, node.n);
    p.entry.item = id;
    p.adds.push(id);
    return [id];
  }
  no(`"${node.line.text}": a price shared out is not drawn on the ledger`);
}

interface SideBuilt {
  side: 'out' | 'in';
  items: string[];
  total: Q;
  /** The node of the line that writes the bar's total; undefined for a single given amount. */
  top?: number;
}

function expandSide(b: Build, src: Src, side: 'out' | 'in'): SideBuilt {
  const bar = side;
  if (src.k === 'given') {
    const id = expandItem(b, src, side, bar, null)[0];
    return { side, items: [id], total: src.v };
  }
  const node = b.nodes[src.n];
  if (node.ty !== 'money') no(`"${node.line.text}" is a count, not an amount of money`);
  if (opOf(node.shape) === '+') {
    const p = place(b, node.n, side, 'total', node.r);
    p.totals.push(bar);
    const items = node.args.flatMap((a) => expandItem(b, a, side, bar, p));
    return { side, items, total: node.r, top: node.n };
  }
  const items = expandItem(b, src, side, bar, null);
  const p = b.placed.get(node.n) as Placed;
  p.totals.push(bar);
  return { side, items, total: node.r, top: node.n };
}

// ── Role words: the lesson must agree which side is which ────────────────────

const MARKED_WORDS = /\b(price|priced|marked|costing|costs?|tag|list|worth)\b/i;
const SALE_WORDS = /\b(sold|sale|sells|sell|pays|paid|for)\b/i;

function wordsFor(kind: Kind, side: 'out' | 'in'): RegExp {
  if (kind === 'discount') return side === 'out' ? MARKED_WORDS : SALE_WORDS;
  return side === 'out' ? OUT_WORDS : IN_WORDS;
}

/** The last role word before each place a given amount is written or said, in the story. */
function givenRole(story: Story, v: Q, kind: Kind): Array<'out' | 'in'> {
  const out: Array<'out' | 'in'> = [];
  const n = num(v);
  const shown = new RegExp(`(?:₹|\\bRs\\.?)\\s*${String(n)}(?![\\d.])|(?<![\\d,.])${String(n)}\\s*rupees?`, 'gi');
  const text = story.text.replace(/(\d),(?=\d)/g, '$1');
  let m: RegExpExecArray | null;
  const outRe = new RegExp(wordsFor(kind, 'out').source, 'gi');
  const inRe = new RegExp(wordsFor(kind, 'in').source, 'gi');
  while ((m = shown.exec(text)) !== null) {
    const before = text.slice(Math.max(0, m.index - 40), m.index);
    const lastOf = (re: RegExp) => { let at = -1; let x: RegExpExecArray | null; re.lastIndex = 0; while ((x = re.exec(before)) !== null) at = x.index; return at; };
    const o = lastOf(outRe);
    const i = lastOf(inRe);
    if (o < 0 && i < 0) continue;
    out.push(o > i ? 'out' : 'in');
  }
  return out;
}

/** What is said at a beat, with the question beats just before it that write nothing. */
function sayAround(b: Build, beat: number): string {
  const own = b.nodes.find((x) => x.line.beat === beat)?.line.say ?? '';
  const writes = new Set(b.nodes.map((x) => x.line.beat));
  const before: string[] = [];
  for (let i = beat - 1; i >= 0 && before.length < 2 && !writes.has(i) && b.beatSays[i] !== undefined; i--) before.unshift(b.beatSays[i]);
  return [...before, own].join(' ');
}

function checkSide(b: Build, built: SideBuilt, kind: Kind): void {
  const words = wordsFor(kind, built.side);
  const other = wordsFor(kind, built.side === 'out' ? 'in' : 'out');
  if (built.top === undefined) {
    const item = b.items.get(built.items[0]) as LedgerItem;
    const roles = givenRole(b.story, item.value, kind);
    const own = roles.filter((r) => r === built.side).length;
    if (own === 0 || own < roles.length - own) no(`the story does not say ₹${num(item.value)} is ${built.side === 'out' ? 'money going out' : 'money coming in'}`);
    return;
  }
  const beatSet = new Set<number>();
  b.placed.forEach((p, n) => { if (p.side === built.side) beatSet.add(b.nodes[n].line.beat); });
  const text = Array.from(beatSet).map((i) => sayAround(b, i)).join(' ');
  const topSay = sayAround(b, b.nodes[built.top].line.beat);
  // The given amounts in it, by the words before them in the story.
  const leaves = built.items.map((id) => b.items.get(id)).filter((it) => it?.given).map((it) => givenRole(b.story, (it as LedgerItem).value, kind));
  const leavesAgree = leaves.length > 0 && leaves.every((r) => r.length > 0 && r.filter((x) => x === built.side).length * 2 >= r.length);
  if (!words.test(text) && !leavesAgree) no(`the lesson's lines for ${built.side === 'out' ? 'the money going out' : 'the money coming in'} do not say so`);
  if (other.test(text) && !words.test(topSay) && !leavesAgree) no(`the lesson's words for one side are mixed`);
}

// ── The per cent ────────────────────────────────────────────────────────────

interface PercentRead {
  percent: LedgerPercent;
  /** Lines it writes, in order: book entries in the work column. */
  lines: Line[];
  /** The line of the per-cent card (1% route) or the fraction chain. */
  cardLine: Line;
  /** The 1% route's last line (gap ÷ card = per cent). */
  finalLine?: Line;
  helpers: Line[];
}

function readPercent(rest: Line[], gap: Q, base: LedgerBar, answer: Line | undefined): PercentRead {
  const maths = rest.filter((l) => !l.label);
  const labels = rest.filter((l) => l.label);
  for (const l of labels) if (l !== answer && /\d/.test(l.text)) no(`"${l.text}": a label line with numbers the ledger does not use`);
  if (maths.length === 0) no('no per-cent working');
  const first = maths[0];
  const G = num(gap);
  const B = num(base.total);
  const want = R.mul(R.div(gap, base.total), R.q(100));
  if (first.shape?.k === 'frac') {
    const chain = first.shape.chain;
    if (chain[0][0] !== G || chain[0][1] !== B) no(`"${first.text}" does not start from the gap over its base`);
    for (const [a, c] of chain) if (!R.eq(R.q(a, c), R.div(gap, base.total))) no(`"${first.text}" is not true`);
    const small = chain.find(([m, k]) => k >= 2 && k <= 12 && m >= 1 && m <= k);
    // One more line may write the fraction of 100: "1/5 of 100 = 20".
    const tail = maths[1];
    const ts = tail?.shape;
    const tailOk = !!small && maths.length === 2 && ts?.k === 'fracOf' && ts.n === small[0] && ts.d === small[1] && num(ts.of) === 100 && R.eq(ts.r, want);
    if (maths.length > 1 && !tailOk) no('lines after the fraction chain');
    if (small) return { percent: { route: 'fraction', base: base.id, k: small[1], m: small[0], value: want }, lines: tailOk ? [first, tail] : [first], cardLine: first, helpers: [] };
    const lastLink = chain[chain.length - 1];
    if (lastLink[1] !== 100) no(`"${first.text}" does not end out of 100`);
    return { percent: { route: 'chain', base: base.id, chain, value: want }, lines: [first], cardLine: first, helpers: [] };
  }
  // The 1% route: base ÷ 100 = c (or 1% of base = c), working, then gap ÷ c = p.
  const s = first.shape;
  let card: Q | null = null;
  if (s?.k === 'bin' && s.op === '÷' && num(s.a) === B && num(s.b) === 100) card = s.r;
  if (s?.k === 'pctOf' && num(s.p) === 1 && num(s.of) === B) card = s.r;
  if (!card) no(`"${first.text}" is not a per-cent route the ledger draws`);
  const last = maths[maths.length - 1];
  const ls = last.shape;
  if (maths.length < 2 || ls?.k !== 'bin' || ls.op !== '÷' || !R.eq(ls.a, gap) || !R.eq(ls.b, card)) no('the 1% route does not end on gap ÷ 1%');
  const helpers = maths.slice(1, -1);
  let known: Q[] = [gap, card];
  for (const h of helpers) {
    const hs = h.shape;
    if (hs?.k !== 'bin' || (hs.op !== '÷' && hs.op !== '×') || !known.some((k) => R.eq(k, hs.a)) || hs.b.d !== 1 || num(hs.b) < 2 || num(hs.b) > 10) {
      no(`"${h.text}": a step in the 1% route the ledger does not draw`);
    }
    known = [...known, hs.r];
  }
  return { percent: { route: 'onePercent', base: base.id, card, value: ls.r }, lines: maths, cardLine: first, finalLine: last, helpers };
}

// ── The lesson ──────────────────────────────────────────────────────────────

interface Attempt {
  lesson: LivingLesson<LedgerScene>;
}

function attempt(questionId: string, beats: TeachBeat[], correctOptionText: string, node: string, flips: Set<string>, trace: string[]): Attempt {
  const keyed = keyedValue(correctOptionText);
  if (!keyed) no('the keyed answer is not one number');
  const lines = linesOf(beats);
  const answered = answeredAt(beats);
  const answerLine = lines.find((l) => l.answer);
  const region = lines.filter((l) => answered < 0 || l.beat <= answered);
  const firstMaths = region.find((l) => !l.label);
  if (!firstMaths) no('no working');
  const rule = ruleLine(lines, firstMaths.i);
  const ruleOwnBeat = rule && rule.beat <= firstMaths.beat && !lines.some((l) => l.beat === rule.beat && !l.label);
  const startLine = ruleOwnBeat && rule ? rule : firstMaths;
  const start = { beat: startLine.beat, op: startLine.op };
  if (answered >= 0 && answered < start.beat) no('the lesson answers before its working');
  const story = readStory(beats, start);

  // Labels inside the working with numbers in them are something the ledger does not draw.
  const inScene = region.filter((l) => l.i >= startLine.i && l !== rule);
  const work = inScene.filter((l) => !l.label);

  const says = beats.slice(start.beat, answered >= 0 ? answered + 1 : beats.length).map((x) => x.say).join(' \n ');
  const reading = readWorking(work, story, node, says, flips, trace);
  const { nodes, kind } = reading;
  const mNode = nodes[reading.m];
  const rest = inScene.filter((l) => l.i > mNode.line.i);
  for (const l of inScene) {
    if (l.label && l.i < mNode.line.i && /\d/.test(l.text)) no(`"${l.text}": a label line with numbers inside the working`);
  }
  if (keyed.kind && kind !== 'discount' && keyed.kind !== kind) no(`the key says ${keyed.kind} but the lesson finds a ${kind}`);

  const b: Build = { story, nodes, placed: new Map(), items: new Map(), chips: [], book: [], counter: { item: 0, chip: 0, entry: 0 }, sharedChips: new Set(), beatSays: beats.map((x) => x.say) };

  // Sides.
  const ms = mNode.shape as Extract<Shape, { k: 'bin' }>;
  let outB: SideBuilt;
  let inB: SideBuilt | null = null;
  let unknown: { side: 'out' | 'in'; total: Q; known: SideBuilt; op: '+' | '−'; gap: Q } | null = null;
  let gap: Q;
  if (reading.form === 'gap') {
    const [aSrc, bSrc] = mNode.args;
    const aIs: 'out' | 'in' = kind === 'profit' ? 'in' : 'out';
    const bIs: 'out' | 'in' = aIs === 'in' ? 'out' : 'in';
    // The side named first in the lesson is built first, so its items come first.
    const builtA = expandSide(b, aSrc, aIs);
    const builtB = expandSide(b, bSrc, bIs);
    outB = aIs === 'out' ? builtA : builtB;
    inB = aIs === 'in' ? builtA : builtB;
    gap = ms.r;
    if (R.sign(gap) <= 0) no('the two totals are equal');
  } else {
    const gi = mNode.args.findIndex((a) => a.k === 'given' && story.gapGiven.has(num(a.v)));
    const kSrc = mNode.args[1 - gi];
    gap = (mNode.args[gi] as { v: Q }).v;
    const op = ms.op as '+' | '−';
    // Known side, from the kind and the sign: profit: earned = spent + profit; loss: spent = earned + loss.
    let knownSide: 'out' | 'in';
    if (kind === 'profit') knownSide = op === '+' ? 'out' : 'in';
    else if (kind === 'loss') knownSide = op === '+' ? 'in' : 'out';
    else knownSide = op === '+' ? 'in' : 'out';
    const known = expandSide(b, kSrc, knownSide);
    const uSide: 'out' | 'in' = knownSide === 'out' ? 'in' : 'out';
    unknown = { side: uSide, total: ms.r, known, op, gap };
    if (knownSide === 'out') outB = known;
    else { inB = known; outB = { side: 'out', items: [], total: ms.r }; }
    if (knownSide === 'out') inB = { side: 'in', items: [], total: ms.r };
    if (R.sign(ms.r) <= 0) no('a total comes out at nothing');
  }
  const inBuilt = inB as SideBuilt;

  // Every line before the money line is part of one bar.
  for (let i = 0; i < reading.m; i++) if (!b.placed.has(i)) no(`"${nodes[i].line.text}" is not part of either bar`);

  // A chip sits over the part it counts. A worked-out count that is not the count of exactly
  // one part (180 sold, then 120 at one price and 60 at another) stays a line in the book:
  // drawn by the bar's name it would sit over a part it does not count.
  const keep = new Set(b.chips.filter((c) => c.item !== '' && !b.sharedChips.has(c.id)).map((c) => c.id));
  b.chips = b.chips.filter((c) => keep.has(c.id));
  b.placed.forEach((p) => { p.chips = p.chips.filter((id) => keep.has(id)); });

  // Role words.
  if (reading.form === 'gap') { checkSide(b, outB, kind); checkSide(b, inBuilt, kind); }
  else if (unknown) checkSide(b, unknown.known, kind);

  // Bars.
  const perItemLine = rest.find((l) => !l.label);
  const isPerItem = !keyed.percent && perItemLine?.shape?.k === 'bin' && perItemLine.shape.op === '×'
    && reading.form === 'gap' && (R.eq(perItemLine.shape.a, gap) || R.eq(perItemLine.shape.b, gap));
  const multi = !isPerItem && [outB, inBuilt].some((s) => s.items.length >= 2);
  const names = kind === 'discount'
    ? { out: ['Marked price', 'marked'], in: ['Sale price', 'sale'] }
    : multi ? { out: ['Spent', 'spent'], in: ['Earned', 'earned'] } : { out: ['Cost price', 'cost'], in: ['Selling price', 'selling'] };
  const itemsOf = (s: SideBuilt): LedgerItem[] => s.items.map((id) => {
    const it = b.items.get(id) as LedgerItem & { side: string; given: boolean; node?: number };
    const { side: _s, given: _g, node: _n, ...rest2 } = it;
    void _s; void _g; void _n;
    return rest2;
  });
  const bars: LedgerBar[] = [
    { id: 'out', name: names.out[0], role: names.out[1] as LedgerBar['role'], side: 'out', items: itemsOf(outB), total: outB.total },
    { id: 'in', name: names.in[0], role: names.in[1] as LedgerBar['role'], side: 'in', items: itemsOf(inBuilt), total: inBuilt.total },
  ];
  const outBar = bars[0];
  const inBar = bars[1];
  const merges = mergeSmall(b, bars);

  const long = R.cmp(outBar.total, inBar.total) > 0 ? outBar : inBar;
  const short = long === outBar ? inBar : outBar;
  if (kind === 'profit' && long !== inBar) no('a profit, but the money in is not the longer bar');
  if (kind === 'loss' && long !== outBar) no('a loss, but the money out is not the longer bar');
  if (kind === 'discount' && long !== outBar) no('a discount, but the marked price is not the longer bar');
  if (!R.eq(R.sub(long.total, short.total), gap)) no('the gap is not the difference of the two totals');

  // What follows the money line.
  let percent: PercentRead | null = null;
  let perItem: { line: Line; n: number; total: Q } | null = null;
  let reached: number | undefined;
  let answer: LedgerScene['answer'];
  if (keyed.percent) {
    const base = outBar;
    const answerAt = answerLine && answerLine.i > mNode.line.i ? answerLine : undefined;
    percent = readPercent(rest, gap, base, answerAt);
    const p = percent.percent.value;
    if (!R.eq(p, R.mul(R.div(gap, base.total), R.q(100)))) no('the per cent is not the gap over its base');
    if (!R.eq(p, keyed.value)) no('the per cent is not the keyed answer');
    if (answerAt && answerAt.label) {
      const said = keyedValue(answerAt.text.split('=').pop() as string);
      if (!said || !R.eq(said.value, p)) no(`"${answerAt.text}" does not say the per cent the working finds`);
    }
    const text = percentText(p);
    if (!text) no('a per cent the board cannot write');
    answer = { kind: 'percent', value: p, text };
  } else if (isPerItem && perItemLine?.shape?.k === 'bin') {
    const s = perItemLine.shape;
    const nV = R.eq(s.a, gap) ? s.b : s.a;
    const kinds = givenKinds(story, nV);
    if (!kinds?.has('count') || nV.d !== 1) no(`"${perItemLine.text}": the count is not in the story`);
    if (rest.some((l) => l !== perItemLine && (!l.label || /\d/.test(l.text)) && l !== answerLine)) no('lines after the per-item card');
    if (!R.eq(s.r, keyed.value)) no('the card is not the keyed answer');
    perItem = { line: perItemLine, n: num(nV), total: s.r };
    answer = { kind: 'card', value: s.r, text: money(s.r) as string };
  } else {
    const final = reading.form === 'gap' ? gap : (unknown as { total: Q }).total;
    const finalBar = reading.form === 'gap' ? undefined : (unknown as { side: string }).side;
    const extra = rest.filter((l) => !l.label || /\d/.test(l.text));
    const onlyAnswerLabel = extra.length === 1 && extra[0].label && extra[0].answer
      && keyedValue(extra[0].text) !== null && R.eq((keyedValue(extra[0].text) as { value: Q }).value, final);
    if (R.eq(final, keyed.value) && (extra.length === 0 || onlyAnswerLabel)) {
      answer = reading.form === 'gap'
        ? { kind: 'gap', value: final, text: money(final) as string }
        : { kind: 'total', value: final, bar: finalBar, text: money(final) as string };
    } else {
      // Hand back: the lesson carries on from the gap to its answer.
      const fromLines = [outB, inBuilt].some((s) => s.top !== undefined);
      if (!fromLines) no('the scene would only draw the two given prices');
      reached = mNode.line.beat;
      if (reached >= beats.length - 1 || (answered >= 0 && answered <= reached)) no(`₹${num(final)} is not the keyed answer and the lesson does not carry on from it`);
      answer = reading.form === 'gap'
        ? { kind: 'gap', value: final, text: money(final) as string }
        : { kind: 'total', value: final, bar: finalBar, text: money(final) as string };
    }
  }
  if (!answer.text) no('an amount that is not whole paise');

  // ── Frames ──
  const frames: LedgerFrame[] = [];
  const stall = multi;
  frames.push({ say: T.opening(kind, stall && reading.form === 'gap'), ...(ruleOwnBeat && rule ? { note: rule.text } : {}) });

  // Sides that are one amount from the story, in the order the story tells them.
  const givenSides = [outB, inBuilt].filter((s) => s.top === undefined && s.items.length === 1);
  const firstAt = (s: SideBuilt) => story.text.replace(/(\d),(?=\d)/g, '$1').search(new RegExp(`(?<![\\d.])${num(s.total)}(?![\\d.])`));
  givenSides.sort((x, y) => firstAt(x) - firstAt(y));
  for (const s of givenSides) {
    const bar = s.side === 'out' ? outBar : inBar;
    const item = bar.items[0];
    const e: BookEntry = { id: entryId(b), col: s.side, text: money(item.value) as string, kind: 'item', item: item.id, value: item.value };
    b.book.push(e);
    frames.push({ say: T.givenSide(bar), show: [bar.id], add: [item.id], total: [bar.id], book: [e.id], hl: [item.id, e.id] });
  }

  // The working, in the lesson's order.
  const shown = new Set<string>(givenSides.map((s) => s.side));
  const hadItems = new Set<string>();
  for (let i = 0; i < reading.m; i++) {
    const p = b.placed.get(i) as Placed;
    const n = nodes[i];
    const bar = p.side === 'out' ? outBar : inBar;
    const adds = p.adds.map((id) => merges.get(id) ?? id).filter((id, k, arr) => arr.indexOf(id) === k);
    let say: string;
    if (p.entry.kind === 'count') {
      say = T.cap(T.speakShape(n.shape));
    } else if (p.entry.kind === 'item' && b.items.get(p.adds[0])?.count) {
      const it = b.items.get(p.adds[0]) as LedgerItem;
      const c = it.count as { n: number; each: Q };
      say = T.countItem(p.side, c.n, c.each, it.value);
      if (p.totals.length > 0) say += p.side === 'in' ? ' That is all that came in.' : ' That is all that went out.';
    } else if (p.entry.kind === 'total') {
      say = T.totalLine(p.side, p.addedGivens, n.r, hadItems.has(p.side));
    } else {
      say = T.cap(T.speakShape(n.shape));
    }
    const f: LedgerFrame = { say, book: [...p.givenEntries, p.entry.id], hl: [...adds, ...p.givenEntries, p.entry.id] };
    if (!shown.has(p.side) && adds.length > 0) { f.show = [bar.id]; shown.add(p.side); }
    if (adds.length > 0) { f.add = adds; hadItems.add(p.side); }
    if (p.chips.length > 0) f.chip = p.chips;
    if (p.totals.length > 0) f.total = p.totals;
    frames.push(f);
  }
  b.book.push(...Array.from(b.placed.values()).map((p) => p.entry).filter((e) => !b.book.includes(e)));

  // The money line.
  const mEntry: BookEntry = { id: entryId(b), col: 'work', text: bookText(mNode.line.text), kind: 'gap', value: mNode.r };
  b.book.push(mEntry);
  if (reading.form === 'gap') {
    frames.push({ say: T.DROP, drop: true, hl: [short.id] });
    frames.push({ say: T.gapFound(kind, long, gap), gap: true, book: [mEntry.id], hl: ['gap', mEntry.id], ...(answer.kind === 'gap' && !reached ? { ring: true } : {}) });
  } else if (unknown) {
    const uBar = unknown.side === 'out' ? outBar : inBar;
    const kBar = uBar === outBar ? inBar : outBar;
    mEntry.col = unknown.side;
    mEntry.kind = 'total';
    frames.push({ say: T.unknownShown(uBar), show: [uBar.id], hl: [uBar.id] });
    frames.push({ say: T.gapGiven(kind, uBar, kBar, gap), drop: true, gap: true, hl: ['gap'] });
    frames.push({ say: T.unknownFound(unknown.op, unknown.known.total, gap, unknown.total), total: [uBar.id], book: [mEntry.id], hl: [uBar.id, mEntry.id], ...(answer.kind === 'total' && !reached ? { ring: true } : {}) });
  }
  const solve: LedgerStage = { kind: 'solve', frames };
  const stages: LedgerStage[] = [solve];

  // The per cent.
  let card: string | undefined;
  if (percent) {
    const base = outBar;
    const pc = percent.percent;
    const pSaid = percentSaid(pc.value) as string;
    const pf: LedgerFrame[] = [{ say: T.baseLine(kind, base), hl: [base.id] }];
    const entries = percent.lines.map((l) => {
      const e: BookEntry = { id: entryId(b), col: 'work', text: bookText(l.text), kind: 'percent' };
      b.book.push(e);
      return { l, e };
    });
    if (pc.route === 'fraction') {
      pf.push({ say: T.cutLine(kind, base, pc.k, pc.m), cut: true, slide: true, book: [entries[0].e.id], hl: [entries[0].e.id] });
      pf.push({ say: T.fractionAnswer(kind, base, pc.k, pc.m, pSaid), ring: true });
      card = entries[0].e.text;
    } else if (pc.route === 'chain') {
      card = entries[0].e.text;
      pf.push({ say: T.chainCard(pc.chain), card: true, book: [entries[0].e.id], hl: [entries[0].e.id] });
      pf.push({ say: T.chainAnswer(kind, base, pSaid), ring: true });
    } else {
      card = `1% of ${money(base.total)} = ${money(pc.card)}`;
      const cardEntries = entries.slice(0, -1).map((x) => x.e.id);
      const last = entries[entries.length - 1].e.id;
      pf.push({ say: T.onePercentCard(base, pc.card), card: true, cut: true, book: cardEntries, hl: cardEntries });
      pf.push({ say: T.onePercentAnswer(kind, base, gap, pc.card, pSaid), slide: true, book: [last], hl: [last], ring: true });
    }
    stages.push({ kind: 'solve', frames: pf });
  }
  if (perItem) {
    const e: BookEntry = { id: entryId(b), col: 'work', text: bookText(perItem.line.text), kind: 'percent', value: perItem.total };
    b.book.push(e);
    card = e.text;
    answer = { ...answer, entry: e.id };
    // The count is on the card ("4 × 25 = 100"), not a chip: by the selling price it would
    // read as that many sold for one price.
    stages[0].frames.push({
      say: `That is for one. ${perItem.n} were sold, so ${perItem.n} times ${T.sayAmount(gap)} is ${T.sayAmount(perItem.total)}. The total ${T.kindWord(kind)} is ${T.sayAmount(perItem.total)} rupees.`,
      card: true, book: [e.id], hl: [e.id], ring: true,
    });
  }

  // The check.
  const cf: LedgerFrame[] = [];
  if (percent) {
    const pt = percentText(percent.percent.value) as string;
    const e: BookEntry = { id: entryId(b), col: 'work', text: `${pt} of ${plain(outBar.total)} = ${plain(gap)}`, kind: 'check' };
    b.book.push(e);
    cf.push({ say: T.percentCheck(kind, outBar, percentSaid(percent.percent.value) as string, gap), book: [e.id], hl: [e.id] });
  }
  {
    // spent + profit = earned; earned + loss = spent; sale + discount = marked. If the lesson's
    // own line already says that, check the other way round.
    const small = short.total;
    const big = long.total;
    const sameAsWorking = (a: Q, b2: Q, r: Q, op: '+' | '−') => ms.op === op && R.eq(ms.r, r) && ((R.eq(ms.a, a) && R.eq(ms.b, b2)) || (op === '+' && R.eq(ms.a, b2) && R.eq(ms.b, a)));
    let a = small, c = gap, r = big, op: '+' | '−' = '+';
    if (sameAsWorking(a, c, r, op)) { a = big; c = small; r = gap; op = '−'; }
    const e: BookEntry = { id: entryId(b), col: 'work', text: `${plain(a)} ${op} ${plain(c)} = ${plain(r)}`, kind: 'check' };
    b.book.push(e);
    cf.push({ say: T.moneyCheck(a, c, r, op), book: [e.id], hl: [e.id], tick: e.id });
  }
  stages.push({ kind: 'check', frames: cf });

  // Book lines and chips in the order the scene writes them.
  const order = new Map<string, number>();
  stages.flatMap((st) => st.frames).forEach((f, i) => { for (const id of [...(f.book ?? []), ...(f.chip ?? [])]) if (!order.has(id)) order.set(id, i); });
  const at = (id: string) => order.get(id) ?? Number.MAX_SAFE_INTEGER;
  b.book.sort((x, y) => at(x.id) - at(y.id));
  b.chips.sort((x, y) => at(x.id) - at(y.id));
  const givens = Array.from(new Set([...Array.from(story.givens.keys()), ...Array.from(story.percents)]));
  const scene: LedgerScene = {
    board: 'ledger',
    id: `ledger-${questionId}`,
    title: kind === 'discount' ? 'Discount' : 'Profit and loss',
    bars,
    chips: b.chips,
    gap: { kind, short: short.id, long: long.id, value: gap },
    ...(perItem ? { perItem: { n: perItem.n, margin: gap, total: perItem.total } } : {}),
    ...(percent ? { percent: percent.percent } : {}),
    ...(card ? { card } : {}),
    givens,
    answer,
    book: b.book,
    lines: stages,
  };
  const lesson = assembleLesson(beats, scene, start, reached);
  if (reached !== undefined && lesson.after.length === 0) no('nothing after the scene');
  const problems = ledgerProblems(scene);
  if (problems.length > 0) no(problems.join('; '));
  return { lesson };
}

/**
 * Small given amounts added by one line, each thinner than a phone can draw, become one part
 * ("extras") with their exact sum; the book still lists each. Returns old id → merged id.
 */
function mergeSmall(b: Build, bars: LedgerBar[]): Map<string, string> {
  const most = Math.max(...bars.map((x) => num(x.total)));
  const scale = barLength(PHONE.w) / most;
  const out = new Map<string, string>();
  for (const bar of bars) {
    const groups = new Map<number, LedgerItem[]>();
    for (const it of bar.items) {
      const full = b.items.get(it.id);
      if (!full?.given) continue;
      // Given amounts added by the same line.
      const p = Array.from(b.placed.values()).find((x) => x.adds.includes(it.id));
      if (!p) continue;
      const key = Array.from(b.placed.entries()).find(([, x]) => x === p)?.[0] ?? -1;
      groups.set(key, [...(groups.get(key) ?? []), it]);
    }
    groups.forEach((items) => {
      if (!items.some((it) => num(it.value) * scale < MIN_PART)) return;
      if (items.length < 2) no(`₹${num(items[0].value)} is too thin to draw on a phone`);
      const value = items.reduce((s, it) => R.add(s, it.value), R.ZERO);
      if (num(value) * scale < MIN_PART) no('extras too thin to draw on a phone');
      const id = items[0].id;
      const merged: LedgerItem = { id, value, label: 'extras', merged: items.map((it) => it.value) };
      const at = bar.items.findIndex((it) => it.id === id);
      bar.items = bar.items.filter((it) => !items.includes(it));
      bar.items.splice(Math.min(at, bar.items.length), 0, merged);
      for (const it of items) out.set(it.id, id);
      for (const e of b.book) if (e.item && out.has(e.item)) e.item = id;
    });
    for (const it of bar.items) if (num(it.value) * scale < MIN_PART) no(`a part of ₹${num(it.value)} is too thin to draw on a phone`);
  }
  return out;
}

/**
 * Try the lesson, and when an operand could be an earlier result or a given and the first
 * reading fails, the other readings (one or two such operands at a time). Every reading
 * that succeeds has passed every rule, so which one is found does not change what is true.
 */
function tryReadings(questionId: string, beats: TeachBeat[], correctOptionText: string, node: string): Attempt {
  const trace: string[] = [];
  let first: Refusal | null = null;
  try {
    return attempt(questionId, beats, correctOptionText, node, new Set(), trace);
  } catch (e) {
    if (!(e instanceof Refusal)) throw e;
    first = e;
  }
  const keys = Array.from(new Set(trace)).slice(0, 8);
  const tries: string[][] = keys.map((k) => [k]);
  for (let i = 0; i < keys.length; i++) for (let j = i + 1; j < keys.length; j++) tries.push([keys[i], keys[j]]);
  for (const t of tries) {
    try {
      return attempt(questionId, beats, correctOptionText, node, new Set(t), []);
    } catch (e) {
      if (!(e instanceof Refusal)) throw e;
    }
  }
  throw first;
}

/** Why the ledger cannot teach this lesson, or null when it can (for tests and the gallery). */
export function whyNotLedger(questionId: string, beats: TeachBeat[], correctOptionText: string, node = 'gr5_profitloss'): string | null {
  try {
    tryReadings(questionId, beats, correctOptionText, node);
    return null;
  } catch (e) {
    if (e instanceof Refusal) return e.message;
    if (e instanceof Error && /exact|safe|integer/i.test(e.message)) return `numbers too large: ${e.message}`;
    throw e;
  }
}

/** The Living lesson for a profit-and-loss question, or null when the ledger cannot teach it truthfully. */
export function ledgerFromLesson(questionId: string, beats: TeachBeat[], correctOptionText: string, node = 'gr5_profitloss'): LivingLesson<LedgerScene> | null {
  if (!LEDGER_NODES.has(node)) return null;
  try {
    return tryReadings(questionId, beats, correctOptionText, node).lesson;
  } catch (e) {
    if (e instanceof Refusal) return null;
    if (e instanceof Error && /exact|safe|integer/i.test(e.message)) return null;
    throw e;
  }
}
