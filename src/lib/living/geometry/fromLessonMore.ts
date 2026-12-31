/**
 * The newer kinds of geometry scene (./buildMore.ts), for questions the first five kinds
 * cannot serve (./fromLesson.ts tries those first, unchanged). Same contract as there:
 *
 *   - the lesson's first figure is one these kinds draw, every number on the stage that is
 *     given is a number the question states (the lesson's given lines), and every "so many
 *     times" or "so many parts" the scene uses is stated too;
 *   - the lesson works before it answers: its answer comes after the figure, and nothing is
 *     worked out before the figure (restating the question as an equation is fine);
 *   - the scene agrees with the answer: the keyed answer is the scene's value and the
 *     question asks for exactly that, or the lesson itself writes the scene's value and its
 *     own remaining beats (checked offline to end on the keyed answer) take it from there;
 *   - the scene passes every truth rule (./checks.ts).
 * Questions about compass bearings or clocks never get one (held back by the owner).
 * Nothing here grades, scores or saves, and nothing calls a model.
 */

import type { AnglesFigure, FigureSpec, RectangleFigure, TriangleFigure } from '@/lib/figures/types';
import type { TeachBeat } from '@/lib/teach/types';
import { div, eq, mul, q, type Q } from '../build/rational';
import { answeredAt, assembleLesson, type LivingLesson } from '../lessonParts';
import { buildAngleParts, buildCrossing, buildIsoBase, buildSideBack, buildTriPerimeter, type SideBackInput } from './buildMore';
import { geometryProblems } from './checks';
import { beatReaching, firstFigure, numbersOf, workStarts } from './lessonRead';
import { isMystery, keyedNumber, parseAngle, parseLength } from './numbers';
import type { GeoScene } from './types';

/** Bearings and clock angles stay on the ordinary lesson. */
const HELD_BACK = /\b(north|south|east|west|bearings?|compass|clocks?|o'clock|hour hand|minute hand)\b/i;

/** A scene, what it may answer directly, and the numbers on its stage the question must state. */
interface Plan {
  scene: GeoScene;
  /** The question asks for exactly the scene's value (so a matching keyed answer may end the lesson). */
  asksResult: boolean;
  /** Numbers the question must state for this scene (given angles, sides, "3 times"). */
  stated: Q[];
}

interface Read {
  spec: FigureSpec;
  /** The question as the lesson states it (its given lines): the numbers come from here. */
  stated: string;
  /** That, and what the lesson writes as the question before its figure ("Perimeter = ?"): what is asked. */
  asked: string;
}

export function moreFromLesson(questionId: string, beats: TeachBeat[], correctOptionText: string): LivingLesson<GeoScene> | null {
  const fig = firstFigure(beats);
  const start = workStarts(beats);
  if (!fig || !start) return null;
  if (fig.spec.kind !== 'angles' && fig.spec.kind !== 'triangle' && fig.spec.kind !== 'rectangle') return null;

  const given: string[] = [];
  for (const b of beats) for (const o of b.board ?? []) if (o.op === 'write' && o.tone === 'given') given.push(o.text);
  const stated = (given.length > 0 ? given : beats.slice(0, fig.beat + 1).map((b) => b.say)).join(' \n ');
  const statedNumbers = numbersOf(stated);

  // The lesson must work before it answers, with nothing worked out before its figure.
  const answered = answeredAt(beats);
  if (answered >= 0 && answered <= fig.beat) return null;
  for (let b = 0; b <= fig.beat; b++) {
    const ops = beats[b].board ?? [];
    for (let i = 0; i < ops.length && (b < fig.beat || i < fig.op); i++) {
      const o = ops[i];
      if (o.op !== 'write' || o.tone === 'given' || o.label || o.text.includes('?')) continue;
      // Restating the question as an equation in a letter ("x + x = 180") works nothing out.
      if (/^[a-z\d\s+()=]+$/.test(o.text) && /[a-z]/.test(o.text) && !/=\s*[a-z]*\s*$/.test(o.text) && restates(o.text)) continue;
      // So does writing out the sum the question asks for, of numbers it states ("3.2 + 4.6 + 5.3").
      if (/^[\d.\s+]+$/.test(o.text) && numbersOf(o.text).every((v) => statedNumbers.some((w) => eq(v, w)))) continue;
      return null;
    }
  }

  const said = beats.slice(0, fig.beat + 1).map((b) => b.say).join(' ');
  if (HELD_BACK.test(stated) || HELD_BACK.test(said)) return null;

  const restated: string[] = [];
  for (let b = 0; b <= fig.beat; b++) for (const o of beats[b].board ?? []) if (o.op === 'write' && o.tone !== 'given' && o.text.includes('?')) restated.push(o.text);
  const read: Read = { spec: fig.spec, stated, asked: [stated, ...restated].join(' \n ') };
  let plan: Plan | null = null;
  try {
    plan = isoPlan(questionId, read) ?? partsPlan(questionId, read, beats, fig.beat, answered, correctOptionText) ?? crossingPlan(questionId, read)
      ?? triPerimeterPlan(questionId, read) ?? sideBackPlan(questionId, read, beats, fig.beat, answered, correctOptionText);
  } catch {
    // A value the board cannot write exactly (a third as a decimal), or anything unexpected: no scene.
    plan = null;
  }
  if (!plan || geometryProblems(plan.scene).length > 0) return null;

  for (const v of plan.stated) if (!statedNumbers.some((s) => eq(s, v))) return null;

  const value = plan.scene.result.value;
  const keyed = keyedNumber(correctOptionText, plan.scene.result.family, plan.scene.result.unit);
  if (keyed && eq(keyed, value) && plan.asksResult) return assembleLesson(beats, plan.scene, start);

  // The lesson takes it from the scene's value to the keyed answer itself.
  const reached = beatReaching(beats, fig.beat, value);
  if (reached < 0 || reached >= beats.length - 1) return null;
  if (answered >= 0 && reached > answered) return null;
  return assembleLesson(beats, plan.scene, start, reached);
}

/** An equation that only restates: a letter, whole numbers, + and one "=". */
function restates(text: string): boolean {
  return (text.match(/=/g) ?? []).length === 1;
}

// ── Isosceles: the two equal angles ───────────────────────────────────────────

function isoPlan(id: string, r: Read): Plan | null {
  if (r.spec.kind !== 'triangle') return null;
  const f: TriangleFigure = r.spec;
  if (f.shape !== 'isosceles' || !f.angles) return null;
  const apex = parseAngle(f.angles.a);
  if (!apex || !isMystery(f.angles.b) || !isMystery(f.angles.c)) return null;
  // The question says the two sides are equal (in words, or as two equal lengths it states).
  const twinSides = !!f.sides?.ab && f.sides.ab === f.sides.ca && numbersOf(f.sides.ab).length === 1
    && numbersOf(r.stated).some((v) => eq(v, numbersOf(f.sides!.ab!)[0]));
  if (!/isosceles|\bequal\b/i.test(r.stated) && !twinSides) return null;
  const scene = buildIsoBase({ id, apex });
  if (!scene) return null;
  return { scene, asksResult: /\b(each|other two|both)\b/i.test(r.stated), stated: [apex.value] };
}

// ── Angles that are equal parts ───────────────────────────────────────────────

/** How many parts a label is: "x" 1, "3x" 3, "x + x" 2, "small" 1, "3 times as big" 3, "?" 1. */
function partsOf(label: string): { parts: number; letter?: string; word?: boolean; open?: boolean } | null {
  const t = label.trim();
  if (t === '?') return { parts: 1, open: true };
  let m = /^([a-z])$/i.exec(t);
  if (m) return { parts: 1, letter: m[1] };
  m = /^(\d+)\s*([a-z])$/i.exec(t);
  if (m) return { parts: Number(m[1]), letter: m[2] };
  m = /^([a-z])(?:\s*\+\s*([a-z]))+$/i.exec(t);
  if (m) {
    const letters = t.split('+').map((s) => s.trim());
    if (letters.every((l) => l === letters[0])) return { parts: letters.length, letter: letters[0] };
    return null;
  }
  if (/^small(er)?$/i.test(t)) return { parts: 1, word: true };
  m = /^(\d+) times as (big|large)$/i.exec(t);
  if (m) return { parts: Number(m[1]), word: true };
  return null;
}

function partsPlan(id: string, r: Read, beats: TeachBeat[], figBeat: number, answered: number, keyedText: string): Plan | null {
  if (r.spec.kind !== 'angles') return null;
  const f: AnglesFigure = r.spec;
  const total = f.layout === 'onLine' ? 180 : f.layout === 'inRightAngle' ? 90 : null;
  if (total === null || f.parts.length !== 2) return null;
  const read = f.parts.map((p) => partsOf(p.label));
  if (read.some((x) => !x)) return null;
  const rs = read as NonNullable<ReturnType<typeof partsOf>>[];
  const open = rs.filter((x) => x.open).length;
  const words = rs.filter((x) => x.word).length;
  const letters = new Set(rs.map((x) => x.letter).filter(Boolean));
  // One way of writing them: both "?" (and the question says they are equal), both words, or one letter.
  if (open > 0 && (open !== rs.length || !/\bequal\b/i.test(r.stated))) return null;
  if (words > 0 && words !== rs.length) return null;
  if (letters.size > 1 || (letters.size === 1 && rs.some((x) => !x.letter))) return null;
  const parts = rs.map((x) => x.parts);
  if (!parts.includes(1)) return null;
  const labels = f.parts.map((p, i) => (rs[i].word ? (parts[i] === 1 ? '1 part' : `${parts[i]} parts`) : p.label.trim()));
  const equal = parts.every((p) => p === 1);
  const n = parts.reduce((s, p) => s + p, 0);
  const unitValue = div(q(total), q(n));
  const valueOf = (i: number) => mul(unitValue, q(parts[i]));

  // Which angle to work out: the one the keyed answer is, when the question asks for it;
  // otherwise the last one the lesson works out on its way to its own answer.
  const keyed = keyedNumber(keyedText, 'angle', 'deg');
  const small = parts.indexOf(1);
  const bigIdx = equal ? small : 1 - small;
  const asksBig = /\b(larger|largest|bigger|biggest|greater)\b/i.test(r.asked);
  const asksSmall = /\b(smaller|smallest)\b/i.test(r.asked) || /\bvalue of [a-z]\b/i.test(r.asked);
  const asksEach = /\beach\b/i.test(r.asked);
  const further = /\b(opposite|half|halves|bisect\w*|cut|split|triangle|four|all)\b/i.test(r.asked);
  let result = -1;
  let asksResult = false;
  if (keyed && !further) {
    if (equal && asksEach && eq(keyed, unitValue)) { result = small; asksResult = true; }
    else if (!equal && asksBig && eq(keyed, valueOf(bigIdx))) { result = bigIdx; asksResult = true; }
    else if (!equal && asksSmall && eq(keyed, valueOf(small))) { result = small; asksResult = true; }
  }
  if (result < 0) {
    const at = equal ? -1 : beatReaching(beats, figBeat, valueOf(bigIdx));
    const reachesBig = at >= 0 && (answered < 0 || at <= answered);
    result = reachesBig ? bigIdx : small;
  }
  const scene = buildAngleParts({ id, total, parts, labels, result });
  if (!scene) return null;
  // A count written as a number in a label ("3x", "3 times as big") must be one the question states;
  // "x + x" shows its count itself.
  const counts = parts.filter((p, i) => p > 1 && /\d/.test(f.parts[i].label)).map((p) => q(p));
  return { scene, asksResult, stated: counts };
}

// ── Two straight lines crossing ───────────────────────────────────────────────

function crossingPlan(id: string, r: Read): Plan | null {
  if (r.spec.kind !== 'angles') return null;
  const f: AnglesFigure = r.spec;
  if (f.layout !== 'crossing' || f.parts.length !== 4) return null;
  const known = parseAngle(f.parts[0].label);
  if (!known) return null;
  // The other three are not given; the one straight across is what the scene finds.
  if (f.parts.slice(1).some((p) => parseAngle(p.label))) return null;
  const short = (s: string) => (s.trim().length <= 2 ? s.trim() : '?');
  const labels = f.parts.slice(1).map((p) => short(p.label)) as [string, string, string];
  const scene = buildCrossing({ id, known, labels });
  if (!scene) return null;
  const asksResult = /\bopposite\b/i.test(r.stated) && !/\b(half|halves|bisect\w*|cut|split|sum|add)\b/i.test(r.stated);
  return { scene, asksResult, stated: [known.value] };
}

// ── Perimeters ────────────────────────────────────────────────────────────────

type Length = NonNullable<ReturnType<typeof parseLength>>;

/** A side the figure leaves open: "?", or not written at all. */
function open(label: string | undefined): boolean {
  return label === undefined || label.trim() === '?';
}

/** The perimeter the question states: "Perimeter = 48 cm", "perimeter 40 cm" (exactly one). */
function statedPerimeter(texts: string[]): Length | null {
  const found: Length[] = [];
  for (const t of texts) {
    const re = /perimeter\s*(?:=|is|of)?\s*(\d[\d,]*(?:\.\d+)?\s*(?:mm|cm|m|km))\b/gi;
    let m: RegExpExecArray | null;
    while ((m = re.exec(t)) !== null) {
      const v = parseLength(m[1]);
      if (v) found.push(v);
    }
  }
  if (found.length === 0) return null;
  if (found.some((f) => !eq(f.value, found[0].value) || f.unit !== found[0].unit)) return null;
  return found[0];
}

const ASKS_SIDE = /\b(each side|side|third side|breadth|length|width)\s*=\s*\?/i;

function triPerimeterPlan(id: string, r: Read): Plan | null {
  if (r.spec.kind !== 'triangle') return null;
  const f: TriangleFigure = r.spec;
  if (f.angles || f.height !== undefined || !f.sides) return null;
  if (!/\bperimeter\b/i.test(r.asked) || /\barea\b/i.test(r.asked) || statedPerimeter([r.stated, f.note ?? ''])) return null;
  const raw = [f.sides.ab, f.sides.bc, f.sides.ca];
  const read = raw.map((l) => (open(l) ? null : parseLength(l)));
  if (read.some((x, i) => x === null && !open(raw[i]))) return null;
  let sides: Length[];
  let unwritten: number[] = [];
  const shape = f.shape === 'equilateral' ? 'equilateral' : f.shape === 'isosceles' ? 'isosceles' : f.shape === 'scalene' ? 'scalene' : null;
  if (!shape) return null;
  if (shape === 'isosceles') {
    const [ab, bc, ca] = read;
    if (!bc || (!ab && !ca)) return null;
    const e = (ab ?? ca)!;
    if (ab && ca && (!eq(ab.value, ca.value) || ab.unit !== ca.unit)) return null;
    unwritten = [ab ? -1 : 0, ca ? -1 : 2].filter((i) => i >= 0);
    sides = [e, bc, e];
  } else {
    if (read.some((x) => !x)) return null;
    sides = read as Length[];
  }
  if (sides.some((x) => x.unit !== sides[0].unit)) return null;
  const scene = buildTriPerimeter({ id, unit: sides[0].unit, fraction: sides.some((x) => x.fraction), shape, sides: [sides[0].value, sides[1].value, sides[2].value], unwritten });
  if (!scene) return null;
  return { scene, asksResult: true, stated: sides.map((x) => x.value) };
}

function sideBackPlan(id: string, r: Read, beats: TeachBeat[], figBeat: number, answered: number, keyedText: string): Plan | null {
  if (r.spec.kind !== 'triangle' && r.spec.kind !== 'rectangle') return null;
  const note = r.spec.note ?? '';
  if (/\barea\b/i.test(note) || (r.spec.kind === 'rectangle' && r.spec.inside && !/^\s*$/.test(r.spec.inside))) return null;
  const P = statedPerimeter([r.stated, note]);
  if (!P) return null;
  const base = { id, unit: P.unit, per: P.value };
  let input: SideBackInput | null = null;
  const stated: Q[] = [P.value];
  const lens: Length[] = [];
  if (r.spec.kind === 'triangle') {
    const f: TriangleFigure = r.spec;
    if (f.angles || f.height !== undefined) return null;
    const s = f.sides ?? {};
    if (f.shape === 'equilateral' && open(s.ab) && open(s.bc) && open(s.ca)) input = { ...base, fraction: P.fraction, shape: 'equilateral' };
    else if (f.shape === 'isosceles' && open(s.bc)) {
      const ab = parseLength(s.ab);
      const ca = parseLength(s.ca);
      const e = ab ?? ca;
      if (!e || (ab && ca && (!eq(ab.value, ca.value) || ab.unit !== ca.unit))) return null;
      if ((s.ab && !ab) || (s.ca && !ca)) return null;
      lens.push(e);
      stated.push(e.value);
      input = { ...base, fraction: P.fraction || e.fraction, shape: 'isosceles', equal: e.value };
    }
  } else {
    const f: RectangleFigure = r.spec;
    if (f.square) {
      if (open(f.length) && open(f.breadth)) input = { ...base, fraction: P.fraction, shape: 'square' };
    } else {
      const L = parseLength(f.length);
      const B = parseLength(f.breadth);
      if (L && open(f.breadth)) { lens.push(L); stated.push(L.value); input = { ...base, fraction: P.fraction || L.fraction, shape: 'rectangle', known: L.value, knownIs: 'length' }; }
      else if (B && open(f.length)) { lens.push(B); stated.push(B.value); input = { ...base, fraction: P.fraction || B.fraction, shape: 'rectangle', known: B.value, knownIs: 'breadth' }; }
      else {
        const k = ratioOf(f, r.stated);
        if (k) {
          const Lv = mul(div(div(P.value, q(2)), q(k + 1)), q(k));
          const Bv = div(div(P.value, q(2)), q(k + 1));
          const keyed = keyedNumber(keyedText, 'length', P.unit);
          const asksL = /\blength\s*=\s*\?/i.test(r.stated) && !/\bbreadth\s*=\s*\?/i.test(r.stated);
          const asksB = /\bbreadth\s*=\s*\?/i.test(r.stated) && !/\blength\s*=\s*\?/i.test(r.stated);
          let result: 'length' | 'breadth';
          if (keyed && asksL && eq(keyed, Lv)) result = 'length';
          else if (keyed && asksB && eq(keyed, Bv)) result = 'breadth';
          else {
            const at = beatReaching(beats, figBeat, Lv);
            result = at >= 0 && (answered < 0 || at <= answered) ? 'length' : 'breadth';
          }
          input = { ...base, fraction: P.fraction, shape: 'ratio', k, result };
          const scene = buildSideBack(input);
          if (!scene) return null;
          const v = scene.result.value;
          const asksResult = !!keyed && eq(keyed, v) && (result === 'length' ? asksL : asksB);
          return { scene, asksResult, stated };
        }
      }
    }
  }
  if (!input) return null;
  if (lens.some((x) => x.unit !== P.unit)) return null;
  const scene = buildSideBack(input);
  if (!scene) return null;
  return { scene, asksResult: ASKS_SIDE.test(r.asked), stated };
}

/** How many breadths long a rectangle is, when the figure says so and the question states it. */
function ratioOf(f: RectangleFigure, stated: string): number | null {
  const parts = (l: string | undefined) => (l ? /^\s*(\d+)\s*parts?\s*$/i.exec(l) : null);
  const times = (l: string | undefined) => (l ? /^\s*(\d+)\s*×\s*breadth\s*$/i.exec(l) : null);
  let k: number | null = null;
  const pl = parts(f.length);
  const pb = parts(f.breadth);
  if (pl && pb && Number(pb[1]) === 1) k = Number(pl[1]);
  else if (times(f.length) && /^\s*breadth\s*$/i.test(f.breadth ?? '')) k = Number(times(f.length)![1]);
  else if (/^\s*length\s*$/i.test(f.length ?? '') && /^\s*breadth\s*$/i.test(f.breadth ?? '') && Number.isInteger(f.proportion)) k = f.proportion ?? null;
  if (!k || k < 2 || k > 6) return null;
  // The question says so: "length = 3 × breadth", "3 times", or for 2, "twice", "double", "half".
  const said = new RegExp('\\b' + k + '\\s*(?:×|times)').test(stated) || (k === 2 && /\b(twice|double|half)\b/i.test(stated));
  return said ? k : null;
}

