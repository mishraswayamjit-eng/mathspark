/**
 * Rows of working on the geometry board ("12 × 7 = 84", "2 × (13 + 16) = 58"): writing
 * them out and working them out exactly. Client-safe.
 */

import { add, div, eq, isZero, mul, sub, type Q } from '../build/rational';
import { numText } from './numbers';
import type { WTok, WorkRow } from './types';

/** A row written out from its tokens: "180 − 156 = 24", "2 × (13 + 16) = 58". */
export function tokensText(tokens: WTok[], fractions: boolean): string {
  let out = '';
  tokens.forEach((t, i) => {
    const prev = tokens[i - 1];
    const piece = t.t === 'num' ? numText(t.v, fractions) ?? '?' : t.t === 'op' ? t.s : t.t === 'open' ? '(' : ')';
    const tight = t.t === 'close' || (prev && prev.t === 'open');
    out += i === 0 || tight ? piece : ' ' + piece;
  });
  return out;
}

/** Work out a row of tokens with + − × ÷ and brackets, exactly. Throws when it is not a sum. */
export function evaluateTokens(tokens: WTok[]): Q {
  let i = 0;
  const peek = () => tokens[i];
  const expr = (): Q => {
    let v = term();
    for (;;) {
      const t = peek();
      if (t && t.t === 'op' && (t.s === '+' || t.s === '−')) {
        i++;
        const r = term();
        v = t.s === '+' ? add(v, r) : sub(v, r);
      } else return v;
    }
  };
  const term = (): Q => {
    let v = factor();
    for (;;) {
      const t = peek();
      if (t && t.t === 'op' && (t.s === '×' || t.s === '÷')) {
        i++;
        const r = factor();
        if (t.s === '÷' && isZero(r)) throw new Error('division by zero');
        v = t.s === '×' ? mul(v, r) : div(v, r);
      } else return v;
    }
  };
  const factor = (): Q => {
    const t = tokens[i++];
    if (!t) throw new Error('the row ends too soon');
    if (t.t === 'num') return t.v;
    if (t.t === 'open') {
      const v = expr();
      const c = tokens[i++];
      if (!c || c.t !== 'close') throw new Error('a bracket is not closed');
      return v;
    }
    throw new Error('a number was expected');
  };
  const v = expr();
  if (i !== tokens.length) throw new Error('something is left over');
  return v;
}

/** The two sides of a row: everything before "=", and the one number after it. Null when it is not that shape. */
export function sidesOf(row: WorkRow): { left: WTok[]; right: Extract<WTok, { t: 'num' }> } | null {
  const at = row.tokens.findIndex((t) => t.t === 'op' && t.s === '=');
  if (at < 1 || at !== row.tokens.length - 2) return null;
  if (row.tokens.filter((t) => t.t === 'op' && t.s === '=').length !== 1) return null;
  const right = row.tokens[at + 1];
  if (right.t !== 'num') return null;
  return { left: row.tokens.slice(0, at), right };
}

/** Is the row a true sum: what is before "=" comes exactly to the number after it? */
export function rowIsTrue(row: WorkRow): boolean {
  const s = sidesOf(row);
  if (!s) return false;
  try {
    return eq(evaluateTokens(s.left), s.right.v);
  } catch {
    return false;
  }
}

/**
 * Build a row. Pieces: a number (Q) with its token id, or an operator / bracket. The ids are
 * the caller's, so frames can point at them.
 */
export type RowPiece = { id: string; v: Q } | { id: string; s: '+' | '−' | '×' | '÷' | '=' } | { id: string; open: true } | { id: string; close: true };

export function makeRow(kind: WorkRow['kind'], pieces: RowPiece[], fractions: boolean): WorkRow {
  const tokens: WTok[] = pieces.map((p) => {
    if ('v' in p) return { id: p.id, t: 'num', v: p.v };
    if ('s' in p) return { id: p.id, t: 'op', s: p.s };
    if ('open' in p) return { id: p.id, t: 'open' };
    return { id: p.id, t: 'close' };
  });
  return { kind, tokens, text: tokensText(tokens, fractions) };
}
