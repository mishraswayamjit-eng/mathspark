import { readFileSync } from 'fs';
import path from 'path';
import { describe, expect, it } from 'vitest';
import scripts from '@/data/teach/scripts.json';
import type { TeachBeat } from '@/lib/teach/types';
import { BOARDS, livingLessonFor, type BoardLogic } from '@/lib/living/registry';
import { LEDGER_NODES, ledgerFromLesson, ledgerProblems, whyNotLedger, type LedgerScene } from '@/lib/living/ledger';
import { keyedValue, percentText, readLine } from '@/lib/living/ledger/money';
import { DROP_CLEAR, layoutFor, PHONE, SIZES } from '@/lib/living/ledger/layout';
import { chipsDrawn, everyCursor, layoutState, ledgerStateAt } from '@/lib/living/ledger/board';
import { drawingProblems } from '@/lib/living/ledger/checks';
import { money } from '@/lib/living/ledger/money';
import { livingPlan, livingSpokenLines } from '@/lib/living/beats';
import { cursorsOf } from '@/lib/living/scene';
import type { LivingLesson } from '@/lib/living/lessonParts';
import * as R from '@/lib/living/build/rational';

interface BankQuestion {
  id: string;
  source?: string;
  options: Array<{ id: string; text: string }>;
  correctAnswer: string;
}

const LESSONS = scripts as unknown as Record<string, { beats: TeachBeat[] }>;

function bank(node: string): BankQuestion[] {
  return JSON.parse(readFileSync(path.join(process.cwd(), 'data', 'bank', 'grade5', `${node}.json`), 'utf8')) as BankQuestion[];
}

function correctText(q: BankQuestion): string {
  const opt = q.options.find((o) => o.id === q.correctAnswer) ?? q.options['ABCD'.indexOf(q.correctAnswer)];
  return opt ? opt.text : '';
}

const NODES = ['gr5_profitloss', 'gr5_percentage'];
const ALL = NODES.flatMap((node) => bank(node).map((q) => ({ node, q, beats: LESSONS[q.id]?.beats, keyed: correctText(q) })));
const find = (id: string) => {
  const x = ALL.find((a) => a.q.id === id);
  if (!x || !x.beats) throw new Error(`no lesson for ${id}`);
  return x as { node: string; q: BankQuestion; beats: TeachBeat[]; keyed: string };
};
const lessonOf = (id: string): LivingLesson<LedgerScene> | null => {
  const x = find(id);
  return ledgerFromLesson(id, x.beats, x.keyed, x.node);
};
const sceneOf = (id: string): LedgerScene => {
  const l = lessonOf(id);
  if (!l) throw new Error(`${id} not served: ${whyNotLedger(id, find(id).beats, find(id).keyed, find(id).node)}`);
  return l.scene;
};
const clone = <T,>(x: T): T => JSON.parse(JSON.stringify(x)) as T;

// ── Independent re-computation (written apart from the generator) ─────────────
// Plain floating-point arithmetic and a regex reader, nothing from src/lib/living/ledger.

/** The one amount a keyed answer gives, in plain numbers: "₹1,450 profit" → 1450, "33⅓%" → 33.333…. */
function keyNumber(text: string): number | null {
  const t = text.replace(/₹|Rs\.?/g, '').replace(/,/g, '');
  const m = t.match(/\d+(?:\.\d+)?[⅓⅔½¼¾]?/g);
  if (!m || m.length !== 1) return null;
  const frac: Record<string, number> = { '⅓': 1 / 3, '⅔': 2 / 3, '½': 0.5, '¼': 0.25, '¾': 0.75 };
  const last = m[0].slice(-1);
  return frac[last] !== undefined ? Number(m[0].slice(0, -1)) + frac[last] : Number(m[0]);
}

/** "a op b = c" lines the lesson writes, as plain numbers. */
function lessonSums(beats: TeachBeat[]): Array<{ a: number; op: string; b: number; c: number }> {
  const out: Array<{ a: number; op: string; b: number; c: number }> = [];
  for (const b of beats) for (const op of b.board ?? []) {
    if (op.op !== 'write') continue;
    const m = op.text.replace(/,/g, '').replace(/₹|Rs\.?/g, '').match(/^\s*(\d+(?:\.\d+)?)\s*([+−\-×÷])\s*(\d+(?:\.\d+)?)\s*=\s*(\d+(?:\.\d+)?)\s*$/);
    if (m) out.push({ a: Number(m[1]), op: m[2] === '-' ? '−' : m[2], b: Number(m[3]), c: Number(m[4]) });
  }
  return out;
}

const near = (a: number, b: number) => Math.abs(a - b) < 1e-9 * Math.max(1, Math.abs(a), Math.abs(b));

function independentCheck(id: string, beats: TeachBeat[], keyed: string, l: LivingLesson<LedgerScene>) {
  const s = l.scene;
  const total = (side: string) => {
    const b = s.bars.find((x) => x.side === side);
    if (!b) throw new Error('no bar');
    return b.items.length ? b.items.reduce((acc, it) => acc + it.value.n / it.value.d, 0) : b.total.n / b.total.d;
  };
  const out = total('out');
  const inn = total('in');
  const gap = Math.abs(out - inn);
  // The lesson itself writes the gap (or the unknown total) from the two totals.
  const sums = lessonSums(beats);
  const writesGap = sums.some((x) => x.op === '−' && ((near(x.a, inn) && near(x.b, out)) || (near(x.a, out) && near(x.b, inn))) && near(x.c, gap));
  const writesTotal = sums.some((x) => (x.op === '+' || x.op === '−') && near(x.b, gap) && (near(x.c, out) || near(x.c, inn)));
  expect(writesGap || writesTotal, `${id}: the lesson writes the gap or the unknown total`).toBe(true);
  // Profit when more came in, loss when more went out.
  if (s.gap.kind === 'profit') expect(inn > out, id).toBe(true);
  else expect(out > inn, id).toBe(true);
  // The answer.
  const key = keyNumber(keyed);
  let ours: number;
  if (s.answer.kind === 'percent') ours = (gap / out) * 100;
  else if (s.answer.kind === 'card') ours = gap * (s.perItem?.n ?? NaN);
  else if (s.answer.kind === 'total') ours = s.gap.kind === 'profit' ? (s.answer.bar === 'in' ? out + gap : inn - gap) : s.answer.bar === 'out' ? inn + gap : out - gap;
  else ours = gap;
  if (l.after.length === 0) expect(key !== null && near(key, ours), `${id}: ${ours} against the key ${keyed}`).toBe(true);
  else expect(sums.some((x) => near(x.c, ours)), `${id}: the lesson writes ${ours} before carrying on`).toBe(true);
}

// ── Every question of both chapters ─────────────────────────────────────────

const served: Record<string, string[]> = { gr5_profitloss: [], gr5_percentage: [] };

describe('every profit-and-loss and percentage question with its lesson', () => {
  for (const { node, q, beats, keyed } of ALL) {
    if (!beats) continue;
    const l = ledgerFromLesson(q.id, beats, keyed, node);
    if (!l) continue;
    served[node].push(q.id);
    it(`${q.id}`, () => {
      expect(ledgerProblems(l.scene)).toEqual([]);
      expect(l.intro).toEqual(beats.slice(0, l.intro.length));
      if (l.after.length === 0) {
        // The scene rings the keyed answer.
        const key = keyedValue(keyed);
        expect(key && R.eq(key.value, l.scene.answer.value)).toBe(true);
        if (l.scene.answer.kind === 'percent') expect(keyed.replace(/\s/g, '')).toContain(percentText(l.scene.answer.value));
      } else {
        // Hand-back: the lesson's own ending, from the beat after the money line.
        expect(l.after).toEqual(beats.slice(beats.length - l.after.length));
        expect(l.scene.lines.flatMap((st) => st.frames).some((f) => f.ring)).toBe(false);
      }
      independentCheck(q.id, beats, keyed, l);
      const plan = livingPlan(l);
      expect(plan.parts.filter((p) => p === 'scene').length).toBe(cursorsOf(l.scene).length);
      for (const line of livingSpokenLines(plan)) expect(line).not.toMatch(/\b(wrong|incorrect|failed|error)\b/i);
      // The registry agrees: this question is drawn on the ledger.
      expect(livingLessonFor(node, q.id, beats, keyed)?.scene.board).toBe('ledger');
    });
  }
  it('serves only the two chapters', () => {
    expect(Array.from(LEDGER_NODES).sort()).toEqual(NODES.slice().sort());
    const x = find('G5A_PROFITLOSS_001');
    expect(ledgerFromLesson(x.q.id, x.beats, x.keyed, 'gr5_interest')).toBeNull();
  });
});

// ── Hand-picked cases, one per shape ────────────────────────────────────────

describe('shapes', () => {
  it('profit from two prices (G5A_PROFITLOSS_001)', () => {
    const s = sceneOf('G5A_PROFITLOSS_001');
    expect(s.bars.map((b) => b.name)).toEqual(['Cost price', 'Selling price']);
    expect(s.gap.kind).toBe('profit');
    expect(s.answer).toMatchObject({ kind: 'gap', text: '₹15' });
    const note = s.lines[0].frames[0].note;
    expect(note).toBe('Profit = selling price − cost price');
  });
  it('selling price from a loss (G5A_PROFITLOSS_004): the selling bar is the unknown', () => {
    const s = sceneOf('G5A_PROFITLOSS_004');
    expect(s.bars[1].items).toEqual([]);
    expect(s.answer).toMatchObject({ kind: 'total', bar: 'in', text: '₹420' });
    expect(s.gap).toMatchObject({ kind: 'loss', long: 'out' });
  });
  it('cost price from a loss (G5A_PROFITLOSS_006): checked the other way round', () => {
    const s = sceneOf('G5A_PROFITLOSS_006');
    expect(s.answer).toMatchObject({ kind: 'total', bar: 'out', text: '₹180' });
    const check = s.book.find((e) => e.kind === 'check');
    expect(check?.text).toBe('180 − 150 = 30');
  });
  it('a stall with a sold count (AIGEN 5887181f)', () => {
    const s = sceneOf('AIGEN_grade5_5887181f-13ce-4930-b289-b05daac11269');
    expect(s.bars.map((b) => b.name)).toEqual(['Spent', 'Earned']);
    expect(s.bars[0].items.map((i) => [R.toNumber(i.value), i.label ?? ''])).toEqual([[600, 'diyas'], [250, 'paint']]);
    expect(s.bars[0].items[0].count).toEqual({ n: 200, each: R.q(3) });
    // "180 diyas" (all that were sold) is the count of no one part: it stays a line in the book.
    // "60 diyas" is the count of the ₹600 part (60 × 10 = 600) and sits over it.
    expect(s.chips.map((c) => c.text)).toEqual(['60 diyas']);
    const sixty = s.bars[1].items.find((i) => i.id === s.chips[0].item);
    expect(sixty && [R.toNumber(sixty.value), sixty.count?.n]).toEqual([600, 60]);
    expect(s.book.find((e) => e.kind === 'count' && e.text.endsWith('= 180'))).toBeTruthy();
    expect(s.answer.text).toBe('₹710');
    expect(s.book.find((e) => e.kind === 'check')?.text).toBe('850 + 710 = 1,560');
  });
  it('small costs merged into one part, but every part must carry its value (AIGEN 25704843, a62bebf7: no longer served)', () => {
    // Both have a thin "extras" part on the Spent bar and a thin last part on the Earned bar
    // inside the gap: on a phone the two values need a row each under the bars, which leaves
    // no room for the book. Since 31 Dec 2026 a part may not be drawn without its value, so
    // these two are not served (the ordinary lesson plays).
    for (const id of ['AIGEN_grade5_25704843-c4e8-4316-aaf9-96a65deb53e6', 'AIGEN_grade5_a62bebf7-5b39-45ce-80e9-97533b52cf2a']) {
      expect(lessonOf(id)).toBeNull();
      expect(whyNotLedger(id, find(id).beats, find(id).keyed, find(id).node)).toMatch(/no room for book lines at 340×288/);
    }
  });
  it('a price worked out first goes in the book (AIGEN 17b56841, moved from the bar board)', () => {
    const s = sceneOf('AIGEN_grade5_17b56841-d99f-4f0f-881c-6509ce2c5178');
    expect(s.book.filter((e) => e.kind === 'note').map((e) => e.text)).toEqual(['20% of 10 = 2', '10 − 2 = 8']);
    expect(s.bars[1].items.map((i) => i.count?.n)).toEqual([15, 125]);
  });
  it('one item times a count (AIGEN a7e98512)', () => {
    const s = sceneOf('AIGEN_grade5_a7e98512-d056-4594-b61d-175eac6373cd');
    expect(s.perItem).toEqual({ n: 25, margin: R.q(4), total: R.q(100) });
    expect(s.card).toBe('4 × 25 = 100');
    expect(s.answer).toMatchObject({ kind: 'card', text: '₹100' });
  });
  it('per cent by cutting the cost into parts (EXT_G5_FP_2021_002)', () => {
    const s = sceneOf('EXT_G5_FP_2021_002');
    expect(s.percent).toMatchObject({ route: 'fraction', base: 'out', k: 4, m: 1 });
    expect(s.chips.map((c) => c.text)).toEqual(['200 groups', '500 groups']);
    expect(s.answer.text).toBe('25%');
  });
  it('a thirds per cent, matched exactly (AIGEN 0b7c7609)', () => {
    const s = sceneOf('AIGEN_grade5_0b7c7609-4d5f-4e77-8737-0ce08ee5129f');
    expect(s.percent).toMatchObject({ route: 'fraction', k: 3, m: 1 });
    expect(s.answer.value).toEqual(R.q(100, 3));
    expect(s.answer.text).toBe('33⅓%');
  });
  it('per cent through 1% (EXT_G5_FP_2022_011)', () => {
    const s = sceneOf('EXT_G5_FP_2022_011');
    expect(s.percent).toMatchObject({ route: 'onePercent', card: R.q(4), value: R.q(19) });
    expect(s.card).toBe('1% of ₹400 = ₹4');
  });
  it('a discount per cent (EXT_G5_FP_2016_032, percentage)', () => {
    const s = sceneOf('EXT_G5_FP_2016_032');
    expect(s.bars.map((b) => b.name)).toEqual(['Marked price', 'Sale price']);
    expect(s.gap.kind).toBe('discount');
    expect(s.answer.text).toBe('7%');
  });
  it('many deals in two columns (EXT_G5_FP_2020_012)', () => {
    const s = sceneOf('EXT_G5_FP_2020_012');
    expect(s.bars.map((b) => b.items.map((i) => R.toNumber(i.value)))).toEqual([[100, 300], [200, 400]]);
    expect(s.answer.text).toBe('₹200');
  });
  it('hands back to the lesson after the profit (AIGEN 6e6134ea)', () => {
    const l = lessonOf('AIGEN_grade5_6e6134ea-e247-49e9-8b73-db97bef7537b');
    expect(l?.after.length).toBeGreaterThan(0);
    expect(l?.scene.answer.text).toBe('₹140');
  });
});

// ── Refusals, by id ─────────────────────────────────────────────────────────

describe('refuses what it cannot draw truthfully', () => {
  const cases: Array<[string, RegExp]> = [
    ['EXT_G5_FP_2023_023', /keyed answer is not one number/],
    ['G5A_PROFITLOSS_007', /keyed answer is not one number/],
    ['G5A_PROFITLOSS_010', /not a line the ledger reads/],
    ['EXT_G5_FP_2025_006', /not a given or an earlier result/],
    ['AIGEN_grade5_249c24ef-b035-4a68-8e26-270b2824e6a6', /no line finds a profit/],
    ['AIGEN_grade5_0937e6f4-93a6-47f5-bc0b-2e01667f95e8', /cannot tell money from counts|not a given/],
    ['AIGEN_grade5_d6513269-c473-4b1b-9971-db049a135cf4', /not a given or an earlier result/],
    ['EXT_G5_FP_2024_024', /not a given or an earlier result/],
    ['AIGEN_grade5_83b1192f-f4f5-4499-b83b-53e048bd7938', /not a given or an earlier result/],
    ['EXT_G5_FP_2016_021', /no line finds a profit/],
    ['AIGEN_grade5_9041aab7-faaa-479e-aadd-c15dbaa7f6f6', /only draw the two given prices/],
    ['EXT_G5_FP_2017_003', /not a given or an earlier result/],
    ['EXT_G5_FP_2019_002', /not a line the ledger reads/],
    ['EXT_G5_FP_2022_031', /not in the story/],
    ['EXT_G5_FP_2017_012', /does not say profit, loss or discount/],
  ];
  for (const [id, why] of cases) {
    it(id, () => {
      const x = find(id);
      expect(ledgerFromLesson(id, x.beats, x.keyed, x.node)).toBeNull();
      expect(whyNotLedger(id, x.beats, x.keyed, x.node)).toMatch(why);
    });
  }
  it('in percentage, only a discount', () => {
    const x = find('EXT_G5_FP_2022_011');
    expect(whyNotLedger(x.q.id, x.beats, x.keyed, 'gr5_percentage')).toMatch(/discount only/);
  });
});

// ── Truth rules: each catches a broken scene ────────────────────────────────

describe('truth rules (mutation tests)', () => {
  const stall = () => clone(sceneOf('AIGEN_grade5_5887181f-13ce-4930-b289-b05daac11269'));
  const pct = () => clone(sceneOf('EXT_G5_FP_2021_002'));
  const one = () => clone(sceneOf('EXT_G5_FP_2022_011'));
  const disc = () => clone(sceneOf('EXT_G5_FP_2016_032'));
  const probs = (s: LedgerScene) => ledgerProblems(s).join('\n');

  it('the real scenes pass', () => {
    for (const s of [stall(), pct(), one(), disc()]) expect(ledgerProblems(s)).toEqual([]);
  });
  it('1. money in whole paise', () => {
    const s = stall();
    s.bars[0].items[1].value = R.q(250, 3);
    expect(probs(s)).toMatch(/whole paise/);
  });
  it('2. totals are the sum of their parts', () => {
    const s = stall();
    s.bars[0].total = R.q(851);
    expect(probs(s)).toMatch(/do not add up/);
  });
  it('3. count × price', () => {
    const s = stall();
    s.bars[0].items[0].count = { n: 201, each: R.q(3) };
    expect(probs(s)).toMatch(/count × price/);
  });
  it('4, 5. one scale, no part under 6px on a phone', () => {
    const s = stall();
    s.bars[0].items[0].value = R.q(849);
    s.bars[0].items[0].count = undefined;
    s.bars[0].items[1].value = R.q(1);
    expect(probs(s)).toMatch(/under 6px/);
  });
  it('6. the drop line needs a shorter and a longer bar', () => {
    const s = stall();
    s.gap.short = s.gap.long;
    expect(probs(s)).toMatch(/shorter and a longer/);
  });
  it('7. the gap is the difference, and a profit means more came in', () => {
    const a = stall();
    a.gap.value = R.q(700);
    expect(probs(a)).toMatch(/difference of the two totals/);
    const b = stall();
    b.gap.kind = 'loss';
    expect(probs(b)).toMatch(/a loss, but the money out is not longer/);
  });
  it('8. a discount is drawn on the marked price', () => {
    const s = disc();
    s.bars[0].role = 'cost';
    expect(probs(s)).toMatch(/drawn on the marked price/);
  });
  it('9. a per cent names its base, and says it', () => {
    const a = pct();
    if (a.percent) a.percent.base = 'in';
    expect(probs(a)).toMatch(/out of the cost price|not the gap over its base/);
    const b = pct();
    for (const st of b.lines) for (const f of st.frames) if (f.ring) f.say = 'So it is 25 per cent.';
    expect(probs(b)).toMatch(/said without its base/);
  });
  it('10. fraction route: at most 12 parts, and m/k is the gap over the base', () => {
    const a = pct();
    if (a.percent?.route === 'fraction') a.percent.k = 13;
    expect(probs(a)).toMatch(/at most 12/);
    const b = pct();
    if (b.percent?.route === 'fraction') b.percent.m = 2;
    expect(probs(b)).toMatch(/parts covered/);
  });
  it('11. 1% route: the card is the base ÷ 100', () => {
    const s = one();
    if (s.percent?.route === 'onePercent') s.percent.card = R.q(5);
    expect(probs(s)).toMatch(/base ÷ 100/);
  });
  it('11a. chain route: every link is the gap over the base, ending out of 100', () => {
    const s = pct();
    s.percent = { route: 'chain', base: 'out', chain: [[100, 400], [1, 4], [26, 100]], value: R.q(25) };
    expect(probs(s)).toMatch(/26\/100 is not the gap over the base/);
    const t = pct();
    t.percent = { route: 'chain', base: 'out', chain: [[100, 400], [1, 4]], value: R.q(25) };
    expect(probs(t)).toMatch(/does not end out of 100/);
  });
  it('12. a chip is a given or a written line', () => {
    const a = stall();
    a.chips[0].n = 181;
    a.chips[0].text = '181 diyas';
    expect(probs(a)).toMatch(/does not match its line/);
    const b = stall();
    b.chips.push({ id: 'cx', bar: 'in', item: b.bars[1].items[1].id, n: 77, text: '77 sold' });
    expect(probs(b)).toMatch(/not a given or a written line/);
  });
  it('13. every number said is a given or on the board', () => {
    const s = stall();
    s.lines[0].frames[1].say = 'That is 999 rupees.';
    expect(probs(s)).toMatch(/says 999/);
  });
  it('14. the check is last, ticked, and spent + profit = earned', () => {
    const a = stall();
    const last = a.lines[a.lines.length - 1];
    last.frames[last.frames.length - 1].tick = undefined;
    expect(probs(a)).toMatch(/not ticked/);
    const b = stall();
    b.lines.reverse();
    expect(probs(b)).toMatch(/check stage is not last|check stage before the end/);
    const c = stall();
    const e = c.book.find((x) => x.kind === 'check');
    if (e) e.text = '850 + 700 = 1,550';
    expect(probs(c)).toMatch(/does not say spent \+ profit = earned/);
  });
  it('15. the ringed value is what the scene works out', () => {
    const s = stall();
    s.answer.value = R.q(711);
    expect(probs(s)).toMatch(/ringed gap is not the gap/);
  });
  it('16. everything fits at phone, tablet and laptop sizes', () => {
    const s = stall();
    s.bars[1].name = 'Everything that came in at the market';
    expect(probs(s)).toMatch(/do not fit/);
  });
  it('17. no word a child never hears', () => {
    const s = stall();
    s.lines[0].frames[0].say = 'That would be wrong.';
    expect(probs(s)).toMatch(/never hear/);
  });
  it('every book line with "=" is true', () => {
    const s = stall();
    s.book[0].text = '200 × 3 = 601';
    expect(probs(s)).toMatch(/is not true/);
  });
  it('18. a chip is the count of the part it sits over', () => {
    // Pointed at the other Earned part (120 × 8 = 960): not its count.
    const a = stall();
    a.chips[0].item = a.bars[1].items[0].id;
    expect(probs(a)).toMatch(/60 diyas is not the count of the part it sits over/);
    // Pointed at no part.
    const b = stall();
    b.chips[0].item = 'nothing';
    expect(probs(b)).toMatch(/counts no part of its bar/);
    // The part's count says 60, but its own line does not use 60.
    const c = stall();
    const line = c.book.find((e) => e.item === c.chips[0].item);
    if (line) line.text = '50 × 12 = 600';
    expect(probs(c)).toMatch(/not the count of the part it sits over/);
  });
});

// ── 18, 19: what the picture says (the diyas question, 31 Dec 2026) ──────────

describe('truth rules: every part carries its value, every chip sits over its part', () => {
  const DIYAS = 'AIGEN_grade5_476ac6ba-4ad0-44ee-8aef-8f33382e2ac3';
  const at = (s: LedgerScene, size: { w: number; h: number }, k = -1) => {
    const all = everyCursor(s);
    const st = ledgerStateAt(s, all[k < 0 ? all.length + k : k]);
    return { st, lay: layoutFor(s, size.w, size.h, layoutState(s, st)) };
  };

  it('the diyas: "50 diyas" is never drawn beside the ₹1,800 part, and the ₹450 part shows ₹450', () => {
    const s = sceneOf(DIYAS);
    const c = s.chips.find((x) => x.text === '50 diyas');
    // 50 is the count of the ₹450 part (50 × 9 = 450), not of the ₹1,800 part (150 × 12).
    const part = s.bars[1].items.find((i) => i.id === c?.item);
    expect(part && [R.toNumber(part.value), part.count?.n]).toEqual([450, 50]);
    for (const size of SIZES) for (const cur of everyCursor(s)) {
      const st = ledgerStateAt(s, cur);
      const lay = layoutFor(s, size.w, size.h, layoutState(s, st));
      const row = lay.bars.find((r) => r.bar === 'in');
      if (!row) throw new Error('no Earned row');
      const big = row.pieces.find((p) => p.item === s.bars[1].items[0].id);
      for (const g of chipsDrawn(st, row)) {
        const mid = g.x + g.w / 2;
        expect(big && mid >= big.x && mid <= big.x + big.w, `${size.w}: a chip over the ₹1,800 part`).toBe(false);
      }
      if (st.added.has(s.bars[1].items[1].id)) {
        const small = row.pieces.find((p) => p.item === s.bars[1].items[1].id);
        expect(['₹450', '450']).toContain(small?.text);
      }
    }
  });

  it('every served scene: every part in a bar is labelled with its own value at every move and size', () => {
    for (const node of NODES) for (const id of served[node]) {
      const s = sceneOf(id);
      for (const size of SIZES) for (const cur of everyCursor(s)) {
        const st = ledgerStateAt(s, cur);
        const lay = layoutFor(s, size.w, size.h, layoutState(s, st));
        expect(drawingProblems(s, st, lay), `${id} at ${size.w}×${size.h}`).toEqual([]);
        for (const b of s.bars) for (const it of b.items) {
          if (!st.added.has(it.id)) continue;
          const pc = lay.bars.find((r) => r.bar === b.id)?.pieces.find((p) => p.item === it.id);
          const m = money(it.value) as string;
          expect(pc && (pc.text === m || pc.text === m.replace('₹', '') || pc.text.endsWith(` ${m}`)), `${id} ${it.id}`).toBe(true);
        }
      }
    }
  });

  it('a chip drawn by the bar\'s name over a part it does not count is caught (the old picture)', () => {
    const s = sceneOf(DIYAS);
    const { st, lay } = at(s, PHONE);
    const row = lay.bars.find((r) => r.bar === 'in');
    if (!row) throw new Error('no Earned row');
    // Where the old board drew it: right after the name "Earned", over the ₹1,800 part.
    row.chips = [{ chip: s.chips[0].id, item: s.chips[0].item, x: 75, w: 102 }];
    expect(drawingProblems(s, st, lay).join('\n')).toMatch(/50 diyas does not sit over the part it counts/);
  });

  it('a part with no value, or the wrong value, is caught', () => {
    const s = sceneOf(DIYAS);
    const a = at(s, PHONE);
    const inRow = a.lay.bars.find((r) => r.bar === 'in');
    if (!inRow) throw new Error('no Earned row');
    inRow.pieces[1].text = '₹1,800';
    expect(drawingProblems(s, a.st, a.lay).join('\n')).toMatch(/is labelled "₹1,800", not its value ₹450/);
    const b = at(s, PHONE);
    const outRow = b.lay.bars.find((r) => r.bar === 'out');
    if (!outRow) throw new Error('no Spent row');
    outRow.pieces = outRow.pieces.slice(0, 1);
    expect(drawingProblems(s, b.st, b.lay).join('\n')).toMatch(/is not drawn at its place on the scale/);
  });

  it('a value written under the bar away from its part, or over another value, is caught', () => {
    const s = sceneOf(DIYAS);
    const a = at(s, PHONE);
    const outRow = a.lay.bars.find((r) => r.bar === 'out');
    const under = outRow?.pieces.filter((p) => !p.inside) ?? [];
    expect(under.length).toBeGreaterThan(0);
    under[0].labelX += 80;
    expect(drawingProblems(s, a.st, a.lay).join('\n')).toMatch(/its value is not written under it/);
  });

  it('the drop line never runs through a value inside a part: the value moves to the side with room', () => {
    // Cups: the drop line at ₹700 falls through the ₹1,250 part of the Earned bar.
    const s = sceneOf('AIGEN_grade5_17b56841-d99f-4f0f-881c-6509ce2c5178');
    const { st, lay } = at(s, PHONE);
    const short = s.bars.find((b) => b.id === s.gap.short);
    expect(short && R.toNumber(short.total)).toBe(700);
    const cut = lay.x0 + 700 * lay.scale;
    const pc = lay.bars.find((r) => r.bar === 'in')?.pieces.find((p) => p.inside && p.x < cut && p.x + p.w > cut);
    if (!pc) throw new Error('no part under the drop line');
    expect(pc.roomX).toBeGreaterThanOrEqual(cut + DROP_CLEAR - 1e-6);
    expect(drawingProblems(s, st, lay)).toEqual([]);
    // Centred in the whole part, as before: the line runs through "₹1,250".
    pc.roomX = pc.x;
    pc.roomW = pc.w;
    expect(drawingProblems(s, st, lay).join('\n')).toMatch(/the drop line runs through its value/);
  });
});

// ── Layout: what is checked is what is drawn ────────────────────────────────

describe('layout', () => {
  it('every served scene fits every size at every move, with nothing a child reads under 20px', () => {
    for (const node of NODES) for (const id of served[node]) {
      const s = sceneOf(id);
      for (const size of SIZES) for (const c of everyCursor(s)) {
        const lay = layoutFor(s, size.w, size.h, layoutState(s, ledgerStateAt(s, c)));
        expect(lay.problems, `${id} at ${size.w}×${size.h}`).toEqual([]);
        expect(lay.big).toBeGreaterThanOrEqual(20);
        expect(lay.row).toBeGreaterThanOrEqual(20);
        for (const r of lay.rows) expect(r.px).toBeGreaterThanOrEqual(20);
      }
    }
  });
  it('a phone book folds the items that do not fit into "others" with their sum, never "others" equal to the total', () => {
    let folded = 0;
    for (const node of NODES) for (const id of served[node]) {
      const s = sceneOf(id);
      for (const c of everyCursor(s)) {
        const st = ledgerStateAt(s, c);
        const lay = layoutFor(s, PHONE.w, PHONE.h, layoutState(s, st));
        for (const side of ['out', 'in'] as const) {
          const r = lay.rows.find((x) => x.entry === `others-${side}`);
          if (!r) continue;
          folded++;
          const written = st.book.map((e) => s.book.find((x) => x.id === e)).filter((e) => e && e.col === side && (e.kind === 'item' || e.kind === 'total'));
          const shown = new Set(lay.rows.map((x) => x.entry));
          const rest = written.filter((e) => e && e.kind === 'item' && !shown.has(e.id));
          const sum = rest.reduce((acc, e) => acc + R.toNumber(e?.value ?? R.ZERO), 0);
          expect(r.text, id).toBe(`others ${money(R.q(sum))}`);
          const total = written.find((e) => e?.kind === 'total');
          if (total?.value) expect(R.toNumber(total.value) === sum, `${id}: "others" repeats the total`).toBe(false);
        }
      }
    }
    expect(folded).toBeGreaterThan(0);
  });
  it('the book lines the board writes are true', () => {
    for (const node of NODES) for (const id of served[node]) {
      for (const e of sceneOf(id).book) if (e.text.includes('=')) expect(readLine(e.text), `${id}: ${e.text}`).not.toBeNull();
    }
  });
});

// ── Ledger before bar: questions move, none is lost ─────────────────────────

/** livingLessonFor with a chosen list of boards. */
function servedBy(boards: ReadonlyArray<BoardLogic>, node: string, id: string, beats: TeachBeat[], keyed: string): string | null {
  for (const b of boards) {
    if (!b.nodes.has(node)) continue;
    const l = b.fromLesson(id, beats, keyed, node);
    if (l && b.problems(l.scene).length === 0) return b.board;
  }
  return null;
}

/** Questions the ledger takes from the bar board (they were served by the bar board before the ledger). */
const MOVED_FROM_BAR = [
  'AIGEN_grade5_17b56841-d99f-4f0f-881c-6509ce2c5178',
  'AIGEN_grade5_44298d3a-0f02-4878-82e2-fdc444635f30',
  'AIGEN_grade5_476ac6ba-4ad0-44ee-8aef-8f33382e2ac3',
  'AIGEN_grade5_50f220f0-7925-4cdb-9d56-eabc7475c4ef',
  'AIGEN_grade5_66809e3b-c24e-48d2-bad0-823594f456f3',
  'AIGEN_grade5_6e6134ea-e247-49e9-8b73-db97bef7537b',
  'AIGEN_grade5_d72928bf-e4d8-4aca-a2b9-f73795d4205f',
];

describe('moves from bar to ledger', () => {
  it('lists every moved question; no topic serves fewer; nothing served before is unserved now', () => {
    expect(BOARDS.map((b) => b.board).indexOf('ledger')).toBeLessThan(BOARDS.map((b) => b.board).indexOf('bar'));
    const without = BOARDS.filter((b) => b.board !== 'ledger');
    const moved: string[] = [];
    for (const node of NODES) {
      let before = 0;
      let after = 0;
      for (const { q, beats, keyed, node: n } of ALL) {
        if (n !== node || !beats) continue;
        const was = servedBy(without, node, q.id, beats, keyed);
        const now = servedBy(BOARDS, node, q.id, beats, keyed);
        if (was) before++;
        if (now) after++;
        if (was) expect(now, `${q.id} was served by ${was}`).not.toBeNull();
        if (was === 'bar' && now === 'ledger') moved.push(q.id);
      }
      expect(after, node).toBeGreaterThanOrEqual(before);
    }
    expect(moved.sort()).toEqual(MOVED_FROM_BAR.slice().sort());
  }, 120000);
});

// ── Coverage floors (29 Dec 2026), per shape ────────────────────────────────

function shapeOf(l: LivingLesson<LedgerScene>): string {
  const s = l.scene;
  if (l.after.length > 0) return 'hand-back';
  if (s.percent) return `per cent (${s.percent.route})`;
  if (s.perItem) return 'one item times a count';
  if (s.answer.kind === 'total') return 'a total from a given gap';
  if (s.bars.some((b) => b.items.length >= 2) || s.chips.length > 0 || s.bars.some((b) => b.items.some((i) => i.count))) return 'stall';
  return 'two prices';
}

const SHAPE_FLOORS: Record<string, number> = {
  stall: 30,
  'two prices': 1,
  'a total from a given gap': 3,
  'one item times a count': 3,
  'per cent (fraction)': 4,
  'per cent (onePercent)': 2,
  'hand-back': 3,
};

describe('coverage', () => {
  it('serves at least the floor of each shape, and of each chapter', () => {
    const counts: Record<string, number> = {};
    for (const node of NODES) for (const id of served[node]) {
      const k = shapeOf(lessonOf(id) as LivingLesson<LedgerScene>);
      counts[k] = (counts[k] ?? 0) + 1;
    }
    for (const [k, n] of Object.entries(SHAPE_FLOORS)) expect(counts[k] ?? 0, k).toBeGreaterThanOrEqual(n);
    // 51 until 31 Dec 2026; 48 since every part must carry its own value (25704843, a62bebf7,
    // 4dcb7702: their thin parts' values cannot all be written on a phone).
    expect(served.gr5_profitloss.length).toBeGreaterThanOrEqual(48);
    expect(served.gr5_percentage.length).toBeGreaterThanOrEqual(1);
  });
});
