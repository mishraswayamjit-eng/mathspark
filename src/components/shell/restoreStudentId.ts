'use client';

import { logError } from '@/lib/logger';
import type { StudentBootstrap } from '@/lib/student/types';

// Pages used to decide "signed out" from localStorage alone. iOS can clear
// localStorage while the child's 30-day session cookie is still valid, and the
// child was then sent to /start, where a second account could be made. The
// cookie is the truth: when the stored id is missing, ask the signed-in session
// before deciding, and put the child back on this device if there is one.

/** Who is signed in, as far as this device can tell. */
export type StudentIdResult =
  | { status: 'signed-in'; id: string }
  | { status: 'signed-out' }
  /** The server could not be asked (offline or a hiccup). Do not redirect. */
  | { status: 'unknown' };

/** Write the signed-in child back into this device's storage. */
export function rememberStudentOnDevice(student: StudentBootstrap): void {
  try {
    localStorage.setItem('mathspark_student_id', student.id);
    localStorage.setItem('mathspark_student_name', student.name);
    localStorage.setItem('mathspark_student_grade', String(student.grade));
  } catch {
    // Storage blocked: the session cookie still works without it.
  }
}

function readStoredId(): string | null {
  try {
    return localStorage.getItem('mathspark_student_id');
  } catch {
    return null;
  }
}

/**
 * The signed-in child's id. Order: this device's stored id, then the child the
 * app shell loaded on the server (`useStudent().student`), then a fresh ask of
 * the session (`/api/home?shell=1`). Only a 401/404 from the server counts as
 * signed out.
 */
export async function resolveStudentId(shellStudent: StudentBootstrap | null): Promise<StudentIdResult> {
  const stored = readStoredId();
  if (stored) return { status: 'signed-in', id: stored };

  if (shellStudent && shellStudent.id) {
    rememberStudentOnDevice(shellStudent);
    return { status: 'signed-in', id: shellStudent.id };
  }

  try {
    const res = await fetch('/api/home?shell=1', { cache: 'no-store' });
    if (res.status === 401 || res.status === 404) return { status: 'signed-out' };
    if (!res.ok) return { status: 'unknown' };
    const body = (await res.json()) as { student?: StudentBootstrap } | null;
    if (body && body.student && typeof body.student.id === 'string' && body.student.id) {
      rememberStudentOnDevice(body.student);
      return { status: 'signed-in', id: body.student.id };
    }
    return { status: 'unknown' };
  } catch (err) {
    logError('[restoreStudentId] could not ask who is signed in', err);
    return { status: 'unknown' };
  }
}
