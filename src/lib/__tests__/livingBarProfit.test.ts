import { describe, expect, it } from 'vitest';
import type { TeachBeat } from '@/lib/teach/types';
import { barFromLesson, whyNotBar } from '@/lib/living/bar/fromLesson';
import { barProblems } from '@/lib/living/bar/checks';
import { framesOf } from '@/lib/living/bar/board';
import type { BarScene } from '@/lib/living/bar/types';
import * as R from '@/lib/living/build/rational';

// Profit and loss on the bar board, January 2027 (fromLessonProfit.ts, gr5_profitloss only): a cost
// price found from a selling price by equal pieces when that cost price is a step (two articles
// sold for the same price, one at a gain, one at a loss), and the guard in fromLesson.ts that
// hands back to the lesson when the keyed number turns up early by chance. Lessons are written the
// way the Grade 5 generator (scripts/authoring/g5_exam_profitloss.py) writes them.

const W = (text: string, extra: Record<string, unknown> = {}) => ({ op: 'write' as const, id: text, text, ...extra });

/** Two phones sold for S each, one at a gain of p%, one at a loss of p%, in k pieces of p%. */
function sameSelling(S: number, p: number, k: number, ask: 'loss' | 'total'): { beats: TeachBeat[]; keyed: string; c1: number; c2: number } {
  const c1 = (S / (k + 1)) * k;
  const c2 = (S / (k - 1)) * k;
  const loss = c1 + c2 - 2 * S;
  const beats: TeachBeat[] = [
    { say: `Two things are each sold for ${S} rupees. One gives a gain of ${p} per cent and the other a loss of ${p} per cent.`,
      board: [W(`Each sold for ₹${S}. One +${p}%, one −${p}%.`, { tone: 'given', label: true }), W(ask === 'loss' ? 'Overall profit or loss = ?' : 'Total cost price = ?', { label: true })] },
    { say: 'Do the gain and the loss cancel out?' },
    { say: `Call each cost price 100 per cent, and cut it into ${k} equal pieces of ${p} per cent.`, board: [W(`${k} × ${p}% = 100%`)] },
    { say: `The first was sold at a gain, so ${S} rupees is ${k + 1} pieces. One piece is ${S / (k + 1)}.`, board: [W(`${S} ÷ ${k + 1} = ${S / (k + 1)}`)] },
    { say: `Its cost price is ${k} pieces: ${c1}.`, board: [W(`${k} × ${S / (k + 1)} = ${c1}`)] },
    { say: `The second was sold at a loss, so ${S} rupees is ${k - 1} pieces. One piece is ${S / (k - 1)}.`, board: [W(`${S} ÷ ${k - 1} = ${S / (k - 1)}`)] },
    { say: `Its cost price is ${k} pieces: ${c2}.`, board: [W(`${k} × ${S / (k - 1)} = ${c2}`)] },
    { say: `Together they cost ${c1 + c2}.`, board: [W(`${c1} + ${c2} = ${c1 + c2}`)] },
  ];
  if (ask === 'loss') {
    beats.push({ say: `They were sold for ${2 * S}, so it is a loss of ${loss}.`,
      board: [W(`${S} + ${S} = ${2 * S}`), W(`${c1 + c2} − ${2 * S} = ${loss}`), W(`Loss of ₹${loss}`, { tone: 'answer', label: true })] });
  } else {
    beats.push({ say: `So the two cost ${c1 + c2} rupees altogether.`, board: [W(`Total cost price = ₹${c1 + c2}`, { tone: 'answer', label: true })] });
  }
  beats.push({ say: 'So find each cost price first.' });
  return { beats, keyed: ask === 'loss' ? `Loss of ₹${loss}` : `₹${c1 + c2}`, c1, c2 };
}

function ok(s: BarScene | null | undefined): BarScene {
  expect(s).toBeTruthy();
  expect(barProblems(s as BarScene)).toEqual([]);
  return s as BarScene;
}

describe('a cost price by pieces, as a step', () => {
  it('₹4740 each at 20% gain and loss: the scene finds the first cost price, 3950, and the lesson carries on to the loss', () => {
    const { beats, keyed, c1 } = sameSelling(4740, 20, 5, 'loss');
    const lesson = barFromLesson('same-a', beats, keyed, 'gr5_profitloss');
    const s = ok(lesson?.scene);
    // Worked again here: 4740 is 120% of the cost price, so the cost price is 4740 × 100 ÷ 120.
    expect(R.toNumber(s.answer.value)).toBe((4740 * 100) / 120);
    expect(R.toNumber(s.answer.value)).toBe(c1);
    const ledger = framesOf(s).map((f) => f.ledger).filter(Boolean);
    expect(ledger).toContain('4740 ÷ 6 = 790');
    expect(ledger).toContain('5 × 790 = 3950');
    // The scene's 3950 is a step: the lesson's own ending (the second phone and the loss) follows.
    expect(lesson?.after.length).toBeGreaterThan(0);
    expect(lesson?.after.some((b) => (b.board ?? []).some((op) => op.op === 'write' && op.tone === 'answer'))).toBe(true);
  });

  it('₹2880 each at 25%: the total cost price question hands back too', () => {
    const { beats, keyed } = sameSelling(2880, 25, 4, 'total');
    const lesson = barFromLesson('same-b', beats, keyed, 'gr5_profitloss');
    const s = ok(lesson?.scene);
    expect(R.toNumber(s.answer.value)).toBe((2880 * 100) / 125);
    expect(lesson?.after.length).toBeGreaterThan(0);
  });

  it('is read only in profit and loss, and only with the pieces the question states', () => {
    const { beats, keyed } = sameSelling(4740, 20, 5, 'loss');
    // Another chapter: the round is not tried there.
    expect(barFromLesson('same-c', beats, keyed, 'gr5_percentage')).toBeNull();
    // A per cent the question never states: refused.
    const other = beats.map((b, i) => (i === 0 ? { ...b, say: b.say.replace(/20 per cent/g, '10 per cent'), board: [W('Each sold for ₹4740. One +10%, one −10%.', { tone: 'given', label: true })] } : b));
    expect(barFromLesson('same-d', other, keyed, 'gr5_profitloss')).toBeNull();
    // A piece count that is neither one more nor one less than the cost price's: refused.
    const odd = beats.map((b, i) => (i === 3 ? { ...b, board: [W('4740 ÷ 3 = 1580')] } : i === 4 ? { ...b, board: [W('5 × 1580 = 7900')] } : b));
    expect(barFromLesson('same-e', odd, keyed, 'gr5_profitloss')?.scene.answer.value).not.toEqual(R.q(7900));
  });
});

describe('the keyed number turning up early by chance', () => {
  // 30 boxes at ₹270: 10 sold at 10% profit (₹270), 20 at 10% loss (₹540). The overall loss is also ₹270.
  const beats: TeachBeat[] = [
    { say: '30 boxes of sweets at 270 rupees each. 10 are sold at a profit of 10 per cent, and the rest at a loss of 10 per cent.',
      board: [W('30 boxes at ₹270. 10 at +10%, 20 at −10%.', { tone: 'given', label: true }), W('Overall = ?', { label: true })] },
    { say: 'The first part: 10 times 270 is 2700 rupees.', board: [W('10 × 270 = 2700')] },
    { say: '2700 is 27 hundreds, so 10 per cent of it is 27 times 10, which is 270. That is the profit.', board: [W('10% of 2700 = 27 × 10 = 270')] },
    { say: 'The rest: 20 times 270 is 5400 rupees.', board: [W('30 − 10 = 20'), W('20 × 270 = 5400')] },
    { say: '10 per cent of 5400 is 540. That is the loss.', board: [W('10% of 5400 = 54 × 10 = 540')] },
    { say: 'The loss is bigger, by 540 minus 270, which is 270.', board: [W('540 − 270 = 270'), W('Loss of ₹270', { tone: 'answer', label: true })] },
    { say: 'So work out each part, then combine.' },
  ];

  it('the 10% bar is a step: the lesson finishes the working, not the scene', () => {
    const lesson = barFromLesson('early', beats, 'Loss of ₹270', 'gr5_profitloss');
    const s = ok(lesson?.scene);
    expect(R.toNumber(s.answer.value)).toBe(270);
    expect(lesson?.after.length).toBeGreaterThan(0);
    expect(whyNotBar('early', beats, 'Loss of ₹270', 'gr5_profitloss')).toBeNull();
  });

  it('a line that only comes to the same value a second way does not count as more working', () => {
    const again: TeachBeat[] = [
      { say: 'A box of 10 cost 2700 rupees. It is sold at a profit of 10 per cent. What is the profit?', board: [W('Cost ₹2700. Profit 10%.', { tone: 'given', label: true }), W('Profit = ?', { label: true })] },
      { say: '10 per cent of 2700 is 270.', board: [W('10% of 2700 = 27 × 10 = 270')] },
      { say: 'Another way: 2700 divided by 10 is 270 too.', board: [W('2700 ÷ 10 = 270')] },
      { say: 'So the profit is 270.', board: [W('Profit = ₹270', { tone: 'answer', label: true })] },
    ];
    const lesson = barFromLesson('again', again, '₹270', 'gr5_profitloss');
    ok(lesson?.scene);
    expect(lesson?.after).toEqual([]);
  });
});
