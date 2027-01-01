/**
 * The ratio table's lesson adapter: reads a question's "Explain it to me" lesson (written and
 * checked offline, src/data/teach/scripts.json), finds a shape a recipe can teach from the
 * lesson's own maths lines, builds the scene (build.ts) and splices it into the lesson
 * (src/lib/living/lessonParts.ts), as the bar board does.
 *
 * A Living lesson is returned only when every one of these holds:
 *   - the lesson's lines match a shape exactly, and every value the scene works out agrees
 *     with the line the lesson wrote;
 *   - the lesson does not write its answer before the working the scene replaces;
 *   - the scene's ringed value is the keyed answer, or the lesson itself writes that value and
 *     its own (offline-checked) ending takes it to the keyed answer;
 *   - the scene passes every truth rule (ratioProblems).
 * Otherwise null, and the ordinary lesson plays. Anything not proportional (a fixed charge,
 * overtime, pay "up to 40 hours") is refused before any reading.
 *
 * The board is tried after the bar board, so it only ever sees questions the bar board left.
 * Nothing here grades, scores or saves, and nothing calls a model. Client-safe.
 */

import * as R from '../build/rational';
import type { Q } from '../build/rational';
import type { TeachBeat } from '@/lib/teach/types';
import { answeredAt, assembleLesson, close, keyedIs, numbersIn, type LivingLesson } from '../lessonParts';
import { ledgerValue, numbersOf } from '../bar/arith';
import { buildBridge, buildInverse, buildThree, buildUnitary, type ChipSpec, type RowSpec, type UnitaryParams } from './build';
import { ratioProblems } from './checks';
import { G4_VARIATION_READERS } from './fromLessonG4';
import { num } from './format';
import { labelLines, mathsLines, mentions, nounAfter, nounsAfter, numberWord, q, questionText, re, startFor, storyText, givensBefore, N, type Line } from './read';
import type { RatioScene } from './types';

/**
 * Owner decision reversed by the lead on 29 Dec 2026 (DECISIONS.md): total-cost and change
 * questions in gr5_percentage are taught on the ratio table ("price of one, price of many").
 * Set to false to give them back to their own table lessons.
 */
export const SERVE_TOTAL_COST = true;

const VARIATION = 'gr5_variation';
const PERCENTAGE = 'gr5_percentage';

export function ratioNodesWith(opts: { serveTotalCost: boolean }): ReadonlySet<string> {
  return new Set(opts.serveTotalCost ? [VARIATION, PERCENTAGE] : [VARIATION]);
}

/** Chapters the ratio table serves. */
export const RATIO_NODES: ReadonlySet<string> = ratioNodesWith({ serveTotalCost: SERVE_TOTAL_COST });

// ── Reading helpers ──────────────────────────────────────────────────────────

interface Ctx {
  beats: TeachBeat[];
  lines: Line[];
  labels: Line[];
  id: string;
  keyed: string;
  /** The question as the lesson tells it (beat 0 and its given lines). */
  question: string;
}

type Trio = [Q, Q, Q];

function mult(text: string): Trio | null {
  const m = re(`${N} × ${N} = ${N}`).exec(text);
  if (!m) return null;
  const t: Trio = [q(m[1]), q(m[2]), q(m[3])];
  return R.eq(R.mul(t[0], t[1]), t[2]) ? t : null;
}

function divi(text: string): Trio | null {
  const m = re(`${N} ÷ ${N} = ${N}`).exec(text);
  if (!m) return null;
  const t: Trio = [q(m[1]), q(m[2]), q(m[3])];
  return !R.isZero(t[1]) && R.eq(R.div(t[0], t[1]), t[2]) ? t : null;
}

function plus(text: string): Trio | null {
  const m = re(`${N} \\+ ${N} = ${N}`).exec(text);
  if (!m) return null;
  const t: Trio = [q(m[1]), q(m[2]), q(m[3])];
  return R.eq(R.add(t[0], t[1]), t[2]) ? t : null;
}

function minus(text: string): Trio | null {
  const m = re(`${N} − ${N} = ${N}`).exec(text);
  if (!m) return null;
  const t: Trio = [q(m[1]), q(m[2]), q(m[3])];
  return R.eq(R.sub(t[0], t[1]), t[2]) ? t : null;
}

/** A true sum the lesson writes on the way (a partial product, a check that multiplies back). */
const isTrue = (l: Line) => ledgerValue(l.text) !== null;

const t = (v: Q) => num(v) as string;

/** Is this value in the text: as digits, or as a number word ("five", "a dozen" is not 1)? */
function told(text: string, v: Q): boolean {
  const s = num(v);
  if (s === null) return false;
  if (mentions(text, s)) return true;
  if (v.d !== 1) return false;
  const words = text.toLowerCase().match(/[a-z]+/g) ?? [];
  return words.some((w) => w !== 'a' && w !== 'an' && numberWord(w) === v.n);
}

/** Every noun after a number in the text (each place it appears), first that names a row wins. */
function rowAfter(text: string, v: Q, opts: { share?: boolean; noGroup?: boolean } = {}): RowSpec | null {
  const s = num(v);
  if (s === null) return null;
  let rest = text;
  for (let guard = 0; guard < 8 && rest.length > 0; guard++) {
    const found = nounAfter(rest, s);
    if (!found) return null;
    const row = rowFor(found.noun, opts.noGroup ? undefined : found.group, opts);
    if (row) return row;
    const at = rest.search(new RegExp(`(^|[^\\d.,])${s.replace('.', '\\.')}(?![\\d]|\\.\\d)`));
    if (at < 0) return null;
    rest = rest.slice(at + s.length + 1);
  }
  return null;
}

/** Does the text tell this number with this row's noun somewhere ("18 pencils", not only "₹18")? */
function namesRow(text: string, v: Q, row: RowSpec): boolean {
  const s = num(v);
  return s !== null && nounsAfter(text, s).some((x) => rowFor(x.noun, x.group)?.name === row.name);
}

const UNIT_ROWS: Record<string, RowSpec> = {
  rupees: { name: 'rupees', money: true, count: false, said: 'rupees', saidOne: 'rupee' },
  g: { name: 'grams', count: false, said: 'grams', saidOne: 'gram' },
  kg: { name: 'kg', count: false, said: 'kilograms', saidOne: 'kilogram' },
  km: { name: 'km', count: false, said: 'kilometres', saidOne: 'kilometre' },
  litres: { name: 'litres', count: false, said: 'litres', saidOne: 'litre' },
  ml: { name: 'ml', count: false, said: 'millilitres', saidOne: 'millilitre' },
  seconds: { name: 'seconds', count: false, said: 'seconds', saidOne: 'second' },
  minutes: { name: 'minutes', count: false, said: 'minutes', saidOne: 'minute' },
  hours: { name: 'hours', count: false, said: 'hours', saidOne: 'hour' },
  days: { name: 'days', count: false, said: 'days', saidOne: 'day' },
  dozen: { name: 'dozen', count: true, said: 'dozen', saidOne: 'dozen' },
};

const UNIT_ALIASES: Record<string, string> = {
  rupee: 'rupees', rupees: 'rupees', rs: 'rupees', g: 'g', gm: 'g', gms: 'g', gram: 'g', grams: 'g', kg: 'kg', kilogram: 'kg', kilograms: 'kg',
  km: 'km', kilometre: 'km', kilometres: 'km', litre: 'litres', litres: 'litres', l: 'litres', ml: 'ml', millilitres: 'ml',
  second: 'seconds', seconds: 'seconds', minute: 'minutes', minutes: 'minutes', hour: 'hours', hours: 'hours', hrs: 'hours',
  day: 'days', days: 'days',
};

const IRREGULAR: Record<string, string> = { men: 'man', women: 'woman', people: 'person', persons: 'person', children: 'child' };
const NOT_NOUNS = new Set(['do', 'of', 'the', 'and', 'in', 'for', 'more', 'are', 'is', 'times', 'parts', 'part', 'each', 'at', 'to', 'lots', 'groups', 'this', 'that', 'than', 'gives', 'makes']);

/** A row for a noun the lesson uses: units by their short names, things by their own word. */
export function rowFor(noun: string, group?: string, opts: { share?: boolean } = {}): RowSpec | null {
  const w = noun.toLowerCase();
  if (group === 'dozen') return UNIT_ROWS.dozen;
  if (group) return null;
  const unit = UNIT_ALIASES[w];
  if (unit) return UNIT_ROWS[unit];
  if (NOT_NOUNS.has(w) || w.length > 10 || w.length < 3) return null;
  if (opts.share && /^(boys|girls)$/.test(w)) return { name: 'children', count: true, said: 'children', saidOne: 'child' };
  const one = IRREGULAR[w]
    ?? (/ies$/.test(w) ? w.replace(/ies$/, 'y') : /(oes|ches|shes|xes|sses)$/.test(w) ? w.replace(/es$/, '') : /s$/.test(w) ? w.slice(0, -1) : null);
  if (!one) return null;
  return { name: w, count: true, said: w, saidOne: one };
}

/** The lesson's verb or joining word in a line that tells a pair ("12 buckets hold 108 litres"). */
function wording(text: string): { verb: [string, string] | null; prep: string } {
  if (/\bcosts?\b/i.test(text)) return { verb: ['cost', 'costs'], prep: 'for' };
  if (/\bholds?\b/i.test(text)) return { verb: ['hold', 'holds'], prep: 'for' };
  const m = /\b(on|in|for)\b/i.exec(text);
  return { verb: null, prep: m ? m[1].toLowerCase() : 'for' };
}

/** The lesson's line that tells the know column, else the question. */
function pairLine(ctx: Ctx, a: Q, b: Q): string {
  const both = ctx.labels.find((l) => told(l.text, a) && told(l.text, b));
  return both ? both.text : ctx.question;
}

/** Numbers the question gives, the story before the scene gives, and a half when the question says so. */
function givensFor(ctx: Ctx, start: { beat: number; op: number }): number[] {
  const g = new Set<number>([...givensBefore(ctx.beats, start), ...numbersOf(ctx.question)]);
  const words = ctx.question.toLowerCase().match(/[a-z]+/g) ?? [];
  for (const w of words) {
    const v = numberWord(w);
    if (v !== null && w !== 'a' && w !== 'an') g.add(v);
  }
  if (/\bhalf\b/i.test(ctx.question)) g.add(0.5);
  return Array.from(g);
}

/** The first line of a run of true partial sums just before line i, in the same beat. */
function runStart(lines: Line[], i: number): number {
  let k = i;
  while (k > 0 && lines[k - 1].beat === lines[i].beat && isTrue(lines[k - 1])) k--;
  return k;
}

// ── Unit chips ───────────────────────────────────────────────────────────────

interface Chip {
  spec: ChipSpec;
  value: Q;
  /** The lesson's own line for it (3 × 12 = 36), where the scene starts. */
  line?: number;
  /** The noun the lesson gives the converted amount ("1 dozen = 12 pencils" → pencils). */
  noun?: RowSpec;
}

/** How many of the big unit the question names: "three dozen", "a dozen", "1 gross". */
function oldOf(question: string, word: string): Q | null {
  const m = new RegExp(`\\b(\\d+|a|an|one|two|three|four|five|six|seven|eight|nine|ten|twelve)\\s+${word}s?\\b`, 'i').exec(question);
  if (!m) return null;
  const v = numberWord(m[1]);
  return v === null ? null : R.q(v);
}

/** A unit fact the lesson uses before line i to make `value` (a dozen pencils, a gross of balls, a minute of toys). */
function chipFor(ctx: Ctx, i: number, value: Q): Chip | null {
  const qn = ctx.question;
  const kinds: Array<{ word: string; facts: ChipSpec['facts']; factor: number; small?: RegExp }> = [
    { word: 'dozen', facts: ['dozen'], factor: 12 },
    { word: 'gross', facts: ['gross'], factor: 144 },
    { word: 'decalitre', facts: ['decalitre', 'litre'], factor: 10000, small: /\bml\b|millilitre/i },
    { word: 'minute', facts: ['minute'], factor: 60, small: /\bseconds?\b/i },
    { word: 'hour', facts: ['hour'], factor: 60, small: /\bminutes?\b/i },
  ];
  for (const k of kinds) {
    if (!new RegExp(`\\b${k.word}s?\\b`, 'i').test(qn)) continue;
    if (k.small && !k.small.test(qn)) continue;
    const old = oldOf(qn, k.word);
    if (!old || !R.eq(R.mul(old, R.q(k.factor)), value)) continue;
    // The lesson shows it: a line "x × f = value" before i, or a label "1 dozen = 12 …".
    let line: number | undefined;
    for (let j = 0; j < i; j++) {
      const m = mult(ctx.lines[j].text);
      if (m && R.eq(m[2], value)) line = j;
    }
    const label = ctx.labels.find((l) => new RegExp(`^1 ${k.word} = ${t(R.q(k.facts.length > 1 ? 10 : k.factor))}\\b`, 'i').test(l.text)
      && (l.beat < ctx.lines[i].beat || (l.beat === ctx.lines[i].beat && l.op < ctx.lines[i].op)));
    if (line === undefined && !label) continue;
    const caption = `${t(old)} ${k.word}`;
    const spec: ChipSpec = { facts: k.facts, row: 'top', old, caption };
    if (line !== undefined) spec.note = ctx.lines[line].text.split('=')[0].trim();
    // The noun for the converted amount, from the label ("1 gross = 144 notebooks").
    let noun: RowSpec | undefined;
    if (label) {
      const m = /=\s*\d+\s+([A-Za-z]+)/.exec(label.text);
      const r = m ? rowFor(m[1]) : null;
      if (r) noun = r;
    }
    return { spec, value, line, noun };
  }
  return null;
}

// ── Matches ──────────────────────────────────────────────────────────────────

interface Match {
  name: string;
  scene: RatioScene | null;
  /** The maths line the scene starts from. */
  from: Line;
  /** The line where the lesson writes what the scene rings (for a hand-back). */
  reached: Line;
  value: Q;
}

type Reader = (ctx: Ctx) => Match[];

const NOT_PROPORTIONAL = /\bfixed\b|overtime|\bup to \d+|\bfirst \d+|\bplus\b/i;

/** One, then many; how many ones fit; part of one. */
const unitary: Reader = (ctx) => {
  const out: Match[] = [];
  if (NOT_PROPORTIONAL.test(ctx.question)) return out;
  const { lines } = ctx;
  lines.forEach((core, i) => {
    const d = divi(core.text);
    if (!d) return;
    const [A, B, U] = d;
    if (/\blots\b|groups? of/i.test(ctx.beats[core.beat].say)) return;
    let chip: Chip | null = null;
    const bTold = told(ctx.question, B);
    const aTold = told(ctx.question, A);
    if (!bTold) {
      chip = chipFor(ctx, i, B);
      if (!chip) return;
    }
    if (!aTold) {
      if (chip) return;
      chip = chipFor(ctx, i, A);
      if (!chip) return;
      chip.spec.row = 'bottom';
    }
    // What comes next, skipping the lesson's partial sums.
    let found: { kind: 'many' | 'fit' | 'half'; k: Q; V: Q; at: number; split?: [number, number] } | null = null;
    const products: Array<{ a: Q; p: Q }> = [];
    for (let j = i + 1; j < Math.min(lines.length, i + 8) && !found; j++) {
      const l = lines[j].text;
      const m = mult(l);
      if (m) {
        const k = R.eq(m[1], U) ? m[0] : R.eq(m[0], U) ? m[1] : null;
        if (k && !R.eq(m[2], A) && told(ctx.question, k)) { found = { kind: 'many', k, V: m[2], at: j }; break; }
        if (k) products.push({ a: k, p: m[2] });
        continue;
      }
      const dv = divi(l);
      if (dv && R.eq(dv[1], U) && told(ctx.question, dv[0])) { found = { kind: 'fit', k: dv[2], V: dv[0], at: j }; break; }
      if (dv && R.eq(dv[0], U) && R.eq(dv[1], R.q(2)) && /\bhalf\b/i.test(ctx.question)) { found = { kind: 'half', k: R.q(1, 2), V: dv[2], at: j }; break; }
      const pl = plus(l);
      if (pl && products.length >= 2) {
        const [x, y] = products.slice(-2);
        const k = R.add(x.a, y.a);
        if (R.eq(x.p, pl[0]) && R.eq(y.p, pl[1]) && told(ctx.question, k) && x.a.d === 1 && y.a.d === 1) {
          found = { kind: 'many', k, V: pl[2], at: j, split: [x.a.n, y.a.n] };
          break;
        }
      }
      if (!isTrue(lines[j])) break;
    }
    if (!found) return;
    // Rows: the noun after B (the top row), the noun after A (the bottom row).
    const said = storyText(ctx.beats, found.at < lines.length ? lines[found.at].beat + 1 : ctx.beats.length);
    let top = chip?.spec.row === 'top' ? chip.noun ?? rowAfter(ctx.question, chip.spec.old, { noGroup: true }) : rowAfter(ctx.question, B);
    let bottom = chip?.spec.row === 'bottom' ? rowAfter(ctx.question, found.kind === 'fit' ? found.V : A) : rowAfter(ctx.question, A);
    if (!top) top = rowAfter(said, B);
    if (!bottom) bottom = rowAfter(said, A);
    if (!top || !bottom || top.name === bottom.name) return;
    // A chip turns big units into their small ones: the row counts the small ones.
    if (chip?.spec.row === 'top' && top === UNIT_ROWS.dozen) return;
    // The number we scale to belongs to the right row ("18 pencils", not 56 workers on an hours row).
    if (found.kind === 'many' && !namesRow(ctx.question, found.k, top)) return;
    if (found.kind === 'fit' && !namesRow(ctx.question, found.V, bottom)) return;
    // The bottom row measures (2.5 toys a second, as the lesson says it); the top row counts.
    if (U.d !== 1) bottom = { ...bottom, count: false };
    const w = wording(pairLine(ctx, A, B));
    const fromIdx = chip?.line !== undefined ? chip.line : runStart(lines, i);
    const start = startFor(ctx.beats, lines, lines[fromIdx]);
    const p: UnitaryParams = {
      id: ctx.id,
      givens: givensFor(ctx, start),
      flavour: 'unit',
      top,
      bottom,
      verb: w.verb,
      prep: w.prep,
      heads: { know: 'we know', one: `1 ${top.saidOne}`, want: found.kind === 'half' ? `½ ${top.saidOne}` : 'we want' },
      know: { top: B, bottom: A, chip: chip?.spec },
      one: U,
      want: found.kind === 'fit'
        ? { top: found.k, bottom: found.V }
        : { top: found.k, bottom: found.V, split: found.split, half: found.kind === 'half' },
      find: found.kind === 'fit' ? 'top' : 'bottom',
    };
    out.push({ name: `unitary (${found.kind})`, scene: buildUnitary(p), from: lines[fromIdx], reached: lines[found.at], value: found.kind === 'fit' ? found.k : found.V });
  });
  return out;
};

interface RatioTold {
  names: string[];
  parts: number[];
  /** The lesson's own words for it: "Red : Yellow = 3 : 5". */
  text: string;
}

/** Ratios the question tells: "Red : Yellow = 3 : 5", "4 girls for every 7 boys". */
function ratiosIn(ctx: Ctx): RatioTold[] {
  const out: RatioTold[] = [];
  const re2 = /([A-Za-z]+(?: [A-Za-z]+)?)\s*:\s*([A-Za-z]+(?: [A-Za-z]+)?)(?:\s*:\s*([A-Za-z]+(?: [A-Za-z]+)?))?\s*=\s*(\d+)\s*:\s*(\d+)(?:\s*:\s*(\d+))?/g;
  const seen = new Set<string>();
  for (const l of ctx.labels.filter((x) => x.beat === 0)) {
    for (const part of l.text.split(/[.,;]\s+(?=[A-Z])/)) {
      re2.lastIndex = 0;
      let m: RegExpExecArray | null;
      while ((m = re2.exec(part)) !== null) {
        const names = [m[1], m[2], m[3]].filter((x): x is string => !!x);
        const parts = [m[4], m[5], m[6]].filter((x): x is string => !!x).map(Number);
        if (names.length !== parts.length) continue;
        const text = m[0].trim();
        if (seen.has(text)) continue;
        seen.add(text);
        out.push({ names, parts, text });
      }
    }
  }
  const every = /(\d+)\s+([a-z]+)\s+for every\s+(\d+)\s+([a-z]+)/i.exec(ctx.question);
  if (every) out.push({ names: [every[2], every[4]], parts: [Number(every[1]), Number(every[3])], text: `${every[2]} : ${every[4]} = ${every[1]} : ${every[3]}` });
  return out;
}

function shortName(s: string): string | null {
  const w = s.trim();
  if (w.length < 2 || w.length > 10) return null;
  return w.charAt(0).toUpperCase() + w.slice(1).toLowerCase();
}

const PARTS: RowSpec = { name: 'parts', count: true, said: 'parts', saidOne: 'part' };

/** A ratio and one share's amount: find another share. */
const knownShare: Reader = (ctx) => {
  const out: Match[] = [];
  if (NOT_PROPORTIONAL.test(ctx.question)) return out;
  const ratios = ratiosIn(ctx).filter((r) => r.parts.length === 2);
  if (ratios.length !== 1) return out;
  const [ra] = ratios;
  const { lines } = ctx;
  lines.forEach((core, i) => {
    const d = divi(core.text);
    if (!d) return;
    const [X, P, U] = d;
    if (P.d !== 1 || !told(ctx.question, X)) return;
    let note: { text: string; whole: number; part: number } | null = null;
    let knowName: string | null = null;
    if (ra.parts.includes(P.n) && ra.parts[0] !== ra.parts[1]) {
      knowName = ra.names[ra.parts.indexOf(P.n)];
    } else if (i > 0) {
      const mn = minus(lines[i - 1].text);
      if (mn && R.eq(mn[2], P) && mn[0].d === 1 && mn[1].d === 1 && ra.parts.includes(mn[0].n) && ra.parts.includes(mn[1].n) && mn[0].n !== mn[1].n) {
        note = { text: lines[i - 1].text.split('=')[0].trim(), whole: mn[0].n, part: mn[1].n };
        knowName = 'the rest';
      }
    }
    if (!knowName) return;
    let hit: { k: number; V: Q; at: number } | null = null;
    for (let j = i + 1; j < Math.min(lines.length, i + 5); j++) {
      const m = mult(lines[j].text);
      if (m) {
        const k = R.eq(m[1], U) ? m[0] : R.eq(m[0], U) ? m[1] : null;
        if (k && k.d === 1 && ra.parts.includes(k.n) && (note ? k.n === note.part : k.n !== P.n)) { hit = { k: k.n, V: m[2], at: j }; break; }
      }
      if (!isTrue(lines[j])) break;
    }
    if (!hit) return;
    const bottom = rowAfter(ctx.question, X, { share: true }) ?? rowAfter(storyText(ctx.beats, lines[hit.at].beat + 1), X, { share: true });
    if (!bottom) return;
    const wantName = ra.names[ra.parts.indexOf(hit.k)];
    const kh = note ? 'the rest' : shortName(knowName);
    const wh = shortName(wantName);
    if (!kh || !wh) return;
    const fromIdx = note ? i - 1 : runStart(lines, i);
    const start = startFor(ctx.beats, lines, lines[fromIdx]);
    const p: UnitaryParams = {
      id: ctx.id,
      givens: givensFor(ctx, start),
      flavour: 'share',
      top: PARTS,
      bottom,
      verb: null,
      heads: { know: kh, one: '1 part', want: wh },
      know: note
        ? { top: P, bottom: X, topNote: note.text, topNoteSay: `${note.whole} − ${note.part} is ${t(P)}, so the rest are ${t(P)} parts.` }
        : { top: P, bottom: X },
      one: U,
      want: { top: R.q(hit.k), bottom: hit.V },
      find: 'bottom',
      names: { know: note ? 'the rest' : kh, want: wh },
    };
    out.push({ name: 'known share', scene: buildUnitary(p), from: lines[fromIdx], reached: lines[hit.at], value: hit.V });
  });
  return out;
};

/** Sharing a total three ways. */
const threeWays: Reader = (ctx) => {
  const out: Match[] = [];
  const ra = ratiosIn(ctx).find((r) => r.parts.length === 3);
  if (!ra) return out;
  const [a, b, c] = ra.parts;
  const { lines } = ctx;
  lines.forEach((l, i) => {
    if (!re(`${a} \\+ ${b} \\+ ${c} = ${a + b + c}`).test(l.text)) return;
    const d = lines[i + 1] && divi(lines[i + 1].text);
    if (!d || !R.eq(d[1], R.q(a + b + c)) || !told(ctx.question, d[0])) return;
    const [T, S, U] = d;
    const got: Array<{ k: number; V: Q; at: number }> = [];
    for (let j = i + 2; j < lines.length && got.length < 2; j++) {
      const m = mult(lines[j].text);
      if (!m || !R.eq(m[1], U) || m[0].d !== 1 || !ra.parts.includes(m[0].n)) break;
      if (ra.parts.filter((x) => x === m[0].n).length !== 1) return;
      got.push({ k: m[0].n, V: m[2], at: j });
    }
    if (got.length === 0) return;
    const bottom = rowAfter(ctx.question, T);
    if (!bottom) return;
    const names = got.map((g) => shortName(ra.names[ra.parts.indexOf(g.k)]));
    if (names.some((x) => !x)) return;
    const start = startFor(ctx.beats, lines, l);
    const last = got[got.length - 1];
    const p: UnitaryParams = {
      id: ctx.id,
      givens: givensFor(ctx, start),
      flavour: 'share',
      knowRole: 'all',
      top: PARTS,
      bottom,
      verb: null,
      heads: { know: 'All', one: '1 part', want: names[0] as string, want2: names[1] ?? undefined },
      know: { top: S, bottom: T, topNote: `${a} + ${b} + ${c}`, topNoteSay: `${a} + ${b} + ${c} is ${a + b + c} parts in all.` },
      one: U,
      want: { top: R.q(got[0].k), bottom: got[0].V },
      want2: got[1] ? { top: R.q(got[1].k), bottom: got[1].V } : undefined,
      find: 'bottom',
      names: { know: 'All', want: names[0] as string, want2: names[1] ?? undefined },
    };
    out.push({ name: 'three ways', scene: buildUnitary(p), from: l, reached: lines[last.at], value: last.V });
  });
  return out;
};

/** Two ratios joined by one person. */
const bridge: Reader = (ctx) => {
  const out: Match[] = [];
  const ratios = ratiosIn(ctx).filter((r) => r.parts.length === 2);
  if (ratios.length !== 2) return out;
  const { lines } = ctx;
  for (let i = 0; i + 3 < lines.length; i++) {
    const m1 = divi(lines[i].text);
    const m2 = mult(lines[i + 1].text);
    const m3 = divi(lines[i + 2].text);
    const m4 = mult(lines[i + 3].text);
    if (!m1 || !m2 || !m3 || !m4) continue;
    const [X, p1, U1] = m1;
    const [k1, u1, Y] = m2;
    const [Y2, p2, U2] = m3;
    const [k2, u2, Z] = m4;
    if (!R.eq(u1, U1) || !R.eq(Y2, Y) || !R.eq(u2, U2) || !told(ctx.question, X)) continue;
    if ([p1, k1, p2, k2].some((v) => v.d !== 1)) continue;
    // Which ratio holds the known person, and who is the bridge.
    const r1 = ratios.find((r) => r.parts.includes(p1.n) && r.parts.includes(k1.n) && p1.n !== k1.n);
    const r2 = ratios.find((r) => r !== r1 && r.parts.includes(p2.n) && r.parts.includes(k2.n) && p2.n !== k2.n);
    if (!r1 || !r2) continue;
    const known = r1.names[r1.parts.indexOf(p1.n)];
    const via = r1.names[r1.parts.indexOf(k1.n)];
    const via2 = r2.names[r2.parts.indexOf(p2.n)];
    const want = r2.names[r2.parts.indexOf(k2.n)];
    if (via.toLowerCase() !== via2.toLowerCase()) continue;
    const thing = rowAfter(ctx.question, X);
    const kn = shortName(known);
    const vn = shortName(via);
    const wn = shortName(want);
    if (!thing || !kn || !vn || !wn) continue;
    const start = startFor(ctx.beats, lines, lines[i]);
    out.push({
      name: 'bridge',
      scene: buildBridge({
        id: ctx.id, givens: givensFor(ctx, start), thing,
        first: { known: kn, bridge: vn, knownParts: p1.n, bridgeParts: k1.n, amount: X },
        second: { bridge: vn, want: wn, bridgeParts: p2.n, wantParts: k2.n },
        titles: [r1.text, r2.text],
      }),
      from: lines[i],
      reached: lines[i + 3],
      value: Z,
    });
  }
  return out;
};

const WORKERS = /^(men|workers|boys|girls|students|people|persons|labourers)$/i;
const TIMES = /^(days|hours)$/i;

/** Workers and time: the product never changes. */
const inverse: Reader = (ctx) => {
  const out: Match[] = [];
  const qn = ctx.question;
  if (!/\b(men|workers?|boys|students|people|labourers)\b/i.test(qn) || !/\b(days?|hours?)\b/i.test(qn)) return out;
  if (!/same|complete|finish|paint|rice|food|last|work|build|job/i.test(qn)) return out;
  const { lines } = ctx;
  for (let i = 0; i < lines.length; i++) {
    const m = mult(lines[i].text);
    if (!m) continue;
    const before = storyText(ctx.beats, lines[i].beat) + ' \n ' + qn;
    const pickNoun = (text: string, v: Q) => nounsAfter(text, t(v)).map((x) => x.noun).find((x) => WORKERS.test(x) || TIMES.test(x)) ?? '';
    const nouns = [m[0], m[1]].map((v) => pickNoun(before, v));
    const wi = nouns.findIndex((x) => WORKERS.test(x));
    const ti = nouns.findIndex((x) => TIMES.test(x));
    if (wi < 0 || ti < 0 || wi === ti) continue;
    const x = m[wi];
    const y = m[ti];
    const P = m[2];
    // At most one cell note (a ± b = c, both numbers in the question), then P ÷ c = d.
    let note: { text: string; value: Q } | null = null;
    let hit: { c: Q; d: Q; at: number } | null = null;
    for (let j = i + 1; j < Math.min(lines.length, i + 5); j++) {
      const l = lines[j].text;
      const dv = divi(l);
      if (dv) {
        if (R.eq(dv[0], P)) hit = { c: dv[1], d: dv[2], at: j };
        break;
      }
      const pm = plus(l) ?? minus(l);
      if (pm && !note && told(qn, pm[0]) && told(qn, pm[1])) { note = { text: l.split('=')[0].trim(), value: pm[2] }; continue; }
      if (!isTrue(lines[j])) break;
    }
    if (!hit) continue;
    if (note && !R.eq(note.value, hit.c)) note = null;
    const story = storyText(ctx.beats, lines[hit.at].beat) + ' \n ' + qn + ' \n ' + ctx.beats.slice(0, lines[hit.at].beat).map((b) => b.say).join(' ');
    const cNoun = pickNoun(story, hit.c);
    const find: 'time' | 'workers' | null = WORKERS.test(cNoun) ? 'time' : TIMES.test(cNoun) ? 'workers' : null;
    if (!find) continue;
    if (!note && !told(storyText(ctx.beats, lines[hit.at].beat) + ' \n ' + qn, hit.c)) continue;
    const workers = rowFor(nouns[wi]);
    const time = rowFor(nouns[ti]);
    if (!workers || !time) continue;
    // The scene starts at the product (after its partial sums).
    const fromIdx = runStart(lines, i);
    const start = startFor(ctx.beats, lines, lines[fromIdx]);
    const scene = buildInverse({
      id: ctx.id,
      givens: givensFor(ctx, start),
      workers: { ...workers, count: true },
      time: { ...time, count: false },
      know: { workers: x, time: y },
      want: find === 'time' ? { workers: hit.c, time: hit.d } : { workers: hit.d, time: hit.c },
      find,
      cellNote: note ? { text: note.text, say: `${note.text} is ${t(hit.c)} ${find === 'time' ? workers.said : time.said}.` } : undefined,
      oneHead: `1 ${workers.saidOne} alone`,
      food: /rice|food|\blast\b/i.test(qn),
    });
    out.push({ name: 'inverse', scene, from: lines[fromIdx], reached: lines[hit.at], value: hit.d });
  }
  return out;
};

/** Two things change, one at a time. */
const twoChanges: Reader = (ctx) => {
  const out: Match[] = [];
  const qn = ctx.question;
  const { lines } = ctx;
  // People, a day, a week: "5 people eat 1 kg of rice in a day … 20 people in a week".
  const a = /(\d+|five|six|four|three|two|ten)\s+(people|persons)\s+eat\s+(\d+)\s*kg[^.|\n]*\bin a day\b/i.exec(qn);
  const a2 = /(\d+)\s+(people|persons)\s+in a week/i.exec(qn);
  if (a && a2) {
    const n1 = numberWord(a[1]);
    const kg = Number(a[3]);
    const n2 = Number(a2[1]);
    for (let i = 0; n1 !== null && i < lines.length; i++) {
      const d = divi(lines[i].text);
      if (!d || !R.eq(d[0], R.q(n2)) || !R.eq(d[1], R.q(n1))) continue;
      const f = d[2];
      const daily = R.mul(f, R.q(kg));
      let at = -1;
      for (let j = i + 1; j < Math.min(lines.length, i + 4); j++) {
        const m = mult(lines[j].text);
        if (m && R.eq(m[2], R.mul(daily, R.q(7))) && (R.eq(m[1], R.q(7)) || R.eq(m[0], R.q(7)))) { at = j; break; }
        if (!isTrue(lines[j])) break;
      }
      if (at < 0) continue;
      const start = startFor(ctx.beats, lines, lines[i]);
      const scene = buildThree({
        id: ctx.id,
        givens: givensFor(ctx, start),
        rows: [
          { name: 'people', count: true, said: 'people', saidOne: 'person' },
          { name: 'days', count: true, said: 'days', saidOne: 'day' },
          { name: 'kg rice', count: false, said: 'kilograms', saidOne: 'kilogram' },
        ],
        know: [R.q(n1), R.ONE, R.q(kg)],
        heads: ['we know', `${n2} people`, 'a week'],
        steps: [
          { row: 0, op: '×', factor: f, note: { text: `${n2} ÷ ${n1}`, into: 'factor' }, say: `People first, and keep it to one day. ${n2} ÷ ${n1} is ${t(f)}, so there are ${t(f)} times as many people: they eat ${t(f)} times as much.` },
          { row: 1, op: '×', factor: R.q(7), note: { text: `${t(daily)} × 7`, into: 'answer' }, chip: 'week', say: `Now the days. A week is 7 days, so they eat 7 times as much: ${t(daily)} × 7 is ${t(R.mul(daily, R.q(7)))} kilograms.` },
        ],
        showSay: `${cap(String(n1))} people eat ${kg} kilogram${kg === 1 ? '' : 's'} of rice in a day. Two things change: the people and the days. One at a time.`,
        ringSay: `So ${n2} people eat ${t(R.mul(daily, R.q(7)))} kilograms of rice in a week.`,
        rateSaid: 'rice for 1 person for 1 day',
        rateSaidKnown: `rice for ${n1} people for 1 day`,
        ask: { step: 1, prompt: `What do we do with the ${t(daily)} kilograms for a week?`, choices: [`${t(daily)} × 7`, `${t(daily)} × 5`], ifNot: 'A week is 7 days, weekends too, so we multiply by 7.' },
      });
      out.push({ name: 'two changes (people, days)', scene, from: lines[i], reached: lines[at], value: R.mul(daily, R.q(7)) });
    }
  }
  // One worker, a day of hours, many workers: "1 worker: 36 toys in 9 hours … 56 workers: ? toys in 1 hour".
  const b = /1 worker:\s*(\d+)\s+([a-z]+)\s+in\s+(\d+)\s+hours/i.exec(qn);
  const b2 = /(\d+)\s+workers:\s*\?\s*[a-z]+\s+in\s+1\s+hour/i.exec(qn);
  if (b && b2) {
    const T = R.q(Number(b[1]));
    const H = R.q(Number(b[3]));
    const W = R.q(Number(b2[1]));
    const thing = rowFor(b[2]);
    for (let i = 0; thing && i < lines.length; i++) {
      const d = divi(lines[i].text);
      if (!d || !R.eq(d[0], T) || !R.eq(d[1], H)) continue;
      const r = d[2];
      const V = R.mul(W, r);
      let at = -1;
      for (let j = i + 1; j < Math.min(lines.length, i + 6); j++) {
        const m = mult(lines[j].text);
        if (m && R.eq(m[2], V) && ((R.eq(m[0], W) && R.eq(m[1], r)) || (R.eq(m[1], W) && R.eq(m[0], r)))) { at = j; break; }
        if (!isTrue(lines[j])) break;
      }
      if (at < 0) continue;
      const start = startFor(ctx.beats, lines, lines[i]);
      const scene = buildThree({
        id: ctx.id,
        givens: givensFor(ctx, start),
        rows: [
          { name: 'workers', count: true, said: 'workers', saidOne: 'worker' },
          { name: 'hours', count: true, said: 'hours', saidOne: 'hour' },
          { ...thing },
        ],
        know: [R.ONE, H, T],
        heads: ['we know', '1 hour', 'all workers'],
        steps: [
          { row: 1, op: '÷', factor: H, note: { text: `${t(T)} ÷ ${t(H)}`, into: 'answer' }, say: `Shrink it to one hour first. ${t(T)} ÷ ${t(H)} is ${t(r)}: one worker makes ${t(r)} ${thing.said} an hour.` },
          { row: 0, op: '×', factor: W, note: { text: `${t(W)} × ${t(r)}`, into: 'answer' }, say: `Now all ${t(W)} workers, still one hour. ${t(W)} × ${t(r)} is ${t(V)}.` },
        ],
        showSay: `One worker makes ${t(T)} ${thing.said} in ${t(H)} hours. Two things change: the hours and the workers. One at a time.`,
        ringSay: `So the factory makes ${t(V)} ${thing.said} every hour.`,
        rateSaid: `${thing.said} for 1 worker in 1 hour`,
        rateSaidKnown: `${thing.said} for 1 worker in ${t(H)} hours`,
        ask: { step: 1, prompt: `Which sum gives the ${thing.said} for all ${t(W)} workers in one hour?`, choices: [`${t(W)} × ${t(r)}`, `${t(W)} × ${t(T)}`], ifNot: `In one hour each worker makes ${t(r)}, not ${t(T)}. The ${t(T)} took ${t(H)} hours.` },
      });
      out.push({ name: 'two changes (hours, workers)', scene, from: lines[i], reached: lines[at], value: V });
    }
  }
  return out;
};

function cap(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/** Price of one given: total cost (and change, handed back). */
const oneToMany: Reader = (ctx) => {
  const out: Match[] = [];
  const m = /(\d+)\s+([a-z]+)\s+at\s+(?:Rs\.?\s*|₹)(\d+(?:\.\d+)?)\s+each/i.exec(ctx.question);
  if (!m) return out;
  const n = R.q(Number(m[1]));
  const price = q(m[3]);
  const thing = rowFor(m[2]);
  if (!thing || n.d !== 1) return out;
  const T = R.mul(n, price);
  const { lines } = ctx;
  if (lines.length === 0) return out;
  // The full product, after any partial sums from the first line.
  let at = -1;
  for (let j = 0; j < lines.length; j++) {
    const mm = mult(lines[j].text);
    if (mm && R.eq(mm[2], T) && ((R.eq(mm[0], n) && R.eq(mm[1], price)) || (R.eq(mm[1], n) && R.eq(mm[0], price)))) { at = j; break; }
    if (!isTrue(lines[j])) break;
  }
  if (at < 0) return out;
  const start = startFor(ctx.beats, lines, lines[0]);
  const p: UnitaryParams = {
    id: ctx.id,
    givens: givensFor(ctx, start),
    flavour: 'cost',
    top: thing,
    bottom: UNIT_ROWS.rupees,
    verb: ['cost', 'costs'],
    heads: { one: `1 ${thing.saidOne}`, want: `${t(n)} ${thing.said}` },
    one: price,
    want: { top: n, bottom: T },
    find: 'bottom',
  };
  out.push({ name: 'price of one, price of many', scene: buildUnitary(p), from: lines[0], reached: lines[at], value: T });
  return out;
};

// The Grade 4 readers (fromLessonG4.ts) come last, so nothing served before changes.
const VARIATION_READERS: Reader[] = [bridge, threeWays, twoChanges, inverse, knownShare, unitary, ...G4_VARIATION_READERS];
const PERCENTAGE_READERS: Reader[] = [oneToMany];

// ── Splicing ─────────────────────────────────────────────────────────────────

export function ratioFromLessonWith(opts: { serveTotalCost: boolean }) {
  return (questionId: string, beats: TeachBeat[], correctOptionText: string, node?: string): LivingLesson<RatioScene> | null =>
    attempt(questionId, beats, correctOptionText, node, opts, () => undefined);
}

export const ratioFromLesson = ratioFromLessonWith({ serveTotalCost: SERVE_TOTAL_COST });

/** Why the board made no scene for this lesson (for coverage reports and the tests), or null when it made one. */
export function whyNotRatio(questionId: string, beats: TeachBeat[], correctOptionText: string, node?: string, opts = { serveTotalCost: SERVE_TOTAL_COST }): string | null {
  const reasons: string[] = [];
  const lesson = attempt(questionId, beats, correctOptionText, node, opts, (r) => reasons.push(r));
  return lesson ? null : reasons.length > 0 ? reasons.join(' | ') : 'no shape matches the lesson';
}

function attempt(
  questionId: string,
  beats: TeachBeat[],
  correctOptionText: string,
  node: string | undefined,
  opts: { serveTotalCost: boolean },
  why: (reason: string) => void,
): LivingLesson<RatioScene> | null {
  if (/none of these|all of these|data inadequate|cannot be determined/i.test(correctOptionText)) { why('the key is not a number'); return null; }
  const readers = node === PERCENTAGE ? (opts.serveTotalCost ? PERCENTAGE_READERS : []) : node === VARIATION ? VARIATION_READERS : [...VARIATION_READERS, ...(opts.serveTotalCost ? PERCENTAGE_READERS : [])];
  const lines = mathsLines(beats);
  if (lines.length === 0 || readers.length === 0) return null;
  const ctx: Ctx = { beats, lines, labels: labelLines(beats), id: questionId, keyed: correctOptionText, question: questionText(beats) };
  const answered = answeredAt(beats);
  const answers = numbersIn(correctOptionText);
  for (const reader of readers) {
    for (const m of reader(ctx)) {
      const name = `${m.name} at "${m.from.text}"`;
      if (!m.scene) { why(`${name}: the recipe refused (untidy value or a step it cannot draw)`); continue; }
      const start = startFor(beats, lines, m.from);
      if (answered >= 0 && answered < m.from.beat) { why(`${name}: the lesson answers first`); continue; }
      let lesson: LivingLesson<RatioScene>;
      if (keyedIs(correctOptionText, R.toNumber(m.value))) {
        lesson = assembleLesson(beats, m.scene, start);
      } else {
        const reached = m.reached.beat;
        const last = answers[answers.length - 1];
        if (reached < start.beat
          || (reached >= beats.length - 1 && !(last !== undefined && close(last, R.toNumber(m.value))))
          || (answered >= 0 && answered <= reached)) {
          why(`${name}: ${num(m.value)} is not the keyed answer and the lesson does not carry on from it`);
          continue;
        }
        lesson = assembleLesson(beats, m.scene, start, reached);
        if (lesson.after.length === 0) { why(`${name}: nothing after the scene`); continue; }
      }
      const problems = ratioProblems(lesson.scene);
      if (problems.length > 0) { why(`${name}: ${problems.join('; ')}`); continue; }
      return lesson;
    }
  }
  return null;
}

/** For the tests: the shapes a lesson matches, before any checks (name, ringed value, refused or not). */
export function ratioMatches(questionId: string, beats: TeachBeat[], correctOptionText: string): Array<{ name: string; value: string | null; scene: boolean }> {
  const lines = mathsLines(beats);
  const ctx: Ctx = { beats, lines, labels: labelLines(beats), id: questionId, keyed: correctOptionText, question: questionText(beats) };
  return [...VARIATION_READERS, ...PERCENTAGE_READERS].flatMap((r) => r(ctx)).map((m) => ({ name: m.name, value: num(m.value), scene: m.scene !== null }));
}
