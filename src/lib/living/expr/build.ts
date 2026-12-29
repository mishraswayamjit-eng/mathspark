/**
 * The expressions board's generator: an expression, simplified one operation per
 * line in the order of operations, as a Living scene (./types.ts).
 *
 * Deterministic code, no model. Every number is exact (../build/rational.ts).
 * It refuses (returns null) whatever it cannot teach truthfully: fractions written
 * a/b, "of", numbers written next to a bracket, a result that is not a short
 * decimal, a negative result when the question has no negative numbers, a negative
 * result inside a bracket, a single operation (that belongs to the place-value
 * board), lines too long for a phone, or more than eight jobs. Its scenes are
 * checked again by ./checks.ts before a child sees one.
 *
 * Integer scenes (`integers`, design V3) are plus and minus of whole numbers only.
 * There a single operation and negative results are fine (they are the point), and
 * every move is also a hop on a number-line strip under the ladder. A single move
 * that crosses 0 is split first ("make zero": "(−6) + 9" → "(−6) + 6 + 3").
 */

import * as R from '../build/rational';
import type { Q } from '../build/rational';
import type { Ink, Note } from '../flow';
import type { ExprAsk, ExprFrame, ExprHop, ExprLine, ExprNumberLine, ExprOp, ExprScene, ExprToken, ExprTrap, OpenGlyph } from './types';
import { MAX_TICKS, WAYS } from './types';
import {
  ExprRefusal, OP_WORD, UNDO, apply, coefValue, evaluate, isMulDiv, lineText, numText, numValue, readExpression, refuse, sayValue,
} from './tokens';

/** Longest line the phone board takes (about 38 characters at the smallest size). */
export const MAX_LINE_CHARS = 38;
/** Most jobs (operations) in one scene. */
export const MAX_JOBS = 8;

export interface ExprSceneInput {
  /** The question id: the scene id, and the order of the choices. */
  id: string;
  /** The lesson's first line of maths, as written: "72 ÷ 6 × 3 − [15 − {9 − (7 − 2 × 2)}]". */
  start: string;
  /** For a substitution: the expression with letters ("2x + 2 − 3") that `start` puts values into. */
  letters?: string;
  /** The values of the letters: { x: '7' }. */
  given?: Record<string, string>;
  /**
   * The lesson's intro has already said every letter's value ("We know that x is 6"), so
   * the opening line does not say "Here x is 6" again: it says what goes where, shortly.
   */
  givenSaid?: boolean;
  /** What the lesson says as it writes the start line. */
  firstSay?: string;
  /** Integer scenes (design V3): plus and minus of whole numbers, with a number-line strip. */
  integers?: boolean;
  /**
   * The scene works out one step of a longer question (the lesson's own ending takes
   * over), so the ring says where we have got to, never "the answer".
   */
  reach?: boolean;
  /** What the ring says, when the scene's value is not simply "the answer" (an option, a statement). */
  ringSay?: (value: string) => string;
  /** Carried onto the scene for its truth rules: what the keyed answer says the start line is. */
  claim?: ExprScene['claim'];
  /** Carried onto the scene: the lesson's run of single steps that the start line writes as one. */
  run?: string[];
  /** Carried onto the scene: letters whose values come from the others. */
  derived?: ExprScene['derived'];
}

export function buildExpressionScene(input: ExprSceneInput): ExprScene | null {
  try {
    return build(input);
  } catch (e) {
    if (e instanceof ExprRefusal) return null;
    // The exact-number helpers throw on numbers too large to keep exact.
    if (e instanceof Error && /too large|Division by zero|Not a number/.test(e.message)) return null;
    throw e;
  }
}

/** Why the generator refuses this input, or null when it makes a scene. For coverage reports. */
export function whyNotExpression(input: ExprSceneInput): string | null {
  try {
    build(input);
    return null;
  } catch (e) {
    return e instanceof Error ? e.message : String(e);
  }
}

// ── Helpers ──────────────────────────────────────────────────────────────────

const GLYPH_NAME: Record<OpenGlyph, string> = { '(': 'round', '[': 'square', '{': 'curly' };

function cap(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

function hash(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return Math.abs(h);
}

/** A value exactly, with its sign: "7.42", "−3", "20/3". */
function exact(v: Q): string {
  const sign = R.sign(v) < 0 ? '−' : '';
  return sign + (R.decimalText(v, 6) ?? `${Math.abs(v.n)}/${v.d}`);
}

/** The innermost bracket groups (no bracket inside), left to right; the whole line when there are none. */
function innermost(tokens: ExprToken[]): Array<{ open: number; close: number }> {
  const out: Array<{ open: number; close: number }> = [];
  const stack: number[] = [];
  tokens.forEach((t, i) => {
    if (t.kind === 'open') stack.push(i);
    if (t.kind === 'close') {
      const o = stack.pop();
      if (o === undefined) refuse('brackets that do not pair up');
      if (!tokens.slice(o + 1, i).some((x) => x.kind === 'open')) out.push({ open: o, close: i });
    }
  });
  if (out.length === 0) out.push({ open: -1, close: tokens.length });
  return out.sort((a, b) => a.open - b.open);
}

interface Job {
  /** Index of the left operand (for a square, of the number squared). */
  k: number;
  /** A square: the number at k with "²" after it. */
  pow?: boolean;
  /** The group it sits in (open −1: the whole line). */
  group: { open: number; close: number };
  /** Ops in that group, by index. */
  ops: number[];
}

/** The job the order of operations picks: innermost bracket, then × ÷ left to right, then + − left to right. */
function nextJob(tokens: ExprToken[]): Job {
  const group = innermost(tokens)[0];
  const ops: number[] = [];
  for (let i = group.open + 1; i < group.close; i++) if (tokens[i].kind === 'op') ops.push(i);
  // Squares come before × and ÷: the leftmost number with "²" after it.
  for (let i = group.open + 1; i < group.close; i++) {
    if (tokens[i].kind === 'num' && tokens[i + 1]?.kind === 'sq') return { k: i, group, ops, pow: true };
  }
  if (ops.length === 0) refuse('brackets around a single number');
  const md = ops.filter((i) => { const t = tokens[i]; return t.kind === 'op' && isMulDiv(t.op); });
  const at = md.length > 0 ? md[0] : ops[0];
  return { k: at - 1, group, ops };
}

function opOf(t: ExprToken): ExprOp {
  if (t.kind !== 'op') refuse('not a sign');
  return t.op;
}

function valueOf(t: ExprToken): Q {
  if (t.kind !== 'num') refuse('a letter left in the working');
  return numValue(t.text);
}

/** "4.2 divided by 6". */
function sayJob(a: Q, op: ExprOp, b: Q): string {
  return `${sayValue(a)} ${OP_WORD[op]} ${sayValue(b)}`;
}

/** The ink a job is drawn in: brackets teal, × ÷ indigo, + − the hint ink. */
function inkOf(bracketed: boolean, op: ExprOp): Ink {
  return bracketed ? 'b' : isMulDiv(op) ? 'a' : 'op';
}

function opsIn(tokens: ExprToken[]): number {
  return tokens.filter((t) => t.kind === 'op').length;
}

/** Jobs a line holds: its signs and its squares. */
function jobsIn(tokens: ExprToken[]): number {
  return opsIn(tokens) + tokens.filter((t) => t.kind === 'sq').length;
}

// ── Integer scenes: hops on the number-line strip ────────────────────────────

/** "+9", "−11": a signed number of steps. */
export function signedText(v: Q): string {
  return (R.sign(v) < 0 ? '−' : '+') + (R.decimalText(R.abs(v), 6) ?? '');
}

/** "1 step", "8 steps". */
function steps(n: Q): string {
  const t = R.decimalText(R.abs(n), 6) ?? '';
  return R.isOne(R.abs(n)) ? `${t} step` : `${t} steps`;
}

/** The move "op b" in words: "plus 8", "minus 11", "taking away minus 2", "adding minus 4". */
function sayMove(op: ExprOp, b: Q): string {
  if (R.sign(b) < 0) return op === '−' ? `taking away ${sayValue(b)}` : `adding ${sayValue(b)}`;
  return `${OP_WORD[op]} ${sayValue(b)}`;
}

/** How the move "op b" hops, in words: "8 steps to the right", with why when b is negative. */
function sayHop(op: ExprOp, b: Q, effect: Q): string {
  const way = `${steps(effect)} to the ${R.sign(effect) > 0 ? 'right' : 'left'}`;
  if (R.sign(b) >= 0) return cap(way);
  const size = R.decimalText(R.abs(b), 6) ?? '';
  return op === '−'
    ? `Taking away ${sayValue(b)} is the same as adding ${size}: ${way}`
    : `Adding ${sayValue(b)} is the same as taking away ${size}: ${way}`;
}

/** When a hop passes 0: "3 of them take us to 0, and 5 more go past it." */
function sayThroughZero(from: Q, to: Q): string {
  if (R.isZero(from) || R.isZero(to) || R.sign(from) === R.sign(to)) return '';
  const a = R.abs(from);
  const b = R.abs(to);
  const at = R.decimalText(a, 6) ?? '';
  const past = R.decimalText(b, 6) ?? '';
  return ` ${at} of them ${R.isOne(a) ? 'takes' : 'take'} us to 0, and ${past} more ${R.isOne(b) ? 'goes' : 'go'} past it.`;
}

/** Why a hop goes the way it does, said after a choice that goes the other way. Never "wrong". */
function sayWhyWay(op: ExprOp, b: Q, effect: Q): string {
  const n = steps(effect);
  if (R.sign(b) < 0) {
    return op === '−'
      ? `Taking away a minus number takes us to the right: ${n} right.`
      : `Adding a minus number takes us to the left: ${n} left.`;
  }
  return op === '+' ? `Plus takes us to the right: ${n} right.` : `Minus takes us to the left: ${n} left.`;
}

/** Plus and minus of whole numbers only, with no brackets or letters. */
function integerShape(tokens: ExprToken[]): void {
  for (const t of tokens) {
    if (t.kind === 'op' && (t.op === '+' || t.op === '−')) continue;
    if (t.kind === 'num' && numValue(t.text).d === 1) continue;
    refuse('an integer scene is plus and minus of whole numbers only');
  }
}

/**
 * The strip: a tick for every whole number from one below the lowest place the marker
 * visits (or 0) to one above the highest, at most 40 ticks, so every hop counts steps a
 * child can see. Null when that is too long.
 */
export function stripFor(values: Q[]): ExprNumberLine | null {
  const nums = values.map((v) => R.toNumber(v));
  if (nums.some((v) => !Number.isInteger(v))) return null;
  const min = Math.min(0, ...nums) - 1;
  const max = Math.max(0, ...nums) + 1;
  return max - min + 1 <= MAX_TICKS ? { min, max, step: 1 } : null;
}

// ── The generator ────────────────────────────────────────────────────────────

function build(input: ExprSceneInput): ExprScene {
  let idN = 0;
  let noteN = 0;
  const newId = () => 'k' + ++idN;
  const newNote = () => 'w' + ++noteN;
  const seed = hash(input.id);
  const lines: ExprLine[] = [];
  const write = (tokens: ExprToken[], frames: ExprFrame[], kind?: ExprLine['kind']) => {
    const text = lineText(tokens);
    if (text.length > MAX_LINE_CHARS) refuse('a line too long for the phone');
    lines.push({ ...(kind ? { kind } : {}), text, tokens, frames });
  };

  // 1. The start line, and the values put in for any letters ─────────────────
  let tokens: ExprToken[];
  let given: ExprScene['given'];
  const ints = input.integers === true;
  if (input.letters !== undefined) {
    if (ints) refuse('an integer scene with letters');
    const letters = readExpression(input.letters, newId);
    const values = new Map<string, string>();
    for (const [k, v] of Object.entries(input.given ?? {})) {
      if (!/^[a-zA-Z]$/.test(k) || !/^\d+(\.\d+)?$/.test(v)) refuse('a value that is not a plain number');
      values.set(k, v);
    }
    const used = Array.from(new Set(letters.filter((t) => t.kind === 'var').map((t) => (t.kind === 'var' ? t.letter : ''))));
    if (used.length === 0) refuse('no letters to put values in');
    for (const l of used) if (!values.has(l)) refuse('a letter with no value');
    given = used.map((l) => ({ letter: l, value: values.get(l) as string }));
    write(letters, [{ say: givenSay(given, input.givenSaid === true), show: letters.map((t) => t.id) }], 'start');

    // Each letter term becomes "coef × value" (or the value alone), one term per move;
    // everything else comes straight down with the first move.
    const out: ExprToken[] = [];
    const frames: ExprFrame[] = [];
    for (const t of letters) {
      if (t.kind !== 'var') { out.push(t); continue; }
      const value = values.get(t.letter) as string;
      const made: ExprToken[] = t.coef === ''
        ? [{ kind: 'num', id: newId(), text: value }]
        : [{ kind: 'num', id: newId(), text: t.coef }, { kind: 'op', id: newId(), op: '×' }, { kind: 'num', id: newId(), text: value }];
      out.push(...made);
      frames.push({
        say: t.coef === ''
          ? `${value} goes in place of ${t.letter}.`
          : `${t.coef} ${t.letter} means ${t.coef} times ${t.letter}, so it becomes ${t.coef} times ${value}.`,
        show: made.map((m) => m.id),
        from: Object.fromEntries(made.map((m) => [m.id, [t.id]])),
        focus: made.map((m) => m.id),
        focusInk: 'b',
      });
    }
    if (lineText(out) !== tidy(input.start)) refuse('the start line is not the letters with their values put in');
    const plain = out.filter((t) => letters.some((s) => s.id === t.id)).map((t) => t.id);
    // (The opening has just said what goes in, when the intro said the values.)
    frames[0] = { ...frames[0], say: (input.givenSaid ? '' : 'We put the values in. ') + frames[0].say, show: [...plain, ...(frames[0].show ?? [])] };
    write(out, frames, 'subst');
    tokens = out;
  } else {
    tokens = readExpression(input.start, newId);
    if (ints) integerShape(tokens);
    if (tokens.some((t) => t.kind === 'var')) return buildTerms(input, tokens, newId);
    const startFrames: ExprFrame[] = [{ say: input.firstSay ?? 'Here is the expression. Let us work it out, one step at a time.', show: tokens.map((t) => t.id) }];
    // Integer scenes: the marker goes on the strip at the first number.
    if (ints) startFrames.push({ say: `On the number line, we start at ${sayValue(valueOf(tokens[0]))}.`, marker: exact(valueOf(tokens[0])) });
    write(tokens, startFrames, 'start');
  }

  // In an integer scene negative numbers are the point; elsewhere only when the question has them.
  const negatives = ints || tokens.some((t) => t.kind === 'num' && t.text.includes('−'));
  if (jobsIn(tokens) < (ints ? 1 : 2)) refuse('a single operation');
  if (jobsIn(tokens) > MAX_JOBS) refuse('more than eight jobs');
  if (ints && tokens.some((t) => t.kind === 'sq')) refuse('an integer scene with a square');
  const startValue = evaluate(tokens);

  // Integer scenes: one move that crosses 0 is split so its first part makes zero.
  if (ints && tokens.length === 3) {
    const [a, o, b] = tokens;
    const va = valueOf(a);
    const vb = valueOf(b);
    const op = opOf(o);
    const p = op === '+' && R.sign(va) < 0 && R.sign(vb) > 0 && R.cmp(vb, R.neg(va)) > 0 ? R.neg(va)
      : op === '−' && R.sign(va) > 0 && R.sign(vb) > 0 && R.cmp(vb, va) > 0 ? va
        : null;
    if (p) {
      const rest = R.sub(vb, p);
      const P: ExprToken = { kind: 'num', id: newId(), text: R.decimalText(p, 0) as string };
      const O: ExprToken = { kind: 'op', id: newId(), op };
      const Q2: ExprToken = { kind: 'num', id: newId(), text: R.decimalText(rest, 0) as string };
      const next = [a, o, P, O, Q2];
      write(next, [{
        say: `To get to 0 first, we split ${sayValue(vb)} into ${sayValue(p)} and ${sayValue(rest)}: ${steps(p)} take${R.isOne(p) ? 's' : ''} us from ${sayValue(va)} to 0.`,
        show: next.map((t) => t.id),
        from: { [P.id]: [b.id], [O.id]: [b.id], [Q2.id]: [b.id] },
        focus: [P.id, O.id, Q2.id],
        focusInk: 'b',
      }], 'split');
      tokens = next;
    }
  }
  const startTokens = tokens;

  // 2. The ladder: one job per line ───────────────────────────────────────────
  const said = { bracket: false, mulDiv: false, mdLeft: false, addSub: false };
  const hadBrackets = tokens.some((t) => t.kind === 'open');
  const nested = innermost(tokens)[0].open >= 0 && tokens.filter((t) => t.kind === 'open').length > innermost(tokens).length;
  let last: { a: ExprToken; op: ExprToken; b: ExprToken; r: ExprToken; above: number; pow?: boolean } | null = null;
  let firstJob: Job | null = null;
  let saidSquares = false;

  while (tokens.length > 1) {
    const job = nextJob(tokens);
    if (!firstJob) firstJob = job;
    const { k, group } = job;
    if (job.pow) {
      // A square: "5²" becomes "25", as a note "5 × 5" dropping into its place.
      const a = tokens[k];
      const sq = tokens[k + 1];
      const va = valueOf(a);
      if (R.sign(va) < 0) refuse('a negative number squared');
      const r = R.mul(va, va);
      const text = numText(r, k === 0);
      if (text === null) refuse('a result that is not a short decimal');
      const rt: ExprToken = { kind: 'num', id: newId(), text };
      const next = [...tokens.slice(0, k), rt, ...tokens.slice(k + 2)];
      const bracketed = group.open >= 0;
      const done = lines.filter((l) => (l.kind ?? 'solve') === 'solve').length;
      let lead = '';
      if (bracketed && !said.bracket) {
        lead += nested ? 'Brackets inside brackets: we start with the innermost one. ' : 'Brackets come first. ';
        said.bracket = true;
      }
      if (!saidSquares) {
        lead += bracketed ? 'Inside the bracket, squares go first. ' : hadBrackets ? 'The brackets are done. Squares come next, before times and divide. ' : 'Squares come first, before times and divide. ';
        saidSquares = true;
      } else if (done > 0) lead += 'Next, ';
      const base = sayValue(va);
      const above = lines.length - 1;
      const note: Note = { id: newNote(), text: `${(a as { text: string }).text} × ${(a as { text: string }).text}`, place: 'slot', at: rt.id, kind: 'value', from: [a.id, sq.id], ink: 'a' };
      write(next, [
        { say: cap(`${lead}${base} squared means ${base} times ${base}.`), lift: [a.id, sq.id], liftInk: 'a', show: next.filter((t) => t.id !== rt.id).map((t) => t.id) },
        { say: cap(`${base} times ${base} is ${sayValue(r)}.`), notes: [note], show: [rt.id], from: { [rt.id]: ['note:' + note.id] }, focus: [rt.id], focusInk: 'a' },
      ]);
      last = { a, op: sq, b: a, r: rt, above, pow: true };
      tokens = next;
      continue;
    }
    const a = tokens[k];
    const o = tokens[k + 1];
    const b = tokens[k + 2];
    const va = valueOf(a);
    const op = opOf(o);
    const vb = valueOf(b);
    const r = apply(va, op, vb);
    const bracketed = group.open >= 0;
    if (R.sign(r) < 0) {
      if (!negatives) refuse('a negative result');
      if (bracketed) refuse('a negative result inside a bracket');
    }
    if (ints && r.d !== 1) refuse('an integer scene with a result that is not a whole number');
    const fills = bracketed && group.open === k - 1 && group.close === k + 3;
    const at = fills ? group.open : k;
    const text = numText(r, at === 0);
    if (text === null) refuse('a result that is not a short decimal');
    const rt: ExprToken = { kind: 'num', id: newId(), text };
    const next = fills
      ? [...tokens.slice(0, group.open), rt, ...tokens.slice(group.close + 1)]
      : [...tokens.slice(0, k), rt, ...tokens.slice(k + 3)];
    const ink = inkOf(bracketed, op);
    const glyph = bracketed ? (tokens[group.open] as { glyph: OpenGlyph }).glyph : '(';

    // What is said as the job lights up.
    const md = job.ops.filter((i) => isMulDiv(opOf(tokens[i])));
    const sameRank = isMulDiv(op) ? md.length : job.ops.length - md.length;
    const onlyOne = job.ops.length === 1;
    const done = lines.filter((l) => (l.kind ?? 'solve') === 'solve').length;
    let lead = '';
    if (bracketed) {
      if (!said.bracket) lead += nested ? 'Brackets inside brackets: we start with the innermost one. ' : 'Brackets come first. ';
      said.bracket = true;
      lead += `Inside the ${GLYPH_NAME[glyph]} bracket, `;
      if (isMulDiv(op) && md.length < job.ops.length) lead += 'times and divide go first: ';
      else if (sameRank > 1) lead += 'we go left to right: ';
    } else if (isMulDiv(op)) {
      const addSub = md.length < job.ops.length;
      if (addSub && !said.mulDiv) {
        lead += hadBrackets ? 'The brackets are done. Times and divide come next, before plus and minus. ' : 'Times and divide come before plus and minus. ';
        if (sameRank > 1) lead += 'Start on the left: ';
        said.mulDiv = true;
      } else if (sameRank > 1 && !said.mdLeft) {
        lead += 'Times and divide go from left to right. Start on the left: ';
        said.mdLeft = true;
      } else {
        lead += onlyOne && done > 0 ? 'Last of all, ' : done > 0 ? 'Next, ' : '';
      }
    } else if (!said.addSub) {
      said.addSub = true;
      if (onlyOne) lead += done > 0 ? 'Last of all, ' : '';
      else lead += done > 0 ? 'Only plus and minus are left, so we go left to right: ' : 'Plus and minus go from left to right: ';
    } else {
      lead += onlyOne ? 'Last of all, ' : 'Next, ';
    }
    // Integer scenes after a "make zero" split: the first job is the part that makes zero.
    if (ints && done === 0 && lines.some((l) => l.kind === 'split')) lead = 'First, ';
    const job1 = sayJob(va, op, vb);
    const above = lines.length - 1;
    const lineFrames: ExprFrame[] = [
      {
        say: cap(lead + job1 + '.'),
        lift: [a.id, o.id, b.id],
        liftInk: ink,
        show: next.filter((t) => t.id !== rt.id).map((t) => t.id),
      },
    ];
    const note: Note = {
      id: newNote(),
      text: `${(a as { text: string }).text} ${op} ${(b as { text: string }).text}`,
      place: 'slot',
      at: rt.id,
      kind: 'value',
      from: [a.id, o.id, b.id],
      ink,
    };
    // Integer scenes: the marker hops from the running value to the result as it drops in.
    const effect = R.sub(r, va);
    const hop: ExprHop | undefined = ints ? { from: exact(va), to: exact(r), by: signedText(effect) } : undefined;
    lineFrames.push({
      say: ints
        ? `${sayHop(op, vb, effect)}. ${cap(job1)} is ${sayValue(r)}.${sayThroughZero(va, r)}`
        : cap(`${job1} is ${sayValue(r)}.`) + (fills ? ` The ${GLYPH_NAME[glyph]} bracket has done its job, so it goes.` : ''),
      ...(hop ? { hop } : {}),
      notes: [note],
      show: [rt.id],
      from: { [rt.id]: ['note:' + note.id] },
      focus: [rt.id],
      focusInk: ink,
      ...(fills ? { strike: [tokens[group.open].id, tokens[group.close].id] } : {}),
    });
    write(next, lineFrames);
    last = { a, op: o, b, r: rt, above };
    tokens = next;
  }
  if (!last || !firstJob) refuse('nothing to work out');
  const value = valueOf(tokens[0]);
  if (!R.eq(value, startValue)) refuse('the ladder does not keep the value');
  const answerLine = lines.length - 1;
  const ringSay = input.ringSay ? input.ringSay(sayValue(value)) : input.reach ? `So we are at ${sayValue(value)}.` : `So the answer is ${sayValue(value)}!`;
  lines[answerLine].frames.push({ say: ringSay, ring: true });

  // 3. The child's turn: which job first? ─────────────────────────────────────
  const ask = firstJob.pow ? undefined : orderTurn(startTokens, firstJob, value, seed);
  const firstSolve = lines.findIndex((l) => (l.kind ?? 'solve') === 'solve');
  if (ask && firstSolve > 0) lines[firstSolve].frames[0].ask = ask;

  // 4. The check: undo the last step and land on the line before ─────────────
  if (last.pow) {
    // A square undone: n² is n × n, so dividing by n lands back on n.
    const base = valueOf(last.a);
    if (R.isZero(base)) refuse('a last step that cannot be undone');
    const baseText = numText(base, false);
    if (baseText === null) refuse('a number that cannot be written');
    const s1: ExprToken = { kind: 'num', id: newId(), text: (tokens[0] as { text: string }).text };
    const s2: ExprToken = { kind: 'op', id: newId(), op: '÷' };
    const s3: ExprToken = { kind: 'num', id: newId(), text: baseText };
    write([s1, s2, s3], [{
      say: `Let us check by undoing the last step. ${cap(sayValue(base))} squared is ${sayValue(base)} times ${sayValue(base)}, so we divide by ${sayValue(base)}: ${sayJob(value, '÷', base)}.`,
      show: [s1.id, s2.id, s3.id],
      from: { [s1.id]: [tokens[0].id], [s2.id]: [`L${last.above}:${last.op.id}`], [s3.id]: [`L${last.above}:${last.a.id}`] },
    }], 'check');
    const back = numText(base, true);
    if (back === null) refuse('a number that cannot be written');
    const s4: ExprToken = { kind: 'num', id: newId(), text: back };
    const n4: Note = { id: newNote(), text: `${s1.text} ÷ ${baseText}`, place: 'slot', at: s4.id, kind: 'value', from: [s1.id, s2.id, s3.id], ink: 'a' };
    write([s4], [{
      say: `${cap(sayJob(value, '÷', base))} is ${sayValue(base)}. That is where we were, so ${sayValue(value)} is right!`,
      notes: [n4], show: [s4.id], from: { [s4.id]: ['note:' + n4.id] }, focus: [s4.id], tick: true,
    }], 'check');
    if (lines.filter((l) => (l.kind ?? 'solve') === 'solve').length > MAX_JOBS) refuse('more than eight jobs');
    return {
      board: 'expr',
      id: 'expr-' + input.id,
      title: lines[0].text,
      value: exact(value),
      ...(negatives ? { negatives: true } : {}),
      ...(given ? { given } : {}),
      check: 'undo',
      lines,
      ...(input.claim ? { claim: input.claim } : {}),
      ...(input.run ? { run: input.run } : {}),
      ...(input.derived && input.derived.length > 0 ? { derived: input.derived } : {}),
    };
  }
  const lop = opOf(last.op);
  const undo = UNDO[lop];
  const vb = valueOf(last.b);
  const va = valueOf(last.a);
  if (lop === '×' && R.isZero(vb)) refuse('a last step that cannot be undone');
  const back = apply(value, undo, vb);
  if (!R.eq(back, va)) refuse('the undo does not land back');
  const c1r: ExprToken = { kind: 'num', id: newId(), text: (tokens[0] as { text: string }).text };
  const c1o: ExprToken = { kind: 'op', id: newId(), op: undo };
  const bText = numText(vb, false);
  if (bText === null) refuse('a number that cannot be written');
  const c1b: ExprToken = { kind: 'num', id: newId(), text: bText };
  write([c1r, c1o, c1b], [{
    say: `Let us check by undoing the last step: ${sayJob(value, undo, vb)}.`,
    show: [c1r.id, c1o.id, c1b.id],
    from: { [c1r.id]: [tokens[0].id], [c1o.id]: [`L${last.above}:${last.op.id}`], [c1b.id]: [`L${last.above}:${last.b.id}`] },
  }], 'check');
  const aText = numText(va, true);
  if (aText === null) refuse('a number that cannot be written');
  const c2: ExprToken = { kind: 'num', id: newId(), text: aText };
  const checkNote: Note = {
    id: newNote(), text: `${c1r.text} ${undo} ${bText}`, place: 'slot', at: c2.id, kind: 'value', from: [c1r.id, c1o.id, c1b.id], ink: 'a',
  };
  const backBy = R.sub(va, value);
  write([c2], [{
    say: (ints && !R.isZero(backBy) ? `Hop back: ${steps(backBy)} to the ${R.sign(backBy) > 0 ? 'right' : 'left'}. ` : '')
      + `${cap(sayJob(value, undo, vb))} is ${sayValue(va)}. That is where we were, so ${sayValue(value)} is right!`,
    notes: [checkNote],
    show: [c2.id],
    from: { [c2.id]: ['note:' + checkNote.id] },
    focus: [c2.id],
    tick: true,
    ...(ints ? { hop: { from: exact(value), to: exact(va), by: signedText(backBy) } } : {}),
  }], 'check');

  // 5. Integer scenes: a "which way do we hop?" turn, and the strip ────────────
  let numberLine: ExprNumberLine | undefined;
  if (ints) {
    const turn = wayTurn(lines, firstSolve, !!ask);
    const visited: Q[] = [valueOf(startTokens[0])];
    for (const l of lines) for (const f of l.frames) if (f.hop) visited.push(numValue(f.hop.to));
    if (turn) visited.push(numValue(turn.ask.wrongWay?.to ?? '0'));
    const strip = stripFor(visited);
    if (!strip) refuse('a number line too long for the phone');
    numberLine = strip;
    if (turn) lines[turn.line].frames[1].ask = turn.ask;
  }

  if (lines.filter((l) => (l.kind ?? 'solve') === 'solve').length > MAX_JOBS) refuse('more than eight jobs');

  return {
    board: 'expr',
    id: 'expr-' + input.id,
    title: lines[0].text,
    value: exact(value),
    ...(negatives ? { negatives: true } : {}),
    ...(numberLine ? { numberLine } : {}),
    ...(given ? { given } : {}),
    check: 'undo',
    lines,
    ...(input.claim ? { claim: input.claim } : {}),
    ...(input.run ? { run: input.run } : {}),
    ...(input.derived && input.derived.length > 0 ? { derived: input.derived } : {}),
  };
}

/**
 * "Here x is 7. Let us put that value in and work it out." in words a voice can say; when
 * the intro has just said the values, the shorter "Now we put 7 in place of x and work it out."
 * (every value on the board is still said).
 */
function givenSay(given: NonNullable<ExprScene['given']>, said: boolean): string {
  const join = (parts: string[]) => (parts.length === 1 ? parts[0] : parts.slice(0, -1).join(', ') + ' and ' + parts[parts.length - 1]);
  if (said) return `Now we put ${join(given.map((g) => `${g.value} in place of ${g.letter}`))}${given.length > 1 ? ',' : ''} and work it out.`;
  return `Here ${join(given.map((g) => `${g.letter} is ${g.value}`))}. Let us put ${given.length === 1 ? 'that value' : 'those values'} in and work it out.`;
}

/** The start line as the generator writes it, for comparing with the lesson's line. */
function tidy(src: string): string {
  let n = 0;
  return lineText(readExpression(src, () => 'z' + ++n));
}

/**
 * Integer scenes: "Which way do we hop for minus 11?", asked before a hop lands. On the
 * move whose other-way landing stretches the strip least (so the ticks stay readable),
 * then a minus move (the one children slip on), then the first; on a later line when the
 * first line already has the order turn. None when no move fits.
 */
function wayTurn(lines: ExprLine[], firstSolve: number, orderAsked: boolean): { line: number; ask: ExprAsk } | null {
  const moves: Array<{ line: number; op: ExprOp; b: Q; effect: Q; from: Q }> = [];
  lines.forEach((line, l) => {
    if ((line.kind ?? 'solve') !== 'solve' || l === 0) return;
    const hop = line.frames[1]?.hop;
    const above = lines[l - 1].tokens;
    const lift = line.frames[0]?.lift ?? [];
    const o = above.find((t) => t.id === lift[1]);
    const b = above.find((t) => t.id === lift[2]);
    if (!hop || !o || o.kind !== 'op' || !b || b.kind !== 'num') return;
    const effect = R.sub(numValue(hop.to), numValue(hop.from));
    if (R.isZero(effect)) return;
    moves.push({ line: l, op: o.op, b: numValue(b.text), effect, from: numValue(hop.from) });
  });
  const open = moves.filter((m) => !(orderAsked && m.line === firstSolve));
  if (open.length === 0) return null;
  const reach: number[] = [0];
  for (const l of lines) for (const f of l.frames) if (f.hop) reach.push(R.toNumber(numValue(f.hop.from)), R.toNumber(numValue(f.hop.to)));
  const lo = Math.min(...reach);
  const hi = Math.max(...reach);
  const stretch = (m: (typeof moves)[number]) => {
    const w = R.toNumber(R.sub(m.from, m.effect));
    return Math.max(0, lo - w, w - hi);
  };
  const pick = open.reduce((best, m) => {
    const d = stretch(m) - stretch(best);
    if (d !== 0) return d < 0 ? m : best;
    return R.sign(best.effect) > 0 && R.sign(m.effect) < 0 ? m : best;
  });
  return {
    line: pick.line,
    ask: {
      prompt: `Which way do we hop for ${sayMove(pick.op, pick.b)}?`,
      choices: [...WAYS],
      answer: R.sign(pick.effect) > 0 ? 1 : 0,
      ifNot: sayWhyWay(pick.op, pick.b, pick.effect),
      wrongWay: { to: exact(R.sub(pick.from, pick.effect)) },
    },
  };
}

/**
 * "Which part do we work out first?": the job the order picks, and up to two jobs a child
 * might pick instead (the one written first, a + or − before a ×) whose line would come
 * to a different value. No turn when every other choice would end on the same value.
 */
function orderTurn(tokens: ExprToken[], first: Job, value: Q, seed: number): ExprAsk | undefined {
  const textOf = (k: number) => `${(tokens[k] as { text: string }).text} ${opOf(tokens[k + 1])} ${(tokens[k + 2] as { text: string }).text}`;
  const right = textOf(first.k);
  const a = valueOf(tokens[first.k]);
  const b = valueOf(tokens[first.k + 2]);
  const rightSay = sayJob(a, opOf(tokens[first.k + 1]), b);
  const traps: Array<{ text: string; trap: ExprTrap; reply: string }> = [];
  for (let k = 0; k + 2 < tokens.length && traps.length < 2; k++) {
    if (k === first.k) continue;
    const [x, o, y] = [tokens[k], tokens[k + 1], tokens[k + 2]];
    if (x.kind !== 'num' || o.kind !== 'op' || y.kind !== 'num') continue;
    const choice = textOf(k);
    if (choice === right || traps.some((t) => t.text === choice)) continue;
    let made: ExprToken[];
    let worth: Q;
    try {
      const r = apply(numValue(x.text), o.op, numValue(y.text));
      const t = numText(r, k === 0);
      if (t === null) continue;
      made = [...tokens.slice(0, k), { kind: 'num', id: 'trap', text: t }, ...tokens.slice(k + 3)];
      worth = evaluate(made);
    } catch {
      continue;
    }
    if (R.eq(worth, value)) continue;
    const inGroup = k > first.group.open && k + 2 < first.group.close;
    const rightOp = opOf(tokens[first.k + 1]);
    let reply: string;
    if (first.group.open >= 0 && !inGroup) reply = `Brackets come first, so we start inside the bracket with ${rightSay}.`;
    else if (isMulDiv(rightOp) && !isMulDiv(o.op)) reply = `Times and divide come before plus and minus, so ${rightSay} goes first.`;
    else if (isMulDiv(rightOp) === isMulDiv(o.op)) reply = `${isMulDiv(o.op) ? 'Times and divide' : 'Plus and minus'} go from left to right, so ${rightSay} comes first.`;
    else continue;
    traps.push({ text: choice, trap: { takes: [x.id, o.id, y.id], text: lineText(made), value: exact(worth) }, reply });
  }
  if (traps.length === 0) return undefined;
  const choices = [right, ...traps.map((t) => t.text)];
  const n = choices.length;
  const shift = seed % n;
  const at = (i: number) => (i + shift) % n;
  const ordered: string[] = new Array(n);
  choices.forEach((c, i) => { ordered[at(i)] = c; });
  const replies: Record<number, string> = {};
  const trapMap: Record<number, ExprTrap> = {};
  traps.forEach((t, i) => {
    replies[at(i + 1)] = t.reply;
    trapMap[at(i + 1)] = t.trap;
  });
  return {
    prompt: 'Which part do we work out first?',
    choices: ordered,
    answer: at(0),
    ifNot: traps[0].reply,
    replies,
    traps: trapMap,
  };
}

// ── Like terms: "6x + 9 + 8x − 5" → "14x + 4" ──────────────────────────────────

/** The value tried for the letter in the like-terms check. */
const TEST_VALUE = '2';

/**
 * Collecting like terms in one letter, with no brackets, × or ÷: the letter terms are
 * brought together in front (each keeps its sign), added one pair per line, then the
 * plain numbers are worked out left to right. Only shapes where every letter term is
 * added and the plain numbers start with a plus, so each step is a plain sum.
 */
function buildTerms(input: ExprSceneInput, start: ExprToken[], newId: () => string): ExprScene {
  let noteN = 0;
  const newNote = () => 'v' + ++noteN;
  const lines: ExprLine[] = [];
  const write = (tokens: ExprToken[], frames: ExprFrame[], kind?: ExprLine['kind']) => {
    const text = lineText(tokens);
    if (text.length > MAX_LINE_CHARS) refuse('a line too long for the phone');
    lines.push({ ...(kind ? { kind } : {}), text, tokens, frames });
  };
  const letters = new Set(start.filter((t) => t.kind === 'var').map((t) => (t.kind === 'var' ? t.letter : '')));
  if (letters.size !== 1) refuse('more than one letter');
  const letter = Array.from(letters)[0];
  if (start.some((t) => t.kind === 'open' || t.kind === 'sq' || (t.kind === 'op' && isMulDiv(t.op)))) refuse('like terms with brackets, times, divide or squares');
  if (start.some((t) => t.kind === 'num' && t.text.includes('−'))) refuse('a negative number among like terms');
  if (start[0].kind !== 'var') refuse('like terms that do not start with a letter term');

  // Terms with the sign in front of each (none for the first).
  const terms: Array<{ op?: ExprToken; t: ExprToken }> = [{ t: start[0] }];
  for (let i = 1; i < start.length; i += 2) terms.push({ op: start[i], t: start[i + 1] });
  const vars = terms.filter((x) => x.t.kind === 'var');
  const nums = terms.filter((x) => x.t.kind === 'num');
  if (vars.length < 2) refuse('no like terms to collect');
  if (vars.some((x) => x.op && opOf(x.op) !== '+')) refuse('a letter term taken away');
  if (nums.length > 0 && opOf(nums[0].op as ExprToken) !== '+') refuse('plain numbers that start with a minus');
  write(start, [{ say: input.firstSay ?? 'Here is the expression. Let us put the like terms together.', show: start.map((t) => t.id) }], 'start');

  // 1. Bring the letter terms together in front.
  const grouped = [...vars, ...nums].flatMap((x) => (x.op ? [x.op, x.t] : [x.t]));
  let tokens = start;
  if (grouped.map((t) => t.id).join(' ') !== start.map((t) => t.id).join(' ')) {
    write(grouped, [{
      say: `The ${letter} terms are like terms, so we bring them together. The plain numbers go together too. Each term keeps its own sign.`,
      show: grouped.map((t) => t.id),
      focus: grouped.filter((t) => t.kind === 'var').map((t) => t.id),
      focusInk: 'a',
    }], 'regroup');
    tokens = grouped;
  }

  // 2. Add the letter terms, a pair at a time; then the plain numbers, left to right.
  let saidNumbers = false;
  for (;;) {
    let k = tokens.findIndex((t, i) => t.kind === 'var' && tokens[i + 2]?.kind === 'var');
    const isVar = k >= 0;
    if (!isVar) {
      const firstNum = tokens.findIndex((t) => t.kind === 'num');
      if (firstNum < 0 || tokens[firstNum + 2]?.kind !== 'num') break;
      k = firstNum;
    }
    const a = tokens[k];
    const o = tokens[k + 1];
    const b = tokens[k + 2];
    const op = opOf(o);
    let made: ExprToken;
    let job: string;
    let result: string;
    let noteText: string;
    if (a.kind === 'var' && b.kind === 'var') {
      const coef = R.add(coefValue(a.coef), coefValue(b.coef));
      const c = R.decimalText(coef, 3);
      if (c === null) refuse('a coefficient that is not a short decimal');
      made = { kind: 'var', id: newId(), coef: c, letter };
      job = `${sayVar(a)} plus ${sayVar(b)}`;
      result = `${c} ${letter}`;
      noteText = `${lineText([a])} + ${lineText([b])}`;
    } else {
      const r = apply(valueOf(a), op, valueOf(b));
      if (R.sign(r) <= 0) refuse('plain numbers that come to nothing or less');
      const text = numText(r, false);
      if (text === null) refuse('a result that is not a short decimal');
      made = { kind: 'num', id: newId(), text };
      job = sayJob(valueOf(a), op, valueOf(b));
      result = sayValue(r);
      noteText = `${(a as { text: string }).text} ${op} ${(b as { text: string }).text}`;
    }
    const next = [...tokens.slice(0, k), made, ...tokens.slice(k + 3)];
    const ink: Ink = isVar ? 'a' : 'op';
    const lead = isVar ? 'Add the like terms: ' : !saidNumbers ? 'Now the plain numbers: ' : 'Next, ';
    if (!isVar) saidNumbers = true;
    const note: Note = { id: newNote(), text: noteText, place: 'slot', at: made.id, kind: 'value', from: [a.id, o.id, b.id], ink };
    write(next, [
      { say: lead + job + '.', lift: [a.id, o.id, b.id], liftInk: ink, show: next.filter((t) => t.id !== made.id).map((t) => t.id) },
      { say: cap(`${job} is ${result}.`), notes: [note], show: [made.id], from: { [made.id]: ['note:' + note.id] }, focus: [made.id], focusInk: ink },
    ]);
    tokens = next;
  }
  const solved = lines.filter((l) => (l.kind ?? 'solve') === 'solve').length;
  if (solved < 1) refuse('nothing to collect');
  if (solved > MAX_JOBS) refuse('more than eight jobs');
  if (!(tokens.length === 1 || (tokens.length === 3 && tokens[2].kind === 'num'))) refuse('not one letter term and one number at the end');
  const value = lineText(tokens);
  const answer = lines.length - 1;
  lines[answer].frames.push({ say: `So it comes to ${sayTerms(tokens)}!`, ring: true });

  // 3. The check: try x = 2 in the start line and in the answer.
  const t = R.parseDecimal(TEST_VALUE);
  const putIn = (src: ExprToken[], line: number): { tokens: ExprToken[]; from: Record<string, string[]> } => {
    const out: ExprToken[] = [];
    const from: Record<string, string[]> = {};
    for (const s of src) {
      const made: ExprToken[] = s.kind !== 'var'
        ? [{ ...s, id: newId() }]
        : s.coef === ''
          ? [{ kind: 'num', id: newId(), text: TEST_VALUE }]
          : [{ kind: 'num', id: newId(), text: s.coef }, { kind: 'op', id: newId(), op: '×' }, { kind: 'num', id: newId(), text: TEST_VALUE }];
      for (const m of made) from[m.id] = [`L${line}:${s.id}`];
      out.push(...made);
    }
    return { tokens: out, from };
  };
  const given = new Map([[letter, t]]);
  const first = putIn(start, 0);
  const firstWorth = evaluate(first.tokens);
  const last = putIn(tokens, answer);
  const lastWorth = evaluate(last.tokens);
  if (!R.eq(firstWorth, lastWorth) || !R.eq(evaluate(start, given), firstWorth)) refuse('the test value does not match');
  const worthText = numText(firstWorth, true);
  if (worthText === null) refuse('a test value that is not a short decimal');
  write(first.tokens, [{
    say: `Let us test it. We put ${TEST_VALUE} in place of ${letter} in the line we started with.`,
    show: first.tokens.map((x) => x.id),
    from: first.from,
  }], 'check');
  const w1: ExprToken = { kind: 'num', id: newId(), text: worthText };
  const n1: Note = { id: newNote(), text: lineText(first.tokens), place: 'slot', at: w1.id, kind: 'value', from: first.tokens.map((x) => x.id), ink: 'a' };
  write([w1], [{ say: `That comes to ${sayValue(firstWorth)}.`, notes: [n1], show: [w1.id], from: { [w1.id]: ['note:' + n1.id] }, focus: [w1.id] }], 'check');
  write(last.tokens, [{
    say: `Now our answer, with ${TEST_VALUE} in place of ${letter}.`,
    show: last.tokens.map((x) => x.id),
    from: last.from,
  }], 'check');
  const w2: ExprToken = { kind: 'num', id: newId(), text: worthText };
  const n2: Note = { id: newNote(), text: lineText(last.tokens), place: 'slot', at: w2.id, kind: 'value', from: last.tokens.map((x) => x.id), ink: 'a' };
  write([w2], [{
    say: `That comes to ${sayValue(lastWorth)} too. They match, so ${sayTerms(tokens)} is right!`,
    notes: [n2], show: [w2.id], from: { [w2.id]: ['note:' + n2.id] }, focus: [w2.id], tick: true,
  }], 'check');

  return {
    board: 'expr',
    id: 'expr-' + input.id,
    title: lines[0].text,
    value,
    check: 'testNumber',
    test: { letter, value: TEST_VALUE },
    lines,
  };
}

/** "2 x", "x", in words a voice can say. */
function sayVar(t: ExprToken): string {
  return t.kind === 'var' ? (t.coef === '' ? t.letter : `${t.coef} ${t.letter}`) : '';
}

/** "14 x plus 4", in words a voice can say. */
function sayTerms(tokens: ExprToken[]): string {
  return tokens.map((t) => (t.kind === 'var' ? sayVar(t) : t.kind === 'op' ? OP_WORD[t.op] : t.kind === 'num' ? sayValue(numValue(t.text)) : '')).join(' ');
}
