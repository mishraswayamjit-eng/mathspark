/**
 * The unit ladder's lesson adapter: reads a question's "Explain it to me" lesson (written and
 * checked offline, src/data/teach/scripts.json), finds a shape a recipe can teach from the
 * lesson's own maths lines, builds the scene (build.ts) and splices it into the lesson
 * (src/lib/living/lessonParts.ts), as the bar board does.
 *
 * Shapes (design B2):
 *   convert     the question's given line "N u1 = ? u2" and the first maths line "N ÷ f = M"
 *               (or × f), one rung apart
 *   containers  "L litres", "Each glass: g ml", first line "L × 1000 = X", then the lesson's
 *               route: per litre ("g × k = 1000", "L × k = n"), sharing ("X ÷ g = a ÷ b",
 *               "a ÷ b = n"), or with some left over ("X = g × q + r")
 *   prelude     the lesson's first maths line changes one unit ("2 × 100 = 200", "80 ÷ 10 = 8"
 *               and "50 ÷ 10 = 5"), or joins a mixed amount ("1000 + 350 = 1350" for
 *               "1 kg 350 g"); the scene hands back to the lesson there
 *
 * A Living lesson is returned only when every value the scene works out agrees with the line
 * the lesson wrote, the lesson does not answer first, the scene ends on the keyed answer (or
 * hands back to a lesson that carries on), and the scene passes every truth rule
 * (ladderProblems). Clocks, calendars and "None of these" are refused before any reading.
 *
 * The board is tried after the bar board, so it only ever sees questions the bar board left.
 * Nothing here grades, scores or saves, and nothing calls a model. Client-safe.
 */

import * as R from '../build/rational';
import type { Q } from '../build/rational';
import type { TeachBeat } from '@/lib/teach/types';
import { answeredAt, assembleLesson, close, keyedIs, numbersIn, type LivingLesson } from '../lessonParts';
import { ledgerValue, numbersOf } from '../bar/arith';
import { LADDERS, UNIT_WORD, factorBetween, familyOf, rungIndex, unitFromWord, type UnitId } from '../units';
import { num } from '../ratio/format';
import { givensBefore, labelLines, lit, mathsLines, N, q, questionText, re, startFor, type Line } from '../ratio/read';
import { buildChange, buildContainers, buildConvert, buildJoin } from './build';
import { isGrade4Question } from '../expr/grade4';
import { ladderProblems } from './checks';
import type { LadderScene } from './types';

/**
 * Owner decision reversed by the lead on 29 Dec 2026 (DECISIONS.md): the 12 unit conversions
 * and the 15 "how many glasses" questions in gr5_measurement are taught on the ladder. Set to
 * false to give them back to their own lessons (the preludes stay).
 */
export const SERVE_UNIT_CONVERSIONS = true;

const MEASUREMENT = 'gr5_measurement';

/** Chapters the unit ladder serves. */
export const LADDER_NODES: ReadonlySet<string> = new Set([MEASUREMENT]);

interface Ctx {
  beats: TeachBeat[];
  lines: Line[];
  labels: Line[];
  question: string;
  id: string;
}

interface Match {
  name: string;
  scene: LadderScene | null;
  from: Line;
  reached: Line;
  value: Q;
}

type Reader = (ctx: Ctx) => Match[];

/** Clock times, calendars, days of the week: never this board's. */
const CLOCKS = /a\.m\.|p\.m\.|o'clock|\bclocks?\b|\bwatch\b|calendar|midnight|\bnoon\b|\b(January|February|March|April|May|June|July|August|September|October|November|December|Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday)\b/i;

const STEP_FACTORS = new Set([10, 100, 1000]);

function sum(text: string, op: '×' | '÷' | '+'): [Q, Q, Q] | null {
  const sign = op === '×' ? '×' : op === '÷' ? '÷' : '\\+';
  const m = re(`${N} ${sign} ${N} = ${N}`).exec(text);
  if (!m || !ledgerValue(text)) return null;
  return [q(m[1]), q(m[2]), q(m[3])];
}

const t = (v: Q) => num(v) as string;

/** The unit right after the number in the text ("25 cm" → cm), every place it appears. */
function unitsAfter(text: string, v: Q): UnitId[] {
  const out: UnitId[] = [];
  const r = new RegExp(`(?<![\\d.,])${lit(t(v))}(?![\\d]|\\.\\d) ?${UNIT_WORD}\\b`, 'gi');
  let m: RegExpExecArray | null;
  while ((m = r.exec(text)) !== null) {
    const u = unitFromWord(m[1]);
    if (u) out.push(u);
  }
  return out;
}

function mentionsUnit(text: string, u: UnitId): boolean {
  const r = new RegExp(`\\d ?${UNIT_WORD}\\b`, 'gi');
  let m: RegExpExecArray | null;
  while ((m = r.exec(text)) !== null) if (unitFromWord(m[1]) === u) return true;
  return false;
}

/** The rung one step from `u` with this factor, in the move's direction, or null. */
function neighbour(u: UnitId, f: number, down: boolean): UnitId | null {
  const lad = LADDERS[familyOf(u)];
  const i = rungIndex(u) + (down ? 1 : -1);
  if (i < 0 || i >= lad.rungs.length) return null;
  const v = lad.rungs[i].unit;
  return factorBetween(down ? u : v, down ? v : u) === f ? v : null;
}

/**
 * Where the scene starts: the lesson's table picture before the line (a conversion's fact
 * beat), else the beat of the line itself, from its first op. Never beat 0, which tells the
 * story (a bar picture there is the story's, not the working's).
 */
function ladderStart(beats: TeachBeat[], lines: Line[], line: Line): { beat: number; op: number } {
  const s = startFor(beats, lines, line);
  if (s.beat === 0 || s.beat === line.beat) return { beat: line.beat, op: 0 };
  return s;
}

function givensFor(ctx: Ctx, start: { beat: number; op: number }): number[] {
  return Array.from(new Set([...givensBefore(ctx.beats, start), ...numbersOf(ctx.question)]));
}

// ── Readers ──────────────────────────────────────────────────────────────────

const convert: Reader = (ctx) => {
  const given = ctx.labels.find((l) => l.beat === 0 && new RegExp(`^${N} ?${UNIT_WORD} = \\? ?${UNIT_WORD}$`, 'i').test(l.text));
  if (!given) return [];
  const g = new RegExp(`^${N} ?${UNIT_WORD} = \\? ?${UNIT_WORD}$`, 'i').exec(given.text) as RegExpExecArray;
  const from = unitFromWord(g[2]);
  const to = unitFromWord(g[3]);
  const first = ctx.lines[0];
  if (!from || !to || !first) return [];
  const Nv = q(g[1]);
  const line = sum(first.text, '÷') ?? sum(first.text, '×');
  if (!line || !R.eq(line[0], Nv)) return [];
  const up = rungIndex(from) > rungIndex(to);
  if ((first.text.includes('÷')) !== up) return [];
  const f = up ? factorBetween(to, from) : factorBetween(from, to);
  if (f === null || !R.eq(line[1], R.q(f))) return [];
  const start = ladderStart(ctx.beats, ctx.lines, first);
  const scene = buildConvert({ id: ctx.id, from, to, value: Nv, givens: givensFor(ctx, start) });
  if (scene && !R.eq(scene.answer.value, line[2])) return [{ name: 'convert', scene: null, from: first, reached: first, value: line[2] }];
  return [{ name: 'convert', scene, from: first, reached: first, value: line[2] }];
};

const containers: Reader = (ctx) => {
  const litres = new RegExp(`\\b([A-Za-z]+): ?${N} ?litres?\\b`, 'i').exec(ctx.question);
  const glass = new RegExp(`Each ([A-Za-z]+): ?${N} ?ml\\b`, 'i').exec(ctx.question);
  const first = ctx.lines[0];
  if (!litres || !glass || !first) return [];
  const L = q(litres[2]);
  const g = q(glass[2]);
  const down = sum(first.text, '×');
  if (!down || !R.eq(down[0], L) || !R.eq(down[1], R.q(1000))) return [];
  const X = down[2];
  const start = ladderStart(ctx.beats, ctx.lines, first);
  const base = { id: ctx.id, container: litres[1].toLowerCase(), glassName: glass[1].toLowerCase(), litres: L, glass: g, givens: givensFor(ctx, start) };
  const after = ctx.lines.slice(1);
  const find = (test: (l: Line) => unknown) => after.find(test);

  // Per litre: "g × k = 1000" and "L × k = n".
  const perK = find((l) => { const s = sum(l.text, '×'); return s && R.eq(s[0], g) && R.eq(s[2], R.q(1000)); });
  if (perK) {
    const k = (sum(perK.text, '×') as [Q, Q, Q])[1];
    const tot = find((l) => { const s = sum(l.text, '×'); return s && R.eq(s[0], L) && R.eq(s[1], k); });
    if (!tot) return [];
    const n = (sum(tot.text, '×') as [Q, Q, Q])[2];
    const scene = buildContainers({ ...base, route: 'perLitre' });
    return [{ name: 'containers per litre', scene: scene && R.eq(scene.answer.value, n) ? scene : null, from: first, reached: tot, value: n }];
  }
  // Sharing the millilitres: "X ÷ g = a ÷ b".
  const cancel = find((l) => re(`${lit(t(X))} ÷ ${lit(t(g))} = ${N} ÷ ${N}`).test(l.text));
  if (!cancel) return [];
  const cm = re(`${lit(t(X))} ÷ ${lit(t(g))} = ${N} ÷ ${N}`).exec(cancel.text) as RegExpExecArray;
  const a = q(cm[1]);
  const b = q(cm[2]);
  const rest = find((l) => re(`${lit(t(X))} = ${lit(t(g))} × ${N} \\+ ${N}`).test(l.text) && ledgerValue(l.text.replace(/^(\S+) = (.*)$/, '$2 = $1')) !== null);
  if (rest) {
    const rm = re(`${lit(t(X))} = ${lit(t(g))} × ${N} \\+ ${N}`).exec(rest.text) as RegExpExecArray;
    const qv = q(rm[1]);
    const scene = buildContainers({ ...base, route: 'leftover', simpler: [a, b] });
    return [{ name: 'containers with some left over', scene: scene && R.eq(scene.answer.value, qv) && scene.fill && R.eq(scene.fill.left, q(rm[2])) ? scene : null, from: first, reached: rest, value: qv }];
  }
  const share = find((l) => { const s = sum(l.text, '÷'); return s && R.eq(s[0], a) && R.eq(s[1], b); });
  if (!share) return [];
  const n = (sum(share.text, '÷') as [Q, Q, Q])[2];
  const scene = buildContainers({ ...base, route: 'share', simpler: [a, b] });
  return [{ name: 'containers, sharing the millilitres', scene: scene && R.eq(scene.answer.value, n) ? scene : null, from: first, reached: share, value: n }];
};

/**
 * Grade 4 wording of the glasses shape (Release 4.1): the given line "15 litres. Glasses of 250 ml.
 * How many?", the container named in the lesson's opening sentence ("We have a drum with 15 litres",
 * "A tank holds 10 litres"), then the per-litre route as Grade 4 writes it: "15 × 1000 = 15000",
 * "4 × 250 = 1000" (either order), "15 × 4 = 60". Same recipe and truth rules as `containers`;
 * only the words it reads differ. Grade 4 ids only, so no Grade 5 lesson is read differently.
 */
const G4_GLASSES = `${N} ?litres?\\. Glasses of ${N} ?ml\\. How many\\?`;
const G4_CONTAINER = /\b(?:a|the) (drum|tank|bottle|jug|bucket|can|pot)\b/i;

const containersG4: Reader = (ctx) => {
  if (!isGrade4Question(ctx.id)) return [];
  const given = ctx.labels.find((l) => l.beat === 0 && re(G4_GLASSES).test(l.text));
  const named = G4_CONTAINER.exec(ctx.beats[0]?.say ?? '');
  const first = ctx.lines[0];
  if (!given || !named || !first) return [];
  const gm = re(G4_GLASSES).exec(given.text) as RegExpExecArray;
  const L = q(gm[1]);
  const g = q(gm[2]);
  // The opening sentence names the same litres it puts in the container.
  if (!new RegExp(`\\b${lit(t(L))} litres?\\b`, 'i').test(ctx.beats[0]?.say ?? '')) return [];
  const down = sum(first.text, '×');
  if (!down || !R.eq(down[0], L) || !R.eq(down[1], R.q(1000))) return [];
  const start = ladderStart(ctx.beats, ctx.lines, first);
  const base = { id: ctx.id, container: named[1].toLowerCase(), glassName: 'glass', litres: L, glass: g, givens: givensFor(ctx, start) };
  const after = ctx.lines.slice(1);
  // Per litre: "k × g = 1000" or "g × k = 1000", then "L × k = n".
  let k: Q | null = null;
  for (const l of after) {
    const x = sum(l.text, '×');
    if (!x || !R.eq(x[2], R.q(1000))) continue;
    if (R.eq(x[1], g)) k = x[0];
    else if (R.eq(x[0], g)) k = x[1];
    if (k) break;
  }
  if (!k) return [];
  const per = k;
  const tot = after.find((l) => { const x = sum(l.text, '×'); return x && R.eq(x[0], L) && R.eq(x[1], per); });
  if (!tot) return [];
  const n = (sum(tot.text, '×') as [Q, Q, Q])[2];
  const scene = buildContainers({ ...base, route: 'perLitre' });
  return [{ name: 'containers per litre (Grade 4 words)', scene: scene && R.eq(scene.answer.value, n) ? scene : null, from: first, reached: tot, value: n }];
};

/** A lesson of a held shape (a conversion, or glasses from litres): never a prelude, so the switch holds it whole. */
function heldShape(ctx: Ctx): boolean {
  return ctx.labels.some((l) => l.beat === 0 && new RegExp(`^${N} ?${UNIT_WORD} = \\? ?${UNIT_WORD}$`, 'i').test(l.text))
    || new RegExp(`Each ([A-Za-z]+): ?${N} ?ml\\b`, 'i').test(ctx.question);
}

const change: Reader = (ctx) => {
  const first = ctx.lines[0];
  if (!first || heldShape(ctx)) return [];
  const s = sum(first.text, '×') ?? sum(first.text, '÷');
  if (!s || s[1].d !== 1 || !STEP_FACTORS.has(s[1].n)) return [];
  const down = first.text.includes('×');
  const f = s[1].n;
  const units = unitsAfter(ctx.question, s[0]);
  for (const from of units) {
    const to = neighbour(from, f, down);
    if (!to || !mentionsUnit(ctx.question, to)) continue;
    const values = [s[0]];
    let reached = first;
    const second = ctx.lines[1];
    if (second && second.beat === first.beat) {
      const s2 = sum(second.text, down ? '×' : '÷');
      if (s2 && R.eq(s2[1], s[1]) && unitsAfter(ctx.question, s2[0]).includes(from)) { values.push(s2[0]); reached = second; }
    }
    const start = ladderStart(ctx.beats, ctx.lines, first);
    const scene = buildChange({ id: ctx.id, values, from, to, givens: givensFor(ctx, start) });
    const value = values.length === 2 ? (sum(reached.text, down ? '×' : '÷') as [Q, Q, Q])[2] : s[2];
    return [{ name: values.length === 2 ? 'prelude: two changes of unit' : 'prelude: one change of unit', scene: scene && R.eq(scene.answer.value, value) ? scene : null, from: first, reached, value }];
  }
  return [];
};

const join: Reader = (ctx) => {
  const first = ctx.lines[0];
  if (!first || heldShape(ctx)) return [];
  const s = sum(first.text, '+');
  if (!s) return [];
  const mixed = new RegExp(`(?<![\\d.,])${N} ?${UNIT_WORD} ${N} ?${UNIT_WORD}\\b`, 'gi');
  let m: RegExpExecArray | null;
  while ((m = mixed.exec(ctx.question)) !== null) {
    const u1 = unitFromWord(m[2]);
    const u2 = unitFromWord(m[4]);
    if (!u1 || !u2 || familyOf(u1) !== familyOf(u2)) continue;
    const f = factorBetween(u1, u2);
    if (f === null || rungIndex(u2) - rungIndex(u1) !== 1) continue;
    const a = q(m[1]);
    const c = q(m[3]);
    if (!R.eq(R.mul(a, R.q(f)), s[0]) || !R.eq(c, s[1])) continue;
    const start = ladderStart(ctx.beats, ctx.lines, first);
    const scene = buildJoin({ id: ctx.id, big: { value: a, unit: u1 }, small: { value: c, unit: u2 }, givens: givensFor(ctx, start) });
    return [{ name: 'prelude: a mixed amount joined', scene: scene && R.eq(scene.answer.value, s[2]) ? scene : null, from: first, reached: first, value: s[2] }];
  }
  return [];
};

const HELD: Reader[] = [convert, containers, containersG4];
const PRELUDES: Reader[] = [join, change];

// ── Splicing ─────────────────────────────────────────────────────────────────

export function ladderFromLessonWith(opts: { serveUnitConversions: boolean }) {
  return (questionId: string, beats: TeachBeat[], correctOptionText: string, node?: string): LivingLesson<LadderScene> | null =>
    attempt(questionId, beats, correctOptionText, node, opts, () => undefined);
}

export const ladderFromLesson = ladderFromLessonWith({ serveUnitConversions: SERVE_UNIT_CONVERSIONS });

/** Why the board made no scene for this lesson (for coverage reports and the tests), or null when it made one. */
export function whyNotLadder(questionId: string, beats: TeachBeat[], correctOptionText: string, node?: string, opts = { serveUnitConversions: SERVE_UNIT_CONVERSIONS }): string | null {
  const reasons: string[] = [];
  const lesson = attempt(questionId, beats, correctOptionText, node, opts, (r) => reasons.push(r));
  return lesson ? null : reasons.length > 0 ? reasons.join(' | ') : 'no shape matches the lesson';
}

function attempt(
  questionId: string,
  beats: TeachBeat[],
  correctOptionText: string,
  node: string | undefined,
  opts: { serveUnitConversions: boolean },
  why: (reason: string) => void,
): LivingLesson<LadderScene> | null {
  if (node !== undefined && node !== MEASUREMENT) return null;
  if (/none of these|all of these|data inadequate|cannot be determined/i.test(correctOptionText)) { why('the key is not a number'); return null; }
  if (/\d:\d\d/.test(correctOptionText)) { why('the key is a clock time'); return null; }
  const lines = mathsLines(beats);
  if (lines.length === 0) return null;
  const ctx: Ctx = { beats, lines, labels: labelLines(beats), question: questionText(beats), id: questionId };
  if (CLOCKS.test(ctx.question)) { why('a clock or calendar story (never this board)'); return null; }
  const answered = answeredAt(beats);
  const answers = numbersIn(correctOptionText);
  const readers = [...(opts.serveUnitConversions ? HELD : []), ...PRELUDES];
  for (const reader of readers) {
    for (const m of reader(ctx)) {
      const name = `${m.name} at "${m.from.text}"`;
      if (!m.scene) { why(`${name}: the recipe refused (untidy value, a step it cannot draw, or a value that disagrees with the lesson)`); continue; }
      const start = ladderStart(beats, lines, m.from);
      if (answered >= 0 && answered < m.from.beat) { why(`${name}: the lesson answers first`); continue; }
      let lesson: LivingLesson<LadderScene>;
      if (m.scene.shape !== 'prelude' && keyedIs(correctOptionText, R.toNumber(m.value))) {
        lesson = assembleLesson(beats, m.scene, start);
      } else if (m.scene.shape === 'prelude') {
        const reached = m.reached.beat;
        const last = answers[answers.length - 1];
        if (reached < start.beat
          || (reached >= beats.length - 1 && !(last !== undefined && close(last, R.toNumber(m.value))))
          || (answered >= 0 && answered <= reached)) {
          why(`${name}: the lesson does not carry on from ${num(m.value)}`);
          continue;
        }
        lesson = assembleLesson(beats, m.scene, start, reached);
        if (lesson.after.length === 0) { why(`${name}: nothing after the scene`); continue; }
      } else {
        why(`${name}: ${num(m.value)} is not the keyed answer`);
        continue;
      }
      const problems = ladderProblems(lesson.scene);
      if (problems.length > 0) { why(`${name}: ${problems.join('; ')}`); continue; }
      return lesson;
    }
  }
  return null;
}
