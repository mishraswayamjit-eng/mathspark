import { readFileSync } from 'fs';
import path from 'path';
import { beforeAll, describe, expect, it } from 'vitest';
import scripts from '@/data/teach/scripts.json';
import type { TeachBeat } from '@/lib/teach/types';
import { getTopicsForGrade } from '@/data/topicTree';
import { BOARDS, livingLessonFor } from '@/lib/living/registry';
import type { LivingLesson } from '@/lib/living/lessonParts';
import type { FlowScene } from '@/lib/living/flow';
import { FLOW_NODES } from '@/lib/living/fromLesson';
import { sceneProblems } from '@/lib/living/sceneChecks';

/**
 * The equations board opened to more chapters, and its square-root shape, over the real
 * Grade 5 bank (29 Dec 2026).
 *
 * Every question it serves now that no board served before (flow-chapters-before.json) is
 * checked by an independent reader that shares no code with the board: its own exact
 * fraction arithmetic, its own parser, and the equation read from the question itself
 * (from the question text when it prints one, or written here from the question's words).
 * The keyed answer, put back into that equation, must make it true; the scene must teach
 * an equation that the same value makes true; and the child must end on the keyed answer.
 */

interface BankRow {
  id: string;
  node?: string;
  questionText?: string;
  options: Array<{ id: string; text: string }>;
  correctAnswer: string;
}

const LESSONS = scripts as unknown as Record<string, { beats: TeachBeat[] }>;
const BEFORE = JSON.parse(readFileSync(path.join(process.cwd(), 'src', 'lib', '__tests__', 'fixtures', 'flow-chapters-before.json'), 'utf8')) as Record<string, { node: string; board: string }>;

function keyed(row: BankRow): string {
  const opt = row.options.find((o) => o.id === row.correctAnswer) ?? row.options['ABCD'.indexOf(row.correctAnswer)];
  return opt ? opt.text : '';
}

// ── An independent reader: exact fractions (BigInt), its own parser ─────────────────────

type F = { n: bigint; d: bigint };

// BigInt(…) rather than bigint literals: the project targets below ES2020.
const B0 = BigInt(0);
const B1 = BigInt(1);

function gcd(a: bigint, b: bigint): bigint {
  a = a < B0 ? -a : a;
  b = b < B0 ? -b : b;
  while (b) [a, b] = [b, a % b];
  return a;
}
function fr(n: bigint, d: bigint = B1): F {
  if (d === B0) throw new Error('divide by zero');
  if (d < B0) { n = -n; d = -d; }
  const g = gcd(n, d) || B1;
  return { n: n / g, d: d / g };
}
const plus = (a: F, b: F) => fr(a.n * b.d + b.n * a.d, a.d * b.d);
const minus = (a: F, b: F) => fr(a.n * b.d - b.n * a.d, a.d * b.d);
const times = (a: F, b: F) => fr(a.n * b.n, a.d * b.d);
const over = (a: F, b: F) => fr(a.n * b.d, a.d * b.n);
const same = (a: F, b: F) => a.n === b.n && a.d === b.d;

function isqrt(v: bigint): bigint | null {
  if (v < B0) return null;
  let r = BigInt(Math.floor(Math.sqrt(Number(v))));
  while (r * r > v) r--;
  while ((r + B1) * (r + B1) <= v) r++;
  return r * r === v ? r : null;
}
function root(a: F): F {
  const n = isqrt(a.n);
  const d = isqrt(a.d);
  if (n === null || d === null) throw new Error('no exact square root');
  return fr(n, d);
}

/** "12", "6.5", "0.25" as an exact fraction. */
function decimal(s: string): F {
  const [w, f = ''] = s.split('.');
  return fr(BigInt(w + f), BigInt('1' + '0'.repeat(f.length)));
}

/** A number of the board's (a JS number written to at most 3 places) as an exact fraction. */
function fromNumber(v: number): F {
  const s = String(Math.round(Math.abs(v) * 1000) / 1000);
  const f = decimal(s);
  return v < 0 ? fr(-f.n, f.d) : f;
}

/**
 * The value of an expression with the letters given: numbers, letters, + − × ÷ /, brackets,
 * √ (exact roots only), implicit multiplication ("3x", "2(x + 1)") and "p% of q".
 */
function value(src: string, letters: Record<string, F>): F {
  const text = src.replace(/%\s*of/g, '/100×').replace(/°/g, '');
  const toks = text.match(/\d+(?:\.\d+)?|[a-zA-Z]|[+−\-×*÷/()√]/g) ?? [];
  if (toks.join('') !== text.replace(/\s+/g, '')) throw new Error('cannot read ' + src);
  let i = 0;
  const peek = () => toks[i];
  const expr = (): F => {
    let v = term();
    while (peek() === '+' || peek() === '−' || peek() === '-') {
      const op = toks[i++];
      const r = term();
      v = op === '+' ? plus(v, r) : minus(v, r);
    }
    return v;
  };
  const term = (): F => {
    let v = factor();
    for (;;) {
      const t = peek();
      if (t === '×' || t === '*') { i++; v = times(v, factor()); }
      else if (t === '÷' || t === '/') { i++; v = over(v, factor()); }
      else if (t !== undefined && (t === '(' || t === '√' || /^[\da-zA-Z]/.test(t))) v = times(v, factor());
      else return v;
    }
  };
  const factor = (): F => {
    const t = toks[i];
    if (t === '−' || t === '-') { i++; return minus(fr(B0), factor()); }
    if (t === '√') { i++; return root(primary()); }
    return primary();
  };
  const primary = (): F => {
    const t = toks[i++];
    if (t === undefined) throw new Error('ran out reading ' + src);
    if (t === '(') {
      const v = expr();
      if (toks[i++] !== ')') throw new Error('no ) in ' + src);
      return v;
    }
    if (/^\d/.test(t)) return decimal(t);
    if (/^[a-zA-Z]$/.test(t)) {
      const v = letters[t];
      if (!v) throw new Error('no value for ' + t + ' in ' + src);
      return v;
    }
    throw new Error('unexpected ' + t + ' in ' + src);
  };
  const v = expr();
  if (i !== toks.length) throw new Error('could not read all of ' + src);
  return v;
}

/** Is "left = right" true with these letters? */
function holds(equation: string, letters: Record<string, F>): boolean {
  const [l, r, extra] = equation.split('=');
  if (r === undefined || extra !== undefined) throw new Error('not one equals sign: ' + equation);
  return same(value(l, letters), value(r, letters));
}

/** The numbers in a keyed answer, exactly: "45°" → [45], "x = 25°, smallest angle = 75°" → [25, 75]. */
function keyedNumbers(text: string): F[] {
  return (text.match(/\d+(?:\.\d+)?/g) ?? []).map(decimal);
}

// ── The question's own equation ──────────────────────────────────────────────────────────

interface Reading {
  /** The question's equation, in its own letter. */
  equation: string;
  letter: string;
  /** What the keyed answer is, in that letter, one per number in the key (default: the letter). */
  asked?: string[];
}

/** Questions whose equation is written in their words: read here from those words. */
const FROM_WORDS: Record<string, Reading> = {
  // Each edge has n tiles; with 3 more per side, 105 more tiles.
  'AIGEN_grade5_433beb48-bc06-44eb-b701-2a7f1ca2c03c': { equation: '(n + 3)(n + 3) − n × n = 105', letter: 'n' },
  // 7 * * 1 9: the thousands and hundreds digits are both d; place values differ by 5400.
  EXT_G5_WS_01_008: { equation: 'd × 1000 − d × 100 = 5400', letter: 'd' },
  // 3 * 8 * 2: thousands and tens are both d; place values differ by 6930.
  EXT_G5_WS_01_009: { equation: 'd × 1000 − d × 10 = 6930', letter: 'd' },
  // 4, 7, 10, ... sticks: n squares take 4 + 3 more for each square after the first.
  G5A_ALGEBRA_006: { equation: '4 + 3(n − 1) = 100', letter: 'n' },
  // 15 7/17 + 10 □/17 + 7 □/17 + □/17 = 34, mixed numbers written out.
  EXT_G5_FP_2022_013: { equation: '15 + 7/17 + 10 + n/17 + 7 + n/17 + n/17 = 34', letter: 'n' },
  // Two crossing lines: an angle and the one next to it make a straight angle; one is 3 times the other.
  'AIGEN_grade5_46a665e2-2630-4980-8206-30d789cc97fd': { equation: 'x + 3x = 180', letter: 'x' },
  // Next to each other on a straight line: 3x and 5x − 20; the key gives x and the smaller angle.
  'AIGEN_grade5_b2292806-b0b8-44bb-b6f9-7abc9b43ebde': { equation: '3x + (5x − 20) = 180', letter: 'x', asked: ['x', '3x'] },
  // Three times the angle is its supplement.
  EXT_G5_FP_2016_037: { equation: '3x = 180 − x', letter: 'x' },
  // A triangle's angles x, x + 10, 2x − 6; the greatest is asked for.
  EXT_G5_FP_2019_028: { equation: 'x + (x + 10) + (2x − 6) = 180', letter: 'x', asked: ['2x − 6'] },
  // Two equal supplementary angles.
  IPMTB_grade5_ch18_q024: { equation: 'x + x = 180', letter: 'x' },
  // Complementary angles x and x + x.
  IPMTB_grade5_ch18_q026: { equation: 'x + (x + x) = 90', letter: 'x' },
  // A square's two sides are equal; the perimeter is asked for.
  EXT_G5_FP_2018_018: { equation: '3a − 7 = 2a − 1', letter: 'a', asked: ['4(2a − 1)'] },
};

/** The equation printed in the question text, when it prints one. */
function fromText(text: string): Reading | null {
  let m = /^If (√([a-z]) [+−] \d+ = \d+), find [a-z]\.$/.exec(text.trim());
  if (m) return { equation: m[1], letter: m[2] };
  m = /^Solve: (\d+([a-z]) [+−] \d+ = \d+)$/.exec(text.trim());
  if (m) return { equation: m[1], letter: m[2] };
  m = /^(.+=.+)\. Find the value of ([A-Z])\.$/.exec(text.trim());
  if (m) return { equation: m[1], letter: m[2] };
  return null;
}

/**
 * Angle questions that give their angles in words (Grade 5 round two, Jan 2027): "Three angles
 * lie side by side along a straight line. They are x degrees, (x + 35) degrees and 25°." The
 * angles are read from the text ("(2x − 5) degrees", "4x degrees", "60°", "a right angle" = 90),
 * and the rule from the figure the words name: vertically opposite or alternate angles are
 * equal; angles on a straight line, or between parallel lines on the same side of the crossing
 * line, make 180; angles at a point and the angles of a four-sided figure make 360. The number
 * of angles must be the number the text says. "What is the fourth angle?" is the letter a.
 */
function fromAngleWords(text: string): Reading | null {
  const angles: string[] = [];
  const re = /\(([^()]+)\) degrees|\b(\d*[a-z]) degrees|(\d+(?:\.\d+)?)°|\ba right angle\b/g;
  for (let m = re.exec(text); m; m = re.exec(text)) angles.push(m[1] ? '(' + m[1] + ')' : m[2] ?? m[3] ?? '90');
  const letters = new Set((angles.join(' ').match(/[a-z]/g) ?? []));
  let letter = letters.size === 1 ? Array.from(letters)[0] : null;
  if (letters.size > 1) return null;
  if (!letter && /What is the fourth angle\?$/.test(text)) {
    letter = 'a';
    angles.push('a');
  }
  if (!letter) return null;
  const count = /\bTwo (?:vertically opposite |alternate )?angles\b/.test(text) ? 2
    : /\bThree angles\b/.test(text) ? 3
    : /\b(?:Four angles|four angles|quadrilateral|four-sided|kite)\b/.test(text) ? 4 : 0;
  if (/vertically opposite|alternate angles/.test(text)) {
    return angles.length === 2 && count === 2 ? { equation: `${angles[0]} = ${angles[1]}`, letter } : null;
  }
  let whole = 0;
  if (/\bat a point\b|whole turn|quadrilateral|four-sided|kite/.test(text)) whole = 360;
  else if (/straight line|straight angle|on the same side of the third line/.test(text)) whole = 180;
  if (!whole) return null;
  // Two crossing lines with "the angle next to it, on the same straight line": a pair on a line.
  const want = count || (/angle next to it, on the same straight line/.test(text) ? 2 : 0);
  if (angles.length !== want) return null;
  return { equation: `${angles.join(' + ')} = ${whole}`, letter };
}

// ── Over the bank ────────────────────────────────────────────────────────────────────────

interface Served {
  id: string;
  node: string;
  row: BankRow;
  lesson: LivingLesson;
}

function servedNow(): { flowNew: Served[]; boards: Record<string, string> } {
  const flowNew: Served[] = [];
  const boards: Record<string, string> = {};
  for (const topic of getTopicsForGrade(5)) {
    const rows = JSON.parse(readFileSync(path.join(process.cwd(), 'data', 'bank', 'grade5', topic.id + '.json'), 'utf8')) as BankRow[];
    for (const row of rows) {
      const lesson = LESSONS[row.id];
      if (!lesson) continue;
      const node = row.node ?? topic.id;
      const living = livingLessonFor(node, row.id, lesson.beats, keyed(row));
      if (!living) continue;
      const board = living.scene.board ?? 'flow';
      boards[row.id] = board;
      if (board === 'flow' && !BEFORE[row.id]) flowNew.push({ id: row.id, node, row, lesson: living });
    }
  }
  return { flowNew, boards };
}

describe('equations board in more chapters', () => {
  let flowNew: Served[] = [];
  let boards: Record<string, string> = {};

  beforeAll(() => {
    ({ flowNew, boards } = servedNow());
  }, 120_000);

  it('is tried after every other board, and is the only board for the equations chapter', () => {
    expect(BOARDS[BOARDS.length - 1].board).toBe('flow');
    for (const b of BOARDS) if (b.board !== 'flow') expect(b.nodes.has('gr5_equations'), b.board).toBe(false);
  });

  // The equations board is tried last, so it keeps only the questions no other board serves.
  // That number falls as other boards grow (53 on its own; 16 once the squares and fractions
  // boards were extended), so no exact count is pinned here: the census floors hold the totals.
  it('serves questions no other board does, only in the chapters it is opened to', () => {
    expect(flowNew.length).toBeGreaterThan(0);
    for (const s of flowNew) expect(FLOW_NODES.has(s.node)).toBe(true);
  });

  it('loses nothing: every question served before is still served', () => {
    const lost = Object.keys(BEFORE).filter((id) => !boards[id]);
    expect(lost).toEqual([]);
  });

  it('every new scene passes the truth rules', () => {
    for (const s of flowNew) expect(sceneProblems(s.lesson.scene as FlowScene), s.id).toEqual([]);
  });

  it('every new scene agrees with the question, read independently, and ends on the keyed answer', () => {
    for (const s of flowNew) {
      const scene = s.lesson.scene as FlowScene;
      const reading = fromText(s.row.questionText ?? '') ?? FROM_WORDS[s.id] ?? fromAngleWords(s.row.questionText ?? '');
      expect(reading, s.id + ': the question\'s equation is read').toBeDefined();
      if (!reading) continue;
      const found = fromNumber(scene.check.value);
      const at = { [reading.letter]: found };
      // The scene's value makes the question's own equation true.
      expect(holds(reading.equation, at), `${s.id}: ${reading.equation} at ${reading.letter} = ${scene.check.value}`).toBe(true);
      // The scene teaches an equation the same value makes true.
      expect(holds(scene.lines[0].text, { [scene.check.variable]: found }), `${s.id}: the scene's ${scene.lines[0].text}`).toBe(true);
      // The keyed answer is what the question asks for, with that value.
      const keys = keyedNumbers(keyed(s.row));
      const asked = (reading.asked ?? [reading.letter]).map((e) => value(e, at));
      expect(keys.length, s.id + ': ' + keyed(s.row)).toBe(asked.length);
      asked.forEach((a, i) => expect(same(a, keys[i]), `${s.id}: asked ${reading.asked?.[i] ?? reading.letter}`).toBe(true));
      // And the child ends on it: the scene's own last number, or the lesson's own ending
      // (checked offline to end on the keyed answer), carrying on from the scene's value.
      if (keys.length === 1 && same(keys[0], found)) {
        expect(s.lesson.after, s.id + ': the scene ends on the keyed answer').toEqual([]);
      } else if (scene.finish) {
        expect(keys.length === 1 && same(fromNumber(scene.finish.value), keys[0]), s.id + ': the finish is the keyed answer').toBe(true);
      } else {
        expect(s.lesson.after.length, s.id + ': hands back to its lesson').toBeGreaterThan(0);
      }
    }
  });

  it('the independent reader checks itself', () => {
    expect(holds('√x + 10 = 22', { x: fr(BigInt(144)) })).toBe(true);
    expect(holds('√x + 10 = 22', { x: fr(BigInt(121)) })).toBe(false);
    expect(holds('Z + 16% of 150 = 13% of 600', { Z: fr(BigInt(54)) })).toBe(true);
    expect(holds('6.5% of 800 = 8% of 250 + M', { M: fr(BigInt(33)) })).toBe(false);
    expect(holds('15 + 7/17 + 10 + n/17 + 7 + n/17 + n/17 = 34', { n: fr(BigInt(9)) })).toBe(true);
    expect(() => value('√2', {})).toThrow();
    expect(keyedNumbers('x = 25°, smallest angle = 75°').map((f) => Number(f.n))).toEqual([25, 75]);
    expect(fromAngleWords('Three angles lie side by side along a straight line. They are x degrees, (x + 35) degrees and 25°. What is the value of x?'))
      .toEqual({ equation: 'x + (x + 35) + 25 = 180', letter: 'x' });
    expect(fromAngleWords('Two straight lines cross each other. Two vertically opposite angles are (4x + 10) degrees and (2x + 80) degrees. What is the value of x?'))
      .toEqual({ equation: '(4x + 10) = (2x + 80)', letter: 'x' });
    expect(fromAngleWords('Vivaan draws a quadrilateral. One of its angles is a right angle, and two others are 110° and 65°. What is the fourth angle?'))
      .toEqual({ equation: '90 + 110 + 65 + a = 360', letter: 'a' });
    // The wrong number of angles for the figure is not read.
    expect(fromAngleWords('Four angles meet at a point. They are x degrees and 2x degrees. What is the value of x?')).toBeNull();
  });
});
