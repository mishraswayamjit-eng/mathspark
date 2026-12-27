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
import { buildChartScene, buildColumnScene, buildSlideScene, columnable, type ChartStep, type ColumnOp } from './build';
import { placeProblems } from './checks';
import { decStr, digitsOf, eq, fromInt, isWhole, parseDec, shift, sub, add, mul, type Dec } from './num';
import type { PlaceScene } from './types';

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
): LivingLesson<PlaceScene> | null {
  const keyed = keyedNumber(correctOptionText);
  if (!keyed || mentionsMillions(beats)) return null;
  const answered = answeredAt(beats);
  return (
    chartLesson(questionId, beats, keyed, answered)
    ?? answerLineLesson(questionId, beats, keyed, answered)
    ?? handBackLesson(questionId, beats, keyed, answered)
  );
}

// ── 1. The chart ─────────────────────────────────────────────────────────────

type Reading = { kind: 'skip' } | { kind: 'stop' } | { kind: 'step'; step: ChartStep; value: Dec };

function chartLesson(questionId: string, beats: TeachBeat[], keyed: Dec, answered: number): LivingLesson<PlaceScene> | null {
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
