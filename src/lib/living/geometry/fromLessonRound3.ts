/**
 * Round 3 of the geometry board's lesson readers (design: design/living-maths/boards/area-angles-round3.md),
 * for questions none of the earlier readers serve (./fromLesson.ts, ./fromLessonMore.ts and
 * ./fromLessonRound2.ts are all tried first, unchanged). These lessons draw no figure, or only one the
 * board cannot use; the figure is BUILT from the numbers the question states, and only when the
 * lesson's own working follows the route the scene teaches, line for line:
 *
 *   - every number on the stage is one the question (its given lines) states, and the lesson's
 *     own working lines, in order, are the scene's rows (a sum the lesson splits into easier pieces
 *     may be one row, the same product);
 *   - nothing is worked out before the scene starts;
 *   - the scene agrees with the answer: it ends on the keyed answer and the question asks for exactly
 *     that, or the lesson itself writes the scene's value and its own remaining beats (checked
 *     offline to end on the keyed answer) take it from there;
 *   - the scene passes every truth rule (./checks.ts with ./claimsRound3.ts).
 * Questions about compass bearings or clocks never get one (held back by the owner).
 * Nothing here grades, scores or saves, and nothing calls a model.
 */

import type { RectangleFigure } from '@/lib/figures/types';
import type { BoardOp, TeachBeat } from '@/lib/teach/types';
import { add, div, eq, mul, q, sub, type Q } from '../build/rational';
import { answeredAt, assembleLesson, type LivingLesson } from '../lessonParts';
import { buildGeoScene } from './build';
import { buildPairs, buildHalves, buildParallel, buildRaysFan, buildSameTaken, buildShareArm, buildSpokes, buildSuppComp, buildSuppPart } from './buildRound3Angles';
import { buildDiffRect, buildInset, buildRegular, buildSquareBack, buildSquareTrial, buildTriBack } from './buildRound3Area';
import { geometryProblems } from './checks';
import { beatReaching, numbersOf, workStarts } from './lessonRead';
import { keyedNumber, parseNumber } from './numbers';
import type { GeoScene, Unit } from './types';

const HELD_BACK = /\b(north|south|east|west|bearings?|compass|clocks?|o'clock|hour hand|minute hand)\b/i;

type At = { beat: number; op: number };

interface Plan {
  scene: GeoScene;
  start: At;
  /** The question asks for exactly the scene's value (a matching keyed answer may end the lesson). */
  asksResult: boolean;
  /** Where the question states its numbers, when more than its given lines (the pairs it lists). */
  stated?: string;
}

interface Written { beat: number; op: number; text: string; given: boolean; label: boolean }

interface Lesson {
  id: string;
  beats: TeachBeat[];
  writes: Written[];
  /** The question as the lesson states it: its given lines. */
  given: string;
  /** Its working lines (not the question, not a label), in order. */
  work: Written[];
  answered: number;
  keyedText: string;
}

function writesIn(beats: TeachBeat[]): Written[] {
  const out: Written[] = [];
  beats.forEach((b, beat) => (b.board ?? []).forEach((o: BoardOp, op) => {
    if (o.op === 'write') out.push({ beat, op, text: o.text, given: o.tone === 'given', label: !!o.label });
  }));
  return out;
}

const before = (w: { beat: number; op: number }, at: At) => w.beat < at.beat || (w.beat === at.beat && w.op < at.op);
const has = (vs: Q[], v: Q) => vs.some((x) => eq(x, v));

export function round3FromLesson(questionId: string, beats: TeachBeat[], keyedText: string): LivingLesson<GeoScene> | null {
  const writes = writesIn(beats);
  const given = writes.filter((w) => w.given).map((w) => w.text).join(' \n ');
  if (!given) return null;
  if (HELD_BACK.test(given) || beats.some((b) => HELD_BACK.test(b.say))) return null;
  const l: Lesson = { id: questionId, beats, writes, given, work: writes.filter((w) => !w.given && !w.label), answered: answeredAt(beats), keyedText };
  const readers = [squareBackPlan, squareTrialPlan, regularPlan, diffRectPlan, insetPlan, givenRectPlan, triBackPlan,
    suppPartPlan, parallelPlan, spokesPlan, suppCompPlan, halvesPlan, shareArmPlan, raysFanPlan, sameTakenPlan, pairsPlan];
  for (const read of readers) {
    let plan: Plan | null = null;
    try { plan = read(l); } catch { plan = null; }
    if (!plan) continue;
    const done = finish(l, plan);
    if (done) return done;
  }
  return null;
}

function finish(l: Lesson, p: Plan): LivingLesson<GeoScene> | null {
  if (geometryProblems(p.scene).length > 0) return null;
  if (l.answered >= 0 && l.answered <= p.start.beat) return null;
  // Nothing is worked out before the scene starts.
  if (l.work.some((w) => before(w, p.start))) return null;
  // Every number given on the stage is one the question states (a protractor's own 90, 180 or 360 aside).
  const stated = numbersOf(p.stated ?? l.given);
  for (const m of p.scene.stage.measures) if (!m.unknown && !m.hidden && !('meter' in m.on) && !has(stated, m.value)) return null;
  const v = p.scene.result.value;
  const keyed = keyedNumber(l.keyedText, p.scene.result.family, p.scene.result.unit);
  if (p.asksResult && keyed && eq(keyed, v)) return assembleLesson(l.beats, p.scene, p.start);
  const reached = beatReaching(l.beats, p.start.beat, v);
  if (reached < p.start.beat || reached >= l.beats.length - 1) return null;
  if (l.answered >= 0 && reached > l.answered) return null;
  return assembleLesson(l.beats, p.scene, p.start, reached);
}

// ── Reading lines ─────────────────────────────────────────────────────────────

const N = '(\\d[\\d,]*(?:\\.\\d+)?)';
const U = '(mm|cm|m|km)';
const num = (s: string) => parseNumber(s.replace(/,/g, ''))!;

/** "a op b = c" (the last "=" is the result: "14 × 8 = 80 + 32 = 112" reads as 14 × 8 = 112). */
function binary(text: string, sign: string): [Q, Q, Q] | null {
  const m = new RegExp(`^\\s*${N}\\s*${sign === '+' ? '\\+' : sign}\\s*${N}\\s*=(?:[^=]*=)?\\s*${N}\\s*$`).exec(text);
  return m ? [num(m[1]), num(m[2]), num(m[3])] : null;
}

/** Does the lesson write a × a = c (perhaps through partial products), at or after its working line `from`? */
function writesSquare(l: Lesson, a: Q, c: Q, from = 0): boolean {
  return l.work.slice(from).some((w) => { const r = binary(w.text, '×'); return !!r && eq(r[0], a) && eq(r[1], a) && eq(r[2], c); });
}

function unitOf(u: string): Unit {
  return u as Unit;
}

// ── A square from its perimeter: "Square, perimeter 20 cm. Area = ?" ─────────

function squareBackPlan(l: Lesson): Plan | null {
  const m = new RegExp(`\\bsquare\\b[^.]*?\\bperimeter\\s*(?:of\\s*|is\\s*|=\\s*)?${N}\\s*${U}\\b`, 'i').exec(l.given);
  if (!m || /rectangle|triangle|hexagon/i.test(l.given) || !/\barea\s*=\s*\?/i.test(l.given)) return null;
  const P = num(m[1]);
  // The lesson's own route: the perimeter shared by 4 for the side (its first working line), then side times side.
  const r = binary(l.work[0]?.text ?? '', '÷');
  if (!r || !eq(r[0], P) || !eq(r[1], q(4))) return null;
  const s = r[2];
  if (!writesSquare(l, s, mul(s, s), 1)) return null;
  const start = workStarts(l.beats);
  if (!start) return null;
  const scene = buildSquareBack({ id: l.id, unit: unitOf(m[2]), per: P });
  return scene ? { scene, start, asksResult: true } : null;
}

// ── A square from its area, by trying squares: "Square, area 441 sq cm. Perimeter = ?" ──

function squareTrialPlan(l: Lesson): Plan | null {
  const m = new RegExp(`\\bsquare\\b[^.]*?\\barea\\s*(?:of\\s*|is\\s*|=\\s*)?${N}\\s*sq\\.?\\s*${U}\\b`, 'i').exec(l.given);
  if (!m || /rectangle|triangle/i.test(l.given) || !/\bperimeter\s*=\s*\?/i.test(l.given)) return null;
  const A = num(m[1]);
  // The lesson's own route: a near square first, then the side whose square is the area, then 4 sides.
  const [w0, w1, w2] = l.work;
  const near = binary(w0?.text ?? '', '×');
  const side = binary(w1?.text ?? '', '×');
  const four = binary(w2?.text ?? '', '×');
  if (!near || !side || !four) return null;
  if (!eq(near[0], near[1]) || !eq(side[0], side[1]) || !eq(side[2], A)) return null;
  if (!eq(four[0], q(4)) || !eq(four[1], side[0])) return null;
  const start = workStarts(l.beats);
  if (!start) return null;
  const scene = buildSquareTrial({ id: l.id, unit: unitOf(m[2]), area: A, near: near[0], side: side[0] });
  return scene ? { scene, start, asksResult: true } : null;
}

// ── A regular polygon: "Regular hexagon, perimeter 54 cm. Each side = ?" ──────

const SIDES: Record<string, number> = { pentagon: 5, hexagon: 6, octagon: 8 };

function regularPlan(l: Lesson): Plan | null {
  const back = new RegExp(`\\bregular (pentagon|hexagon|octagon)\\b[^.]*?\\bperimeter\\s*(?:of\\s*|is\\s*|=\\s*)?${N}\\s*${U}\\b`, 'i').exec(l.given);
  const round = new RegExp(`\\bregular (pentagon|hexagon|octagon)\\b[^.]*?\\beach side\\s*(?:of\\s*|is\\s*|=\\s*)?${N}\\s*${U}\\b`, 'i').exec(l.given);
  const start = workStarts(l.beats);
  if (!start) return null;
  if (back) {
    const n = SIDES[back[1].toLowerCase()];
    const P = num(back[2]);
    // The lesson's own route: the perimeter shared by the number of sides, its first working line.
    const r = binary(l.work[0]?.text ?? '', '÷');
    if (!r || !eq(r[0], P) || !eq(r[1], q(n))) return null;
    const scene = buildRegular({ id: l.id, unit: unitOf(back[3]), fraction: false, n, find: 'side', per: P });
    return scene ? { scene, start, asksResult: /\beach side\s*=\s*\?/i.test(l.given) } : null;
  }
  if (round && /\bperimeter\s*=\s*\?/i.test(l.given)) {
    const n = SIDES[round[1].toLowerCase()];
    const s = num(round[2]);
    // The lesson's own route: so many sides of one length, written as n × side (its answer line).
    const P = mul(q(n), s);
    const ans = l.work.find((w) => { const r = binary(w.text, '×'); return !!r && eq(r[0], q(n)) && eq(r[1], s) && eq(r[2], P); });
    if (!ans) return null;
    const scene = buildRegular({ id: l.id, unit: unitOf(round[3]), fraction: false, n, find: 'per', side: s });
    return scene ? { scene, start, asksResult: true } : null;
  }
  return null;
}

// ── A rectangle from its perimeter and how much longer its length is ──────────

function diffRectPlan(l: Lesson): Plan | null {
  const per = new RegExp(`\\brectangle\\b[^.]*?\\bperimeter\\s*(?:of\\s*|is\\s*|=\\s*)?${N}\\s*${U}\\b`, 'i').exec(l.given);
  if (!per || !/\barea\s*=\s*\?/i.test(l.given)) return null;
  const more = new RegExp(`\\blength\\s*=\\s*breadth\\s*\\+\\s*${N}\\s*${U}?`, 'i').exec(l.given);
  const less = new RegExp(`\\bbreadth\\s*=\\s*length\\s*−\\s*${N}\\s*${U}?`, 'i').exec(l.given);
  const hit = more ?? less;
  if (!hit || (more && less)) return null;
  if (hit[2] && hit[2] !== per[2]) return null;
  const P = num(per[1]);
  const d = num(hit[1]);
  const take = !!more;
  // The lesson's own route, line for line: halve, take the extra off (or give it), halve, the other side, area.
  const half = div(P, q(2));
  const twice = take ? sub(half, d) : add(half, d);
  const first = div(twice, q(2));
  const second = take ? add(first, d) : sub(first, d);
  const [L, B] = take ? [second, first] : [first, second];
  const rows = l.work.map((w) => w.text);
  const want: Array<[string, Q, Q, Q]> = [
    ['÷', P, q(2), half],
    [take ? '−' : '\\+', half, d, twice],
    ['÷', twice, q(2), first],
    [take ? '\\+' : '−', first, d, second],
  ];
  for (let i = 0; i < want.length; i++) {
    const r = binary(rows[i] ?? '', want[i][0]);
    if (!r || !eq(r[0], want[i][1]) || !eq(r[1], want[i][2]) || !eq(r[2], want[i][3])) return null;
  }
  // Then length times breadth (perhaps through partial products).
  const A = mul(L, B);
  const area = l.work.slice(4).some((w) => { const r = binary(w.text, '×'); return !!r && eq(r[0], L) && eq(r[1], B) && eq(r[2], A); });
  if (!area) return null;
  const start = workStarts(l.beats);
  if (!start) return null;
  const scene = buildDiffRect({ id: l.id, unit: unitOf(per[2]), per: P, extra: d, route: take ? 'takeOff' : 'giveExtra' });
  return scene ? { scene, start, asksResult: true } : null;
}

// ── A border (or cut corners) inside a rectangle or square ────────────────────

const NAMES = /\b(garden|courtyard|sheet|tablecloth|cloth|field|lawn|room|park|plot|photo|frame)\b/i;

function insetPlan(l: Lesson): Plan | null {
  const corners = /\bcut from each corner\b/i.test(l.given);
  const border = /\b(path|border)\b[^.]*?\bwide\b/i.test(l.given) && !/\boutside\b/i.test(l.given);
  if (!corners && !border) return null;
  // Its own first working lines: "18 − 2 − 2 = 14" (and "12 − 2 − 2 = 8" for a rectangle).
  const re = new RegExp(`^\\s*${N}\\s*−\\s*${N}\\s*−\\s*${N}\\s*=\\s*${N}\\s*$`);
  const r1 = re.exec(l.work[0]?.text ?? '');
  if (!r1) return null;
  const [L, w1, w2, l1] = [r1[1], r1[2], r1[3], r1[4]].map(num);
  if (!eq(w1, w2) || !eq(sub(sub(L, w1), w2), l1)) return null;
  const square = /\bsquare\b/i.test(l.given);
  let B = L;
  let b = l1;
  let next = 1;
  if (!square) {
    const r2 = re.exec(l.work[1]?.text ?? '');
    if (!r2) return null;
    const [B0, v1, v2, b0] = [r2[1], r2[2], r2[3], r2[4]].map(num);
    if (!eq(v1, w1) || !eq(v2, w1) || !eq(sub(sub(B0, v1), v2), b0)) return null;
    B = B0;
    b = b0;
    next = 2;
  }
  // Then the inside: its length times its breadth, the lesson's next working line that is a product of them.
  const A = mul(l1, b);
  const area = binary(l.work.slice(next).find((w) => /×/.test(w.text) && binary(w.text, '×') && eq(binary(w.text, '×')![2], A))?.text ?? '', '×');
  if (!area || !eq(area[0], l1) || !eq(area[1], b)) return null;
  // Its width, the outer sides, and that it is a square, all stated in the question.
  const unitM = new RegExp(`${N}\\s*${U}\\b`).exec(l.given);
  if (!unitM) return null;
  const unit = unitOf(unitM[2]);
  const units = new Set(Array.from(l.given.matchAll(/\d\s*(mm|cm|m|km)\b/g)).map((x) => x[1]));
  if (units.size !== 1) return null;
  const start = workStarts(l.beats);
  if (!start) return null;
  const name = (NAMES.exec(l.given)?.[1] ?? (square ? 'square' : 'rectangle')).toLowerCase();
  const scene = buildInset({ id: l.id, unit, L, B, w: w1, corners, ask: 'Area = ?', name });
  if (!scene) return null;
  const words = l.given + ' ' + l.writes.filter((w) => w.label).map((w) => w.text).join(' ');
  const asks = (/\barea\b/i.test(words) || /\bsq\b|\bsq\.|²/i.test(l.keyedText)) && !/\bcost\b|₹|\brs\b/i.test(words);
  return { scene, start, asksResult: asks };
}

// ── A rectangle stated as "16 m × 10 m": its area, on the way to a cost ──────

function givenRectPlan(l: Lesson): Plan | null {
  const m = new RegExp(`\\b(?:plot|ground|floor|field|room|hall|garden|land)\\b[^.]*?${N}\\s*${U}\\.?\\s*×\\s*${N}\\s*${U}\\b`, 'i').exec(l.given);
  if (!m || m[2] !== m[4]) return null;
  const [Lv, Bv] = [num(m[1]), num(m[3])];
  // The lesson's own first working line is the area: length times breadth.
  const r = binary(l.work[0]?.text ?? '', '×');
  if (!r || !eq(r[0], Lv) || !eq(r[1], Bv) || !eq(r[2], mul(Lv, Bv))) return null;
  const start = workStarts(l.beats);
  if (!start) return null;
  const spec: RectangleFigure = { kind: 'rectangle', length: `${m[1]} ${m[2]}`, breadth: `${m[3]} ${m[4]}` };
  const scene = buildGeoScene({ id: l.id, figure: spec, asks: 'area' });
  return scene ? { scene, start, asksResult: /\barea\s*=\s*\?/i.test(l.given) } : null;
}

// ── A triangle's base or height from its area ─────────────────────────────────

function triBackPlan(l: Lesson): Plan | null {
  const m = new RegExp(`\\btriangle\\b[^.]*?\\barea\\s*${N}\\s*sq\\.?\\s*${U}\\s*,\\s*(base|height)\\s*${N}\\s*${U}\\.\\s*(base|height)\\s*=\\s*\\?`, 'i').exec(l.given);
  if (!m || m[2] !== m[5] || m[3].toLowerCase() === m[6].toLowerCase()) return null;
  const A = num(m[1]);
  const K = num(m[4]);
  const knownIs = m[3].toLowerCase() as 'base' | 'height';
  // The lesson's own route: half of the side it knows first ("½ × 40 = 20").
  const half = new RegExp(`^\\s*(?:½|1/2)\\s*×\\s*${N}\\s*=\\s*${N}\\s*$`).exec(l.work[0]?.text ?? '');
  if (!half || !eq(num(half[1]), K) || !eq(num(half[2]), div(K, q(2)))) return null;
  // Then the area shared by that half, when the lesson writes it as a sum.
  const other = div(A, div(K, q(2)));
  const shared = l.work.slice(1).find((w) => /÷/.test(w.text) && (l.answered < 0 || w.beat <= l.answered));
  if (shared) {
    const r = binary(shared.text, '÷');
    if (!r || !eq(r[0], A) || !eq(r[1], div(K, q(2))) || !eq(r[2], other)) return null;
  }
  const start = workStarts(l.beats);
  if (!start) return null;
  const isosceles = /\bisosceles\b/i.test(l.given + ' ' + l.beats[0]?.say);
  const scene = buildTriBack({ id: l.id, unit: unitOf(m[2]), area: A, known: K, knownIs, isosceles });
  return scene ? { scene, start, asksResult: true } : null;
}

// ── Angles ────────────────────────────────────────────────────────────────────

/** The working lines in order, each read by its own test; null unless every test finds its line, one after another. */
function inOrder(l: Lesson, tests: Array<(text: string) => boolean>): Written[] | null {
  const out: Written[] = [];
  let from = 0;
  for (const t of tests) {
    const k = l.work.slice(from).findIndex((w) => t(w.text));
    if (k < 0) return null;
    out.push(l.work[from + k]);
    from += k + 1;
  }
  return out;
}

/** "a op b = c" with exactly these numbers. */
const isRow = (sign: string, a: Q, b: Q, c: Q) => (text: string) => {
  const r = binary(text, sign);
  return !!r && eq(r[0], a) && eq(r[1], b) && eq(r[2], c);
};

const D = '(\\d+(?:\\.\\d+)?)\\s*°';

// "Two angles: sum 140°, one is 85°" and the supplementary angle of the smaller one.
function suppPartPlan(l: Lesson): Plan | null {
  const m = new RegExp(`\\bsum\\s*${D},\\s*one is\\s*${D}`, 'i').exec(l.given);
  if (!m || !/supplementary angle of the smaller/i.test(l.beats[0]?.say ?? '')) return null;
  const S = num(m[1]);
  const K = num(m[2]);
  const s = sub(S, K);
  const p = sub(q(180), s);
  if (!inOrder(l, [isRow('−', S, K, s), isRow('−', q(180), s, p)])) return null;
  const start = workStarts(l.beats);
  const scene = start ? buildSuppPart({ id: l.id, sum: S, known: K }) : null;
  return scene && start ? { scene, start, asksResult: true } : null;
}

// "Two alternate angles add up to 124°. Each obtuse angle?"
function parallelPlan(l: Lesson): Plan | null {
  const m = new RegExp(`\\balternate angles add up to\\s*${D}`, 'i').exec(l.given);
  if (!m || !/\bobtuse angle\?/i.test(l.given) || !/\bparallel\b/i.test(l.beats[0]?.say ?? '')) return null;
  const P = num(m[1]);
  const a = div(P, q(2));
  if (!inOrder(l, [isRow('÷', P, q(2), a), isRow('−', q(180), a, sub(q(180), a))])) return null;
  const start = workStarts(l.beats);
  const scene = start ? buildParallel({ id: l.id, pair: P }) : null;
  return scene && start ? { scene, start, asksResult: true } : null;
}

// "9 equal spokes. Smaller angle between spoke 2 and spoke 8?"
function spokesPlan(l: Lesson): Plan | null {
  const m = /\b(\d+) equal spokes\b.*\bsmaller angle between spoke (\d+) and spoke (\d+)\?/i.exec(l.given);
  if (!m) return null;
  const [n, i, j] = [Number(m[1]), Number(m[2]), Number(m[3])];
  if (!(i < j)) return null;
  const g = div(q(360), q(n));
  const d = j - i;
  if (!inOrder(l, [isRow('÷', q(360), q(n), g), isRow('−', q(j), q(i), q(d)), isRow('×', q(d), g, mul(q(d), g)), isRow('×', q(n - d), g, mul(q(n - d), g))])) return null;
  const start = workStarts(l.beats);
  const scene = start ? buildSpokes({ id: l.id, n, from: i, to: j }) : null;
  return scene && start ? { scene, start, asksResult: true } : null;
}

// "Supplement of an angle = 4 × its complement. The angle?"
function suppCompPlan(l: Lesson): Plan | null {
  const m = /\bsupplement of an angle\s*=\s*(\d+)\s*×\s*its complement\.\s*the angle\?/i.exec(l.given);
  if (!m) return null;
  const k = Number(m[1]);
  const c = div(q(90), q(k - 1));
  if (!inOrder(l, [isRow('−', q(180), q(90), q(90)), isRow('÷', q(90), q(k - 1), c), isRow('−', q(90), c, sub(q(90), c))])) return null;
  const start = workStarts(l.beats);
  const scene = start ? buildSuppComp({ id: l.id, times: k }) : null;
  return scene && start ? { scene, start, asksResult: true } : null;
}

// "O on line AB. OP halves angle AOC, OQ halves angle COB. POQ?"
function halvesPlan(l: Lesson): Plan | null {
  if (!/\bO on (?:the )?line AB\b.*\bOP halves angle AOC, OQ halves angle COB\.\s*POQ\?/i.test(l.given)) return null;
  if (!inOrder(l, [isRow('÷', q(180), q(2), q(90))])) return null;
  const start = workStarts(l.beats);
  const scene = start ? buildHalves({ id: l.id }) : null;
  return scene && start ? { scene, start, asksResult: true } : null;
}

// "Angle AOB = 70°, angle BOC = 50°, sharing arm OB. AOC?" (every possible size: both places).
function shareArmPlan(l: Lesson): Plan | null {
  const m = new RegExp(`\\bangle AOB\\s*=\\s*${D},\\s*angle BOC\\s*=\\s*${D},\\s*sharing arm OB\\.\\s*AOC\\?`, 'i').exec(l.given);
  if (!m) return null;
  const a = num(m[1]);
  const b = num(m[2]);
  if (!inOrder(l, [isRow('+', a, b, add(a, b)), isRow('−', a, b, sub(a, b))])) return null;
  const start = workStarts(l.beats);
  const scene = start ? buildShareArm({ id: l.id, big: a, small: b }) : null;
  return scene && start ? { scene, start, asksResult: false } : null;
}

// "Rays OA, OB, OC, OD. AOB = 20°, BOC = 30°, COD = 40°" (how many are acute: the lesson counts).
function raysFanPlan(l: Lesson): Plan | null {
  const m = new RegExp(`\\bAOB\\s*=\\s*${D},\\s*BOC\\s*=\\s*${D},\\s*COD\\s*=\\s*${D}`, 'i').exec(l.given);
  if (!m || !/\bRays OA, OB, OC, OD\b/.test(l.given)) return null;
  const [g1, g2, g3] = [num(m[1]), num(m[2]), num(m[3])];
  const all = add(add(g1, g2), g3);
  const three = (text: string) => {
    const r = /^\s*(\d+)\s*\+\s*(\d+)\s*\+\s*(\d+)\s*=\s*(\d+)\s*$/.exec(text);
    return !!r && eq(num(r[1]), g1) && eq(num(r[2]), g2) && eq(num(r[3]), g3) && eq(num(r[4]), all);
  };
  if (!inOrder(l, [isRow('+', g1, g2, add(g1, g2)), isRow('+', g2, g3, add(g2, g3)), three])) return null;
  const start = workStarts(l.beats);
  const scene = start ? buildRaysFan({ id: l.id, gaps: [g1, g2, g3] }) : null;
  return scene && start ? { scene, start, asksResult: false } : null;
}

// "P and Q complementary. Q and R supplementary. R − P?"
function sameTakenPlan(l: Lesson): Plan | null {
  if (!/^\s*P and Q complementary\.\s*Q and R supplementary\.\s*R − P\?\s*$/i.test(l.given)) return null;
  if (!inOrder(l, [isRow('−', q(180), q(90), q(90))])) return null;
  const start = workStarts(l.beats);
  const scene = start ? buildSameTaken({ id: l.id }) : null;
  return scene && start ? { scene, start, asksResult: true } : null;
}

// "Which pair is complementary?" with the pairs listed ("A: 80°, 20°   B: 70°, 110° ..."); or which is NOT.
function pairsPlan(l: Lesson): Plan | null {
  const m = /^\s*Which pair is (NOT )?(complementary|supplementary)\?\s*$/i.exec(l.given);
  if (!m) return null;
  const not = !!m[1];
  const total = m[2].toLowerCase() === 'complementary' ? 90 : 180;
  const start = workStarts(l.beats);
  if (!start) return null;
  // The pairs as the lesson lists them, before any working.
  const firstWork = l.work[0];
  const lists = l.writes.filter((w) => w.label && !w.given && (!firstWork || before(w, firstWork)) && /\b[A-D]:\s*\d/.test(w.text));
  const pairs: Array<[Q, Q]> = [];
  for (const w of lists) for (const x of Array.from(w.text.matchAll(new RegExp(`\\b[A-D]:\\s*${D},\\s*${D}`, 'g')))) pairs.push([num(x[1]), num(x[2])]);
  if (pairs.length < 2 || pairs.length > 4) return null;
  const sums = pairs.map(([a, b]) => add(a, b));
  const T = q(total);
  // The lesson adds every pair, in order.
  if (!inOrder(l, pairs.map(([a, b], i) => isRow('+', a, b, sums[i])))) return null;
  let upTo: number;
  if (not) {
    // The odd one out is the first pair, and every other pair fits.
    if (eq(sums[0], T) || sums.slice(1).some((s) => !eq(s, T))) return null;
    upTo = 0;
  } else {
    // Exactly one pair fits.
    const fit = sums.map((s, i) => (eq(s, T) ? i : -1)).filter((i) => i >= 0);
    if (fit.length !== 1) return null;
    upTo = fit[0];
  }
  const scene = buildPairs({ id: l.id, total, pairs: pairs.slice(0, upTo + 1) });
  return scene ? { scene, start, asksResult: false, stated: [l.given, ...lists.map((w) => w.text)].join(' \n ') } : null;
}
