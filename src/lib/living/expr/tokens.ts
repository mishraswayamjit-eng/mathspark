/**
 * Reading, writing and working out expressions for the expressions board, with
 * exact fractions (../build/rational.ts) so a decimal never rounds.
 *
 *   readExpression  "8 − 4.2 ÷ 6 + 0.3 × 0.4" → tokens, or a refusal when the
 *                   line is not one this board can teach (fractions written a/b,
 *                   "of", missing signs, numbers written next to a bracket…)
 *   lineText        tokens → the line as written
 *   evaluate        the exact value of tokens by the usual order of operations
 *                   (a precedence parser, independent of the generator's ladder):
 *                   brackets, then squares ("5²"), then × and ÷, then + and −
 *
 * Client-safe: no server imports.
 */

import * as R from '../build/rational';
import type { Q } from '../build/rational';
import type { CloseGlyph, ExprOp, ExprToken, OpenGlyph } from './types';

/** Thrown when a line or a step is not one the board can teach truthfully. */
export class ExprRefusal extends Error {}

export function refuse(why: string): never {
  throw new ExprRefusal(why);
}

const OPEN_OF: Record<CloseGlyph, OpenGlyph> = { ')': '(', ']': '[', '}': '{' };
const NUMBER = /^\d+(\.\d+)?/;

/**
 * The tokens of an expression as written. Refuses (throws ExprRefusal) anything
 * that is not plain numbers, letters with a number in front, + − × ÷ and brackets
 * with a sign between every two parts.
 */
export function readExpression(src: string, newId: () => string): ExprToken[] {
  const s = src.replace(/-/g, '−').replace(/\*/g, '×').replace(/\^2(?!\d)/g, '²').trim();
  const out: ExprToken[] = [];
  let i = 0;
  const skip = () => { while (i < s.length && s.charAt(i) === ' ') i++; };
  while (i < s.length) {
    const c = s.charAt(i);
    if (c === ' ') { i++; continue; }
    if (/\d/.test(c)) {
      const m = NUMBER.exec(s.slice(i));
      if (!m) refuse('cannot read a number');
      i += m[0].length;
      if (s.charAt(i) === ',' && /\d/.test(s.charAt(i + 1))) refuse('a number written with commas');
      if (/[a-zA-Z]/.test(s.charAt(i))) {
        const letter = s.charAt(i);
        i++;
        if (/[a-zA-Z0-9.]/.test(s.charAt(i))) refuse('letters written together');
        if (/^0+(\.0+)?$/.test(m[0])) refuse('nothing times a letter');
        out.push({ kind: 'var', id: newId(), coef: m[0], letter });
      } else {
        out.push({ kind: 'num', id: newId(), text: m[0] });
      }
      continue;
    }
    if (/[a-zA-Z]/.test(c)) {
      i++;
      if (/[a-zA-Z0-9.]/.test(s.charAt(i))) refuse('letters written together');
      out.push({ kind: 'var', id: newId(), coef: '', letter: c });
      continue;
    }
    if (c === '+' || c === '−' || c === '×' || c === '÷') {
      i++;
      const prev = out[out.length - 1];
      const unary = c === '−' && (!prev || prev.kind === 'open' || prev.kind === 'op');
      if (!unary) {
        out.push({ kind: 'op', id: newId(), op: c as ExprOp });
        continue;
      }
      // A negative number: "−6" at the very start, or "(−6)" in brackets of its own.
      skip();
      const m = NUMBER.exec(s.slice(i));
      if (!m) refuse('a minus sign with no number after it');
      i += m[0].length;
      if (/[a-zA-Z]/.test(s.charAt(i))) refuse('a negative letter');
      if (R.isZero(R.parseDecimal(m[0]))) refuse('minus nothing');
      if (!prev) {
        out.push({ kind: 'num', id: newId(), text: '−' + m[0] });
        continue;
      }
      skip();
      if (prev.kind === 'open' && prev.glyph === '(' && s.charAt(i) === ')') {
        i++;
        out.pop();
        out.push({ kind: 'num', id: newId(), text: '(−' + m[0] + ')' });
        continue;
      }
      refuse('a minus sign with no number before it');
    }
    if (c === '(' || c === '[' || c === '{') {
      i++;
      out.push({ kind: 'open', id: newId(), glyph: c });
      continue;
    }
    if (c === ')' || c === ']' || c === '}') {
      i++;
      out.push({ kind: 'close', id: newId(), glyph: c });
      continue;
    }
    if (c === '²') {
      i++;
      const prev = out[out.length - 1];
      // "2x²" is 2 × x², not (2x)²: a squared letter with a number in front is not read.
      if (prev && prev.kind === 'var' && prev.coef !== '') refuse('a squared letter with a number in front');
      out.push({ kind: 'sq', id: newId() });
      continue;
    }
    refuse(`cannot read "${c}"`);
  }
  checkShape(out);
  return out;
}

/** A sign between every two parts, and brackets that open and close in pairs. */
export function checkShape(tokens: ExprToken[]): void {
  if (tokens.length === 0) refuse('nothing written');
  const stack: OpenGlyph[] = [];
  let wantOperand = true;
  let prev: ExprToken | null = null;
  for (const t of tokens) {
    if (wantOperand) {
      if (t.kind === 'num' || t.kind === 'var') wantOperand = false;
      else if (t.kind === 'open') stack.push(t.glyph);
      else refuse('a sign or bracket where a number should be');
    } else if (t.kind === 'sq') {
      if (prev?.kind === 'sq') refuse('squared twice');
      // A negative number squared would need its own brackets: not read.
      if (prev?.kind === 'num' && prev.text.includes('−')) refuse('a negative number squared');
    } else if (t.kind === 'op') {
      wantOperand = true;
    } else if (t.kind === 'close') {
      if (stack.pop() !== OPEN_OF[t.glyph]) refuse('brackets that do not pair up');
    } else {
      refuse('two parts with no sign between them');
    }
    prev = t;
  }
  if (wantOperand) refuse('ends with a sign');
  if (stack.length > 0) refuse('a bracket left open');
}

export function tokenText(t: ExprToken): string {
  switch (t.kind) {
    case 'num': return t.text;
    case 'var': return t.coef + t.letter;
    case 'op': return t.op;
    case 'open':
    case 'close': return t.glyph;
    case 'sq': return '²';
    case 'rel': return t.rel;
    case 'sep': return ',';
  }
}

/** The line as written: "72 ÷ 6 × 3 − [15 − {9 − (7 − 2 × 2)}]". */
export function lineText(tokens: ExprToken[]): string {
  let out = '';
  tokens.forEach((t, i) => {
    if (i > 0 && tokens[i - 1].kind !== 'open' && t.kind !== 'close' && t.kind !== 'sq' && t.kind !== 'sep') out += ' ';
    out += tokenText(t);
  });
  return out;
}

/** The number in front of a letter: "" (a bare letter) is 1. */
export function coefValue(coef: string): Q {
  return coef === '' ? R.ONE : R.parseDecimal(coef);
}

/** The value of a number as written: "4.2", "−6", "(−6)". */
export function numValue(text: string): Q {
  const m = /^(?:\(−(\d+(?:\.\d+)?)\)|−(\d+(?:\.\d+)?)|(\d+(?:\.\d+)?))$/.exec(text);
  if (!m) refuse('not a number: ' + text);
  if (m[3] !== undefined) return R.parseDecimal(m[3]);
  return R.neg(R.parseDecimal(m[1] ?? m[2]));
}

/**
 * A result as the board writes it: a decimal with at most three places, "−3" at the
 * start of a line and "(−3)" after a sign. Null when it is not such a decimal (a third).
 */
export function numText(v: Q, first: boolean): string | null {
  const t = R.decimalText(v, 3);
  if (t === null) return null;
  if (R.sign(v) >= 0) return t;
  return first ? '−' + t : '(−' + t + ')';
}

/** The number as spoken: "4.2", "minus 6". */
export function sayValue(v: Q): string {
  const t = R.decimalText(v, 6) ?? '';
  return (R.sign(v) < 0 ? 'minus ' : '') + t;
}

export const OP_WORD: Record<ExprOp, string> = { '+': 'plus', '−': 'minus', '×': 'times', '÷': 'divided by' };

/**
 * The exact value of tokens by the usual order: brackets, then × and ÷ left to right,
 * then + and − left to right. Letters take their value from `given`.
 */
export function evaluate(tokens: ExprToken[], given?: ReadonlyMap<string, Q>): Q {
  let i = 0;
  const peek = () => tokens[i];
  // A part, squared when "²" follows it (squares are done before × and ÷).
  const factor = (): Q => {
    const v = part();
    if (tokens[i]?.kind === 'sq') {
      i++;
      return R.mul(v, v);
    }
    return v;
  };
  const part = (): Q => {
    const t = tokens[i++];
    if (!t) refuse('ends too soon');
    if (t.kind === 'num') return numValue(t.text);
    if (t.kind === 'var') {
      const v = given?.get(t.letter);
      if (!v) refuse('a letter with no value');
      return R.mul(coefValue(t.coef), v);
    }
    if (t.kind === 'open') {
      const v = sum();
      const c = tokens[i++];
      if (!c || c.kind !== 'close' || OPEN_OF[c.glyph] !== t.glyph) refuse('brackets that do not pair up');
      return v;
    }
    refuse('a sign where a number should be');
  };
  const product = (): Q => {
    let v = factor();
    for (let t = peek(); t && t.kind === 'op' && (t.op === '×' || t.op === '÷'); t = peek()) {
      i++;
      const b = factor();
      if (t.op === '÷' && R.isZero(b)) refuse('dividing by nothing');
      v = t.op === '×' ? R.mul(v, b) : R.div(v, b);
    }
    return v;
  };
  const sum = (): Q => {
    let v = product();
    for (let t = peek(); t && t.kind === 'op' && (t.op === '+' || t.op === '−'); t = peek()) {
      i++;
      const b = product();
      v = t.op === '+' ? R.add(v, b) : R.sub(v, b);
    }
    return v;
  };
  const v = sum();
  if (i !== tokens.length) refuse('something left over');
  return v;
}

/** The exact value of an expression written out ("4.2 ÷ 6"). */
export function evaluateText(text: string, given?: ReadonlyMap<string, Q>): Q {
  let n = 0;
  return evaluate(readExpression(text, () => 't' + ++n), given);
}

/** a op b, exactly. */
export function apply(a: Q, op: ExprOp, b: Q): Q {
  switch (op) {
    case '+': return R.add(a, b);
    case '−': return R.sub(a, b);
    case '×': return R.mul(a, b);
    case '÷':
      if (R.isZero(b)) refuse('dividing by nothing');
      return R.div(a, b);
  }
}

/** The step that undoes this one: + ↔ −, × ↔ ÷. */
export const UNDO: Record<ExprOp, ExprOp> = { '+': '−', '−': '+', '×': '÷', '÷': '×' };

/** Is this op done before + and −? */
export function isMulDiv(op: ExprOp): boolean {
  return op === '×' || op === '÷';
}
