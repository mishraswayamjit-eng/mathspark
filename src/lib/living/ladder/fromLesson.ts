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
 * Grade 4 (release 4.3), tried only for Grade 4 question ids and only after every shape above:
 *   joinUpG4    "18 kg 84 g = ? kg": "84 ÷ 1000 = 0.084", "18 + 0.084 = 18.084"; ends on the key
 *   splitG4     "2.5 kg = ? kg ? g": "2.5 = 2 + 0.5", "0.5 × 1000 = 500"; ends on "2 kg 500 g"
 *   joinG4      a mixed amount joined with the change written first ("3 × 1000 = 3000", "3000 +
 *               450 = 3450"); hands back after those two steps
 *   convertG4   a one-rung conversion whose sum is not the first maths line
 *   convert2G4  a conversion two rungs apart, one step at a time ("2 × 60 = 120", "120 × 60 = 7200")
 * and the Grade 4 glasses read cups, bottles and mugs too, and "X ÷ g = n" after the per-litre line.
 * With the registry's `accept` (Grade 4 only), a lesson the Grade 4 gate would refuse (a one-step
 * prelude) gives way to the next reader.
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
import { buildChange, buildContainers, buildConvert, buildConvert2, buildJoin, buildJoinUp, buildSplit } from './build';
import { isGrade4Question } from '../expr/grade4';
import { ladderProblems } from './checks';
import type { LessonAccept } from '../registry';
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
  /** Grade 4 'mixed' answers written in two units ("2 kg 500 g"): the key's numbers, in order. */
  key?: number[];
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
const G4_GLASSES = `${N} ?litres?\\. (Glasses|Cups|Bottles|Mugs) of ${N} ?ml\\. How many\\?`;
const G4_VESSEL: Record<string, string> = { Glasses: 'glass', Cups: 'cup', Bottles: 'bottle', Mugs: 'mug' };
const G4_CONTAINER = /\b(?:a|the) (drum|tank|bottle|jug|bucket|can|pot)\b/i;

const containersG4: Reader = (ctx) => {
  if (!isGrade4Question(ctx.id)) return [];
  const given = ctx.labels.find((l) => l.beat === 0 && re(G4_GLASSES).test(l.text));
  const named = G4_CONTAINER.exec(ctx.beats[0]?.say ?? '');
  const first = ctx.lines[0];
  if (!given || !named || !first) return [];
  const gm = re(G4_GLASSES).exec(given.text) as RegExpExecArray;
  const L = q(gm[1]);
  const g = q(gm[3]);
  const vessel = G4_VESSEL[gm[2]];
  // The opening sentence names the same litres it puts in the container.
  if (!new RegExp(`\\b${lit(t(L))} litres?\\b`, 'i').test(ctx.beats[0]?.say ?? '')) return [];
  const down = sum(first.text, '×');
  if (!down || !R.eq(down[0], L) || !R.eq(down[1], R.q(1000))) return [];
  const start = ladderStart(ctx.beats, ctx.lines, first);
  const base = { id: ctx.id, container: named[1].toLowerCase(), glassName: vessel, litres: L, glass: g, givens: givensFor(ctx, start) };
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
  if (!k) {
    // With some left over: "20000 ÷ 300 = 200 ÷ 3", then "300 × 66 = 19800", "20000 − 19800 = 200".
    const X = down[2];
    const cancelRe = re(`${lit(t(X))} ÷ ${lit(t(g))} = ${N} ÷ ${N}`);
    const cancel = after.find((l) => cancelRe.test(l.text));
    if (!cancel) return [];
    const cm = cancelRe.exec(cancel.text) as RegExpExecArray;
    const usedLine = after.find((l) => { const x = sum(l.text, '×'); return x && R.eq(x[0], g) && l.beat >= cancel.beat; });
    if (!usedLine) return [];
    const [, qv, used] = sum(usedLine.text, '×') as [Q, Q, Q];
    const leftRe = re(`${lit(t(X))} − ${lit(t(used))} = ${N}`);
    const leftLine = after.find((l) => leftRe.test(l.text) && ledgerValue(l.text) !== null);
    if (!leftLine) return [];
    const r = q((leftRe.exec(leftLine.text) as RegExpExecArray)[1]);
    const scene = buildContainers({ ...base, route: 'leftover', simpler: [q(cm[1]), q(cm[2])] });
    const ok = scene && R.eq(scene.answer.value, qv) && scene.fill && R.eq(scene.fill.left, r);
    return [{ name: 'containers with some left over (Grade 4 words)', scene: ok ? scene : null, from: first, reached: leftLine, value: qv }];
  }
  const per = k;
  const tot = after.find((l) => { const x = sum(l.text, '×'); return x && R.eq(x[0], L) && R.eq(x[1], per); });
  if (tot) {
    const n = (sum(tot.text, '×') as [Q, Q, Q])[2];
    const scene = buildContainers({ ...base, route: 'perLitre' });
    return [{ name: 'containers per litre (Grade 4 words)', scene: scene && R.eq(scene.answer.value, n) ? scene : null, from: first, reached: tot, value: n }];
  }
  // Or, once a litre's glasses are known, the millilitres shared out: "10000 ÷ 125 = 80".
  const X = down[2];
  const share = after.find((l) => { const x = sum(l.text, '÷'); return x && R.eq(x[0], X) && R.eq(x[1], g); });
  if (!share) return [];
  const n = (sum(share.text, '÷') as [Q, Q, Q])[2];
  const scene = buildContainers({ ...base, route: 'perLitre', total: 'share' });
  return [{ name: 'containers per litre, then shared (Grade 4 words)', scene: scene && R.eq(scene.answer.value, n) ? scene : null, from: first, reached: share, value: n }];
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

// ── Grade 4 readers (tried only for Grade 4 questions, after every reader above) ──
// Hours, minutes and seconds one step apart are the time board's (it teaches "6 hours 22 minutes =
// ? minutes" on a clock face), so these readers leave the time ladder alone; only a conversion two
// steps apart, which the time board does not teach, is read on it (convert2G4).

/** The time ladder: not for the one-step Grade 4 readers (see above). */
const timeLadder = (u: UnitId) => familyOf(u) === 'time';

/**
 * Grade 4: a mixed amount written in its big unit, "18 kg 84 g = ? kg", in the lesson's route:
 * "84 ÷ 1000 = 0.084", then "18 + 0.084 = 18.084". Ends on the key.
 */
const joinUpG4: Reader = (ctx) => {
  if (!isGrade4Question(ctx.id)) return [];
  const shape = `${N} ?${UNIT_WORD} ${N} ?${UNIT_WORD} = \\? ?${UNIT_WORD}`;
  const given = ctx.labels.find((l) => l.beat === 0 && re(shape).test(l.text));
  if (!given) return [];
  const g = re(shape).exec(given.text) as RegExpExecArray;
  const u1 = unitFromWord(g[2]);
  const u2 = unitFromWord(g[4]);
  if (!u1 || !u2 || unitFromWord(g[5]) !== u1 || familyOf(u1) !== familyOf(u2) || timeLadder(u1) || rungIndex(u2) - rungIndex(u1) !== 1) return [];
  const f = factorBetween(u1, u2) as number;
  const a = q(g[1]);
  const c = q(g[3]);
  const i = ctx.lines.findIndex((l) => { const x = sum(l.text, '÷'); return x && R.eq(x[0], c) && R.eq(x[1], R.q(f)); });
  if (i < 0) return [];
  const from = ctx.lines[i];
  const v = (sum(from.text, '÷') as [Q, Q, Q])[2];
  const joined = ctx.lines.slice(i + 1).find((l) => { const x = sum(l.text, '+'); return x && R.eq(x[0], a) && R.eq(x[1], v); });
  if (!joined) return [];
  const w = (sum(joined.text, '+') as [Q, Q, Q])[2];
  const start = ladderStart(ctx.beats, ctx.lines, from);
  const scene = buildJoinUp({ id: ctx.id, big: { value: a, unit: u1 }, small: { value: c, unit: u2 }, givens: givensFor(ctx, start) });
  return [{ name: 'a mixed amount in the big unit (Grade 4)', scene: scene && R.eq(scene.answer.value, w) ? scene : null, from, reached: joined, value: w }];
};

/**
 * Grade 4: a decimal amount written as a mixed one, "2.5 kg = ? kg ? g", in the lesson's route:
 * "2.5 = 2 + 0.5", then "0.5 × 1000 = 500". Ends on the key, which must say "2 kg 500 g".
 */
const splitG4: Reader = (ctx) => {
  if (!isGrade4Question(ctx.id)) return [];
  const shape = `${N} ?${UNIT_WORD} = \\? ?${UNIT_WORD} \\? ?${UNIT_WORD}`;
  const given = ctx.labels.find((l) => l.beat === 0 && re(shape).test(l.text));
  if (!given) return [];
  const g = re(shape).exec(given.text) as RegExpExecArray;
  const u1 = unitFromWord(g[2]);
  const u2 = unitFromWord(g[4]);
  if (!u1 || !u2 || unitFromWord(g[3]) !== u1 || familyOf(u1) !== familyOf(u2) || timeLadder(u1) || rungIndex(u2) - rungIndex(u1) !== 1) return [];
  const f = factorBetween(u1, u2) as number;
  const x = q(g[1]);
  const splitLine = ctx.lines.find((l) => re(`${lit(t(x))} = ${N} \\+ ${N}`).test(l.text));
  if (!splitLine) return [];
  const sm = re(`${lit(t(x))} = ${N} \\+ ${N}`).exec(splitLine.text) as RegExpExecArray;
  const whole = q(sm[1]);
  const part = q(sm[2]);
  if (!R.eq(R.add(whole, part), x)) return [];
  const down = ctx.lines.find((l) => { const s = sum(l.text, '×'); return s && R.eq(s[0], part) && R.eq(s[1], R.q(f)); });
  if (!down || down.beat < splitLine.beat) return [];
  const small = (sum(down.text, '×') as [Q, Q, Q])[2];
  const start = ladderStart(ctx.beats, ctx.lines, splitLine);
  const scene = buildSplit({ id: ctx.id, value: x, big: u1, small: u2, givens: givensFor(ctx, start) });
  const ok = scene && R.eq(scene.answer.value, small) && scene.lines[0].frames.some((fr) => fr.split && R.eq(fr.split.into[0].value, whole));
  return [{ name: 'a decimal amount as a mixed one (Grade 4)', scene: ok ? scene : null, from: splitLine, reached: down, value: small, key: [R.toNumber(whole), R.toNumber(small)] }];
};

/**
 * Grade 4: a mixed amount joined in the small unit when the lesson writes the change first, "3 × 1000
 * = 3000", then "3000 + 450 = 3450" (the Grade 5 reader `join` wants the sum first). Same recipe;
 * hands back to the lesson after those two steps.
 */
const joinG4: Reader = (ctx) => {
  if (!isGrade4Question(ctx.id)) return [];
  const [first, second] = ctx.lines;
  if (!first || !second) return [];
  const s1 = sum(first.text, '×');
  const s2 = sum(second.text, '+');
  if (!s1 || !s2 || !R.eq(s2[0], s1[2])) return [];
  const mixed = new RegExp(`(?<![\\d.,])${N} ?${UNIT_WORD} ${N} ?${UNIT_WORD}\\b`, 'gi');
  let m: RegExpExecArray | null;
  while ((m = mixed.exec(ctx.question)) !== null) {
    const u1 = unitFromWord(m[2]);
    const u2 = unitFromWord(m[4]);
    if (!u1 || !u2 || familyOf(u1) !== familyOf(u2) || timeLadder(u1) || rungIndex(u2) - rungIndex(u1) !== 1) continue;
    const f = factorBetween(u1, u2);
    const a = q(m[1]);
    const c = q(m[3]);
    if (f === null || !R.eq(s1[0], a) || !R.eq(s1[1], R.q(f)) || !R.eq(s2[1], c)) continue;
    const start = ladderStart(ctx.beats, ctx.lines, first);
    const scene = buildJoin({ id: ctx.id, big: { value: a, unit: u1 }, small: { value: c, unit: u2 }, givens: givensFor(ctx, start) });
    return [{ name: 'prelude: a mixed amount joined, change first (Grade 4)', scene: scene && R.eq(scene.answer.value, s2[2]) ? scene : null, from: first, reached: second, value: s2[2] }];
  }
  return [];
};

/** The question's given line "N u1 = ? u2", read; null when it is not one. */
function givenConversion(ctx: Ctx): { N: Q; from: UnitId; to: UnitId } | null {
  const shape = new RegExp(`^${N} ?${UNIT_WORD} = \\? ?${UNIT_WORD}$`, 'i');
  const given = ctx.labels.find((l) => l.beat === 0 && shape.test(l.text));
  if (!given) return null;
  const g = shape.exec(given.text) as RegExpExecArray;
  const from = unitFromWord(g[2]);
  const to = unitFromWord(g[3]);
  if (!from || !to || familyOf(from) !== familyOf(to)) return null;
  return { N: q(g[1]), from, to };
}

/**
 * Grade 4: a one-rung conversion whose sum is not the lesson's first maths line ("800 ÷ 1000 = ?"
 * written first, or "1000 + 1000 = 2000" before "2000 ÷ 1000 = 2"). Same recipe as `convert`.
 */
const convertG4: Reader = (ctx) => {
  if (!isGrade4Question(ctx.id)) return [];
  const c = givenConversion(ctx);
  if (!c || timeLadder(c.from) || Math.abs(rungIndex(c.from) - rungIndex(c.to)) !== 1) return [];
  const up = rungIndex(c.from) > rungIndex(c.to);
  const f = up ? factorBetween(c.to, c.from) : factorBetween(c.from, c.to);
  if (f === null) return [];
  const line = ctx.lines.find((l) => { const s = sum(l.text, up ? '÷' : '×'); return s && R.eq(s[0], c.N) && R.eq(s[1], R.q(f)); });
  if (!line || line === ctx.lines[0]) return [];
  const value = (sum(line.text, up ? '÷' : '×') as [Q, Q, Q])[2];
  const start = ladderStart(ctx.beats, ctx.lines, line);
  const scene = buildConvert({ id: ctx.id, from: c.from, to: c.to, value: c.N, givens: givensFor(ctx, start) });
  return [{ name: 'convert, after other lines (Grade 4)', scene: scene && R.eq(scene.answer.value, value) ? scene : null, from: line, reached: line, value }];
};

/** Grade 4: a conversion two rungs apart, one step at a time, as the lesson writes it ("2 × 60 = 120", "120 × 60 = 7200"). */
const convert2G4: Reader = (ctx) => {
  if (!isGrade4Question(ctx.id)) return [];
  const c = givenConversion(ctx);
  if (!c) return [];
  const a = rungIndex(c.from);
  const b = rungIndex(c.to);
  if (Math.abs(a - b) !== 2) return [];
  const up = a > b;
  const op = up ? '÷' : '×';
  const steps = LADDERS[familyOf(c.from)].steps;
  const f1 = steps[up ? a - 1 : a];
  const f2 = steps[up ? a - 2 : a + 1];
  const i = ctx.lines.findIndex((l) => { const s = sum(l.text, op); return s && R.eq(s[0], c.N) && R.eq(s[1], R.q(f1)); });
  if (i < 0) return [];
  const first = ctx.lines[i];
  const M1 = (sum(first.text, op) as [Q, Q, Q])[2];
  const second = ctx.lines.slice(i + 1).find((l) => { const s = sum(l.text, op); return s && R.eq(s[0], M1) && R.eq(s[1], R.q(f2)); });
  if (!second) return [];
  const M2 = (sum(second.text, op) as [Q, Q, Q])[2];
  const start = ladderStart(ctx.beats, ctx.lines, first);
  const scene = buildConvert2({ id: ctx.id, from: c.from, to: c.to, value: c.N, givens: givensFor(ctx, start) });
  return [{ name: 'convert, two steps (Grade 4)', scene: scene && R.eq(scene.answer.value, M2) ? scene : null, from: first, reached: second, value: M2 }];
};

const HELD: Reader[] = [convert, containers, containersG4];
const PRELUDES: Reader[] = [join, change];
const GRADE4: Reader[] = [joinUpG4, splitG4, joinG4, convertG4, convert2G4];

// ── Splicing ─────────────────────────────────────────────────────────────────

export function ladderFromLessonWith(opts: { serveUnitConversions: boolean }) {
  return (questionId: string, beats: TeachBeat[], correctOptionText: string, node?: string, accept?: LessonAccept<LadderScene>): LivingLesson<LadderScene> | null =>
    attempt(questionId, beats, correctOptionText, node, opts, () => undefined, accept);
}

export const ladderFromLesson = ladderFromLessonWith({ serveUnitConversions: SERVE_UNIT_CONVERSIONS });

/** Why the board made no scene for this lesson (for coverage reports and the tests), or null when it made one. */
export function whyNotLadder(questionId: string, beats: TeachBeat[], correctOptionText: string, node?: string, opts = { serveUnitConversions: SERVE_UNIT_CONVERSIONS }, accept?: LessonAccept<LadderScene>): string | null {
  const reasons: string[] = [];
  const lesson = attempt(questionId, beats, correctOptionText, node, opts, (r) => reasons.push(r), accept);
  return lesson ? null : reasons.length > 0 ? reasons.join(' | ') : 'no shape matches the lesson';
}

function attempt(
  questionId: string,
  beats: TeachBeat[],
  correctOptionText: string,
  node: string | undefined,
  opts: { serveUnitConversions: boolean },
  why: (reason: string) => void,
  accept?: LessonAccept<LadderScene>,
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
  // Grade 4 readers come last, so a lesson an earlier reader teaches is taught as before; `accept`
  // (Grade 4 only) lets a way the registry would refuse give way to the next reader.
  const readers = [...(opts.serveUnitConversions ? HELD : []), ...PRELUDES, ...(isGrade4Question(questionId) ? GRADE4 : [])];
  for (const reader of readers) {
    for (const m of reader(ctx)) {
      const name = `${m.name} at "${m.from.text}"`;
      if (!m.scene) { why(`${name}: the recipe refused (untidy value, a step it cannot draw, or a value that disagrees with the lesson)`); continue; }
      const start = ladderStart(beats, lines, m.from);
      if (answered >= 0 && answered < m.from.beat) { why(`${name}: the lesson answers first`); continue; }
      let lesson: LivingLesson<LadderScene>;
      const onKey = m.key
        ? answers.length === m.key.length && m.key.every((k, i) => close(k, answers[i]))
        : keyedIs(correctOptionText, R.toNumber(m.value));
      if (m.scene.shape !== 'prelude' && onKey) {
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
      if (accept && !accept(lesson)) { why(`${name}: not for Grade 4 (the Grade 4 gate)`); continue; }
      return lesson;
    }
  }
  return null;
}
