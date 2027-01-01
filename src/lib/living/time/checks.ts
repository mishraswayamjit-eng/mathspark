/**
 * The time board's truth rules: everything untrue or broken about a scene. Empty means it may be
 * shown. Run by the adapter before it returns a scene, by the registry before a child sees one,
 * and by the unit tests over every bank question.
 *
 * The rules work on their own, not by trusting the builder:
 *   - the answer is solved again from the problem by two routes (./solve.ts `solve` and
 *     `solveAgain`: Zeller's congruence for weekdays, day numbers for dates) and both must equal
 *     the scene's answer, and the answer card must say it;
 *   - a date the question gives with a year must really be that weekday;
 *   - every ledger line is read back and must be true: sums ("27 = 3 × 7 + 6"), durations
 *     ("30 min + 6 h + 15 min = 6 h 45 min"), a time and a duration ("8:00 am + 5 h 30 min =
 *     1:30 pm"), a date and days ("20 Feb 2024 + 14 days = 5 Mar 2024");
 *   - every hop on the time line is as long as its label and joins the one before; every tick
 *     names the time it stands on; clocks only ever move forward;
 *   - every month page has the right length and its 1st on the right weekday (Zeller again);
 *     every lit date is on the page; the weeks strip adds up; the weekday marker lands where
 *     its steps say; every year on the row is the weekday the calendar gives;
 *   - the scene works before it answers, rings the answer at the end of its working, and ends
 *     with a ticked check; nothing it says is unkind.
 *
 * Nothing here grades, scores or saves, and nothing calls a model. Client-safe.
 */

import { MONTHS, WEEKDAYS, addDays, monthFromWord, monthLength, shiftWeekday, zellerWeekday, type CalDate } from './calendar';
import { DAY, durationText, format12, format24, hopMinutes, mod, parseTime } from './clock';
import { sameAnswer, solve, solveAgain } from './solve';
import type { TimeAnswer, TimeScene, TimeSpec } from './types';

// ── Reading a ledger line back ───────────────────────────────────────────────

/** Whole-number arithmetic with × ÷ before + −. Null when it is not a plain sum or does not divide exactly. */
export function evalArith(text: string): number | null {
  const toks = text.trim().split(/\s+/);
  if (toks.length % 2 === 0) return null;
  const nums: number[] = [];
  const ops: string[] = [];
  for (let i = 0; i < toks.length; i++) {
    if (i % 2 === 0) {
      if (!/^\d+$/.test(toks[i])) return null;
      nums.push(Number(toks[i]));
    } else {
      if (!/^[+−×÷]$/.test(toks[i])) return null;
      ops.push(toks[i]);
    }
  }
  // × and ÷ first.
  const n2: number[] = [nums[0]];
  const o2: string[] = [];
  for (let i = 0; i < ops.length; i++) {
    const b = nums[i + 1];
    if (ops[i] === '×') n2[n2.length - 1] *= b;
    else if (ops[i] === '÷') {
      const a = n2[n2.length - 1];
      if (b === 0 || a % b !== 0) return null;
      n2[n2.length - 1] = a / b;
    } else {
      o2.push(ops[i]);
      n2.push(b);
    }
  }
  let v = n2[0];
  for (let i = 0; i < o2.length; i++) v = o2[i] === '+' ? v + n2[i + 1] : v - n2[i + 1];
  return v;
}

/** "6 h 45 min", "6 h", "45 min" in minutes, or null. */
export function durMinutes(text: string): number | null {
  const m = /^(?:(\d+) h)?(?: ?(\d+) min)?$/.exec(text.trim());
  if (!m || (m[1] === undefined && m[2] === undefined)) return null;
  return Number(m[1] ?? 0) * 60 + Number(m[2] ?? 0);
}

function parseShortDate(text: string): CalDate | null {
  const m = /^(\d{1,2}) ([A-Za-z]{3,9})(?: (\d{4}))?$/.exec(text.trim());
  if (!m) return null;
  const month = monthFromWord(m[2]);
  if (!month) return null;
  return { year: m[3] ? Number(m[3]) : null, month, day: Number(m[1]) };
}

/** Why a ledger line is untrue, or null when it is true. */
export function ledgerProblem(line: string): string | null {
  const sides = line.split(' = ');
  if (sides.length !== 2) return `ledger line "${line}" is not one sum`;
  const [left, right] = sides;
  // Plain arithmetic.
  const a = evalArith(left);
  const b = evalArith(right);
  if (a !== null && b !== null) return a === b ? null : `ledger line "${line}" is untrue (${a} ≠ ${b})`;
  // Durations.
  const terms = left.split(' + ');
  const durs = terms.map(durMinutes);
  const total = durMinutes(right);
  if (total !== null && durs.every((d) => d !== null)) {
    const s = (durs as number[]).reduce((x, y) => x + y, 0);
    return s === total ? null : `ledger line "${line}" is untrue (${s} ≠ ${total} minutes)`;
  }
  // A time and a duration.
  if (terms.length === 2) {
    const t0 = parseTime(terms[0]);
    const d = durMinutes(terms[1]);
    const t1 = parseTime(right);
    if (t0 && d !== null && t1) {
      if (t0.format !== t1.format) return `ledger line "${line}" mixes the 12-hour and 24-hour clocks`;
      return mod(t0.minutes + d, DAY) === t1.minutes ? null : `ledger line "${line}" is untrue`;
    }
    // A date and days.
    const d0 = parseShortDate(terms[0]);
    const days = /^(\d+) days?$/.exec(terms[1].trim());
    const d1 = parseShortDate(right);
    if (d0 && days && d1) {
      const got = addDays(d0, Number(days[1]));
      if (!got) return `ledger line "${line}" crosses a February with no year`;
      return got.month === d1.month && got.day === d1.day && got.year === d1.year ? null : `ledger line "${line}" is untrue`;
    }
  }
  return `ledger line "${line}" cannot be read back`;
}

// ── The answer in words ───────────────────────────────────────────────────────

function hmsText(h: number, m: number): string {
  const hs = `${h} hour${h === 1 ? '' : 's'}`;
  return m === 0 ? hs : `${hs} ${m} minute${m === 1 ? '' : 's'}`;
}

/** True when the card text says exactly this answer. */
export function cardSays(text: string, a: TimeAnswer): boolean {
  switch (a.kind) {
    case 'clock': return text === (a.format === '12' ? format12(a.minutes) : format24(a.minutes));
    case 'duration': return text === durationText(a.minutes);
    case 'number': return new RegExp(`^${a.value}(?: [A-Za-z]+)?$`).test(text);
    case 'weekday': return text === WEEKDAYS[a.day];
    case 'weekdays': return text === a.days.map((d) => WEEKDAYS[d]).join(' and ');
    case 'date': return text === `${a.day} ${MONTHS[a.month - 1]}`;
    case 'year': return text === `${a.year}`;
    case 'hms': return text === hmsText(a.hours, a.minutes);
    default: return false;
  }
}

const CLOCK_SHAPES = new Set(['arrival', 'duration', 'twentyFour', 'fastSlow', 'together', 'convert']);

function anchorOf(spec: TimeSpec): { anchor: CalDate; weekday: number } | null {
  if ('anchor' in spec && 'anchorWeekday' in spec) return { anchor: spec.anchor, weekday: spec.anchorWeekday };
  return null;
}

const UNKIND = /\b(wrong|incorrect|error|failed|fail)\b/i;

/** Everything untrue or broken about a time scene; empty means it may be shown. */
export function timeProblems(scene: TimeScene): string[] {
  const out: string[] = [];
  if (scene.board !== 'time') out.push('not a time scene');
  const spec = scene.spec;
  if (!spec) return ['no problem recorded'];
  if ((scene.kind === 'clock') !== CLOCK_SHAPES.has(spec.shape)) out.push(`a ${spec.shape} scene drawn as a ${scene.kind}`);

  // The answer, by two routes.
  const first = solve(spec);
  const second = solveAgain(spec);
  if (!first || !second) out.push('the answer cannot be worked out again');
  else if (!sameAnswer(first, second)) out.push(`the two routes disagree (${JSON.stringify(first)} and ${JSON.stringify(second)})`);
  if (first && !sameAnswer(first, scene.answer)) out.push('the scene answer is not the worked answer');
  if (!cardSays(scene.answerText, scene.answer)) out.push(`the answer text "${scene.answerText}" does not say the answer`);

  // A date given with its year must really be that weekday.
  const anc = anchorOf(spec);
  if (anc && anc.anchor.year !== null && zellerWeekday(anc.anchor.year, anc.anchor.month, anc.anchor.day) !== anc.weekday) {
    out.push(`the question's own date is not a ${WEEKDAYS[anc.weekday]} on the calendar`);
  }

  // Stages.
  if (scene.lines.length !== 2 || scene.lines[0].kind !== 'solve' || scene.lines[1].kind !== 'check') out.push('a scene is one working stage and one check stage');
  const solveFrames = scene.lines[0]?.frames ?? [];
  const checkFrames = scene.lines[1]?.frames ?? [];
  if (solveFrames.length < 3) out.push('too little working');
  const last = solveFrames[solveFrames.length - 1];
  if (!last || last.card !== scene.answerText || !(last.ring ?? []).includes('card')) out.push('the working does not end on the ringed answer');
  if (solveFrames.slice(0, -1).some((f) => f.card !== undefined)) out.push('the answer is shown before the working ends');
  if (checkFrames.length === 0 || !checkFrames[checkFrames.length - 1].tick) out.push('no ticked check');
  if (checkFrames.some((f) => f.card !== undefined)) out.push('the check changes the answer card');

  // Frame by frame.
  const dials: Record<string, number> = {};
  let lastHop: number | null = null;
  let pageShown: { year: number | null; month: number; first: number; length: number } | null = null;
  let frameCount = 0;
  let asks = 0;
  for (const stage of scene.lines) {
    for (const f of stage.frames) {
      frameCount += 1;
      if (!f.say || !f.say.trim()) out.push('a frame with nothing said');
      if (UNKIND.test(f.say)) out.push(`unkind words: "${f.say}"`);
      if (f.ask) {
        asks += 1;
        const a = f.ask;
        if (a.answer < 0 || a.answer >= a.choices.length || new Set(a.choices).size !== a.choices.length) out.push('a turn whose choices are broken');
        if (UNKIND.test(a.ifNot) || UNKIND.test(a.prompt)) out.push('a turn with unkind words');
      }
      if (f.ledger !== undefined) {
        const p = ledgerProblem(f.ledger);
        if (p) out.push(p);
      }
      if (f.dial) {
        if (!Number.isInteger(f.dial.at) || f.dial.at < 0) out.push('a clock at a broken time');
        const before = dials[f.dial.id];
        if (before !== undefined && f.dial.at < before) out.push(`the ${f.dial.id} clock goes backwards`);
        dials[f.dial.id] = f.dial.at;
      }
      if (f.readout && dials[f.readout.id] === undefined) out.push('a read-out for a clock not shown');
      if (f.start) {
        if (f.start.tick !== format12(f.start.at) && f.start.tick !== format24(f.start.at)) out.push(`the first tick "${f.start.tick}" does not name its time`);
        lastHop = f.start.at;
      }
      if (f.hop) {
        const h = f.hop;
        if (scene.kind === 'clock') {
          const lm = hopMinutes(h.label);
          if (lm === null || lm !== h.to - h.from) out.push(`the hop "${h.label}" is not ${h.to - h.from} minutes`);
          if (h.tick !== format12(h.to) && h.tick !== format24(h.to)) out.push(`the tick "${h.tick}" does not name its time`);
          if (lastHop === null || h.from !== lastHop) out.push('a hop that does not start where the last one ended');
          lastHop = h.to;
        }
      }
      if (f.turns) {
        const t = f.turns;
        if (t.turns < 0 || t.part < 0 || t.part >= t.per || !Number.isInteger(t.turns) || !Number.isInteger(t.part)) out.push('the hand turns a broken amount');
        if (t.unit === 'day' && t.turns % 2 !== 0) out.push('a day is two whole turns of the hour hand');
      }
      if (f.page) {
        const p = f.page;
        if (p.month === 0) {
          const countPage = spec.shape === 'weekdayCount' && p.first === spec.first && p.length === spec.length;
          const hopPage = spec.shape === 'weekdayAfter' && spec.anchor.month === 0 && spec.target.month === 0 && p.year === null
            && p.length === 28 && spec.anchor.day <= 28 && spec.target.day <= 28
            && p.first === shiftWeekday(spec.anchorWeekday, 1 - spec.anchor.day);
          if (!countPage && !hopPage) out.push('an unnamed month page that is not the question');
        } else if (p.first === -1) {
          // A page with no weekdays: only for counting days with no year, never a February.
          const counting = spec.shape === 'daysBetween' || spec.shape === 'dateAfter';
          if (!counting || p.year !== null || monthLength(null, p.month) !== p.length) out.push('a page with no weekdays that is not a year-less count of days');
        } else {
          const len = monthLength(p.year, p.month);
          if (len === null || len !== p.length) out.push(`${MONTHS[p.month - 1]} ${p.year ?? ''} drawn with ${p.length} days`);
          if (p.year !== null) {
            if (zellerWeekday(p.year, p.month, 1) !== p.first) out.push(`the 1st of ${MONTHS[p.month - 1]} ${p.year} is not a ${WEEKDAYS[p.first]}`);
          } else if (anc) {
            const n = daysFromAnchorNoYear(anc.anchor, { year: null, month: p.month, day: 1 });
            if (n === null || shiftWeekday(anc.weekday, n) !== p.first) out.push(`the 1st of ${MONTHS[p.month - 1]} is not a ${WEEKDAYS[p.first]}`);
          } else {
            out.push('a month page with no year and nothing to place it');
          }
        }
        pageShown = p;
      }
      if (f.dates) {
        if (!pageShown) out.push('dates lit with no page');
        else for (const d of f.dates) if (d.day < 1 || d.day > pageShown.length) out.push(`the ${d.day} is not on the page`);
      }
      for (const r of f.ring ?? []) {
        if (r.startsWith('date:')) {
          const day = Number(r.slice(5));
          if (!pageShown || day < 1 || day > pageShown.length) out.push(`ringed date ${day} is not on the page`);
        }
      }
      if (f.weeks) {
        const w = f.weeks;
        if (w.weeks * 7 + w.left !== w.total || w.left < 0 || w.left > 6) out.push(`${w.total} days is not ${w.weeks} weeks and ${w.left} days`);
      }
      if (f.wheel) {
        const w = f.wheel;
        if (shiftWeekday(w.from, w.back ? -w.steps : w.steps) !== w.at) out.push('the weekday marker does not land where its steps say');
      }
      if (f.year) {
        const y = f.year;
        if (!anc || anc.anchor.year === null) out.push('a row of years with no date to follow');
        else if (zellerWeekday(y.year, anc.anchor.month, anc.anchor.day) !== y.weekday) out.push(`${anc.anchor.day} ${MONTHS[anc.anchor.month - 1]} ${y.year} is not a ${WEEKDAYS[y.weekday]}`);
      }
    }
  }
  if (asks > 2) out.push('more than two turns');
  if (frameCount > 40) out.push('too many moves for one scene');

  // Shape-specific: the clock lands on the answer.
  if (spec.shape === 'arrival' || spec.shape === 'together' || spec.shape === 'fastSlow') {
    const id = spec.shape === 'fastSlow' ? 'odd' : 'main';
    const at = dials[id];
    if (at === undefined || scene.answer.kind !== 'clock' || mod(at, DAY) !== scene.answer.minutes) out.push('the clock does not show the answer');
  }
  if (spec.shape === 'duration' && scene.answer.kind === 'duration') {
    if (lastHop === null || lastHop - spec.start !== scene.answer.minutes) out.push('the time line does not add up to the answer');
  }
  return Array.from(new Set(out));
}

/** Days from an anchor with no year to another date with no year (no February crossing). */
function daysFromAnchorNoYear(a: CalDate, b: CalDate): number | null {
  if (a.year !== null) {
    // The anchor has a year but the page does not: never drawn that way.
    return null;
  }
  const key = (d: CalDate) => d.month * 100 + d.day;
  const lo = key(a) <= key(b) ? a : b;
  const hi = lo === a ? b : a;
  if (key(lo) <= 228 && key(hi) >= 301) return null;
  // Count in an ordinary year.
  let n = 0;
  let cur: CalDate = { year: 2001, month: lo.month, day: lo.day };
  while (!(cur.month === hi.month && cur.day === hi.day)) {
    const next = addDays(cur, 1);
    if (!next || n > 400) return null;
    cur = next;
    n += 1;
  }
  return lo === a ? n : -n;
}
