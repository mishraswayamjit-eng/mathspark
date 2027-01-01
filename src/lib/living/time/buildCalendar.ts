/**
 * The time board's calendar scenes (`kind: 'calendar'`): a month page whose dates light up, the
 * strip of whole weeks and the days left over, the row of weekdays with a marker that steps
 * along, and the row of years for the same date in later years.
 *
 * Every date and weekday is worked out here with the calendar rules in ./calendar.ts (leap
 * years included) from the problem (`TimeSpec`), one spoken phrase per move, ending on the
 * answer card and then a check by a second route. A builder returns null for anything it cannot
 * show truthfully: a February with no year, a span too long to draw, a date that does not exist.
 *
 * Nothing here grades, scores or saves, and nothing calls a model. Client-safe.
 */

import {
  MONTHS, WEEKDAYS, addDays, dateSaid, dateText, daysBetween, isLeap, monthLength, ordinal, shiftWeekday,
  weekdayFromAnchor, weekdayOf, type CalDate,
} from './calendar';
import { makeAsk, tidyWords, plural, sumLines, weeksLine } from './kit';
import { firstWith, solve, yearSteps } from './solve';
import type { TimeFrame, TimeScene, TimeSpec, TimeStage } from './types';

const W = (d: number) => WEEKDAYS[d];

function scene(id: string, spec: TimeSpec, title: string, answerText: string, solveFrames: TimeFrame[], checkFrames: TimeFrame[]): TimeScene | null {
  const answer = solve(spec);
  if (!answer) return null;
  const lines: TimeStage[] = tidyWords([{ kind: 'solve', frames: solveFrames }, { kind: 'check', frames: checkFrames }]);
  return { board: 'time', id: `time-${id}`, title, kind: 'calendar', spec, answer, answerText, lines };
}

/**
 * A month the question does not name ("the 5th is a Tuesday"): a page of its first 28 days, which
 * every month has, the 1st placed by counting back from the given date.
 */
export const UNNAMED_LENGTH = 28;

function unnamedPage(A: CalDate, w: number): TimeFrame['page'] {
  return { year: null, month: 0, first: shiftWeekday(w, 1 - A.day), length: UNNAMED_LENGTH };
}

/** A month page: its first weekday from the anchor, its length by the calendar rules. Null when unsafe. */
function page(year: number | null, month: number, anchor: CalDate, anchorWeekday: number): TimeFrame['page'] | null {
  const length = monthLength(year, month);
  if (length === null) return null;
  const first = weekdayFromAnchor(anchor, anchorWeekday, { year, month, day: 1 });
  if (first === null) return null;
  return { year, month, first, length };
}

function range(a: number, b: number): number[] {
  const out: number[] = [];
  for (let i = a; i <= b; i++) out.push(i);
  return out;
}

const monthName = (m: number) => MONTHS[m - 1];

/** Why February has the days it has, in a few words. */
function februaryWhy(year: number): string {
  return isLeap(year) ? `${year} is a leap year, so February has 29 days` : `${year} is not a leap year, so February has 28 days`;
}

function wholeWeeksAsk(id: string, n: number, q: number) {
  return makeAsk(id, 'weeks', `${n} days: how many whole weeks?`, `${q}`, [`${q + 1}`, q > 0 ? `${q - 1}` : `${q + 2}`],
    `${q} × 7 is ${q * 7}, and ${q + 1} × 7 would be ${(q + 1) * 7}, too many. So ${q} whole weeks.`);
}

/** A weekday from another date: in one month by jumps of 7, or across months by counting days. */
export function buildWeekdayAfter(id: string, spec: Extract<TimeSpec, { shape: 'weekdayAfter' }>): TimeScene | null {
  const { anchor: A, anchorWeekday: w, target: T } = spec;
  const unnamed = A.month === 0 || T.month === 0;
  if (unnamed && (A.month !== 0 || T.month !== 0 || A.year !== null || T.year !== null || A.day > UNNAMED_LENGTH || T.day > UNNAMED_LENGTH)) return null;
  const N = unnamed ? T.day - A.day : daysBetween(A, T);
  if (N === null || N === 0) return null;
  const answer = unnamed ? shiftWeekday(w, N) : weekdayFromAnchor(A, w, T);
  if (answer === null) return null;
  const sameMonth = A.month === T.month && A.year === T.year;
  const frames: TimeFrame[] = [];
  const check: TimeFrame[] = [];
  const pA = unnamed ? unnamedPage(A, w) : page(A.year, A.month, A, w);
  if (!pA) return null;
  if (sameMonth) {
    const back = N < 0;
    const n = Math.abs(N);
    const q = Math.floor(n / 7);
    const r = n % 7;
    frames.push({ say: `The ${ordinal(A.day)} is a ${W(w)}.`, page: pA, dates: [{ day: A.day, tone: 'given' }], wheel: { from: w, at: w, steps: 0 } });
    frames.push({ say: `Here is the secret of every calendar: the same weekday comes round again every 7 days.`, note: 'same weekday every 7 days' });
    let d = A.day;
    for (let i = 0; i < q; i++) {
      const nd = back ? d - 7 : d + 7;
      frames.push({
        say: `${back ? 'Back' : 'On'} 7 days: the ${ordinal(nd)} is a ${W(w)} too.`,
        dates: [{ day: nd, tone: 'hop' }],
        ledger: back ? `${d} − 7 = ${nd}` : `${d} + 7 = ${nd}`,
        ...(i === 0 ? { ask: makeAsk(id, 'seven', `Which date is 7 days ${back ? 'before' : 'after'} the ${ordinal(d)}?`, `the ${ordinal(nd)}`, [`the ${ordinal(back ? nd + 1 : nd - 1)}`, `the ${ordinal(back ? nd - 1 : nd + 1)}`],
          `${back ? `${d} − 7` : `${d} + 7`} is ${nd}, so it is the ${ordinal(nd)}.`) } : {}),
      });
      d = nd;
    }
    if (r > 0) {
      const steps = range(1, r).map((k) => W(shiftWeekday(w, back ? -k : k))).join(', ');
      frames.push({
        say: `Now count ${back ? 'back' : 'on'} the last ${plural(r, 'day', 'days')} from the ${ordinal(d)}: ${steps}.`,
        ledger: back ? `${d} − ${T.day} = ${r}` : `${T.day} − ${d} = ${r}`,
        wheel: { from: w, at: answer, steps: r, back },
        dates: [{ day: T.day, tone: 'answer' }],
      });
    } else {
      frames.push({ say: `We land right on the ${ordinal(T.day)}.`, dates: [{ day: T.day, tone: 'answer' }] });
    }
    frames.push({ say: `So the ${ordinal(T.day)} is a ${W(answer)}.`, card: W(answer), ring: ['card', `date:${T.day}`] });
    const wl = weeksLine(n);
    check.push({
      say: `Check: from the ${ordinal(Math.min(A.day, T.day))} to the ${ordinal(Math.max(A.day, T.day))} is ${plural(n, 'day', 'days')}: ${plural(wl.weeks, 'whole week', 'whole weeks')} and ${plural(wl.left, 'day', 'days')}. The weeks keep ${W(w)}; the ${plural(wl.left, 'day', 'days')} ${back ? 'back' : 'on'} give ${W(answer)}.`,
      weeks: { total: n, weeks: wl.weeks, left: wl.left },
      ledger: wl.line,
      tick: true,
    });
    return scene(id, spec, `The ${ordinal(A.day)} is a ${W(w)}`, W(answer), frames, check);
  }

  // Across months (later in time only).
  if (N < 0) return null;
  const months: Array<{ year: number | null; month: number }> = [];
  let y = A.year;
  let m = A.month;
  for (;;) {
    m += 1;
    if (m === 13) { m = 1; if (y === null) return null; y += 1; }
    if (y === T.year && m === T.month) break;
    months.push({ year: y, month: m });
    if (months.length > 11) return null;
  }
  const lenA = pA.length;
  const rest = lenA - A.day;
  frames.push({ say: `${dateSaid(A).replace(/^the/, 'The')} is a ${W(w)}.`, page: pA, dates: [{ day: A.day, tone: 'given' }], wheel: { from: w, at: w, steps: 0 } });
  frames.push({
    say: `Count the days to ${dateSaid(T)}. First the rest of ${monthName(A.month)}: ${lenA} − ${A.day} is ${rest} days.`,
    dates: range(A.day + 1, lenA).map((day) => ({ day, tone: 'count' as const })),
    ledger: `${lenA} − ${A.day} = ${rest}`,
  });
  const terms = [rest];
  for (const mm of months) {
    const p = page(mm.year, mm.month, A, w);
    if (!p) return null;
    const why = mm.month === 2 && mm.year !== null ? ` (${februaryWhy(mm.year)})` : '';
    frames.push({ say: `Then all of ${monthName(mm.month)}: ${p.length} days${why}.`, page: p, dates: range(1, p.length).map((day) => ({ day, tone: 'count' as const })) });
    terms.push(p.length);
  }
  const pT = page(T.year, T.month, A, w);
  if (!pT) return null;
  frames.push({ say: `And ${T.day} days of ${monthName(T.month)}, up to the ${ordinal(T.day)}.`, page: pT, dates: range(1, T.day).map((day) => ({ day, tone: 'count' as const })) });
  terms.push(T.day);
  const sums = sumLines(terms);
  if (sums.total !== N) return null;
  sums.lines.forEach((line, i) => frames.push({ say: i === sums.lines.length - 1 ? `Add them up: ${line.replace(/ = /, ' is ').replace(/\+/g, 'plus')} days.` : `${line.replace(/ = /, ' is ').replace(/\+/g, 'plus')}.`, ledger: line }));
  const wl = weeksLine(N);
  frames.push({
    say: `${N} days is ${plural(wl.weeks, 'whole week', 'whole weeks')} and ${plural(wl.left, 'day', 'days')}. Whole weeks keep the weekday; only the ${wl.left === 1 ? 'day left over moves' : `${wl.left} days left over move`} it.`,
    weeks: { total: N, weeks: wl.weeks, left: wl.left },
    ledger: wl.line,
    ask: wholeWeeksAsk(id, N, wl.weeks),
  });
  const steps = range(1, wl.left).map((k) => W(shiftWeekday(w, k))).join(', ');
  frames.push({
    say: wl.left > 0 ? `From ${W(w)}, ${plural(wl.left, 'day', 'days')} on: ${steps}.` : `No days left over, so it is ${W(w)} again.`,
    wheel: { from: w, at: answer, steps: wl.left },
    dates: [{ day: T.day, tone: 'answer' }],
  });
  frames.push({ say: `So ${dateSaid(T)} is a ${W(answer)}.`, card: W(answer), ring: ['card', `date:${T.day}`] });
  // Check: jump in whole weeks from the first date; the weekday stays, then count the rest.
  const X = addDays(A, wl.weeks * 7);
  if (X && X.month === T.month && X.year === T.year && X.day <= T.day) {
    check.push({
      say: `Check: ${plural(wl.weeks, 'whole week', 'whole weeks')} after ${dateSaid(A)} is ${dateSaid(X)}, a ${W(w)} too. ${wl.left > 0 ? `${plural(wl.left, 'day', 'days')} more is the ${ordinal(T.day)}: ${W(answer)}.` : 'That is our date.'}`,
      dates: [{ day: X.day, tone: 'hop' }],
      ledger: `${X.day} + ${wl.left} = ${T.day}`,
      tick: true,
    });
  } else {
    check.push({ say: `Check: ${wl.weeks} weeks of 7 days and ${wl.left} more make ${N} days.`, ledger: `${wl.weeks} × 7 + ${wl.left} = ${N}`, tick: true });
  }
  return scene(id, spec, `${dateText(A)} is a ${W(w)}`, W(answer), frames, check);
}

/** "Today is Wednesday. What day is it 10 days from today?" */
export function buildDaysFromToday(id: string, spec: Extract<TimeSpec, { shape: 'daysFromToday' }>): TimeScene | null {
  const { weekday: w, days } = spec;
  if (days < 1 || days > 400) return null;
  const wl = weeksLine(days);
  const answer = shiftWeekday(w, days);
  const frames: TimeFrame[] = [{ say: `Today is ${W(w)}.`, wheel: { from: w, at: w, steps: 0 } }];
  if (wl.weeks > 0) {
    frames.push({
      say: `${days} days is ${plural(wl.weeks, 'whole week', 'whole weeks')} and ${plural(wl.left, 'day', 'days')}. After every whole week it is ${W(w)} again.`,
      weeks: { total: days, weeks: wl.weeks, left: wl.left },
      ledger: wl.line,
      ask: wholeWeeksAsk(id, days, wl.weeks),
    });
  }
  const steps = range(1, wl.left).map((k) => W(shiftWeekday(w, k))).join(', ');
  frames.push({
    say: wl.left > 0 ? `${plural(wl.left, 'day', 'days')} more: ${steps}.` : `No days left over: ${W(w)} again.`,
    wheel: { from: w, at: answer, steps: wl.left },
  });
  frames.push({ say: `So it will be ${W(answer)}.`, card: W(answer), ring: ['card', 'wheel'] });
  const check: TimeFrame[] = [{ say: `Check: ${plural(wl.weeks, 'week', 'weeks')} of 7 days and ${wl.left} more make ${days} days.`, ledger: `${wl.weeks} × 7 + ${wl.left} = ${days}`, tick: true }];
  return scene(id, spec, `${W(w)}, and ${days} days on`, W(answer), frames, check);
}

/** The same date in later years: on 1 weekday a year, or 2 when a 29 February comes in between. */
function yearRow(id: string, anchor: CalDate, w: number, years: number[], stopAt: number): { frames: TimeFrame[]; steps: number[] } | null {
  const frames: TimeFrame[] = [];
  const steps: number[] = [];
  let wd = w;
  let asked = false;
  for (const yr of years) {
    if (yr > stopAt) break;
    const s = yearSteps({ ...anchor, year: yr - 1 }, yr);
    if (!s) return null;
    const step = s[0];
    const prev = wd;
    wd = shiftWeekday(wd, step);
    steps.push(step);
    const leapYear = anchor.month <= 2 ? yr - 1 : yr;
    const f: TimeFrame = {
      say: step === 2
        ? `${yr}: 29 February ${leapYear} comes in between, so on 2 days, from ${W(prev)} to ${W(wd)}.`
        : `${yr}: on 1 day, to ${W(wd)}.`,
      year: { year: yr, weekday: wd, step, leap: step === 2 },
      wheel: { from: prev, at: wd, steps: step },
    };
    if (step === 2 && !asked) {
      asked = true;
      f.ask = makeAsk(id, 'leap', `Does a 29 February come between ${dateSaid({ ...anchor, year: yr - 1 })} and ${dateSaid({ ...anchor, year: yr })}?`, 'yes, so on 2 days', ['no, so on 1 day'],
        `${leapYear} is a leap year, and its 29 February comes in between. So the weekday moves on 2.`);
    }
    frames.push(f);
  }
  return { frames, steps };
}

function yearCheck(anchor: CalDate, steps: number[]): TimeFrame[] {
  const leap = steps.filter((s) => s === 2).length;
  const ord = steps.length - leap;
  const D = ord * 365 + leap * 366;
  const wl = weeksLine(D);
  const expr = [ord > 0 ? `${ord} × 365` : '', leap > 0 ? `${leap} × 366` : ''].filter(Boolean).join(' + ');
  return [
    { say: `Check by counting every day: ${ord > 0 ? `${plural(ord, 'year', 'years')} of 365` : ''}${ord > 0 && leap > 0 ? ' and ' : ''}${leap > 0 ? `${plural(leap, 'year', 'years')} of 366` : ''} make ${D} days.`, ledger: `${expr} = ${D}` },
    { say: `${D} days is ${wl.weeks} whole weeks and ${plural(wl.left, 'day', 'days')}: the same move on.`, weeks: { total: D, weeks: wl.weeks, left: wl.left }, ledger: wl.line, tick: true },
  ];
}

export function buildSameDateLater(id: string, spec: Extract<TimeSpec, { shape: 'sameDateLater' }>): TimeScene | null {
  const { anchor: A, anchorWeekday: w, year: Y } = spec;
  if (A.year === null || Y <= A.year || Y - A.year > 8) return null;
  const frames: TimeFrame[] = [
    { say: `${dateSaid(A).replace(/^the/, 'The')} is a ${W(w)}.`, year: { year: A.year, weekday: w, step: 0, leap: false }, wheel: { from: w, at: w, steps: 0 } },
    { say: `One year on, the same date moves on 1 weekday: 365 days is 52 weeks and 1 day. When a 29 February comes in between, it moves on 2.`, ledger: '365 = 52 × 7 + 1' },
  ];
  const row = yearRow(id, A, w, range(A.year + 1, Y), Y);
  if (!row) return null;
  frames.push(...row.frames);
  const total = row.steps.reduce((a, b) => a + b, 0);
  const answer = shiftWeekday(w, total);
  if (row.steps.length > 1) {
    const sums = sumLines(row.steps);
    for (const line of sums.lines) frames.push({ say: `Altogether it moved on ${line.replace(/ = /, ' is ').replace(/\+/g, 'plus')} days.`, ledger: line });
  }
  const T: CalDate = { ...A, year: Y };
  frames.push({ say: `So ${dateSaid(T)} is a ${W(answer)}.`, card: W(answer), ring: ['card', 'years'] });
  return scene(id, spec, `${dateText(A)} to ${Y}`, W(answer), frames, yearCheck(A, row.steps));
}

export function buildYearOnWeekday(id: string, spec: Extract<TimeSpec, { shape: 'yearOnWeekday' }>): TimeScene | null {
  const { anchor: A, anchorWeekday: w, want } = spec;
  if (A.year === null || want === w) return null;
  const answer = solve(spec);
  if (!answer || answer.kind !== 'year' || answer.year - A.year > 11) return null;
  const frames: TimeFrame[] = [
    { say: `${dateSaid(A).replace(/^the/, 'The')} is a ${W(w)}. We want a ${W(want)}.`, year: { year: A.year, weekday: w, step: 0, leap: false }, wheel: { from: w, at: w, steps: 0 } },
    { say: `Each year the date moves on 1 weekday, or 2 when a 29 February comes in between.`, ledger: '365 = 52 × 7 + 1' },
  ];
  const row = yearRow(id, A, w, range(A.year + 1, answer.year), answer.year);
  if (!row) return null;
  frames.push(...row.frames);
  frames.push({ say: `There it is: a ${W(want)} in ${answer.year}.`, card: `${answer.year}`, ring: ['card', 'years'] });
  return scene(id, spec, `${dateText(A)}: when is it a ${W(want)}?`, `${answer.year}`, frames, yearCheck(A, row.steps));
}

/** "24 May 2028 + 68 days": the rest of the month, then whole months, then land. */
export function buildDateAfter(id: string, spec: Extract<TimeSpec, { shape: 'dateAfter' }>): TimeScene | null {
  const { start: S, days } = spec;
  const lenS = monthLength(S.year, S.month);
  if (lenS === null || days < 1) return null;
  const end = addDays(S, days);
  if (!end) return null;
  const pg = realPage;
  const p0 = pg(S.year, S.month);
  if (!p0) return null;
  const frames: TimeFrame[] = [{ say: `We start on ${dateSaid(S)} and count on ${days} days.`, page: p0, dates: [{ day: S.day, tone: 'given' }] }];
  const rest = lenS - S.day;
  const terms: number[] = [];
  if (days <= rest) {
    frames.push({ say: `${S.day} + ${days} is ${S.day + days}: we stay in ${monthName(S.month)}.`, ledger: `${S.day} + ${days} = ${S.day + days}`, dates: [{ day: S.day + days, tone: 'answer' }] });
    terms.push(days);
  } else {
    if (rest === 0) return null;
    frames.push({
      say: `The rest of ${monthName(S.month)}: ${lenS} − ${S.day} is ${rest} days, up to the ${ordinal(lenS)}.`,
      dates: range(S.day + 1, lenS).map((day) => ({ day, tone: 'count' as const })),
      ledger: `${lenS} − ${S.day} = ${rest}`,
      ask: makeAsk(id, 'rest', `How many days are left in ${monthName(S.month)} after the ${ordinal(S.day)}?`, `${rest}`, [`${rest + 1}`, `${S.day}`, `${Math.max(1, rest - 1)}`],
        `${monthName(S.month)} has ${lenS} days. ${lenS} − ${S.day} is ${rest}.`),
    });
    terms.push(rest);
    let left = days - rest;
    frames.push({ say: `${days} − ${rest} leaves ${left} days to count.`, ledger: `${days} − ${rest} = ${left}` });
    let y = S.year;
    let m = S.month;
    for (let guard = 0; guard < 14; guard++) {
      m += 1;
      if (m === 13) { if (y === null) return null; m = 1; y += 1; }
      const p = pg(y, m);
      if (!p) return null;
      const why = m === 2 && y !== null ? ` (${februaryWhy(y)})` : '';
      if (left > p.length) {
        frames.push({
          say: `All of ${monthName(m)}: ${p.length} days${why}. ${left} − ${p.length} leaves ${left - p.length}.`,
          page: p, dates: range(1, p.length).map((day) => ({ day, tone: 'count' as const })),
          ledger: `${left} − ${p.length} = ${left - p.length}`,
        });
        terms.push(p.length);
        left -= p.length;
      } else {
        frames.push({
          say: `Then ${left} days into ${monthName(m)}${why}: the ${ordinal(left)} of ${monthName(m)}.`,
          page: p, dates: [...range(1, left - 1).map((day) => ({ day, tone: 'count' as const })), { day: left, tone: 'answer' as const }],
        });
        terms.push(left);
        if (m !== end.month || left !== end.day) return null;
        break;
      }
    }
  }
  const answerText = `${end.day} ${monthName(end.month)}`;
  frames.push({ say: `So ${days} days after ${dateSaid(S)} is ${dateSaid({ ...end, year: null })}.`, card: answerText, ring: ['card', `date:${end.day}`] });
  const sums = sumLines(terms);
  const check: TimeFrame[] = terms.length > 1
    ? [{ say: `Check: add the parts back: ${sums.lines[sums.lines.length - 1].replace(/ = /, ' is ').replace(/\+/g, 'plus')}, all ${days} days.`, ledger: sums.lines[sums.lines.length - 1], tick: true }]
    : [{ say: `Check: from the ${ordinal(S.day)} to the ${ordinal(end.day)} is ${end.day} − ${S.day}, which is ${days} days.`, ledger: `${end.day} − ${S.day} = ${days}`, tick: true }];
  if (sums.lines.length > 1) check.unshift(...sums.lines.slice(0, -1).map((line) => ({ say: `${line.replace(/ = /, ' is ').replace(/\+/g, 'plus')}.`, ledger: line })));
  return scene(id, spec, `${dateText(S)} and ${days} days on`, answerText, frames, check);
}

/**
 * A month page for counting days: with a year, its first weekday from the calendar itself; with no
 * year, the dates in rows of seven with no weekdays over them (`first: -1`). Never a February with
 * no year.
 */
function realPage(year: number | null, month: number): TimeFrame['page'] | null {
  if (year === null) {
    const length = monthLength(null, month);
    return length === null ? null : { year: null, month, first: NO_WEEKDAYS, length };
  }
  return page(year, month, { year, month, day: 1 }, weekdayOf(year, month, 1));
}

/** `page.first` for a page drawn with no weekdays (a year-less count of days). */
export const NO_WEEKDAYS = -1;

/** Days from one date to another: the rest of the first month, whole months, then the last month. */
export function buildDaysBetween(id: string, spec: Extract<TimeSpec, { shape: 'daysBetween' }>): TimeScene | null {
  const { from: F, to: T, countFirst } = spec;
  const gap = daysBetween(F, T);
  if (gap === null || gap <= 0) return null;
  const total = gap + (countFirst ? 1 : 0);
  const pg = realPage;
  const frames: TimeFrame[] = [];
  const p0 = pg(F.year, F.month);
  if (!p0) return null;
  const terms: number[] = [];
  const countWord = countFirst ? `, counting the ${ordinal(F.day)} too` : '';
  frames.push({ say: `From ${dateSaid(F)} to ${dateSaid(T)}${countFirst ? ', counting both days' : ''}.`, page: p0, dates: [{ day: F.day, tone: 'given' }] });
  if (F.month === T.month && F.year === T.year) {
    frames.push({
      say: `Both in ${monthName(F.month)}: ${T.day} − ${F.day} is ${gap}${countFirst ? `, and 1 more for the ${ordinal(F.day)} itself` : ''}.`,
      dates: range(countFirst ? F.day : F.day + 1, T.day).map((day) => ({ day, tone: 'count' as const })),
      ledger: countFirst ? `${T.day} − ${F.day} + 1 = ${total}` : `${T.day} − ${F.day} = ${gap}`,
    });
    terms.push(total);
  } else {
    const first = p0.length - F.day + (countFirst ? 1 : 0);
    frames.push({
      say: `The rest of ${monthName(F.month)}${countWord}: ${p0.length} − ${F.day}${countFirst ? ' + 1' : ''} is ${first} days.`,
      dates: range(countFirst ? F.day : F.day + 1, p0.length).map((day) => ({ day, tone: 'count' as const })),
      ledger: countFirst ? `${p0.length} − ${F.day} + 1 = ${first}` : `${p0.length} − ${F.day} = ${first}`,
      ask: makeAsk(id, 'rest', `How many days of ${monthName(F.month)} do we count${countWord}?`, `${first}`, [`${countFirst ? first - 1 : first + 1}`, `${F.day}`, `${first + 2}`],
        `${monthName(F.month)} has ${p0.length} days. ${p0.length} − ${F.day} is ${p0.length - F.day}${countFirst ? `, and the ${ordinal(F.day)} itself makes ${first}` : ''}.`),
    });
    terms.push(first);
    let y = F.year;
    let m = F.month;
    for (let guard = 0; guard < 10; guard++) {
      m += 1;
      if (m === 13) { if (y === null) return null; m = 1; y += 1; }
      if (y === T.year && m === T.month) break;
      const p = pg(y, m);
      if (!p) return null;
      const why = m === 2 && y !== null ? ` (${februaryWhy(y)})` : '';
      frames.push({ say: `All of ${monthName(m)}: ${p.length} days${why}.`, page: p, dates: range(1, p.length).map((day) => ({ day, tone: 'count' as const })) });
      terms.push(p.length);
      if (guard === 9) return null;
    }
    const pT = pg(T.year, T.month);
    if (!pT) return null;
    frames.push({ say: `And ${monthName(T.month)}: ${T.day} days, up to the ${ordinal(T.day)}.`, page: pT, dates: range(1, T.day).map((day) => ({ day, tone: 'count' as const })) });
    terms.push(T.day);
    const sums = sumLines(terms);
    if (sums.total !== total) return null;
    sums.lines.forEach((line, i) => frames.push({ say: `${i === sums.lines.length - 1 ? 'Add them up: ' : ''}${line.replace(/ = /, ' is ').replace(/\+/g, 'plus')}.`, ledger: line }));
  }
  const answerText = `${total} days`;
  frames.push({ say: `So there are ${total} days.`, card: answerText, ring: ['card'] });
  const walk = gap;
  const check: TimeFrame[] = [{
    say: `Check: ${walk} days after ${dateSaid(F)} is ${dateSaid(T)}${countFirst ? `, and the ${ordinal(F.day)} itself makes ${total}` : ''}.`,
    ledger: `${shortDate(F)} + ${walk} days = ${shortDate(T)}`,
    tick: true,
  }];
  return scene(id, spec, `${dateText(F)} to ${dateText(T)}`, answerText, frames, check);
}

/** "20 Feb 2024": the ledger's way of writing a date (read back by the truth rules). */
export function shortDate(d: CalDate): string {
  return `${d.day} ${MONTHS[d.month - 1].slice(0, 3)}${d.year !== null ? ` ${d.year}` : ''}`;
}

/** How many of one weekday in a month: find the first, then jump in sevens. */
export function buildWeekdayCount(id: string, spec: Extract<TimeSpec, { shape: 'weekdayCount' }>): TimeScene | null {
  const { length, first, want } = spec;
  if (length < 28 || length > 31) return null;
  const f = firstWith(first, want);
  const name = W(want);
  const frames: TimeFrame[] = [
    { say: `A month of ${length} days. The 1st is a ${W(first)}.`, page: { year: null, month: 0, first, length }, dates: [{ day: 1, tone: 'given' }] },
    {
      say: f === 1 ? `The 1st itself is a ${name}.` : `Count on from the 1st to the first ${name}: it is the ${ordinal(f)}.`,
      dates: [{ day: f, tone: 'hop' }],
      ...(f > 1 ? { ledger: `1 + ${f - 1} = ${f}` } : {}),
      ask: makeAsk(id, 'first', `Which date is the first ${name}?`, `the ${ordinal(f)}`, [`the ${ordinal(f === 7 ? 6 : f + 1)}`, `the ${ordinal(f === 1 ? 2 : f - 1)}`],
        `Count on from ${W(first)} the 1st: the first ${name} is the ${ordinal(f)}.`),
    },
  ];
  let d = f;
  let count = 1;
  while (d + 7 <= length) {
    frames.push({ say: `7 days on: the ${ordinal(d + 7)}.`, dates: [{ day: d + 7, tone: 'hop' }], ledger: `${d} + 7 = ${d + 7}` });
    d += 7;
    count += 1;
  }
  frames.push({ say: `7 more would be the ${d + 7}th, past the ${ordinal(length)}. So we stop.`, ledger: `${d} + 7 = ${d + 7}` });
  const answerText = `${count} ${name}s`;
  frames.push({ say: `That makes ${count} ${name}s.`, card: answerText, ring: ['card'] });
  const wl = weeksLine(length);
  const extras = range(29, length);
  const extraDays = extras.map((day) => shiftWeekday(first, day - 1));
  const inExtras = extraDays.indexOf(want) !== -1;
  const check: TimeFrame[] = [
    {
      say: `Check: 28 days are 4 whole weeks, so every weekday comes 4 times.${extras.length > 0 ? ` The ${plural(extras.length, 'extra day is', 'extra days are')} ${extraDays.map(W).join(' and ')}.` : ''}`,
      weeks: { total: length, weeks: wl.weeks, left: wl.left },
      ledger: wl.line,
      dates: extras.map((day) => ({ day, tone: 'extra' as const })),
    },
    { say: inExtras ? `${name} is one of them, so ${name} comes 5 times.` : `${name} is not one of them, so ${name} comes 4 times.`, tick: true },
  ];
  if ((inExtras ? 5 : 4) !== count) return null;
  return scene(id, spec, `${name}s in a month of ${length} days`, answerText, frames, check);
}

/** Which weekdays come 5 times in a month: back to the 1st in sevens, then the extra days. */
export function buildFiveTimes(id: string, spec: Extract<TimeSpec, { shape: 'fiveTimes' }>): TimeScene | null {
  const { anchor: A, anchorWeekday: w } = spec;
  const p = page(A.year, A.month, A, w);
  if (!p) return null;
  const first = p.first;
  const frames: TimeFrame[] = [{ say: `${dateSaid(A).replace(/^the/, 'The')} is a ${W(w)}.`, page: p, dates: [{ day: A.day, tone: 'given' }], wheel: { from: w, at: w, steps: 0 } }];
  let d = A.day;
  while (d - 7 >= 1) {
    frames.push({ say: `Back 7 days: the ${ordinal(d - 7)} is a ${W(w)} too.`, dates: [{ day: d - 7, tone: 'hop' }], ledger: `${d} − 7 = ${d - 7}` });
    d -= 7;
  }
  if (d > 1) {
    const steps = range(1, d - 1).map((k) => `the ${ordinal(d - k)} is ${W(shiftWeekday(w, -k))}`).join(', ');
    frames.push({
      say: `Now count back to the 1st: ${steps}.`,
      wheel: { from: w, at: first, steps: d - 1, back: true },
      dates: [{ day: 1, tone: 'given' }],
      ask: makeAsk(id, 'first', `The ${ordinal(d)} is a ${W(w)}. Which day is the 1st?`, W(first), [W(shiftWeekday(first, 1)), W(shiftWeekday(first, -1))],
        `Count back ${d - 1} ${d - 1 === 1 ? 'day' : 'days'} from ${W(w)}: the 1st is a ${W(first)}.`),
    });
  }
  const wl = weeksLine(p.length);
  frames.push({
    say: `${monthName(A.month)} has ${p.length} days: 4 whole weeks and ${plural(wl.left, 'day', 'days')}. Every weekday comes 4 times; the ${plural(wl.left, 'extra day comes', 'extra days come')} 5 times.`,
    weeks: { total: p.length, weeks: wl.weeks, left: wl.left },
    ledger: wl.line,
  });
  const extras = range(29, p.length);
  const days = extras.map((day) => shiftWeekday(first, day - 1));
  frames.push({
    say: `The ${extras.map(ordinal).join(' and ')} are the same weekdays as the ${extras.map((x) => ordinal(x - 28)).join(' and ')}: ${days.map(W).join(' and ')}.`,
    dates: extras.map((day) => ({ day, tone: 'extra' as const })),
  });
  const sorted = days.slice().sort((a, b) => a - b);
  const answerText = sorted.map(W).join(' and ');
  frames.push({ say: `So ${answerText} ${sorted.length === 1 ? 'comes' : 'come'} 5 times.`, card: answerText, ring: ['card'] });
  const one = days[0];
  const list = range(0, 4).map((k) => 1 + mod7(one - first) + 7 * k);
  const check: TimeFrame[] = [{
    say: `Check: the ${W(one)}s are the ${list.map(ordinal).join(', ')}: 5 of them.`,
    dates: list.map((day) => ({ day, tone: 'answer' as const })),
    tick: true,
  }];
  return scene(id, spec, `${dateText(A)} is a ${W(w)}`, answerText, frames, check);
}

function mod7(n: number): number {
  return ((n % 7) + 7) % 7;
}
