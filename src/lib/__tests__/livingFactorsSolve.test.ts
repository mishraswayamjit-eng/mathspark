import { describe, expect, it } from 'vitest';
import { cursorsOf } from '@/lib/living/scene';
import { buildDigitScene, whyNotDigits, type DigitSceneInput } from '@/lib/living/factors/digitBuild';
import { digitProblems } from '@/lib/living/factors/digitChecks';
import { digitBoardAt } from '@/lib/living/factors/digitState';
import { DIGIT_W, digitLayout } from '@/lib/living/factors/digitLayout';
import { rowTrue } from '@/lib/living/factors/digitSolveChecks';
import type { DigitScene } from '@/lib/living/factors/digitTypes';

const clone = (s: DigitScene): DigitScene => JSON.parse(JSON.stringify(s)) as DigitScene;
const retext = (s: DigitScene) => s.rows.forEach((r) => { r.text = r.tokens.map((t) => t.text).join(' '); });

function must(input: DigitSceneInput): DigitScene {
  const scene = buildDigitScene(input);
  if (!scene) throw new Error(whyNotDigits(input) ?? 'no scene');
  return scene;
}

const SOLVE: Array<[DigitSceneInput, number]> = [
  [{ id: 's1', mode: 'solve', pattern: '56✻8', rules: [11], want: 'digit' }, 9],
  [{ id: 's2', mode: 'solve', pattern: '✻5✻0', rules: [11], want: 'digit' }, 8],
  [{ id: 's3', mode: 'solve', pattern: '35✻4', rules: [11], want: 'digit' }, 6],
  [{ id: 's4', mode: 'solve', pattern: '4P27Q', rules: [5, 9], want: 'count' }, 3],
  [{ id: 's5', mode: 'solve', pattern: '4P8', rules: [], composite: 6, not: 9, want: 'count' }, 3],
  [{ id: 's6', mode: 'solve', pattern: '3P46Q', rules: [8, 11], want: 'sum' }, 9],
  [{ id: 's7', mode: 'solve', pattern: '6P3Q', rules: [9, 4], want: 'count' }, 2],
];

const PAIRS: Array<[DigitSceneInput, number]> = [
  [{ id: 'p1', mode: 'pairs', n: 72, ask: { kind: 'count' } }, 12],
  [{ id: 'p2', mode: 'pairs', n: 60, ask: { kind: 'count' } }, 12],
  [{ id: 'p3', mode: 'pairs', n: 96, ask: { kind: 'count' } }, 12],
  [{ id: 'p4', mode: 'pairs', n: 180, ask: { kind: 'between', above: 10, below: 25 } }, 4],
  [{ id: 'p5', mode: 'pairs', n: 84, ask: { kind: 'between', above: 5, below: 20 } }, 4],
  [{ id: 'p6', mode: 'pairs', n: 120, ask: { kind: 'even' } }, 12],
];

describe('solve and pairs scenes: shapes', () => {
  for (const [input, answer] of [...SOLVE, ...PAIRS]) {
    it(`${input.mode} ${input.mode === 'solve' ? input.pattern : input.mode === 'pairs' ? input.n : ''}: ${answer}`, () => {
      const scene = must(input);
      expect(scene.answer).toBe(answer);
      expect(digitProblems(scene)).toEqual([]);
      expect(scene.lines.flatMap((l) => l.frames).filter((f) => f.ask).length).toBeLessThanOrEqual(2);
      const cursors = cursorsOf(scene);
      const end = digitBoardAt(scene, cursors[cursors.length - 1]);
      expect(end.rows.size).toBe(scene.rows.length);
      expect(end.ringRows.size).toBe(1);
      expect(end.ticks.size).toBeGreaterThan(0);
    });
  }

  it('fills the hidden digits it is sure of, and crosses off what NOT removes', () => {
    const s6 = must(SOLVE[5][0]);
    const cursors = cursorsOf(s6);
    const end = digitBoardAt(s6, cursors[cursors.length - 1]);
    expect(end.set.get('n0:Q')).toBe(4);
    expect(end.set.get('n0:P')).toBe(5);
    const s5 = must(SOLVE[4][0]);
    const end5 = digitBoardAt(s5, cursorsOf(s5)[cursorsOf(s5).length - 1]);
    expect(end5.set.size).toBe(0);
    expect(end5.strikes.size).toBe(1);
    expect(s5.solutions!.map((c) => c.P)).toEqual([0, 3, 9]);
  });

  it('refuses what it cannot teach truthfully', () => {
    const no = (input: DigitSceneInput) => expect(buildDigitScene(input)).toBeNull();
    no({ id: 'r', mode: 'solve', pattern: '7✻14', rules: [3], want: 'digit' }); // four digits work: "all of these"
    no({ id: 'r', mode: 'solve', pattern: '✻96', rules: [7], want: 'digit' }); // no digit rule for 7
    no({ id: 'r', mode: 'solve', pattern: '4P2Q', rules: [2, 3], want: 'count' }); // Q even: five cases
    no({ id: 'r', mode: 'solve', pattern: '4P2Q', rules: [4, 6], want: 'count' }); // the rules share a factor
    no({ id: 'r', mode: 'solve', pattern: '1✻35', rules: [11], want: 'digit' }); // no digit passes
    no({ id: 'r', mode: 'solve', pattern: '4P8', rules: [], composite: 7, want: 'count' }); // no split
    no({ id: 'r', mode: 'pairs', n: 36, ask: { kind: 'count' } }); // a square: 6 pairs with itself
    no({ id: 'r', mode: 'pairs', n: 7, ask: { kind: 'count' } }); // one pair only
    no({ id: 'r', mode: 'pairs', n: 72, ask: { kind: 'between', above: 40, below: 70 } }); // nothing in range
  });

  it('reads written sums exactly', () => {
    const t = (s: string) => s.split(' ').map((text, i) => ({ id: 't' + i, text, role: /\d/.test(text) ? 'num' as const : 'op' as const }));
    expect(rowTrue(t('3 + 4 × 2 = 11'))).toBe(true);
    expect(rowTrue(t('468 ÷ 9 = 52'))).toBe(true);
    expect(rowTrue(t('469 ÷ 9 = 52'))).toBe(false);
    expect(rowTrue(t('14 − 11 = 3'))).toBe(true);
    expect(rowTrue(t('180 = 1 × 180 = 2 × 90'))).toBe(true);
    expect(rowTrue(t('5 + 9 = 15'))).toBe(false);
  });
});

describe('solve and pairs scenes: the checks catch what is not true', () => {
  const caught = (s: DigitScene) => expect(digitProblems(s).length).toBeGreaterThan(0);

  it('solve', () => {
    const s4 = must(SOLVE[3][0]);
    // A digit left out of "P = 0 or 9".
    const leftOut = clone(s4);
    const opt = leftOut.rows.filter((r) => r.kind === 'options' && r.hole === 'P').pop()!;
    opt.tokens = opt.tokens.filter((t) => t.id !== 'v0' && t.id !== 'or').map((t) => (t.id === 'v1' ? { ...t, id: 'v0' } : t));
    retext(leftOut);
    caught(leftOut);
    // A wrong number written as fitting.
    const wrongFound = clone(s4);
    const f = wrongFound.rows.find((r) => r.kind === 'found')!;
    f.tokens[0].text = '45280';
    retext(wrongFound);
    caught(wrongFound);
    // A wrong count.
    const wrongCount = clone(s4);
    wrongCount.answer = 2;
    caught(wrongCount);
    // A wrong sum of digits.
    const wrongSum = clone(s4);
    const k = wrongSum.rows.find((r) => r.kind === 'known')!;
    k.tokens[k.tokens.length - 1].text = '14';
    retext(wrongSum);
    caught(wrongSum);
    // The rules used in the wrong order.
    const order = clone(s4);
    order.split = [9, 5];
    caught(order);
    // A split that shares a factor.
    const shared = clone(s4);
    shared.split = [3, 15];
    caught(shared);
    // A check that is not exact.
    const inexact = clone(s4);
    const c = inexact.rows.find((r) => r.kind === 'check')!;
    c.tokens[4].text = '1007';
    retext(inexact);
    caught(inexact);

    const s6 = must(SOLVE[5][0]);
    // A digit shown in the tiles that is not the one.
    const wrongSet = clone(s6);
    wrongSet.lines.flatMap((l) => l.frames).find((fr) => fr.set?.hole === 'Q')!.set!.digit = 6;
    caught(wrongSet);
    // A digit copied from the wrong tile.
    const wrongTile = clone(s6);
    const alt = wrongTile.rows.find((r) => r.kind === 'alt')!;
    const fr = wrongTile.lines.flatMap((l) => l.frames).find((x) => x.rows?.includes(alt.id))!;
    fr.from![`r:${alt.id}:d0`] = ['d:n0:1'];
    caught(wrongTile);
    // A wrong P + Q.
    const wrongPQ = clone(s6);
    wrongPQ.answer = 10;
    caught(wrongPQ);

    const s5 = must(SOLVE[4][0]);
    // NOT forgotten: nothing crossed off.
    const noStrike = clone(s5);
    noStrike.lines.flatMap((l) => l.frames).forEach((x) => { delete x.strike; });
    caught(noStrike);
    // A digit listed that doesn't pass: "P = 0, 3, 7 or 9".
    const notPassing = clone(s5);
    const o5 = notPassing.rows.find((r) => r.kind === 'options')!;
    o5.tokens.find((t) => t.text === '6')!.text = '7';
    retext(notPassing);
    expect(digitProblems(notPassing).some((m) => m.includes('the digits that pass 3 are 0, 3, 6, 9'))).toBe(true);
    // The answer row says four.
    const four = clone(s5);
    four.answer = 4;
    caught(four);

    const s1 = must(SOLVE[0][0]);
    // The other total is wrong.
    const wrongAlt = clone(s1);
    const a = wrongAlt.rows.find((r) => r.kind === 'alt')!;
    a.tokens[a.tokens.length - 1].text = '15';
    retext(wrongAlt);
    caught(wrongAlt);
    // An unkind word.
    const unkind = clone(s1);
    unkind.lines[0].frames[0].say = 'That one failed.';
    caught(unkind);
  });

  it('pairs', () => {
    const p1 = must(PAIRS[0][0]);
    // A pair missing (and its number not said to miss).
    const gap = clone(p1);
    const q3 = gap.rows.find((r) => r.id === 'q3')!;
    gap.rows = gap.rows.filter((r) => r !== q3);
    gap.lines.forEach((l) => l.frames.forEach((x) => {
      if (x.rows) x.rows = x.rows.filter((id) => id !== 'q3');
      if (x.from) delete x.from['r:q3:N'];
    }));
    caught(gap);
    // A number said not to divide that does.
    const falseMiss = clone(p1);
    falseMiss.lines[0].frames[falseMiss.lines[0].frames.length - 1].misses = [6];
    caught(falseMiss);
    // A wrong count.
    const wrongCount = clone(p1);
    wrongCount.answer = 10;
    caught(wrongCount);
    // A factor left out of the list.
    const shortList = clone(p1);
    const l0 = shortList.rows.find((r) => r.kind === 'list')!;
    l0.tokens = l0.tokens.slice(1);
    retext(shortList);
    caught(shortList);
    // A wrong pair.
    const wrongPair = clone(p1);
    wrongPair.rows.find((r) => r.id === 'q2')!.tokens[2].text = '35';
    retext(wrongPair);
    caught(wrongPair);

    const p6 = must(PAIRS[5][0]);
    const oddMissing = clone(p6);
    const pick = oddMissing.rows.find((r) => r.kind === 'pick')!;
    pick.tokens = pick.tokens.slice(0, -1);
    retext(oddMissing);
    caught(oddMissing);

    const p4 = must(PAIRS[3][0]);
    const range = clone(p4);
    range.factorAsk = { kind: 'between', above: 10, below: 20 };
    caught(range);
  });
});

describe('solve and pairs scenes: layout', () => {
  it('lays every scene out on a phone without overlaps', () => {
    for (const [input] of [...SOLVE, ...PAIRS]) {
      const scene = must(input);
      const lay = digitLayout(scene);
      for (const p of Object.values(lay.tiles)) {
        expect(p.x).toBeGreaterThanOrEqual(14);
        expect(p.x).toBeLessThanOrEqual(lay.width - 14);
      }
      const spots = Object.values(lay.rows).map((r) => `${r.y}|${r.x}`);
      expect(new Set(spots).size).toBe(spots.length);
      for (const r of scene.rows) {
        const spot = lay.rows[r.id];
        expect(spot).toBeDefined();
        // A rough width: about 11 units a character at 18 px, bold.
        const w = r.text.length * 11;
        const half = spot.x < DIGIT_W / 2 - 1 || spot.x > DIGIT_W / 2 + 1 ? DIGIT_W * 0.23 : DIGIT_W / 2;
        expect(w / 2, `${r.text} is too wide for its place`).toBeLessThanOrEqual(half);
        expect(spot.y).toBeLessThan(lay.height);
      }
    }
  });
});
