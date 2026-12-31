import { readFileSync } from 'fs';
import path from 'path';
import { describe, expect, it } from 'vitest';
import scripts from '@/data/teach/scripts.json';
import type { TeachBeat } from '@/lib/teach/types';
import { BAR_NODES, barFromLesson, whyNotBar } from '@/lib/living/bar/fromLesson';
import { barProblems } from '@/lib/living/bar/checks';
import { evalExpr, ledgerValue } from '@/lib/living/bar/arith';
import { barBoardAt, barLayout, framesOf } from '@/lib/living/bar/board';
import { buildPercent, buildRatio, buildInterest, buildUnitCost, COUNT, RUPEES } from '@/lib/living/bar/recipes';
import type { BarScene } from '@/lib/living/bar/types';
import { livingPlan, livingSpokenLines } from '@/lib/living/beats';
import { cursorsOf } from '@/lib/living/scene';
import { numbersIn } from '@/lib/living/lessonParts';
import * as R from '@/lib/living/build/rational';

interface BankQuestion {
  id: string;
  source?: string;
  node?: string;
  options: Array<{ id: string; text: string }>;
  correctAnswer: string;
}

const LESSONS = scripts as unknown as Record<string, { beats: TeachBeat[] }>;

function bank(file: string): BankQuestion[] {
  return JSON.parse(readFileSync(path.join(process.cwd(), 'data', 'bank', file), 'utf8')) as BankQuestion[];
}

function correctText(q: BankQuestion): string {
  const opt = q.options.find((o) => o.id === q.correctAnswer) ?? q.options['ABCD'.indexOf(q.correctAnswer)];
  return opt ? opt.text : '';
}

function opsOf(beats: TeachBeat[]) {
  return beats.flatMap((b) => b.board ?? []);
}

describe('bar arithmetic', () => {
  it('works out notes exactly, products first', () => {
    expect(evalExpr('104 ÷ 8')).toEqual(R.q(13));
    expect(evalExpr('2 × 50 + 25')).toEqual(R.q(125));
    expect(evalExpr('10 × 1000 + 750')).toEqual(R.q(10750));
    expect(evalExpr('150 − 60')).toEqual(R.q(90));
    expect(evalExpr('25 ÷ 2')).toEqual(R.q(25, 2));
    expect(evalExpr('1500 × 5 × 5 ÷ 100')).toEqual(R.q(375));
    expect(evalExpr('3 +')).toBeNull();
    expect(evalExpr('x + 2')).toBeNull();
  });

  it('knows a true ledger line', () => {
    expect(ledgerValue('104 ÷ 8 = 13')).toEqual(R.q(13));
    expect(ledgerValue('104 ÷ 8 = 14')).toBeNull();
    expect(ledgerValue('13 = 104 ÷ 8')).toBeNull();
  });
});

describe('bar recipes and truth rules', () => {
  const ratio = buildRatio({ id: 'r', givens: [104, 3, 5], total: R.q(104), a: 3, b: 5, want: 'b', names: ['Smaller', 'Larger'], unit: COUNT });

  it('shares 104 in the ratio 3 : 5', () => {
    expect(ratio).not.toBeNull();
    if (!ratio) return;
    expect(barProblems(ratio)).toEqual([]);
    expect(ratio.answer.value).toEqual(R.q(65));
    // The card ends on one part; every part shows 13.
    const end = barBoardAt(ratio, { line: 1, frame: ratio.lines[1].frames.length - 1 });
    expect(end.card).toBe('1 part = 13');
    expect(end.partText.get('a0')).toBe('13');
    expect(end.braceText.get('tB')).toBe('65');
    expect(end.rings.has('tB')).toBe(true);
    expect(end.tick).toBe(end.ledger.length - 1);
  });

  it('catches a scene that is not true', () => {
    if (!ratio) throw new Error('no scene');
    const bad = (mutate: (s: BarScene) => void): string[] => {
      const copy = JSON.parse(JSON.stringify(ratio)) as BarScene;
      mutate(copy);
      return barProblems(copy);
    };
    // A part labelled with the wrong value.
    expect(bad((s) => {
      const f = framesOf(s).find((x) => x.write?.some((w) => w.at === 'part:a0'));
      if (f?.write) f.write[0] = { ...f.write[0], value: R.q(14), text: '14' };
    }).length).toBeGreaterThan(0);
    // A note that does not come to what it makes.
    expect(bad((s) => {
      const f = framesOf(s).find((x) => x.note);
      if (f?.note) f.note.text = '104 ÷ 7';
    }).length).toBeGreaterThan(0);
    // A ledger line that is not true.
    expect(bad((s) => {
      const f = framesOf(s).find((x) => x.ledger);
      if (f) f.ledger = '3 + 5 = 9';
    }).length).toBeGreaterThan(0);
    // The ring on a value that is not the answer.
    expect(bad((s) => { s.answer = { ...s.answer, value: R.q(39) }; }).length).toBeGreaterThan(0);
    // Saying a number the child has not seen.
    expect(bad((s) => { s.lines[0].frames[0].say = 'There are 777 marbles.'; }).length).toBeGreaterThan(0);
    // A word we never say.
    expect(bad((s) => { s.lines[0].frames[1].say = 'That is wrong.'; }).length).toBeGreaterThan(0);
    // A given the lesson never gave.
    expect(bad((s) => { s.givens = [3, 5]; }).length).toBeGreaterThan(0);
    // Parts that do not add up to the brace.
    expect(bad((s) => { s.bars[1].parts[0].units = R.q(2); }).length).toBeGreaterThan(0);
    // No check at the end.
    expect(bad((s) => { s.lines = [s.lines[0]]; }).length).toBeGreaterThan(0);
  });

  it('builds per cent, profit, loss and interest scenes that pass', () => {
    const scenes = [
      buildPercent({ id: 'p1', givens: [500, 20], base: R.q(500), pct: 20, k: 10, unit: COUNT, kind: 'of' }),
      buildPercent({ id: 'p2', givens: [120, 15], base: R.q(120), pct: 15, k: 10, unit: RUPEES, kind: 'of' }),
      buildPercent({ id: 'p3', givens: [150, 40], base: R.q(150), pct: 40, k: 10, unit: RUPEES, kind: 'profit' }),
      buildPercent({ id: 'p4', givens: [300, 15], base: R.q(300), pct: 15, k: 10, unit: RUPEES, kind: 'loss' }),
      buildPercent({ id: 'p5', givens: [500, 25], base: R.q(500), pct: 25, k: 4, unit: RUPEES, kind: 'loss' }),
      buildPercent({ id: 'p6', givens: [120, 15], base: R.q(120), pct: 15, k: 10, unit: RUPEES, kind: 'profit' }),
      buildInterest({ id: 'i1', givens: [1500, 5], principal: R.q(1500), rate: 5, years: 5, ask: 'interest' }),
      buildInterest({ id: 'i2', givens: [500, 12, 5], principal: R.q(500), rate: 12, years: 5, ask: 'amount' }),
    ];
    for (const s of scenes) {
      expect(s, 'built').not.toBeNull();
      if (s) expect(barProblems(s), s.id).toEqual([]);
    }
    expect(scenes[2]?.answer.value).toEqual(R.q(210));
    expect(scenes[3]?.answer.value).toEqual(R.q(255));
    expect(scenes[7]?.answer.value).toEqual(R.q(800));
  });

  it('gives one cost part a brace of its own when the parts are too narrow for their values', () => {
    // A profit of 40 per cent: 14 parts on the selling bar, too narrow for "15".
    const s = buildPercent({ id: 'p3', givens: [150, 40], base: R.q(150), pct: 40, k: 10, unit: RUPEES, kind: 'profit' });
    expect(s).not.toBeNull();
    if (!s) return;
    expect(barProblems(s)).toEqual([]);
    expect(s.braces.find((b) => b.id === 'one')).toEqual({ id: 'one', bar: 'C', parts: ['c0'], place: 'below' });
    const end = barBoardAt(s, { line: s.lines.length - 1, frame: s.lines[s.lines.length - 1].frames.length - 1 });
    expect(end.braceText.get('one')).toBe('₹15');
    // Parts wide enough for their values are written in, with no extra brace.
    const wide = buildPercent({ id: 'p1', givens: [500, 20], base: R.q(500), pct: 20, k: 10, unit: COUNT, kind: 'of' });
    expect(wide?.braces.some((b) => b.id === 'one')).toBe(false);
    // A loss of one whole part already shows what a part is worth on its own brace.
    const loss = buildPercent({ id: 'l1', givens: [1000, 10], base: R.q(1000), pct: 10, k: 10, unit: RUPEES, kind: 'loss' });
    expect(loss?.braces.some((b) => b.id === 'one')).toBe(false);
  });

  it('draws a far bigger part short, so the small parts stay readable', () => {
    // 2500 at 4% for 4 years: at true size each year would be about 9 px wide.
    const amount = buildInterest({ id: 'a', givens: [2500, 4], principal: R.q(2500), rate: 4, years: 4, ask: 'amount' });
    // 24 pens for 216: a run drawn short, with its gap drawn as long as the four parts.
    const pens = buildUnitCost({ id: 'u', givens: [24, 216], total: R.q(216), count: 24, unit: RUPEES });
    for (const s of [amount, pens]) {
      expect(s, 'built').not.toBeNull();
      if (!s) continue;
      expect(barProblems(s), s.id).toEqual([]);
      const layout = barLayout(s);
      const short = layout.bars[0].parts.filter((p) => p.short);
      expect(short.length).toBe(1);
      // Every other part is wide enough to read, and has its value written in it.
      const end = barBoardAt(s, { line: s.lines.length - 1, frame: 99 });
      for (const p of layout.bars[0].parts) {
        if (p.short) continue;
        expect(p.w, p.id).toBeGreaterThanOrEqual(24);
        expect(end.partText.get(p.id), p.id).toBeDefined();
      }
    }
    // The values still come from the true sizes: the principal is 25 units of 100, the gap 20 parts of 9.
    expect(amount?.bars[0].parts[0]).toMatchObject({ id: 'p', units: R.q(25), drawn: R.q(4) });
    expect(pens?.bars[0].parts.find((p) => p.gap)).toMatchObject({ gap: 20, units: R.q(20), drawn: R.q(4) });
    expect(barBoardAt(amount as BarScene, { line: 1, frame: 0 }).braceText.get('amt')).toBe('₹2900');
  });

  it('catches a part drawn short that would mislead', () => {
    const amount = buildInterest({ id: 'a', givens: [2500, 4], principal: R.q(2500), rate: 4, years: 4, ask: 'amount' });
    if (!amount) throw new Error('no scene');
    const bad = (mutate: (s: BarScene) => void): string[] => {
      const copy = JSON.parse(JSON.stringify(amount)) as BarScene;
      mutate(copy);
      return barProblems(copy);
    };
    // Drawn longer than it is.
    expect(bad((s) => { s.bars[0].parts[0].drawn = R.q(30); }).join()).toMatch(/not shorter than it is/);
    // Drawn so short it looks smaller than the interest.
    expect(bad((s) => { s.bars[0].parts[0].drawn = R.q(3); }).join()).toMatch(/shorter than the rest of its bar/);
    // Drawn short on a scene that compares bars.
    expect(bad((s) => { s.bars.push({ id: 'X', name: 'Other', parts: [{ id: 'x0', units: R.q(4) }] }); }).join()).toMatch(/compares bars/);
  });

  it('refuses what it cannot draw truthfully', () => {
    expect(buildPercent({ id: 'x', givens: [], base: R.q(100), pct: 12, k: 10, unit: COUNT, kind: 'of' })).toBeNull();
    expect(buildRatio({ id: 'x', givens: [], total: R.q(100), a: 1, b: 2, want: 'a', names: ['A', 'B'], unit: COUNT })).toBeNull();
  });
});

// Coverage on 27 Dec 2026: 327 of 693 (percentage 149, variation 61, measurement 31, interest 73,
// profit and loss 13, speed 0). Change, total-cost and unit-conversion questions keep their table
// lessons, and journeys keep theirs, by owner decision. A drop below these floors means a recipe broke.
const CHAPTER_FLOOR: Record<string, number> = {
  gr5_percentage: 150,
  gr5_variation: 58,
  gr5_measurement: 30,
  gr5_interest: 95,
  gr5_profitloss: 14,
  gr5_speed: 0,
  // The money and mixed recipes (29 Dec 2026, branch lm-bar): interest 100, percentage 154,
  // profit and loss 15, mixed 20 served; floors per recipe in livingBarMoney.test.ts.
  gr5_mixed: 18,
};

describe('Grade 5 bar chapters: every question with a lesson', () => {
  const counts: Record<string, { made: number; lessons: number }> = {};
  const misses: string[] = [];
  for (const node of Array.from(BAR_NODES)) {
    const questions = bank(`grade5/${node}.json`);
    counts[node] = { made: 0, lessons: 0 };
    for (const q of questions) {
      const lesson = LESSONS[q.id];
      if (!lesson) continue;
      counts[node].lessons++;
      const keyed = correctText(q);
      const living = barFromLesson(q.id, lesson.beats, keyed, node);
      if (!living) {
        if (process.env.BAR_DEBUG) misses.push(`${node} ${q.id}: ${whyNotBar(q.id, lesson.beats, keyed, node)}`);
        continue;
      }
      counts[node].made++;
      it(`${q.id}: ${living.scene.title}`, () => {
        expect(barProblems(living.scene)).toEqual([]);
        expect(living.intro).toEqual(lesson.beats.slice(0, living.intro.length));
        if (living.after.length === 0) {
          // The scene rings the keyed answer.
          expect(numbersIn(keyed)).toEqual([R.toNumber(living.scene.answer.value)]);
        } else {
          // The lesson's own ending takes over, with its whole board under it.
          expect(living.after).toEqual(lesson.beats.slice(lesson.beats.length - living.after.length));
          const plan = livingPlan(living);
          expect(opsOf(plan.beats)).toEqual(opsOf([...living.intro, ...lesson.beats.slice(living.intro.length, lesson.beats.length - living.after.length), ...living.after]));
        }
        const plan = livingPlan(living);
        expect(plan.parts.filter((p) => p === 'scene').length).toBe(cursorsOf(living.scene).length);
        for (const line of livingSpokenLines(plan)) expect(line).not.toMatch(/\b(wrong|incorrect|failed|error)\b/i);
        const asks = framesOf(living.scene).filter((f) => f.ask);
        expect(asks.length).toBeLessThanOrEqual(2);
      });
    }
  }

  it('covers what it truthfully can, per chapter', () => {
    const lines = Object.entries(counts).map(([n, c]) => `${n}: ${c.made} of ${c.lessons}`);
    const total = Object.values(counts).reduce((s, c) => s + c.made, 0);
    const lessons = Object.values(counts).reduce((s, c) => s + c.lessons, 0);
    console.log(`bar board coverage: ${total} of ${lessons}\n  ${lines.join('\n  ')}`);
    if (process.env.BAR_DEBUG) console.log(misses.join('\n'));
    for (const [n, floor] of Object.entries(CHAPTER_FLOOR)) expect(counts[n].made, n).toBeGreaterThanOrEqual(floor);
  });
});
