/**
 * The square and root board's generator: from the question's own numbers and the
 * lesson's method (read by fromLesson.ts), the whole scene: pictures, rows of working,
 * what Sparky says and where every number comes from. Exact integer arithmetic only.
 *
 * Shapes (design section 2): square of n, square root (fences, last digit, test; or a
 * walk up for roots up to 10), root equation √x + a = b, least number to add or take
 * away (or left over), least or greatest square with so many digits, grow a square (a
 * row and a column, a border, k more on two sides, the gap backwards), and which option
 * is (not) a square. Returns null (refuses) whenever something does not fit: the
 * ordinary lesson then plays. The truth rules (checks.ts) are written apart from this
 * file and run on everything it makes. Pure; client-safe.
 */

import type { GrowHow, Picture, SquareAsk, SquareFrame, SquareGiven, SquareGoal, SquareLine, SquareScene, SquareToken, StageOp, Verdict } from './types';
import { refuse, Refuse, W, hash } from './words';

/**
 * How the lesson works out a square: tables, split the second number, round up and take
 * back, or (a tens square, 20 × 20 up to 90 × 90) blocks of 10 by 10: 2 × 2 = 4, so 20 × 20 = 400.
 */
export type Method = { kind: 'table' } | { kind: 'split'; parts: number[] } | { kind: 'roundUp'; m: number } | { kind: 'tens' };

/** How the lesson settles one option of a "which is a square" question. */
export interface Settle {
  /** Index into given.options. */
  option: number;
  as: Verdict;
  /** gap: the square below is k × k. */
  k?: number;
  /** lands: the root. */
  r?: number;
  /** lands: work the square out on a picture (else the lesson's bare fact r × r = o is written). */
  work?: boolean;
}

export interface SquareSceneInput {
  /** Names the scene and picks the phrasing (stable). */
  id: string;
  goal: SquareGoal;
  given: SquareGiven;
  how?: GrowHow;
  /** The lesson's way of working out a square, by its side (from its own lines). */
  methods?: Record<number, Method>;
  /** Every k × k = v (or k² = v) the lesson writes, for the rule that the lesson agrees with us. */
  lessonSquares?: Record<number, number>;
  /** Which option: each option, in the order the lesson settles it. */
  settle?: Settle[];
}

export const TILE_CAP = 12;
/** A "which is a square" scene longer than this is refused (lead's ruling 7). */
export const WHICH_MAX_FRAMES = 16;

export function isqrt(n: number): number {
  let r = Math.floor(Math.sqrt(n));
  while (r * r > n) r--;
  while ((r + 1) * (r + 1) <= n) r++;
  return r;
}

const whole = (n: unknown): n is number => typeof n === 'number' && Number.isInteger(n);

/** A number's digits in order, smallest first: 1024 → "0,1,2,4". */
const digitsOf = (n: number): string => String(n).split('').map(Number).sort((x, y) => x - y).join();

/** The way a square of this side is worked out when the lesson does not say: tables, then tens and units. */
export function defaultMethod(s: number): Method | null {
  if (s >= 2 && s <= 10) return { kind: 'table' };
  if (s <= TILE_CAP) return { kind: 'split', parts: [10, s - 10] };
  if (s < 100) return s % 10 === 0 ? null : { kind: 'split', parts: [s - (s % 10), s % 10] };
  if (s < 1000) {
    const parts = [s - (s % 100), (s % 100) - (s % 10), s % 10].filter((p) => p > 0);
    return parts.length >= 2 ? { kind: 'split', parts } : null;
  }
  return null;
}

/** A tens square, 20 × 20 up to 90 × 90, is worked out with blocks of 10 by 10. */
export function isTens(s: number): boolean {
  return whole(s) && s % 10 === 0 && s >= 20 && s <= 90;
}

/** A method that draws truthfully for this side, or null. */
function usable(s: number, m: Method | undefined): Method | null {
  if (!m) return null;
  if (m.kind === 'table') return s >= 2 && s <= 10 ? m : null;
  if (m.kind === 'tens') return isTens(s) ? m : null;
  if (m.kind === 'split') {
    const { parts } = m;
    if (parts.length < 2 || parts.length > 3 || parts.some((p) => !whole(p) || p <= 0)) return null;
    if (parts.reduce((a, b) => a + b, 0) !== s) return null;
    if (s <= TILE_CAP) return parts.length === 2 && parts[0] === 10 ? m : null;
    for (let i = 1; i < parts.length; i++) if (parts[i] > parts[i - 1]) return null;
    return m;
  }
  return s > TILE_CAP && m.m >= 1 && m.m <= 3 && (s + m.m) % 10 === 0 ? m : null;
}

function methodFor(input: SquareSceneInput, s: number): Method {
  const m = usable(s, input.methods?.[s]) ?? defaultMethod(s) ?? (isTens(s) ? { kind: 'tens' } : null);
  if (!m) refuse(`no way to work out ${s} × ${s} on the board`);
  return m;
}

// ── The scene under construction ────────────────────────────────────────────

const OPS = new Set(['×', '+', '−', '=', '÷', '<', '(', ')', '²', '√']);

type Part = string | [string, number | string];

/** A picture before it has an id (distributes over the kinds). */
type NewPicture = Picture extends infer P ? (P extends Picture ? Omit<P, 'id'> & { id?: string } : never) : never;

interface WorkOpts {
  /** Where the side comes from when the picture is first shown. */
  sideFrom: string[];
  /** Write "s² = s × s" first. */
  meaning?: boolean;
  /** The picture is already on the board. */
  pic?: string;
  /** Other moves to play with the first frame (the options row coming on). */
  preStage?: StageOp[];
  /** Said before the first frame's own words. */
  prefix?: string;
  /** Replaces the first frame's own words. */
  firstSay?: string;
  /** A turn before the first frame. */
  firstAsk?: SquareAsk;
  /** Ask what the strips make together. */
  sumAsk?: boolean;
  /** More moves when the whole square's number lands (a test mark on the fence). */
  onTotal?: StageOp[];
  totalSay?: (products: number[], v: number) => string;
  trimSay?: (s: number, m: number, v: number) => string;
}

interface Worked {
  pic: string;
  value: number;
  /** The token holding the value. */
  valueRef: string;
  /** The meaning line's side token, when written. */
  meaningRef?: string;
}

class Builder {
  pictures: Picture[] = [];
  lines: SquareLine[] = [];
  asks = 0;
  private picCount = 0;
  constructor(readonly id: string) {}

  pic(p: NewPicture): string {
    const id = p.id ?? `p${this.picCount++}`;
    this.pictures.push({ ...p, id } as Picture);
    return id;
  }

  /** A row of working. A plain string is a sign (or a word); a pair is a token with that id. */
  row(kind: SquareLine['kind'], parts: Part[]): number {
    const tokens: SquareToken[] = parts.map((p, i) => {
      if (typeof p === 'string') return { id: `op${i}`, text: p, role: OPS.has(p) ? 'op' : 'label' };
      const [id, v] = p;
      return { id, text: String(v), role: typeof v === 'number' ? 'num' : 'label' };
    });
    this.lines.push({ kind, text: tokens.map((t) => t.text).join(' '), tokens, frames: [] });
    return this.lines.length - 1;
  }

  stage(): number {
    this.lines.push({ kind: 'stage', frames: [] });
    return this.lines.length - 1;
  }

  frame(l: number, f: SquareFrame): void {
    if (f.ask) this.asks++;
    this.lines[l].frames.push(f);
  }

  ids(l: number): string[] {
    return (this.lines[l].tokens ?? []).map((t) => t.id);
  }

  /** The tokens from the start of the row up to and including `id`. */
  upTo(l: number, id: string): string[] {
    const all = this.ids(l);
    return all.slice(0, all.indexOf(id) + 1);
  }

  /** The token before `id`, and `id`. */
  withSign(l: number, id: string): string[] {
    const all = this.ids(l);
    const i = all.indexOf(id);
    return i > 0 ? [all[i - 1], id] : [id];
  }

  ref(l: number, id: string): string {
    return `L${l}:${id}`;
  }

  /** A turn, if the scene has room for one more (at most two). */
  ask(a: SquareAsk): SquareAsk | undefined {
    return this.asks < 2 ? a : undefined;
  }
}

/** The choices in a fixed order for this scene, with the index of the one that works. */
function arrange(id: string, move: string, right: string, others: string[]): { choices: string[]; answer: number } {
  const all = [right, ...others.filter((o) => o !== right)];
  const uniq = all.filter((c, i) => all.indexOf(c) === i);
  const shift = hash(id + '#' + move) % uniq.length;
  const choices = uniq.map((_, i) => uniq[(i + shift) % uniq.length]);
  return { choices, answer: choices.indexOf(right) };
}

// ── Working out one square ──────────────────────────────────────────────────

function workSquare(b: Builder, s: number, method: Method, o: WorkOpts): Worked {
  const v = s * s;
  const tiles = method.kind === 'table' || (method.kind === 'split' && s <= TILE_CAP);
  const pid = o.pic ?? b.pic(
    method.kind === 'tens'
      ? { kind: 'blocks', side: s }
      : tiles
        ? { kind: 'tiles', side: s, cutAfter: method.kind === 'split' ? method.parts[0] : undefined }
        : method.kind === 'roundUp'
          ? { kind: 'strips', side: s, parts: [s], roundUp: method.m }
          : { kind: 'strips', side: s, parts: (method as { parts: number[] }).parts },
  );
  const side = `p:${pid}.side`;
  let pending: StageOp[] = [...(o.preStage ?? []), ...(o.pic ? [] : [{ op: 'show', picture: pid, from: o.sideFrom } as StageOp])];
  let first = true;
  const say = (own: string): string => {
    if (!first) return own;
    first = false;
    return o.firstSay ?? (o.prefix ? `${o.prefix} ${own}` : own);
  };
  const ask = (): SquareAsk | undefined => {
    const a = o.firstAsk;
    o.firstAsk = undefined;
    return a;
  };
  const take = (): StageOp[] => {
    const p = pending;
    pending = [];
    return p;
  };
  let meaningRef: string | undefined;

  if (o.meaning) {
    const l = b.row('work', [['a', s], '²', '=', ['b', s], '×', ['c', s]]);
    b.frame(l, { say: say(method.kind === 'tens' ? W.blocks(s) : tiles ? W.tiles(b.id, s) : W.strips(s)), ask: ask(), stage: take(), show: b.ids(l), from: { a: o.sideFrom, b: [side], c: [side] } });
    b.frame(l, { say: W.meaning(s), lift: [`pic:${pid}`] });
    meaningRef = b.ref(l, 'a');
  }

  if (method.kind === 'table') {
    const l = b.row('work', [['a', s], '×', ['b', s], '=', ['v', v]]);
    b.frame(l, {
      say: say(W.table(s, v)),
      ask: ask(),
      stage: [...take(), { op: 'fill', picture: pid, rows: s }, { op: 'count', picture: pid, text: String(v) }],
      show: b.ids(l),
      from: { a: [side], b: [side], v: [`p:${pid}.count`] },
    });
    return { pic: pid, value: v, valueRef: b.ref(l, 'v'), meaningRef };
  }

  if (method.kind === 'tens') {
    // 2 × 2 = 4 blocks, each 10 × 10 = 100: so 20 × 20 = 400.
    const d = s / 10;
    const l1 = b.row('work', [['a', d], '×', ['b', d], '=', ['c', d * d]]);
    b.frame(l1, {
      say: say(W.tensBlocks(s, d)),
      ask: ask(),
      stage: [...take(), { op: 'fill', picture: pid, rows: d }, { op: 'count', picture: pid, text: String(d * d) }],
      show: b.ids(l1),
      from: { a: [`p:${pid}.blocks`], b: [`p:${pid}.blocks`], c: [`p:${pid}.count`] },
    });
    const l2 = b.row('work', [['s0', s], '×', ['s1', s], '=', ['v', v]]);
    const nid = `n${l2}`;
    b.frame(l2, {
      say: W.tensTotal(d * d, v),
      notes: [{ id: nid, text: `${d * d} × 100`, op: '×', at: 'v', from: [b.ref(l1, 'c'), `p:${pid}.block`] }],
      stage: [{ op: 'total', picture: pid, text: String(v) }, ...(o.onTotal ?? [])],
      show: b.ids(l2),
      from: { s0: [side], s1: [side], v: [`note:${nid}`] },
    });
    return { pic: pid, value: v, valueRef: b.ref(l2, 'v'), meaningRef };
  }

  if (method.kind === 'split') {
    const parts = method.parts;
    const l1 = b.row('work', [['s0', s], '×', ['s1', s], '=', ...parts.flatMap((p, i): Part[] => [...(i ? ['+'] : []), [`m${i}`, s], '×', [`p${i}`, p]])]);
    const from1: Record<string, string[]> = { s0: [side], s1: [side] };
    parts.forEach((_, i) => {
      from1[`m${i}`] = [side];
      from1[`p${i}`] = [`p:${pid}.part${i}`];
    });
    b.frame(l1, {
      say: say(W.cut(b.id, parts)),
      ask: ask(),
      stage: [...take(), ...(tiles ? [{ op: 'fill', picture: pid, rows: s } as StageOp] : []), { op: 'cut', picture: pid }],
      show: b.ids(l1),
      from: from1,
    });
    const products = parts.map((p) => s * p);
    const l2 = b.row('work', [['s0', s], '×', ['s1', s], '=', ...products.flatMap((q, i): Part[] => [...(i ? ['+'] : []), [`q${i}`, q]])]);
    parts.forEach((p, i) => {
      const nid = `n${l2}_${i}`;
      const q = `q${i}`;
      b.frame(l2, {
        say: i === 0 ? W.stripFirst(s, p, products[0]) : W.stripNext(s, p, products[i]),
        notes: [{ id: nid, text: `${s} × ${p}`, op: '×', at: q, from: [b.ref(l1, `m${i}`), b.ref(l1, `p${i}`)] }],
        stage: [{ op: 'label', picture: pid, part: i, text: String(products[i]) }],
        show: i === 0 ? b.upTo(l2, q) : b.withSign(l2, q),
        from: i === 0 ? { s0: [b.ref(l1, 's0')], s1: [b.ref(l1, 's1')], [q]: [`note:${nid}`] } : { [q]: [`note:${nid}`] },
      });
    });
    const l3 = b.row('work', [...products.flatMap((q, i): Part[] => [...(i ? ['+'] : []), [`q${i}`, q]]), '=', ['v', v]]);
    const from3: Record<string, string[]> = { v: [`p:${pid}.total`] };
    products.forEach((_, i) => { from3[`q${i}`] = [b.ref(l2, `q${i}`)]; });
    const sumAsk = o.sumAsk
      ? (() => {
          const { choices, answer } = arrange(b.id, 'sum', String(v), [String(v + 10), String(v - 10)]);
          return b.ask({ prompt: 'What do they make together?', choices, answer, ifNot: `Let's put them together: ${products.join(' plus ')}.` });
        })()
      : undefined;
    b.frame(l3, {
      say: (o.totalSay ?? W.together)(products, v),
      ask: sumAsk,
      stage: [{ op: 'total', picture: pid, text: String(v) }, ...(o.onTotal ?? [])],
      show: b.ids(l3),
      from: from3,
    });
    return { pic: pid, value: v, valueRef: b.ref(l3, 'v'), meaningRef };
  }

  // Round up, and take the extra columns back.
  const m = method.m;
  const w = s + m;
  const X = s * w;
  const Y = s * m;
  const l1 = b.row('work', [['s', s], '×', ['w', w], '=', ['x', X]]);
  b.frame(l1, {
    say: say(W.wide(s, w, X)),
    ask: ask(),
    stage: [...take(), { op: 'whole', picture: pid, text: String(X) }],
    show: b.ids(l1),
    from: { s: [side], w: [`p:${pid}.wide`], x: [`p:${pid}.whole`] },
  });
  const l2 = b.row('work', [['x', X], '−', ['y', Y], '=', ['v', v]]);
  const nid = `n${l2}`;
  b.frame(l2, {
    say: (o.trimSay ?? W.trim)(s, m, v),
    stage: [{ op: 'trim', picture: pid }, { op: 'total', picture: pid, text: String(v) }, ...(o.onTotal ?? [])],
    notes: m > 1 ? [{ id: nid, text: `${s} × ${m}`, op: '×', at: 'y', from: [side, `p:${pid}.extra`] }] : undefined,
    show: b.ids(l2),
    from: { x: [b.ref(l1, 'x')], y: m === 1 ? [side] : [`note:${nid}`], v: [`p:${pid}.total`] },
  });
  return { pic: pid, value: v, valueRef: b.ref(l2, 'v'), meaningRef };
}

// ── Shapes ──────────────────────────────────────────────────────────────────

function squareOf(b: Builder, input: SquareSceneInput): number {
  const n = input.given.n;
  if (!whole(n) || n < 2 || n > 999) refuse('no side to square');
  const w = workSquare(b, n, methodFor(input, n), { sideFrom: ['g:n'], meaning: true, sumAsk: true });
  const v = w.value;
  const lr = b.row('result', [['n', n], '²', '=', ['v', v]]);
  b.frame(lr, { say: W.squareResult(n, v), show: b.ids(lr), from: { n: [w.meaningRef!], v: [w.valueRef] }, ringRow: true });
  const lc = b.row('check', ['√', ['v', v], '=', ['n', n]]);
  b.frame(lc, { say: W.squareCheck(n, v), show: b.ids(lc), from: { v: [b.ref(lr, 'v')], n: [`p:${w.pic}.side`] }, tick: true, lift: [`pic:${w.pic}`] });
  return v;
}

/** `N` and where it comes from: the question's number, or (a square found from a sum) a row worked out before. */
function rootOf(b: Builder, input: SquareSceneInput, N: unknown = input.given.N, src = 'g:N'): number {
  if (!whole(N) || N < 4) refuse('no number to root');
  const r = isqrt(N);
  if (r * r !== N) refuse(`${N} is not a square`);
  if (r <= 10) return walkUp(b, N, r, src);
  if (isTens(r)) return tensRoot(b, N, r, src);
  if (r % 10 === 0) refuse('a tens square sits on a fence');
  const a = r - (r % 10);
  const c = a + 10;
  const A = a * a;
  const B = c * c;
  const e = N % 10;
  const digits = Array.from({ length: 10 }, (_, d) => d).filter((d) => (d * d) % 10 === e);
  const cands = digits.map((d) => a + d);
  if (!cands.includes(r) || cands.length > 2) refuse('the last digit does not lead to the root');
  const F = b.pic({ kind: 'fence', pin: N, marks: [
    { id: 'fa', side: a, square: A, role: 'fence' },
    { id: 'fb', side: c, square: B, role: 'fence' },
    { id: 'ft', side: r, square: N, role: 'test' },
  ] });
  const D = b.pic({ kind: 'digits', lastDigit: e, rows: digits.map((d) => ({ digit: d, square: d * d })) });

  const l0 = b.row('work', [['a0', a], '×', ['a1', a], '=', ['s', A]]);
  b.frame(l0, { say: W.fence1(a, A), stage: [{ op: 'show', picture: F, from: [src] }, { op: 'pin', picture: F }, { op: 'mark', picture: F, mark: 'fa' }], show: b.ids(l0), from: { a0: [`m:${F}.fa.side`], a1: [`m:${F}.fa.side`], s: [`m:${F}.fa.square`] } });
  const l1 = b.row('work', [['b0', c], '×', ['b1', c], '=', ['s', B]]);
  b.frame(l1, { say: W.fence2(c, B, N), stage: [{ op: 'mark', picture: F, mark: 'fb' }], show: b.ids(l1), from: { b0: [`m:${F}.fb.side`], b1: [`m:${F}.fb.side`], s: [`m:${F}.fb.square`] } });
  const l2 = b.row('work', ['side', 'between', ['lo', a], 'and', ['hi', c]]);
  const bt = arrange(b.id, 'between', `between ${a} and ${c}`, [`between ${a - 10} and ${a}`, `between ${c} and ${c + 10}`]);
  b.frame(l2, {
    say: W.between(a, c),
    ask: b.ask({ prompt: 'So where is our number?', choices: bt.choices, answer: bt.answer, ifNot: `${N} is more than ${A} and less than ${B}.` }),
    show: b.ids(l2),
    from: { lo: [b.ref(l0, 'a0')], hi: [b.ref(l1, 'b0')] },
    lift: [`p:${F}.pin`],
  });

  const dl: number[] = [];
  digits.forEach((d, i) => {
    const l = b.row('work', [['d0', d], '×', ['d1', d], '=', ['s', d * d]]);
    dl.push(l);
    if (i === 0) b.frame(l, { say: W.endsIn(N, e), stage: [{ op: 'show', picture: D, from: [`p:${F}.pin`] }, { op: 'last', picture: D }], lift: [`p:${D}.last`] });
    b.frame(l, {
      say: i === 1 ? W.digitRow2(d, d * d, e) : W.digitRow(d, d * d),
      stage: [{ op: 'digit', picture: D, row: i }],
      show: b.ids(l),
      from: { d0: [`p:${D}.row${i}.digit`], d1: [`p:${D}.row${i}.digit`], s: [`p:${D}.row${i}.square`] },
    });
  });

  let rRef: string;
  if (cands.length === 2) {
    const [c1, c2] = cands;
    const lc = b.row('work', [['c0', c1], 'or', ['c1', c2]]);
    b.frame(lc, { say: W.candidates(c1, c2), show: b.ids(lc), from: { c0: [b.ref(l0, 'a0'), `p:${D}.row0.digit`], c1: [b.ref(l0, 'a0'), `p:${D}.row1.digit`] } });
    const near = N - A < B - N ? A : B;
    const want = near === A ? c1 : c2;
    if (want !== r) refuse('the root is not the candidate nearer its fence');
    const other = want === c1 ? c2 : c1;
    const ch = arrange(b.id, 'cand', String(r), [String(other)]);
    b.frame(lc, {
      say: W.choose(N, near, r),
      ask: b.ask({ prompt: 'Which shall we try first?', choices: ch.choices, answer: ch.answer, ifNot: `${N} is nearer to ${near}.`, shows: { [1 - ch.answer]: { kind: 'ghostSquare', side: other, square: other * other } } }),
      lift: [`m:${F}.${near === A ? 'fa' : 'fb'}.square`, b.ref(lc, r === c1 ? 'c0' : 'c1')],
    });
    rRef = b.ref(lc, r === c1 ? 'c0' : 'c1');
  } else {
    const lc = b.row('work', ['try', ['c0', r]]);
    b.frame(lc, { say: W.onlyFive(r), show: b.ids(lc), from: { c0: [b.ref(l0, 'a0'), `p:${D}.row0.digit`] } });
    rRef = b.ref(lc, 'c0');
  }

  const method = methodFor(input, r);
  const firstSay = method.kind === 'roundUp' ? W.testRound(r, r + method.m, r * (r + method.m)) : W.test(r, method.kind === 'split' ? method.parts : [r]);
  workSquare(b, r, method, {
    sideFrom: [rRef],
    firstSay,
    onTotal: [{ op: 'mark', picture: F, mark: 'ft' }],
    totalSay: (ps) => W.lands(ps, N),
    trimSay: (s, m) => W.landsRound(s, m, N),
  });
  const lr = b.row('result', ['√', ['N', N], '=', ['r', r]]);
  b.frame(lr, { say: W.rootResult(N, r), show: b.ids(lr), from: { N: [`p:${F}.pin`], r: [rRef] }, ringRow: true });
  const lk = b.row('check', [['r0', r], '×', ['r1', r], '=', ['N', N]]);
  b.frame(lk, { say: W.rootCheck(r, N), show: b.ids(lk), from: { r0: [b.ref(lr, 'r')], r1: [b.ref(lr, 'r')], N: [`p:${F}.pin`] }, tick: true, lift: [`p:${F}.pin`, `m:${F}.ft.square`] });
  return r;
}

/**
 * A tens root (√900): the number is so many hundreds, the blocks of 100 make a square,
 * 3 × 3 = 9, and each block is 10 on a side, so the side is 30.
 */
function tensRoot(b: Builder, N: number, r: number, src: string): number {
  const d = r / 10;
  const B = b.pic({ kind: 'blocks', side: r, unknown: true });
  const l0 = b.row('work', [['N', N], '=', ['c', d * d], '×', ['h', 100]]);
  b.frame(l0, {
    say: W.tensHundreds(N, d * d),
    stage: [{ op: 'show', picture: B, from: [src] }, { op: 'fill', picture: B, rows: d }, { op: 'count', picture: B, text: String(d * d) }],
    show: b.ids(l0),
    from: { N: [src], c: [`p:${B}.count`], h: [`p:${B}.block`] },
  });
  const l1 = b.row('work', [['a', d], '×', ['b', d], '=', ['c', d * d]]);
  b.frame(l1, { say: W.tensRootSquare(d, d * d), show: b.ids(l1), from: { a: [`p:${B}.blocks`], b: [`p:${B}.blocks`], c: [b.ref(l0, 'c')] }, lift: [`pic:${B}`] });
  const lr = b.row('result', ['√', ['N', N], '=', ['r', r]]);
  b.frame(lr, {
    say: W.tensRootSide(d, r),
    stage: [{ op: 'side', picture: B, text: String(r) }],
    notes: [{ id: 'nr', text: `${d} × 10`, op: '×', at: 'r', from: [b.ref(l1, 'a'), `p:${B}.unit`] }],
    show: b.ids(lr),
    from: { N: [b.ref(l0, 'N')], r: ['note:nr'] },
    ringRow: true,
  });
  const lk = b.row('check', [['r0', r], '×', ['r1', r], '=', ['N', N]]);
  b.frame(lk, {
    say: W.rootCheck(r, N),
    stage: [{ op: 'total', picture: B, text: String(N) }],
    show: b.ids(lk),
    from: { r0: [b.ref(lr, 'r')], r1: [b.ref(lr, 'r')], N: [`p:${B}.total`] },
    tick: true,
  });
  return r;
}

/** A root up to 10: one square too small, then a row, a column and a corner. */
function walkUp(b: Builder, N: number, r: number, src: string): number {
  if (r < 2) refuse('nothing to walk up from');
  const k = r - 1;
  const s = k * k;
  const G = b.pic({ kind: 'grow', from: k, to: r, how: 'rowColumn', tiles: true });
  const l0 = b.row('work', [['a', k], '×', ['b', k], '=', ['s', s]]);
  b.frame(l0, { say: W.walkLow(k, s), stage: [{ op: 'show', picture: G, from: [src] }], show: b.ids(l0), from: { a: [`p:${G}.side`], b: [`p:${G}.side`], s: [`p:${G}.old`] } });
  const l1 = b.row('work', [['a', r], '×', ['b', r], '=', ['N', N]]);
  b.frame(l1, {
    say: W.walkUp(r, N),
    stage: [{ op: 'grow', picture: G, piece: 'row' }, { op: 'grow', picture: G, piece: 'column' }, { op: 'grow', picture: G, piece: 'corner' }],
    show: b.ids(l1),
    from: { a: [`p:${G}.new`], b: [`p:${G}.new`], N: [src] },
  });
  const lr = b.row('result', ['√', ['N', N], '=', ['r', r]]);
  b.frame(lr, { say: W.rootResult(N, r), show: b.ids(lr), from: { N: [b.ref(l1, 'N')], r: [b.ref(l1, 'a')] }, ringRow: true });
  const lc = b.row('check', [['s', s], '+', ['a', k], '+', ['b', k], '+', ['c', 1], '=', ['N', N]]);
  b.frame(lc, {
    say: W.walkCheck(s, k, N),
    show: b.ids(lc),
    from: { s: [b.ref(l0, 's')], a: [`p:${G}.row`], b: [`p:${G}.column`], c: [`p:${G}.corner`], N: [b.ref(lr, 'N')] },
    tick: true,
    lift: [`pic:${G}`],
  });
  return r;
}

function rootEquation(b: Builder, input: SquareSceneInput): number {
  const { a, b: bb } = input.given;
  if (!whole(a) || !whole(bb) || a < 1) refuse('not √x + a = b');
  const r = bb - a;
  if (r < 2 || r > 99) refuse('the root is not a side we can draw');
  const v = r * r;
  const method = methodFor(input, r);
  const tiles = method.kind === 'table' || (method.kind === 'split' && r <= TILE_CAP);
  const S = b.pic(
    method.kind === 'tens'
      ? { kind: 'blocks', side: r, unknown: true }
      : tiles
        ? { kind: 'tiles', side: r, cutAfter: method.kind === 'split' ? method.parts[0] : undefined, unknown: true }
        : method.kind === 'roundUp'
          ? { kind: 'strips', side: r, parts: [r], roundUp: method.m, unknown: true }
          : { kind: 'strips', side: r, parts: (method as { parts: number[] }).parts, unknown: true },
  );
  const l0 = b.row('work', ['√', ['x', 'x'], '=', ['b', bb], '−', ['a', a]]);
  b.frame(l0, { say: W.eqUndo(a, bb), show: b.ids(l0), from: { b: ['g:b'], a: ['g:a'] } });
  const l1 = b.row('work', ['√', ['x', 'x'], '=', ['r', r]]);
  b.frame(l1, { say: W.eqRoot(bb, a, r), notes: [{ id: 'nr', text: `${bb} − ${a}`, op: '−', at: 'r', from: [b.ref(l0, 'b'), b.ref(l0, 'a')] }], show: b.ids(l1), from: { r: ['note:nr'] } });
  const l2 = b.row('work', [['x', 'x'], '=', ['r0', r], '×', ['r1', r]]);
  b.frame(l2, { say: W.eqPicture(), stage: [{ op: 'show', picture: S, from: [b.ref(l1, 'r')] }] });
  const ch = arrange(b.id, 'eq', `${r} × ${r}`, [`${r} × 2`, `${r} + ${r}`]);
  b.frame(l2, {
    say: W.eqSide(r),
    ask: b.ask({ prompt: 'So how do we get from the root to x?', choices: ch.choices, answer: ch.answer, ifNot: 'x is every tile in the square: the side times itself.' }),
    stage: [{ op: 'side', picture: S, text: String(r) }],
    show: b.ids(l2),
    from: { r0: [`p:${S}.side`], r1: [`p:${S}.side`] },
  });
  const w = workSquare(b, r, method, { pic: S, sideFrom: [] });
  const lr = b.row('result', [['x', 'x'], '=', ['v', v]]);
  b.frame(lr, { say: W.eqResult(v), show: b.ids(lr), from: { v: [w.valueRef] }, ringRow: true });
  const lc = b.row('check', ['√', ['v', v], '+', ['a', a], '=', ['b', bb]]);
  b.frame(lc, { say: W.eqCheck(v, r, a, bb), show: b.ids(lc), from: { v: [b.ref(lr, 'v')], a: [b.ref(l0, 'a')], b: [b.ref(l0, 'b')] }, tick: true });
  return v;
}

/** Least number to add or take away (or how many are left over): the fence line and a hop. */
function nearest(b: Builder, input: SquareSceneInput): number {
  const { N, add } = input.given;
  const left = !!input.given.left;
  if (!whole(N) || N < 5) refuse('no number to pin');
  const k = isqrt(N);
  if (k * k === N) refuse(`${N} is already a square`);
  const t = add ? k + 1 : k;
  const o = add ? k : k + 1;
  const T = t * t;
  const O = o * o;
  const d = Math.abs(T - N);
  // "1015 − ? = the greatest three-digit square": the square just below must be it.
  const digits = input.given.digits;
  if (digits !== undefined) {
    if (!whole(digits) || add || left) refuse('the greatest square with so many digits is only reached by taking away');
    if (String(T).length !== digits || String(O).length === digits) refuse(`the square just below ${N} is not the greatest with ${digits} digits`);
  }
  const F = b.pic({ kind: 'fence', pin: N, marks: [
    { id: 'mo', side: o, square: O, role: 'neighbour' },
    { id: 'mt', side: t, square: T, role: 'target' },
  ] });
  const l0 = b.stage();
  b.frame(l0, { say: digits !== undefined ? W.boundaryDown(N, digits) : add ? W.wayUp(b.id, N) : W.wayDown(b.id, N, left), stage: [{ op: 'show', picture: F, from: ['g:N'] }, { op: 'pin', picture: F }] });
  const l1 = b.row('work', [['o0', o], '×', ['o1', o], '=', ['s', O]]);
  b.frame(l1, { say: digits !== undefined ? W.boundaryOtherBig(o, O, digits + 1) : W.other(o, O, N, !add), stage: [{ op: 'mark', picture: F, mark: 'mo' }], show: b.ids(l1), from: { o0: [`m:${F}.mo.side`], o1: [`m:${F}.mo.side`], s: [`m:${F}.mo.square`] } });
  const step = add ? 1 : -1;
  const ch = arrange(b.id, 'next', `${t} × ${t}`, [`${t + step} × ${t + step}`, `${t + 2 * step} × ${t + 2 * step}`]);
  const w = workSquare(b, t, methodFor(input, t), {
    sideFrom: [b.ref(l1, 'o0'), 'k:1'],
    prefix: W.nextDoor(o, t),
    firstAsk: b.ask({ prompt: `Which square comes just ${add ? 'after' : 'before'} ${O}?`, choices: ch.choices, answer: ch.answer, ifNot: `Squares come one after another: next door to ${o} times ${o} is ${t} times ${t}.` }),
  });
  const lt = b.row('work', [['t0', t], '×', ['t1', t], '=', ['T', T]]);
  b.frame(lt, { say: W.target(t, T, N), stage: [{ op: 'show', picture: F }, { op: 'mark', picture: F, mark: 'mt' }], show: b.ids(lt), from: { t0: [`p:${w.pic}.side`], t1: [`p:${w.pic}.side`], T: [w.valueRef] } });
  const lg = b.row('result', add ? [['T', T], '−', ['N', N], '=', ['d', d]] : [['N', N], '−', ['T', T], '=', ['d', d]]);
  b.frame(lg, { say: W.gap(N, T, d, !!add, left), stage: [{ op: 'hop', picture: F, to: 'mt', label: String(d) }], show: b.ids(lg), from: { T: [`m:${F}.mt.square`], N: [`p:${F}.pin`], d: [`p:${F}.hop`] }, ringRow: true });
  const lc = b.row('check', [['N', N], add ? '+' : '−', ['d', d], '=', ['T', T]]);
  b.frame(lc, { say: W.gapCheck(N, d, T, t, !!add), stage: [{ op: 'land', picture: F }], show: b.ids(lc), from: { N: [`p:${F}.pin`], d: [b.ref(lg, 'd')], T: [`m:${F}.mt.square`] }, tick: true });
  return d;
}

/** The least (or greatest) square with so many digits. */
function boundary(b: Builder, input: SquareSceneInput): number {
  const { digits, greatest } = input.given;
  if (!whole(digits) || digits < 2 || digits > 5) refuse('no number of digits');
  const P = greatest ? 10 ** digits - 1 : 10 ** (digits - 1);
  if (input.given.N !== P) refuse('the pin is not the boundary number');
  const k = isqrt(P);
  if (k * k === P) refuse('the boundary number is a square itself');
  const t = greatest ? k : k + 1;
  const o = greatest ? k + 1 : k;
  const T = t * t;
  const O = o * o;
  const uses = input.given.uses;
  if (uses !== undefined) {
    if (!Array.isArray(uses) || uses.length !== digits || uses.some((x) => !whole(x) || x < 0 || x > 9)) refuse('not one digit for each place');
    if (digitsOf(T) !== [...uses].sort((x, y) => x - y).join()) refuse(`${T} does not use the digits ${uses.join(', ')}`);
  }
  const F = b.pic({ kind: 'fence', pin: P, marks: [
    { id: 'mo', side: o, square: O, role: 'neighbour' },
    { id: 'mt', side: t, square: T, role: 'target' },
  ] });
  const l0 = b.stage();
  // A digit puzzle names only the number of digits: the pin is worked out from it (1000, or 10000 take away 1).
  const pinFrom = uses === undefined ? ['g:N'] : greatest ? [`k:${10 ** digits}`, 'k:1'] : [`k:${10 ** (digits - 1)}`];
  b.frame(l0, { say: W.boundaryPin(P, digits, !!greatest), stage: [{ op: 'show', picture: F, from: pinFrom }, { op: 'pin', picture: F }] });
  const l1 = b.row('work', [['o0', o], '×', ['o1', o], '=', ['s', O]]);
  b.frame(l1, {
    say: greatest ? W.boundaryOtherBig(o, O, digits + 1) : W.boundaryOther(o, O, digits - 1),
    stage: [{ op: 'mark', picture: F, mark: 'mo' }],
    show: b.ids(l1),
    from: { o0: [`m:${F}.mo.side`], o1: [`m:${F}.mo.side`], s: [`m:${F}.mo.square`] },
  });
  const w = workSquare(b, t, methodFor(input, t), { sideFrom: [b.ref(l1, 'o0'), 'k:1'], prefix: W.nextDoor(o, t) });
  const lr = b.row('result', [['t0', t], '×', ['t1', t], '=', ['T', T]]);
  b.frame(lr, { say: W.boundaryResult(T, digits, !!greatest), stage: [{ op: 'show', picture: F }, { op: 'mark', picture: F, mark: 'mt' }], show: b.ids(lr), from: { t0: [`p:${w.pic}.side`], t1: [`p:${w.pic}.side`], T: [w.valueRef] }, ringRow: true });
  const [lo, hi] = greatest ? ['mt', 'mo'] : ['mo', 'mt'];
  const lc = b.row('check', [['lo', greatest ? T : O], '<', ['p', P], '<', ['hi', greatest ? O : T]]);
  const checkSay = W.boundaryCheck(P, greatest ? T : O, greatest ? O : T);
  b.frame(lc, { say: uses ? `${checkSay} ${W.usesDigits(T, uses)}` : checkSay, show: b.ids(lc), from: { lo: [`m:${F}.${lo}.square`], p: [`p:${F}.pin`], hi: [`m:${F}.${hi}.square`] }, tick: true });
  return T;
}

/** Grow a square: a row and a column, a border all round, or k more on two sides; the answer is the gap. */
function grow(b: Builder, input: SquareSceneInput, how: Exclude<GrowHow, 'gap'>): number {
  const { n, S } = input.given;
  if (!whole(n) || n < 2 || S !== n * n) refuse('no old square');
  const k = how === 'rowColumn' ? 1 : how === 'border' ? 2 : input.given.k;
  if (!whole(k) || k < 1 || (how === 'twoSides' && k < 2)) refuse('no growth');
  const m = n + k;
  const M = m * m;
  const d = M - S;
  const G = b.pic({ kind: 'grow', from: n, to: m, how, tiles: m <= TILE_CAP });
  const l0 = b.stage();
  b.frame(l0, { say: W.growOld(S, n), stage: [{ op: 'show', picture: G, from: ['g:n'] }], lift: [`p:${G}.old`] });
  const l1 = b.row('work', [['n', n], '+', ['k', k], '=', ['m', m]]);
  const kFrom = how === 'twoSides' ? 'g:k' : `k:${k}`;
  const showSide = { show: b.ids(l1), from: { n: [`p:${G}.side`], k: [kFrom], m: [`p:${G}.new`] } };
  if (how === 'rowColumn') {
    b.frame(l1, { say: W.growRow(n), stage: [{ op: 'grow', picture: G, piece: 'row' }] });
    b.frame(l1, { say: W.growColumn(n), stage: [{ op: 'grow', picture: G, piece: 'column' }] });
    b.frame(l1, { say: `${W.growCorner()} ${W.growSide(n, k, m)}`, stage: [{ op: 'grow', picture: G, piece: 'corner' }], ...showSide });
  } else if (how === 'border') {
    b.frame(l1, { say: W.growBorder(m), stage: [{ op: 'grow', picture: G, piece: 'border' }], ...showSide });
  } else {
    b.frame(l1, { say: W.growSides(k, m), stage: [{ op: 'grow', picture: G, piece: 'sides' }], ...showSide });
  }
  const w = workSquare(b, m, methodFor(input, m), { sideFrom: [b.ref(l1, 'm')] });
  const lr = b.row('result', [['M', M], '−', ['S', S], '=', ['d', d]]);
  b.frame(lr, {
    say: W.growGap(M, S, d),
    stage: [{ op: 'show', picture: G }],
    notes: [{ id: 'nd', text: `${M} − ${S}`, op: '−', at: 'd', from: [w.valueRef, `p:${G}.old`] }],
    show: b.ids(lr),
    from: { M: [w.valueRef], S: [`p:${G}.old`], d: ['note:nd'] },
    ringRow: true,
  });
  let lc: number;
  if (how === 'rowColumn') {
    lc = b.row('check', [['a', n], '+', ['b', n], '+', ['c', 1], '=', ['d', d]]);
    b.frame(lc, { say: W.growCheckRow(n, d), show: b.ids(lc), from: { a: [`p:${G}.row`], b: [`p:${G}.column`], c: [`p:${G}.corner`], d: [b.ref(lr, 'd')] }, tick: true, lift: [`pic:${G}`] });
  } else if (how === 'border') {
    lc = b.row('check', [['f', 4], '×', ['a', n], '+', ['c', 4], '=', ['d', d]]);
    b.frame(lc, { say: W.growCheckBorder(n, d), show: b.ids(lc), from: { f: ['k:4'], a: [`p:${G}.side`], c: ['k:4'], d: [b.ref(lr, 'd')] }, tick: true, lift: [`pic:${G}`] });
  } else {
    lc = b.row('check', [['k0', k], '×', ['a', n], '+', ['k1', k], '×', ['b', n], '+', ['k2', k], '×', ['k3', k], '=', ['d', d]]);
    const kk = [b.ref(l1, 'k')];
    b.frame(lc, { say: W.growCheckSides(k, n, d), show: b.ids(lc), from: { k0: kk, k1: kk, k2: kk, k3: kk, a: [`p:${G}.side`], b: [`p:${G}.side`], d: [b.ref(lr, 'd')] }, tick: true, lift: [`pic:${G}`] });
  }
  return d;
}

/** The gap backwards: g more tiles make the next square, so the small one has side (g − 1) ÷ 2. */
function gapBack(b: Builder, input: SquareSceneInput): number {
  const { g, bigger } = input.given;
  if (!whole(g) || g < 3 || g % 2 === 0) refuse('the gap is not odd');
  const h = (g - 1) / 2;
  const s = bigger ? h + 1 : h;
  const V = s * s;
  const G = b.pic({ kind: 'grow', from: h, to: h + 1, how: 'gap', tiles: h + 1 <= TILE_CAP });
  const l0 = b.row('work', [['g', g], '−', ['one', 1], '=', ['g1', g - 1]]);
  b.frame(l0, { say: `Here are the ${g} new tiles: a row, a column and 1 corner.`, stage: [{ op: 'show', picture: G, from: ['g:g'] }] });
  b.frame(l0, { say: W.liftCorner(g), stage: [{ op: 'lift', picture: G }], show: b.ids(l0), from: { g: ['g:g'], one: [`p:${G}.corner`], g1: [`p:${G}.arms`] } });
  const l1 = b.row('work', [['g1', g - 1], '÷', ['two', 2], '=', ['h', h]]);
  b.frame(l1, { say: W.halve(g - 1, h), stage: [{ op: 'split', picture: G }], show: b.ids(l1), from: { g1: [b.ref(l0, 'g1')], two: ['k:2'], h: [`p:${G}.side`] } });
  let sideRef = b.ref(l1, 'h');
  if (bigger) {
    const lb = b.row('work', [['h', h], '+', ['one', 1], '=', ['h1', h + 1]]);
    b.frame(lb, { say: W.biggerSide(h), show: b.ids(lb), from: { h: [b.ref(l1, 'h')], one: ['k:1'], h1: [`p:${G}.new`] } });
    sideRef = b.ref(lb, 'h1');
  }
  const w = workSquare(b, s, methodFor(input, s), { sideFrom: [sideRef] });
  const lr = b.row('result', [['a', s], '×', ['b', s], '=', ['v', V]]);
  b.frame(lr, { say: W.gapSquare(V, !!bigger), show: b.ids(lr), from: { a: [`p:${w.pic}.side`], b: [`p:${w.pic}.side`], v: [w.valueRef] }, ringRow: true });
  const lc = b.row('check', [['h0', h], '×', ['h1', h], '+', ['g', g], '=', ['m0', h + 1], '×', ['m1', h + 1]]);
  b.frame(lc, { say: W.gapCheck2(h, g), stage: [{ op: 'show', picture: G }], show: b.ids(lc), from: { h0: [b.ref(l1, 'h')], h1: [b.ref(l1, 'h')], g: [b.ref(l0, 'g')], m0: [`p:${G}.new`], m1: [`p:${G}.new`] }, tick: true, lift: [`pic:${G}`] });
  return V;
}

/**
 * A number found from its square: "?² = 3² + 4²", "6² + Z² = 10²", "?² − 15² = 64". The
 * squares the question gives are worked out first, then what the unknown square must be
 * (9 + 16 = 25), then its root as on the root shape; the last check puts the number back.
 */
function rootOfSum(b: Builder, input: SquareSceneInput): number {
  const { n, m, k } = input.given;
  const minus = !!input.given.minus;
  if (!whole(n) || n < 2 || n > 999) refuse('no square to start from');
  if (m === undefined ? !whole(k) || k < 1 : !whole(m) || m < 2 || m > 999 || m === n || (minus && m < n)) refuse('not two squares, or a square and a number');
  const w1 = workSquare(b, n, methodFor(input, n), { sideFrom: ['g:n'], prefix: W.twoFirst(n) });
  const w2 = m === undefined ? null : workSquare(b, m, methodFor(input, m), { sideFrom: ['g:m'], prefix: W.twoSecond(m) });
  let T: number;
  let lt: number;
  if (w2) {
    T = minus ? w2.value - w1.value : w1.value + w2.value;
    const [x, y] = minus ? [w2, w1] : [w1, w2];
    lt = b.row('work', [['A', x.value], minus ? '−' : '+', ['B', y.value], '=', ['T', T]]);
    b.frame(lt, {
      say: minus ? W.sumMinus(x.value, y.value, T) : W.sumPlus(x.value, y.value, T),
      notes: [{ id: 'nt', text: `${x.value} ${minus ? '−' : '+'} ${y.value}`, op: minus ? '−' : '+', at: 'T', from: [x.valueRef, y.valueRef] }],
      show: b.ids(lt),
      from: { A: [x.valueRef], B: [y.valueRef], T: ['note:nt'] },
    });
  } else {
    T = (k as number) + w1.value;
    lt = b.row('work', [['K', k as number], '+', ['A', w1.value], '=', ['T', T]]);
    b.frame(lt, {
      say: W.sumPlus(k as number, w1.value, T),
      notes: [{ id: 'nt', text: `${k} + ${w1.value}`, op: '+', at: 'T', from: ['g:k', w1.valueRef] }],
      show: b.ids(lt),
      from: { K: ['g:k'], A: [w1.valueRef], T: ['note:nt'] },
    });
  }
  const r = rootOf(b, input, T, b.ref(lt, 'T'));
  const lr = b.lines.findIndex((l) => l.kind === 'result');
  const rRef = b.ref(lr, 'r');
  // The number back in the question: 3² + 4² = 5², 6² + 8² = 10², 17² − 15² = 64.
  const parts: Part[] = !w2
    ? [['x', r], '²', '−', ['n', n], '²', '=', ['k', k as number]]
    : minus ? [['n', n], '²', '+', ['x', r], '²', '=', ['m', m as number], '²'] : [['n', n], '²', '+', ['m', m as number], '²', '=', ['x', r], '²'];
  const lq = b.row('check', parts);
  const from: Record<string, string[]> = { n: [`p:${w1.pic}.side`], x: [rRef] };
  if (w2) from.m = [`p:${w2.pic}.side`];
  else from.k = ['g:k'];
  b.frame(lq, { say: !w2 ? W.sumBackK(r, n, k as number) : minus ? W.sumBackMinus(n, r, m as number) : W.sumBackPlus(n, m as number, r), show: b.ids(lq), from, tick: true });
  return r;
}

/**
 * Two squares, each worked out on its own picture in the lesson's order, then their
 * difference (bigger take away smaller) or their sum, in the order the lesson writes it.
 */
function twoSquares(b: Builder, input: SquareSceneInput): number {
  const { n, m } = input.given;
  const minus = !!input.given.minus;
  if (!whole(n) || !whole(m) || n < 2 || m < 2 || n > 999 || m > 999 || n === m) refuse('not two different sides');
  const w1 = workSquare(b, n, methodFor(input, n), { sideFrom: ['g:n'], prefix: W.twoFirst(n) });
  const w2 = workSquare(b, m, methodFor(input, m), { sideFrom: ['g:m'], prefix: W.twoSecond(m) });
  // The answer row: the bigger square first for a difference; for a sum, the lesson's order.
  const [x, y] = minus ? (n > m ? [w1, w2] : [w2, w1]) : input.given.sumFirst === m ? [w2, w1] : [w1, w2];
  const sx = x === w1 ? n : m;
  const sy = y === w1 ? n : m;
  const value = minus ? x.value - y.value : x.value + y.value;
  const lr = b.row('result', [['A', x.value], minus ? '−' : '+', ['B', y.value], '=', ['v', value]]);
  b.frame(lr, {
    say: minus ? W.twoMinus(x.value, y.value, value) : W.twoPlus(x.value, y.value, value),
    notes: [{ id: 'nv', text: `${x.value} ${minus ? '−' : '+'} ${y.value}`, op: minus ? '−' : '+', at: 'v', from: [x.valueRef, y.valueRef] }],
    show: b.ids(lr),
    from: { A: [x.valueRef], B: [y.valueRef], v: ['note:nv'] },
    ringRow: true,
  });
  const lc = b.row('check', [['x', sx], '²', minus ? '−' : '+', ['y', sy], '²', '=', ['v', value]]);
  b.frame(lc, {
    say: minus ? W.twoCheckMinus(sx, sy, value) : W.twoCheckPlus(sx, sy, value),
    show: b.ids(lc),
    from: { x: [`p:${x.pic}.side`], y: [`p:${y.pic}.side`], v: [b.ref(lr, 'v')] },
    tick: true,
  });
  return value;
}

/** Which option is (not) a square: each option settled in the lesson's order. */
function whichOption(b: Builder, input: SquareSceneInput): number {
  const { options, not } = input.given;
  const settle = input.settle ?? [];
  if (!Array.isArray(options) || options.length < 2 || options.some((o) => !whole(o) || o < 1)) refuse('the options are not whole numbers');
  if (settle.length !== options.length || new Set(settle.map((s) => s.option)).size !== options.length) refuse('not every option is settled');
  const O = b.pic({ kind: 'options', values: options });
  const fits = settle.filter((s) => (not ? s.as !== 'lands' : s.as === 'lands'));
  if (fits.length !== 1) refuse('not exactly one option fits');
  const answer = options[fits[0].option];
  let first = true;
  const showO = (): StageOp[] => {
    if (!first) return [];
    first = false;
    return [{ op: 'show', picture: O }];
  };
  let checkAt: (() => void) | null = null;
  for (const s of settle) {
    const o = options[s.option];
    const optRef = `p:${O}.opt${s.option}`;
    if (s.as === 'lastDigit') {
      const e = o % 10;
      const oneZero = o % 10 === 0 && o % 100 !== 0;
      const l = b.row('work', oneZero ? [['o', o], 'ends', 'in', 'one', 'zero'] : [['o', o], 'ends', 'in', ['e', e]]);
      b.frame(l, {
        say: oneZero ? W.whichZero(o) : W.whichLast(o, e),
        stage: [...showO(), { op: 'verdict', picture: O, option: s.option, as: 'lastDigit' }],
        show: b.ids(l),
        from: oneZero ? { o: [optRef] } : { o: [optRef], e: [`p:${O}.last${s.option}`] },
      });
      if (not && s === fits[0]) refuse('a last-digit verdict cannot be the answer row');
      continue;
    }
    if (s.as === 'lastTwo') {
      const t = o % 100;
      if (o % 10 !== 5 || t === 25 || t < 10) refuse('a last-two-digits verdict for a number that does not end in 5 without 25');
      const l = b.row('work', [['o', o], 'ends', 'in', ['t', t]]);
      b.frame(l, {
        say: W.whichFive(o, t),
        stage: [...showO(), { op: 'verdict', picture: O, option: s.option, as: 'lastTwo' }],
        show: b.ids(l),
        from: { o: [optRef], t: [`p:${O}.two${s.option}`] },
      });
      if (not && s === fits[0]) refuse('a last-two-digits verdict cannot be the answer row');
      continue;
    }
    if (s.as === 'gap') {
      const k = s.k;
      if (!whole(k) || k < 1) refuse('no squares around the option');
      const F = b.pic({ kind: 'fence', pin: o, marks: [
        { id: 'lo', side: k, square: k * k, role: 'neighbour' },
        { id: 'hi', side: k + 1, square: (k + 1) * (k + 1), role: 'neighbour' },
      ] });
      const l1 = b.row('work', [['a', k], '×', ['b', k], '=', ['s', k * k]]);
      b.frame(l1, { say: W.whichTest(o, k, k * k), stage: [...showO(), { op: 'show', picture: F, from: [optRef] }, { op: 'pin', picture: F }, { op: 'mark', picture: F, mark: 'lo' }], show: b.ids(l1), from: { a: [`m:${F}.lo.side`], b: [`m:${F}.lo.side`], s: [`m:${F}.lo.square`] } });
      const l2 = b.row('work', [['a', k + 1], '×', ['b', k + 1], '=', ['s', (k + 1) * (k + 1)]]);
      b.frame(l2, { say: W.whichGap(k + 1, (k + 1) * (k + 1), o), stage: [{ op: 'mark', picture: F, mark: 'hi' }, { op: 'verdict', picture: O, option: s.option, as: 'gap' }], show: b.ids(l2), from: { a: [`m:${F}.hi.side`], b: [`m:${F}.hi.side`], s: [`m:${F}.hi.square`] } });
      if (not && s === fits[0]) {
        const lr = b.row('result', [['lo', k * k], '<', ['o', o], '<', ['hi', (k + 1) * (k + 1)]]);
        b.frame(lr, { say: W.whichNot(o), show: b.ids(lr), from: { lo: [b.ref(l1, 's')], o: [`p:${F}.pin`], hi: [b.ref(l2, 's')] }, ringRow: true });
        checkAt = () => {
          const lc = b.row('check', [['a', k], '×', ['b', k], '<', ['o', o], '<', ['c', k + 1], '×', ['d', k + 1]]);
          b.frame(lc, { say: W.whichCheckNot(o, k), show: b.ids(lc), from: { a: [b.ref(l1, 'a')], b: [b.ref(l1, 'a')], o: [b.ref(lr, 'o')], c: [b.ref(l2, 'a')], d: [b.ref(l2, 'a')] }, tick: true });
        };
      }
      continue;
    }
    // lands
    const r = s.r;
    if (!whole(r) || r * r !== o) refuse('the option does not land');
    const isAnswer = !not && s === fits[0];
    const l = (() => {
      if (!s.work) {
        const lb = b.row(isAnswer ? 'result' : 'work', [['r0', r], '×', ['r1', r], '=', ['o', o]]);
        b.frame(lb, {
          say: isAnswer ? `${W.whichLands(r, o)} ${W.whichIs(o)}` : W.whichLands(r, o),
          stage: [...showO(), { op: 'verdict', picture: O, option: s.option, as: 'lands' }],
          show: b.ids(lb),
          from: { r0: [`p:${O}.root${s.option}`], r1: [`p:${O}.root${s.option}`], o: [optRef] },
          ringRow: isAnswer ? true : undefined,
        });
        return lb;
      }
      const w = workSquare(b, r, methodFor(input, r), { sideFrom: [`p:${O}.root${s.option}`], preStage: showO(), prefix: W.whichTry(o, r), onTotal: [{ op: 'verdict', picture: O, option: s.option, as: 'lands' }] });
      const lw = b.row(isAnswer ? 'result' : 'work', [['r0', r], '×', ['r1', r], '=', ['o', o]]);
      b.frame(lw, { say: isAnswer ? `${W.whichLands(r, o)} ${W.whichIs(o)}` : W.whichLands(r, o), show: b.ids(lw), from: { r0: [`p:${w.pic}.side`], r1: [`p:${w.pic}.side`], o: [w.valueRef] }, ringRow: isAnswer ? true : undefined });
      return lw;
    })();
    if (isAnswer) {
      const lr = l;
      checkAt = () => {
        const lc = b.row('check', ['√', ['o', o], '=', ['r', r]]);
        b.frame(lc, { say: W.whichCheckIs(o, r), show: b.ids(lc), from: { o: [b.ref(lr, 'o')], r: [b.ref(lr, 'r0')] }, tick: true });
      };
    }
  }
  if (!checkAt) refuse('no answer row');
  (checkAt as () => void)();
  const frames = b.lines.reduce((n, l) => n + l.frames.length, 0);
  if (frames > WHICH_MAX_FRAMES) refuse(`${frames} frames is too long for one turn of options`);
  return answer;
}

// ── Entry points ────────────────────────────────────────────────────────────

const TITLES: Record<SquareGoal, string> = {
  square: 'Square of a number',
  root: 'Square root',
  nearest: 'Nearest square',
  boundary: 'Square with so many digits',
  grow: 'Grow a square',
  which: 'Which is a square?',
  rootEquation: 'Root equation',
  layers: 'Odd numbers make a square',
  twoSquares: 'Two squares',
  rootOfSum: 'A number from its square',
};

/** Why this input makes no scene, or null when it makes one. */
export function whySquareNot(input: SquareSceneInput): string | null {
  try {
    make(input);
    return null;
  } catch (e) {
    if (e instanceof Refuse) return e.message;
    throw e;
  }
}

export function buildSquareScene(input: SquareSceneInput): SquareScene | null {
  try {
    return make(input);
  } catch (e) {
    if (e instanceof Refuse) return null;
    throw e;
  }
}

function make(input: SquareSceneInput): SquareScene {
  // The lesson's own square facts must be true (rule 17).
  for (const [k, v] of Object.entries(input.lessonSquares ?? {})) {
    if (Number(k) * Number(k) !== v) refuse(`the lesson's ${k} × ${k} = ${v} is not ours`);
  }
  const b = new Builder(input.id);
  let value: number;
  switch (input.goal) {
    case 'square': value = squareOf(b, input); break;
    case 'root': value = rootOf(b, input); break;
    case 'rootEquation': value = rootEquation(b, input); break;
    case 'nearest': value = nearest(b, input); break;
    case 'boundary': value = boundary(b, input); break;
    case 'grow':
      if (!input.how) refuse('no way to grow');
      value = input.how === 'gap' ? gapBack(b, input) : grow(b, input, input.how);
      break;
    case 'which': value = whichOption(b, input); break;
    case 'twoSquares': value = twoSquares(b, input); break;
    case 'rootOfSum': value = rootOfSum(b, input); break;
    default: refuse('not on this board yet');
  }
  return {
    board: 'squares',
    id: input.id,
    title: TITLES[input.goal],
    goal: input.goal,
    how: input.goal === 'grow' ? input.how : undefined,
    given: { ...input.given },
    expect: { value },
    pictures: b.pictures,
    lines: b.lines,
  };
}
