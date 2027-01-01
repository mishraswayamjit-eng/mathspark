// The Daily Challenge plan for the grades whose challenge is built from the
// question bank (Grades 3, 4 and 5).
//
// The plan (src/data/dailyChallenge/plan.json, written by
// `python -X utf8 scripts/daily/build.py`) holds question IDS only: for each
// grade, 366 days of primary ids followed by reserve ids. Nothing in it is an
// answer: the text, options, key, hints and steps are read from the database
// when the challenge is served and when it is marked (src/lib/dailyBank.ts).
//
// Pure: no database. Server only by habit (the plan is about 140 KB): the
// browser never needs it.

import plan from '@/data/dailyChallenge/plan.json';

interface DailyPlanFile {
  primaryPerDay: number;
  reservePerDay: number;
  grades: Record<string, string[][]>;
}

const PLAN = plan as unknown as DailyPlanFile;

/** Questions in a full Daily Challenge. */
export const DAILY_QUESTIONS = PLAN.primaryPerDay;

/**
 * The fewest questions a day is still served with when some of its questions
 * and all its reserves cannot be served. Below this the child is told to come
 * back tomorrow.
 */
export const DAILY_MIN_QUESTIONS = 3;

/** True when this grade's Daily Challenge is built from the question bank. */
export function isBankDailyGrade(grade: number): boolean {
  return Object.prototype.hasOwnProperty.call(PLAN.grades, String(grade));
}

/** The grades whose Daily Challenge is built from the question bank. */
export function bankDailyGrades(): number[] {
  return Object.keys(PLAN.grades).map(Number).sort((a, b) => a - b);
}

/**
 * The ids planned for a grade on a day of the year (1 January = 1), primaries
 * first, then reserves, in the order they are tried. Null when the grade has no
 * plan. Day 366 is played only in a leap year; a plan always holds 366 days.
 */
export function dailyPlanIds(grade: number, dayOfYear: number): string[] | null {
  if (!isBankDailyGrade(grade)) return null;
  const days = PLAN.grades[String(grade)];
  if (!Array.isArray(days) || days.length === 0) return null;
  const index = ((((Math.floor(dayOfYear) - 1) % days.length) + days.length) % days.length);
  const ids = days[index];
  return Array.isArray(ids) ? ids.slice() : null;
}

/**
 * The questions to serve, in plan order: each planned id that `servable` holds,
 * until `count` are found. A primary that cannot be served is thereby replaced by
 * the next reserve. Returns fewer than `count` when not enough can be served.
 */
export function chooseServable<T>(plannedIds: ReadonlyArray<string>, servable: ReadonlyMap<string, T>, count: number): T[] {
  const out: T[] = [];
  const seen = new Set<string>();
  for (let i = 0; i < plannedIds.length && out.length < count; i++) {
    const id = plannedIds[i];
    if (seen.has(id)) continue;
    seen.add(id);
    const row = servable.get(id);
    if (row !== undefined) out.push(row);
  }
  return out;
}

/** FNV-1a, 32 bits, as 8 hex digits. */
function shortHash(text: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, '0');
}

/**
 * The id of a served bank challenge: grade, day and a short hash of the
 * question ids actually served. If the set changes between showing and marking
 * (a reserve took a question's place after a deploy), the id changes and the
 * finish is refused as stale rather than marked against other questions.
 * At most 19 characters.
 */
export function bankChallengeId(grade: number, dayOfYear: number, servedIds: ReadonlyArray<string>): string {
  const day = String(Math.floor(dayOfYear)).padStart(3, '0');
  return `DC_G${grade}_D${day}_${shortHash(servedIds.join(','))}`;
}
