/**
 * The bar board's lesson readers for Grade 4 lessons (design/living-maths/G4-PLAN.md, section 3,
 * agent D). Grade 4 topics borrow Grade 5 chapters (src/lib/living/borrowed.ts): ages and data
 * handling borrow gr5_mixed, units borrow gr5_measurement. Grade 4 lessons tell the same stories
 * as Grade 5 ones in their own words and their own order, so these readers read those words:
 *   ageShiftG4    two ages written "Arjun = 47 years, Riya = 9 years", moved together;
 *   timesAsOld    "a father is 3 times as old as his son" (or "one-third as old"), with the two
 *                 ages added up or one age given;
 *   averageRun    an average (or the missing number) when the lesson adds the numbers one after
 *                 another;
 *   averageJoinG4 "Average of 4 numbers is 49. A new number 59 joins.";
 *   dozens        how many in 2 dozen, how many dozen in 36, half a dozen (and scores);
 *   equalGroups   "4 bottles, 2 litres each. Total?".
 * Each reads the question's own lines and the lesson's finished sums (./ops.ts); every sum it uses
 * must be there, exact and in order, and every number it starts from must be told. Anything
 * uncertain: no match. fromLesson.ts tries these after every other recipe of the chapter, so a
 * lesson another recipe already teaches is never touched, and splices and checks the scene exactly
 * as it does for those. Nothing here grades, scores or saves, and nothing calls a model.
 */

import * as R from '../build/rational';
import type { Q } from '../build/rational';
import type { TeachBeat } from '@/lib/teach/types';
import { numbersIn } from '../lessonParts';
import { numbersOf } from './arith';
import { givensBefore, startFor, storyText, type Line, type Match, type Recipe } from './lesson';
import { isOp, opsOf, type Op } from './ops';
import { buildAgeShift } from './recipesMixed';
import { buildAverageJoin } from './recipesMixed2';
import { COUNT } from './recipes';
import { buildAverageRun, buildGroups, buildMissingPart, buildTimes } from './recipesG4';
import { isGrade4Question } from '../expr/grade4';

function keyedOne(keyed: string): number | null {
  const ns = numbersIn(keyed);
  return ns.length === 1 ? ns[0] : null;
}

const qv = (x: number) => R.q(Math.round(x * 100), 100);

/** The number appears in the text, on its own. */
function told(text: string, v: Q): boolean {
  return numbersOf(text).some((x) => Math.abs(x - R.toNumber(v)) < 1e-9);
}

/** The lesson's label lines in its first beat (the question as the lesson writes it). */
function questionLabels(beats: TeachBeat[]): string[] {
  return (beats[0]?.board ?? []).flatMap((op) => (op.op === 'write' && op.label ? [op.text.replace(/\s+/g, ' ').trim()] : []));
}

/** The lesson's label lines before this beat. */
function labelsBefore(beats: TeachBeat[], beat: number): string[] {
  return beats.slice(0, beat + 1).flatMap((b) => (b.board ?? []).flatMap((op) => (op.op === 'write' && op.label ? [op.text.replace(/\s+/g, ' ').trim()] : [])));
}

function cap(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1).toLowerCase();
}

function match(scene: Match['scene'], line: Line, reached: Line, value: Q): Match {
  return { scene, line, reached, value };
}

// ── Two ages moved together ──────────────────────────────────────────────────

const TWO_AGES = /^([A-Z][a-z]{1,10}) = (\d+) years?, ([A-Z][a-z]{1,10}) = (\d+) years?$/;
const AGE_ASK = /^(Sum|Difference) (?:after (\d+) years|(\d+) years ago) = \?$/;

const ageShiftG4: Recipe = (beats, lines, id, keyed) => {
  const V = keyedOne(keyed);
  if (V === null) return [];
  const labels = questionLabels(beats);
  const who = labels.map((l) => TWO_AGES.exec(l)).find(Boolean);
  const asked = labels.map((l) => AGE_ASK.exec(l)).find(Boolean);
  if (!who || !asked || who[1] === who[3]) return [];
  const people = [{ name: who[1], age: R.q(Number(who[2])) }, { name: who[3], age: R.q(Number(who[4])) }];
  const ask: 'sum' | 'gap' = asked[1] === 'Sum' ? 'sum' : 'gap';
  const later = asked[2] !== undefined;
  const k = R.q(Number(asked[2] ?? asked[3]));
  const question = storyText(beats, 1);
  // The question itself says which way and how far: "after 10 years", "6 years ago".
  if (later ? !new RegExp(`\\bafter ${R.toNumber(k)} years\\b`, 'i').test(question) : !new RegExp(`\\b${R.toNumber(k)} years ago\\b`, 'i').test(question)) return [];
  const ops = opsOf(lines);
  const step = later ? '+' : '−';
  const out: Match[] = [];
  for (const fin of ops.filter((o) => o.sym === (ask === 'sum' ? '+' : '−') && !o.pct && R.eq(o.c, qv(V)))) {
    // Each person moves by the same years, and the two new ages are the ones the last sum uses.
    const moved = people.map((p) => ops.find((o) => o.i < fin.i && isOp(o, step, p.age, k) && (later || R.eq(o.a, p.age))));
    if (!moved[0] || !moved[1] || moved[0].i === moved[1].i) continue;
    const [m0, m1] = moved as [Op, Op];
    if (!((R.eq(m0.c, fin.a) && R.eq(m1.c, fin.b)) || (R.eq(m0.c, fin.b) && R.eq(m1.c, fin.a)))) continue;
    const first = m0.i < m1.i ? m0 : m1;
    const start = startFor(beats, lines, first.line);
    const scene = buildAgeShift({
      id, givens: givensBefore(beats, start), names: [people[0].name, people[1].name], nows: [people[0].age, people[1].age],
      shift: later ? k : R.neg(k), ask,
    });
    out.push(match(scene, first.line, fin.line, qv(V)));
  }
  return out;
};

// ── One age a number of times another ────────────────────────────────────────

const WORD_NUMBERS: Record<string, number> = { two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 };
const FRACTION_WORDS: Record<string, number> = { half: 2, third: 3, quarter: 4, fourth: 4, fifth: 5 };
const POSS = '(?:his |her |their )?';
const TIMES_AS = new RegExp(`\\b(?:[Aa]n? |[Tt]he )?${POSS}([A-Za-z]+) is (\\d+|two|three|four|five|six|seven|eight|nine|ten) times as old as ${POSS}([A-Za-z]+)\\b`);
const TWICE_AS = new RegExp(`\\b(?:[Aa]n? |[Tt]he )?${POSS}([A-Za-z]+) is twice as old as ${POSS}([A-Za-z]+)\\b`);
const PART_AS = new RegExp(`\\b([A-Z][a-z]+) is one-(half|third|quarter|fourth|fifth) as old as ${POSS}([A-Za-z]+)\\b`);

/** Who is older and by how many times: younger first. */
function timesStory(question: string): { names: [string, string]; times: number } | null {
  const t = TIMES_AS.exec(question);
  if (t) {
    const k = /^\d+$/.test(t[2]) ? Number(t[2]) : WORD_NUMBERS[t[2].toLowerCase()];
    return k ? { names: [cap(t[3]), cap(t[1])], times: k } : null;
  }
  const w = TWICE_AS.exec(question);
  if (w) return { names: [cap(w[2]), cap(w[1])], times: 2 };
  const f = PART_AS.exec(question);
  if (f) return { names: [cap(f[1]), cap(f[3])], times: FRACTION_WORDS[f[2]] };
  return null;
}

const timesAsOld: Recipe = (beats, lines, id, keyed) => {
  const V = keyedOne(keyed);
  if (V === null) return [];
  const question = storyText(beats, 1);
  if (!/\bas old as\b/i.test(question)) return [];
  const st = timesStory(question);
  if (!st || st.names[0] === st.names[1]) return [];
  const k = st.times;
  const [young, old] = st.names;
  const ops = opsOf(lines);
  const out: Match[] = [];
  // The two ages added up: "1 + 3 = 4", then "48 ÷ 4 = 12", perhaps then "3 × 12 = 36".
  if (/\badd up\b|\bsum\b|\btogether\b/i.test(question)) {
    for (const parts of ops.filter((o) => isOp(o, '+', R.ONE, R.q(k), R.q(k + 1)))) {
      const div = ops.find((o) => o.i === parts.i + 1 && isOp(o, '÷', undefined, R.q(k + 1)));
      if (!div) continue;
      const T = div.a;
      const u = div.c;
      // The total is the question's, or the lesson worked it out before (today's sum).
      const before = storyText(beats, parts.line.beat);
      if (!told(before, T)) continue;
      const big = ops.find((o) => o.i === div.i + 1 && isOp(o, '×', R.q(k), u));
      const start = startFor(beats, lines, parts.line);
      const base = { id, givens: givensBefore(beats, start), names: st.names, times: k, given: { kind: 'sum' as const, value: T } };
      if (big && R.eq(big.c, qv(V))) out.push(match(buildTimes({ ...base, ask: 1, today: !told(question, T) }), parts.line, big.line, big.c));
      else out.push(match(buildTimes({ ...base, ask: 0, today: !told(question, T) }), parts.line, div.line, u));
    }
    return out;
  }
  // One age told: the younger's ("Tina is 8": 8 × 4 = 32) or the older's ("father is 36": 36 ÷ 3 = 12).
  for (const o of ops) {
    if (o.sym === '×' && (R.eq(o.a, R.q(k)) || R.eq(o.b, R.q(k)))) {
      const a = R.eq(o.b, R.q(k)) ? o.a : o.b;
      if (!new RegExp(`\\b${young} is ${R.toNumber(a)}\\b`, 'i').test(question)) continue;
      const start = startFor(beats, lines, o.line);
      out.push(match(buildTimes({ id, givens: givensBefore(beats, start), names: st.names, times: k, given: { kind: 'age', who: 0, value: a }, ask: 1 }), o.line, o.line, o.c));
    } else if (o.sym === '÷' && R.eq(o.b, R.q(k))) {
      if (!new RegExp(`\\b${old} is ${R.toNumber(o.a)}\\b`, 'i').test(question)) continue;
      // The lesson may write the times table first ("3 × 12 = 36"): the scene starts there.
      const prev = ops.find((x) => x.i === o.i - 1 && x.line.beat === o.line.beat && isOp(x, '×', R.q(k), o.c, o.a));
      const from = prev ?? o;
      const start = startFor(beats, lines, from.line);
      out.push(match(buildTimes({ id, givens: givensBefore(beats, start), names: st.names, times: k, given: { kind: 'age', who: 1, value: o.a }, ask: 0 }), from.line, o.line, o.c));
    }
  }
  return out;
};

// ── Averages, with the lesson's running total ────────────────────────────────

/** "44 + 26 = 70", "12 + 0 + 9 + 15 = 36": a sum of whole numbers. */
function sumLine(text: string): { terms: Q[]; total: Q } | null {
  const m = /^(\d+(?:\s*\+\s*\d+)+)\s*=\s*(\d+)$/.exec(text.trim());
  if (!m) return null;
  const terms = m[1].split('+').map((x) => R.q(Number(x.trim())));
  const total = R.q(Number(m[2]));
  return R.eq(terms.reduce((a, b) => R.add(a, b), R.ZERO), total) ? { terms, total } : null;
}

function listOf(text: string): Q[] {
  return text.split(',').map((x) => R.q(Number(x.trim())));
}

const averageRun: Recipe = (beats, lines, id, keyed) => {
  const V = keyedOne(keyed);
  if (V === null || !Number.isInteger(V)) return [];
  const question = storyText(beats, 1);
  if (!/\b(average|mean)\b/i.test(question)) return [];
  const ops = opsOf(lines);
  const labels = questionLabels(beats);
  // The list as the lesson writes it on the board first ("Mean of 12, 15, 18, 21, 24 = ?"), else as told.
  const LIST = /\b(?:average|mean) of:?\s*((?:\d+,\s*)+\d+)/i;
  const listM = labels.map((l) => LIST.exec(l)).find(Boolean) ?? LIST.exec(question);
  const ofM = /\baverage of (\d+) numbers is (\d+)\b/i.exec(question);
  const knownM = labels.map((l) => /^(?:Known|[A-Z][a-z]+ numbers):\s*((?:\d+,\s*)+\d+)\b/.exec(l)).find(Boolean);
  const sumsIn = (from: number, to: number) => lines
    .map((l, i) => ({ l, i, s: sumLine(l.text) }))
    .filter((x): x is { l: Line; i: number; s: { terms: Q[]; total: Q } } => x.s !== null && x.i > from && x.i < to);
  if (listM) {
    const items = listOf(listM[1]);
    const total = items.reduce((a, b) => R.add(a, b), R.ZERO);
    const div = ops.find((o) => isOp(o, '÷', total, R.q(items.length), R.q(V)));
    if (!div) return [];
    const sums = sumsIn(-1, div.i);
    if (sums.length === 0) return [];
    const start = startFor(beats, lines, sums[0].l);
    const scene = buildAverageRun({ id, givens: givensBefore(beats, start), items, count: items.length, mean: R.q(V), steps: sums.map((x) => x.s), ask: 'mean' });
    return [match(scene, sums[0].l, div.line, R.q(V))];
  }
  if (ofM && knownM) {
    const count = Number(ofM[1]);
    const mean = R.q(Number(ofM[2]));
    const items = listOf(knownM[1]);
    if (items.length !== count - 1) return [];
    const totOp = ops.find((o) => isOp(o, '×', R.q(count), mean));
    const end = ops.find((o) => totOp && o.i > totOp.i && isOp(o, '−', totOp.c, undefined, R.q(V)));
    if (!totOp || !end) return [];
    const sums = sumsIn(totOp.i, end.i);
    if (sums.length === 0) return [];
    const start = startFor(beats, lines, totOp.line);
    const givens = Array.from(new Set([...givensBefore(beats, start), ...givensBefore(beats, { beat: 1, op: 0 })]));
    const scene = buildAverageRun({ id, givens, items, count, mean, steps: sums.map((x) => x.s), ask: 'missing' });
    return [match(scene, totOp.line, end.line, R.q(V))];
  }
  return [];
};

const averageJoinG4: Recipe = (beats, lines, id, keyed) => {
  const V = keyedOne(keyed);
  if (V === null || !Number.isInteger(V)) return [];
  const question = storyText(beats, 1);
  const m = /\baverage of (\d+) numbers is (\d+)\. A new number (\d+) joins\b/i.exec(question);
  if (!m) return [];
  const count = Number(m[1]);
  const mean = R.q(Number(m[2]));
  const added = R.q(Number(m[3]));
  const total = R.mul(mean, R.q(count));
  const total2 = R.add(total, added);
  const ops = opsOf(lines);
  const totOp = ops.find((o) => isOp(o, '×', R.q(count), mean, total));
  const join = ops.find((o) => totOp && o.i > totOp.i && isOp(o, '+', total, added, total2));
  const div = ops.find((o) => join && o.i > join.i && isOp(o, '÷', total2, R.q(count + 1), R.q(V)));
  if (!totOp || !join || !div) return [];
  const start = startFor(beats, lines, totOp.line);
  const lessonAsks = beats.slice(start.beat, div.line.beat + 1).some((b) => b.ask?.kind === 'choose' && b.ask.choices.includes(String(count + 1)));
  const scene = buildAverageJoin({ id, givens: givensBefore(beats, start), count, mean, added, ask: lessonAsks });
  return [match(scene, totOp.line, div.line, R.q(V))];
};

// ── The missing part of a table's total (round 43, Grade 4 questions only) ──

/** "Mon 41", "Kho-kho 8", "Fri ?": a name and its number (or "?") as a table line writes them. */
const NAMED = /\b([A-Z][a-z]+(?:-[a-z]+)?) (\d+|\?)(?=[,.\s]|$)/g;

const missingPartG4: Recipe = (beats, lines, id, keyed) => {
  if (!isGrade4Question(id)) return [];
  const V = keyedOne(keyed);
  if (V === null || !Number.isInteger(V) || V <= 0) return [];
  const labels = questionLabels(beats);
  const items: Array<{ name: string; value: Q }> = [];
  const asked: string[] = [];
  let totalText: number | null = null;
  for (const l of labels) {
    // "Total 139." names the total; every other "Name N" is a part.
    for (const m of Array.from(l.matchAll(NAMED))) {
      if (m[1] === 'Total') { if (m[2] !== '?') totalText = Number(m[2]); continue; }
      if (m[2] === '?') asked.push(m[1]);
      else items.push({ name: m[1], value: R.q(Number(m[2])) });
    }
    // "Kabaddi = ?" names the part asked for when the table leaves it out.
    const eq = /^([A-Z][a-z]+(?:-[a-z]+)?) = \?$/.exec(l);
    if (eq && !asked.includes(eq[1])) asked.push(eq[1]);
    // "40 children." states the total before the parts.
    const lead = /^(\d+) ([a-z]+)\. /.exec(l);
    if (lead && totalText === null) totalText = Number(lead[1]);
  }
  // A "Fri = ?" line repeats the "Fri ?" of the table: one part asked for, never a told one.
  const missing = Array.from(new Set(asked));
  if (missing.length !== 1 || items.length < 2 || items.some((x) => x.name === missing[0]) || totalText === null) return [];
  if (new Set(items.map((x) => x.name)).size !== items.length) return [];
  const total = R.q(totalText);
  const known = items.reduce((s, x) => R.add(s, x.value), R.ZERO);
  if (!R.eq(R.sub(total, known), R.q(V))) return [];
  // The question itself tells the total and every part.
  const question = storyText(beats, 1);
  if (!told(question, total) || items.some((x) => !told(question, x.value))) return [];
  // The lesson's running total over the known parts, then the total take away it.
  const ops = opsOf(lines);
  const end = ops.find((o) => isOp(o, '−', total, known, R.q(V)));
  if (!end) return [];
  const sums = lines
    .map((l, i) => ({ l, i, s: sumLine(l.text) }))
    .filter((x): x is { l: Line; i: number; s: { terms: Q[]; total: Q } } => x.s !== null && x.i < end.i);
  if (sums.length === 0 || !R.eq(sums[sums.length - 1].s.total, known)) return [];
  // Nothing else is worked between the first sum and the take-away: the scene is the lesson's whole route.
  const firstAt = sums[0].i;
  if (lines.slice(firstAt, end.i).some((l) => !sumLine(l.text))) return [];
  if (ops.some((o) => o.i < firstAt)) return [];
  // What is counted, from the keyed answer or the lesson's answer line ("20 children", "16 laddoos").
  const texts = [keyed, ...beats.flatMap((b) => (b.board ?? []).flatMap((op) => (op.op === 'write' && op.label ? [op.text] : [])))];
  const anyNoun = texts.map((t) => new RegExp(`\\b${V} ([a-z]+)\\b`).exec(t)).find(Boolean)?.[1];
  const name = anyNoun ? cap(anyNoun) : 'All';
  // The scene starts at the lesson's first sum: the question (and any picture of it) plays first, as written.
  const start = { beat: sums[0].l.beat, op: sums[0].l.op };
  if (start.beat === 0) return [];
  const scene = buildMissingPart({ id, givens: givensBefore(beats, start), name, items, missing: missing[0], total, steps: sums.map((x) => x.s) });
  return [{ ...match(scene, sums[0].l, end.line, R.q(V)), start }];
};

// ── Dozens and scores ────────────────────────────────────────────────────────

const GROUP_SIZE: Record<string, number> = { dozen: 12, score: 20 };

const dozens: Recipe = (beats, lines, id, keyed) => {
  const V = keyedOne(keyed);
  if (V === null || !Number.isInteger(V)) return [];
  const question = storyText(beats, 1);
  const ops = opsOf(lines);
  const out: Match[] = [];
  for (const word of Object.keys(GROUP_SIZE)) {
    const size = R.q(GROUP_SIZE[word]);
    // The lesson tells the fact before it uses it: "1 dozen = 12".
    const factAt = beats.findIndex((b) => (b.board ?? []).some((op) => op.op === 'write' && op.label && op.text.trim() === `1 ${word} = ${GROUP_SIZE[word]}`));
    if (factAt < 0) continue;
    const labels = labelsBefore(beats, factAt);
    const useful = (o: { line: Line }) => o.line.beat >= factAt;
    // Half a dozen: "12 ÷ 2 = 6".
    if (new RegExp(`\\bhalf a ${word}\\b`, 'i').test(question)) {
      const thing = labels.map((l) => new RegExp(`^half a ${word} = \\? ([a-z]+)$`, 'i').exec(l)).find(Boolean);
      const op = ops.find((o) => useful(o) && isOp(o, '÷', size, R.q(2), qv(V)));
      if (!thing || !op) continue;
      const start = startFor(beats, lines, op.line);
      const scene = buildGroups({ id, givens: givensBefore(beats, start), name: cap(thing[1]), groupOne: `1 ${word}`, groupMany: word, unit: COUNT, size, ask: 'share', given: R.q(2) });
      out.push(match(scene, op.line, op.line, qv(V)));
      continue;
    }
    // How many in n dozen: "12 + 12 = 24" or "2 × 12 = 24".
    const many = labels.map((l) => new RegExp(`^(\\d+) ${word} = \\? ([a-z]+)$`, 'i').exec(l)).find(Boolean);
    if (many) {
      const count = R.q(Number(many[1]));
      const total = R.mul(count, size);
      const add = lines.find((l) => l.beat >= factAt && l.text === `${Array.from({ length: count.n }, () => String(size.n)).join(' + ')} = ${total.n}`);
      const times = ops.find((o) => useful(o) && isOp(o, '×', count, size, total));
      const first = [add, times?.line].filter((x): x is Line => !!x).sort((a, b) => a.beat - b.beat || a.op - b.op)[0];
      if (!first || !new RegExp(`\\b${count.n} ${word}\\b`, 'i').test(question)) continue;
      const start = startFor(beats, lines, first);
      const scene = buildGroups({
        id, givens: givensBefore(beats, start), name: cap(many[2]), groupOne: `1 ${word}`, groupMany: word, unit: COUNT, size,
        ask: 'total', given: count, route: first === add ? 'add' : 'times',
      });
      out.push(match(scene, first, times?.line ?? first, total));
      continue;
    }
    // How many dozen in 36: "36 ÷ 12 = 3".
    const howMany = labels.map((l) => new RegExp(`^(\\d+) ([a-z]+) = \\? ${word}$`, 'i').exec(l)).find(Boolean);
    if (howMany) {
      const total = R.q(Number(howMany[1]));
      const op = ops.find((o) => useful(o) && isOp(o, '÷', total, size, qv(V)));
      if (!op || !told(question, total)) continue;
      // A counting line just before ("12 + 12 + 12 = 36") belongs to the same working.
      const prev = lines[op.i - 1];
      const from = prev && prev.beat === op.line.beat && /^12(?: \+ 12)+ = \d+$|^20(?: \+ 20)+ = \d+$/.test(prev.text) ? prev : op.line;
      const start = startFor(beats, lines, from);
      const scene = buildGroups({ id, givens: givensBefore(beats, start), name: cap(howMany[2]), groupOne: `1 ${word}`, groupMany: word, unit: COUNT, size, ask: 'groups', given: total });
      out.push(match(scene, from, op.line, qv(V)));
    }
  }
  return out;
};

/** Measures an equal-groups story may fill its groups with, as the brace writes them. */
const MEASURES: Record<string, string> = { litres: ' litres', kg: ' kg', grams: ' g', metres: ' m', cm: ' cm', ml: ' ml' };

/**
 * Equal groups of a measure: "4 bottles, 2 litres each. Total?", worked as "2 + 2 + 2 + 2 = 8"
 * and/or "4 × 2 = 8". The question names what fills the groups ("4 bottles of juice").
 */
const equalGroups: Recipe = (beats, lines, id, keyed) => {
  const V = keyedOne(keyed);
  if (V === null || !Number.isInteger(V)) return [];
  const question = storyText(beats, 1);
  const label = questionLabels(beats).map((l) => /^(\d+) ([a-z]+), (\d+) ([a-z]+) each\. Total\?$/i.exec(l)).find(Boolean);
  if (!label) return [];
  const count = R.q(Number(label[1]));
  const many = label[2].toLowerCase();
  const size = R.q(Number(label[3]));
  const suffix = MEASURES[label[4].toLowerCase()];
  const filled = new RegExp(`\\b${count.n} ${many} of ([a-z]+)\\b`, 'i').exec(question);
  if (!suffix || !filled || !/s$/.test(many)) return [];
  const total = R.mul(count, size);
  if (!R.eq(total, qv(V))) return [];
  const ops = opsOf(lines);
  const add = lines.find((l) => l.text === `${Array.from({ length: count.n }, () => String(size.n)).join(' + ')} = ${total.n}`);
  const times = ops.find((o) => isOp(o, '×', count, size, total));
  const first = [add, times?.line].filter((x): x is Line => !!x).sort((a, b) => a.beat - b.beat || a.op - b.op)[0];
  if (!first) return [];
  const start = startFor(beats, lines, first);
  const scene = buildGroups({
    id, givens: givensBefore(beats, start), name: cap(filled[1]), groupOne: `1 ${many.slice(0, -1)}`, groupMany: many,
    unit: { prefix: '', suffix }, size, ask: 'total', given: count, route: first === add ? 'add' : 'times',
  });
  return [match(scene, first, times?.line ?? first, total)];
};

/** Every Grade 4 reader, in the order tried (after every other recipe of the chapter). */
export const G4_MIXED_RECIPES: Recipe[] = [ageShiftG4, timesAsOld, averageRun, averageJoinG4, missingPartG4];
export const G4_MEASUREMENT_RECIPES: Recipe[] = [dozens, equalGroups];
