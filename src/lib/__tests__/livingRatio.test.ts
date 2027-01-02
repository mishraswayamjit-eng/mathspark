import { readFileSync } from 'fs';
import path from 'path';
import { describe, expect, it } from 'vitest';
import scripts from '@/data/teach/scripts.json';
import type { TeachBeat } from '@/lib/teach/types';
import * as R from '@/lib/living/build/rational';
import type { Q } from '@/lib/living/build/rational';
import { barLogic } from '@/lib/living/bar';
import { livingLessonFor } from '@/lib/living/registry';
import { livingPlan, livingSpokenLines } from '@/lib/living/beats';
import { numbersIn } from '@/lib/living/lessonParts';
import { ratioProblems } from '@/lib/living/ratio/checks';
import { ratioFromLesson, ratioFromLessonWith, ratioNodesWith, whyNotRatio } from '@/lib/living/ratio/fromLesson';
import { framesOf } from '@/lib/living/ratio/board';
import type { RatioScene, RatioTable } from '@/lib/living/ratio/types';

/**
 * The ratio table (board 'ratio'): every Grade 5 variation and percentage question with a
 * lesson, its truth rules (each broken on purpose at least once), and an answer worked out
 * here again by cross-multiplying the table's own given cells (not the recipe's unitary steps).
 */

interface BankQuestion {
  id: string;
  text?: string;
  questionText?: string;
  source?: string;
  options: Array<{ id: string; text: string }>;
  correctAnswer: string;
}

const LESSONS = scripts as unknown as Record<string, { beats: TeachBeat[] }>;
const VARIATION = 'gr5_variation';
const PERCENTAGE = 'gr5_percentage';

function bank(node: string): BankQuestion[] {
  return JSON.parse(readFileSync(path.join(process.cwd(), 'data', 'bank', 'grade5', node + '.json'), 'utf8')) as BankQuestion[];
}

function keyed(q: BankQuestion): string {
  const opt = q.options.find((o) => o.id === q.correctAnswer) ?? q.options['ABCD'.indexOf(q.correctAnswer)];
  return opt ? opt.text : '';
}

const clone = <T>(x: T): T => JSON.parse(JSON.stringify(x)) as T;

interface Served { id: string; node: string; keyed: string; scene: RatioScene; handBack: boolean; beats: TeachBeat[] }

const SERVED: Served[] = [];
const COUNTS: Record<string, Record<string, number>> = { [VARIATION]: {}, [PERCENTAGE]: {} };
for (const node of [VARIATION, PERCENTAGE]) {
  for (const q of bank(node)) {
    const l = LESSONS[q.id];
    if (!l) continue;
    const living = livingLessonFor(node, q.id, l.beats, keyed(q));
    const board = living ? living.scene.board ?? 'flow' : 'none';
    COUNTS[node][board] = (COUNTS[node][board] ?? 0) + 1;
    if (living && living.scene.board === 'ratio') {
      SERVED.push({ id: q.id, node, keyed: keyed(q), scene: living.scene as RatioScene, handBack: living.after.length > 0, beats: l.beats });
    }
  }
}

/** The exact value of a cell. */
function cell(t: RatioTable, row: string, col: string): Q | undefined {
  return t.cells.find((c) => c.row === row && c.col === col)?.value;
}

/**
 * The answer cross-multiplied from the table: the first column and the answer's column.
 * Direct: bottom/top is the same in both; inverse: top × bottom is the same; three rows:
 * answer row / (row 1 × row 2) is the same. Worked out here, not by the recipe.
 */
function crossMultiplied(scene: RatioScene): Q | null {
  const ref = /^cell:([^:]+):([^:]+):([^:]+)$/.exec(scene.answer.at);
  if (!ref) return null;
  const t = scene.tables.find((x) => x.id === ref[1]);
  if (!t) return null;
  const k = t.cols[0].id;
  const c = ref[3];
  if (c === k) return null;
  const rows = t.rows.map((r) => r.id);
  const ans = ref[2];
  if (t.kind === 'three') {
    const [r1, r2] = rows.filter((r) => r !== ans);
    const a = cell(t, ans, k); const x1 = cell(t, r1, k); const x2 = cell(t, r2, k); const y1 = cell(t, r1, c); const y2 = cell(t, r2, c);
    if (!a || !x1 || !x2 || !y1 || !y2) return null;
    return R.mul(R.div(a, R.mul(x1, x2)), R.mul(y1, y2));
  }
  const other = rows.find((r) => r !== ans) as string;
  const a = cell(t, ans, k); const b = cell(t, other, k); const d = cell(t, other, c);
  if (!a || !b || !d) return null;
  return t.kind === 'inverse' ? R.div(R.mul(a, b), d) : R.div(R.mul(a, d), b);
}

describe('ratio table: every Grade 5 variation and percentage question with a lesson', () => {
  it('serves what the design counted (bar first, then the ratio table)', () => {
    // 61 until 2 Jan 2027: the below-grade questions moved to Grade 4 or retired left (scripts/fixes/g5_below_grade.py).
    expect(COUNTS[VARIATION].bar).toBeGreaterThanOrEqual(58);
    expect(COUNTS[VARIATION].ratio).toBeGreaterThanOrEqual(32);
    expect(COUNTS[PERCENTAGE].bar).toBeGreaterThanOrEqual(149);
    // 61 until 2 Jan 2027: the below-grade questions moved to Grade 4 or retired left (scripts/fixes/g5_below_grade.py).
    expect(COUNTS[PERCENTAGE].ratio).toBeGreaterThanOrEqual(39);
  });

  for (const s of SERVED) {
    it(`${s.id}: ${s.scene.title}`, () => {
      expect(ratioProblems(s.scene)).toEqual([]);
      const value = R.toNumber(s.scene.answer.value);
      const key = numbersIn(s.keyed);
      if (!s.handBack) {
        expect(key).toHaveLength(1);
        expect(Math.abs(key[0] - value)).toBeLessThan(1e-9);
      }
      // Worked out again by cross-multiplying the table (a bridge: its second table).
      const again = crossMultiplied(s.scene);
      expect(again, 'the table can be cross-multiplied').not.toBeNull();
      if (again) expect(R.eq(again, s.scene.answer.value)).toBe(true);
      // The words a child hears.
      const plan = livingPlan({ scene: s.scene, intro: [], story: [], after: [], solvedOps: [] });
      for (const line of livingSpokenLines(plan)) expect(line).not.toMatch(/\b(wrong|incorrect|failed|fail|error)\b/i);
    });
  }

  it('hands back only to a lesson that carries on, and writes the value it reached', () => {
    for (const s of SERVED.filter((x) => x.handBack)) {
      const living = ratioFromLesson(s.id, s.beats, s.keyed, s.node);
      expect(living?.after.length ?? 0).toBeGreaterThan(0);
      const written = s.beats.flatMap((b) => (b.board ?? []).flatMap((op) => (op.op === 'write' ? numbersIn(op.text) : [])));
      expect(written.some((n) => Math.abs(n - R.toNumber(s.scene.answer.value)) < 1e-9), s.id).toBe(true);
    }
  });

  it('total cost: the price of many is the count times the price, read from the question itself', () => {
    const rows = bank(PERCENTAGE);
    let checked = 0;
    for (const s of SERVED.filter((x) => x.node === PERCENTAGE)) {
      const q = rows.find((r) => r.id === s.id);
      const text = q?.text ?? q?.questionText ?? '';
      const m = /(\d+)\s+[A-Za-z ]+?\s+at\s+(?:Rs\.?|₹)\s?(\d+(?:\.\d+)?)\s+each/i.exec(text);
      if (!m) continue;
      checked++;
      const total = R.mul(R.parseDecimal(m[1]), R.parseDecimal(m[2]));
      const money = s.scene.tables[0].cells.map((c) => c.value);
      expect(money.some((v) => R.eq(v, total)), s.id).toBe(true);
    }
    // 50 until 2 Jan 2027: the below-grade questions moved to Grade 4 or retired left (scripts/fixes/g5_below_grade.py).
    expect(checked).toBeGreaterThanOrEqual(39);
  });
});

describe('ratio table: shapes and refusals', () => {
  const shapes: Array<[string, string]> = [
    ['EXT_G5_FP_2017_031', 'a dozen pencils (unit chip)'],
    ['EXT_G5_FP_2016_034', 'price of many'],
    ['EXT_G5_WS_B3_021', 'half a minute'],
    ['AIGEN_grade5_c8f3a7cb-530e-4e77-9630-f3e546143d59', 'a known share'],
    ['AIGEN_grade5_29c81b6d-a4f6-47b3-930f-76d2073ba15e', 'a bridge'],
    ['EXT_G5_FP_2017_008', 'inverse'],
    ['EXT_G5_FP_2019_009', 'three rows'],
    ['BOOST_EXT_G5_WS_B2_006_05', 'total cost'],
  ];
  for (const [id, name] of shapes) {
    it(`${id} (${name}) is served`, () => {
      expect(SERVED.some((s) => s.id === id)).toBe(true);
    });
  }

  it('the inverse table says "1 man alone", never man-hours', () => {
    const s = SERVED.find((x) => x.id === 'EXT_G5_FP_2017_008') as Served;
    expect(s.scene.tables[0].kind).toBe('inverse');
    const words = JSON.stringify(s.scene);
    expect(words).not.toMatch(/man-hours|man hours/i);
  });

  it('refuses taxi fares, overtime, changing ratios and "None of these"', () => {
    const refused = ['EXT_G5_FP_2021_038', 'EXT_G5_FP_2016_007', 'EXT_G5_WS_B3_038', 'G5A_VARIATION_001', 'G5A_VARIATION_002', 'G5A_VARIATION_003'];
    for (const id of refused) {
      const q = bank(VARIATION).find((r) => r.id === id);
      const l = LESSONS[id];
      if (!q || !l) continue;
      expect(ratioFromLesson(id, l.beats, keyed(q), VARIATION), id).toBeNull();
      expect(whyNotRatio(id, l.beats, keyed(q), VARIATION)).not.toBeNull();
    }
    const s = SERVED.find((x) => x.id === 'EXT_G5_FP_2017_031') as Served;
    expect(ratioFromLesson(s.id, s.beats, 'None of these', VARIATION)).toBeNull();
  });

  it('switch: with SERVE_TOTAL_COST off, the percentage chapter is left alone', () => {
    const off = ratioFromLessonWith({ serveTotalCost: false });
    expect(ratioNodesWith({ serveTotalCost: false }).has(PERCENTAGE)).toBe(false);
    expect(ratioNodesWith({ serveTotalCost: true }).has(PERCENTAGE)).toBe(true);
    let on = 0;
    for (const s of SERVED.filter((x) => x.node === PERCENTAGE)) {
      expect(off(s.id, s.beats, s.keyed, PERCENTAGE)).toBeNull();
      on++;
    }
    // 61 until 2 Jan 2027: the below-grade questions moved to Grade 4 or retired left (scripts/fixes/g5_below_grade.py).
    expect(on).toBeGreaterThanOrEqual(39);
    for (const s of SERVED.filter((x) => x.node === VARIATION)) expect(off(s.id, s.beats, s.keyed, VARIATION)).not.toBeNull();
  });

  it('the bar board keeps every question it serves', () => {
    for (const node of [VARIATION, PERCENTAGE]) {
      for (const q of bank(node)) {
        const l = LESSONS[q.id];
        if (!l) continue;
        const bar = barLogic.fromLesson(q.id, l.beats, keyed(q), node);
        if (!bar || barLogic.problems(bar.scene).length > 0) continue;
        expect(livingLessonFor(node, q.id, l.beats, keyed(q))?.scene.board, q.id).toBe('bar');
      }
    }
  });
});

describe('ratio table: every truth rule catches a broken scene', () => {
  const get = (id: string) => clone((SERVED.find((s) => s.id === id) as Served).scene);
  const DIRECT = 'EXT_G5_FP_2017_031';
  const INVERSE = 'EXT_G5_FP_2017_008';
  const THREE = 'EXT_G5_FP_2019_009';
  const BRIDGE = 'AIGEN_grade5_29c81b6d-a4f6-47b3-930f-76d2073ba15e';
  const broken = (s: RatioScene) => expect(ratioProblems(s).length).toBeGreaterThan(0);

  it('rule 1: a table with one row', () => {
    const s = get(DIRECT);
    s.tables[0].rows = s.tables[0].rows.slice(0, 1);
    broken(s);
  });
  it('rule 2: a count row holding a fraction', () => {
    const s = get('EXT_G5_FP_2016_034');
    const t = s.tables[0];
    const countRow = t.rows.find((r) => r.count) as RatioTable['rows'][number];
    const c = t.cells.find((x) => x.row === countRow.id && x.col === t.cols[t.cols.length - 1].id) as RatioTable['cells'][number];
    c.value = R.add(c.value, R.q(1, 2));
    broken(s);
  });
  it('rule 3: a direct column with a different rate (a changed cell)', () => {
    const s = get(DIRECT);
    const c = s.tables[0].cells[s.tables[0].cells.length - 1];
    c.value = R.add(c.value, R.ONE);
    broken(s);
  });
  it('rule 4: an inverse column with a different product', () => {
    const s = get(INVERSE);
    const c = s.tables[0].cells[s.tables[0].cells.length - 1];
    c.value = R.mul(c.value, R.q(2));
    broken(s);
  });
  it('rule 5: a three-row column where two inputs change', () => {
    const s = get(THREE);
    const t = s.tables[0];
    const c = t.cells.find((x) => x.col === t.cols[1].id && x.row === t.rows[0].id) as RatioTable['cells'][number];
    c.value = R.add(c.value, R.ONE);
    broken(s);
  });
  it('rule 6: an arrow with the wrong factor', () => {
    const s = get(DIRECT);
    s.tables[0].arrows[0].factor = R.add(s.tables[0].arrows[0].factor, R.ONE);
    broken(s);
  });
  it('rule 7: an inverse arrow whose twin has the same sign', () => {
    const s = get(INVERSE);
    const a = s.tables[0].arrows;
    const twin = a.find((x) => x.id === a[0].twin) as RatioTable['arrows'][number];
    twin.op = a[0].op;
    broken(s);
  });
  it('rule 8: a unit chip with the wrong fact', () => {
    const s = get(DIRECT);
    const f = framesOf(s).find((x) => x.chip) as NonNullable<ReturnType<typeof framesOf>[number]>;
    expect(f).toBeDefined();
    f.chip!.value = R.add(f.chip!.value, R.ONE);
    broken(s);
  });
  it('rule 9: a working note that does not become its cell', () => {
    const s = get(DIRECT);
    const f = framesOf(s).find((x) => x.note && /\d/.test(x.note.text)) as ReturnType<typeof framesOf>[number];
    f.note!.text = f.note!.text.replace(/\d+/, (d) => String(Number(d) + 1));
    broken(s);
  });
  it('rule 10: a ledger line that is not true', () => {
    const s = get(DIRECT);
    const f = framesOf(s).find((x) => x.ledger) as ReturnType<typeof framesOf>[number];
    f.ledger = f.ledger!.replace(/= ([\d.]+)$/, (_, v) => `= ${Number(v) + 1}`);
    broken(s);
  });
  it('rule 11: a number written before any working that is not a given', () => {
    const s = get(DIRECT);
    s.givens = s.givens.filter((g) => g !== 18);
    broken(s);
  });
  it('rule 12: a bridge whose carried cell differs from its source', () => {
    const s = get(BRIDGE);
    const f = framesOf(s).find((x) => x.carry) as ReturnType<typeof framesOf>[number];
    expect(f).toBeDefined();
    const target = s.tables[1].cells.find((c) => `cell:${s.tables[1].id}:${c.row}:${c.col}` === f.carry!.to);
    if (target) target.value = R.add(target.value, R.ONE);
    else f.carry!.from = f.carry!.to;
    broken(s);
  });
  it('rule 13: a ring on the wrong cell', () => {
    const s = get(DIRECT);
    s.answer.value = R.add(s.answer.value, R.ONE);
    broken(s);
  });
  it('rule 14: a check badge with a different rate', () => {
    const s = get(DIRECT);
    const f = framesOf(s).find((x) => x.badges && x.badges.length) as ReturnType<typeof framesOf>[number];
    expect(f).toBeDefined();
    f.badges![0].value = R.add(f.badges![0].value, R.ONE);
    broken(s);
  });
  it('rule 15: a number said that is not on the board, and a forbidden word', () => {
    const s = get(DIRECT);
    framesOf(s)[0].say += ' That makes 987.';
    broken(s);
    const t = get(DIRECT);
    framesOf(t)[0].say += ' That was wrong.';
    broken(t);
  });
  it('rule 16: three turns, a right choice that is not the result, and a one-sided choice that does not break the table', () => {
    const s = get(DIRECT);
    const fs = framesOf(s);
    const ask = fs.find((x) => x.ask)!.ask!;
    for (const f of fs.filter((x) => !x.ask).slice(0, 3)) f.ask = clone(ask);
    broken(s);
    const t = get(DIRECT);
    const a = framesOf(t).find((x) => x.ask)!.ask!;
    a.answer = (a.answer + 1) % a.choices.length;
    broken(t);
    const u = get(DIRECT);
    const b = framesOf(u).find((x) => x.ask && x.ask.lopsided)?.ask;
    if (b?.lopsided) {
      const k = Number(Object.keys(b.lopsided)[0]);
      const truth = u.tables[0].cells.find((c) => `cell:${u.tables[0].id}:${c.row}:${c.col}` === b.lopsided![k].cell);
      if (truth) { b.lopsided[k].value = truth.value; broken(u); }
    }
  });
  it('rule 17: a number too wide for its cell on a phone', () => {
    const s = get(DIRECT);
    const c = s.tables[0].cells[s.tables[0].cells.length - 1];
    c.value = R.q(123456789012);
    broken(s);
  });
});
