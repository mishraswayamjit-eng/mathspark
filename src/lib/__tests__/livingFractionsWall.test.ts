/**
 * The fraction wall's comparisons on one scale (src/lib/living/fractions/wall.ts): when a
 * plumb line or a missed choice's ghost compares a bar of more than one whole, every bar is
 * laid on one line long enough for the longest, and the line falls at the true value. Each
 * rule has a mutation that proves it bites. Reads data/bank and the offline lessons only.
 */

import { readFileSync } from 'fs';
import path from 'path';
import { describe, expect, it } from 'vitest';
import { teachFor } from '@/lib/teach/lookup';
import { livingLessonFor } from '@/lib/living/registry';
import * as R from '@/lib/living/build/rational';
import { fractionsProblems } from '@/lib/living/fractions/checks';
import { fracBoardAt, pictureValue } from '@/lib/living/fractions/board';
import { oneMark, plumbsOf, wallMode, wallProblems, wallReach, wallTapes } from '@/lib/living/fractions/wall';
import type { BarPicture, FractionsScene } from '@/lib/living/fractions/types';

interface BankRow {
  id: string;
  node?: string;
  options: Array<{ id: string; text: string }>;
  correctAnswer: string;
}

const NODE = 'gr5_fractions';
const ROWS = JSON.parse(readFileSync(path.join(process.cwd(), 'data', 'bank', 'grade5', `${NODE}.json`), 'utf8')) as BankRow[];

function keyedText(row: BankRow): string {
  const opt = row.options.find((o) => o.id === row.correctAnswer) ?? row.options['ABCD'.indexOf(row.correctAnswer)];
  return opt ? opt.text : '';
}

/** Every fractions scene the app serves. */
const SERVED: Array<{ id: string; scene: FractionsScene }> = [];
for (const row of ROWS) {
  const lesson = teachFor(row.id);
  if (!lesson) continue;
  const living = livingLessonFor(row.node ?? NODE, row.id, lesson.beats, keyedText(row));
  if (living && (living.scene as { board?: string }).board === 'fractions') SERVED.push({ id: row.id, scene: living.scene as FractionsScene });
}
const sceneOf = (id: string): FractionsScene => {
  const x = SERVED.find((s) => s.id === id);
  if (!x) throw new Error(`${id} is not served`);
  return x.scene;
};
const clone = <T,>(x: T): T => JSON.parse(JSON.stringify(x)) as T;

// The served scenes that compare a bar of more than one whole (counted 31 Dec 2026).
const LINE_SCENES = [
  'BOOST_EXT_G5_WS_B7_013_07', 'BOOST_EXT_G5_WS_B7_014_05', 'BOOST_EXT_G5_WS_B7_016_06', 'BOOST_EXT_G5_WS_B7_028_07',
  'BOOST_EXT_G5_WS_B7_029_06', 'EXT_G5_WS_B7_006', 'EXT_G5_WS_B7_009', 'VAR2_EXT_G5_WS_B7_003_02',
  'VAR2_EXT_G5_WS_B7_021_02', 'VAR2_EXT_G5_WS_B7_028_02',
];

describe('fraction wall: comparisons on one scale', () => {
  it('lays exactly the scenes that compare a bar past one whole on one line', () => {
    // 260 until 2 Jan 2027: the below-grade questions moved to Grade 4 or retired left (scripts/fixes/g5_below_grade.py).
    expect(SERVED.length).toBeGreaterThanOrEqual(168);
    expect(SERVED.filter((s) => wallMode(s.scene) === 'line').map((s) => s.id).sort()).toEqual([...LINE_SCENES].sort());
  });

  it('every served scene: its plumb lines fall at the true values, on one scale', () => {
    for (const { id, scene } of SERVED) expect(wallProblems(scene), id).toEqual([]);
  });

  it('on a line, each bar\'s filled length is its value and no bar is longer than the scale', () => {
    for (const id of LINE_SCENES) {
      const s = sceneOf(id);
      const reach = wallReach(s, 'line');
      expect(R.cmp(reach, R.ONE), id).toBeGreaterThan(0);
      for (const ln of s.lines) for (const f of ln.frames) {
        const pics = [f.picture, ...Object.values(f.ask?.breaks ?? {}).map((b) => b.picture)];
        for (const p of pics) {
          if (!p || p.kind !== 'bar') continue;
          const tapes = wallTapes(p, 'L0', 'line');
          expect(tapes.length, id).toBe(1);
          const filled = tapes[0].parts.filter((pt) => pt.tone !== 'plain').reduce((a, pt) => R.add(a, pt.units), R.ZERO);
          const length = tapes[0].parts.reduce((a, pt) => R.add(a, pt.units), R.ZERO);
          expect(R.eq(filled, pictureValue(p)), `${id}: filled ${R.toNumber(filled)} vs ${R.toNumber(pictureValue(p))}`).toBe(true);
          expect(R.cmp(length, reach), id).toBeLessThanOrEqual(0);
          // Past one whole, the "1" mark is drawn at one whole.
          if (R.cmp(length, R.ONE) > 0) expect(oneMark(p, 'line') && R.eq(oneMark(p, 'line') as R.Q, R.ONE), id).toBe(true);
        }
      }
    }
  });

  it('nine eighths against nineteen twenty-firsts: the line falls at 9/8, not at the one-eighth mark (the old picture)', () => {
    const s = sceneOf('EXT_G5_WS_B7_009');
    const [g] = plumbsOf(s);
    const nine = s.lines[g.from].frames.map((f) => f.picture).find((p): p is BarPicture => !!p && p.kind === 'bar');
    expect(nine && R.toNumber(pictureValue(nine))).toBe(9 / 8);
    expect(g.marker.tape).toBe(0);
    expect(R.eq(g.marker.at, R.q(9, 8))).toBe(true);
    // Stacked (the second whole on a second row), the shading ends at 1/8 on that row: caught.
    expect(wallProblems(s, 'stacked').join('\n')).toMatch(/does not fall at 1.125 wholes on one scale/);
  });

  it('a plumb line moved off the value it names is caught', () => {
    const s = sceneOf('EXT_G5_WS_B7_009');
    const moved = plumbsOf(s).map((g) => ({ ...g, marker: { tape: 0 as const, at: R.q(1, 8) } }));
    expect(wallProblems(s, 'line', moved).join('\n')).toMatch(/the plumb line does not fall at 1.125 wholes/);
  });

  it('a bar\'s shading drawn short of its value is caught', () => {
    const s = sceneOf('EXT_G5_WS_B7_009');
    const short = plumbsOf(s).map((g) => ({ ...g, ends: [g.ends[0], { tape: 0 as const, at: R.q(18, 21) }] as typeof g.ends }));
    expect(wallProblems(s, 'line', short).join('\n')).toMatch(/shading is not drawn to its value on one scale/);
  });

  it('at every plumb line, each compared bar\'s filled length on the line is the fraction its row names', () => {
    let checked = 0;
    let rows = 0;
    for (const id of LINE_SCENES) {
      const s = sceneOf(id);
      for (const g of plumbsOf(s)) {
        if (g.to < 0) continue;
        checked++;
        const st = fracBoardAt(s, { line: g.line, frame: g.frame });
        for (const [row, end] of [[g.from, g.ends[0]], [g.to, g.ends[1]]] as const) {
          const p = st.lines[row]?.picture;
          const tok = s.lines[row].tokens;
          if (!p || p.kind !== 'bar' || tok.length !== 1 || tok[0].kind !== 'frac') continue;
          rows++;
          // Counted from the tape as drawn (shaded pieces), not from the board's own value.
          const shaded = wallTapes(p, `L${row}`, 'line')[0].parts.filter((pt) => pt.tone === 'a' || pt.tone === 'b').length;
          const named = R.q(Number(tok[0].n), Number(tok[0].d));
          expect(R.eq(R.q(shaded, p.parts), named), `${id} row ${row + 1}`).toBe(true);
          expect(end.tape === 0 && R.eq(end.at, named), `${id} row ${row + 1} end`).toBe(true);
        }
        expect(R.eq(g.marker.at, g.ends[0].at), id).toBe(true);
      }
    }
    expect(checked).toBeGreaterThanOrEqual(LINE_SCENES.length);
    expect(rows).toBe(checked * 2);
  });

  it('the wall rule runs with the board\'s truth rules', () => {
    const s = clone(sceneOf('EXT_G5_WS_B7_009'));
    expect(fractionsProblems(s)).toEqual([]);
    // A plumb line pointed at a row with no bar: refused by the board's truth rules.
    const f = s.lines.flatMap((ln) => ln.frames).find((x) => x.lineUp);
    if (!f?.lineUp) throw new Error('no plumb line');
    f.lineUp.rows = [f.lineUp.rows[0], s.lines.length - 1];
    expect(fractionsProblems(s).length).toBeGreaterThan(0);
  });
});
