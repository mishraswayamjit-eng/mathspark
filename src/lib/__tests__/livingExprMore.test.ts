/**
 * The expressions board's shapes added in Dec 2026 (src/lib/living/expr/fromLesson.ts):
 *
 *   claims   the keyed answer names the line itself: an option, a true statement, the signs
 *            for a template, where the brackets go, the values that fit, an equation's side
 *   runs     the lesson's single steps ("8 × 2 = 16", "16 + 9 = 25") written as one line
 *   later    a later line of the lesson that comes to the keyed answer
 *   squares  "3 × 5² + 2 × 8²" (two or more squares; one square is the squares board's)
 *
 * For each: a scene from a real lesson, a mutation test for every truth rule added (rules
 * 14 to 17 in checks.ts), and an independent check, with its own arithmetic and sharing no
 * code with the board, that agrees with every newly served scene and its keyed answer.
 */

import { existsSync, readFileSync } from 'fs';
import path from 'path';
import { describe, expect, it } from 'vitest';
import { getTopicsForGrade } from '@/data/topicTree';
import { teachFor } from '@/lib/teach/lookup';
import { livingLessonFor } from '@/lib/living/registry';
import type { LivingLesson } from '@/lib/living/lessonParts';
import type { TeachBeat } from '@/lib/teach/types';
import { exprFromLesson } from '@/lib/living/expr/fromLesson';
import { buildExpressionScene } from '@/lib/living/expr/build';
import { exprProblems } from '@/lib/living/expr/checks';
import type { ExprLine, ExprScene, ExprToken } from '@/lib/living/expr/types';
import guard from './fixtures/livingExprServed.json';

interface BankRow {
  id: string;
  node?: string;
  options: Array<{ id: string; text: string }>;
  correctAnswer: string;
}

function keyedText(row: BankRow): string {
  const opt = row.options.find((o) => o.id === row.correctAnswer) ?? row.options['ABCD'.indexOf(row.correctAnswer)];
  return opt ? opt.text : '';
}

const ROWS = new Map<string, { node: string; row: BankRow }>();
for (const topic of getTopicsForGrade(5)) {
  const file = path.join(process.cwd(), 'data', 'bank', 'grade5', `${topic.id}.json`);
  if (!existsSync(file)) continue;
  for (const row of JSON.parse(readFileSync(file, 'utf8')) as BankRow[]) ROWS.set(row.id, { node: row.node ?? topic.id, row });
}

/** The lesson's Living version as the expressions board makes it, for a question in its chapter. */
function served(id: string): LivingLesson<ExprScene> {
  const found = ROWS.get(id);
  const lesson = teachFor(id);
  if (!found || !lesson) throw new Error('no question ' + id);
  const living = exprFromLesson(id, lesson.beats, keyedText(found.row), found.node);
  if (!living) throw new Error('no scene for ' + id);
  expect(exprProblems(living.scene)).toEqual([]);
  return living;
}

const copy = <T,>(x: T): T => JSON.parse(JSON.stringify(x)) as T;
const has = (scene: ExprScene, words: string) => exprProblems(scene).some((p) => p.includes(words));
const texts = (scene: ExprScene) => scene.lines.map((l) => l.text);

// ── Shapes ───────────────────────────────────────────────────────────────────

describe('expressions board: the shapes added in Dec 2026', () => {
  it('claims: the keyed answer names the line', () => {
    expect(served('EXT_G5_FP_2016_031').scene.claim).toEqual({ kind: 'option', text: '9 − 3 × 3' });
    expect(served('EXT_G5_WS_B4_027').scene.claim).toEqual({ kind: 'statement', text: '6 × 6 − 6 ÷ 6 = 35' });
    const signs = served('EXT_G5_FP_2017_010');
    expect(signs.scene.claim).toMatchObject({ kind: 'signs', signs: ['+', '×', '−'] });
    expect(texts(signs.scene)[0]).toBe('10 + 6 × 4 − 6');
    const brackets = served('EXT_G5_FP_2018_037');
    expect(brackets.scene.claim).toMatchObject({ kind: 'brackets', plain: '3 × 25 − 13 + 4', inner: '25 − 13', target: '40' });
    expect(served('IPMTB_grade5_ch09_q008').scene.claim).toEqual({ kind: 'values', equation: '2x − 2y = 2' });
    expect(served('EXT_G5_FP_2022_018').scene.claim).toEqual({ kind: 'side', text: '5Z + 6 = 7Z − 8' });
    // Letters worked out from the others (c = b − a): rule 16.
    const derived = served('EXT_G5_FP_2019_005');
    expect(derived.scene.derived).toEqual([{ letter: 'c', expr: 'b − a' }]);
    expect(derived.scene.given).toContainEqual({ letter: 'c', value: '2' });
  });

  it('runs: the lesson\'s single steps as one line, one line per step', () => {
    const run = served('VAR2_EXT_G5_WS_01_003_03');
    expect(run.scene.run).toEqual(['8 × 2 = 16', '16 + 9 = 25']);
    expect(texts(run.scene).slice(0, 3)).toEqual(['8 × 2 + 9', '16 + 9', '25']);
    expect(run.after).toEqual([]);
  });

  it('later lines: a line further down the lesson that comes to the key', () => {
    const late = served('IPMTB_grade5_ch09_q036');
    expect(texts(late.scene)[0]).toBe('11 + 6 × (13 × 6 − 3)');
    expect(late.scene.value).toBe('461');
    expect(late.scene.claim ?? late.scene.run).toBeUndefined();
  });

  it('squares: two or more, squares before × and ÷, checked by dividing', () => {
    const sq = served('AIGEN_grade5_c1429cf6-78e1-40bb-9fa8-b77c5ca16e08');
    expect(texts(sq.scene)).toEqual(['3 × 5² + 2 × 8²', '3 × 25 + 2 × 8²', '3 × 25 + 2 × 64', '75 + 2 × 64', '75 + 128', '203', '203 − 128', '75']);
    const says = sq.scene.lines.flatMap((l) => l.frames.map((f) => f.say)).join(' ');
    expect(says).toContain('5 squared means 5 times 5.');
    // A square as the last step is checked by dividing by its number.
    const last = buildExpressionScene({ id: 'q', start: '(2 + 3)²' });
    if (!last) throw new Error('no scene');
    expect(texts(last)).toEqual(['(2 + 3)²', '5²', '25', '25 ÷ 5', '5']);
    expect(exprProblems(last)).toEqual([]);
  });

  it('one square stays with the squares board in its chapter', () => {
    const id = 'IPMTB_grade5_ch04_q015'; // "(3 + 2)²"
    const lesson = teachFor(id);
    const found = ROWS.get(id);
    if (!lesson || !found) throw new Error('no lesson');
    expect(found.node).toBe('gr5_squares');
    expect(exprFromLesson(id, lesson.beats, keyedText(found.row), 'gr5_squares')).toBeNull();
  });
});

// ── Mutation tests: each new rule bites ─────────────────────────────────────

describe('expressions board: the new truth rules catch a broken scene', () => {
  it('rule 14: an option that is not the start line', () => {
    const s = copy(served('EXT_G5_FP_2016_031').scene);
    s.claim = { kind: 'option', text: '9 − 3 × 4' };
    expect(has(s, 'the start line is not the keyed option')).toBe(true);
  });

  it('rule 14: a statement with the wrong number or the wrong side', () => {
    const s = copy(served('EXT_G5_WS_B4_027').scene);
    s.claim = { kind: 'statement', text: '6 × 6 − 6 ÷ 6 = 36' };
    expect(has(s, 'the statement\'s number is not the value')).toBe(true);
    s.claim = { kind: 'statement', text: '6 × 6 + 6 ÷ 6 = 35' };
    expect(has(s, 'the start line is not the statement\'s left side')).toBe(true);
  });

  it('rule 14: signs that do not give the line, do not fill the boxes, or miss the number', () => {
    const base = served('EXT_G5_FP_2017_010').scene;
    const s = copy(base);
    s.claim = { kind: 'signs', template: '10 □ 6 □ 4 □ 6 = 28', signs: ['×', '+', '−'] };
    expect(has(s, 'the signs in the boxes do not give the start line')).toBe(true);
    s.claim = { kind: 'signs', template: '10 □ 6 □ 4 □ 6 = 28', signs: ['+', '×'] };
    expect(has(s, 'the signs do not fill the boxes')).toBe(true);
    s.claim = { kind: 'signs', template: '10 □ 6 □ 4 □ 6 = 29', signs: ['+', '×', '−'] };
    expect(has(s, 'the template\'s number is not the value')).toBe(true);
  });

  it('rule 14: brackets in the wrong place, round one number, or missing the target', () => {
    const base = served('EXT_G5_FP_2018_037').scene;
    const s = copy(base);
    s.claim = { kind: 'brackets', plain: '3 × 25 − 13 + 4', inner: '13 + 4', target: '40' };
    expect(has(s, 'one pair of brackets round the keyed part')).toBe(true);
    s.claim = { kind: 'brackets', plain: '3 × 25 − 13 + 4', inner: '25', target: '40' };
    expect(has(s, 'brackets round a single number')).toBe(true);
    s.claim = { kind: 'brackets', plain: '3 × 25 − 13 + 4', inner: '25 − 13', target: '41' };
    expect(has(s, 'the brackets do not make the target')).toBe(true);
  });

  it('rule 14: values that do not make the equation true, or an equation side with the wrong line', () => {
    const v = copy(served('IPMTB_grade5_ch09_q008').scene);
    v.claim = { kind: 'values', equation: '2x − 2y = 3' };
    expect(has(v, 'the values do not make the equation true')).toBe(true);
    const side = copy(served('EXT_G5_FP_2022_018').scene);
    side.claim = { kind: 'side', text: '5Z + 7 = 7Z − 8' };
    expect(has(side, 'the start line is not the equation\'s left side')).toBe(true);
  });

  it('rule 14: a ring that does not say the value, and a claim on an integer scene', () => {
    const s = copy(served('EXT_G5_WS_B4_027').scene);
    for (const line of s.lines) for (const f of line.frames) if (f.ring) f.say = 'So this one comes to 36.';
    expect(has(s, 'the ring does not say the value')).toBe(true);
    const strip = copy(served('EXT_G5_WS_B4_027').scene);
    strip.numberLine = { from: -5, to: 5 } as unknown as ExprScene['numberLine'];
    expect(has(strip, 'claim: on an integer scene')).toBe(true);
  });

  it('rule 15: a run with a false step, a broken chain, a missing step or a line that does another step', () => {
    const base = served('VAR2_EXT_G5_WS_01_003_03').scene;
    const s = copy(base);
    s.run = ['8 × 2 = 16', '16 + 9 = 26'];
    expect(has(s, 'is not true')).toBe(true);
    s.run = ['8 × 2 = 16', '7 + 9 = 16'];
    expect(has(s, 'does not start from the step before')).toBe(true);
    s.run = ['8 × 2 = 16'];
    expect(has(s, 'fewer than two steps')).toBe(true);
    s.run = ['16 + 9 = 25', '8 × 2 = 16'];
    expect(has(s, 'does not do step')).toBe(true);
  });

  it('rule 16: a letter worked out wrongly, from itself, or with no value', () => {
    const base = served('EXT_G5_FP_2019_005').scene;
    const s = copy(base);
    s.derived = [{ letter: 'c', expr: 'b + a' }];
    expect(has(s, 'derived: c = b + a is not 2')).toBe(true);
    s.derived = [{ letter: 'c', expr: 'c − 0' }];
    expect(has(s, 'comes from itself')).toBe(true);
    s.derived = [{ letter: 'k', expr: 'b − a' }];
    expect(has(s, 'derived: k has no value')).toBe(true);
  });

  /** A copy of the scene with line l's tokens replaced (its text kept in step). */
  function withLine(scene: ExprScene, l: number, tokens: ExprToken[]): ExprScene {
    const s = copy(scene);
    const line: ExprLine = s.lines[l];
    line.tokens = tokens;
    return s;
  }

  it('rule 17: a square worked out wrongly', () => {
    const base = buildExpressionScene({ id: 'q', start: '2² + 3²' });
    if (!base) throw new Error('no scene');
    const s = copy(base);
    const made = s.lines[1].tokens.find((t) => !s.lines[0].tokens.some((u) => u.id === t.id));
    if (!made || made.kind !== 'num') throw new Error('no square');
    made.text = '5';
    expect(has(s, '2² is not 5')).toBe(true);
  });

  it('rule 17: a sign done while a square waits, the wrong square first, a number taken from its square', () => {
    const base = buildExpressionScene({ id: 'q', start: '5² + 2 × 3' });
    if (!base) throw new Error('no scene');
    const A = base.lines[0].tokens; // 5 ² + 2 × 3
    // "5² + 6": 2 × 3 done before 5².
    const early = withLine(base, 1, [A[0], A[1], A[2], { kind: 'num', id: 'zz', text: '6' }]);
    expect(has(early, 'a sign done while a square waits')).toBe(true);

    const two = buildExpressionScene({ id: 'q', start: '2² + 3²' });
    if (!two) throw new Error('no scene');
    const B = two.lines[0].tokens; // 2 ² + 3 ²
    const right = withLine(two, 1, [B[0], B[1], B[2], { kind: 'num', id: 'zz', text: '9' }]);
    expect(has(right, 'not the leftmost square')).toBe(true);

    const times = buildExpressionScene({ id: 'q', start: '3 × 5² + 1' });
    if (!times) throw new Error('no scene');
    const C = times.lines[0].tokens; // 3 × 5 ² + 1
    // "15² + 1": 3 × 5 done, leaving the square on 15.
    const taken = withLine(times, 1, [{ kind: 'num', id: 'zz', text: '15' }, C[3], C[4], C[5]]);
    expect(has(taken, 'a number taken away from its square')).toBe(true);
  });

  it('rule 17: a last square checked the wrong way, and squares in like terms', () => {
    const base = buildExpressionScene({ id: 'q', start: '(2 + 3)²' });
    if (!base) throw new Error('no scene');
    const s = copy(base);
    const check = s.lines[s.lines.length - 2];
    const by = check.tokens[2];
    if (by.kind !== 'num') throw new Error('no check');
    by.text = '4';
    expect(has(s, 'the check does not undo the square by dividing by its number')).toBe(true);

    const terms = buildExpressionScene({ id: 'q', start: '3x + 2 + 4x' });
    if (!terms || terms.check !== 'testNumber') throw new Error('no terms scene');
    const t = copy(terms);
    t.lines[0].tokens.splice(1, 0, { kind: 'sq', id: 'zz' });
    expect(has(t, 'like terms with brackets, times, divide or squares')).toBe(true);
  });
});

// ── An independent check (its own arithmetic: shares no code with the board) ───

/** An exact fraction, by BigInt (no BigInt literals: the project targets below ES2020). */
interface Frac { n: bigint; d: bigint }
const ZERO = BigInt(0);
const ONE = BigInt(1);
const TEN = BigInt(10);
const big = (x: bigint) => (x < ZERO ? -x : x);
function gcd(a: bigint, b: bigint): bigint {
  let [x, y] = [big(a), big(b)];
  while (y) [x, y] = [y, x % y];
  return x || ONE;
}
function frac(n: bigint, d = ONE): Frac {
  if (d === ZERO) throw new Error('divide by zero');
  const g = gcd(n, d);
  const s = d < ZERO ? -ONE : ONE;
  return { n: (s * n) / g, d: (s * d) / g };
}
const plus = (a: Frac, b: Frac) => frac(a.n * b.d + b.n * a.d, a.d * b.d);
const minus = (a: Frac, b: Frac) => frac(a.n * b.d - b.n * a.d, a.d * b.d);
const times = (a: Frac, b: Frac) => frac(a.n * b.n, a.d * b.d);
const over = (a: Frac, b: Frac) => frac(a.n * b.d, a.d * b.n);
const same = (a: Frac, b: Frac) => a.n === b.n && a.d === b.d;
function decimal(s: string): Frac {
  const [w, f = ''] = s.split('.');
  return frac(BigInt(w + f), Array.from(f).reduce((p) => p * TEN, ONE));
}

/**
 * Works out a line of maths: numbers, letters (with a number in front: "5y"), + − × ÷ (also
 * - * /), brackets of any kind, "²", a leading minus. Its own little parser.
 */
function work(text: string, letters: Record<string, Frac> = {}): Frac {
  const src = text.replace(/[−–]/g, '-').replace(/×/g, '*').replace(/÷/g, '/').replace(/[[{]/g, '(').replace(/[\]}]/g, ')').replace(/\s+/g, '');
  let i = 0;
  const peek = () => src[i];
  const atom = (): Frac => {
    const c = peek();
    if (c === '-') { i++; return times(frac(-ONE), atom()); }
    let v: Frac | null = null;
    const m = /^\d+(\.\d+)?/.exec(src.slice(i));
    if (m) { i += m[0].length; v = decimal(m[0]); }
    // A letter or a bracket straight after a number multiplies it.
    while (i < src.length && (/[a-zA-Z]/.test(peek()) || peek() === '(')) {
      let part: Frac;
      if (peek() === '(') {
        i++;
        part = sum();
        if (src[i++] !== ')') throw new Error('bracket');
      } else {
        const name = src[i++];
        if (!(name in letters)) throw new Error('no value for ' + name);
        part = letters[name];
      }
      if (peek() === '²') { i++; part = times(part, part); }
      v = v ? times(v, part) : part;
    }
    if (!v) throw new Error('cannot read ' + src.slice(i));
    if (peek() === '²') { i++; v = times(v, v); }
    return v;
  };
  const product = (): Frac => {
    let v = atom();
    while (peek() === '*' || peek() === '/') {
      const o = src[i++];
      const w = atom();
      v = o === '*' ? times(v, w) : over(v, w);
    }
    return v;
  };
  const sum = (): Frac => {
    let v = product();
    while (peek() === '+' || peek() === '-') {
      const o = src[i++];
      const w = product();
      v = o === '+' ? plus(v, w) : minus(v, w);
    }
    return v;
  };
  const v = sum();
  if (i !== src.length) throw new Error('left over: ' + src.slice(i));
  return v;
}

/** The one number in a keyed answer ("₹63", "39 years", "10,000"), or null. */
function oneNumber(text: string): Frac | null {
  // The keyed answer may write minus as "−" (a negative integer).
  const nums = text.replace(/,/g, '').replace(/−/g, '-').match(/-?\d+(\.\d+)?/g);
  return nums && nums.length === 1 ? decimal(nums[0]) : null;
}

/** Text with the board's signs and no spaces, to compare two ways of writing a line. */
const flat = (s: string) => s.replace(/\s+/g, '').replace(/-/g, '−').replace(/\*/g, '×').replace(/\//g, '÷');

/** Every text the lesson writes in a beat. */
function writtenIn(beat: TeachBeat | undefined): string[] {
  return (beat?.board ?? []).flatMap((op) => (op.op === 'write' ? [op.text] : []));
}

/** Every Grade 5 question the app serves with an expressions scene that it did not serve at 234f631. */
function newlyServed(): Array<{ id: string; node: string; keyed: string; beats: TeachBeat[]; living: LivingLesson<ExprScene> }> {
  const out: Array<{ id: string; node: string; keyed: string; beats: TeachBeat[]; living: LivingLesson<ExprScene> }> = [];
  ROWS.forEach(({ node, row }, id) => {
    if (id in (guard as Record<string, string>)) return;
    const lesson = teachFor(id);
    if (!lesson) return;
    const living = livingLessonFor(node, id, lesson.beats, keyedText(row));
    if (!living || living.scene.board !== 'expr') return;
    // Comparing numbers on a line is not a sum this check can work out: livingExprIntegers2.test.ts checks those on its own.
    if ((living.scene as ExprScene).compare) return;
    out.push({ id, node, keyed: keyedText(row), beats: lesson.beats, living: living as LivingLesson<ExprScene> });
  });
  return out;
}

describe('expressions board: an independent check of every newly served scene', () => {
  it('its own arithmetic works', () => {
    expect(same(work('3 × 5² + 2 × 8²'), frac(BigInt(203)))).toBe(true);
    expect(same(work('5Z + 6', { Z: frac(BigInt(7)) }), frac(BigInt(41)))).toBe(true);
    expect(same(work('6 ÷ (21 − 9) × 36 + 11'), frac(BigInt(29)))).toBe(true);
    expect(same(work('11 − [17 − {15 − 3 × 3}]'), frac(ZERO))).toBe(true);
    expect(same(work('(2 + 3)²'), frac(BigInt(25)))).toBe(true);
    expect(same(work('20 ÷ 3'), frac(BigInt(20), BigInt(3)))).toBe(true);
    expect(same(work('8 − 2 + 5 × 3'), frac(BigInt(22)))).toBe(false);
  });

  it('agrees with each line, each worked-out letter, and the keyed answer', () => {
    const all = newlyServed();
    const shapes: Record<string, number> = {};
    for (const { id, node, keyed, beats, living } of all) {
      const scene = living.scene;
      const shape = scene.claim ? 'claim:' + scene.claim.kind : scene.run ? 'run' : scene.lines[0].tokens.some((t) => t.kind === 'sq') ? 'squares' : 'later';
      shapes[shape] = (shapes[shape] ?? 0) + 1;
      // gr5_decimals is in EXPR_NODES (two or more operations); its first newly served scene came with G5C (Jan 2027).
      expect(['gr5_bodmas', 'gr5_algebra', 'gr5_integers', 'gr5_operations1', 'gr5_operations2', 'gr5_squares', 'gr5_decimals'], id).toContain(node);

      const letters: Record<string, Frac> = {};
      for (const g of scene.given ?? []) letters[g.letter] = work(g.value);
      for (const d of scene.derived ?? []) expect(same(work(d.expr, letters), letters[d.letter]), `${id}: ${d.letter} = ${d.expr}`).toBe(true);
      const value = work(scene.value);

      // Every line down to the answer is worth the same.
      const firstCheck = scene.lines.findIndex((l) => l.kind === 'check');
      const ladder = firstCheck < 0 ? scene.lines : scene.lines.slice(0, firstCheck);
      for (const line of ladder) expect(same(work(line.text, letters), value), `${id}: ${line.text}`).toBe(true);
      // The check's two lines agree.
      if (firstCheck >= 0) {
        const [c1, c2] = scene.lines.slice(firstCheck);
        expect(same(work(c1.text), work(c2.text)), `${id}: ${c1.text} = ${c2.text}`).toBe(true);
      }

      const start = scene.lines[0].text;
      const claim = scene.claim;
      if (claim?.kind === 'option') expect(flat(keyed), id).toBe(flat(start));
      if (claim?.kind === 'side') expect(flat(keyed.split('=')[0]), id).toBe(flat(start));
      if (claim?.kind === 'statement') {
        const [left, right] = keyed.split('=');
        expect(flat(left), id).toBe(flat(start));
        expect(same(work(right), value), id).toBe(true);
      }
      if (claim?.kind === 'signs') {
        // The keyed signs, in order, into the question's boxes: both sides come out equal.
        const signs = keyed.replace(/[−-]/g, '−').match(/[+−×÷=]/g) ?? [];
        let k = 0;
        const filled = claim.template.replace(/□|\[box\]|_{2,}/g, () => ` ${signs[k++] ?? '?'} `);
        expect(k, id).toBe(signs.length);
        const [left, right] = filled.split('=');
        expect(flat(left), id).toBe(flat(start));
        expect(same(work(left), work(right)), `${id}: ${filled}`).toBe(true);
      }
      if (claim?.kind === 'brackets') {
        // The keyed bracket is in the line once, and the lesson says the line comes to the value.
        const part = flat(keyed);
        expect(flat(start).split(part).length - 1, id).toBe(1);
        const says = beats.flatMap(writtenIn).some((w) => {
          const right = w.split('=').pop();
          try { return !!right && w.includes('=') && same(work(right), value); } catch { return false; }
        });
        expect(says, id).toBe(true);
      }
      if (claim?.kind === 'values') {
        for (const m of Array.from(keyed.matchAll(/([a-zA-Z])\s*=\s*(-?\d+(?:\.\d+)?)/g))) {
          expect(same(letters[m[1]], decimal(m[2])), `${id}: ${m[0]}`).toBe(true);
        }
        const [left, right] = claim.equation.split('=');
        expect(flat(left), id).toBe(flat(start));
        expect(same(work(right), value), id).toBe(true);
        expect(beats.flatMap(writtenIn).some((w) => flat(w).includes(flat(claim.equation))), id).toBe(true);
      }

      if (living.after.length === 0) {
        // Ends on the keyed answer: a claim (above), or the one number keyed.
        if (!claim) {
          const n = oneNumber(keyed);
          expect(n && same(n, value), `${id}: keyed ${keyed}, scene ${scene.value}`).toBe(true);
        }
      } else {
        // Hands back: the lesson writes the scene's value just before its own ending takes over.
        const reached = beats[beats.length - living.after.length - 1];
        const wrote = writtenIn(reached).some((w) => {
          const right = w.split('=').pop();
          try { return w.includes('=') && !!right && same(work(right), value); } catch { return false; }
        });
        expect(wrote, `${id}: the lesson does not write ${scene.value} where it takes over`).toBe(true);
      }
    }
    // eslint-disable-next-line no-console
    console.log(`expressions board, newly served: ${all.length}`, JSON.stringify(shapes));
    // 74 on its own; 72 once the place board (tried earlier) took two long-division questions.
    expect(all.length).toBeGreaterThanOrEqual(72);
  }, 180000);
});
