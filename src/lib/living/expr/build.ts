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
 */

import * as R from '../build/rational';
import type { Q } from '../build/rational';
import type { Ink, Note } from '../flow';
import type { ExprAsk, ExprFrame, ExprLine, ExprOp, ExprScene, ExprToken, ExprTrap, OpenGlyph } from './types';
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
  /** What the lesson says as it writes the start line. */
  firstSay?: string;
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
  /** Index of the left operand. */
  k: number;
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
  if (input.letters !== undefined) {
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
    write(letters, [{ say: givenSay(given), show: letters.map((t) => t.id) }], 'start');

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
    frames[0] = { ...frames[0], say: 'We put the values in. ' + frames[0].say, show: [...plain, ...(frames[0].show ?? [])] };
    write(out, frames, 'subst');
    tokens = out;
  } else {
    tokens = readExpression(input.start, newId);
    if (tokens.some((t) => t.kind === 'var')) return buildTerms(input, tokens, newId);
    write(tokens, [{ say: input.firstSay ?? 'Here is the expression. Let us work it out, one step at a time.', show: tokens.map((t) => t.id) }], 'start');
  }

  const negatives = tokens.some((t) => t.kind === 'num' && t.text.includes('−'));
  if (opsIn(tokens) < 2) refuse('a single operation');
  if (opsIn(tokens) > MAX_JOBS) refuse('more than eight jobs');
  const startTokens = tokens;
  const startValue = evaluate(tokens);

  // 2. The ladder: one job per line ───────────────────────────────────────────
  const said = { bracket: false, mulDiv: false, mdLeft: false, addSub: false };
  const hadBrackets = tokens.some((t) => t.kind === 'open');
  const nested = innermost(tokens)[0].open >= 0 && tokens.filter((t) => t.kind === 'open').length > innermost(tokens).length;
  let last: { a: ExprToken; op: ExprToken; b: ExprToken; r: ExprToken; above: number } | null = null;
  let firstJob: Job | null = null;

  while (tokens.length > 1) {
    const job = nextJob(tokens);
    if (!firstJob) firstJob = job;
    const { k, group } = job;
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
    lineFrames.push({
      say: cap(`${job1} is ${sayValue(r)}.`) + (fills ? ` The ${GLYPH_NAME[glyph]} bracket has done its job, so it goes.` : ''),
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
  lines[answerLine].frames.push({ say: `So the answer is ${sayValue(value)}!`, ring: true });

  // 3. The child's turn: which job first? ─────────────────────────────────────
  const ask = orderTurn(startTokens, firstJob, value, seed);
  const firstSolve = lines.findIndex((l) => (l.kind ?? 'solve') === 'solve');
  if (ask && firstSolve > 0) lines[firstSolve].frames[0].ask = ask;

  // 4. The check: undo the last step and land on the line before ─────────────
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
  write([c2], [{
    say: `${cap(sayJob(value, undo, vb))} is ${sayValue(va)}. That is where we were, so ${sayValue(value)} is right!`,
    notes: [checkNote],
    show: [c2.id],
    from: { [c2.id]: ['note:' + checkNote.id] },
    focus: [c2.id],
    tick: true,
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
  };
}

/** "x is 7. Let us work out 2x + 2 − 3." in words a voice can say. */
function givenSay(given: NonNullable<ExprScene['given']>): string {
  const parts = given.map((g) => `${g.letter} is ${g.value}`);
  const list = parts.length === 1 ? parts[0] : parts.slice(0, -1).join(', ') + ' and ' + parts[parts.length - 1];
  return `Here ${list}. Let us put ${given.length === 1 ? 'that value' : 'those values'} in and work it out.`;
}

/** The start line as the generator writes it, for comparing with the lesson's line. */
function tidy(src: string): string {
  let n = 0;
  return lineText(readExpression(src, () => 'z' + ++n));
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
  if (start.some((t) => t.kind === 'open' || (t.kind === 'op' && isMulDiv(t.op)))) refuse('like terms with brackets, times or divide');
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
