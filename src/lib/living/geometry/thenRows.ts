/**
 * Grade 4: rows that go on past what the stage works out (types.ts, GeoThen).
 *
 * A Grade 4 question often asks one step more than the stage's area, perimeter, angle or diameter:
 * 3 rounds of the park, the cost of the fence, the same wire bent into a square. The stage works out
 * its value exactly as before (its rows, its ring, its check are not touched); then, one row at a
 * time, the scene writes the lesson's own next lines, each "a op b = c" where a and b are what the
 * stage found, a row above, a number the question states or a constant of a fact the question names.
 * The lesson takes over where it writes the last row's value (./fromLessonG4Then.ts). The truth rules
 * are in ./thenChecks.ts. Client-safe.
 */

import { add, div, eq, mul, sub, type Q } from '../build/rational';
import { numText, sayNum } from './numbers';
import type { GeoFrame, GeoLine, GeoScene } from './types';
import { makeRow } from './work';

export type ThenOp = '+' | '−' | '×' | '÷';

/** Where a number of a row comes from: what the stage found, the row `row` above, the question, a constant. */
export type ThenSource = { from: 'stage' } | { from: 'row'; row: number } | { from: 'given' } | { from: 'rule' };

export interface ThenRowInput {
  a: { v: Q; src: ThenSource };
  op: ThenOp;
  b: { v: Q; src: ThenSource };
  /** What the row works out. */
  c: Q;
  /** The lesson's own words as the row is written, and as it is worked out (else plain words). */
  sayA?: string;
  sayB?: string;
}

const WORD: Record<ThenOp, string> = { '+': 'plus', '−': 'take away', '×': 'times', '÷': 'divided by' };

/** a op b, exactly. */
export function work(a: Q, op: ThenOp, b: Q): Q | null {
  if (op === '+') return add(a, b);
  if (op === '−') return sub(a, b);
  if (op === '×') return mul(a, b);
  return b.n === 0 ? null : div(a, b);
}

/** The plain words for a row, as it is written and as it is worked out. */
export function plainSays(r: ThenRowInput, fractions: boolean): { a: string; b: string } {
  const a = sayNum(r.a.v, fractions);
  const b = sayNum(r.b.v, fractions);
  return { a: `Now ${a} ${WORD[r.op]} ${b}.`, b: `${a} ${WORD[r.op]} ${b} is ${sayNum(r.c, fractions)}.` };
}

/**
 * The scene with the rows going on after its last line (the stage's check). Null when a row is not
 * true or cannot be written exactly. The stage's own lines are the same objects, unchanged.
 */
export function withThenRows(scene: GeoScene, rows: ThenRowInput[], stated: Q[], rules: number[]): GeoScene | null {
  if (rows.length === 0) return null;
  const ringLine = scene.lines.findIndex((ln) => ln.frames.some((f) => f.ring));
  const ringRow = ringLine >= 0 ? scene.lines[ringLine].work : undefined;
  const stageTok = ringRow?.tokens[ringRow.tokens.length - 1];
  if (!stageTok || stageTok.t !== 'num') return null;
  const lines: GeoLine[] = [...scene.lines];
  const resultRef: string[] = [];
  for (let i = 0; i < rows.length; i++) {
    const r = rows[i];
    const c = work(r.a.v, r.op, r.b.v);
    if (!c || !eq(c, r.c) || c.n <= 0) return null;
    if ([r.a.v, r.b.v, r.c].some((v) => numText(v, scene.fractions) === null)) return null;
    const ids = { a: `ta${i}`, o: `to${i}`, b: `tb${i}`, e: `te${i}`, c: `tc${i}` };
    const work0 = makeRow('then', [{ id: ids.a, v: r.a.v }, { id: ids.o, s: r.op }, { id: ids.b, v: r.b.v }, { id: ids.e, s: '=' }, { id: ids.c, v: r.c }], scene.fractions);
    const source = (s: ThenSource): string[] | null => {
      if (s.from === 'stage') return [`L${ringLine}:${stageTok.id}`];
      if (s.from === 'row') return s.row >= 0 && s.row < i ? [resultRef[s.row]] : null;
      return [s.from];
    };
    const fa = source(r.a.src);
    const fb = source(r.b.src);
    if (!fa || !fb) return null;
    const plain = plainSays(r, scene.fractions);
    const frames: GeoFrame[] = [
      { say: r.sayA ?? plain.a, show: [ids.a, ids.o, ids.b], from: { [ids.a]: fa, [ids.b]: fb } },
      { say: r.sayB ?? plain.b, show: [ids.e, ids.c], from: { [ids.c]: [] } },
    ];
    lines.push({ work: work0, frames });
    resultRef.push(`L${lines.length - 1}:${ids.c}`);
  }
  return { ...scene, lines, then: { stated, rules, value: rows[rows.length - 1].c } };
}
