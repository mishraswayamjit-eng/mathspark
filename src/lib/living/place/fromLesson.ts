/**
 * The place-value board ('place'): Living Maths for a question whose "Explain it to
 * me" lesson works with place value or a single written column sum.
 *
 * The lesson (written and checked offline) supplies the numbers; the generator
 * (./build.ts) works out the moves. Three ways in, tried in order:
 *
 *   1. The chart. The lesson shows a place-value chart (`placeChart` figure). From
 *      there, its lines are read one by one: a digit's place value ("7 × 10 = 70"),
 *      its face value ("Face value of 7 = 7"), then at most one column sum of those
 *      values ("70,000 − 300 = 69,700"). When a line makes the keyed answer, the
 *      scene rings it and checks it. When the lesson goes on with something this
 *      board does not do (a division, a puzzle), the scene stops at the last value it
 *      made and hands back to the lesson's own checked ending (`after`).
 *   2. The answer line. The lesson's line that makes the keyed answer is a single
 *      operation the board can do as a column sum (+ of up to four numbers, −,
 *      × by one digit) or a slide (× or ÷ by 10, 100, 1000). Only that step is
 *      animated: the earlier steps of a word problem play as the lesson's own intro.
 *   3. Hand back. The answer line is something else (long division, × of two long
 *      numbers), but the line just before the answer is a column sum: that step is
 *      animated and the lesson's own ending finishes it.
 *
 *   4. More shapes, tried only when the first three find nothing (so every lesson they
 *      make stays exactly as it was): which option has a given digit sum (every option
 *      in the chart, each one's digits added in a Sum column, the misses crossed out);
 *      which option is the greatest or smallest (compared column by column); the
 *      greatest or smallest odd or even number from given digits (a tray of digits); the
 *      smallest or greatest number with so many digits; the chart again, stepping over lines that say what a column is worth ("1 lakh =
 *      1,00,000"); the place value of a 0; and an answer line that is a short division
 *      (÷ 2 to 12), one digit times one digit, or × 10,000.
 *
 * Refused (null: the ordinary lesson plays): a key that is not one plain number
 * ("None of these", "ten lakh tens", "less by 9900"); a line with two or more
 * different operations (the expressions board takes those); a lesson that writes its
 * answer before the working (only lines up to the answer beat are read); the
 * international system (millions); anything the generator refuses; any scene its
 * truth rules (./checks.ts) find a problem with.
 *
 * Nothing here calls a model, grades, scores or saves.
 */

import type { TeachBeat } from '@/lib/teach/types';
import { answeredAt, assembleLesson, keyedIs, writesOf, type LivingLesson, type Written } from '../lessonParts';
import { buildChartScene, buildColumnScene, buildSlideScene, columnable, smallSum, type ChartStep, type ColumnOp } from './build';
import { placeProblems } from './checks';
import { buildArrangeScene, buildExtremeScene, buildMostScene, buildPickScene, buildZeroScene } from './digits';
import { buildShareScene, buildTableScene } from './divide';
import { buildChainScene, chainKind, MAX_CHAIN_STEPS, type ChainNote, type ChainStep } from './chain';
import { decStr, digitsOf, eq, fromInt, isWhole, parseDec, shift, sub, add, mul, type Dec } from './num';
import type { PlaceScene } from './types';
import { isGrade4Question } from '../expr/grade4';
import { g4GateProblems } from '../g4Gate';
import { exprLogic } from '../expr/board';
import { sequenceLogic } from '../sequence/logic';
import type { BoardLogic } from '../registry';

/** Chapters (topic-tree nodes) this board serves. */
export const PLACE_NODES: ReadonlySet<string> = new Set([
  'gr5_placevalue',
  'gr5_operations1',
  'gr5_operations2',
  'gr5_decimals',
]);

/** Words that make a keyed answer more than one plain number. */
const NOT_PLAIN = /\b(lakhs?|crores?|thousands?|hundreds?|millions?|billions?|tens|ones|tenths|hundredths|more|less|than|and|or|none|not|by)\b/i;

/** The keyed option as one exact number: "₹1,500" → 1500, "16 runs" → 16. Null otherwise. */
export function keyedNumber(text: string): Dec | null {
  const m = /^\s*(?:₹|Rs\.?)?\s*(\d[\d,]*(?:\.\d+)?)\s*([A-Za-z]+\.?(?:\s+[A-Za-z]+\.?)?)?\s*$/.exec(text);
  if (!m) return null;
  if (m[2] && NOT_PLAIN.test(m[2])) return null;
  const d = parseDec(m[1]);
  if (!d) return null;
  return keyedIs(text, Number(decStr(d))) ? d : null;
}

export interface Arith {
  op: '+' | '−' | '×' | '÷';
  terms: Dec[];
  result: Dec;
}

/**
 * A line "a op b (op c …) = r" with one kind of operation, every number plain, and
 * the line true. Null for anything else (two kinds of operation, brackets, letters,
 * a division that is not by 10, 100 or 1000, a line that is not true).
 */
export function parseArith(text: string): Arith | null {
  const t = text.replace(/₹\s*/g, '').replace(/\s+/g, ' ').trim();
  const m = /^(.+?) = (\d[\d,]*(?:\.\d+)?)$/.exec(t);
  if (!m) return null;
  const parts = m[1].split(/ ?([+−×÷]|-(?=\s)) ?/);
  if (parts.length < 3 || parts.length % 2 === 0) return null;
  const terms: Dec[] = [];
  const ops = new Set<string>();
  for (let i = 0; i < parts.length; i++) {
    if (i % 2 === 1) {
      ops.add(parts[i] === '-' ? '−' : parts[i]);
      continue;
    }
    const d = /^\d[\d,]*(?:\.\d+)?$/.test(parts[i]) ? parseDec(parts[i]) : null;
    if (!d) return null;
    terms.push(d);
  }
  if (ops.size !== 1) return null;
  const op = Array.from(ops)[0] as Arith['op'];
  const result = parseDec(m[2]);
  if (!result) return null;
  let got: Dec | null = null;
  if (op === '+') got = terms.reduce((s, x) => add(s, x), fromInt(0));
  else if (op === '×') got = terms.reduce((s, x) => mul(s, x), fromInt(1));
  else if (terms.length === 2 && op === '−') got = sub(terms[0], terms[1]);
  else if (terms.length === 2 && op === '÷') {
    const k = powerOfTen(terms[1]);
    got = k !== null && k > 0 ? shift(terms[0], -k) : null;
  }
  if (!got || !eq(got, result)) return null;
  return { op, terms, result };
}

/** 10^k → k, else null. */
export function powerOfTen(d: Dec): number | null {
  const s = decStr(d);
  return /^10*$/.test(s) ? s.length - 1 : null;
}

function mentionsMillions(beats: TeachBeat[]): boolean {
  return beats.some((b) => /\b(million|billion)/i.test(b.say) || (b.board ?? []).some((op) => op.op === 'write' && /\b(million|billion)/i.test(op.text)));
}

/** Is the lesson's line a sound scene's last word? Check the truth rules and the key together. */
function sound(scene: PlaceScene | null): scene is PlaceScene {
  return !!scene && placeProblems(scene).length === 0;
}

export function placeFromLesson(
  questionId: string,
  beats: TeachBeat[],
  correctOptionText: string,
  node?: string,
): LivingLesson<PlaceScene> | null {
  const keyed = keyedNumber(correctOptionText);
  if (!keyed || mentionsMillions(beats)) return null;
  const answered = answeredAt(beats);
  const ways: Array<() => LivingLesson<PlaceScene> | null> = [
    () => chartLesson(questionId, beats, keyed, answered),
    () => answerLineLesson(questionId, beats, keyed, answered),
    () => handBackLesson(questionId, beats, keyed, answered),
    () => pickLesson(questionId, beats, keyed, answered),
    () => mostLesson(questionId, beats, keyed, answered),
    () => arrangeLesson(questionId, beats, keyed, answered),
    () => extremeLesson(questionId, beats, keyed, answered),
    () => chartLesson(questionId, beats, keyed, answered, { worthLabels: true }),
    () => zeroLesson(questionId, beats, keyed, answered),
    () => moreAnswerLesson(questionId, beats, keyed, answered),
  ];
  if (!isGrade4Question(questionId)) {
    for (const way of ways) {
      const lesson = way();
      if (lesson) return lesson;
    }
    return null;
  }
  // Grade 4 (Release 4.1): the first way whose lesson a Grade 4 child may see (../g4Gate.ts). A
  // way that animates only the lesson's last sum, or hands back too soon, gives the next way its
  // turn (the Grade 4 shapes below teach the question's own sum: "98 + 47" in columns, not "130 +
  // 15"). Grade 5 ids never come here, so every Grade 5 scene stays exactly as it was.
  ways.push(
    () => smallSumLesson(questionId, beats, keyed, answered),
    () => digitSumOfLesson(questionId, beats, keyed, answered),
    () => chartLesson(questionId, beats, keyed, answered, { worthLabels: true, grade4: true }),
    () => arrangeG4Lesson(questionId, beats, keyed, answered),
    () => mostG4Lesson(questionId, beats, keyed, answered),
    () => changeLesson(questionId, beats, keyed, answered),
    () => givenSumLesson(questionId, beats, keyed, answered),
    () => chainLesson(questionId, beats, correctOptionText, keyed, answered, node),
  );
  for (const way of ways) {
    const lesson = way();
    if (lesson && g4GateProblems(lesson, beats).length === 0) return lesson;
  }
  return null;
}

// ── 1. The chart ─────────────────────────────────────────────────────────────

type Reading = { kind: 'skip' } | { kind: 'stop' } | { kind: 'step'; step: ChartStep; value: Dec };

/**
 * Options for reading the chart. `worthLabels`: step over true lines saying what a column is worth
 * ("1 lakh = 1,00,000"). `grade4`: also step over labels with no number in them ("From right:
 * ones, tens, hundreds", "Place value = digit × value of its place") and labels naming the
 * chart's own digits by column ("ones 9,   tens 8,   hundreds 4"), every one of them true.
 */
interface ChartOpts {
  worthLabels?: boolean;
  grade4?: boolean;
}

function chartLesson(questionId: string, beats: TeachBeat[], keyed: Dec, answered: number, opts: ChartOpts = {}): LivingLesson<PlaceScene> | null {
  let chartBeat = -1;
  let chartOp = -1;
  let spec: { number: string; highlight?: string[] } | null = null;
  for (let b = 0; b < beats.length && chartBeat < 0; b++) {
    if (answered >= 0 && b > answered) break;
    (beats[b].board ?? []).forEach((op, i) => {
      if (chartBeat < 0 && op.op === 'figure' && op.spec.kind === 'placeChart') {
        chartBeat = b;
        chartOp = i;
        spec = { number: op.spec.number, highlight: op.spec.highlight };
      }
    });
  }
  if (!spec) return null;
  const chart = spec as { number: string; highlight?: string[] };
  const number = parseDec(chart.number);
  if (!number || !isWhole(number) || !/^\d+$/.test(chart.number)) return null;
  const digits = digitsOf(number);
  if (digits.length !== chart.number.length) return null; // a leading 0 in the figure
  const lit = chart.highlight?.map((h) => /^d(\d+)$/.exec(h)).filter((x): x is RegExpExecArray => !!x).map((x) => digits[Number(x[1])]?.place)
    .filter((p): p is number => p !== undefined);
  const litPlaces = lit && lit.length > 0 ? new Set(lit) : null;
  const start = { beat: chartBeat, op: chartOp };

  const finish = (steps: ChartStep[], ends: PlaceScene['ends'], reached?: number): LivingLesson<PlaceScene> | null => {
    const scene = buildChartScene({ id: questionId, number, steps, ends });
    if (!sound(scene)) return null;
    if (ends === 'answer' && !eq(parseDec(scene.answer.value) as Dec, keyed)) return null;
    return assembleLesson(beats, scene, start, reached);
  };

  // The question asks for the number itself.
  if (eq(number, keyed)) return finish([], 'answer');

  const placesOf = (digit: number) => digits.filter((d) => d.digit === digit).map((d) => d.place);
  const steps: ChartStep[] = [];
  const done = new Set<string>();
  let columns = 0;

  const read = (w: Written): Reading => {
    const text = w.text.trim();
    if (w.label && opts.worthLabels && worthLabel(text)) return { kind: 'skip' };
    if (w.label && opts.grade4 && (!/\d/.test(text) || seatLabel(text, digits))) return { kind: 'skip' };
    if (w.label) {
      const face = /^Face value of (\d) = (\d)$/i.exec(text);
      if (face && face[1] === face[2]) {
        const d = Number(face[1]);
        let places = placesOf(d);
        if (places.length > 1 && litPlaces) places = places.filter((p) => litPlaces.has(p));
        if (places.length !== 1 || d === 0) return { kind: 'stop' };
        if (done.has('face' + places[0])) return { kind: 'skip' };
        done.add('face' + places[0]);
        return { kind: 'step', step: { kind: 'face', place: places[0] }, value: fromInt(d) };
      }
      const pv = /^Place value of (\d) = (\d[\d,]*)$/i.exec(text);
      if (pv) {
        const d = Number(pv[1]);
        const v = parseDec(pv[2]);
        const p = v ? placesOf(d).find((q) => eq(shift(fromInt(d), q), v)) : undefined;
        if (p === undefined || d === 0) return { kind: 'stop' };
        if (done.has('value' + p)) return { kind: 'skip' };
        done.add('value' + p);
        return { kind: 'step', step: { kind: 'value', place: p }, value: v as Dec };
      }
      return { kind: 'stop' };
    }
    const alone = parseDec(text.replace(/^₹\s*/, ''));
    if (alone && /^₹?\s*\d[\d,]*$/.test(text)) return eq(alone, number) ? { kind: 'skip' } : { kind: 'stop' };
    const a = parseArith(text);
    if (!a) return { kind: 'stop' };
    if (a.op === '×' && a.terms.length === 2) {
      // A digit times its column's worth: "7 × 10 = 70".
      const [x, y] = a.terms;
      const pick = (dg: Dec, worth: Dec) => {
        const k = powerOfTen(worth);
        if (k === null || !isWhole(dg) || dg.n < BigInt(1) || dg.n > BigInt(9)) return null;
        return { digit: Number(dg.n), place: k };
      };
      const pv = pick(x, y) ?? pick(y, x);
      if (pv) {
        const cell = digits.find((d) => d.place === pv.place);
        if (!cell || cell.digit !== pv.digit) return { kind: 'stop' };
        if (litPlaces && !litPlaces.has(pv.place)) return { kind: 'stop' };
        if (done.has('value' + pv.place)) return { kind: 'skip' };
        done.add('value' + pv.place);
        return { kind: 'step', step: { kind: 'value', place: pv.place }, value: a.result };
      }
    }
    if (a.op !== '÷' && columns === 0 && columnable(a.op as ColumnOp, a.terms)) {
      columns += 1;
      return { kind: 'step', step: { kind: 'column', op: a.op as ColumnOp, terms: a.terms }, value: a.result };
    }
    return { kind: 'stop' };
  };

  const writes = writesOf(beats).filter((w) => (w.beat > chartBeat || (w.beat === chartBeat && w.op > chartOp)) && (answered < 0 || w.beat <= answered));
  let lastFull = -1;
  let stepsAtLastFull = 0;
  let current = -1;
  for (const w of writes) {
    if (w.beat !== current) {
      // Every line of the beat before was read: the scene may stop after it.
      if (current >= 0) {
        lastFull = current;
        stepsAtLastFull = steps.length;
      }
      current = w.beat;
    }
    const r = read(w);
    if (r.kind === 'stop') break;
    if (r.kind === 'skip') continue;
    steps.push(r.step);
    if (eq(r.value, keyed)) return finish(steps, 'answer');
    if (w === writes[writes.length - 1]) {
      lastFull = current;
      stepsAtLastFull = steps.length;
    }
  }
  // The lesson goes on with something else: hand back after the last line read in full.
  const kept = steps.slice(0, stepsAtLastFull);
  if (kept.length === 0 || lastFull < 0) return null;
  if (answered >= 0 ? lastFull >= answered : lastFull >= beats.length - 1) return null;
  return finish(kept, 'handback', lastFull);
}

// ── 2. The answer line ───────────────────────────────────────────────────────

function sceneFor(questionId: string, a: Arith, ends: PlaceScene['ends']): PlaceScene | null {
  if (a.op === '÷') {
    const k = powerOfTen(a.terms[1]);
    return k ? buildSlideScene({ id: questionId, number: a.terms[0], by: -k, ends }) : null;
  }
  if (a.op === '×' && a.terms.length === 2) {
    const [x, y] = a.terms;
    const ky = powerOfTen(y);
    const kx = powerOfTen(x);
    if (ky && ky <= 3) return buildSlideScene({ id: questionId, number: x, by: ky, ends });
    if (kx && kx <= 3) return buildSlideScene({ id: questionId, number: y, by: kx, ends });
  }
  return buildColumnScene({ id: questionId, op: a.op as ColumnOp, terms: a.terms, ends });
}

function answerLineLesson(questionId: string, beats: TeachBeat[], keyed: Dec, answered: number): LivingLesson<PlaceScene> | null {
  const isAnswer = (w: Written) => {
    const op = beats[w.beat].board?.[w.op];
    return !!op && op.op === 'write' && op.tone === 'answer';
  };
  const lines = writesOf(beats)
    .filter((w) => !w.label && (answered < 0 || w.beat <= answered))
    .map((w) => ({ w, a: parseArith(w.text) }))
    .filter((x): x is { w: Written; a: Arith } => !!x.a && eq(x.a.result, keyed));
  // The answer line first, then the latest line that makes the key.
  lines.sort((p, q) => Number(isAnswer(q.w)) - Number(isAnswer(p.w)) || q.w.beat - p.w.beat || q.w.op - p.w.op);
  for (const { w, a } of lines) {
    const scene = sceneFor(questionId, a, 'answer');
    if (!sound(scene)) continue;
    if (!eq(parseDec(scene.answer.value) as Dec, keyed)) continue;
    return assembleLesson(beats, scene, { beat: w.beat, op: w.op });
  }
  return null;
}

// ── 3. Hand back ─────────────────────────────────────────────────────────────

function handBackLesson(questionId: string, beats: TeachBeat[], keyed: Dec, answered: number): LivingLesson<PlaceScene> | null {
  // Only when the lesson marks its answer: the scene must stop before it.
  if (answered < 1) return null;
  const writes = writesOf(beats).filter((w) => w.beat < answered);
  // A lesson that reaches the key before its answer beat is checking it there: not a step to animate.
  if (writes.some((w) => {
    const a = parseArith(w.text);
    return !!a && eq(a.result, keyed);
  })) return null;
  for (let i = writes.length - 1; i >= 0; i--) {
    const w = writes[i];
    if (w.label) return null;
    const a = parseArith(w.text);
    // A column sum only (a slide of one digit is a place value, which needs the chart).
    if (!a || a.op === '÷' || !columnable(a.op, a.terms)) return null;
    // The last line of its beat, so the scene stands for the whole beat.
    const lastInBeat = writes.filter((x) => x.beat === w.beat).pop();
    if (lastInBeat !== w) return null;
    const scene = sceneFor(questionId, a, 'handback');
    if (!sound(scene)) return null;
    return assembleLesson(beats, scene, { beat: w.beat, op: w.op }, w.beat);
  }
  return null;
}

// ── 4. More shapes ───────────────────────────────────────────────────────────

const COLUMN_WORTH: Record<string, number> = {
  one: 0, ten: 1, hundred: 2, thousand: 3, 'ten thousand': 4, 'ten-thousand': 4,
  lakh: 5, 'ten lakh': 6, 'ten-lakh': 6, crore: 7, 'ten crore': 8, 'ten-crore': 8,
};

/** "1 lakh = 1,00,000", "ten-thousand = 10,000": a true line saying what one in a column is worth. */
export function worthLabel(text: string): boolean {
  const m = /^(?:(?:1|one|a|an)\s+)?([a-z]+(?:[\s-][a-z]+)?)\s*=\s*(\d[\d,]*)$/i.exec(text.trim());
  if (!m) return false;
  const k = COLUMN_WORTH[m[1].toLowerCase().replace(/s$/, '')];
  const v = parseDec(m[2]);
  return k !== undefined && !!v && eq(v, shift(fromInt(1), k));
}

/** Plain whole numbers in a line of options: "6516   5052   8057   8296". Null when the line is anything else. */
function optionsLine(text: string): string[] | null {
  const t = text.trim();
  if (!/^\d[\d,]*(?:\s{2,}\d[\d,]*)+$/.test(t)) return null;
  return t.split(/\s{2,}/).map((x) => x.replace(/,/g, ''));
}

/** "8 + 0 + 5 + 7 = 20": the digits of one number added, and the line true. */
export function digitSumLine(text: string): { number: string; total: number } | null {
  const m = /^(\d(?: \+ \d)+) = (\d+)$/.exec(text.trim());
  if (!m) return null;
  const digits = m[1].split(' + ').map(Number);
  const total = digits.reduce((s, d) => s + d, 0);
  if (total !== Number(m[2]) || digits[0] === 0) return null;
  return { number: digits.join(''), total };
}

/** Which option has a given digit sum: the lesson tries each option's digits in turn. */
function pickLesson(questionId: string, beats: TeachBeat[], keyed: Dec, answered: number): LivingLesson<PlaceScene> | null {
  if (answered < 0) return null;
  const writes = writesOf(beats).filter((w) => w.beat <= answered);
  let target: number | null = null;
  let options: string[] | null = null;
  for (const w of writes) {
    if (!w.label) continue;
    const t = /\bdigit sum\s*=\s*(\d+)\b/i.exec(w.text);
    if (t && target === null) target = Number(t[1]);
    const o = optionsLine(w.text);
    if (o && options === null) options = o;
  }
  if (target === null || !options) return null;
  const opts = options;
  const order: number[] = [];
  let start: Written | null = null;
  for (const w of writes) {
    if (w.label) continue;
    const line = digitSumLine(w.text);
    if (!line) continue;
    const i = opts.indexOf(line.number);
    if (i < 0 || order.includes(i)) return null;
    order.push(i);
    if (!start) start = w;
  }
  if (!start || order.length !== opts.length) return null;
  const nums = opts.map((o) => parseDec(o));
  if (nums.some((n) => !n)) return null;
  const scene = buildPickScene({ id: questionId, options: nums as Dec[], target, order });
  if (!sound(scene) || !eq(parseDec(scene.answer.value) as Dec, keyed)) return null;
  return assembleLesson(beats, scene, { beat: start.beat, op: start.op });
}

/** The place value of a 0 in the chart: "0 × 1000 = 0". */
function zeroLesson(questionId: string, beats: TeachBeat[], keyed: Dec, answered: number): LivingLesson<PlaceScene> | null {
  if (!eq(keyed, fromInt(0))) return null;
  let chart: { beat: number; op: number; number: string; highlight?: string[] } | null = null;
  beats.forEach((b, beat) => (b.board ?? []).forEach((op, i) => {
    if (!chart && (answered < 0 || beat <= answered) && op.op === 'figure' && op.spec.kind === 'placeChart') {
      chart = { beat, op: i, number: op.spec.number, highlight: op.spec.highlight };
    }
  }));
  if (!chart) return null;
  const c = chart as { beat: number; op: number; number: string; highlight?: string[] };
  const number = parseDec(c.number);
  if (!number || !/^\d+$/.test(c.number)) return null;
  const digits = digitsOf(number);
  if (digits.length !== c.number.length) return null;
  // The lesson's line names the column by its worth; the chart's highlight, when there is one, must agree.
  const line = writesOf(beats).find((w) => !w.label && w.beat >= c.beat && (answered < 0 || w.beat <= answered) && /^0 × 10*\s*=\s*0$/.test(w.text.trim().replace(/,/g, '')));
  if (!line) return null;
  const worth = /^0 × (10*)/.exec(line.text.trim().replace(/,/g, '')) as RegExpExecArray;
  const place = worth[1].length - 1;
  const lit = (c.highlight ?? []).map((h) => /^d(\d+)$/.exec(h)).filter((x): x is RegExpExecArray => !!x).map((x) => digits[Number(x[1])]?.place);
  if (lit.length > 0 && (lit.length !== 1 || lit[0] !== place)) return null;
  const scene = buildZeroScene({ id: questionId, number, place });
  if (!sound(scene) || !eq(parseDec(scene.answer.value) as Dec, keyed)) return null;
  return assembleLesson(beats, scene, { beat: c.beat, op: c.op });
}

/** "96 ÷ 8 = 12", "40.5 ÷ 9 = 4.5": one number shared by a whole number, true and exact. */
export function parseShare(text: string): { number: Dec; by: Dec; result: Dec } | null {
  const m = /^(\d[\d,]*(?:\.\d+)?) ÷ (\d+) = (\d[\d,]*(?:\.\d+)?)$/.exec(text.replace(/₹\s*/g, '').replace(/\s+/g, ' ').trim());
  if (!m) return null;
  const number = parseDec(m[1]);
  const by = parseDec(m[2]);
  const result = parseDec(m[3]);
  if (!number || !by || !result) return null;
  return eq(mul(by, result), number) ? { number, by, result } : null;
}

/**
 * An answer line the first three ways refuse: a short division, a times-table fact, or
 * × 10,000. Only the lesson's answer line, so the scene is the step that answers the
 * question; or, for a short division, a division just before an answer line that is
 * itself a division of the same result (the lesson split 600 ÷ 24 into ÷ 4, then ÷ 6).
 */
function moreAnswerLesson(questionId: string, beats: TeachBeat[], keyed: Dec, answered: number): LivingLesson<PlaceScene> | null {
  const isAnswer = (w: Written) => {
    const op = beats[w.beat].board?.[w.op];
    return !!op && op.op === 'write' && op.tone === 'answer';
  };
  const all = writesOf(beats).filter((w) => !w.label && (answered < 0 || w.beat <= answered));
  const answerIsShare = all.some((w) => isAnswer(w) && /^\S+ ÷ \S+ = \S+$/.test(w.text.replace(/₹\s*/g, '').replace(/\s+/g, ' ').trim()));
  const lines = all
    .filter((w) => isAnswer(w) || (answerIsShare && !!parseShare(w.text)))
    .map((w) => ({ w, scene: moreScene(questionId, w.text, keyed) }))
    .filter((x): x is { w: Written; scene: PlaceScene } => !!x.scene);
  lines.sort((p, q) => Number(isAnswer(q.w)) - Number(isAnswer(p.w)) || q.w.beat - p.w.beat || q.w.op - p.w.op);
  for (const { w, scene } of lines) {
    if (!sound(scene) || !eq(parseDec(scene.answer.value) as Dec, keyed)) continue;
    return assembleLesson(beats, scene, { beat: w.beat, op: w.op });
  }
  return null;
}

function moreScene(questionId: string, text: string, keyed: Dec): PlaceScene | null {
  const share = parseShare(text);
  if (share) return eq(share.result, keyed) ? buildShareScene({ id: questionId, number: share.number, by: share.by }) : null;
  const a = parseArith(text);
  if (!a || a.op !== '×' || a.terms.length !== 2 || !eq(a.result, keyed)) return null;
  const [x, y] = a.terms;
  const one = (d: Dec) => isWhole(d) && d.n >= BigInt(2) && d.n <= BigInt(9);
  if (one(x) && one(y)) return buildTableScene({ id: questionId, a: Number(x.n), b: Number(y.n) });
  const ky = powerOfTen(y);
  const kx = powerOfTen(x);
  if (ky === 4) return buildSlideScene({ id: questionId, number: x, by: 4, maxBy: 4 });
  if (kx === 4) return buildSlideScene({ id: questionId, number: y, by: 4, maxBy: 4 });
  return null;
}

/** "Greatest?   3.4,   3.9,   3.1,   3.7": compare the options column by column. */
function mostLesson(questionId: string, beats: TeachBeat[], keyed: Dec, answered: number): LivingLesson<PlaceScene> | null {
  if (answered < 0) return null;
  for (const w of writesOf(beats)) {
    if (!w.label || w.beat >= answered) continue;
    const m = /^(Greatest|Smallest)\?\s+(\d+(?:\.\d+)?(?:,\s+\d+(?:\.\d+)?)+)$/.exec(w.text.trim());
    if (!m) continue;
    const options = m[2].split(/,\s+/).map((x) => parseDec(x));
    if (options.some((o) => !o)) return null;
    const scene = buildMostScene({ id: questionId, options: options as Dec[], goal: m[1].toLowerCase() as 'greatest' | 'smallest' });
    if (!sound(scene) || !eq(parseDec(scene.answer.value) as Dec, keyed)) return null;
    return assembleLesson(beats, scene, { beat: w.beat + 1, op: 0 });
  }
  return null;
}

/**
 * "Digits: 3, 0, 4, 8, 7    smallest odd number": arrange the given digits. Ends on the
 * key when the number is the answer; or, when the lesson goes on to read something off
 * the number it writes (its hundreds digit), hands back there.
 */
function arrangeLesson(questionId: string, beats: TeachBeat[], keyed: Dec, answered: number): LivingLesson<PlaceScene> | null {
  if (answered < 0) return null;
  const writes = writesOf(beats).filter((w) => w.beat <= answered);
  let digits: number[] | null = null;
  let digitsBeat = -1;
  let goal: 'greatest' | 'smallest' | null = null;
  let parity: 'odd' | 'even' | null = null;
  let goalBeat = -1;
  for (const w of writes) {
    if (!w.label) continue;
    const d = /\bdigits:?\s+(\d(?:,\s*\d)+)\b/i.exec(w.text);
    if (d && !digits) {
      digits = d[1].split(/,\s*/).map(Number);
      digitsBeat = w.beat;
    }
    const g = /\b(greatest|smallest)\s+(?:\d-digit\s+)?(odd|even)\s+number\b/i.exec(w.text);
    if (g && !goal) {
      goal = g[1].toLowerCase() as 'greatest' | 'smallest';
      parity = g[2].toLowerCase() as 'odd' | 'even';
      goalBeat = w.beat;
    }
  }
  if (!digits || !goal || !parity) return null;
  const startBeat = Math.max(digitsBeat, goalBeat) + 1;
  if (startBeat > answered) return null;
  const made = buildArrangeScene({ id: questionId, digits, goal, parity, ends: 'answer' });
  if (!made) return null;
  if (eq(parseDec(made.answer.value) as Dec, keyed)) {
    return sound(made) ? assembleLesson(beats, made, { beat: startBeat, op: 0 }) : null;
  }
  // The lesson writes the number, then reads something else off it.
  const line = writes.find((w) => !w.label && w.beat >= startBeat && w.beat < answered && parseDec(w.text.trim())?.n !== undefined && decStr(parseDec(w.text.trim()) as Dec) === made.answer.value);
  if (!line) return null;
  const back = buildArrangeScene({ id: questionId, digits, goal, parity, ends: 'handback' });
  if (!sound(back)) return null;
  return assembleLesson(beats, back, { beat: startBeat, op: 0 }, line.beat);
}

const COUNT_WORDS: Record<string, number> = { two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7 };

/** "Smallest three-digit number = ?": a 1 and then 0s (or all 9s). */
function extremeLesson(questionId: string, beats: TeachBeat[], keyed: Dec, answered: number): LivingLesson<PlaceScene> | null {
  if (answered < 0) return null;
  for (const w of writesOf(beats)) {
    if (!w.label || w.beat >= answered) continue;
    const m = /^(smallest|greatest)\s+(two|three|four|five|six|seven)-digit number\s*=\s*\?$/i.exec(w.text.trim());
    if (!m) continue;
    const scene = buildExtremeScene({ id: questionId, goal: m[1].toLowerCase() as 'greatest' | 'smallest', digits: COUNT_WORDS[m[2].toLowerCase()] });
    if (!sound(scene) || !eq(parseDec(scene.answer.value) as Dec, keyed)) return null;
    return assembleLesson(beats, scene, { beat: w.beat + 1, op: 0 });
  }
  return null;
}

// ── 5. Grade 4 shapes ────────────────────────────────────────────────────────
//
// Design/living-maths/G4-PLAN.md, Phase 2. Tried only for Grade 4 questions and only when
// every shape above makes nothing, so no Grade 5 scene changes.
//   - A small sum ("63 + 6 = ?", "44 − 16 = ?"): the lesson splits it into tens and ones; the
//     scene works it in the tens and ones columns, from the question line to the answer line.
//     Every line the lesson writes in between must be a true line of whole numbers (its tens
//     and ones working), so the scene stands in for nothing but that working.
//   - Which option has a given digit sum, as Grade 4 lessons write it: "Which number has a digit
//     sum of 11?", then each option as a label and its digits added.
//   - The chart, stepping over labels that only name the columns.
//   - The greatest or smallest number from given digits ("largest 4-digit number", with or
//     without odd or even).

/** "ones 9,   tens 8,   hundreds 4,   thousands 2": every column named holds that digit of the chart. */
function seatLabel(text: string, digits: Array<{ digit: number; place: number }>): boolean {
  const parts = text.split(',').map((p) => p.trim()).filter(Boolean);
  if (parts.length === 0) return false;
  return parts.every((p) => {
    const m = /^([a-z]+(?:[\s-][a-z]+)?)\s+(\d)$/i.exec(p);
    if (!m) return false;
    const place = COLUMN_WORTH[m[1].toLowerCase().replace(/s$/, '')];
    if (place === undefined) return false;
    const cell = digits.find((d) => d.place === place);
    return !!cell && cell.digit === Number(m[2]);
  });
}

/**
 * The question's own sum, Grade 4: the lesson's first given line is one column sum with "?" for
 * the answer ("12.1212 + 17.005 = ?", "0.0357 × 100 = ?"), the line is true with the keyed
 * answer put in (parseArith checks it), and the lesson works before it answers. The scene works
 * that sum in columns (or slides it) from the question's own numbers and ends on the key; the
 * lesson's own route to the same answer (tens and ones, rounding) is what it replaces.
 */
function givenSumLesson(questionId: string, beats: TeachBeat[], keyed: Dec, answered: number): LivingLesson<PlaceScene> | null {
  if (answered < 0) return null;
  const given = writesOf(beats).find((w) => {
    const op = beats[w.beat].board?.[w.op];
    return !!op && op.op === 'write' && op.tone === 'given';
  });
  if (!given || given.beat > answered) return null;
  const m = /^(.+?)\s*=\s*\?\s*$/.exec(given.text.replace(/\s+/g, ' ').trim());
  if (!m) return null;
  const a = parseArith(`${m[1]} = ${decStr(keyed)}`);
  if (!a) return null;
  // A slide (× or ÷ by 10, 100, 1000; parseArith allows ÷ only by those) or a column sum.
  const slide = a.op === '÷' || (a.op === '×' && a.terms.length === 2 && a.terms.some((t) => (powerOfTen(t) ?? 0) > 0));
  if (!slide && (a.op === '÷' || !columnable(a.op, a.terms))) return null;
  const scene = sceneFor(questionId, a, 'answer');
  if (!sound(scene) || !eq(parseDec(scene.answer.value) as Dec, keyed)) return null;
  return assembleLesson(beats, scene, { beat: given.beat, op: given.op + 1 });
}

/** A list of plain numbers: "0.5, 0.05, 0.55, 0.505", "0.007    0.07    7.07    0.70", "0.5 or 0.05". */
function numberList(text: string): Dec[] | null {
  const items = text.trim().split(/\s*,\s*|\s{2,}|\s+or\s+/);
  if (items.length < 2 || !items.every((x) => /^\d+(?:\.\d+)?$/.test(x))) return null;
  const out = items.map((x) => parseDec(x));
  return out.every((d) => !!d) ? (out as Dec[]) : null;
}

/**
 * Which of three or more numbers is the greatest or smallest, as Grade 4 lessons ask it:
 * "Greatest: 0.5, 0.05, 0.55, 0.505 ?", or "Which is the smallest?" with the options on the next
 * label. The scene starts on the beat after the question's own lines.
 */
function mostG4Lesson(questionId: string, beats: TeachBeat[], keyed: Dec, answered: number): LivingLesson<PlaceScene> | null {
  if (answered < 0) return null;
  const labels = writesOf(beats).filter((w) => w.label && w.beat < answered);
  for (let i = 0; i < labels.length; i++) {
    const t = labels[i].text.trim();
    const m = /^(?:Which is (?:the )?)?(greatest|greater|largest|biggest|smallest|smaller|least)(?::\s*(.+?))?\s*\?$/i.exec(t);
    if (!m) continue;
    const word = m[1].toLowerCase();
    const goal = /^(smallest|smaller|least)$/.test(word) ? 'smallest' : 'greatest';
    let options = m[2] ? numberList(m[2]) : null;
    let last = labels[i];
    if (!m[2] && labels[i + 1] && labels[i + 1].beat === labels[i].beat) {
      options = numberList(labels[i + 1].text);
      last = labels[i + 1];
    }
    // The scene's words ("Here are the 3 numbers", "they all have 0", "the greatest") are for a
    // list of three or more, so a two-number "which is greater" stays with the lesson.
    if (!options || options.length < 3 || /^(greater|smaller)$/.test(word)) return null;
    const scene = buildMostScene({ id: questionId, options, goal });
    if (!sound(scene) || !eq(parseDec(scene.answer.value) as Dec, keyed)) return null;
    if (last.beat + 1 > answered) return null;
    return assembleLesson(beats, scene, { beat: last.beat + 1, op: 0 });
  }
  return null;
}

/**
 * Change from a payment: "Rs.97 − Rs.72 = Rs.25", then the answer "Change = Rs.25". The lesson's
 * beats before it (the bill worked out) play as written; the scene works the take-away in
 * columns and ends on the key. Nothing but the answer may be written between the two.
 */
function changeLesson(questionId: string, beats: TeachBeat[], keyed: Dec, answered: number): LivingLesson<PlaceScene> | null {
  if (answered < 0) return null;
  const writes = writesOf(beats).filter((w) => w.beat <= answered);
  const money = (x: string) => x.replace(/Rs\.?\s*|₹\s*/g, '');
  const at = writes.findIndex((w) => !w.label && /^(?:Rs\.?\s*|₹\s*)\d+ − (?:Rs\.?\s*|₹\s*)\d+ = (?:Rs\.?\s*|₹\s*)\d+$/.test(w.text.trim()));
  if (at < 0) return null;
  const a = parseArith(money(writes[at].text));
  if (!a || a.op !== '−' || !eq(a.result, keyed)) return null;
  // Then only the answer, naming the key.
  const rest = writes.slice(at + 1);
  if (rest.length !== 1) return null;
  const end = beats[rest[0].beat].board?.[rest[0].op];
  if (!end || end.op !== 'write' || end.tone !== 'answer') return null;
  const said = /^(?:Change\s*=\s*)?(?:Rs\.?\s*|₹\s*)(\d+)$/i.exec(rest[0].text.trim());
  if (!said || !eq(parseDec(said[1]) as Dec, keyed)) return null;
  const small = smallSum('−', a.terms);
  const scene = buildColumnScene({ id: questionId, op: '−', terms: a.terms, ...(small ? { small: true } : {}) });
  if (!sound(scene) || !eq(parseDec(scene.answer.value) as Dec, keyed)) return null;
  return assembleLesson(beats, scene, { beat: writes[at].beat, op: writes[at].op });
}

/** A line of whole numbers with + and −, every part worth the same: "63 = 60 + 3", "3 + 6 = 9". */
function trueWholeLine(text: string): boolean {
  const parts = text.replace(/\s+/g, ' ').trim().split(' = ');
  if (parts.length < 2) return false;
  const worth = (p: string): bigint | null => {
    const m = /^\d+(?: [+−] \d+)*$/.exec(p.trim());
    if (!m) return null;
    const bits = p.trim().split(' ');
    let v = BigInt(bits[0]);
    for (let i = 1; i < bits.length; i += 2) v = bits[i] === '+' ? v + BigInt(bits[i + 1]) : v - BigInt(bits[i + 1]);
    return v;
  };
  const vs = parts.map(worth);
  return vs.every((v) => v !== null && v === vs[0]);
}

function smallSumLesson(questionId: string, beats: TeachBeat[], keyed: Dec, answered: number): LivingLesson<PlaceScene> | null {
  if (answered < 0) return null;
  const writes = writesOf(beats).filter((w) => w.beat <= answered);
  const first = writes[0];
  if (!first || first.label) return null;
  const q = /^(\d+) ([+−]) (\d+) = \?$/.exec(first.text.trim());
  if (!q) return null;
  const op = q[2] as ColumnOp;
  const terms = [parseDec(q[1]), parseDec(q[3])];
  if (terms.some((t) => !t)) return null;
  // The answer line: the same sum, coming to the key.
  const last = writes[writes.length - 1];
  const lastOp = beats[last.beat].board?.[last.op];
  if (last === first || last.label || !lastOp || lastOp.op !== 'write' || lastOp.tone !== 'answer') return null;
  const a = parseArith(last.text);
  if (!a || a.op !== op || a.terms.length !== 2 || !eq(a.terms[0], terms[0] as Dec) || !eq(a.terms[1], terms[1] as Dec) || !eq(a.result, keyed)) return null;
  // In between: only the lesson's own tens-and-ones working, every line true.
  if (!writes.slice(1, -1).every((w) => !w.label && trueWholeLine(w.text))) return null;
  const scene = buildColumnScene({ id: questionId, op, terms: terms as Dec[], small: true });
  if (!sound(scene) || !eq(parseDec(scene.answer.value) as Dec, keyed)) return null;
  return assembleLesson(beats, scene, { beat: first.beat, op: first.op });
}

/** "Which number has a digit sum of 11?", then each option as a label, then its digits added. */
function digitSumOfLesson(questionId: string, beats: TeachBeat[], keyed: Dec, answered: number): LivingLesson<PlaceScene> | null {
  if (answered < 0) return null;
  const writes = writesOf(beats).filter((w) => w.beat <= answered);
  const ask = writes.findIndex((w) => w.label && /\bdigit sum of (\d+)\b/i.test(w.text));
  if (ask < 0) return null;
  const target = Number((/\bdigit sum of (\d+)\b/i.exec(writes[ask].text) as RegExpExecArray)[1]);
  const options: string[] = [];
  let pending: string | null = null;
  let start: Written | null = null;
  for (const w of writes.slice(ask + 1)) {
    const op = beats[w.beat].board?.[w.op];
    const isAnswer = !!op && op.op === 'write' && op.tone === 'answer';
    if (isAnswer) {
      // The answer line names the key, and nothing is left untried.
      if (w !== writes[writes.length - 1] || pending !== null) return null;
      const said = parseDec(w.text.trim());
      if (!said || !/^\d[\d,]*$/.test(w.text.trim()) || !eq(said, keyed)) return null;
      continue;
    }
    if (w.label) {
      // An option, written before its digits are added.
      if (pending !== null || !/^\d+$/.test(w.text.trim())) return null;
      pending = w.text.trim();
      if (!start) start = w;
      continue;
    }
    const line = digitSumLine(w.text);
    if (!line) return null;
    // The first option may be named only in words; every other one is written first.
    if (pending === null && options.length > 0) return null;
    if (pending !== null && pending !== line.number) return null;
    if (!start) start = w;
    options.push(line.number);
    pending = null;
  }
  if (!start || options.length < 2 || new Set(options).size !== options.length) return null;
  const nums = options.map((o) => parseDec(o));
  if (nums.some((n) => !n)) return null;
  const scene = buildPickScene({ id: questionId, options: nums as Dec[], target, order: options.map((_, i) => i) });
  if (!sound(scene) || !eq(parseDec(scene.answer.value) as Dec, keyed)) return null;
  return assembleLesson(beats, scene, { beat: start.beat, op: start.op });
}

/** "Digits 7, 0, 3, 5: largest 4-digit number = ?", "Digits 5, 3, 8, 1: largest 4-digit EVEN number = ?". */
function arrangeG4Lesson(questionId: string, beats: TeachBeat[], keyed: Dec, answered: number): LivingLesson<PlaceScene> | null {
  if (answered < 0) return null;
  const writes = writesOf(beats).filter((w) => w.beat <= answered);
  const asked = writes.find((w) => w.label);
  if (!asked) return null;
  const m = /^Digits:?\s+(\d(?:,\s*\d)+):\s+(greatest|largest|smallest)\s+(?:(\d)-digit\s+)?(?:(odd|even)\s+)?number\s*=\s*\?$/i.exec(asked.text.trim());
  if (!m) return null;
  const digits = m[1].split(/,\s*/).map(Number);
  if (m[3] && Number(m[3]) !== digits.length) return null;
  const goal = m[2].toLowerCase() === 'smallest' ? 'smallest' : 'greatest';
  const parity = m[4] ? (m[4].toLowerCase() as 'odd' | 'even') : undefined;
  // Everything the lesson writes up to its answer is the number filling up ("7   5   3   _"), a
  // comparison with another choice, or the answer itself.
  const startBeat = asked.beat + 1;
  if (startBeat > answered) return null;
  const made = buildArrangeScene({ id: questionId, digits, goal, ...(parity ? { parity } : {}), ends: 'answer' });
  if (!sound(made) || !eq(parseDec(made.answer.value) as Dec, keyed)) return null;
  const answer = made.answer.value;
  const ok = writes.filter((w) => w !== asked).every((w) => {
    const t = w.text.trim();
    if (/^(?:[\d_]\s+)+[\d_]$/.test(t)) {
      // The number filling up: each digit written sits where the scene puts it.
      const seats = t.split(/\s+/);
      return seats.length === answer.length && seats.every((d, i) => d === '_' || d === answer.charAt(i));
    }
    const op = beats[w.beat].board?.[w.op];
    return !!op && op.op === 'write' && op.tone === 'answer' && !!parseDec(t) && eq(parseDec(t) as Dec, keyed);
  });
  if (!ok) return null;
  return assembleLesson(beats, made, { beat: startBeat, op: 0 });
}

// ── 6. A chain of column sums (Grade 4, Release 4.3) ─────────────────────────
//
// A word problem the lesson works in two or three written steps, each a column sum, each later
// step starting from a number an earlier step made ("28.75 + 12.50 = 41.25", then "50.00 − 41.25 =
// 8.75"). The place board alone may not animate only the last of them (../g4Gate.ts), so the scene
// works every step, in the lesson's order (./chain.ts). Tried last, for Grade 4 only.

/** "9 × 12 = 90 + 18 = 108", "Rs.97 − Rs.72 = Rs.25": a true line of one operation; middle parts must be worth the same. */
export function chainArith(text: string): Arith | null {
  const t = text.replace(/Rs\.?\s*|₹\s*/g, '').replace(/\s+/g, ' ').trim();
  const parts = t.split(' = ');
  if (parts.length < 2) return null;
  const last = parts[parts.length - 1];
  const a = parseArith(`${parts[0]} = ${last}`);
  if (!a) return null;
  for (const mid of parts.slice(1, -1)) {
    const v = /^\d[\d,]*(?:\.\d+)?$/.test(mid) ? parseDec(mid) : null;
    if (v ? !eq(v, a.result) : !parseArith(`${mid} = ${last}`)) return null;
  }
  return a;
}

/** The numbers the question itself gives (the lesson's given lines). */
function givenDecs(beats: TeachBeat[]): Set<string> {
  const out = new Set<string>();
  for (const b of beats) {
    for (const op of b.board ?? []) {
      if (op.op !== 'write' || op.tone !== 'given') continue;
      for (const m of op.text.match(/\d[\d,]*(?:\.\d+)?/g) ?? []) {
        const d = parseDec(m);
        if (d) out.add(decStr(d));
      }
    }
  }
  return out;
}

/** "11 = 10 + 1": a given number split into parts, the line true. The parts, or null. */
function splitOfGiven(text: string, given: Set<string>): Dec[] | null {
  const m = /^(\d[\d,]*(?:\.\d+)?) = (.+)$/.exec(text.replace(/\s+/g, ' ').trim());
  if (!m) return null;
  const whole = parseDec(m[1]);
  if (!whole || !given.has(decStr(whole))) return null;
  const a = parseArith(`${m[2]} = ${m[1]}`);
  return a && a.op === '+' ? a.terms : null;
}

/** The left side of a step as written: "3912 − 2198". */
function lhsOf(text: string): string {
  return text.replace(/Rs\.?\s*|₹\s*/g, '').replace(/\s+/g, ' ').trim().split(' = ')[0];
}

function chainLesson(
  questionId: string,
  beats: TeachBeat[],
  correctOptionText: string,
  keyed: Dec,
  answered: number,
  node?: string,
): LivingLesson<PlaceScene> | null {
  if (answered < 0) return null;
  const writes = writesOf(beats).filter((w) => w.beat <= answered);
  const given = givenDecs(beats);
  // Numbers the question gives, or parts of one the lesson splits ("12 = 10 + 2").
  const known = new Set(given);
  for (const w of writes) for (const p of splitOfGiven(w.text, given) ?? []) known.add(decStr(p));
  const parsed = writes.map((w) => ({ w, a: w.label ? null : chainArith(w.text) }));
  // What a step needs from an earlier one: its numbers the question does not give (a slide's 10 is the move).
  const worked = (i: number, v: string) => parsed.slice(0, i).some((p) => !!p.a && decStr(p.a.result) === v);
  // A slide's 10, 100 or 1000 is the move itself, unless the lesson worked it out (then it is a
  // number of the story, not "times ten"): refused.
  const needs = (a: Arith, i: number): string[] | null => {
    const k = chainKind({ op: a.op, terms: a.terms });
    let terms = a.terms;
    if (k && k.kind === 'slide') {
      const power = a.terms.find((t) => !eq(t, k.number)) as Dec;
      if (!known.has(decStr(power)) && worked(i, decStr(power))) return null;
      terms = [k.number];
    }
    return terms.map(decStr).filter((v) => !known.has(v));
  };
  for (let fi = parsed.length - 1; fi >= 0; fi--) {
    const fa = parsed[fi].a;
    if (!fa || !eq(fa.result, keyed)) continue;
    const chain = [fi];
    let need: string[] | null = needs(fa, fi);
    for (let j = fi - 1; j >= 0 && need && need.length > 0; j--) {
      const a = parsed[j].a;
      if (!a) continue;
      const v = decStr(a.result);
      if (!need.includes(v)) continue;
      chain.unshift(j);
      const more = needs(a, j);
      need = more ? need.filter((x) => x !== v).concat(more) : null;
    }
    if (!need || need.length > 0 || chain.length < 2 || chain.length > MAX_CHAIN_STEPS) continue;
    const steps: ChainStep[] = chain.map((i) => {
      const a = parsed[i].a as Arith;
      return { op: a.op, terms: a.terms };
    });
    // Worth the written method: at least one step is a column sum with a number of three or more
    // digits or a decimal, or a multiplication in columns (not only slides or small sums).
    if (!steps.some((st) => {
      const k = chainKind(st);
      if (!k || k.kind === 'slide') return false;
      if (k.kind === 'column') return columnable(k.op, k.terms);
      return k.kind === 'decProduct' || k.big.n >= BigInt(10);
    })) continue;
    const startBeat = parsed[chain[0]].w.beat;
    // Every other line from the first step's beat to the answer is side working the scene stands
    // in for, and true: a label, a true line, a number written with more zeros, a given number
    // split, or a step's own sum written before it is worked.
    const lhs = new Set(chain.map((i) => lhsOf(parsed[i].w.text)));
    const inChain = new Set(chain);
    const side = parsed.every((p, i) => {
      if (p.w.beat < startBeat || inChain.has(i) || p.w.label || p.a) return true;
      const t = p.w.text.replace(/Rs\.?\s*|₹\s*/g, '').replace(/\s+/g, ' ').trim();
      const pad = /^(\d[\d,]*(?:\.\d+)?) = (\d[\d,]*(?:\.\d+)?)$/.exec(t);
      if (pad && eq(parseDec(pad[1]) as Dec, parseDec(pad[2]) as Dec)) return true;
      if (splitOfGiven(t, given)) return true;
      if (parseShare(t)) return true;
      return lhs.has(t.replace(/ = \?$/, ''));
    });
    if (!side) continue;
    // The lesson's beats between two steps that write nothing (why the next step, the child's
    // turn) are said in their place. Any other turn from the first step to the answer would be
    // lost with the beat it sits in: refused.
    const stepBeats = chain.map((i) => parsed[i].w.beat);
    const writesIn = (b: number) => (beats[b].board ?? []).some((op) => op.op === 'write');
    const notes: ChainNote[][] = stepBeats.map(() => []);
    let turns = true;
    for (let b = startBeat; b <= answered; b++) {
      const beat = beats[b];
      const next = stepBeats.findIndex((sb) => sb > b);
      const between = next > 0 && !writesIn(b);
      if (between) {
        const ask = beat.ask && beat.ask.kind === 'choose'
          ? { prompt: beat.say, choices: beat.ask.choices, answer: beat.ask.answer, ifNot: beat.ask.ifNot }
          : undefined;
        notes[next].push(ask ? { say: beat.say, ask } : { say: beat.say });
      } else if (beat.ask) {
        turns = false;
      }
    }
    if (!turns) continue;
    const scene = buildChainScene({ id: questionId, steps, notes });
    if (!sound(scene) || !eq(parseDec(scene.answer.value) as Dec, keyed)) continue;
    // A board tried after this one that teaches the question keeps it.
    if (laterBoardTeaches(questionId, beats, correctOptionText, node)) return null;
    return assembleLesson(beats, scene, { beat: startBeat, op: 0 });
  }
  return null;
}

/**
 * The boards tried after this one in the chapters it shares with them (../registry.ts, BOARDS
 * order): the expressions board (operations, decimals) and the sequence strip (place value). A
 * chain is this board's last Grade 4 way, so it keeps out of their way: when one of them would
 * teach the question (its truth checks and the Grade 4 gate pass), it keeps it. No chapter given:
 * every chapter the two share with this board is asked.
 */
function laterBoardTeaches(questionId: string, beats: TeachBeat[], correctOptionText: string, node?: string): boolean {
  const later: ReadonlyArray<BoardLogic> = [exprLogic, sequenceLogic];
  for (const board of later) {
    const chapters = node ? [node] : Array.from(PLACE_NODES);
    for (const chapter of chapters) {
      if (!board.nodes.has(chapter) || !PLACE_NODES.has(chapter)) continue;
      const lesson = board.fromLesson(questionId, beats, correctOptionText, chapter);
      if (lesson && board.problems(lesson.scene).length === 0 && g4GateProblems(lesson, beats).length === 0) return true;
    }
  }
  return false;
}
