/**
 * The bar board's profit-and-loss round (Jan 2027), tried in gr5_profitloss only and after
 * every other recipe, so nothing served before changes.
 *
 * costBackStep: a cost price found from a selling price by equal pieces, when that cost price is
 * a step and not the keyed answer (two articles sold for the same price, one at a gain and one at
 * a loss: "5 × 20% = 100%", "4740 ÷ 6 = 790", "5 × 790 = 3950", then the other article and the
 * overall loss). It draws the same picture as percentBack (fromLessonMore.ts, buildPercentBack):
 * the cost price as pieces, the selling price one piece longer or shorter, one piece found and
 * the cost price counted. The scene rings that cost price; fromLesson.ts then hands back to the
 * lesson's own (offline-checked) ending, which reaches the keyed answer.
 *
 * Read only when every one of these holds: the lesson writes "k × p% = 100%" with k pieces of the
 * per cent p the question states; the next lines are "S ÷ m = u" and "k × u = C", adjacent and in
 * order, with m = k + 1 under a gain or k − 1 under a loss the question names; S is a selling
 * price the question states. Nothing here grades, scores or saves, and nothing calls a model.
 */

import * as R from '../build/rational';
import type { Q } from '../build/rational';
import { givensBefore, startFor, storyText, type Match, type Recipe } from './lesson';
import { opsOf } from './ops';
import { RUPEES } from './recipes';
import { buildPercentBack } from './recipesPercent';
import { told } from './fromLessonMore';

/** "k × p% = 100%": k equal pieces of p per cent make the whole. */
function piecesLine(text: string): { k: number; p: number } | null {
  const m = /^(\d+) × (\d+)% = 100%$/.exec(text.trim());
  if (!m) return null;
  const k = Number(m[1]);
  const p = Number(m[2]);
  return k >= 2 && k <= 12 && k * p === 100 ? { k, p } : null;
}

const costBackStep: Recipe = (beats, lines, id, keyed) => {
  const out: Match[] = [];
  const question = storyText(beats, 1);
  if (!/\b(sold|sells?|selling)\b/i.test(question) || !/₹|rs\.?|rupee/i.test(keyed)) return out;
  const ops = opsOf(lines);
  lines.forEach((l, i) => {
    const pc = piecesLine(l.text);
    if (!pc || !new RegExp(`(^|[^\\d.])${pc.p}\\s*%`).test(question)) return;
    // Each article after the pieces line: "S ÷ m = u" then "k × u = C", next to each other.
    for (let j = i + 1; j + 1 < lines.length; j++) {
      const div = ops.find((o) => o.line === lines[j]);
      const mul = ops.find((o) => o.line === lines[j + 1]);
      if (!div || !mul || div.sym !== '÷' || mul.sym !== '×' || div.pct || mul.pct) continue;
      if (div.b.d !== 1) continue;
      const m = div.b.n;
      const S: Q = div.a;
      const u: Q = div.c;
      if (!R.eq(R.div(S, R.q(m)), u)) continue;
      const kFirst = R.eq(mul.a, R.q(pc.k)) && R.eq(mul.b, u);
      if (!kFirst || !R.eq(R.mul(R.q(pc.k), u), mul.c)) continue;
      const gain = m === pc.k + 1;
      const loss = m === pc.k - 1;
      if (!gain && !loss) continue;
      if (gain ? !/\b(profit|gain)/i.test(question) : !/\bloss/i.test(question)) continue;
      if (!told(question, S)) continue;
      const start = startFor(beats, lines, l);
      const scene = buildPercentBack({
        id,
        givens: givensBefore(beats, start),
        unit: RUPEES,
        piece: pc.p,
        knownPct: m * pc.p,
        known: S,
        base: 'cost price',
        other: { name: 'Selling', words: 'the selling price', change: gain ? 'The profit' : 'The loss' },
      });
      out.push({ scene, line: l, reached: lines[j + 1], value: mul.c });
      return;
    }
  });
  return out;
};

export const PROFIT_RECIPES: Recipe[] = [costBackStep];
