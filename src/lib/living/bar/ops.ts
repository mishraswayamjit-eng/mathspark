/**
 * The finished sums a lesson writes, read as exact operations: "8000 ÷ 100 = 80" is 8000 ÷ 100
 * giving 80. A chained line keeps its first sum and its result when every link agrees
 * ("265 × 8 = 1600 + 480 + 40 = 2120" is 265 × 8 = 2120); per cents keep their sign
 * ("100% − 40% = 60%"). Lines with words, brackets or fractions are not read. Pure.
 */

import * as R from '../build/rational';
import type { Q } from '../build/rational';
import { evalExpr } from './arith';
import type { Line } from './lesson';

export type Sym = '+' | '−' | '×' | '÷';

export interface Op {
  /** Its place in the lesson's maths lines. */
  i: number;
  line: Line;
  a: Q;
  sym: Sym;
  b: Q;
  c: Q;
  /** Written with per cent signs. */
  pct: boolean;
}

const NUM = '(\\d+(?:\\.\\d+)?)(%?)';
const FIRST = new RegExp(`^${NUM}\\s*([+−×÷])\\s*${NUM}$`);
const LAST = new RegExp(`^${NUM}$`);

function apply(a: Q, sym: Sym, b: Q): Q | null {
  try {
    if (sym === '+') return R.add(a, b);
    if (sym === '−') return R.sub(a, b);
    if (sym === '×') return R.mul(a, b);
    return R.isZero(b) ? null : R.div(a, b);
  } catch {
    return null;
  }
}

export function opsOf(lines: Line[]): Op[] {
  const out: Op[] = [];
  lines.forEach((line, i) => {
    const segs = line.text.split('=').map((x) => x.trim());
    if (segs.length < 2) return;
    const m = FIRST.exec(segs[0]);
    const z = LAST.exec(segs[segs.length - 1]);
    if (!m || !z) return;
    const a = R.parseDecimal(m[1]);
    const b = R.parseDecimal(m[4]);
    const sym = m[3] as Sym;
    const c = R.parseDecimal(z[1]);
    const v = apply(a, sym, b);
    if (!v || !R.eq(v, c)) return;
    // Every link of a chain agrees.
    for (const mid of segs.slice(1, -1)) {
      const e = evalExpr(mid.replace(/%/g, ''));
      if (!e || !R.eq(e, c)) return;
    }
    out.push({ i, line, a, sym, b, c, pct: !!(m[2] || m[5] || z[2]) });
  });
  return out;
}

/** Equal as numbers. */
export function same(x: Q, y: Q | number): boolean {
  return R.eq(x, typeof y === 'number' ? R.q(Math.round(y * 1e6), 1e6) : y);
}

/** This op is x sym y = z (either order for + and ×); a value left undefined matches anything. */
export function isOp(op: Op, sym: Sym, x?: Q, y?: Q, z?: Q): boolean {
  if (op.sym !== sym || op.pct) return false;
  if (z && !R.eq(op.c, z)) return false;
  const fits = (p: Q, q: Q) => (!x || R.eq(p, x)) && (!y || R.eq(q, y));
  return fits(op.a, op.b) || ((sym === '+' || sym === '×') && fits(op.b, op.a));
}

/** The first op from `from` on (by place) that passes `test`. */
export function seek(ops: Op[], from: number, test: (op: Op) => boolean): Op | undefined {
  return ops.find((o) => o.i >= from && test(o));
}

/** The other factor of a product op, given one. */
export function otherOf(op: Op, one: Q): Q | null {
  if (R.eq(op.a, one)) return op.b;
  if (R.eq(op.b, one)) return op.a;
  return null;
}
