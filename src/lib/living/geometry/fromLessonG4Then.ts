/**
 * Grade 4: going on past the stage's result (./thenRows.ts), so a question that asks one step more
 * than an area, a perimeter, an angle or a diameter gets a scene the Grade 4 gate accepts.
 *
 * Tried last of all, only for a Grade 4 question (the registry's `accept` is given, and the id is a
 * Grade 4 one) that no reader serves as it is: every lesson the readers would make (./fromLessonG4.ts,
 * g4Candidates) that hands back to the lesson is taken in turn, and the scene goes on with the
 * lesson's own next lines, in order, from the line where the lesson writes the stage's value:
 *
 *   - each line is "a op b = c" (+ − × ÷), true, with a and b each what the stage found, the result
 *     of a line taken before, a number the question states (its given lines) or a constant of a fact
 *     the question names (4 sides of a square, 3 of an equilateral triangle, 2 lengths and 2 breadths
 *     of a rectangle, 90 for a complement or a right angle, 180 for a supplement, a straight line or
 *     a triangle, 360 for a quadrilateral or a full turn, and 10, 100 or 1000 only where the lesson
 *     writes that unit fact);
 *   - the lesson's labels in between are passed over (their words are said), anything else stops it;
 *   - the rows make one chain (every result is used, the last one excepted) and the last row ends
 *     its beat's working;
 *   - the lesson takes over just after the beat where it writes the last row's value, before its
 *     answer, and that beat is the first where the lesson writes that value.
 * The lesson's own words are said with each row where every number they name is on the board by
 * then; otherwise plain words. Every scene passes every truth rule (./checks.ts, ./thenChecks.ts).
 * Nothing here grades, scores or saves, and nothing calls a model.
 */

import type { BoardOp, TeachBeat } from '@/lib/teach/types';
import { eq, q, type Q } from '../build/rational';
import { answeredAt, opsBetween, type LivingLesson } from '../lessonParts';
import type { LessonAccept } from '../registry';
import { geometryProblems } from './checks';
import { g4Candidates, isGrade4Reader, type GeoReader } from './fromLessonG4';
import { beatReaching, numbersOf, resultOf } from './lessonRead';
import { parseNumber } from './numbers';
import { plainSays, withThenRows, work, type ThenOp, type ThenRowInput, type ThenSource } from './thenRows';
import type { GeoScene } from './types';

/** The Grade 4 way on: the first lesson of the readers that, gone on, the gate accepts. */
export function g4Continued(
  questionId: string,
  beats: TeachBeat[],
  correctOptionText: string,
  readers: GeoReader[],
  accept?: LessonAccept<GeoScene>,
): LivingLesson<GeoScene> | null {
  if (!accept || !isGrade4Reader(questionId)) return null;
  for (const make of g4Candidates(questionId, beats, correctOptionText, readers)) {
    const lesson = make();
    if (!lesson || lesson.after.length === 0 || lesson.scene.then) continue;
    const on = goOn(lesson, beats);
    if (on && accept(on)) return on;
    // The lesson's own words may hold a word the gate keeps from Grade 4: plain words then.
    const plain = on ? goOn(lesson, beats, true) : null;
    if (plain && accept(plain)) return plain;
  }
  return null;
}

const NUM = String.raw`(\d[\d,]*(?:\.\d+)?)`;
const ROW = new RegExp(String.raw`^\s*${NUM}\s*°?\s*([+−×÷])\s*${NUM}\s*°?\s*=\s*${NUM}\s*°?\s*$`);

/** A lesson line "a op b = c", or null. */
export function readRow(text: string): { a: Q; op: ThenOp; b: Q; c: Q } | null {
  const m = ROW.exec(text);
  if (!m) return null;
  const a = parseNumber(m[1]);
  const b = parseNumber(m[3]);
  const c = parseNumber(m[4]);
  return a && b && c ? { a, op: m[2] as ThenOp, b, c } : null;
}

/** The constants of facts the question names (and the unit facts the lesson writes). */
export function questionRules(beats: TeachBeat[]): number[] {
  const given = beats.flatMap((b) => (b.board ?? []).flatMap((o) => (o.op === 'write' && o.tone === 'given' ? [o.text] : [])));
  const asked = [...given, beats[0]?.say ?? ''].join(' \n ');
  const written = beats.flatMap((b) => (b.board ?? []).flatMap((o) => (o.op === 'write' ? [o.text] : []))).join(' \n ');
  const out = new Set<number>();
  if (/\bsquares?\b|\brhombus\b/i.test(asked)) out.add(4);
  if (/\bequilateral\b/i.test(asked)) out.add(3);
  // 2 lengths and 2 breadths; twice, double, half; a diameter is 2 radii.
  if (/\brectang\w*|\btwice\b|\bdouble\b|\bhalf\b/i.test(asked) || (/\bradius\b/i.test(asked) && /\bdiameter\b/i.test(asked))) out.add(2);
  if (/\bcomplement\w*|\bright angle|\bsquare corner/i.test(asked)) out.add(90);
  if (/\bsupplement\w*|\bstraight (line|angle)|\btriangles?\b/i.test(asked)) out.add(180);
  if (/\bquadrilaterals?\b|\bfull turn|\bcomplete turn/i.test(asked)) out.add(360);
  const fact = (big: string, n: string, small: string) =>
    new RegExp(String.raw`\b1\s*${big}\s*=\s*${n}\s*${small}\b|\b${n}\s*${small}\s*=\s*1\s*${big}\b`).test(written);
  if (fact('cm', '10', 'mm')) out.add(10);
  if (fact('m', '100', 'cm')) out.add(100);
  if (fact('km', '1,?000', 'm')) out.add(1000);
  return Array.from(out).sort((x, y) => x - y);
}

interface Found { row: ThenRowInput; beat: number; op: number }

/**
 * The stage's idea, as the lesson names it where the stage works (so a value that only happens to
 * match, an area of 80 for the squares' 80 cm of perimeter, is never taken), and the other idea it
 * must not name there. Only these kinds of stage go on.
 */
const IDEA: Partial<Record<GeoScene['kind'], { names: RegExp; not?: RegExp }>> = {
  rectArea: { names: /\barea\b/i, not: /\bperimeters?\b/i },
  rectPerimeter: { names: /\bperimeters?\b|\bround\b|\bwire\b|\bfenc\w*|\bborder\b|\bedges?\b|\blace\b|\bboundary\b/i, not: /\bareas?\b/i },
  angles: { names: /\bcomplement\w*|\bsupplement\w*|\bsquare corner|\bstraight line|\bright angle/i },
  circleDia: { names: /\bdiameter\b/i },
  triPerimeter: { names: /\bperimeters?\b/i, not: /\bareas?\b/i },
};

/** The lesson names the stage's idea in the beats the stage works in, and not the other idea (outside the question). */
function namesIdea(scene: GeoScene, beats: TeachBeat[], from: number, to: number): boolean {
  const idea = IDEA[scene.kind];
  if (!idea) return false;
  const text = (b: TeachBeat) => [b.say, ...(b.board ?? []).flatMap((o) => (o.op === 'write' ? [o.text] : []))].join(' \n ');
  const span = beats.slice(from, to + 1);
  if (!span.some((b) => idea.names.test(text(b)))) return false;
  const asks = (b: TeachBeat) => (b.board ?? []).some((o) => o.op === 'write' && o.tone === 'given');
  // A beat that weighs the two ("the area or the perimeter?") names both; one naming only the other idea refuses.
  return !idea.not || !span.some((b) => !asks(b) && idea.not!.test(text(b)) && !idea.names.test(text(b)));
}

/** The lesson gone on from its scene, handing back where it writes the last row's value; or null. */
export function goOn(lesson: LivingLesson<GeoScene>, beats: TeachBeat[], plainWords = false): LivingLesson<GeoScene> | null {
  const scene = lesson.scene;
  const value = scene.result.value;
  const reached = beats.length - lesson.after.length - 1;
  const answered = answeredAt(beats);
  if (reached < 0 || answered <= reached) return null;
  if (!namesIdea(scene, beats, lesson.intro.length, reached)) return null;
  // Where the lesson writes the stage's value, in the beat the scene handed back from.
  const ops = beats[reached].board ?? [];
  const at = ops.findIndex((o) => o.op === 'write' && o.tone !== 'given' && (() => { const r = resultOf(o.text); return r !== null && eq(r, value); })());
  if (at < 0) return null;

  const given = beats.flatMap((b) => (b.board ?? []).flatMap((o) => (o.op === 'write' && o.tone === 'given' ? [o.text] : [])));
  const stated = numbersOf(given.join(' \n ')).filter((v, i, all) => v.n > 0 && all.findIndex((w) => eq(w, v)) === i);
  const rules = questionRules(beats);

  // The lesson's next lines, in order, while each goes on from what is already worked out.
  const found: Found[] = [];
  const pick = (v: Q): ThenSource | null => {
    for (let i = found.length - 1; i >= 0; i--) if (eq(found[i].row.c, v)) return { from: 'row', row: i };
    if (eq(value, v)) return { from: 'stage' };
    // A constant of a fact the question names before a number it states (the 4 sides of a square, not "4 cm").
    if (rules.some((r) => eq(q(r), v))) return { from: 'rule' };
    if (stated.some((s) => eq(s, v))) return { from: 'given' };
    return null;
  };
  // Up to the lesson's answer: a line in the answer's own beat before it may be the last row.
  walk: for (let b = reached; b <= answered; b++) {
    const bo = beats[b].board ?? [];
    for (let i = b === reached ? at + 1 : 0; i < bo.length; i++) {
      const o = bo[i];
      if (o.op !== 'write') continue;
      if (o.label && o.tone !== 'given' && o.tone !== 'answer') continue;
      const r = o.tone === 'given' || o.tone === 'answer' ? null : readRow(o.text);
      if (!r) break walk;
      if (isHelper(r, bo, i, beats, b)) continue;
      const sa = pick(r.a);
      const sb = pick(r.b);
      const c = work(r.a, r.op, r.b);
      if (!sa || !sb || !c || !eq(c, r.c) || c.n <= 0) break walk;
      found.push({ row: { a: { v: r.a, src: sa }, op: r.op, b: { v: r.b, src: sb }, c }, beat: b, op: i });
    }
  }

  // The longest run that ends its beat's working, makes one chain, and hands back where the lesson first writes its value.
  for (let n = found.length; n > 0; n--) {
    const rows = found.slice(0, n);
    const last = rows[n - 1];
    const rest = (beats[last.beat].board ?? []).slice(last.op + 1);
    if (rest.some((o) => o.op === 'write' && !o.label)) continue;
    if (!chains(rows.map((f) => f.row))) continue;
    if (last.beat >= beats.length - 1 || beatReaching(beats, 0, last.row.c) !== last.beat) continue;
    const built = build(scene, rows, beats, reached, stated, rules, plainWords);
    if (!built) continue;
    return { ...lesson, scene: built, after: beats.slice(last.beat + 1), solvedOps: opsBetween(beats, lesson.intro.length, last.beat) };
  }
  return null;
}

/**
 * A helper line for the one right after it in the same beat, worked in the head on the way: the same
 * sum with a number rounded down to its tens ("90 − 30 = 60" before "90 − 35 = 55", "50 + 140 = 190"
 * before "55 + 145 = 200"), whose result no later line uses. It is passed over; the full line is written.
 */
function isHelper(r: { a: Q; op: ThenOp; b: Q; c: Q }, ops: BoardOp[], i: number, beats: TeachBeat[], beat: number): boolean {
  if (r.op !== '+' && r.op !== '−') return false;
  const next = ops.slice(i + 1).find((o) => o.op === 'write');
  const full = next && next.op === 'write' && !next.label ? readRow(next.text) : null;
  if (!full || full.op !== r.op) return false;
  const tens = (x: Q, y: Q) => x.d === 1 && y.d === 1 && (eq(x, y) || (x.n % 10 === 0 && y.n > x.n && y.n - x.n < 10));
  if (!tens(r.a, full.a) || !tens(r.b, full.b) || (eq(r.a, full.a) && eq(r.b, full.b))) return false;
  // Its result is used by no later line.
  const later = beats.slice(beat).flatMap((b, k) => (b.board ?? []).filter((o, j) => o.op === 'write' && (k > 0 || j > i + 1)).map((o) => (o as { text: string }).text));
  return !later.some((t) => numbersOf(t).some((v) => eq(v, r.c)));
}

/** The stage's result is used, and every row's result but the last is used by a later row. */
function chains(rows: ThenRowInput[]): boolean {
  const uses = (s: ThenSource, k: number) => s.from === 'row' && s.row === k;
  if (!rows.some((r) => r.a.src.from === 'stage' || r.b.src.from === 'stage')) return false;
  for (let k = 0; k < rows.length - 1; k++) {
    if (!rows.slice(k + 1).some((r) => uses(r.a.src, k) || uses(r.b.src, k))) return false;
  }
  return true;
}

const SAYS = /^line (\d+) move (\d+): (?:says |a forbidden word)/;

/** The scene with the rows, the lesson's own words where they fit the board, plain words where not. */
function build(scene: GeoScene, found: Found[], beats: TeachBeat[], reached: number, stated: Q[], rules: number[], plainWords: boolean): GeoScene | null {
  const rows: ThenRowInput[] = found.map((f, k) => {
    if (plainWords) return f.row;
    const prevBeat = k === 0 ? reached : found[k - 1].beat;
    const lead = f.beat > prevBeat ? beats.slice(prevBeat + 1, f.beat).map((b) => b.say.trim()).filter(Boolean).join(' ') : '';
    // The beat's own words go with the last row it writes (not in the beat the stage worked in).
    const lastOfBeat = k === found.length - 1 || found[k + 1].beat !== f.beat;
    const own = lastOfBeat && f.beat !== reached ? beats[f.beat].say.trim() : '';
    // Said as the result is written only when they name it; otherwise as the row is written.
    if (own && !numbersOf(own).some((v) => eq(v, f.row.c))) {
      const sayA = [lead, own].filter(Boolean).join(' ');
      return { ...f.row, sayA };
    }
    return { ...f.row, ...(lead ? { sayA: lead } : {}), ...(own ? { sayB: own } : {}) };
  });
  const first = scene.lines.length;
  for (let tries = 0; tries <= 2 * rows.length; tries++) {
    const built = withThenRows(scene, rows, stated, rules);
    if (!built) return null;
    const problems = geometryProblems(built);
    if (problems.length === 0) return built;
    // A row's words name a number not yet on the board (or a word we never say): plain words there.
    let fixed = false;
    for (const p of problems) {
      const m = SAYS.exec(p);
      if (!m || Number(m[1]) < first) continue;
      const k = Number(m[1]) - first;
      const key = Number(m[2]) === 0 ? 'sayA' : 'sayB';
      if (!rows[k]) continue;
      const plain = plainSays(rows[k], scene.fractions);
      const words = key === 'sayA' ? plain.a : plain.b;
      if (rows[k][key] !== undefined && rows[k][key] !== words) {
        rows[k] = { ...rows[k], [key]: words };
        fixed = true;
      }
    }
    if (!fixed) return null;
  }
  return null;
}
