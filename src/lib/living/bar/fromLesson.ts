/**
 * The bar-model board's lesson adapter: reads a question's "Explain it to me" lesson
 * (written and checked offline, src/data/teach/scripts.json), finds a shape a recipe
 * can teach from the lesson's own maths lines, builds the scene, and splices it into
 * the lesson (src/lib/living/lessonParts.ts):
 *   intro  the lesson's beats before its first bar picture (or first maths line) for
 *          this working, played as written;
 *   scene  the bar board;
 *   after  only when the question asks for more than the scene works out: the lesson's
 *          own beats from where it writes the scene's result.
 *
 * A Living lesson is returned only when every one of these holds:
 *   - the lesson's lines match a recipe exactly, and every number the recipe works out
 *     agrees with the line the lesson wrote;
 *   - the lesson does not write its answer before the working the scene replaces;
 *   - the scene's ringed value is the keyed answer, or the lesson itself writes that
 *     value and its own (offline-checked) ending takes it to the keyed answer;
 *   - the scene passes every truth rule (barProblems).
 * Otherwise null: the ordinary lesson plays. Total-cost, change and unit-conversion
 * questions keep their table lessons (owner decision); journeys keep theirs.
 * Nothing here grades, scores or saves, and nothing calls a model.
 */

import * as R from '../build/rational';
import type { Q } from '../build/rational';
import type { TeachBeat } from '@/lib/teach/types';
import { answeredAt, assembleLesson, close, keyedIs, numbersIn, type LivingLesson } from '../lessonParts';
import { num, numbersOf, ratOf } from './arith';
import { barProblems } from './checks';
import { buildBags, buildInterest, buildPercent, buildProportion, buildRatio, buildUnitCost, COUNT, RUPEES } from './recipes';
import type { BarScene, BarUnit } from './types';

/** Chapters (topic-tree nodes) the bar board serves: Grade 5 only for now. */
export const BAR_NODES: ReadonlySet<string> = new Set([
  'gr5_percentage', 'gr5_variation', 'gr5_measurement', 'gr5_interest', 'gr5_profitloss', 'gr5_speed',
]);

// ── Reading the lesson ───────────────────────────────────────────────────────

interface Line {
  beat: number;
  op: number;
  text: string;
}

/** The lesson's maths lines (not label lines), tidied: no thousands commas, one space around signs. */
function mathsLines(beats: TeachBeat[]): Line[] {
  const out: Line[] = [];
  beats.forEach((b, beat) => (b.board ?? []).forEach((op, i) => {
    if (op.op !== 'write' || op.label) return;
    const text = op.text
      .replace(/(\d),(\d{3})\b/g, '$1$2')
      .replace(/(\d),(\d{3})\b/g, '$1$2')
      .replace(/−|–/g, '−')
      .replace(/\s+/g, ' ')
      .trim();
    out.push({ beat, op: i, text });
  }));
  return out;
}

const N = '(\\d+(?:\\.\\d+)?)';
const re = (s: string) => new RegExp('^' + s.replace(/ /g, '\\s*') + '$');

function q(text: string): Q {
  return ratOf(text) as Q;
}

/** Every word the lesson says or writes before `upto` (its story). */
function storyText(beats: TeachBeat[], upto: number): string {
  const parts: string[] = [];
  for (const b of beats.slice(0, upto)) {
    parts.push(b.say);
    for (const op of b.board ?? []) if (op.op === 'write') parts.push(op.text);
  }
  return parts.join(' \n ');
}

/** Where the scene starts: the first bar picture after the last earlier maths line, else the line itself. */
function startFor(beats: TeachBeat[], lines: Line[], line: Line): { beat: number; op: number } {
  const before = lines.filter((l) => l.beat < line.beat || (l.beat === line.beat && l.op < line.op));
  const last = before.length > 0 ? before[before.length - 1].beat : -1;
  if (before.some((l) => l.beat === line.beat)) return { beat: line.beat, op: line.op };
  for (let i = last + 1; i < line.beat; i++) {
    if ((beats[i].board ?? []).some((op) => op.op === 'figure' && op.spec.kind === 'barModel')) return { beat: i, op: 0 };
  }
  return { beat: line.beat, op: line.op };
}

/** Numbers the child has heard or seen before the scene starts. */
function givensBefore(beats: TeachBeat[], start: { beat: number; op: number }): number[] {
  const nums = new Set<number>(numbersOf(storyText(beats, start.beat)));
  (beats[start.beat]?.board ?? []).forEach((op, i) => {
    if (i < start.op && op.op === 'write') numbersOf(op.text).forEach((n) => nums.add(n));
  });
  return Array.from(nums);
}

/** Bar names from the lesson's own picture, when it draws these two bars. Short enough for a phone. */
function barNames(beats: TeachBeat[], upto: number, counts: [number, number]): [string, string] | null {
  for (const b of beats.slice(0, upto + 1)) {
    for (const op of b.board ?? []) {
      if (op.op !== 'figure' || op.spec.kind !== 'barModel') continue;
      const bars = op.spec.bars;
      if (bars.length !== 2) continue;
      if (bars[0].segments.length !== counts[0] || bars[1].segments.length !== counts[1]) continue;
      const names = bars.map((x) => shortName(x.label ?? ''));
      if (names[0] && names[1] && names[0] !== names[1]) return [names[0], names[1]];
    }
  }
  return null;
}

function shortName(label: string): string | null {
  const t = label.replace(/[^A-Za-z ']/g, ' ').replace(/\s+/g, ' ').trim();
  if (!t) return null;
  const pick = t.length <= 8 ? t : t.split(' ')[0];
  if (pick.length < 2 || pick.length > 8) return null;
  return pick.charAt(0).toUpperCase() + pick.slice(1);
}

function moneyIn(text: string): boolean {
  return /₹|\bRs\.?|rupee/i.test(text);
}

// ── Matching shapes ──────────────────────────────────────────────────────────

interface Match {
  scene: BarScene | null;
  /** The maths line the scene starts from. */
  line: Line;
  /** The line where the lesson writes what the scene worked out (for a hand-back). */
  reached: Line;
  /** What the scene rings. */
  value: Q;
}

type Recipe = (beats: TeachBeat[], lines: Line[], id: string, keyed: string) => Match[];

const ratio: Recipe = (beats, lines, id, keyed) => {
  const out: Match[] = [];
  lines.forEach((l1, i) => {
    const m1 = re(`${N} \\+ ${N} = ${N}`).exec(l1.text);
    const l2 = lines[i + 1];
    const l3 = lines[i + 2];
    if (!m1 || !l2 || !l3) return;
    const a = Number(m1[1]);
    const b = Number(m1[2]);
    if (!Number.isInteger(a) || !Number.isInteger(b) || a + b !== Number(m1[3])) return;
    const m2 = re(`${N} ÷ ${a + b} = ${N}`).exec(l2.text);
    if (!m2) return;
    const total = q(m2[1]);
    const one = R.div(total, R.q(a + b));
    if (!R.eq(one, q(m2[2]))) return;
    const m3 = re(`${N} × ${N} = ${N}`).exec(l3.text);
    if (!m3) return;
    const [x, y, v] = [q(m3[1]), q(m3[2]), q(m3[3])];
    const k = R.eq(y, one) ? R.toNumber(x) : R.eq(x, one) ? R.toNumber(y) : NaN;
    if (k !== a && k !== b) return;
    const value = R.mul(R.q(k), one);
    if (!R.eq(value, v)) return;
    // It must be a ratio the lesson talks about, not any sum that happens to look like one.
    const told = storyText(beats, l3.beat + 1);
    if (!/ratio/i.test(told) && !new RegExp(`\\b${a}\\s*:\\s*${b}\\b`).test(told)) return;
    const start = startFor(beats, lines, l1);
    const names = barNames(beats, l3.beat, [a, b]) ?? ['First', 'Second'];
    const unit: BarUnit = keyedIs(keyed, R.toNumber(value)) && moneyIn(keyed) ? RUPEES : COUNT;
    const scene = buildRatio({ id, givens: givensBefore(beats, start), total, a, b, want: k === a ? 'a' : 'b', names, unit });
    out.push({ scene, line: l1, reached: l3, value });
  });
  return out;
};

/** "P% of N = … = V": per cent, base, value, and the route the lesson took (direct "N ÷ k"). */
function pctLine(text: string): { pct: number; base: Q; value: Q; direct: number | null } | null {
  const m = new RegExp(`^(\\d+)\\s*% of ${N} = (.+)$`).exec(text);
  if (!m) return null;
  const segs = m[3].split('=').map((s) => s.trim());
  const value = ratOf(segs[segs.length - 1]);
  if (!value) return null;
  const base = q(m[2]);
  const pct = Number(m[1]);
  const d = segs.length === 2 ? re(`${m[2].replace('.', '\\.')} ÷ (\\d+)`).exec(segs[0]) : null;
  return { pct, base, value, direct: d ? Number(d[1]) : null };
}

const percent: Recipe = (beats, lines, id, keyed) => {
  const out: Match[] = [];
  lines.forEach((l, i) => {
    const t = pctLine(l.text);
    if (!t) return;
    // The last of a run of per cent lines on the same base is the one asked for (10%, 5%, then 15%).
    const next = lines[i + 1];
    const nt = next ? pctLine(next.text) : null;
    if (nt && R.eq(nt.base, t.base)) return;
    if (!R.eq(R.div(R.mul(t.base, R.q(t.pct)), R.q(100)), t.value)) return;
    // The run's first line is where the working starts.
    let first = i;
    while (first > 0) {
      const pt = pctLine(lines[first - 1].text);
      if (!pt || !R.eq(pt.base, t.base)) break;
      first--;
    }
    // The route the lesson takes: "N ÷ k" straight away, or by quarters or halves, or by tens.
    const run = lines.slice(first, i + 1).map((x) => pctLine(x.text));
    const via = (p: number) => run.some((x) => x !== null && x.pct === p) && t.pct % p === 0;
    const k = t.direct !== null && t.direct * t.pct === 100 ? t.direct
      : t.pct === 25 || t.pct === 50 ? 100 / t.pct
      : via(25) ? 4 : via(50) ? 2 : 10;
    const B = num(t.base) as string;
    const V = num(t.value) as string;
    const story = storyText(beats, l.beat + 1);
    // Profit or loss: the next line puts the per cent on to the cost price, or takes it off.
    if (next) {
      const plus = re(`${B.replace('.', '\\.')} \\+ ${V.replace('.', '\\.')} = ${N}`).exec(next.text);
      const minus = re(`${B.replace('.', '\\.')} − ${V.replace('.', '\\.')} = ${N}`).exec(next.text);
      const kind = plus && /profit/i.test(story) ? 'profit' : minus && /\bloss\b/i.test(story) ? 'loss' : null;
      if (kind && /cost/i.test(story) && /selling/i.test(story + (beats[next.beat]?.say ?? ''))) {
        const sp = q(((plus ?? minus) as RegExpExecArray)[1]);
        const want = kind === 'profit' ? R.add(t.base, t.value) : R.sub(t.base, t.value);
        if (R.eq(sp, want)) {
          const start = startFor(beats, lines, lines[first]);
          const scene = buildPercent({ id, givens: givensBefore(beats, start), base: t.base, pct: t.pct, k, unit: RUPEES, kind });
          out.push({ scene, line: lines[first], reached: next, value: sp });
          return;
        }
      }
    }
    const start = startFor(beats, lines, lines[first]);
    const unit: BarUnit = keyedIs(keyed, R.toNumber(t.value)) && moneyIn(keyed) ? RUPEES : COUNT;
    const scene = buildPercent({ id, givens: givensBefore(beats, start), base: t.base, pct: t.pct, k, unit, kind: 'of' });
    out.push({ scene, line: lines[first], reached: l, value: t.value });
  });
  return out;
};

/** Principal, rate, years and interest from the lesson: its formula line, or its three steps (per cent, a year, all the years). */
function interestOf(lines: Line[]): { principal: Q; rate: number; years: number; interest: Q; at: number } | null {
  for (let i = 0; i < lines.length; i++) {
    const m = re(`${N} × (\\d+) × (\\d+) ÷ 100 = ${N}`).exec(lines[i].text);
    if (m) return { principal: q(m[1]), rate: Number(m[2]), years: Number(m[3]), interest: q(m[4]), at: i };
  }
  const [l1, l2, l3] = lines;
  const m1 = l1 && re(`${N} ÷ 100 = ${N}`).exec(l1.text);
  if (!m1 || !l2 || !l3) return null;
  const o = m1[2].replace('.', '\\.');
  const m2 = re(`${o} × (\\d+) = ${N}`).exec(l2.text) ?? re(`(\\d+) × ${o} = ${N}`).exec(l2.text);
  if (!m2) return null;
  const y = m2[2].replace('.', '\\.');
  const m3 = re(`${y} × (\\d+) = ${N}`).exec(l3.text) ?? re(`(\\d+) × ${y} = ${N}`).exec(l3.text);
  if (!m3) return null;
  return { principal: q(m1[1]), rate: Number(m2[1]), years: Number(m3[1]), interest: q(m3[2]), at: 2 };
}

const interest: Recipe = (beats, lines, id, keyed) => {
  const first = lines[0];
  const found = interestOf(lines);
  if (!first || !found) return [];
  const { principal, rate, years, interest: I } = found;
  if (!R.eq(R.div(R.mul(principal, R.q(rate * years)), R.q(100)), I)) return [];
  const P = num(principal) as string;
  if (!re(`${P} ÷ 100 = ${N}`).test(first.text)) return [];
  const story = storyText(beats, first.beat + 1);
  if (!new RegExp(`(^|[^\\d.])${rate}\\s*%`).test(story) || !/interest/i.test(story)) return [];
  if (!new RegExp(`(^|[^\\d.])${years}\\s*years?\\b`, 'i').test(story)) return [];
  const start = startFor(beats, lines, first);
  const givens = givensBefore(beats, start);
  const reached = lines[found.at];
  const amountLine = lines.slice(found.at + 1).find((x) => re(`${P} \\+ ${num(I)} = ${N}`).test(x.text));
  if (amountLine && keyedIs(keyed, R.toNumber(R.add(principal, I)))) {
    return [{ scene: buildInterest({ id, givens, principal, rate, years, ask: 'amount' }), line: first, reached: amountLine, value: R.add(principal, I) }];
  }
  // The interest: the keyed answer, or where the lesson's own ending takes over.
  return [{ scene: buildInterest({ id, givens, principal, rate, years, ask: 'interest' }), line: first, reached, value: I }];
};

const unitCost: Recipe = (beats, lines, id) => {
  const out: Match[] = [];
  lines.forEach((l1, i) => {
    const l2 = lines[i + 1];
    if (!l2) return;
    const m1 = re(`${N} ÷ (\\d+) = ${N}`).exec(l1.text);
    if (!m1) return;
    const total = q(m1[1]);
    const count = Number(m1[2]);
    const one = q(m1[3]);
    if (!R.eq(R.div(total, R.q(count)), one)) return;
    if (!re(`${count} × ${m1[3].replace('.', '\\.')} = ${m1[1].replace('.', '\\.')}`).test(l2.text)) return;
    // The whole working is the unit cost: the scene takes over from the lesson's first maths line.
    const from = lines[0];
    const story = storyText(beats, from.beat + 1);
    if (!moneyIn(story) || !/\bcosts?\b/i.test(story)) return;
    if (!new RegExp(`\\b${count}\\b`).test(story) || !new RegExp(`${m1[1]}\\b`).test(story)) return;
    if (/convert|\b(mm|cm|km|m|kg|g|ml|l)\b|litre|metre|gram|hour|minute|second|speed|dozen/i.test(story)) return;
    const start = startFor(beats, lines, from);
    out.push({ scene: buildUnitCost({ id, givens: givensBefore(beats, start), total, count, unit: RUPEES }), line: from, reached: l1, value: one });
  });
  return out;
};

const bags: Recipe = (beats, lines, id) => {
  const [l1, l2, l3] = lines;
  if (!l1 || !l2 || !l3) return [];
  const m1 = re('(\\d+) × 1000 = (\\d+)').exec(l1.text);
  const m2 = m1 && re(`${m1[2]} \\+ (\\d+) = (\\d+)`).exec(l2.text);
  const m3 = m2 && re(`${m2[2]} × (\\d+) = \\?`).exec(l3.text);
  if (!m1 || !m2 || !m3) return [];
  const kg = Number(m1[1]);
  const g = Number(m2[1]);
  const count = Number(m3[1]);
  if (kg * 1000 !== Number(m1[2]) || kg * 1000 + g !== Number(m2[2])) return [];
  const story = storyText(beats, l1.beat + 1);
  if (!/bag/i.test(story) || !/gram|\bg\b/i.test(story)) return [];
  const start = startFor(beats, lines, l1);
  const total = R.q((kg * 1000 + g) * count);
  // The lesson's own last line is the total.
  const last = lines[lines.length - 1];
  if (!last || numbersIn(last.text).pop() !== R.toNumber(total)) return [];
  return [{ scene: buildBags({ id, givens: givensBefore(beats, start), kg, g, count }), line: l1, reached: last, value: total }];
};

const proportion: Recipe = (beats, lines, id) => {
  const [l1, l2] = lines;
  if (!l1 || !l2) return [];
  const story = storyText(beats, l1.beat + 1);
  const r = /(\d+)\s*:\s*(\d+)\s*=\s*(\d+(?:\.\d+)?)\s*:\s*x\b/.exec(story);
  if (!r) return [];
  const a = Number(r[1]);
  const b = Number(r[2]);
  const c = q(r[3]);
  const m1 = re(`${r[3].replace('.', '\\.')} ÷ ${a} = ${N}`).exec(l1.text);
  if (!m1) return [];
  const one = q(m1[1]);
  if (!R.eq(R.div(c, R.q(a)), one)) return [];
  const m2 = re(`${b} × ${m1[1].replace('.', '\\.')} = ${N}`).exec(l2.text);
  if (!m2 || !R.eq(R.mul(one, R.q(b)), q(m2[1]))) return [];
  const start = startFor(beats, lines, l1);
  return [{ scene: buildProportion({ id, givens: givensBefore(beats, start), a, b, c }), line: l1, reached: l2, value: q(m2[1]) }];
};

const RECIPES: Recipe[] = [interest, bags, proportion, unitCost, percent, ratio];

// ── Splicing ─────────────────────────────────────────────────────────────────

export function barFromLesson(questionId: string, beats: TeachBeat[], correctOptionText: string): LivingLesson<BarScene> | null {
  return attempt(questionId, beats, correctOptionText, () => undefined);
}

/** Why the board made no scene for this lesson (for coverage reports and the tests), or null when it made one. */
export function whyNotBar(questionId: string, beats: TeachBeat[], correctOptionText: string): string | null {
  const reasons: string[] = [];
  const lesson = attempt(questionId, beats, correctOptionText, (r) => reasons.push(r));
  return lesson ? null : reasons.length > 0 ? reasons.join(' | ') : 'no recipe matches the lesson';
}

function attempt(
  questionId: string,
  beats: TeachBeat[],
  correctOptionText: string,
  why: (reason: string) => void,
): LivingLesson<BarScene> | null {
  const lines = mathsLines(beats);
  if (lines.length === 0) return null;
  const answered = answeredAt(beats);
  const answers = numbersIn(correctOptionText);
  for (const recipe of RECIPES) {
    for (const m of recipe(beats, lines, questionId, correctOptionText)) {
      const name = `${recipe.name} at "${m.line.text}"`;
      if (!m.scene) { why(`${name}: the recipe refused (untidy value or no room)`); continue; }
      const start = startFor(beats, lines, m.line);
      // A lesson that writes its answer before this working: the working is a side note.
      if (answered >= 0 && answered < m.line.beat) { why(`${name}: the lesson answers first`); continue; }
      let lesson: LivingLesson<BarScene>;
      if (keyedIs(correctOptionText, R.toNumber(m.value))) {
        lesson = assembleLesson(beats, m.scene, start);
      } else {
        // The lesson takes it from the scene's value to the keyed answer itself.
        const reached = m.reached.beat;
        const last = answers[answers.length - 1];
        if (reached < start.beat
          || (reached >= beats.length - 1 && !(last !== undefined && close(last, R.toNumber(m.value))))
          || (answered >= 0 && answered <= reached)) {
          why(`${name}: ${num(m.value)} is not the keyed answer and the lesson does not carry on from it`);
          continue;
        }
        lesson = assembleLesson(beats, m.scene, start, reached);
        if (lesson.after.length === 0) { why(`${name}: nothing after the scene`); continue; }
      }
      const problems = barProblems(lesson.scene);
      if (problems.length > 0) { why(`${name}: ${problems.join('; ')}`); continue; }
      return lesson;
    }
  }
  return null;
}
