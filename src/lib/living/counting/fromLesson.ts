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
import { buildCountScene, type CountInput, type PairsInput } from './build';
import { MAX_LIST as RANGE_LIST } from './build/range';
import { MAX_LIST as SLOTS_LIST } from './build/slots';
import { bandsFor } from './build/pages';
import { countProblems } from './checks';
import { isPrime, numbersFor, rangeTerms } from './enumerate';
import { isGrade4Question } from '../expr/grade4';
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
  // Pairs (Release 4.3): Grade 4 questions only, so no Grade 5 lesson in this chapter is read this way.
  if (isGrade4Question(id)) return readPairsG4(id, beats, answered, given, writes) ?? readPairsGrowG4(id, answered, given, writes);
  return null;
}

// ── Pairs: handshakes, matches, lines joining points (Grade 4) ─────────────

/** "8 in all. Each pair meets once. How many pairs?" */
const PAIRS_ALL = /^(\d+) in all\. Each pair meets once\. How many pairs\?$/;
/** "Points A to H on a circle. Join every pair." */
const PAIRS_POINTS_NAMED = /^Points ([A-Z]) to ([A-Z]) on a circle\. Join every pair\.$/;
/** "5 points on a circle. How many chords?" */
const PAIRS_CHORDS = /^(\d+) points on a circle\. How many chords\?$/;
/** "10 points on a circle, every pair joined. Lines?" */
const PAIRS_LINES = /^(\d+) points on a circle, every pair joined\. Lines\?$/;
/** "A, B, C, D. 2 games with every other. Total?" */
const PAIRS_GAMES = /^([A-Z](?:, [A-Z])+)\. (\d) games with every other\. Total\?$/;
/** "4 flavours: M, C, V, S. Pairs of 2 different ones?" */
const PAIRS_FLAVOURS = /^(\d+) flavours: ([A-Z](?:, [A-Z])+)\. Pairs of 2 different ones\?$/;

/** What the answer line counts, one and many, and what the dots are then. */
const PAIR_NOUNS: Record<string, { line: [string, string]; dot: [string, string] }> = {
  handshakes: { line: ['handshake', 'handshakes'], dot: ['person', 'people'] },
  matches: { line: ['match', 'matches'], dot: ['team', 'teams'] },
  lines: { line: ['line', 'lines'], dot: ['point', 'points'] },
  chords: { line: ['chord', 'chords'], dot: ['point', 'points'] },
  segments: { line: ['segment', 'segments'], dot: ['point', 'points'] },
  pairs: { line: ['pair', 'pairs'], dot: ['flavour', 'flavours'] },
  games: { line: ['line', 'lines'], dot: ['player', 'players'] },
};

const LETTERS = 'ABCDEFGHIJ';

/**
 * How many pairs a group makes, worked the lesson's way: the first one meets each of the others,
 * the second one each after it, and so on down to 1; the new ones are added (then, when each pair
 * plays two games, multiplied by 2), and checked as n × (n − 1), halved. Read only when every
 * maths line the lesson writes before its answer is one of those, in that order, and its labels
 * ("First: 7 new pairs", "From B: 6", "AB  AC  AD") agree with the dots.
 */
function readPairsG4(
  id: string,
  beats: TeachBeat[],
  answered: number,
  given: { beat: number; op: number; text: string },
  writes: Written[],
): Read | null {
  const text = given.text;
  let n = 0;
  let names: string[] | undefined;
  let times = 1;
  let m: RegExpExecArray | null;
  if ((m = PAIRS_ALL.exec(text)) || (m = PAIRS_CHORDS.exec(text)) || (m = PAIRS_LINES.exec(text))) n = Number(m[1]);
  else if ((m = PAIRS_POINTS_NAMED.exec(text))) {
    const a = LETTERS.indexOf(m[1]);
    const b = LETTERS.indexOf(m[2]);
    if (a !== 0 || b < 0) return null;
    n = b + 1;
    names = LETTERS.slice(0, n).split('');
  } else if ((m = PAIRS_GAMES.exec(text))) {
    names = m[1].split(', ');
    n = names.length;
    times = Number(m[2]);
  } else if ((m = PAIRS_FLAVOURS.exec(text))) {
    names = m[2].split(', ');
    n = Number(m[1]);
    if (names.length !== n) return null;
  } else return null;
  if (n < 4 || n > 10 || (times !== 1 && times !== 2)) return null;
  const fans = Array.from({ length: n - 1 }, (_, i) => n - 1 - i);
  const pairs = (n * (n - 1)) / 2;
  const total = pairs * times;

  // The answer line names what is counted: "28 handshakes", "12 games".
  const answer = writes.find((w) => w.beat === answered && w.label);
  const am = answer ? /^(\d+) ([a-z]+)$/.exec(norm(answer.text)) : null;
  const nouns = am ? PAIR_NOUNS[am[2]] : undefined;
  if (!am || !nouns || Number(am[1]) !== total) return null;
  if ((am[2] === 'games') !== (times === 2)) return null;

  // Labels that name the dots must agree: "From A: 7" (A is the first dot), "AB  AC  AD".
  const labels = writes.filter((w) => w.label && w.beat > given.beat && w.beat <= answered).map((w) => norm(w.text));
  const from: Array<[string, number]> = [];
  for (const l of labels) for (const f of Array.from(l.matchAll(/From ([A-Z]): (\d+)/g))) from.push([f[1], Number(f[2])]);
  if (from.length > 0) {
    if (!names) {
      // "Let's name the points A, B, C, D and E": the letters run from A.
      if (!from.every(([x], i) => x === LETTERS[i])) return null;
      names = LETTERS.slice(0, n).split('');
    }
    for (const [x, k] of from) {
      const i = names.indexOf(x);
      if (i < 0 || k !== n - 1 - i) return null;
    }
  }
  for (const l of labels) {
    const first = /^First(?: point)?: (\d+)(?: new)? (?:pairs|lines)$/.exec(l);
    if (first && Number(first[1]) !== fans[0]) return null;
    if (/^[A-Z]{2}(?: {1,2}[A-Z]{2})*$/.test(l)) {
      if (!names) return null;
      for (const pr of l.split(/ +/)) {
        const i = names.indexOf(pr[0]);
        const j = names.indexOf(pr[1]);
        if (i < 0 || j <= i) return null;
      }
    }
  }

  // Every maths line the lesson writes (before its answer, and its check after) is one of ours, in order.
  const sumText = `${fans.join(' + ')} = ${pairs}`;
  const gamesTexts = [`${pairs} × ${times} = ${total}`, `${times} × ${pairs} = ${total}`];
  const twoA = `${n} × ${n - 1} = ${n * (n - 1)}`;
  const twoB = `${n * (n - 1)} ÷ 2 = ${pairs}`;
  const one = `${n} × ${n - 1} ÷ 2 = ${pairs}`;
  const maths = writes.filter((w) => !w.label && w.beat > given.beat).map((w) => ({ beat: w.beat, text: norm(w.text) }));
  const order: string[] = [];
  for (const w of maths) {
    if (w.text === sumText) order.push('sum');
    else if (times === 2 && gamesTexts.includes(w.text)) order.push(w.text === gamesTexts[0] ? 'games' : 'games-first');
    else if (w.text === twoA) order.push('twoA');
    else if (w.text === twoB) order.push('twoB');
    else if (w.text === one) order.push('one');
    else return null;
  }
  const sumAt = maths.findIndex((w) => w.text === sumText);
  if (sumAt < 0 || maths[sumAt].beat >= answered) return null;
  const checks = order.filter((x) => x === 'twoA' || x === 'twoB' || x === 'one');
  const check: 'two' | 'one' = checks.includes('one') ? 'one' : 'two';
  if (checks.length > 0 && !(check === 'one' ? checks.join() === 'one' : checks.join() === 'twoA,twoB')) return null;
  // The order: the sum, then the games, then the check (the scene's order).
  const rank = (x: string) => (x === 'sum' ? 0 : x.startsWith('games') ? 1 : 2);
  for (let i = 1; i < order.length; i++) if (rank(order[i]) < rank(order[i - 1])) return null;
  const gamesAt = order.findIndex((x) => x.startsWith('games'));
  if (times === 2 && (gamesAt < 0 || maths[gamesAt].beat >= answered)) return null;

  const input: PairsInput = {
    id,
    shape: 'pairs',
    n,
    times,
    dot: { one: nouns.dot[0], many: nouns.dot[1] },
    line: { one: nouns.line[0], many: nouns.line[1] },
    check,
  };
  if (names) input.names = names;
  if (times === 2) {
    input.game = { one: 'game', many: 'games' };
    input.timesOrder = order[gamesAt] === 'games-first' ? 'times-first' : 'pairs-first';
  }
  // The scene takes over from the lesson's first step after the question.
  return { input, start: { beat: given.beat + 1, op: 0 }, agrees: (s) => s.answer === total };
}

/** "? points on a circle → 15 segments" */
const GROW_SEGMENTS = /^\? points on a circle → (\d+) segments$/;
/** "Points on a circle, every pair joined: 36 lines." */
const GROW_LINES = /^Points on a circle, every pair joined: (\d+) lines\.$/;

/**
 * Pairs the other way round (round 43, Grade 4 questions only): the lines are told, the points
 * asked. The lesson puts the points down one at a time, keeping a running total in its labels
 * ("2 points: 1", "3 points: 1 + 2 = 3", …) or adding 1 + 2 + … in one row and counting the last
 * point as one more ("8 + 1 = 9"), then checks with n × (n − 1), halved. Read only when every line
 * it writes is one of those, in that order, and the answer line names the points.
 */
function readPairsGrowG4(
  id: string,
  answered: number,
  given: { beat: number; op: number; text: string },
  writes: Written[],
): Read | null {
  let m: RegExpExecArray | null;
  let lines = 0;
  let noun: [string, string];
  if ((m = GROW_SEGMENTS.exec(given.text))) { lines = Number(m[1]); noun = ['segment', 'segments']; }
  else if ((m = GROW_LINES.exec(given.text))) { lines = Number(m[1]); noun = ['line', 'lines']; }
  else return null;
  let n = 0;
  for (let k = 4; k <= 10; k++) if (k * (k - 1) === 2 * lines) n = k;
  if (!n) return null;
  const answer = writes.find((w) => w.beat === answered && w.label);
  if (!answer || norm(answer.text) !== `${n} points`) return null;
  // The labels between the question and the answer: the running total, each line exactly ours.
  const labels = writes.filter((w) => w.label && w.beat > given.beat && w.beat < answered).map((w) => norm(w.text));
  const maths = writes.filter((w) => !w.label && w.beat > given.beat).map((w) => ({ beat: w.beat, text: norm(w.text) }));
  let grow: 'run' | 'sum';
  let route: string[];
  if (labels.length > 0) {
    const want = ['2 points: 1'];
    let so = 1;
    for (let k = 3; k <= n; k++) { want.push(`${k} points: ${so} + ${k - 1} = ${so + k - 1}`); so += k - 1; }
    if (labels.join('|') !== want.join('|')) return null;
    grow = 'run';
    route = [];
  } else {
    const fans = Array.from({ length: n - 1 }, (_, i) => i + 1);
    grow = 'sum';
    route = [`${fans.join(' + ')} = ${lines}`, `${n - 1} + 1 = ${n}`];
  }
  // Every maths line is the route (before the answer), then the quick rule, as one row or two.
  const one = `${n} × ${n - 1} ÷ 2 = ${lines}`;
  const two = [`${n} × ${n - 1} = ${n * (n - 1)}`, `${n * (n - 1)} ÷ 2 = ${lines}`];
  const texts = maths.map((w) => w.text);
  if (route.length > 0 && (maths.length < route.length || maths[route.length - 1].beat >= answered)) return null;
  if (texts.slice(0, route.length).join('|') !== route.join('|')) return null;
  const rest = texts.slice(route.length).join('|');
  let check: 'one' | 'two';
  if (rest === one) check = 'one';
  else if (rest === two.join('|')) check = 'two';
  else return null;
  const input: PairsInput = { id, shape: 'pairs', n, dot: { one: 'point', many: 'points' }, line: { one: noun[0], many: noun[1] }, check, grow };
  return { input, start: { beat: given.beat + 1, op: 0 }, agrees: (s) => s.answer === n && s.pairs?.pairs === lines };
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
