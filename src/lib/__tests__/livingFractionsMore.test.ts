/**
 * The fraction wall's further shapes (src/lib/living/fractions/more.ts): every newly served
 * question, its truth rules (each with a mutation that proves it bites), and an independent
 * check: this file's own fraction arithmetic (sharing no code with the board) works every
 * newly served question out again from numbers typed in from the question, and re-reads
 * every written line of every newly served scene as text.
 */

import { readFileSync } from 'fs';
import path from 'path';
import { describe, expect, it } from 'vitest';
import scripts from '@/data/teach/scripts.json';
import type { TeachBeat } from '@/lib/teach/types';
import { livingPlan, livingSpokenLines } from '@/lib/living/beats';
import { cursorsOf } from '@/lib/living/scene';
import { fracBoardAt } from '@/lib/living/fractions/board';
import { MAX_PARTS } from '@/lib/living/fractions/build';
import { fractionsProblems, lineTrue } from '@/lib/living/fractions/checks';
import { fractionsFromLesson, parseMoreGiven } from '@/lib/living/fractions/fromLesson';
import type { FractionsScene, GroupPicture, SymToken } from '@/lib/living/fractions/types';

interface BankQuestion {
  id: string;
  options: Array<{ id: string; text: string }>;
  correctAnswer: string;
}

const LESSONS = scripts as unknown as Record<string, { beats: TeachBeat[] }>;
const QUESTIONS = JSON.parse(readFileSync(path.join(process.cwd(), 'data', 'bank', 'grade5', 'gr5_fractions.json'), 'utf8')) as BankQuestion[];
const BEFORE = JSON.parse(readFileSync(path.join(process.cwd(), 'src', 'lib', '__tests__', 'fixtures', 'fractionsServed.json'), 'utf8')) as Record<string, string>;

function keyedText(id: string): string {
  const q = QUESTIONS.find((x) => x.id === id) as BankQuestion;
  const opt = q.options.find((o) => o.id === q.correctAnswer) ?? q.options['ABCD'.indexOf(q.correctAnswer)];
  return opt ? opt.text : '';
}

function sceneFor(id: string): FractionsScene {
  const living = fractionsFromLesson(id, LESSONS[id].beats, keyedText(id));
  if (!living) throw new Error('no scene for ' + id);
  return living.scene;
}

// ── This file's own fraction arithmetic (no board code) ─────────────────────

type Fr = [number, number];
const g = (a: number, b: number): number => (b === 0 ? Math.abs(a) : g(b, a % b));
const fr = (n: number, d = 1): Fr => {
  const k = g(n, d) || 1;
  return d < 0 ? [-n / k, -d / k] : [n / k, d / k];
};
const plus = (a: Fr, b: Fr): Fr => fr(a[0] * b[1] + b[0] * a[1], a[1] * b[1]);
const minus = (a: Fr, b: Fr): Fr => fr(a[0] * b[1] - b[0] * a[1], a[1] * b[1]);
const times = (a: Fr, b: Fr): Fr => fr(a[0] * b[0], a[1] * b[1]);
const over = (a: Fr, b: Fr): Fr => fr(a[0] * b[1], a[1] * b[0]);
const same = (a: Fr, b: Fr) => a[0] * b[1] === b[0] * a[1];
const more = (a: Fr, b: Fr) => a[0] * b[1] > b[0] * a[1];

/** A written line, read again from its text: "3/4 of 36 = 27", "7/7 − 4/7 = 3/7", "3 × 8 > 2 × 7". */
function textTrue(text: string, names: Record<string, Fr> = {}): boolean {
  const parts = text.split(' ');
  const rels = parts.map((p, i) => (p === '=' || p === '>' || p === '<' ? i : -1)).filter((i) => i >= 0);
  // One relation, or a chain that keeps one sign throughout.
  if (rels.length === 0 || rels.some((i) => parts[i] !== parts[rels[0]])) return false;
  const side = (ws: string[]): Fr => {
    // × ÷ and "of" before + and −.
    const terms: Array<{ sign: number; v: Fr }> = [];
    let sign = 1;
    let cur: Fr | null = null;
    let op = '';
    for (const w of ws) {
      if (w === '+' || w === '−') {
        terms.push({ sign, v: cur as Fr });
        sign = w === '+' ? 1 : -1;
        cur = null;
      } else if (w === '×' || w === '÷' || w === 'of') op = w;
      else {
        const [n, d] = w in names ? names[w] : w.includes('/') ? w.split('/').map(Number) : [Number(w), 1];
        const v = fr(n, d);
        cur = cur === null ? v : op === '÷' ? over(cur, v) : times(cur, v);
      }
    }
    terms.push({ sign, v: cur as Fr });
    return terms.reduce<Fr>((s, t) => (t.sign > 0 ? plus(s, t.v) : minus(s, t.v)), fr(0));
  };
  const bounds = [-1, ...rels, parts.length];
  const values = bounds.slice(1).map((b, k) => side(parts.slice(bounds[k] + 1, b)));
  for (let k = 0; k + 1 < values.length; k++) {
    const [l, r] = [values[k], values[k + 1]];
    const ok = parts[rels[0]] === '=' ? same(l, r) : parts[rels[0]] === '>' ? more(l, r) : more(r, l);
    if (!ok) return false;
  }
  return true;
}

const greater = (a: Fr, b: Fr): Fr => (more(a, b) ? a : b);
const greatest = (xs: Fr[]): Fr => xs.reduce(greater);
const smallest = (xs: Fr[]): Fr => xs.reduce((a, b) => (more(a, b) ? b : a));
const missingTop = (a: Fr, d: number): number => (a[0] * d) / a[1];

/** Each newly served question, worked out from its own numbers. */
const EXPECTED: Record<string, { shape: string; answer: Fr; names?: Record<string, Fr> }> = {
  BOOST_EXT_G5_WS_B7_004_06: { shape: 'compare', answer: greater([2, 8], [3, 7]) },
  BOOST_EXT_G5_WS_B7_016_05: { shape: 'compare', answer: greater([3, 8], [3, 7]) },
  BOOST_EXT_G5_WS_B7_017_05: { shape: 'compare', answer: greater([1, 7], [3, 8]) },
  BOOST_EXT_G5_WS_B7_029_05: { shape: 'compare', answer: greater([5, 6], [6, 7]) },
  VAR2_EXT_G5_WS_B7_028_01: { shape: 'compare', answer: greater([5, 8], [5, 7]) },
  VAR2_EXT_G5_WS_B7_030_01: { shape: 'compare', answer: greater([4, 6], [5, 7]) },
  VAR2_EXT_G5_WS_B7_036_01: { shape: 'compare', answer: greater([4, 7], [5, 6]) },
  BOOST_EXT_G5_WS_B7_030_07: { shape: 'equivalent', answer: fr(missingTop([3, 8], 48)) },
  BOOST_EXT_G5_WS_B7_032_07: { shape: 'equivalent', answer: fr(missingTop([3, 7], 42)) },
  VAR2_EXT_G5_WS_B7_025_04: { shape: 'equivalent', answer: fr(missingTop([7, 8], 48)) },
  EXT_G5_FP_2024_031: { shape: 'equivalent', answer: fr(missingTop([52, 68], 153)) },
  EXT_G5_WS_B7_006: { shape: 'equivalent', answer: fr(missingTop([45, 36], 32)) },
  // The one option worth the same as the question's fraction.
  EXT_G5_FP_2019_011: { shape: 'equalTo', answer: ([[14, 21], [15, 24], [6, 14], [7, 18]] as Fr[]).filter((o) => same(o, [36, 54]))[0] },
  EXT_G5_FP_2023_031: { shape: 'equalTo', answer: ([[148, 222], [55, 77], [77, 99], [56, 108]] as Fr[]).filter((o) => same(o, [259, 333]))[0] },
  EXT_G5_WS_B7_003: { shape: 'lowest', answer: fr(187, 136) },
  VAR_G5_vary_fraction_arithmetic_V400: { shape: 'subtract', answer: minus([14, 15], [14, 15]) },
  // 4/9 of a number is 24; half of the number.
  EXT_G5_WS_B7_028: { shape: 'whole', answer: times(over(fr(24), [4, 9]), [1, 2]) },
  // 4/7 full; 120 litres fill the rest.
  EXT_G5_WS_B7_030: { shape: 'whole', answer: over(fr(120), minus(fr(1), [4, 7])) },
  // 5/8 full is 120 litres; 2/3 full.
  EXT_G5_WS_B7_034: { shape: 'whole', answer: times(over(fr(120), [5, 8]), [2, 3]) },
  // Library 3/7, lab 2/7, the other 14 the playground; how many went to the library.
  EXT_G5_WS_B7_032: { shape: 'whole', answer: times(over(fr(14), minus(minus(fr(1), [3, 7]), [2, 7])), [3, 7]) },
  // Roses 2/9, sunflowers 1/9, marigolds 4/9, the other 30 hibiscus; sunflowers and marigolds.
  EXT_G5_WS_B7_033: { shape: 'whole', answer: times(over(fr(30), minus(fr(1), [7, 9])), plus([1, 9], [4, 9])) },
  // Adults 4/5 of visitors, 120 children; 3/8 of the adults.
  EXT_G5_FP_2018_013: { shape: 'whole', answer: times(times(over(fr(120), [1, 5]), [4, 5]), [3, 8]) },
  // Adults 3/5 of visitors, 120 children; 5/9 of the adults.
  EXT_G5_WS_B7_035: { shape: 'whole', answer: times(times(over(fr(120), [2, 5]), [3, 5]), [5, 9]) },
  // 7/n + 2/n = 1, and 3/n + 5/n + 6/n = 2: the bottom n.
  EXT_G5_WS_B7_018: { shape: 'missingBottom', answer: over(fr(7 + 2), fr(1)) },
  EXT_G5_WS_B7_022: { shape: 'missingBottom', answer: over(fr(3 + 5 + 6), fr(2)) },
  // 6 + n/8 = 7 3/8: the top n.
  EXT_G5_WS_B7_016: { shape: 'missingTop', answer: times(minus(plus(fr(7), [3, 8]), fr(6)), fr(8)) },
  // 1/11 + 1/11 + 1/11 = ?/33, and 5/4 + 5/4 + 5/4 = ?/12.
  EXT_G5_WS_B7_019: { shape: 'repeat', answer: times(plus(plus([1, 11], [1, 11]), [1, 11]), fr(33)) },
  EXT_G5_WS_B7_020: { shape: 'repeat', answer: times(plus(plus([5, 4], [5, 4]), [5, 4]), fr(12)) },
  // The one choice greater than the first and less than the second.
  EXT_G5_FP_2016_012: { shape: 'between', answer: ([[1, 4], [23, 24], [11, 12], [17, 24]] as Fr[]).filter((o) => more(o, [1, 3]) && more([7, 8], o))[0] },
  EXT_G5_WS_B7_014: { shape: 'between', answer: ([[1, 6], [17, 24], [11, 12], [13, 24]] as Fr[]).filter((o) => more(o, [1, 3]) && more([5, 8], o))[0] },
  // Halfway between 1/5 and 1/3.
  EXT_G5_FP_2018_008: { shape: 'midpoint', answer: over(plus([1, 5], [1, 3]), fr(2)) },
  // 8 + n/5 = 11 1/5: n is 5 times what is left.
  EXT_G5_WS_B7_017: { shape: 'missingTop', answer: times(minus(plus(fr(11), [1, 5]), fr(8)), fr(5)) },
  // Equal to 3/5, top and bottom making 72: the bottom.
  G5A_FRACTIONS_009: { shape: 'partsTotal', answer: times(over(fr(72), fr(3 + 5)), fr(5)) },
  // The greatest or the smallest of the choices.
  EXT_G5_FP_2019_019: { shape: 'extreme', answer: smallest([[11, 12], [10, 11], [21, 22], [7, 6]]) },
  EXT_G5_FP_2024_021: { shape: 'extreme', answer: greatest([[15, 17], [11, 13], [9, 19], [10, 21]]) },
  EXT_G5_WS_B7_009: { shape: 'extreme', answer: greatest([[19, 21], [11, 15], [23, 32], [9, 8]]) },
  EXT_G5_WS_B7_010: { shape: 'extreme', answer: smallest([[14, 29], [11, 15], [21, 32], [17, 28]]) },
  // The greatest take away the smallest of 3/4, 5/6, 4/5.
  EXT_G5_FP_2025_014: { shape: 'spread', answer: minus(greatest([[3, 4], [5, 6], [4, 5]]), smallest([[3, 4], [5, 6], [4, 5]])) },
  // 12/52 = y/13 = m/39; m − y.
  EXT_G5_FP_2025_018: {
    shape: 'chainPair',
    answer: minus(times([12, 52], fr(39)), times([12, 52], fr(13))),
    names: { y: times([12, 52], fr(13)), m: times([12, 52], fr(39)) },
  },
  // 15 7/17 + 10 n/17 + 7 n/17 + n/17 = 34.
  EXT_G5_FP_2022_013: { shape: 'boxes', answer: over(minus(times(minus(fr(34), fr(15 + 10 + 7)), fr(17)), fr(7)), fr(3)) },
};

/** Every question the board serves now and did not serve at 7ed11ed. */
function newlyServed(): string[] {
  const out: string[] = [];
  for (const q of QUESTIONS) {
    if (BEFORE[q.id] || !LESSONS[q.id]) continue;
    if (fractionsFromLesson(q.id, LESSONS[q.id].beats, keyedText(q.id))) out.push(q.id);
  }
  return out;
}

describe('fraction wall, further shapes: what is newly served', () => {
  const ids = newlyServed();

  it('serves exactly the questions this file works out again', () => {
    expect(ids.sort()).toEqual(Object.keys(EXPECTED).sort());
  });

  for (const id of Object.keys(EXPECTED)) {
    it(`${id}: sound, ends on the key, agrees with the independent working`, () => {
      const living = fractionsFromLesson(id, LESSONS[id].beats, keyedText(id));
      expect(living).not.toBeNull();
      const scene = living!.scene;
      expect(fractionsProblems(scene)).toEqual([]);
      expect(scene.question.shape).toBe(EXPECTED[id].shape);
      // The independent answer, the scene's answer and the key agree.
      const want = EXPECTED[id].answer;
      expect(same([scene.answer.value.n, scene.answer.value.d], want)).toBe(true);
      const key = keyedText(id).trim();
      const keyVal: Fr = key.includes('/') ? fr(Number(key.split('/')[0]), Number(key.split('/')[1])) : fr(Number(key));
      expect(same(keyVal, want)).toBe(true);
      // The ring shows the key exactly as written.
      const ans = scene.lines.find((l) => l.kind === 'answer')!;
      const t = ans.tokens[ans.ringAt!.token];
      const ringed = ans.ringAt!.top ? (t.kind === 'frac' ? String(t.n) : '') : ans.ringAt!.bottom ? (t.kind === 'frac' ? String(t.d) : '')
        : t.kind === 'frac' ? `${t.n}/${t.d}` : t.kind === 'num' ? String(t.v) : '';
      expect(ringed).toBe(key);
      // Every written line, read again as text, is true.
      // A letter on the board stands for the answer this file worked out itself.
      const names: Record<string, Fr> = EXPECTED[id].names ?? { n: EXPECTED[id].answer, C: EXPECTED[id].answer };
      for (const l of scene.lines) if (l.kind !== 'picture') expect(textTrue(l.text, names), l.text).toBe(true);
      // No fraction is drawn with pieces thinner than the wall allows; none is a decimal.
      for (const l of scene.lines) {
        expect(l.text).not.toMatch(/\d\.\d/);
        for (const f of l.frames) if (f.picture?.kind === 'bar') expect(f.picture.parts).toBeLessThanOrEqual(MAX_PARTS);
      }
      // It plays: the lesson's opening as written, every frame drawable, at most two turns, no words we never use.
      expect(living!.intro).toEqual(LESSONS[id].beats.slice(0, living!.intro.length));
      expect(living!.after).toEqual([]);
      const plan = livingPlan(living!);
      expect(plan.parts.filter((p) => p === 'scene').length).toBe(cursorsOf(scene).length);
      for (const s of livingSpokenLines(plan)) expect(s).not.toMatch(/\b(wrong|incorrect|failed|error)\b/i);
      for (const c of cursorsOf(scene)) expect(fracBoardAt(scene, c).lines[c.line].reached).toBe(true);
      expect(scene.lines.flatMap((l) => l.frames).filter((f) => f.ask).length).toBeLessThanOrEqual(2);
    });
  }
});

describe('fraction wall, further shapes: reading the given lines', () => {
  it('reads "Which is equal to", "Lowest form" and the whole-from-a-part stories', () => {
    expect(parseMoreGiven(['Which is equal to 36/54?'], ['Which is equal to 36/54?', '14/21,  15/24,  6/14,  7/18'], '')).toEqual({
      shape: 'equalTo', x: { n: 36, d: 54 }, options: [{ n: 14, d: 21 }, { n: 15, d: 24 }, { n: 6, d: 14 }, { n: 7, d: 18 }],
    });
    expect(parseMoreGiven(['Lowest form of 187/136 = ?'], [], '')).toEqual({ shape: 'lowest', x: { n: 187, d: 136 } });
    expect(parseMoreGiven(['4/9 of a number = 24.  Half of it = ?'], [], '')).toEqual({
      shape: 'whole', d: 9, shown: [], known: { n: 4, value: 24, rest: false }, ask: { kind: 'divide', by: 2 },
    });
    expect(parseMoreGiven(['Library 3/7,  lab 2/7,  playground 14'], [], 'In a class … How many went to the library?')).toEqual({
      shape: 'whole', d: 7, shown: [{ label: 'Library', n: 3 }, { label: 'lab', n: 2 }], known: { n: 2, value: 14, rest: true }, ask: { kind: 'parts', of: [0] },
    });
    // Without the question being asked, or with parts that do not fit one whole: nothing.
    expect(parseMoreGiven(['Library 3/7,  lab 2/7,  playground 14'], [], 'How many are there?')).toBeNull();
    expect(parseMoreGiven(['Library 3/7,  lab 2/8,  playground 14'], [], 'How many went to the library?')).toBeNull();
    expect(parseMoreGiven(['Adults = 4/5 of visitors.  Children = 120', 'Male adults = 3/8 of the children = ?'], [], '')).toBeNull();
  });

  it('reads "<" lines', () => {
    const F = (n: number, d: number): SymToken => ({ kind: 'frac', n, d });
    expect(lineTrue([F(1, 3), { kind: 'op', op: '<' }, F(3, 7)])).toBe(true);
    expect(lineTrue([F(3, 7), { kind: 'op', op: '<' }, F(1, 3)])).toBe(false);
    expect(lineTrue([F(3, 7), { kind: 'op', op: '<' }, F(3, 7)])).toBe(false);
  });
});

describe('fraction wall, further shapes: each new truth rule bites', () => {
  it('a name stands for the question\'s own unknown, and a chain holds at every step', () => {
    const s = sceneFor('EXT_G5_WS_B7_018');
    const at = s.lines.findIndex((l) => l.kind === 'answer');
    s.lines[at].tokens = [{ kind: 'name', name: 'n' }, { kind: 'op', op: '=' }, { kind: 'num', v: 8 }];
    s.lines[at].text = 'n = 8';
    s.answer = { keyed: '8', value: { n: 8, d: 1 } };
    expect(fractionsProblems(s).some((p) => p.includes('"n = 8" is not true'))).toBe(true);
    const F = (n: number, d: number): SymToken => ({ kind: 'frac', n, d });
    const lt: SymToken = { kind: 'op', op: '<' };
    expect(lineTrue([F(8, 24), lt, F(17, 24), lt, F(21, 24)])).toBe(true);
    expect(lineTrue([F(8, 24), lt, F(22, 24), lt, F(21, 24)])).toBe(false);
    expect(lineTrue([F(8, 24), lt, F(17, 24), { kind: 'op', op: '>' }, F(1, 24)])).toBe(false);
  });

  it('missing bottom: the tops are added before the bottom is found', () => {
    const s = sceneFor('EXT_G5_WS_B7_018');
    s.lines[0].tokens = [{ kind: 'num', v: 9 }, { kind: 'op', op: '=' }, { kind: 'num', v: 9 }];
    s.lines[0].text = '9 = 9';
    expect(fractionsProblems(s).some((p) => p.includes('the tops are not added'))).toBe(true);
  });

  it('missing top: the whole numbers are taken away first', () => {
    const s = sceneFor('EXT_G5_WS_B7_016');
    s.lines[0].tokens = [{ kind: 'num', v: 8 }, { kind: 'op', op: '−' }, { kind: 'num', v: 7 }, { kind: 'op', op: '=' }, { kind: 'num', v: 1 }];
    s.lines[0].text = '8 − 7 = 1';
    expect(fractionsProblems(s).some((p) => p.includes('the whole numbers are not taken away first'))).toBe(true);
  });

  it('missing bottom: the bar drawn is the tops over the bottom found', () => {
    const s = sceneFor('EXT_G5_WS_B7_022');
    const at = s.lines.findIndex((l) => l.kind === 'picture');
    const p = s.lines[at].frames[0].picture!;
    if (p.kind === 'bar') p.runs = [{ id: 't0', count: 4, ink: 'a' }, { id: 't1', count: 4, ink: 'b' }, { id: 't2', count: 6, ink: 'a' }];
    expect(fractionsProblems(s).some((p) => p.includes('the tops over the bottom we found'))).toBe(true);
  });

  it('between and halfway: the ends and the answer are lined up in like pieces', () => {
    const s = sceneFor('EXT_G5_FP_2016_012');
    const at = s.lines.findIndex((l) => l.text === '8/24 < 17/24 < 21/24');
    // Still a true chain, but not the ends in like pieces.
    s.lines[at].tokens = [{ kind: 'frac', n: 1, d: 3 }, { kind: 'op', op: '<' }, { kind: 'frac', n: 17, d: 24 }, { kind: 'op', op: '<' }, { kind: 'frac', n: 7, d: 8 }];
    s.lines[at].text = '1/3 < 17/24 < 7/8';
    expect(fractionsProblems(s).some((p) => p.includes('not lined up in like pieces'))).toBe(true);
    const m = sceneFor('EXT_G5_FP_2018_008');
    const k = m.lines.findIndex((l) => l.text === '3/15 < 4/15 < 5/15');
    // Halfway written in thirtieths, which were never shown.
    m.lines[k].tokens = [{ kind: 'frac', n: 6, d: 30 }, { kind: 'op', op: '<' }, { kind: 'frac', n: 8, d: 30 }, { kind: 'op', op: '<' }, { kind: 'frac', n: 10, d: 30 }];
    m.lines[k].text = '6/30 < 8/30 < 10/30';
    expect(fractionsProblems(m).some((p) => p.includes('used before they are shown'))).toBe(true);
  });

  it('between: the choice tested is the one between, drawn after the two ends', () => {
    const s = sceneFor('EXT_G5_FP_2016_012');
    if (s.question.shape !== 'between') throw new Error('shape');
    // 11/12 is a choice, but not between: the rows drawn are no longer the ends and the answer.
    s.question.options = [{ n: 1, d: 4 }, { n: 23, d: 24 }, { n: 5, d: 12 }, { n: 17, d: 24 }];
    expect(fractionsProblems(s).some((p) => p.includes('no single answer'))).toBe(true);
  });

  it('repeat: the rows drawn are the lots we add', () => {
    const s = sceneFor('EXT_G5_WS_B7_019');
    const p = s.lines[1].frames[0].picture!;
    if (p.kind === 'bar') p.runs = [{ id: 'r1', count: 2, ink: 'b' }];
    s.lines[1].tokens = [{ kind: 'frac', n: 2, d: 11 }];
    s.lines[1].text = '2/11';
    expect(fractionsProblems(s).some((p) => p.includes('the lots we add'))).toBe(true);
  });

  const F = (n: number, d: number): SymToken => ({ kind: 'frac', n, d });
  const N = (v: number): SymToken => ({ kind: 'num', v });
  const op = (o: '=' | '>' | '×'): SymToken => ({ kind: 'op', op: o });
  const retext = (s: FractionsScene, l: number, tokens: SymToken[]) => {
    s.lines[l].tokens = tokens;
    s.lines[l].text = tokens.map((t) => (t.kind === 'frac' ? `${t.n}/${t.d}` : t.kind === 'num' ? String(t.v) : t.kind === 'name' ? t.name : t.op)).join(' ');
  };
  const has = (s: FractionsScene, text: string) => fractionsProblems(s).some((p) => p.includes(text));

  it('compare: the comparison is made with like pieces of the two fractions', () => {
    const s = sceneFor('BOOST_EXT_G5_WS_B7_004_06');
    const at = s.lines.findIndex((l) => l.text === '24/56 > 14/56');
    // Still true, but unlike pieces: nothing was compared fairly.
    retext(s, at, [F(3, 7), op('>'), F(2, 8)]);
    expect(has(s, 'like pieces of the two fractions')).toBe(true);
    // True and like pieces, but 13/56 is not 2/8.
    const t = sceneFor('BOOST_EXT_G5_WS_B7_004_06');
    retext(t, at, [F(24, 56), op('>'), F(13, 56)]);
    expect(has(t, 'like pieces of the two fractions')).toBe(true);
  });

  it('compare: the like pieces are shown before they are used', () => {
    const s = sceneFor('BOOST_EXT_G5_WS_B7_004_06');
    const at = s.lines.findIndex((l) => l.text === '3/7 = 24/56');
    // Still true, but 24/56 is never written now.
    retext(s, at, [F(3, 7), op('='), F(48, 112)]);
    expect(has(s, 'used before they are shown')).toBe(true);
  });

  it('renaming: written multiplying uses one number for the top and the bottom', () => {
    const s = sceneFor('BOOST_EXT_G5_WS_B7_030_07');
    const at = s.lines.findIndex((l) => l.text === '3 × 6 = 18');
    // Still a true line, but the top is multiplied by 7 and the bottom by 6.
    retext(s, at, [N(3), op('×'), N(7), op('='), N(21)]);
    expect(has(s, 'one number for the top and the bottom')).toBe(true);
  });

  it('renaming: a fraction drawn in its lowest form carries the sharing of the question\'s own numbers', () => {
    const s = sceneFor('EXT_G5_FP_2024_031');
    expect(s.lines[0].note).toEqual({ top: '52 ÷ 4', bottom: '68 ÷ 4' });
    // 26 ÷ 2 over 34 ÷ 2 is still 13/17, but it is not 52/68 shared.
    s.lines[0].note = { top: '26 ÷ 2', bottom: '34 ÷ 2' };
    expect(has(s, 'the first row is not the fraction')).toBe(true);
  });

  it('equalTo: the key is the one option worth the same', () => {
    const s = sceneFor('EXT_G5_FP_2019_011');
    if (s.question.shape !== 'equalTo') throw new Error('shape');
    s.question.options.push({ n: 4, d: 6 });
    expect(has(s, 'no single answer')).toBe(true);
  });

  it('lowest: the key is the lowest form as written', () => {
    const s = sceneFor('EXT_G5_WS_B7_003');
    s.answer.keyed = '22/16';
    expect(fractionsProblems(s).length).toBeGreaterThan(0);
  });

  it('nothing left: an empty bar is written as nothing', () => {
    const s = sceneFor('VAR_G5_vary_fraction_arithmetic_V400');
    retext(s, 1, [F(1, 15)]);
    s.lines[1].note = undefined;
    s.lines[1].frames.forEach((f) => { delete f.showNote; });
    expect(fractionsProblems(s).length).toBeGreaterThan(0);
  });

  it('whole: hidden numbers only count the part the question gives', () => {
    const s = sceneFor('EXT_G5_WS_B7_028');
    const p = s.lines[1].frames[0].picture as GroupPicture;
    p.hide = true;
    expect(has(s, 'hidden numbers only count the part the question gives')).toBe(true);
  });

  it('whole: counting again keeps the counters, and numbers never hide again', () => {
    const s = sceneFor('EXT_G5_WS_B7_028');
    const p = s.lines[1].frames[0].picture as GroupPicture;
    p.runs = [{ id: 'k', count: 5, ink: 'b' }];
    expect(has(s, 'counting again changes the counters')).toBe(true);
    const t = sceneFor('EXT_G5_WS_B7_028');
    const all = t.lines[2].frames[0].picture as GroupPicture;
    // Counted as the part we know (allowed hidden), but its numbers were already out.
    all.counts = 'b';
    all.hide = true;
    t.lines[2].tokens = [N(24)];
    t.lines[2].text = '24';
    t.lines[2].note = { top: '4 × 6' };
    expect(has(t, 'hides numbers already shown')).toBe(true);
  });

  it('whole: the first row is the whole, its named parts and the part we know', () => {
    const s = sceneFor('EXT_G5_WS_B7_032');
    const p = s.lines[0].frames[0].picture as GroupPicture;
    // Library drawn as 2 parts and lab as 3: still 7 groups, the known part unchanged.
    p.runs = [{ id: 'p0', count: 2, ink: 'a' }, { id: 'p1', count: 3, ink: 'a' }, { id: 'k', count: 2, ink: 'b' }];
    expect(has(s, 'its named parts and the part we know')).toBe(true);
  });

  it('whole: the rest is worked out before it is shared', () => {
    const s = sceneFor('EXT_G5_WS_B7_030');
    const at = s.lines.findIndex((l) => l.text === '7/7 − 4/7 = 3/7');
    // Still true, but it does not take the named part from the whole.
    retext(s, at, [F(6, 7), op('='), F(6, 7)]);
    expect(has(s, 'the rest is not worked out before it is shared')).toBe(true);
  });
});

describe('fraction wall, the last shapes: each new truth rule bites', () => {
  const F = (n: number, d: number): SymToken => ({ kind: 'frac', n, d });
  const N = (v: number): SymToken => ({ kind: 'num', v });
  const NAME = (name: string): SymToken => ({ kind: 'name', name });
  const op = (o: '=' | '>' | '<' | '×' | '÷' | '+' | '−'): SymToken => ({ kind: 'op', op: o });
  const retext = (s: FractionsScene, l: number, tokens: SymToken[]) => {
    s.lines[l].tokens = tokens;
    s.lines[l].text = tokens.map((t) => (t.kind === 'frac' ? `${t.n}/${t.d}` : t.kind === 'num' ? String(t.v) : t.kind === 'name' ? t.name : t.op)).join(' ');
  };
  const at = (s: FractionsScene, text: string) => {
    const i = s.lines.findIndex((l) => l.text === text);
    if (i < 0) throw new Error('no line ' + text);
    return i;
  };
  const has = (s: FractionsScene, text: string) => fractionsProblems(s).some((p) => p.includes(text));

  it('missing top, more than one whole: the wholes left are counted in pieces before the answer', () => {
    const s = sceneFor('EXT_G5_WS_B7_017');
    // Still true, but not the wholes' pieces and then the extra.
    retext(s, at(s, '15 + 1 = 16'), [N(1), op('+'), N(15), op('='), N(16)]);
    expect(has(s, 'the wholes left are not counted in pieces')).toBe(true);
    const t = sceneFor('EXT_G5_WS_B7_017');
    const p = t.lines[1].frames[0].picture!;
    if (p.kind === 'bar') p.runs = [{ id: 'a', count: 4, ink: 'a' }];
    retext(t, 1, [F(4, 5)]);
    expect(has(t, 'the first row is not one whole in pieces')).toBe(true);
  });

  it('top and bottom from their total: parts added first, then shared, then built from one part, ringed on what is asked', () => {
    const s = sceneFor('G5A_FRACTIONS_009');
    retext(s, 0, [N(5), op('+'), N(3), op('='), N(8)]);
    expect(has(s, 'the parts are not added before the total is shared')).toBe(true);
    const t = sceneFor('G5A_FRACTIONS_009');
    retext(t, at(t, '3 × 9 = 27'), [N(9), op('×'), N(3), op('='), N(27)]);
    expect(has(t, 'the top and the bottom are not built from one part')).toBe(true);
    const u = sceneFor('G5A_FRACTIONS_009');
    const ans = u.lines.find((l) => l.kind === 'answer')!;
    ans.ringAt = { token: 2, top: true };
    expect(has(u, 'the ring shows 27')).toBe(true);
    expect(has(u, 'the answer row does not start from the question')).toBe(true);
  });

  it('a hidden total counts the whole only when the question gives the total', () => {
    const s = sceneFor('EXT_G5_WS_B7_028');
    const p = s.lines[0].frames[0].picture as GroupPicture;
    p.counts = 'all';
    expect(has(s, 'hidden numbers only count the part the question gives')).toBe(true);
  });

  it('greatest or smallest: every choice is shown beaten, by comparisons seen at a glance', () => {
    const s = sceneFor('EXT_G5_FP_2024_021');
    // True, but not evident: different tops and bottoms, no landmark.
    retext(s, at(s, '10/21 < 1/2'), [F(10, 21), op('<'), F(15, 17)]);
    expect(has(s, 'a choice is not shown beaten before the answer')).toBe(true);
    const t = sceneFor('EXT_G5_FP_2024_021');
    // The gap is no longer written as a gap.
    retext(t, at(t, '15/17 = 1 − 2/17'), [F(15, 17), op('='), F(30, 34)]);
    expect(has(t, 'a choice is not shown beaten before the answer')).toBe(true);
  });

  it('greatest or smallest: the answer row says no more than the working shows', () => {
    const s = sceneFor('EXT_G5_FP_2019_019');
    retext(s, at(s, '1/11 > 1/12 > 1/22'), [F(1, 11), op('>'), F(1, 22)]);
    expect(has(s, 'the answer row says more than the working shows')).toBe(true);
  });

  it('greatest take away smallest: both ends shown, then taken away in like pieces', () => {
    const s = sceneFor('EXT_G5_FP_2025_014');
    retext(s, at(s, '1/4 > 1/5 > 1/6'), [F(1, 4), op('>'), F(1, 6)]);
    expect(has(s, 'the greatest and the smallest are not shown before the answer')).toBe(true);
    const t = sceneFor('EXT_G5_FP_2025_014');
    retext(t, at(t, '10/12 − 9/12 = 1/12'), [F(5, 6), op('−'), F(3, 4), op('='), F(1, 12)]);
    expect(has(t, 'the take-away is not made with like pieces')).toBe(true);
  });

  it('chain of equal fractions: one number for the top and the bottom, each unknown found before it is used', () => {
    const s = sceneFor('EXT_G5_FP_2025_018');
    retext(s, at(s, '12 ÷ 4 = 3'), [N(12), op('÷'), N(3), op('='), N(4)]);
    expect(has(s, 'the top and the bottom are not divided by one number')).toBe(true);
    const t = sceneFor('EXT_G5_FP_2025_018');
    retext(t, at(t, 'y = 3'), [N(3), op('='), N(3)]);
    expect(has(t, 'an unknown is used before it is found')).toBe(true);
    const u = sceneFor('EXT_G5_FP_2025_018');
    retext(u, at(u, 'm = 9'), [NAME('m'), op('='), N(8)]);
    expect(has(u, '"m = 8" is not true')).toBe(true);
  });

  it('one number in every box: the whole numbers are added first, and the bar is what the fractions make', () => {
    const s = sceneFor('EXT_G5_FP_2022_013');
    retext(s, 0, [N(10), op('+'), N(15), op('+'), N(7), op('='), N(32)]);
    expect(has(s, 'the whole numbers are not added first')).toBe(true);
    const t = sceneFor('EXT_G5_FP_2022_013');
    const p = t.lines[2].frames[0].picture!;
    if (p.kind === 'bar') p.runs = [{ id: 'k', count: 7, ink: 'a' }, { id: 'x', count: 10, ink: 'b' }];
    if (p.kind === 'bar') p.wholes = 1;
    retext(t, 2, [F(17, 17)]);
    expect(has(t, 'the first row is not what the fractions must make')).toBe(true);
  });

  it('reads the last shapes from the given lines', () => {
    expect(parseMoreGiven(['Smallest?  11/12,  10/11,  21/22,  7/6'], [], '')).toEqual({
      shape: 'extreme', pick: 'smallest', options: [{ n: 11, d: 12 }, { n: 10, d: 11 }, { n: 21, d: 22 }, { n: 7, d: 6 }],
    });
    expect(parseMoreGiven(['3/4,  5/6,  4/5.  Greatest − smallest = ?'], [], '')).toEqual({ shape: 'spread', options: [{ n: 3, d: 4 }, { n: 5, d: 6 }, { n: 4, d: 5 }] });
    expect(parseMoreGiven(['Equivalent to 3/5. Top + bottom = 72'], [], 'What is its denominator?')).toEqual({ shape: 'partsTotal', x: { n: 3, d: 5 }, total: 72, ask: 'bottom' });
    expect(parseMoreGiven(['Equivalent to 3/5. Top + bottom = 72'], [], 'What is it?')).toBeNull();
    expect(parseMoreGiven(['12/52 = y/13 = m/39'], [], 'We want m take away y.')).toEqual({
      shape: 'chainPair', x: { n: 12, d: 52 }, slots: [{ name: 'y', d: 13 }, { name: 'm', d: 39 }], ask: { minus: ['m', 'y'] },
    });
    expect(parseMoreGiven(['12/52 = y/13 = m/39'], [], 'We want m.')).toBeNull();
    expect(parseMoreGiven(['15 7/17 + 10 □/17 + 7 □/17 + □/17 = 34'], [], '')).toEqual({
      shape: 'boxes', d: 17, total: 34, parts: [{ whole: 15, n: 7 }, { whole: 10, n: null }, { whole: 7, n: null }, { whole: 0, n: null }],
    });
    expect(parseMoreGiven(['15 7/17 + 10 □/16 = 34'], [], '')).toBeNull();
  });
});
