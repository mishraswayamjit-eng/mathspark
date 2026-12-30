/**
 * The bar board's lesson readers for the third round of mixed stories (gr5_mixed only;
 * design/living-maths/boards/mixed-round3.md):
 *   picture  the lesson draws one bar itself: a whole (its brace) and parts, some with a value
 *            the story gives and some with "?". The scene redraws that bar true to scale and
 *            works it as the lesson does: the whole less the known parts ("1034 − 1000 = 34"),
 *            or, with several equal unknown parts, the known parts together, the whole less
 *            them, then shared ("3 × 15 = 45", "85 − 45 = 40", "40 ÷ 2 = 20");
 *   bundles  equal numbers of notes or stamps: the lesson draws one set, adds its values
 *            ("5 + 10 + 20 = 35") and counts the sets ("910 ÷ 35 = 26").
 * Every sum the scene works out must be one the lesson writes, exact and in order, after its
 * picture; every number it starts from must be one the child has heard. Anything uncertain:
 * no match. fromLesson.ts tries these after every older recipe, in gr5_mixed only, and splices
 * and checks the scene exactly as it does for those. Nothing here grades, scores or saves, and
 * nothing calls a model.
 */

import * as R from '../build/rational';
import type { Q } from '../build/rational';
import { answeredAt } from '../lessonParts';
import { numbersOf } from './arith';
import { givensBefore, moneyIn, startFor, storyText, type Line, type Recipe } from './lesson';
import { isOp, opsOf, type Op } from './ops';
import { COUNT, RUPEES } from './recipes';
import { buildBundles, buildPicture, YEARS } from './recipesMixed4';
import type { BarUnit } from './types';

const PAISE: BarUnit = { prefix: '', suffix: ' p' };

function given(givens: number[], v: Q): boolean {
  return givens.some((g) => Math.abs(g - R.toNumber(v)) < 1e-9);
}

function after(o: Op, beat: number): boolean {
  return o.line.beat >= beat;
}

/** A word of letters only, short enough for a part ("apple", "Suman"); otherwise none. */
function quietName(label: string): string | undefined {
  const t = label.replace(/[?\d]/g, '').replace(/\s+/g, ' ').trim();
  return /^[A-Za-z]{2,8}$/.test(t) ? t : undefined;
}

// ── The lesson's own bar ────────────────────────────────────────────────────

interface Seg { known: boolean; value?: Q; label: string }

function segOf(label: string | undefined): Seg | null {
  const l = (label ?? '').trim();
  const nums = numbersOf(l);
  const q = l.includes('?');
  if (nums.length === 1 && !q) return { known: true, value: R.parseDecimal(String(nums[0])), label: l };
  if (q && nums.length === 0) return { known: false, label: l };
  return null;
}

const picture: Recipe = (beats, lines, id) => {
  const answered = answeredAt(beats);
  const question = storyText(beats, 1);
  for (let bi = 0; bi < beats.length && (answered < 0 || bi < answered); bi++) {
    for (const op of beats[bi].board ?? []) {
      if (op.op !== 'figure' || op.spec.kind !== 'barModel' || op.spec.bars.length !== 1) continue;
      const fig = op.spec.bars[0];
      const totals = numbersOf(fig.brace ?? '');
      if (totals.length !== 1) continue;
      const T = R.parseDecimal(String(totals[0]));
      const segs = fig.segments.map((s) => segOf(s.label));
      if (segs.some((s) => s === null)) continue;
      const ss = segs as Seg[];
      const kn = ss.filter((s) => s.known);
      const un = ss.filter((s) => !s.known);
      if (kn.length === 0 || un.length === 0) continue;
      const V = kn[0].value as Q;
      if (kn.some((s) => !R.eq(s.value as Q, V)) || un.some((s) => s.label !== un[0].label)) continue;
      // Each kind sits together, as one block.
      const firstUnknown = ss.findIndex((s) => !s.known);
      if (ss.slice(firstUnknown, firstUnknown + un.length).some((s) => s.known)) continue;
      const unknownFirst = firstUnknown === 0;
      if (!unknownFirst && firstUnknown !== kn.length) continue;
      const k = kn.length;
      const m = un.length;
      const ops = opsOf(lines).filter((o) => after(o, bi));
      let first: Op | undefined;
      let last: Op | undefined;
      let U: Q | undefined;
      if (k === 1 && m === 1) {
        first = ops.find((o) => isOp(o, '−', T, V));
        last = first;
        U = first?.c;
      } else if (k > 1 && m > 1) {
        const mul = ops.find((o) => isOp(o, '×', R.q(k), V) || isOp(o, '×', V, R.q(k)));
        const take = ops.find((o) => mul && o.i > mul.i && isOp(o, '−', T, mul.c));
        const share = ops.find((o) => take && o.i > take.i && isOp(o, '÷', take.c, R.q(m)));
        if (mul && take && share) {
          first = mul;
          last = share;
          U = share.c;
        }
      }
      if (!first || !last || !U) continue;
      // The scene starts at the picture, or (when the picture is drawn with the question) just after it.
      let start = startFor(beats, lines, first.line);
      if (start.beat === 0) {
        if (first.line.beat < 1) continue;
        start = { beat: 1, op: 0 };
      }
      if (start.beat > first.line.beat) continue;
      const givens = givensBefore(beats, start);
      if (!given(givens, T) || !given(givens, V)) continue;
      const words = `${question} ${fig.brace ?? ''}`;
      const unit: BarUnit = /\byears?\b/i.test(fig.brace ?? '') ? YEARS : moneyIn(words) ? RUPEES : COUNT;
      const word = /^\s*[\d.]+\s+([a-z]+)\s*$/i.exec(fig.brace ?? '')?.[1];
      const name = unit === YEARS ? 'Ages' : unit === RUPEES ? 'Cost' : word && word.length <= 8 ? word.charAt(0).toUpperCase() + word.slice(1).toLowerCase() : 'Total';
      // The scene asks how to find the part unless the lesson asked just before it starts.
      const ask = beats[start.beat - 1]?.ask?.kind !== 'choose';
      const scene = buildPicture({
        id, givens, unit, name, total: T, known: { value: V, count: k }, unknownCount: m,
        unknownName: quietName(un[0].label), unknownFirst, ask,
        // A person's name (capitalised) on the one known part, for the words.
        knownName: k === 1 && /^[A-Z]/.test(quietName(kn[0].label) ?? '') ? quietName(kn[0].label) : undefined,
      });
      return [{ scene, line: first.line, reached: last.line, value: U, start }];
    }
  }
  return [];
};

// ── Equal numbers of notes or stamps ────────────────────────────────────────

/** The lesson's question lines: "Equal numbers of ₹5, ₹10 and ₹20 notes", "Equal numbers of 5 p, 20 p and 25 p stamps". */
const BUNDLE = /^Equal numbers of ((?:₹\s?\d+|\d+ ?p)(?:(?:, | and )(?:₹\s?\d+|\d+ ?p))+) (notes|stamps)$/;
const IN_ALL = /(?:^|\s)(?:Paid )?₹\s?(\d+) in all\b/;

const bundles: Recipe = (beats, lines, id) => {
  const question = storyText(beats, 1);
  const labels = beats.slice(0, 1).flatMap((b) => (b.board ?? []).flatMap((op) => (op.op === 'write' && op.label ? [op.text.replace(/\s+/g, ' ').trim()] : [])));
  const m = labels.map((l) => BUNDLE.exec(l)).find(Boolean);
  const inAll = labels.map((l) => IN_ALL.exec(l)).find(Boolean);
  if (!m || !inAll) return [];
  const what = m[2];
  const items = numbersOf(m[1]).map((x) => R.q(x));
  const paise = !m[1].includes('₹');
  if (paise && !/^\d+ ?p(?:(?:, | and )\d+ ?p)+$/.test(m[1])) return [];
  const unit = paise ? PAISE : RUPEES;
  if (items.length < 2) return [];
  const rupees = R.q(Number(inAll[1]));
  const ops = opsOf(lines);
  // In paise: the lesson first turns the rupees into paise ("9 × 100 = 900").
  let T = rupees;
  if (paise) {
    const conv = ops.find((o) => isOp(o, '×', rupees, R.q(100)));
    if (!conv) return [];
    T = conv.c;
  }
  const S = items.reduce((t, x) => R.add(t, x), R.ZERO);
  const sumText = `${items.map((x) => R.toNumber(x)).join(' + ')} = ${R.toNumber(S)}`;
  const sumLine = lines.find((l: Line) => l.text === sumText);
  const div = ops.find((o) => sumLine && (o.line.beat > sumLine.beat || (o.line.beat === sumLine.beat && o.line.op > sumLine.op)) && isOp(o, '÷', T, S));
  if (!sumLine || !div) return [];
  // The lesson draws one set itself, with these values in this order, before it adds them.
  const drawn = beats.slice(0, sumLine.beat + 1).some((b) => (b.board ?? []).some((op) => op.op === 'figure' && op.spec.kind === 'barModel'
    && op.spec.bars.length === 1 && op.spec.bars[0].segments.length === items.length
    && op.spec.bars[0].segments.every((s, i) => numbersOf(s.label ?? '').length === 1 && numbersOf(s.label ?? '')[0] === R.toNumber(items[i]))));
  if (!drawn) return [];
  const start = startFor(beats, lines, sumLine);
  const givens = givensBefore(beats, start);
  if (!given(givens, T) || items.some((x) => !given(givens, x))) return [];
  // It asks how many sets inside the working the scene replaces: the scene asks it.
  const ask = beats.slice(start.beat, div.line.beat + 1).some((b) => b.ask?.kind === 'choose' && b.ask.choices.some((c) => c.includes('÷')));
  const eachKind = labels.some((l) => /\b(?:notes|stamps) of each kind\b/i.test(l)) && /\bof each kind\b/i.test(question);
  const scene = buildBundles({ id, givens, unit, what, items, total: T, eachKind, ask });
  return [{ scene, line: sumLine, reached: div.line, value: div.c }];
};

/** The third round's mixed recipes, tried in gr5_mixed only, after every other recipe. */
export const MIXED3_RECIPES: Recipe[] = [picture, bundles];
