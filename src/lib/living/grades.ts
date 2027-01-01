/**
 * Which grades Living Maths is open to: the pure part of the `LIVING_GRADES` switch.
 *
 * The switch itself is read in one place, beside the `LIVING_MATHS` kill switch
 * (`livingGrades()` in ./fromLesson.ts). This file only parses its value and answers
 * "is this grade open?", so screens in the browser can use it with a list the server
 * gave them. No environment, no React, no database.
 *
 * `LIVING_GRADES` is a comma-separated list of grades, for example `5` or `5,4`.
 *   - Unset or blank: `5` (Grade 5 only, as before the switch existed).
 *   - Anything that is not a grade Living Maths knows (KNOWN_LIVING_GRADES) is ignored,
 *     as are spaces and repeats. A value with no known grade in it at all also means `5`:
 *     a typo must never switch Grade 5 off. To switch Living Maths off, use LIVING_MATHS=off.
 */

/** Grades with boards to serve them: Grade 5's own chapters, Grade 4 by borrowing (./borrowed.ts). */
export const KNOWN_LIVING_GRADES: readonly number[] = [4, 5];

/** The grades open when `LIVING_GRADES` is unset. */
export const DEFAULT_LIVING_GRADES: readonly number[] = [5];

/** `LIVING_GRADES` as a list of known grades, smallest first, each once. */
export function parseLivingGrades(raw: string | null | undefined): number[] {
  const found = new Set<number>();
  for (const part of (raw ?? '').split(',')) {
    const t = part.trim();
    if (!/^\d+$/.test(t)) continue;
    const g = Number(t);
    if (KNOWN_LIVING_GRADES.indexOf(g) !== -1) found.add(g);
  }
  if (found.size === 0) return [...DEFAULT_LIVING_GRADES];
  return Array.from(found).sort((a, b) => a - b);
}

/** True when Living Maths is open to this grade (a child's grade, or null while it is not known). */
export function livingOpenTo(grade: number | null | undefined, grades: readonly number[] = DEFAULT_LIVING_GRADES): boolean {
  return typeof grade === 'number' && grades.indexOf(grade) !== -1;
}

/**
 * What the server tells a screen in the browser about Living Maths: the grades it is open to
 * and, for each, how many questions have an animated explanation. Null when it is switched off.
 */
export interface LivingByGrade {
  grades: number[];
  served: Record<number, number>;
}

/** The count for a child's grade, or null (grade not known, not open, or none). */
export function livingServedFor(living: LivingByGrade | null | undefined, grade: number | null | undefined): number | null {
  if (!living || !livingOpenTo(grade, living.grades)) return null;
  const n = living.served[grade as number];
  return typeof n === 'number' ? n : null;
}

/** A topic-tree node's grade from its id ("gr4_fractions" → 4), or null. */
export function gradeOfNode(node: string): number | null {
  const m = /^gr(\d+)_/.exec(node);
  return m ? Number(m[1]) : null;
}

/** "Grade 5", "Grade 4 and Grade 5": the open grades as a child reads them. */
export function gradesLabel(grades: readonly number[]): string {
  const names = grades.map((g) => `Grade ${g}`);
  if (names.length <= 1) return names.join('');
  return `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
}
