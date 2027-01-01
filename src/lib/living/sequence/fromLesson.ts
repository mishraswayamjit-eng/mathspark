/**
 * The sequence strip ('sequence'): Living Maths for a question whose "Explain it to me"
 * lesson works a number pattern (design 2.2).
 *
 * The lesson (written and checked offline) supplies only what is printed and what is
 * asked: the sequence line ("15, 19, 23, 27, …   12th term = ?", "__, 34, 51, 68, __"),
 * the goal, a count, a stated jump. The generator (build.ts) then works everything out
 * again itself. A Living lesson has up to three parts (src/lib/living/lessonParts.ts):
 * the lesson's own beats before the sequence line, played as written; the Living scene;
 * and, when the question asks for more than the scene works out (a bonus, a price, a
 * square), the lesson's own beats from where it writes the scene's value.
 *
 * It is used only when every one of these holds:
 *   - the lesson writes the sequence as a run of three or more terms (or "Match 1: 120.
 *     + 15 each match", or "Sum of the first 20 natural numbers", or "7 consecutive odd
 *     numbers, average 31. Largest = ?"), and its goal is one the board knows;
 *   - one rule fits every term it prints (growing only when the lesson teaches with a row
 *     of jumps; a multiply rule on three terms only when the lesson states it is doubling
 *     and the scene ends on the keyed answer; prime jumps, number round three, only when no
 *     other rule fits, the lesson names the primes and writes its next jumps itself);
 *   - every jump note the lesson writes on its sequence line is true of its gap, and its
 *     jumps row (if any) is our row of jumps;
 *   - its working starts before its answer (a lesson that answers first gets no scene);
 *   - the answer boxes print exactly the keyed option's terms, or the lesson itself writes
 *     the scene's last value ("= 324") before its own checked ending takes over; a key that
 *     is our value printed another way ("00") is refused;
 *   - the scene passes every truth rule (sequenceProblems).
 * Otherwise the ordinary lesson plays. Nothing here grades, scores or saves.
 */

import type { BoardOp, TeachBeat } from '@/lib/teach/types';
import { answeredAt, assembleLesson, writesOf, type LivingLesson, type Written } from '../lessonParts';
import { abs, div, eq, isZero, q, sub, type Q } from '../build/rational';
import { buildSequenceScene, type SequenceInput } from './build';
import { sequenceProblems } from './checks';
import { parseTerm, Refuse, refuse } from './num';
import { jumpAt, rulesFitting, theRule, tryMultiply, tryPrimes, type Term } from './rule';
import { mixedRouteAgrees, readSequenceMixed } from './fromLessonMixed';
import { builtRouteAgrees, readSequenceBuilt } from './fromLessonBuilt';
import { offsetsRouteAgrees, readCountedPlace, readSequenceOffsets, type OffsetsRead } from './fromLessonOffsets';
import { asWritten, g4Reading } from './fromLessonG4';
import type { SequenceScene } from './types';

/** Chapters (topic-tree nodes) whose questions get the general sequence reader. Grade 5 only for now (lead's ruling 6). */
export const SEQUENCE_NODES: ReadonlySet<string> = new Set(['gr5_sequences']);

/**
 * Chapters where only the narrow readers of fromLessonMixed.ts are tried, never the general one
 * (design/living-maths/boards/mixed-round3.md). The board serves both sets (logic.ts).
 */
export const MIXED_SEQUENCE_NODES: ReadonlySet<string> = new Set(['gr5_mixed']);

/**
 * Chapters where only the steps-from-a-start reader of fromLessonOffsets.ts is tried (number
 * round three, number-round3.md), after every board before this one has refused.
 */
export const OFFSET_SEQUENCE_NODES: ReadonlySet<string> = new Set(['gr5_placevalue']);

export interface SequenceRead {
  input: SequenceInput;
  start: { beat: number; op: number };
}

export function sequenceFromLesson(questionId: string, beats: TeachBeat[], correctOptionText: string, node?: string): LivingLesson<SequenceScene> | null {
  try {
    return makeAny(questionId, beats, correctOptionText, node);
  } catch (e) {
    if (e instanceof Refuse) return null;
    throw e;
  }
}

/** Why a lesson gets no sequence scene (for the tests and the report), or null when it gets one. */
export function whyNotSequenceLesson(questionId: string, beats: TeachBeat[], correctOptionText: string, node?: string): string | null {
  try {
    makeAny(questionId, beats, correctOptionText, node);
    return null;
  } catch (e) {
    return e instanceof Error ? e.message : String(e);
  }
}

/**
 * The general reader first; in gr5_sequences, only when it refuses, the built reader and then
 * the general reader again with prime jumps allowed (number round three), so nothing served
 * before changes.
 */
function makeAny(questionId: string, beats: TeachBeat[], correctOptionText: string, node?: string): LivingLesson<SequenceScene> {
  if (node !== undefined && OFFSET_SEQUENCE_NODES.has(node)) return makeOffsets(questionId, beats, correctOptionText);
  try {
    return make(questionId, beats, correctOptionText, node);
  } catch (e) {
    if (!(e instanceof Refuse) || node === undefined || !SEQUENCE_NODES.has(node)) throw e;
    try {
      return makeBuilt(questionId, beats, correctOptionText);
    } catch (e2) {
      if (!(e2 instanceof Refuse)) throw e2;
      try {
        return make(questionId, beats, correctOptionText, node, true);
      } catch (e3) {
        if (!(e3 instanceof Refuse)) throw e3;
        const why = `${e.message}; built: ${e2.message}${e3.message !== e.message ? '; primes: ' + e3.message : ''}`;
        // The Grade 4 pass (fromLessonG4.ts), last of all, so nothing served before changes.
        try {
          return asWritten(beats, make(questionId, g4Reading(beats), correctOptionText, node, false, { innerGrowing: true, diffRows: true }));
        } catch (e4) {
          if (e4 instanceof Refuse) throw new Refuse(`${why}; grade 4: ${e4.message}`);
          throw e4;
        }
      }
    }
  }
}

/** Steps from a start (gr5_placevalue): the scene rings how far, and the lesson's own ending takes it on. */
function makeOffsets(questionId: string, beats: TeachBeat[], correctOptionText: string): LivingLesson<SequenceScene> {
  let read: OffsetsRead;
  try {
    read = readSequenceOffsets(questionId, beats);
  } catch (e) {
    if (!(e instanceof Refuse)) throw e;
    try {
      return makeCountedPlace(questionId, beats, correctOptionText);
    } catch (e2) {
      if (e2 instanceof Refuse) throw new Refuse(`${e.message}; counted: ${e2.message}`);
      throw e2;
    }
  }
  const scene = buildSequenceScene(read.input);
  if (!scene) refuse('the generator refused');
  const problems = sequenceProblems(scene);
  if (problems.length > 0) refuse('the scene has problems: ' + problems[0]);
  if (!offsetsRouteAgrees(scene, beats, read)) refuse('the lesson works a different route');
  if (scene.expect.printed.join('|') !== String(2 * (read.input.target ?? 0) - 1)) refuse('the scene does not ring the steps the lesson puts on the start');
  return assembleLesson(beats, scene, read.start, read.reached);
}

/** A far term counted from a number (gr5_placevalue): the lesson's own route, ending on the key. */
function makeCountedPlace(questionId: string, beats: TeachBeat[], correctOptionText: string): LivingLesson<SequenceScene> {
  const { input, start } = readCountedPlace(questionId, beats);
  const scene = buildSequenceScene(input);
  if (!scene) refuse('the generator refused');
  const problems = sequenceProblems(scene);
  if (problems.length > 0) refuse('the scene has problems: ' + problems[0]);
  if (!mixedRouteAgrees(scene, beats)) refuse('the lesson works a different route');
  const keyed = keyedTerms(correctOptionText);
  if (!keyed || keyed.join('|') !== scene.expect.printed.join('|')) refuse('the key is not the scene\'s answer');
  return assembleLesson(beats, scene, start);
}

function makeBuilt(questionId: string, beats: TeachBeat[], correctOptionText: string): LivingLesson<SequenceScene> {
  if (/none of these/i.test(correctOptionText)) refuse('the key is "None of these"');
  const { input, start } = readSequenceBuilt(questionId, beats);
  const answered = answeredAt(beats);
  if (answered <= start.beat) refuse('the lesson answers before it works');
  const scene = buildSequenceScene(input);
  if (!scene) refuse('the generator refused');
  const problems = sequenceProblems(scene);
  if (problems.length > 0) refuse('the scene has problems: ' + problems[0]);
  if (!builtRouteAgrees(scene, beats)) refuse('the lesson works a different route');
  const keyed = keyedTerms(correctOptionText);
  if (!keyed || keyed.join('|') !== scene.expect.printed.join('|')) refuse('the key is not the scene\'s answer');
  return assembleLesson(beats, scene, start);
}

function make(questionId: string, beats: TeachBeat[], correctOptionText: string, node?: string, primes = false, g4: G4Reading = {}): LivingLesson<SequenceScene> {
  if (/none of these/i.test(correctOptionText)) refuse('the key is "None of these"');
  const mixed = node !== undefined && MIXED_SEQUENCE_NODES.has(node);
  const { input, start } = mixed ? readSequenceMixed(questionId, beats) : readSequence(questionId, beats, primes, g4);
  const answered = answeredAt(beats);
  if (answered <= start.beat) refuse('the lesson answers before it works');
  // Its own working (a row or a note) comes between the sequence line and the answer.
  const working = beats.slice(start.beat, answered).some((b, i) => (b.board ?? []).some((op, k) => (i > 0 || k > start.op) && (op.op === 'write' || op.op === 'note')));
  if (!working) refuse('the lesson answers before it works');
  const scene = buildSequenceScene(input);
  if (!scene) refuse('the generator refused');
  const problems = sequenceProblems(scene);
  if (problems.length > 0) refuse('the scene has problems: ' + problems[0]);
  const keyed = keyedTerms(correctOptionText);
  if (mixed) {
    // Round three: the lesson works the scene's own route, and the scene ends on the key itself.
    if (!mixedRouteAgrees(scene, beats)) refuse('the lesson works a different route');
    if (!keyed || keyed.join('|') !== scene.expect.printed.join('|')) refuse('the key is not the scene\'s answer');
    return assembleLesson(beats, scene, start);
  }
  if (keyed && keyed.join('|') === scene.expect.printed.join('|')) return assembleLesson(beats, scene, start);
  // Our value printed another way ("00" for 0): refused, never handed back.
  if (keyed && keyed.length === scene.expect.values.length && keyed.every((k, i) => {
    const v = parseTerm(k);
    return v !== null && eq(v, scene.expect.values[i]);
  })) refuse('the key prints our answer differently');
  // A multiply rule resting on three terms must end on the key itself.
  if (input.statesMultiply && scene.rule.kind === 'multiply' && scene.given.length < 4) refuse('three-term doubling must end on the key');
  // Hand back: the lesson writes the scene's last value, then its own checked ending takes over.
  const last = scene.expect.printed[scene.expect.printed.length - 1];
  const reached = beats.findIndex((b, i) => i >= start.beat && i <= answered && (b.board ?? []).some((op) => op.op === 'write' && writesValue(op.text, last)));
  if (reached < 0) refuse('the key is not ours and the lesson never writes our value');
  if (reached >= beats.length - 1) refuse('nothing after the hand-back point');
  return assembleLesson(beats, scene, start, reached);
}

/** "5 + 44 = 49", "Row 15 = 47": a line that comes to exactly this value. */
function writesValue(text: string, value: string): boolean {
  const m = /=\s*([0-9./]+)\s*$/.exec(text.trim());
  return !!m && m[1] === value;
}

/** The keyed option's terms: "32, 64" → ["32", "64"], "₹1,395" → ["1395"]; null when it has words. */
export function keyedTerms(text: string): string[] | null {
  const t = text.replace(/₹|Rs\.?\s*/g, '').replace(/(\d),(\d{3})\b/g, '$1$2').trim();
  const parts = t.split(/\s*,\s*/);
  return parts.every((p) => /^\d+(?:\.\d+)?(?:\/\d+)?$/.test(p)) ? parts : null;
}

// ── Reading the lesson ────────────────────────────────────────────────────────

const ITEM = /^(?:\d+(?:\.\d+)?(?:\/\d+)?|\?|\*|_{1,3}|□|[A-Z](?![A-Za-z]))/;
const GAP = /^(?:\?|\*|_{1,3}|□|[A-Z])$/;
const ELLIPSIS = /^(?:…|\.\.\.)/;
/** Lines of working that look like a run but are not the sequence. */
const NOT_THE_SEQUENCE = /^(?:Jumps|Drops|Next|Choices|Odd places|Even places|Block|Ends|Units digits|tops|bottoms|Test|Gaps|squaring|cubing|digits|times written|Places|Rohit|Virat)\b/i;
const MIDDLE = /^(\d+) consecutive (?:(odd|even|natural) )?numbers, average (\d+)\. (Smallest|Largest) = \?$/i;
const FIRST_N = /^Sum of (?:the )?first (\d+) (natural|even|odd) numbers(?: = \?)?$/i;
const STATED = /^(Match|Day|Row|Over|Week) 1: (\d+)\.\s+\+ ?(\d+) each (\w+)\.?\s*(.*)$/;
const REASONING = /\b(units digit|can appear|could turn up|how many terms|above 0|greater than 0|which of|running total|left = \?)/i;
const ODD_WORDS = /\b(does not belong|odd (?:man|one) out|odd one)\b/i;
const SUM_WORDS = /\b(total|sum|altogether|in all|numbers to add|add up|first \d+ (?:rows|days|terms|layers) = \?)|^add\b/i;
const ORDINAL_WORDS: Record<string, number> = { fifth: 5, sixth: 6, seventh: 7, eighth: 8, ninth: 9, tenth: 10, eleventh: 11, twelfth: 12, twentieth: 20 };
const LABELS: Record<string, string> = { rows: 'rows', days: 'days', layers: 'layers', rings: 'rings' };

interface Run {
  items: Array<{ text: string; gap: boolean }>;
  ellipsis: boolean;
  end?: string;
  /** The words before and after the run on its line. */
  label: string;
  rest: string;
  /** Where the run starts in the line's text. */
  at: number;
}

/** The first run of three or more comma-separated terms on a line, or null. */
export function findRun(text: string): Run | null {
  for (let i = 0; i < text.length; i++) {
    if (i > 0 && !/[\s:(]/.test(text[i - 1])) continue;
    const items: Run['items'] = [];
    let j = i;
    let ellipsis = false;
    let end: string | undefined;
    for (;;) {
      const m = ITEM.exec(text.slice(j));
      if (!m) break;
      items.push({ text: m[0], gap: GAP.test(m[0]) });
      j += m[0].length;
      const sep = /^,\s*/.exec(text.slice(j));
      if (sep) {
        const after = text.slice(j + sep[0].length);
        if (ELLIPSIS.test(after)) {
          ellipsis = true;
          j += sep[0].length + (after.startsWith('…') ? 1 : 3);
          break;
        }
        j += sep[0].length;
        continue;
      }
      const ell = /^\s*(?:…|\.\.\.)/.exec(text.slice(j));
      if (ell) {
        ellipsis = true;
        j += ell[0].length;
      }
      break;
    }
    if (items.length < 3) continue;
    if (ellipsis) {
      // An end term: "… 50.", "…, 29"; not "… 12 rows", not "… 2.5".
      const e = /^,?\s*(\d+(?:\.\d+)?)(?!\d|[./]\d|\s*[A-Za-z(])/.exec(text.slice(j));
      if (e) {
        end = e[1];
        j += e[0].length;
      }
    }
    return { items, ellipsis, end, label: text.slice(0, i).trim(), rest: text.slice(j).trim(), at: i };
  }
  return null;
}

/** "+ 4", "×2", "−42", "÷10" as a jump note, or null. */
function jumpNote(text: string): { op: string; by: Q } | null {
  const m = /^([+−×÷])\s?(\d+(?:\.\d+)?(?:\/\d+)?)$/.exec(text.trim());
  if (!m) return null;
  const by = parseTerm(m[2]);
  return by ? { op: m[1], by } : null;
}

function applyOp(op: string, a: Q, b: Q): Q | null {
  switch (op) {
    case '+': return q(a.n * b.d + b.n * a.d, a.d * b.d);
    case '−': return q(a.n * b.d - b.n * a.d, a.d * b.d);
    case '×': return q(a.n * b.n, a.d * b.d);
    case '÷': return b.n === 0 ? null : q(a.n * b.d, a.d * b.n);
    default: return null;
  }
}

/** The gap (k, k + 1) a note on the sequence line sits on, or null when it is not on a gap between two terms. */
function noteGap(op: Extract<BoardOp, { op: 'note' }>, line: string, run: Run): number | null {
  const target = op.target.text;
  const nth = op.target.nth ?? 1;
  const texts = run.items.map((it) => it.text);
  if (target === ',') {
    const before = (line.slice(0, run.at).match(/,/g) ?? []).length;
    const k = nth - before - 1;
    return k >= 0 && k + 1 < texts.length ? k : null;
  }
  const two = /^(.+), (.+)$/.exec(target);
  if (two) {
    let seen = 0;
    for (let k = 0; k + 1 < texts.length; k++) {
      if (texts[k] === two[1] && texts[k + 1] === two[2] && ++seen === nth) return k;
    }
    return null;
  }
  if (op.place === 'below') return null;
  let seen = 0;
  for (let k = 0; k < texts.length; k++) if (texts[k] === target && ++seen === nth) return k > 0 ? k - 1 : null;
  return null;
}

/** The count of terms in a sum from words: "first 5 rows", "for 15 rows", "(8 rings)", "12 rows", "Day 12". */
function countFrom(text: string): { n: number; unit?: string } | null {
  const pats: RegExp[] = [
    /\bfirst (\d+)(?: (rows|days|terms|matches|overs))?\b/i,
    /\bfor (\d+)(?: (rows|days|terms|matches|overs|rings))?\b/i,
    /\((\d+) (rows|days|terms|matches|overs|rings|layers)\)/i,
    /\b(\d+) (rows|days|matches|overs|rings|terms|layers)\b/i,
    /\b(?:day|row|ring) (\d+)\b/i,
  ];
  for (const re of pats) {
    const m = re.exec(text);
    if (m) return { n: Number(m[1]), unit: m[2]?.toLowerCase() };
  }
  return null;
}

/** The place asked for: "12th term", "Row 8 = ?", "Day 7 (Sunday) = ?", "the tenth term", "the 20th one". */
function targetFrom(text: string): number | null {
  let m = /\b(\d+)(?:st|nd|rd|th) (?:term|number|one)\b/i.exec(text);
  if (m) return Number(m[1]);
  m = /\b(?:row|day|ring|layer|match|over) (\d+)\s*(?:\([^)]*\)\s*)?= \?/i.exec(text);
  if (m) return Number(m[1]);
  m = /\b(fifth|sixth|seventh|eighth|ninth|tenth|eleventh|twelfth|twentieth) term\b/i.exec(text);
  return m ? ORDINAL_WORDS[m[1].toLowerCase()] : null;
}

/**
 * Readings tried only by the Grade 4 pass (fromLessonG4.ts), after every Grade 5 reading has
 * refused; all off by default, so a Grade 5 reading never changes.
 *   innerGrowing  a growing pattern with one box hiding right after the first run of terms and
 *                 printed terms after it ("2, 6, 12, 20, ?, 42, 56"): the terms after it check it;
 *   diffRows      three or more rows that take one printed neighbour from the next ("1 − 0.50 =
 *                 0.50") teach the jumps as a jumps row does.
 */
export interface G4Reading {
  innerGrowing?: boolean;
  diffRows?: boolean;
}

/** `primes`: number round three, the second pass in gr5_sequences only, where prime jumps may be read. */
export function readSequence(questionId: string, beats: TeachBeat[], primes = false, g4: G4Reading = {}): SequenceRead {
  const answered = answeredAt(beats);
  if (answered < 0) refuse('the lesson never writes its answer');
  const writes = writesOf(beats).filter((w) => w.beat < answered);
  const says = beats.slice(0, Math.min(3, answered)).map((b) => b.say);

  // Middle out: "7 consecutive odd numbers, average 31. Largest = ?"
  for (const w of writes) {
    const m = MIDDLE.exec(w.text.trim());
    if (!m) continue;
    const count = Number(m[1]);
    const kind = (m[2]?.toLowerCase() ?? 'natural') as 'natural' | 'odd' | 'even';
    const average = q(Number(m[3]));
    const blank = writes.find((x) => x.beat > w.beat && /^(?:_|\d+)(?:, (?:_|\d+))+$/.test(x.text.trim()) && x.text.includes('_'));
    let start: { beat: number; op: number };
    if (blank) {
      const parts = blank.text.trim().split(', ');
      const nums = parts.filter((p) => p !== '_');
      if (parts.length !== count || nums.length !== 1 || nums[0] !== m[3] || parts.indexOf(nums[0]) !== (count - 1) / 2) refuse('the lesson\'s blank strip does not match');
      start = { beat: blank.beat, op: blank.op };
    } else {
      const next = beats.findIndex((b, i) => i > w.beat && (b.board ?? []).some((op) => op.op === 'write'));
      if (next < 0) refuse('no working after the goal');
      start = { beat: next, op: (beats[next].board ?? []).findIndex((op) => op.op === 'write') };
    }
    return { input: { id: questionId, mode: 'middle', terms: [], middle: { count, average, step: kind === 'natural' ? 1 : 2, kind, pick: m[4].toLowerCase() as 'smallest' | 'largest' } }, start };
  }

  // The first n natural, even or odd numbers: the strip is built from the words.
  for (const w of writes) {
    const m = FIRST_N.exec(w.text.trim());
    if (!m) continue;
    const next = beats.findIndex((b, i) => i > w.beat && (b.board ?? []).some((op) => op.op === 'write'));
    if (next < 0 || next >= answered) refuse('no working after the goal');
    const kind = m[2].toLowerCase() as 'natural' | 'even' | 'odd';
    return { input: { id: questionId, mode: 'sum', terms: [], count: Number(m[1]), firstN: kind, unit: `${kind} numbers` === 'natural numbers' ? 'numbers' : 'numbers' }, start: { beat: next, op: (beats[next].board ?? []).findIndex((op) => op.op === 'write') } };
  }

  // A story with one term and a stated jump: "Match 1: 120.   +15 each match.   Total for 7 = ?"
  for (const w of writes) {
    const m = STATED.exec(w.text.trim());
    if (!m) continue;
    const rest = m[5];
    const sum = SUM_WORDS.test(rest) || /\bbonus\b/i.test(rest);
    const count = countFrom(rest);
    if (!sum || !count) refuse('a stated jump with no total asked');
    const unit = m[4].toLowerCase().endsWith('s') ? m[4].toLowerCase() : m[4].toLowerCase() + (m[4].toLowerCase().endsWith('ch') ? 'es' : 's');
    return { input: { id: questionId, mode: 'sum', terms: [{ pos: 1, text: m[2] }], statedJump: q(Number(m[3])), count: count.n, unit }, start: { beat: w.beat, op: w.op } };
  }

  // The sequence line.
  let seq: Written | null = null;
  let run: Run | null = null;
  for (const w of writes) {
    if (NOT_THE_SEQUENCE.test(w.text.trim())) continue;
    const r = findRun(w.text);
    if (!r) continue;
    seq = w;
    run = r;
    break;
  }
  if (!seq || !run) refuse('no sequence line');
  const line = seq.text;
  const otherWrites = writes.filter((w) => w !== seq).map((w) => w.text);
  const texts = [run.rest, ...otherWrites, ...says];
  if (texts.some((t) => REASONING.test(t))) refuse('a reasoning question, not a strip');
  if (run.items.some((it) => !it.gap && !parseTerm(it.text))) refuse('a term the strip cannot hold');

  // Terms, by place.
  const terms: SequenceInput['terms'] = run.items.map((it, k) => (it.gap ? { pos: k + 1, gap: true as const } : { pos: k + 1, text: it.text }));
  const given: Term[] = run.items.flatMap((it, k) => (it.gap ? [] : [{ pos: k + 1, value: parseTerm(it.text)! }]));
  const gaps = terms.filter((t) => 'gap' in t).map((t) => t.pos);

  // What the lesson writes on its sequence line, and its jumps row: both must be true.
  const notes = beats.slice(0, answered).flatMap((b) => (b.board ?? []).filter((op): op is Extract<BoardOp, { op: 'note' }> => op.op === 'note' && op.line === (beats[seq!.beat].board?.[seq!.op] as { id?: string } | undefined)?.id));
  let jumpNotes = 0;
  for (const n of notes) {
    const j = jumpNote(n.text);
    if (!j) continue;
    const k = noteGap(n, line, run);
    if (k === null) continue;
    const a = run.items[k];
    const b = run.items[k + 1];
    if (a.gap || b.gap) continue;
    const got = applyOp(j.op, parseTerm(a.text)!, j.by);
    if (!got || !eq(got, parseTerm(b.text)!)) refuse(`the lesson's note ${n.text} is not true of ${a.text} to ${b.text}`);
    jumpNotes++;
  }
  const jumpsRow = writes.find((w) => /^(Jumps|Drops): /.test(w.text.trim()));
  if (jumpsRow) {
    const listed = jumpsRow.text.trim().replace(/^(Jumps|Drops): /, '').split(/,\s*/).map((x) => parseTerm(x));
    const consecutive = given.filter((g, i) => g.pos === i + 1);
    const ours = consecutive.slice(1).map((g, i) => abs(sub(g.value, consecutive[i].value)));
    if (listed.some((x) => !x) || listed.length !== ours.length || listed.some((x, i) => !eq(x!, ours[i]))) refuse('the lesson\'s jumps row is not our row of jumps');
  }
  // Grade 4 pass only: rows "b − a = d" for printed neighbours a, b, each exactly true.
  const diffRows = !g4.diffRows ? 0 : writes.filter((w) => {
    const m = /^(\S+) − (\S+) = (\S+)$/.exec(w.text.trim());
    if (!m) return false;
    const [b, a, dd] = [parseTerm(m[1]), parseTerm(m[2]), parseTerm(m[3])];
    if (!a || !b || !dd) return false;
    const k = run!.items.findIndex((it, i) => i + 1 < run!.items.length && !it.gap && !run!.items[i + 1].gap && it.text === m[2] && run!.items[i + 1].text === m[1]);
    return k >= 0 && eq(sub(b, a), dd);
  }).length;
  const growingTaught = !!jumpsRow || jumpNotes >= 3 || diffRows >= 3;
  const allWords = [line, ...otherWrites, ...says].join(' ');
  // A multiply rule the lesson states itself: "doubling", a row that multiplies by the ratio
  // ("3 × 2 = 6", "1 × 2 = 2" on the tops of quarters), or a "×2" note (lead's ruling 2, for multiply rules shown by only three terms).
  const ratio = tryMultiply(given)?.rule.step ?? null;
  const statesMultiply = !!ratio && (
    (eq(ratio, q(2)) && /doubl/i.test(allWords))
    || writes.some((w) => {
      const m = /^(\S+) ([×÷]) (\S+) = (\S+)$/.exec(w.text.trim());
      if (!m) return false;
      const [x, by, y] = [parseTerm(m[1]), parseTerm(m[3]), parseTerm(m[4])];
      if (!x || !by || !y || isZero(by)) return false;
      const r = m[2] === '×' ? by : div(q(1), by);
      return eq(r, ratio);
    })
    || notes.some((n) => {
      const j = jumpNote(n.text);
      return !!j && (j.op === '×' ? eq(j.by, ratio) : j.op === '÷' && eq(div(q(1), j.by), ratio));
    }));
  const unit = LABELS[run.label.replace(/:$/, '').split(/\s+/).pop()?.toLowerCase() ?? ''] ?? undefined;
  const start = { beat: seq.beat, op: seq.op };
  const base = { id: questionId, terms, growingTaught, statesMultiply };
  const ruleFor = (asked: number[]) => theRule(given, asked, { growingTaught });

  // Odd one out.
  const answerWrites = writesOf(beats).filter((w) => w.beat === answered).map((w) => w.text);
  if (ODD_WORDS.test([run.rest, ...says, ...otherWrites, ...answerWrites].join(' '))) {
    if (gaps.length > 0 || run.ellipsis) refuse('odd one out with gaps');
    return { input: { ...base, mode: 'odd' }, start };
  }
  if (gaps.length > 0 && run.ellipsis) refuse('gaps and an ellipsis together');

  // Gaps: next or missing terms.
  if (gaps.length > 0) {
    const found = ruleFor(gaps);
    if (!found) refuse('no single rule fits every given term');
    if (found.rule.kind === 'growing') {
      const lastGiven = Math.max(...given.map((g) => g.pos));
      if (gaps.some((p) => p < lastGiven)) {
        // Grade 4 pass only: one box, right after the first run, and the terms after it check it.
        let runLen = 0;
        while (runLen < run.items.length && !run.items[runLen].gap) runLen++;
        if (!g4.innerGrowing || gaps.length !== 1 || gaps[0] !== runLen + 1 || runLen < 4) refuse('growing with gaps inside');
        return { input: { ...base, mode: 'growing', asked: gaps }, start };
      }
      return { input: { ...base, mode: 'growing', asked: gaps }, start };
    }
    return { input: { ...base, mode: 'fill' }, start };
  }
  if (!run.ellipsis) refuse('no gaps and nothing asked');

  // A run that carries on: a far term, or a sum.
  const sumAsked = SUM_WORDS.test(run.rest) || (/\b\d+ (?:rows|days|layers|rings|matches|overs)\b/.test(run.rest) && !targetFrom(run.rest)) || (!targetFrom(run.rest) && [...otherWrites, ...says].some((t) => SUM_WORDS.test(t)));
  const lastGiven = Math.max(...given.map((g) => g.pos));
  if (sumAsked) {
    const count = run.end ? null : (countFrom(run.rest) ?? countFrom(says.join(' ')));
    if (!run.end && !count) refuse('a sum with no count');
    const found = ruleFor([]);
    if (!found) refuse('no single rule fits every given term');
    const u = count?.unit ?? unit;
    if (found.rule.kind === 'multiply') {
      // The boxes fill to the last one; the lesson adds them itself (hand back).
      const n = count?.n ?? 0;
      if (n <= lastGiven) refuse('a multiply sum with no boxes to fill');
      const more = Array.from({ length: n - lastGiven }, (_, i) => ({ pos: lastGiven + 1 + i, gap: true as const }));
      return { input: { ...base, mode: 'fill', terms: [...terms, ...more], asked: [n] }, start };
    }
    if (found.rule.kind !== 'add') refuse('a sum needs an add rule');
    return { input: { ...base, mode: 'sum', ...(run.end ? { end: run.end } : { count: count!.n }), ...(u ? { unit: u } : {}) }, start };
  }
  const target = targetFrom(run.rest) ?? otherWrites.map(targetFrom).find((t) => t !== null) ?? says.map(targetFrom).find((t) => t !== null) ?? null;
  if (!target) refuse('no goal the strip knows');
  if (target <= lastGiven) refuse('the term asked for is already printed');
  const found = ruleFor([target]);
  if (!found) {
    // Number round three: prime jumps, only when no other rule fits, the lesson teaches with a
    // row of jumps and calls them primes, and writes the next ones itself ("Next jumps: 11, 13, 17"),
    // each the jump the strip will use.
    const taught = primes && growingTaught && /\bprimes?\b/i.test(beats.slice(0, answered).map((b) => b.say).join(' '));
    const pr = taught && rulesFitting(given, { growingTaught: true }).length === 0 ? tryPrimes(given) : null;
    if (!pr) refuse('no single rule fits every given term');
    const nextRow = writes.find((w) => /^Next (jumps|drops): /.test(w.text.trim()));
    if (!nextRow) refuse('prime jumps: the lesson never writes its next jumps');
    const listed = nextRow.text.trim().replace(/^Next (jumps|drops): /, '').split(/,\s*/).map((x) => parseTerm(x));
    const ours = Array.from({ length: target - lastGiven }, (_, i) => abs(jumpAt(pr.rule, lastGiven + i)));
    if (listed.some((x) => !x) || listed.length !== ours.length || listed.some((x, i) => !eq(x!, ours[i]))) refuse('prime jumps: the lesson\'s next jumps are not the strip\'s');
    return { input: { ...base, mode: 'growing', target, primesTaught: true }, start };
  }
  if (found.rule.kind === 'growing') return { input: { ...base, mode: 'growing', target }, start };
  if (found.rule.kind === 'multiply') {
    const more = Array.from({ length: target - lastGiven }, (_, i) => ({ pos: lastGiven + 1 + i, gap: true as const }));
    return { input: { ...base, mode: 'fill', terms: [...terms, ...more], asked: [target] }, start };
  }
  // Where the lesson counts from: "4 × 42 = 168" with 4 = 9 − 5 counts from the 5th term.
  const d = abs(found.rule.step);
  const ks = writes.flatMap((w) => {
    const m = /^(\d+) × (\S+) = /.exec(w.text.trim());
    const by = m ? parseTerm(m[2]) : null;
    return m && by && eq(by, d) ? [Number(m[1])] : [];
  });
  let startPos = 1;
  if (!ks.includes(target - 1)) {
    const p = given.map((g) => g.pos).sort((a, b) => b - a).find((x) => ks.includes(target - x));
    if (p) startPos = p;
  }
  return { input: { ...base, mode: 'far', target, startPos }, start };
}
