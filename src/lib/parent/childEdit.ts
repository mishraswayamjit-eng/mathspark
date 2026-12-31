// What a parent may change about a child from the parent dashboard ("Edit"):
// the first name and the grade. Pure, so the route and its tests share it.
// The PIN is changed through the same route but on its own path (see
// src/app/api/parent/children/[childId]/route.ts).

/** The grades a parent can pick when adding or editing a child. */
export const CHILD_GRADES: readonly number[] = [2, 3, 4, 5, 6, 7, 8, 9];

/** The longest first name kept (the same cut as adding a child). */
export const CHILD_NAME_MAX = 60;

export interface ChildEdit {
  name?: string;
  grade?: number;
}

export type ChildEditResult = { ok: true; edit: ChildEdit } | { ok: false; error: string };

export function isChildGrade(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && CHILD_GRADES.includes(value);
}

/**
 * Checks an edit whose field types validateBody has already checked
 * (`name: 'string?'`, `grade: 'number?'`). At least one field must be given;
 * a name is trimmed and must not be blank; a grade must be one of CHILD_GRADES.
 */
export function parseChildEdit(body: { name?: string | null; grade?: number | null }): ChildEditResult {
  const edit: ChildEdit = {};

  if (body.name !== undefined && body.name !== null) {
    const name = body.name.trim().slice(0, CHILD_NAME_MAX).trim();
    if (!name) return { ok: false, error: 'Child name is required.' };
    edit.name = name;
  }

  if (body.grade !== undefined && body.grade !== null) {
    if (!isChildGrade(body.grade)) return { ok: false, error: 'Grade must be a whole number from 2 to 9.' };
    edit.grade = body.grade;
  }

  if (edit.name === undefined && edit.grade === undefined) {
    return { ok: false, error: 'Nothing to change.' };
  }
  return { ok: true, edit };
}
