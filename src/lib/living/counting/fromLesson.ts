/**
 * The counting board: Living Maths for a counting question whose "Explain it to me" lesson
 * (written and checked offline, src/data/teach/scripts.json) counts a range, boxes, pages or
 * a digit hunt. The lesson supplies what is asked; the generators (build/) work the count out.
 *
 * A Living lesson has two parts here (src/lib/living/lessonParts.ts): the lesson's own beats
 * before its first turn (the question line, a teaching label such as "divisible by 6 = a
 * multiple of 6"), played as written; then the Living scene, which ends on the keyed answer.
 * The greatest-number scene ends on the number the lesson writes and hands back to the
 * lesson's own ending (its successor, its middle digit).
 *
 * It is used only when every one of these holds:
 *   - the lesson's question line (its first 'given' line) is one of the shapes below, read
 *     exactly; anything else is refused (the condition vocabulary is closed: odd, even, a
 *     multiple of k, an odd or even digit in a named place, below a number, each used once);
 *   - the lesson's own numbers agree with the scene: the "first … last" line, the last
 *     multiple, every sum the lesson writes with the same left-hand side as a scene row, the
 *     slot table, the place lines, the listings, the band lines, the number it builds;
 *   - digits each used once are said to be used once (in the lesson's words);
 *   - the lesson works before it answers, and writes only labels before the scene starts;
 *   - the scene's count is the keyed answer, exactly one number (greatest: the lesson writes
 *     the number the scene builds);
 *   - the scene passes every truth rule (countProblems).
 * Otherwise the ordinary lesson plays. Nothing here grades, scores or saves.
 */

import type { BoardOp, TeachBeat } from '@/lib/teach/types';
import { answeredAt, assembleLesson, keyedIs, writesOf, type LivingLesson, type Written } from '../lessonParts';
import { buildCountScene, type CountInput } from './build';
import { MAX_LIST as RANGE_LIST } from './build/range';
import { MAX_LIST as SLOTS_LIST } from './build/slots';
import { bandsFor } from './build/pages';
import { countProblems } from './checks';
import { isPrime, numbersFor, rangeTerms } from './enumerate';
import type { CountScene, RangeRule, SlotsDef } from './types';

/** The chapters the counting board serves. */
export const COUNTING_NODES: ReadonlySet<string> = new Set(['gr5_counting']);

const ODD_EVEN = /^(Odd|Even) numbers from (\d+) to (\d+): how many\?$/;
const FROM_DIV = /^From (\d+) to (\d+): how many are divisible by (\d+)\?$/;
const BETWEEN = /^Multiples of (\d+) between (\d+) and (\d+): how many\?$/;
const TWO_DIGIT_MULT = /^Two-digit multiples of (\d+): how many\?$/;
const N_DIGIT = /^How many ([234])-digit (?:(even|odd) )?numbers\?$/;
const N_DIGIT_WORD = /^(Two|Three|Four)-digit (even|odd) numbers: how many\?$/;
const N_DIGIT_RULE = /^([234])-digit (even|odd) numbers with an (odd|even) (tens|units) digit$/;
const POOL_HOW_MANY = /^digits ([\d, ]+): how many (\d)-digit numbers\?$/;
const POOL_BELOW = /^digits ([\d, ]+): (\d)-digit numbers below (\d+)$/;
const POOL_ONCE = /^Digits ([\d, ]+), each used once$/;
const PRIMES_EVEN = /^all 1-digit primes, each once: how many (even|odd) numbers\?$/;
const GREATEST = /^digits ([\d, ]+): greatest (?:(odd|even) )?number(?:, then .*)?$/;
const PAGES = /^A book has (\d+) pages\. How many digits\?$/;
const HUNT = /^(primes from 1 to 100|2-digit primes): how many (\d)s are written\?$/;
/** Digits each used once, said or written. */
const ONCE = /\beach (?:used |only |exactly )?once\b|\bused once\b/i;
/** A sum or product the lesson writes. */
const SUM = /^\d+(?: [−+×÷] \d+)+ = \d+$/;
const LIST = /^\d+(?:, \d+)+$/;

const WORDS: Record<string, number> = { Two: 2, Three: 3, Four: 4 };
const PLACES: Record<string, number> = { units: 0, tens: 1, hundreds: 2, thousands: 3 };

function norm(text: string): string {
  return text.trim().replace(/\s+/g, ' ');
}

function digitsList(s: string): number[] | null {
  const parts = s.split(',').map((x) => x.trim()).filter(Boolean);
  if (parts.length === 0 || parts.some((p) => !/^\d$/.test(p))) return null;
  return parts.map(Number);
}

/** The question line: the first line written in the 'given' pen. */
function givenLine(beats: TeachBeat[]): { beat: number; op: number; text: string } | null {
  for (let b = 0; b < beats.length; b++) {
    const ops = beats[b].board ?? [];
    for (let i = 0; i < ops.length; i++) {
      const op = ops[i];
      if (op.op === 'write' && op.tone === 'given') return { beat: b, op: i, text: norm(op.text) };
    }
  }
  return null;
}

/** The first beat after `after` (and before `before`) that stops for a turn. */
function firstAsk(beats: TeachBeat[], after: number, before: number): number {
  for (let b = after + 1; b < before; b++) if (beats[b].ask) return b;
  return -1;
}

/** Every table figure the lesson draws. */
function tables(beats: TeachBeat[]): Array<{ headers: string[]; rows: string[][] }> {
  const out: Array<{ headers: string[]; rows: string[][] }> = [];
  for (const b of beats) for (const op of b.board ?? []) {
    if (op.op !== 'figure') continue;
    const spec = (op as Extract<BoardOp, { op: 'figure' }>).spec as unknown as { kind?: string; headers?: unknown; rows?: unknown };
    if (spec.kind === 'table' && Array.isArray(spec.headers) && Array.isArray(spec.rows)) {
      out.push({ headers: spec.headers.map(String), rows: (spec.rows as unknown[][]).map((r) => r.map(String)) });
    }
  }
  return out;
}

/** "1 to 9" → [1..9]; "0, 2, 4, 6, 8" → [0, 2, 4, 6, 8]; else null. */
function cellDigits(cell: string): number[] | null {
  const run = /^(\d) to (\d)$/.exec(cell.trim());
  if (run) {
    const lo = Number(run[1]);
    const hi = Number(run[2]);
    return hi >= lo ? Array.from({ length: hi - lo + 1 }, (_, i) => lo + i) : null;
  }
  return digitsList(cell);
}

function sameList(a: number[], b: number[]): boolean {
  return a.length === b.length && a.every((x, i) => x === b[i]);
}

/** Rows the lesson writes with the same left-hand side as a scene row must say the same. */
function rowsAgree(scene: CountScene, lessonRows: string[]): boolean {
  const mine = new Map(scene.rows.filter((r) => r.text.includes(' = ')).map((r) => [r.text.split(' = ')[0], r.text]));
  for (const l of lessonRows) {
    const lhs = l.split(' = ')[0];
    const m = mine.get(lhs);
    if (m !== undefined && m !== l) return false;
  }
  return true;
}

/** The slot lists of a scene, highest place first, as digit lists (null for "n left"). */
function slotLists(s: SlotsDef): Array<number[] | null> {
  return s.slots.map((x) => (x.choices.kind === 'digits' ? x.choices.digits : x.choices.kind === 'range' ? Array.from({ length: x.choices.hi - x.choices.lo + 1 }, (_, i) => (x.choices as { lo: number }).lo + i) : null));
}

interface Read {
  input: CountInput;
  start: { beat: number; op: number };
  /** Greatest: the beat where the lesson reaches the scene's number (the hand-back). */
  reached?: number;
  /** Extra agreement with the lesson, run on the built scene. */
  agrees: (scene: CountScene) => boolean;
}

export function countingFromLesson(
  questionId: string,
  beats: TeachBeat[],
  correctOptionText: string,
  node?: string,
): LivingLesson<CountScene> | null {
  // Only the counting chapter: the same words elsewhere ("pairs" in gr5_mixed) are not ours yet.
  if (node !== undefined && !COUNTING_NODES.has(node)) return null;
  const answered = answeredAt(beats);
  if (answered < 0) return null;
  const given = givenLine(beats);
  if (!given) return null;
  const writes = writesOf(beats);
  const read = readLesson(questionId, beats, answered, given, writes);
  const served = read ? serve(beats, correctOptionText, answered, given, writes, read) : null;
  if (served || node !== G4_CHAPTER) return served;
  // The Grade 4 pass: only in the chapter Grade 4 counting borrows, only after the Grade 5 reading refuses.
  const g4 = readLessonG4(questionId, beats, answered, given, writes);
  return g4 ? serve(beats, correctOptionText, answered, given, writes, g4) : null;
}

/** The chapter Grade 4 counting borrows (src/lib/living/borrowed.ts), where the Grade 4 pass runs. */
const G4_CHAPTER = 'gr5_counting';

/** Build the scene a reading asks for and check it against the lesson: the Living lesson, or null. */
function serve(
  beats: TeachBeat[],
  correctOptionText: string,
  answered: number,
  given: { beat: number; op: number; text: string },
  writes: Written[],
  read: Read,
): LivingLesson<CountScene> | null {
  const { input, start } = read;
  // The lesson works before it answers, and writes only labels before the scene starts.
  if (start.beat <= given.beat || answered <= start.beat) return null;
  for (const w of writes) {
    if (w.beat >= start.beat) break;
    if (!w.label) return null;
  }
  const scene = buildCountScene(input);
  if (!scene) return null;
  if (scene.handBack) {
    if (read.reached === undefined || read.reached < start.beat || read.reached >= answered) return null;
  } else if (!keyedIs(correctOptionText, scene.answer)) return null;
  const lessonRows = writes.filter((w) => !w.label && SUM.test(norm(w.text))).map((w) => norm(w.text));
  if (!rowsAgree(scene, lessonRows)) return null;
  if (!read.agrees(scene)) return null;
  if (countProblems(scene).length > 0) return null;
  return scene.handBack ? assembleLesson(beats, scene, start, read.reached) : assembleLesson(beats, scene, start);
}

function readLesson(
  id: string,
  beats: TeachBeat[],
  answered: number,
  given: { beat: number; op: number; text: string },
  writes: Written[],
): Read | null {
  const text = given.text;
  const upTo = beats.slice(0, answered + 1);
  const words = [...upTo.map((b) => b.say), ...writesOf(upTo).map((w) => w.text)].join(' ');
  const labels = writes.filter((w) => w.label).map((w) => ({ ...w, text: norm(w.text) }));
  const lists = labels.filter((w) => LIST.test(w.text));
  const ask = firstAsk(beats, given.beat, answered);
  const at = (beat: number) => ({ beat, op: 0 });

  // ── A: odd or even numbers in a range ──
  let m = ODD_EVEN.exec(text);
  if (m) {
    if (ask < 0) return null;
    const rule: RangeRule = { kind: m[1] === 'Odd' ? 'odd' : 'even' };
    const from = Number(m[2]);
    const to = Number(m[3]);
    const ends = labels.map((w) => /^first (\d+) last (\d+)$/.exec(w.text)).find(Boolean);
    if (!ends) return null;
    return {
      input: { id, shape: 'range', from, to, inclusive: true, wording: 'from', rule, check: 'runs' },
      start: at(ask),
      agrees: (s) => s.range?.first === Number(ends[1]) && s.range?.last === Number(ends[2]) && listsAgree(lists, s),
    };
  }

  // ── B: multiples of k in a range ──
  let range: { from: number; to: number; inclusive: boolean; wording: 'from' | 'between' | 'digits'; k: number } | null = null;
  if ((m = FROM_DIV.exec(text))) range = { from: Number(m[1]), to: Number(m[2]), inclusive: true, wording: 'from', k: Number(m[3]) };
  else if ((m = BETWEEN.exec(text))) range = { from: Number(m[2]), to: Number(m[3]), inclusive: false, wording: 'between', k: Number(m[1]) };
  else if ((m = TWO_DIGIT_MULT.exec(text))) {
    if (!labels.some((w) => w.text === 'Two-digit numbers: 10 to 99')) return null;
    range = { from: 10, to: 99, inclusive: true, wording: 'digits', k: Number(m[1]) };
  }
  if (range) return ask < 0 ? null : multiplesRead(id, range, writes, lists, at(ask));

  // ── C: how many n-digit numbers ──
  let nd: { length: number; parity?: 'odd' | 'even'; perPlace?: Record<number, 'odd' | 'even'> } | null = null;
  if ((m = N_DIGIT.exec(text))) nd = { length: Number(m[1]), parity: m[2] as 'odd' | 'even' | undefined };
  else if ((m = N_DIGIT_WORD.exec(text))) nd = { length: WORDS[m[1]], parity: m[2] as 'odd' | 'even' };
  else if ((m = N_DIGIT_RULE.exec(text))) nd = { length: Number(m[1]), parity: m[2] as 'odd' | 'even', perPlace: { [PLACES[m[4]]]: m[3] as 'odd' | 'even' } };
  if (nd) {
    if (ask < 0) return null;
    if (nd.perPlace && nd.parity && nd.perPlace[0]) return null;
    const L = nd.length;
    const input: CountInput = { id, shape: 'slots', length: L, check: nd.perPlace ? 'group' : 'halve' };
    if (nd.parity) input.parity = nd.parity;
    if (nd.perPlace) { input.perPlace = nd.perPlace; input.such = true; }
    return {
      input,
      start: at(ask),
      agrees: (s) => {
        if (!s.slots) return false;
        // "smallest 100 largest 999"
        for (const w of labels) {
          const e = /^smallest (\d+) largest (\d+)$/.exec(w.text);
          if (e && (Number(e[1]) !== 10 ** (L - 1) || Number(e[2]) !== 10 ** L - 1)) return false;
        }
        return tablesAgree(beats, s.slots) && placeLinesAgree(labels, s.slots) && listsAgree(lists, s);
      },
    };
  }

  // ── D: numbers formed from given digits, each used once ──
  let pool: number[] | null = null;
  let length = 0;
  let below: number | undefined;
  let parity: 'odd' | 'even' | undefined;
  let startBeat = ask;
  if ((m = POOL_HOW_MANY.exec(text))) { pool = digitsList(m[1]); length = Number(m[2]); }
  else if ((m = POOL_BELOW.exec(text))) { pool = digitsList(m[1]); length = Number(m[2]); below = Number(m[3]); }
  else if ((m = POOL_ONCE.exec(text))) {
    pool = digitsList(m[1]);
    const t = tables(beats).find((x) => x.rows.length === 1 && x.rows[0].every((c) => c === '?'));
    length = t ? t.headers.length : 0;
  } else if ((m = PRIMES_EVEN.exec(text))) {
    parity = m[1] as 'odd' | 'even';
    const line = labels.find((w) => /^digits: [\d, ]+$/.test(w.text));
    if (!line) return null;
    pool = digitsList(line.text.slice('digits: '.length));
    const primes = [2, 3, 5, 7];
    if (!pool || !sameList([...pool].sort((a, b) => a - b), primes) || pool.some((d) => !isPrime(d))) return null;
    const t = tables(beats).find((x) => x.rows.length === 1);
    length = t ? t.headers.length : 0;
    // The scene starts once the digits are known (the lesson asks which digits are prime first).
    startBeat = line.beat + 1;
  }
  if (pool) {
    if (!ONCE.test(words)) return null;
    if (length < 2 || length > pool.length) return null;
    if (startBeat < 0 || startBeat >= answered) return null;
    const rules = { length, repeat: false, pool, parity, below };
    const all = numbersFor(rules);
    if (!all) return null;
    const input: CountInput = { id, shape: 'slots', length, pool, check: all.length <= SLOTS_LIST ? 'list' : 'group' };
    if (parity) input.parity = parity;
    if (below !== undefined) input.below = below;
    const products = writes.filter((w) => !w.label && /^\d+(?: × \d+)+ = \d+$/.test(norm(w.text))).map((w) => Number(norm(w.text).split(' = ')[1]));
    return {
      input,
      start: at(startBeat),
      agrees: (s) => products.every((p) => p === s.answer) && listsAgree(lists, s),
    };
  }

  // ── E: the greatest number from given digits ──
  if ((m = GREATEST.exec(text))) {
    const digits = digitsList(m[1]);
    if (!digits || ask < 0) return null;
    const rule = m[2] as 'odd' | 'even' | undefined;
    const lone = writes.filter((w) => !w.label && /^\d+$/.test(norm(w.text)) && w.beat < answered);
    const rival = writes.find((w) => /^\d+ > \d+$/.test(norm(w.text)) && w.beat < answered);
    if (lone.length !== 1) return null;
    const num = Number(norm(lone[0].text));
    const input: CountInput = { id, shape: 'greatest', pool: digits, rival: !!rival };
    if (rule) input.rule = rule;
    const reached = rival ? Math.max(rival.beat, lone[0].beat) : lone[0].beat;
    return {
      input,
      start: at(ask),
      reached,
      agrees: (s) => s.answer === num && (!rival || s.rows.some((r) => r.kind === 'rival' && r.text === norm(rival.text))),
    };
  }

  // ── F: digits to number the pages of a book ──
  if ((m = PAGES.exec(text))) {
    if (ask < 0) return null;
    const P = Number(m[1]);
    if (P < 10 || P > 999) return null;
    const lessonRows = writes.filter((w) => !w.label && SUM.test(norm(w.text))).map((w) => norm(w.text));
    return {
      input: { id, shape: 'pages', pages: P },
      start: at(ask),
      agrees: (s) => {
        const mine = new Set(s.rows.map((r) => r.text));
        // Every sum the lesson writes is a row of the scene, and the bands are the lesson's.
        return lessonRows.every((r) => mine.has(r)) && bandsFor(P).length === s.pages?.bands.length;
      },
    };
  }

  // ── G: how many times a digit is written in the primes ──
  if ((m = HUNT.exec(text))) {
    const digit = Number(m[2]);
    const [lo, hi] = m[1] === '2-digit primes' ? [10, 99] : [1, 100];
    const unitsLine = lists[0];
    const tensLine = lists[1];
    if (!unitsLine || !tensLine || unitsLine.beat <= given.beat) return null;
    const struck = beats.flatMap((b) => (b.board ?? []).filter((op) => op.op === 'strike').map((op) => Number((op as Extract<BoardOp, { op: 'strike' }>).target.text)));
    return {
      input: { id, shape: 'hunt', digit, lo, hi },
      start: { beat: unitsLine.beat, op: 0 },
      agrees: (s) => {
        const h = s.hunt;
        if (!h) return false;
        const units = h.bands[0];
        const tens = h.bands[1];
        const nums = (t: string) => t.split(', ').map(Number);
        return sameList(nums(unitsLine.text), units.chips) && sameList(nums(tensLine.text), tens.kept)
          && sameList([...struck].sort((a, b) => a - b), units.struck.map((x) => x.n));
      },
    };
  }
  return null;
}

/** Multiples of k in a range: the lesson writes its last (and first) multiple, and its check is one the strip knows. */
function multiplesRead(
  id: string,
  range: { from: number; to: number; inclusive: boolean; wording: 'from' | 'between' | 'digits'; k: number },
  writes: Written[],
  lists: Array<{ text: string }>,
  start: { beat: number; op: number },
): Read | null {
  const rule: RangeRule = { kind: 'multiple', k: range.k };
  const t = rangeTerms(range.from, range.to, range.inclusive, rule);
  if (t.length < 3) return null;
  const k = range.k;
  const first = t[0];
  const last = t[t.length - 1];
  const count = t.length;
  const n = first / k;
  const mm = last / k;
  const rows = writes.filter((w) => !w.label).map((w) => norm(w.text));
  // The lesson's own last multiple (and first, when it writes the first).
  const multOf = (v: number) => rows.some((r) => r === `${k} × ${v / k} = ${v}` || r === `${v} = ${k} × ${v / k}`);
  if (!multOf(last) || !multOf(first)) return null;
  let check: 'list' | 'less' | 'span';
  if (count <= RANGE_LIST) check = 'list';
  else if (rows.includes(`${mm} − ${n - 1} = ${count}`)) check = 'less';
  else if (rows.includes(`${mm} − ${n} + 1 = ${count}`) || n === 1) check = 'span';
  else return null;
  return {
    input: { id, shape: 'range', from: range.from, to: range.to, inclusive: range.inclusive, wording: range.wording, rule, check },
    start,
    agrees: (s) => listsAgree(lists, s),
  };
}

// ── The Grade 4 pass (design/living-maths/G4-PLAN.md, Phase 2) ──────────────

/** "Digits 4, 7, 6, 9, each once. 4-digit odd numbers?"; "Digits 4 and 7, once each. 2-digit numbers?" */
const G4_POOL = /^Digits (\d(?:, \d)*(?:,? and \d)?), (?:each once|once each)\. ([234])-digit (?:(odd|even) )?numbers\?$/;
/** "2-digit multiples of 7: how many?" */
const G4_TWO_DIGIT_MULT = /^2-digit multiples of (\d+): how many\?$/;

/**
 * Grade 4 question lines for shapes the board already has. Every scene rule and truth rule
 * stands; the lesson's numbers must still agree with the scene. Two Grade 4 habits are read:
 * a pool lesson works one case and multiplies ("3 × 2 × 1 = 6", then "2 × 6 = 12"), so a
 * product may be the count for one choice of the box filled first; and a lesson on two-digit
 * multiples need not write "Two-digit numbers: 10 to 99" (the scene says it).
 */
function readLessonG4(
  id: string,
  beats: TeachBeat[],
  answered: number,
  given: { beat: number; op: number; text: string },
  writes: Written[],
): Read | null {
  const ask = firstAsk(beats, given.beat, answered);
  if (ask < 0) return null;
  const labels = writes.filter((w) => w.label).map((w) => ({ ...w, text: norm(w.text) }));
  const lists = labels.filter((w) => LIST.test(w.text));
  let m = G4_POOL.exec(given.text);
  if (m) {
    const pool = digitsList(m[1].replace(/,? and /, ', '));
    const length = Number(m[2]);
    const parity = m[3] as 'odd' | 'even' | undefined;
    if (!pool || length > pool.length) return null;
    const all = numbersFor({ length, repeat: false, pool, parity });
    if (!all) return null;
    const input: CountInput = { id, shape: 'slots', length, pool, check: all.length <= SLOTS_LIST ? 'list' : 'group' };
    if (parity) input.parity = parity;
    const products = writes.filter((w) => !w.label && /^\d+(?: × \d+)+ = \d+$/.test(norm(w.text))).map((w) => Number(norm(w.text).split(' = ')[1]));
    return {
      input,
      start: { beat: ask, op: 0 },
      agrees: (s) => {
        if (!s.slots) return false;
        const firstBox = [...s.slots.slots].sort((a, b) => a.order - b.order)[0].count;
        return products.every((p) => p === s.answer || p * firstBox === s.answer) && listsAgree(lists, s);
      },
    };
  }
  if ((m = G4_TWO_DIGIT_MULT.exec(given.text))) {
    // The lesson may write its first multiple before its first turn: the scene starts there instead.
    const work = writes.find((w) => !w.label && w.beat > given.beat);
    const beat = work ? Math.min(ask, work.beat) : ask;
    return multiplesRead(id, { from: 10, to: 99, inclusive: true, wording: 'digits', k: Number(m[1]) }, writes, lists, { beat, op: 0 });
  }
  return null;
}

/**
 * Any list of numbers the lesson writes is true for the scene: every number in it is a term
 * (range) or a number that fits (slots), or it is one box's choices; and a list as long as the
 * scene's own listing (its terms, its group, every number) is that listing.
 */
function listsAgree(lists: Array<{ text: string }>, s: CountScene): boolean {
  const own: number[] | null = s.range?.check.kind === 'list' ? s.range.check.terms
    : s.slots?.check.kind === 'group' ? s.slots.check.group
    : s.slots?.check.kind === 'list' ? s.slots.check.numbers
    : null;
  const valid = s.range
    ? rangeTerms(s.range.from, s.range.to, s.range.inclusive, s.range.rule)
    : s.slots ? numbersFor({ length: s.slots.length, repeat: s.slots.repeat, pool: s.slots.pool, parity: s.slots.parity, below: s.slots.below, perPlace: s.slots.perPlace }) ?? [] : [];
  const choices = s.slots ? slotLists(s.slots) : [];
  for (const l of lists) {
    const nums = l.text.split(', ').map(Number);
    if (choices.some((x) => x !== null && sameList(x, nums))) continue;
    if (!nums.every((x) => valid.includes(x))) return false;
    if (own && nums.length === own.length) {
      const sortedNums = [...nums].sort((a, b) => a - b);
      if (!sameList(sortedNums, own)) return false;
    }
  }
  return true;
}

/** The lesson's slot table, when it draws one: the same choices and counts per place. */
function tablesAgree(beats: TeachBeat[], s: SlotsDef): boolean {
  for (const t of tables(beats)) {
    if (t.rows.length < 1 || t.rows[0].every((c) => c === '?')) continue;
    if (t.headers.length !== s.slots.length) return false;
    const mine = slotLists(s);
    for (let i = 0; i < t.headers.length; i++) {
      const cell = cellDigits(t.rows[0][i]);
      if (!cell || !mine[i] || !sameList(cell, mine[i]!)) return false;
      if (t.rows[1]) {
        const c = /^(\d+) choices?$/.exec(t.rows[1][i].trim());
        if (!c || Number(c[1]) !== s.slots[i].count) return false;
      }
    }
  }
  return true;
}

/** "tens: 1, 3, 5, 7, 9" and "units: 0, 2, 4, 6, 8": the same digits as that box. */
function placeLinesAgree(labels: Array<{ text: string }>, s: SlotsDef): boolean {
  for (const l of labels) {
    const p = /^(units|tens|hundreds|thousands): ([\d, ]+)$/.exec(l.text);
    if (!p) continue;
    const slot = s.slots.find((x) => x.place === PLACES[p[1]]);
    const digits = digitsList(p[2]);
    const mine = slot ? slotLists({ ...s, slots: [slot] })[0] : null;
    if (!slot || !digits || !mine || !sameList(digits, mine)) return false;
  }
  return true;
}
