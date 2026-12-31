/**
 * The ratio table's readers for Grade 4 lessons (design/living-maths/G4-PLAN.md, section 3, agent
 * D). Grade 4 ratio lessons borrow gr5_variation (src/lib/living/borrowed.ts). They write the
 * question as two short lines, one pair of amounts on each, with "?" for the amount asked:
 *   "On the map: 2 cm stands for 10 km" / "7 cm stands for ? km"
 *   "60 km in 1 hour" / "? km in 3 hours"
 *   "1 shirt needs 2 metres of cloth" / "14 metres make ? shirts"
 *   "1 cup juice with 4 cups water" / "3 cups juice with ? cups water"
 * and then work the unitary method in plain sums: to one ("10 ÷ 2 = 5", unless one is given), then
 * many ("7 × 5 = 35") or how many ones fit ("14 ÷ 2 = 7"). This reader reads those two lines and
 * those sums, and builds the same unitary table as Grade 5 (build.ts, buildUnitary).
 *
 * Every number it starts from must be on the two lines, both lines must name the same two things,
 * and every sum it uses must be the lesson's own, exact and in order. Anything uncertain: no
 * match. fromLesson.ts tries it after every Grade 5 reader, then splices and checks the scene
 * exactly as it does for those (ratioProblems, keyed answer or hand-back). Nothing here grades,
 * scores or saves, and nothing calls a model. Client-safe.
 */

import * as R from '../build/rational';
import type { Q } from '../build/rational';
import type { TeachBeat } from '@/lib/teach/types';
import { numbersOf } from '../bar/arith';
import { buildUnitary, type RowSpec, type UnitaryParams } from './build';
import { num } from './format';
import { givensBefore, N, q, re, startFor, type Line } from './read';
import type { RatioScene } from './types';

/** The reading context and a match, as fromLesson.ts defines them (kept structural: no import cycle). */
interface Ctx {
  beats: TeachBeat[];
  lines: Line[];
  labels: Line[];
  id: string;
  keyed: string;
  question: string;
}

interface Match {
  name: string;
  scene: RatioScene | null;
  from: Line;
  reached: Line;
  value: Q;
}

// ── Reading the two lines ────────────────────────────────────────────────────

/** Units a Grade 4 pair line uses, as a row. */
const UNITS: Record<string, RowSpec> = {
  cm: { name: 'cm', count: false, said: 'centimetres', saidOne: 'centimetre' },
  km: { name: 'km', count: false, said: 'kilometres', saidOne: 'kilometre' },
  m: { name: 'metres', count: false, said: 'metres', saidOne: 'metre' },
  metre: { name: 'metres', count: false, said: 'metres', saidOne: 'metre' },
  metres: { name: 'metres', count: false, said: 'metres', saidOne: 'metre' },
  hour: { name: 'hours', count: false, said: 'hours', saidOne: 'hour' },
  hours: { name: 'hours', count: false, said: 'hours', saidOne: 'hour' },
  minute: { name: 'minutes', count: false, said: 'minutes', saidOne: 'minute' },
  minutes: { name: 'minutes', count: false, said: 'minutes', saidOne: 'minute' },
  kg: { name: 'kg', count: false, said: 'kilograms', saidOne: 'kilogram' },
  litre: { name: 'litres', count: false, said: 'litres', saidOne: 'litre' },
  litres: { name: 'litres', count: false, said: 'litres', saidOne: 'litre' },
};

const RUPEES: RowSpec = { name: 'rupees', money: true, count: false, said: 'rupees', saidOne: 'rupee' };

/** A thing counted ("shirts", "samosas"): its plural and one. Short words only. */
function thing(word: string): RowSpec | null {
  const w = word.toLowerCase();
  if (w.length < 3 || w.length > 10 || !/^[a-z]+$/.test(w)) return null;
  const one = /ies$/.test(w) ? w.replace(/ies$/, 'y') : /(oes|ches|shes|xes|sses)$/.test(w) ? w.replace(/es$/, '') : /s$/.test(w) ? w.slice(0, -1) : w;
  const many = one === w ? w + 's' : w;
  return { name: many, count: true, said: many, saidOne: one };
}

/** A cup measure of something ("4 cups water"): the row is the thing, measured in cups. */
function cups(word: string): RowSpec | null {
  const w = word.toLowerCase();
  if (w.length < 3 || w.length > 10 || !/^[a-z]+$/.test(w)) return null;
  return { name: w, unit: '(cups)', count: false, said: `cups of ${w}`, saidOne: `cup of ${w}` };
}

interface Amount {
  /** The number, or null for "?". */
  v: Q | null;
  row: RowSpec;
}

/** The amounts on a pair line, in order: "₹ 10", "2 samosas", "7 cm", "? km", "4 cups water". */
function amounts(text: string): Amount[] {
  const out: Amount[] = [];
  const r = /(₹ ?)?(\d+(?:\.\d+)?|\?) ?(cups? )?([A-Za-z]+)?/g;
  let m: RegExpExecArray | null;
  while ((m = r.exec(text)) !== null) {
    if (m[0].length === 0) { r.lastIndex++; continue; }
    const v = m[2] === '?' ? null : q(m[2]);
    if (m[1]) { out.push({ v, row: RUPEES }); continue; }
    if (!m[4]) continue;
    const word = m[4];
    const row = m[3] ? cups(word) : UNITS[word.toLowerCase()] ?? thing(word);
    if (!row) return [];
    out.push({ v, row });
  }
  return out;
}

const same = (a: RowSpec, b: RowSpec) => a.name === b.name;

/** An amount as a table title writes it: "2 cm", "1 hour", "4 cups water", "1 shirt". */
function titled(v: Q, row: RowSpec): string {
  const one = R.isOne(v);
  if (row.unit === '(cups)') return `${num(v)} ${one ? 'cup' : 'cups'} ${row.name}`;
  const word = one && /s$/.test(row.name) && !/\s/.test(row.saidOne) ? row.saidOne : row.name;
  return `${num(v)} ${word}`;
}

function mult(text: string): [Q, Q, Q] | null {
  const m = re(`${N} × ${N} = ${N}`).exec(text);
  if (!m) return null;
  const t: [Q, Q, Q] = [q(m[1]), q(m[2]), q(m[3])];
  return R.eq(R.mul(t[0], t[1]), t[2]) ? t : null;
}

function divi(text: string): [Q, Q, Q] | null {
  const m = re(`${N} ÷ ${N} = ${N}`).exec(text);
  if (!m) return null;
  const t: [Q, Q, Q] = [q(m[1]), q(m[2]), q(m[3])];
  return !R.isZero(t[1]) && R.eq(R.div(t[0], t[1]), t[2]) ? t : null;
}

/** A true sum on the way (a partial product: "6 × 3 = 18", "60 + 60 + 60 = 180"). */
function isTrueSum(text: string): boolean {
  const m = /^([\d.]+(?: [+×] [\d.]+)+) = ([\d.]+)$/.exec(text);
  if (!m) return false;
  const terms = m[1].split(' ');
  let acc = q(terms[0]);
  const plusOnly = terms.every((x, i) => i % 2 === 0 || x === '+');
  const timesOnly = terms.every((x, i) => i % 2 === 0 || x === '×');
  if (!plusOnly && !timesOnly) return false;
  for (let i = 2; i < terms.length; i += 2) acc = plusOnly ? R.add(acc, q(terms[i])) : R.mul(acc, q(terms[i]));
  return R.eq(acc, q(m[2]));
}

/** The joining word of a pair line, for the voice: "in" (60 km in 1 hour), else "for". */
function prepOf(text: string): string {
  return /\bin\b/i.test(text) ? 'in' : 'for';
}

const NOT_PROPORTIONAL = /\bfixed\b|overtime|\bup to \d+|\bfirst \d+|\bplus\b|starting charge/i;

/**
 * Unitary from the two pair lines: what we know (or one), then many or how many ones fit.
 */
const pairLines = (ctx: Ctx): Match[] => {
  const out: Match[] = [];
  if (NOT_PROPORTIONAL.test(ctx.question)) return out;
  const first = ctx.labels.filter((l) => l.beat === 0);
  if (first.length < 2) return out;
  const knowLine = first[0];
  const askLine = first[1];
  const know = amounts(knowLine.text.replace(/^On the map: /i, ''));
  const ask = amounts(askLine.text);
  if (know.length !== 2 || ask.length !== 2) return out;
  if (know.some((a) => a.v === null) || ask.filter((a) => a.v === null).length !== 1) return out;
  // Both lines name the same two things; X is the one the second line gives, Y the one it asks.
  const xi = ask.findIndex((a) => a.v !== null);
  const X = ask[xi];
  const Yask = ask[1 - xi];
  const Xk = know.find((a) => same(a.row, X.row));
  const Yk = know.find((a) => same(a.row, Yask.row));
  if (!Xk || !Yk || Xk === Yk || same(X.row, Yask.row)) return out;
  const xKnow = Xk.v as Q;
  const yKnow = Yk.v as Q;
  const xWant = X.v as Q;
  const { lines } = ctx;
  const start = (from: Line) => startFor(ctx.beats, lines, from);
  const givens = (from: Line) => Array.from(new Set([...givensBefore(ctx.beats, start(from)), ...numbersOf(ctx.question)]));
  const prep = prepOf(knowLine.text);
  const title = `${titled(xKnow, X.row)} : ${titled(yKnow, Yask.row)}`;

  // Many: top X, bottom Y, one X goes with U of Y; then "k × U = V" with k the X we want.
  {
    const U = R.div(yKnow, xKnow);
    const oneGiven = R.isOne(xKnow);
    let i = 0;
    let toOne: Line | null = null;
    if (!oneGiven) {
      i = lines.findIndex((l) => { const d = divi(l.text); return !!d && R.eq(d[0], yKnow) && R.eq(d[1], xKnow); });
      toOne = i >= 0 ? lines[i] : null;
    }
    if (oneGiven || toOne) {
      const from0 = oneGiven ? 0 : i + 1;
      let at = -1;
      for (let j = from0; j < lines.length; j++) {
        const m = mult(lines[j].text);
        if (m && R.eq(m[2], R.mul(xWant, U)) && ((R.eq(m[0], xWant) && R.eq(m[1], U)) || (R.eq(m[1], xWant) && R.eq(m[0], U)))) { at = j; break; }
        if (!isTrueSum(lines[j].text)) break;
      }
      if (at >= 0 && !R.isOne(xWant)) {
        // One given: the scene starts at the first sum (the partial sums before the product are its working).
        const from = toOne ?? lines[0];
        const p: UnitaryParams = {
          id: ctx.id,
          givens: givens(from),
          flavour: 'unit',
          top: X.row,
          bottom: Yask.row,
          verb: null,
          prep,
          heads: { know: 'we know', one: `1 ${X.row.saidOne}`, want: 'we want' },
          ...(oneGiven ? {} : { know: { top: xKnow, bottom: yKnow } }),
          one: U,
          want: { top: xWant, bottom: R.mul(xWant, U) },
          find: 'bottom',
          title,
        };
        out.push({ name: 'unitary from two lines (many)', scene: buildUnitary(p), from, reached: lines[at], value: R.mul(xWant, U) });
      }
    }
  }

  // How many fit: one Y goes with U of X (given as one); then "C ÷ U = k" with C the X we have.
  if (R.isOne(yKnow)) {
    const U = xKnow;
    const at = lines.findIndex((l) => { const d = divi(l.text); return !!d && R.eq(d[0], xWant) && R.eq(d[1], U); });
    if (at >= 0) {
      const k = R.div(xWant, U);
      const from = lines[at];
      const p: UnitaryParams = {
        id: ctx.id,
        givens: givens(from),
        flavour: 'unit',
        top: Yask.row,
        bottom: X.row,
        verb: null,
        prep,
        heads: { one: `1 ${Yask.row.saidOne}`, want: 'we want' },
        one: U,
        want: { top: k, bottom: xWant },
        find: 'top',
        title: `${titled(R.ONE, Yask.row)} : ${titled(U, X.row)}`,
      };
      out.push({ name: 'unitary from two lines (fit)', scene: buildUnitary(p), from, reached: from, value: k });
    }
  }
  return out;
};

/** Every Grade 4 reader of the ratio table, in the order tried (after every Grade 5 reader). */
export const G4_VARIATION_READERS: Array<(ctx: Ctx) => Match[]> = [pairLines];
