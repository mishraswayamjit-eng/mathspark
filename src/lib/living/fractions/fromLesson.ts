/**
 * The fractions board ('fractions'): Living Maths for a question whose "Explain it to
 * me" lesson works with fraction bars or a fraction of a set (gr5_fractions).
 *
 * The lesson (written and checked offline) supplies the question in a fixed form:
 * its given line ("2/10 + 6/10 = ?", "Which is greater: 3/4 or 2/8?", "5/7 = ?/35",
 * "3/4 of 36 = ?", "Dev: 24 marbles, gives away 1/6"), its first figure, and its
 * answer line. The generator (build.ts) works the answer out again in exact
 * fractions. A Living lesson is made only when all of these hold:
 *   - the given line matches one of the fixed forms, before any figure is drawn;
 *   - the lesson works before it answers (a lesson that states the answer before
 *     working, a "trap" lesson, gets no scene);
 *   - the lesson's first figure shows the same fractions (or the same counters);
 *   - the scene's answer row is exactly the lesson's own answer line, and its ring
 *     is exactly the keyed option's text;
 *   - the scene passes every truth rule (checks.ts).
 * Otherwise the ordinary lesson plays. The lesson's opening (the given line, as
 * written) plays first; the scene then ends on the keyed answer and its check, so
 * nothing of the lesson's ending is needed after it.
 *
 * Nothing here grades, scores or saves, and no model is called. Pure: no React, no
 * database.
 */

import type { FigureSpec } from '@/lib/figures/types';
import type { TeachBeat } from '@/lib/teach/types';
import { answeredAt, assembleLesson, type LivingLesson } from '../lessonParts';
import { buildFractionsScene } from './build';
import { fractionsProblems, partWhole } from './checks';
import { buildMoreScene } from './more';
import type { FracQuestion, FractionsScene, NamedPart } from './types';

/** Chapters (topic-tree nodes) whose questions get the fractions board. */
export const FRACTIONS_NODES: ReadonlySet<string> = new Set(['gr5_fractions']);

/** Spaces tidied and the minus sign written one way, so lines compare as written. */
function tidy(text: string): string {
  return text.replace(/[\u2212-]/g, '−').replace(/\s+/g, ' ').trim();
}

const NUM = '(\\d{1,3})';

/** The question, read from the lesson's given line. Null for anything else. */
export function parseGiven(text: string): FracQuestion | null {
  const t = tidy(text);
  let m = new RegExp(`^${NUM} ?/ ?${NUM} ?([+−]) ?${NUM} ?/ ?${NUM} ?= ?\\?$`).exec(t);
  if (m) {
    const x = { n: Number(m[1]), d: Number(m[2]) };
    const y = { n: Number(m[4]), d: Number(m[5]) };
    return { shape: m[3] === '+' ? 'add' : 'subtract', x, y };
  }
  m = new RegExp(`^Which is greater: ${NUM}/${NUM} or ${NUM}/${NUM}\\?$`).exec(t);
  if (m) return { shape: 'compare', x: { n: Number(m[1]), d: Number(m[2]) }, y: { n: Number(m[3]), d: Number(m[4]) } };
  m = new RegExp(`^${NUM} ?/ ?${NUM} ?= ?\\? ?/ ?${NUM}$`).exec(t);
  if (m) return { shape: 'equivalent', x: { n: Number(m[1]), d: Number(m[2]) }, d: Number(m[3]) };
  m = new RegExp(`^${NUM}/${NUM} of ${NUM} = \\?$`).exec(t);
  if (m) return { shape: 'ofAmount', x: { n: Number(m[1]), d: Number(m[2]) }, total: Number(m[3]) };
  // Grade 4 names what is counted: "3/5 of 25 sweets = ?".
  m = new RegExp(`^${NUM}/${NUM} of ${NUM} ([a-z]{3,15}) = \\?$`).exec(t);
  if (m) return { shape: 'ofAmount', x: { n: Number(m[1]), d: Number(m[2]) }, total: Number(m[3]), item: m[4] };
  m = new RegExp(`^([A-Z][a-z]{1,15}): ${NUM} ([a-z]{3,15}), gives away ${NUM}/${NUM}$`).exec(t);
  if (m) return { shape: 'setLeft', who: m[1], total: Number(m[2]), item: m[3], x: { n: Number(m[4]), d: Number(m[5]) } };
  return null;
}

const FR = (n: string, d: string) => ({ n: Number(n), d: Number(d) });

/**
 * The further shapes (more.ts), read from the lesson's given lines, in order. `written` is
 * every line the lesson writes (the options of "Which is equal to …?" are one of them) and
 * `opening` what Sparky says first (where "How many went to the library?" is asked).
 * Null for anything else.
 */
export function parseMoreGiven(givens: string[], written: string[], opening: string): FracQuestion | null {
  const [a, b] = givens.map(tidy);
  if (!a) return null;
  // ("Which is equivalent to 3/4?" in Grade 4.)
  let m = new RegExp(`^Which is (?:equal|equivalent) to ${NUM}/${NUM}\\?$`).exec(a);
  if (m && givens.length === 1) {
    const list = written.map(tidy).find((t) => /^\d{1,3}\/\d{1,3}(, +\d{1,3}\/\d{1,3}){1,4}$/.test(t));
    if (!list) return null;
    const options = list.split(/, +/).map((o) => FR(o.split('/')[0], o.split('/')[1]));
    return { shape: 'equalTo', x: FR(m[1], m[2]), options };
  }
  m = new RegExp(`^Lowest form of ${NUM}/${NUM} = \\?$`).exec(a);
  if (m && givens.length === 1) return { shape: 'lowest', x: FR(m[1], m[2]) };
  // Grade 4 asks it plainly: "18/24 = ?", the opening saying it is to be made simpler.
  m = new RegExp(`^${NUM}/${NUM} = \\?$`).exec(a);
  if (m && givens.length === 1 && /\bsimpl|\blowest\b/i.test(opening)) return { shape: 'lowest', x: FR(m[1], m[2]) };
  // A top bigger than the bottom, as a mixed number ("57/17 = ?"; the key says it is one).
  if (m && givens.length === 1 && Number(m[1]) > Number(m[2])) return { shape: 'toMixed', x: FR(m[1], m[2]) };
  // The same, counted in slices: "47 slices, 6 slices in each cake" is 47/6 cakes.
  m = new RegExp(`^${NUM} ([a-z]{3,15}), ${NUM} \\2 in each ([a-z]{3,15})$`).exec(a);
  if (m && givens.length === 1) return { shape: 'toMixed', x: FR(m[1], m[3]), story: { item: m[2], whole: m[4] } };
  // A mixed or whole number as one fraction: "3 2/5 = ?/5", "4 = ?/3"; or its top: "?/19 = 6 15/19".
  m = new RegExp(`^${NUM} ${NUM}/${NUM} = \\?/${NUM}$`).exec(a);
  if (m && givens.length === 1 && m[3] === m[4]) return { shape: 'toImproper', whole: Number(m[1]), n: Number(m[2]), d: Number(m[3]), ask: 'fraction' };
  m = new RegExp(`^${NUM} = \\?/${NUM}$`).exec(a);
  if (m && givens.length === 1) return { shape: 'toImproper', whole: Number(m[1]), n: 0, d: Number(m[2]), ask: 'fraction' };
  m = new RegExp(`^\\?/${NUM} = ${NUM} ${NUM}/${NUM}$`).exec(a);
  if (m && givens.length === 1 && m[1] === m[4]) return { shape: 'toImproper', whole: Number(m[2]), n: Number(m[3]), d: Number(m[1]), ask: 'top' };

  // Missing numbers: "7/✻ + 2/✻ = 1", "3/□ + 5/□ + 6/□ = 2", "6 + □/8 = 7 3/8".
  const BOX = '[✻□]';
  m = new RegExp(`^${NUM}/${BOX} \\+ ${NUM}/${BOX}(?: \\+ ${NUM}/${BOX})? = ${NUM}$`).exec(a);
  if (m && givens.length === 1) return { shape: 'missingBottom', tops: [m[1], m[2], m[3]].filter((t) => t !== undefined).map(Number), total: Number(m[4]) };
  m = new RegExp(`^${NUM} \\+ ${BOX}/${NUM} = ${NUM} ${NUM}/${NUM}$`).exec(a);
  if (m && givens.length === 1 && m[2] === m[5]) return { shape: 'missingTop', whole: Number(m[1]), d: Number(m[2]), to: { whole: Number(m[3]), n: Number(m[4]) } };

  // Lots of one fraction: "1/11 + 1/11 + 1/11 = ?/33".
  m = new RegExp(`^(${NUM}/${NUM})((?: \\+ \\1){1,2}) = \\?/${NUM}$`).exec(a);
  if (m && givens.length === 1) return { shape: 'repeat', x: FR(m[2], m[3]), times: 1 + m[4].split('+').length - 1, d: Number(m[5]) };

  // Between two fractions, with the choices the lesson writes; halfway between two points.
  // ("Which fraction is between 1/3 and 1/2?" in Grade 4.)
  m = new RegExp(`^(?:Greater than ${NUM}/${NUM} but less than|Which fraction is between ${NUM}/${NUM} and) ${NUM}/${NUM}\\?$`).exec(a);
  if (m && givens.length === 1) {
    const list = written.map(tidy).find((t) => /^\d{1,3}\/\d{1,3}(, +\d{1,3}\/\d{1,3}){1,4}$/.test(t));
    if (!list) return null;
    const lo = m[1] !== undefined ? FR(m[1], m[2]) : FR(m[3], m[4]);
    return { shape: 'between', lo, hi: FR(m[5], m[6]), options: list.split(/, +/).map((o) => FR(o.split('/')[0], o.split('/')[1])) };
  }
  m = new RegExp(`^A = ${NUM}/${NUM}, B = ${NUM}/${NUM}, ([A-Z]) is halfway\\. ([A-Z]) = \\?$`).exec(a);
  if (m && givens.length === 1 && m[5] === m[6] && m[5] !== 'A' && m[5] !== 'B') return { shape: 'midpoint', a: FR(m[1], m[2]), b: FR(m[3], m[4]), name: m[5] };

  // The greatest or the smallest of the choices: "Smallest? 11/12, 10/11, 21/22, 7/6".
  m = new RegExp(`^(Greatest|Smallest)\\? (${NUM}/${NUM}(?:, ${NUM}/${NUM}){1,3})$`).exec(a);
  if (m && givens.length === 1) {
    const options = m[2].split(', ').map((o) => FR(o.split('/')[0], o.split('/')[1]));
    return { shape: 'extreme', pick: m[1] === 'Greatest' ? 'greatest' : 'smallest', options };
  }

  // Grade 4 writes the choices first: "2/3, 13/29, 11/15, 5/7. Smallest?" ("Largest?" is the greatest).
  m = new RegExp(`^(${NUM}/${NUM}(?:, ${NUM}/${NUM}){1,3})\\. (Greatest|Largest|Smallest)\\?$`).exec(a);
  if (m && givens.length === 1) {
    const options = m[1].split(', ').map((o) => FR(o.split('/')[0], o.split('/')[1]));
    return { shape: 'extreme', pick: m[m.length - 1] === 'Smallest' ? 'smallest' : 'greatest', options };
  }

  // "3/4, 5/6, 4/5. Greatest − smallest = ?".
  m = new RegExp(`^(${NUM}/${NUM}(?:, ${NUM}/${NUM}){1,3})\\. Greatest − smallest = \\?$`).exec(a);
  if (m && givens.length === 1) return { shape: 'spread', options: m[1].split(', ').map((o) => FR(o.split('/')[0], o.split('/')[1])) };

  // Two unknown tops in a chain: "12/52 = y/13 = m/39", the opening asking for "m take away y".
  m = new RegExp(`^${NUM}/${NUM} = ([a-z])/${NUM} = ([a-z])/${NUM}$`).exec(a);
  if (m && givens.length === 1) {
    const want = /We want ([a-z]) take away ([a-z])\./.exec(opening);
    const names = [m[3], m[5]];
    if (!want || m[3] === m[5] || !names.includes(want[1]) || !names.includes(want[2])) return null;
    return { shape: 'chainPair', x: FR(m[1], m[2]), slots: [{ name: m[3], d: Number(m[4]) }, { name: m[5], d: Number(m[6]) }], ask: { minus: [want[1], want[2]] } };
  }

  // One number in every box: "15 7/17 + 10 □/17 + 7 □/17 + □/17 = 34".
  m = new RegExp(`^(.+) = ${NUM}$`).exec(a);
  if (m && givens.length === 1 && a.includes('□')) {
    const parts: Array<{ whole: number; n: number | null }> = [];
    let d = 0;
    for (const bit of m[1].split(' + ')) {
      const p = /^(?:(\d{1,3}) )?(\d{1,3}|□)\/(\d{1,3})$/.exec(bit);
      if (!p || (d && Number(p[3]) !== d)) return null;
      d = Number(p[3]);
      parts.push({ whole: p[1] ? Number(p[1]) : 0, n: p[2] === '□' ? null : Number(p[2]) });
    }
    return parts.length >= 2 ? { shape: 'boxes', d, parts, total: Number(m[2]) } : null;
  }

  // An equal fraction from its top and bottom's total, asking for one of the two.
  m = new RegExp(`^Equivalent to ${NUM}/${NUM}\\. Top \\+ bottom = ${NUM}$`).exec(a);
  if (m && givens.length === 1) {
    const asked = /What is its (denominator|numerator)\?$/.exec(opening.trim());
    return asked ? { shape: 'partsTotal', x: FR(m[1], m[2]), total: Number(m[3]), ask: asked[1] === 'denominator' ? 'bottom' : 'top' } : null;
  }

  // What fraction is it? A part of a whole the question describes (Grade 4).
  m = new RegExp(`^${NUM} hours = what fraction of a day\\?$`).exec(a);
  if (m && givens.length === 1) return { shape: 'partOf', how: { kind: 'day', hours: Number(m[1]) } };
  m = new RegExp(`^${NUM} hours? ${NUM} minutes out of ${NUM} hours$`).exec(a);
  if (m && givens.length === 1) return { shape: 'partOf', how: { kind: 'time', h: Number(m[1]), m: Number(m[2]), of: Number(m[3]) } };
  m = new RegExp(`^${NUM} ([a-z]{3,15}) in all, ${NUM} ([a-z]{3,15})$`).exec(a);
  if (m && givens.length === 1 && /\b(still|left)\b/.test(opening)) {
    return { shape: 'partOf', how: { kind: 'left', all: Number(m[1]), done: Number(m[3]), item: m[2], doneWord: m[4] } };
  }
  // A row of letters ("R R B G R B ..."), the opening naming the colour asked for and its letter ("B is blue").
  if (/^[A-Z]( [A-Z]){3,40}$/.test(a) && givens.length === 1) {
    const asked = /What fraction of the ([a-z]{3,15}) (?:are|is) ([a-z]{3,15})\?/.exec(opening);
    const letter = asked ? new RegExp(`\\b([A-Z]) is ${asked[2]}\\b`).exec(opening) : null;
    if (asked && letter) return { shape: 'partOf', how: { kind: 'count', letters: a.split(' '), want: letter[1], item: asked[1], colour: asked[2] } };
  }

  // A whole found from a part.
  // Grade 4: "3/5 of the class = 18 girls" (the whole), "Read 2/7 of the book. 150 pages left." (the whole, from the rest).
  m = new RegExp(`^${NUM}/${NUM} of the ([a-z]{3,15}) = ${NUM} ([a-z]{3,15})$`).exec(a);
  if (m && givens.length === 1 && Number(m[1]) < Number(m[2])) {
    return { shape: 'whole', d: Number(m[2]), shown: [], known: { n: Number(m[1]), value: Number(m[4]), rest: false }, ask: { kind: 'whole' } };
  }
  m = new RegExp(`^Read ${NUM}/${NUM} of the ([a-z]{3,15})\\. ${NUM} ([a-z]{3,15}) left\\.$`).exec(a);
  if (m && givens.length === 1 && Number(m[1]) < Number(m[2])) {
    const n = Number(m[1]);
    const d = Number(m[2]);
    return { shape: 'whole', d, shown: [{ label: 'read', n }], known: { n: d - n, value: Number(m[4]), rest: true }, ask: { kind: 'whole' } };
  }
  m = new RegExp(`^${NUM}/${NUM} of a number = ${NUM}\\. Half of it = \\?$`).exec(a);
  if (m && givens.length === 1) return { shape: 'whole', d: Number(m[2]), shown: [], known: { n: Number(m[1]), value: Number(m[3]), rest: false }, ask: { kind: 'divide', by: 2 } };
  m = new RegExp(`^${NUM}/${NUM} full\\. ${NUM} litres more will fill it\\.$`).exec(a);
  if (m && givens.length === 1) {
    const n = Number(m[1]);
    const d = Number(m[2]);
    return n < d ? { shape: 'whole', d, shown: [{ label: 'full', n }], known: { n: d - n, value: Number(m[3]), rest: true }, ask: { kind: 'whole' } } : null;
  }
  m = new RegExp(`^${NUM}/${NUM} full = ${NUM} litres\\. ${NUM}/${NUM} full = \\?$`).exec(a);
  if (m && givens.length === 1) return { shape: 'whole', d: Number(m[2]), shown: [], known: { n: Number(m[1]), value: Number(m[3]), rest: false }, ask: { kind: 'of', f: FR(m[4], m[5]) } };

  // Named parts of one whole, the rest a number: "Library 3/7, lab 2/7, playground 14".
  const WORD = '([A-Za-z]{2,15})';
  const parts = (text: string): { shown: NamedPart[]; d: number } | null => {
    const bits = text.split(/, +/);
    const shown: NamedPart[] = [];
    let d = 0;
    for (const bit of bits) {
      const p = new RegExp(`^${WORD} ${NUM}/${NUM}$`).exec(bit);
      if (!p) return null;
      if (d && Number(p[3]) !== d) return null;
      d = Number(p[3]);
      shown.push({ label: p[1], n: Number(p[2]) });
    }
    return shown.length > 0 ? { shown, d } : null;
  };
  m = new RegExp(`^(.+), +${WORD} ${NUM}$`).exec(a);
  if (m && givens.length === 1) {
    const ps = parts(m[1]);
    const asked = /How many went to the ([a-z]{2,15})\?$/.exec(opening.trim());
    const at = ps && asked ? ps.shown.findIndex((p) => p.label.toLowerCase() === asked[1]) : -1;
    if (!ps || at < 0) return null;
    const sum = ps.shown.reduce((x, p) => x + p.n, 0);
    return sum < ps.d ? { shape: 'whole', d: ps.d, shown: ps.shown, known: { n: ps.d - sum, value: Number(m[3]), rest: true }, ask: { kind: 'parts', of: [at] } } : null;
  }
  // "Roses 2/9, sunflowers 1/9, marigolds 4/9" then "Hibiscus = 30. Sunflowers + marigolds = ?".
  const ps = parts(a);
  if (ps && b && givens.length === 2) {
    const sum = ps.shown.reduce((x, p) => x + p.n, 0);
    const rest = new RegExp(`^${WORD} = ${NUM}\\. (.+) = \\?$`).exec(b);
    if (rest && sum < ps.d) {
      const names = rest[3].split(/ \+ /).map((t) => t.toLowerCase());
      const of = names.map((t) => ps.shown.findIndex((p) => p.label.toLowerCase() === t));
      if (of.every((i) => i >= 0) && new Set(of).size === of.length) {
        return { shape: 'whole', d: ps.d, shown: ps.shown, known: { n: ps.d - sum, value: Number(rest[2]), rest: true }, ask: { kind: 'parts', of } };
      }
    }
  }
  // "Adults = 4/5 of visitors. Children = 120" then "Male adults = 3/8 of the adults = ?".
  m = new RegExp(`^${WORD} = ${NUM}/${NUM} of ([a-z]{2,15})\\. ${WORD} = ${NUM}$`).exec(a);
  const then = b ? new RegExp(`^(?:[A-Z][a-z]{1,15} )?([a-z]{2,15}) = ${NUM}/${NUM} of the ([a-z]{2,15}) = \\?$`).exec(b) : null;
  if (m && then && givens.length === 2 && then[4] === m[1].toLowerCase() && then[1] === then[4]) {
    const n = Number(m[2]);
    const d = Number(m[3]);
    if (n >= d) return null;
    return { shape: 'whole', d, shown: [{ label: m[1], n }], known: { n: d - n, value: Number(m[6]), rest: true }, ask: { kind: 'ofParts', of: [0], f: FR(then[2], then[3]) } };
  }
  return null;
}

/**
 * How many like pieces make one whole on a lesson's number line: its end, when the line
 * runs 0 to one whole in those pieces (between); for halfway, the pieces the two points
 * are counted in (the line need not reach a whole).
 */
function pieceCount(q: FracQuestion, max: number): number {
  if (q.shape === 'midpoint') {
    let L = (q.a.d * q.b.d) / gcdOf(q.a.d, q.b.d);
    if (((q.a.n * L) / q.a.d + (q.b.n * L) / q.b.d) % 2 !== 0) L *= 2;
    return L;
  }
  return max;
}

function gcdOf(a: number, b: number): number {
  while (b) [a, b] = [b, a % b];
  return a;
}

/** Does the lesson's first figure show one of the further shapes? (No figure: nothing to disagree with.) */
export function moreFigureAgrees(q: FracQuestion, spec: FigureSpec | undefined): boolean {
  if (!spec) return true;
  switch (q.shape) {
    case 'equalTo':
    case 'lowest':
      // Every bar the lesson draws is worth the fraction (2/3 beside 14/21).
      return spec.kind === 'fractionBars' && spec.bars.every((b) => b.parts > 0 && b.shaded * q.x.d === q.x.n * b.parts);
    case 'missingBottom': {
      // Bars cut into the bottom the tops fill.
      const S = q.tops.reduce((s, t) => s + t, 0);
      return spec.kind === 'fractionBars' && q.total > 0 && S % q.total === 0 && spec.bars.every((b) => b.parts === S / q.total);
    }
    case 'missingTop':
      return spec.kind === 'fractionBars' && spec.bars.every((b) => b.parts === q.d);
    case 'extreme':
    case 'spread':
      // Bars cut like the choices' own pieces (9/8 drawn as 8/8 and 1/8).
      return spec.kind === 'fractionBars' && spec.bars.every((b) => q.options.some((o) => o.d === b.parts));
    case 'repeat':
      return spec.kind === 'fractionBars' && spec.bars.every((b) => b.parts === q.x.d);
    case 'toMixed':
      // Wholes and the left over, all in the question's pieces.
      return spec.kind === 'fractionBars' && spec.bars.every((b) => b.parts === q.x.d);
    case 'toImproper':
      return spec.kind === 'fractionBars' && spec.bars.every((b) => b.parts === q.d);
    case 'partOf': {
      // Every bar the lesson draws is worth the part out of the whole (8 of 24 beside 1/3).
      const pw = partWhole(q.how);
      return !!pw && spec.kind === 'fractionBars' && spec.bars.every((b) => b.parts > 0 && b.shaded * pw.whole === pw.part * b.parts);
    }
    case 'between':
    case 'midpoint': {
      // A number line counting in like pieces, with the two ends marked where they are.
      if (spec.kind !== 'numberLine') return false;
      const [lo, hi] = q.shape === 'between' ? [q.lo, q.hi] : [q.a, q.b];
      const labels = q.shape === 'between' ? [`${lo.n}/${lo.d}`, `${hi.n}/${hi.d}`] : ['A', 'B'];
      const pts = spec.points ?? [];
      return labels.every((lab, i) => {
        const f = i === 0 ? lo : hi;
        const p = pts.find((x) => x.label === lab);
        return !!p && spec.min === 0 && p.at * f.d === f.n * pieceCount(q, spec.max);
      });
    }
    case 'whole': {
      if (spec.kind !== 'barModel' || spec.bars.length !== 1) return false;
      const segs = spec.bars[0].segments;
      if (segs.reduce((s, g) => s + g.units, 0) !== q.d || segs.some((g) => g.units !== 1)) return false;
      if (!q.known.rest) return true;
      // The named parts first, in order, then the rest.
      let at = 0;
      for (const p of q.shown) {
        const run = segs.slice(at, at + p.n);
        if (run.length !== p.n || run.some((g) => g.label !== run[0].label || g.label === '?')) return false;
        at += p.n;
      }
      return segs.length - at === q.known.n;
    }
    default:
      return figureAgrees(q, spec);
  }
}

/** Does the lesson's first figure show the question? (No figure: nothing to disagree with.) */
export function figureAgrees(q: FracQuestion, spec: FigureSpec | undefined): boolean {
  if (!spec) return true;
  const bars = (want: Array<{ n: number; d: number }>) =>
    spec.kind === 'fractionBars' &&
    spec.bars.length >= want.length &&
    want.every((f, i) => spec.bars[i].parts === f.d && spec.bars[i].shaded === f.n);
  switch (q.shape) {
    case 'subtract':
      // Same bottom: the lesson draws the bar we take away from; otherwise both bars.
      return q.x.d === q.y.d ? bars([q.x]) : bars([q.x, q.y]);
    case 'add':
    case 'compare':
      return bars([q.x, q.y]);
    case 'equivalent':
      return bars([q.x]);
    case 'ofAmount':
    case 'setLeft':
      if (spec.kind === 'set') return spec.total === q.total && (spec.groups === undefined || spec.groups === q.x.d);
      if (spec.kind === 'barModel') {
        const b = spec.bars[0];
        return !!b && b.segments.length === q.x.d && (b.brace ?? '').trim().split(' ')[0] === String(q.total);
      }
      return false;
    default:
      return false;
  }
}

/**
 * A Grade 4 lesson names its answer in words ("Smallest: 13/29", "Largest: 19/20"). It agrees
 * with the scene when the scene picks the same way and rings exactly that fraction, written
 * exactly as the key.
 */
export function namedAnswerAgrees(scene: FractionsScene, answerRow: FractionsScene['lines'][number], lessonAnswer: string): boolean {
  const q = scene.question;
  if (q.shape !== 'extreme') return false;
  const m = /^(Greatest|Largest|Smallest): (\d{1,3})\/(\d{1,3})$/.exec(tidy(lessonAnswer));
  if (!m || (m[1] === 'Smallest') !== (q.pick === 'smallest')) return false;
  const ringed = answerRow.ringAt ? answerRow.tokens[answerRow.ringAt.token] : undefined;
  const named = `${m[2]}/${m[3]}`;
  return !!ringed && ringed.kind === 'frac' && `${ringed.n}/${ringed.d}` === named && scene.answer.keyed === named;
}

export function fractionsFromLesson(
  questionId: string,
  beats: TeachBeat[],
  correctOptionText: string,
): LivingLesson<FractionsScene> | null {
  // The given line: the first line the lesson writes, in the given pen.
  let g: { beat: number; op: number; text: string } | null = null;
  for (let b = 0; b < beats.length && !g; b++) {
    const ops = beats[b].board ?? [];
    for (let i = 0; i < ops.length; i++) {
      const op = ops[i];
      if (op.op === 'write' && op.tone === 'given') {
        g = { beat: b, op: i, text: op.text };
        break;
      }
    }
  }
  if (!g) return null;
  const first = parseGiven(g.text);
  // The further shapes read every given line of the opening, and what the lesson writes.
  const givens: string[] = [];
  const written: string[] = [];
  beats.forEach((b, i) => (b.board ?? []).forEach((op) => {
    if (op.op !== 'write') return;
    written.push(op.text);
    if (op.tone === 'given' && i === g!.beat) givens.push(op.text);
  }));
  const question = first ?? parseMoreGiven(givens, written, beats[0]?.say ?? '');
  if (!question) return null;

  // The opening (up to and including the given line) plays as written: no figure, no turn in it.
  for (let b = 0; b <= g.beat; b++) {
    if (beats[b].ask || (beats[b].board ?? []).some((op) => op.op === 'figure' || op.op === 'clear')) return null;
  }
  // The lesson must work before it answers: a trap lesson (answer first) gets no scene.
  const answered = answeredAt(beats);
  if (answered <= g.beat) return null;
  let worked = false;
  for (let b = g.beat + 1; b < answered; b++) {
    if ((beats[b].board ?? []).some((op) => op.op === 'write' && op.tone !== 'given' && op.tone !== 'answer')) worked = true;
  }
  // Working written in the answer's own beat, before the answer ("2/7 < 3/7 < 5/7 < 6/7", then "Largest: 6/7").
  if (!worked) {
    const ops = beats[answered].board ?? [];
    const at = ops.findIndex((op) => op.op === 'write' && op.tone === 'answer');
    if (ops.slice(0, at).some((op) => op.op === 'write' && op.tone !== 'given' && op.tone !== 'answer' && !op.label)) worked = true;
  }
  if (!worked) return null;

  // The lesson's own answer line (the last one it writes) and its first figure.
  let answerLine: string | null = null;
  let figure: FigureSpec | undefined;
  for (let b = 0; b < beats.length; b++) {
    for (const op of beats[b].board ?? []) {
      if (op.op === 'write' && op.tone === 'answer') answerLine = op.text;
      if (op.op === 'figure' && !figure && b > g.beat) figure = op.spec;
    }
  }
  if (answerLine === null || !(first ? figureAgrees(question, figure) : moreFigureAgrees(question, figure))) return null;

  const title = tidy(g.text);
  const brace = figure?.kind === 'barModel' ? figure.bars[0]?.brace : undefined;
  const scene = buildFractionsScene({ id: questionId, title, question, keyed: correctOptionText })
    ?? buildMoreScene({ id: questionId, title, question, keyed: correctOptionText, brace, lessonAnswer: answerLine });
  if (!scene) return null;
  const answerRow = scene.lines.find((l) => l.kind === 'answer');
  if (!answerRow || (tidy(answerRow.text) !== tidy(answerLine) && !namedAnswerAgrees(scene, answerRow, answerLine))) return null;
  if (fractionsProblems(scene).length > 0) return null;
  return assembleLesson(beats, scene, { beat: g.beat + 1, op: 0 });
}
