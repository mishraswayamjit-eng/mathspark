/**
 * Living Maths helpers: write a row of tokens out as text, and check the maths.
 *
 * The evaluator is a small recursive-descent parser for the notation the
 * scenes use: numbers, one letter, + − × ÷ /, brackets, implicit
 * multiplication ("4(3x − 5)", "7x/7") and a square root of what follows it
 * ("√x + 10", "√144"). It never calls eval. It is used by the
 * unit tests that guard every scene, not to grade anything a child does.
 */

import type { Token } from './types';

/** Does a term or fraction at this position show a "+" before it? */
function followsValue(prev: Token | undefined): boolean {
  return prev !== undefined && (prev.kind === 'term' || prev.kind === 'close' || prev.kind === 'frac');
}

/** How a signed token's sign is shown: '' (leading plus), '−' (leading minus), ' + ', ' − '. */
export function signShown(prev: Token | undefined, sign: '+' | '−'): string {
  if (followsValue(prev)) return sign === '+' ? ' + ' : ' − ';
  return sign === '−' ? '−' : '';
}

/** The row written out, the way the board writes it: "4(3x − 5) − 2(x + 7) = 3x + 15". */
export function tokensToText(tokens: Token[]): string {
  let out = '';
  for (let i = 0; i < tokens.length; i++) {
    const t = tokens[i];
    const prev = i > 0 ? tokens[i - 1] : undefined;
    if (t.kind === 'term') out += signShown(prev, t.sign) + t.body;
    else if (t.kind === 'frac') out += signShown(prev, t.sign) + t.num + '/' + t.den;
    else if (t.kind === 'open') out += (t.sign ? signShown(prev, t.sign) : '') + '(';
    else if (t.kind === 'close') out += ')';
    else out += ' = ';
  }
  return out;
}

// ── Evaluation ───────────────────────────────────────────────────────────────

type Tok = { t: 'num'; v: number } | { t: 'var' } | { t: 'op'; v: string };

function lex(src: string, variable: string): Tok[] {
  const out: Tok[] = [];
  let i = 0;
  while (i < src.length) {
    const ch = src.charAt(i);
    if (ch === ' ') { i++; continue; }
    if (/[0-9.]/.test(ch)) {
      let j = i;
      while (j < src.length && /[0-9.]/.test(src.charAt(j))) j++;
      out.push({ t: 'num', v: Number(src.slice(i, j)) });
      i = j;
      continue;
    }
    if (ch === variable) { out.push({ t: 'var' }); i++; continue; }
    if (ch === '−' || ch === '-') { out.push({ t: 'op', v: '-' }); i++; continue; }
    if (ch === '×' || ch === '*') { out.push({ t: 'op', v: '*' }); i++; continue; }
    if (ch === '÷' || ch === '/') { out.push({ t: 'op', v: '/' }); i++; continue; }
    if ('+()√'.includes(ch)) { out.push({ t: 'op', v: ch }); i++; continue; }
    throw new Error('Unexpected character "' + ch + '" in "' + src + '"');
  }
  return out;
}

/** Evaluate one side of an equation at a value of the letter. */
export function evaluate(expr: string, variable: string, value: number): number {
  const toks = lex(expr, variable);
  let pos = 0;
  const peek = (): Tok | undefined => toks[pos];
  const isOp = (tok: Tok | undefined, v: string) => tok !== undefined && tok.t === 'op' && tok.v === v;
  /** Can this token start a factor (for implicit multiplication: "4(", "3x", ")(", "2√x")? */
  const startsFactor = (tok: Tok | undefined) => tok !== undefined && (tok.t !== 'op' || tok.v === '(' || tok.v === '√');

  function expression(): number {
    let v = term();
    while (isOp(peek(), '+') || isOp(peek(), '-')) {
      const op = (toks[pos++] as { v: string }).v;
      const r = term();
      v = op === '+' ? v + r : v - r;
    }
    return v;
  }
  function term(): number {
    let v = unary();
    for (;;) {
      if (isOp(peek(), '*') || isOp(peek(), '/')) {
        const op = (toks[pos++] as { v: string }).v;
        const r = unary();
        v = op === '*' ? v * r : v / r;
      } else if (startsFactor(peek())) {
        v *= unary();
      } else {
        return v;
      }
    }
  }
  function unary(): number {
    if (isOp(peek(), '-')) { pos++; return -unary(); }
    if (isOp(peek(), '+')) { pos++; return unary(); }
    // A square root of the number, letter or bracket straight after it. Of a negative: not a number.
    if (isOp(peek(), '√')) { pos++; const v = primary(); return v < 0 ? NaN : Math.sqrt(v); }
    return primary();
  }
  function primary(): number {
    const tok = toks[pos++];
    if (!tok) throw new Error('Unexpected end of "' + expr + '"');
    if (tok.t === 'num') return tok.v;
    if (tok.t === 'var') return value;
    if (tok.v === '(') {
      const v = expression();
      if (!isOp(toks[pos++], ')')) throw new Error('Missing ")" in "' + expr + '"');
      return v;
    }
    throw new Error('Unexpected "' + tok.v + '" in "' + expr + '"');
  }

  const result = expression();
  if (pos !== toks.length) throw new Error('Could not read all of "' + expr + '"');
  return result;
}

/**
 * The single solution of a linear equation "left = right", or null when it has
 * none, has many, or is not linear in the letter.
 */
export function solveLinear(equation: string, variable: string): number | null {
  const sides = equation.split('=');
  if (sides.length !== 2) return null;
  const f = (x: number) => evaluate(sides[0], variable, x) - evaluate(sides[1], variable, x);
  const b = f(0);
  const a = f(1) - b;
  if (Math.abs(a) < 1e-9) return null;
  // Linear check at two more points.
  if (Math.abs(f(2) - (2 * a + b)) > 1e-9 || Math.abs(f(-3) - (-3 * a + b)) > 1e-9) return null;
  return -b / a;
}
