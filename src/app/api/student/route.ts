import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import {
  PARENT_EMAIL_EMPTY_LINE, PARENT_EMAIL_LOCKED_LINE, PARENT_EMAIL_PIN_LINE, PARENT_EMAIL_PIN_NOT_RIGHT_LINE,
  PARENT_EMAIL_SELECT, belongsToParentAccount, childMayAddParentEmail,
} from '@/lib/parentEmail';
import { noteParentEmailChanged } from '@/lib/shareEmailGuard';
import {
  GRADE_BY_GROWN_UP_CODE, GRADE_LOCKED_LINE, GRADE_ON_ITS_OWN_LINE, GRADE_PIN_LINE, GRADE_PIN_NOT_RIGHT_LINE,
} from '@/lib/student/gradeChange';
import { isClean } from '@/lib/profanityFilter';
import { getAuthenticatedStudentId } from '@/lib/studentAuth';
import { validateBody, ValidationError } from '@/lib/validateBody';
import { checkRateLimit } from '@/lib/rateLimit';
import { logError } from '@/lib/logger';
import bcrypt from 'bcryptjs';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const HEX_COLOR_RE = /^#[0-9a-fA-F]{3}([0-9a-fA-F]{3})?$/;

/** Not linked to a live parent account (none, or it was closed): the condition for a child to set the parent email. */
const NOT_LINKED = { OR: [{ parentId: null }, { parent: { is: { deletedAt: { not: null } } } }] };

// Keep a sanitized string: trim, cap length. Empty → null.
function cleanStr(v: string, max: number): string | null {
  const t = v.trim().slice(0, max);
  return t || null;
}

// PATCH /api/student — update mutable student fields
export async function PATCH(req: Request) {
  try {
    const studentId = await getAuthenticatedStudentId();
    if (!studentId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // Settings are saved one tap at a time, so this is generous.
    if (!checkRateLimit(`student-patch:${studentId}`, 60, 60_000)) {
      return NextResponse.json({ error: 'Too many changes at once. Please wait a moment.' }, { status: 429 });
    }

    let rawBody: unknown;
    try {
      rawBody = await req.json();
    } catch {
      return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
    }

    const body = validateBody<{
      parentEmail?: string;
      parentWhatsApp?: string;
      name?: string;
      displayName?: string;
      avatarColor?: string;
      hiddenFromLeaderboard?: boolean;
      grade?: number;
      examName?: string;
      examDate?: string;
      targetScore?: number;
      dailyGoalMins?: number;
      sessionLengthMins?: number;
      focusTopics?: unknown[];
      confidentTopics?: unknown[];
      city?: string;
      preferredPracticeTime?: string;
      pin?: string;
      currentPin?: string;
    }>(rawBody, {
      parentEmail: 'string?', parentWhatsApp: 'string?', name: 'string?',
      displayName: 'string?', avatarColor: 'string?', hiddenFromLeaderboard: 'boolean?',
      grade: 'number?', examName: 'string?', examDate: 'string?', targetScore: 'number?',
      dailyGoalMins: 'number?', sessionLengthMins: 'number?',
      focusTopics: 'array?', confidentTopics: 'array?',
      city: 'string?', preferredPracticeTime: 'string?', pin: 'string?', currentPin: 'string?',
    });

    const data: Record<string, unknown> = {};

    // PIN update — must be exactly 4 digits. Clearing is NOT allowed: a PIN is
    // mandatory, so an account can only ever change to a new valid PIN.
    if (typeof body.pin !== 'undefined' && body.pin !== null) {
      if (typeof body.pin !== 'string' || !/^\d{4}$/.test(body.pin)) {
        return NextResponse.json({ error: 'PIN must be exactly 4 digits' }, { status: 400 });
      }
      // Changing a PIN needs the current one: a session left open on a shared
      // device must not be enough to lock the real owner out. A parent can set
      // a new PIN from the parent dashboard when it is forgotten.
      const current = await prisma.student.findUnique({
        where:  { id: studentId },
        select: { pinHash: true },
      });
      if (!current) {
        return NextResponse.json({ error: 'Student not found' }, { status: 404 });
      }
      if (current.pinHash) {
        if (!checkRateLimit(`student-pin:${studentId}`, 8, 15 * 60_000)) {
          return NextResponse.json(
            { error: 'Too many tries. Take a short break and try again in a few minutes.' },
            { status: 429 },
          );
        }
        const currentPin = typeof body.currentPin === 'string' ? body.currentPin : '';
        const matches = currentPin ? await bcrypt.compare(currentPin, current.pinHash) : false;
        if (!matches) {
          return NextResponse.json(
            { error: "That PIN didn't match — let's try again!", requiresCurrentPin: true },
            { status: 403 },
          );
        }
      }
      data.pinHash = await bcrypt.hash(body.pin, 10);
    }

    // The parent email from a child session (src/lib/parentEmail.ts):
    //   - linked to a parent account: never (a grown-up changes it, 403);
    //   - not linked and none on record: the child may add one;
    //   - not linked with one on record: the child may change it after typing
    //     their own 4-digit PIN again (`currentPin`; every try counts against
    //     the same limit as changing the PIN). Never cleared.
    // The write is conditional on the state that was checked (one query, see
    // the end), so two requests at once cannot both pass the check.
    let parentEmailGuard: Record<string, unknown> | null = null;
    let previousParentEmail: string | null = null;
    if (typeof body.parentEmail !== 'undefined') {
      if (!(body.parentEmail ?? '').trim()) {
        return NextResponse.json({ error: PARENT_EMAIL_EMPTY_LINE }, { status: 400 });
      }
      const onRecord = await prisma.student.findUnique({
        where:  { id: studentId },
        select: { ...PARENT_EMAIL_SELECT, pinHash: true },
      });
      if (!onRecord) {
        return NextResponse.json({ error: 'Student not found' }, { status: 404 });
      }
      if (belongsToParentAccount(onRecord)) {
        return NextResponse.json({ error: PARENT_EMAIL_LOCKED_LINE }, { status: 403 });
      }
      if (childMayAddParentEmail(onRecord)) {
        // Adding: only while there is still none.
        parentEmailGuard = { AND: [{ OR: [{ parentEmail: null }, { parentEmail: '' }] }, NOT_LINKED] };
      } else {
        if (!checkRateLimit(`student-pin:${studentId}`, 8, 15 * 60_000)) {
          return NextResponse.json(
            { error: 'Too many tries. Take a short break and try again in a few minutes.' },
            { status: 429 },
          );
        }
        const currentPin = typeof body.currentPin === 'string' ? body.currentPin : '';
        if (!currentPin) {
          return NextResponse.json({ error: PARENT_EMAIL_PIN_LINE, requiresCurrentPin: true }, { status: 403 });
        }
        const matches = onRecord.pinHash && /^\d{4}$/.test(currentPin)
          ? await bcrypt.compare(currentPin, onRecord.pinHash)
          : false;
        if (!matches) {
          return NextResponse.json({ error: PARENT_EMAIL_PIN_NOT_RIGHT_LINE, requiresCurrentPin: true }, { status: 403 });
        }
        // Changing: only the address that was checked, and still not linked.
        parentEmailGuard = { AND: [{ parentEmail: onRecord.parentEmail }, NOT_LINKED] };
        previousParentEmail = (onRecord.parentEmail ?? '').trim().toLowerCase();
      }
    }

    // The grade from a child session (src/lib/student/gradeChange.ts):
    //   - linked to a parent account: never (the grown-up changes it in the
    //     parent area, 403);
    //   - signed up alone: only after typing their own 4-digit PIN again
    //     (`currentPin`; every try counts against the same limit as changing
    //     the PIN). A child with no PIN on record cannot change it.
    // On its own: never with a PIN or parent email change, which read
    // `currentPin` for their own checks. The write is conditional on the child
    // still not being linked (see the end), so a parent linking the child
    // between the check and the write wins.
    let gradeGuard: Record<string, unknown> | null = null;
    if (typeof body.grade !== 'undefined' && body.grade !== null) {
      if (Math.floor(body.grade) !== body.grade || body.grade < 2 || body.grade > 9) {
        return NextResponse.json({ error: 'Grade must be a whole number from 2 to 9.' }, { status: 400 });
      }
      if (typeof body.pin !== 'undefined' || typeof body.parentEmail !== 'undefined') {
        return NextResponse.json({ error: GRADE_ON_ITS_OWN_LINE }, { status: 400 });
      }
      const onRecord = await prisma.student.findUnique({
        where:  { id: studentId },
        select: { ...PARENT_EMAIL_SELECT, pinHash: true },
      });
      if (!onRecord) {
        return NextResponse.json({ error: 'Student not found' }, { status: 404 });
      }
      if (belongsToParentAccount(onRecord)) {
        return NextResponse.json({ error: GRADE_LOCKED_LINE, code: GRADE_BY_GROWN_UP_CODE }, { status: 403 });
      }
      if (!checkRateLimit(`student-pin:${studentId}`, 8, 15 * 60_000)) {
        return NextResponse.json(
          { error: 'Too many tries. Take a short break and try again in a few minutes.' },
          { status: 429 },
        );
      }
      const currentPin = typeof body.currentPin === 'string' ? body.currentPin : '';
      if (!currentPin) {
        return NextResponse.json({ error: GRADE_PIN_LINE, requiresCurrentPin: true }, { status: 403 });
      }
      const matches = onRecord.pinHash && /^\d{4}$/.test(currentPin)
        ? await bcrypt.compare(currentPin, onRecord.pinHash)
        : false;
      if (!matches) {
        return NextResponse.json({ error: GRADE_PIN_NOT_RIGHT_LINE, requiresCurrentPin: true }, { status: 403 });
      }
      gradeGuard = NOT_LINKED;
    }

    // parentEmail is an email *sink* (weekly reports are sent here) — it must be a
    // valid, length-bounded address, never arbitrary free text.
    if (typeof body.parentEmail !== 'undefined') {
      const email = (body.parentEmail ?? '').trim().toLowerCase().slice(0, 254);
      if (!EMAIL_RE.test(email)) {
        return NextResponse.json({ error: 'Enter a valid parent email address.' }, { status: 400 });
      }
      data.parentEmail = email;
    }
    if (typeof body.parentWhatsApp !== 'undefined') {
      const wa = (body.parentWhatsApp ?? '').replace(/[^\d+\s-]/g, '').trim().slice(0, 20);
      data.parentWhatsApp = wa || null;
    }
    if (typeof body.name !== 'undefined') {
      const n = (body.name ?? '').trim().slice(0, 50);
      if (n) data.name = n;
    }
    if (typeof body.avatarColor !== 'undefined') {
      if (!HEX_COLOR_RE.test(body.avatarColor ?? '')) {
        return NextResponse.json({ error: 'Invalid avatar color.' }, { status: 400 });
      }
      data.avatarColor = body.avatarColor;
    }
    if (typeof body.hiddenFromLeaderboard === 'boolean') data.hiddenFromLeaderboard = body.hiddenFromLeaderboard;
    // Checked above (range, on its own, not linked, the child's PIN).
    if (gradeGuard) data.grade = body.grade;
    if (typeof body.examName !== 'undefined') data.examName = cleanStr(body.examName ?? '', 100);
    if (typeof body.examDate !== 'undefined') {
      if (body.examDate) {
        const d = new Date(body.examDate);
        if (isNaN(d.getTime())) {
          return NextResponse.json({ error: 'Invalid exam date.' }, { status: 400 });
        }
        data.examDate = d;
      } else {
        data.examDate = null;
      }
    }
    if (typeof body.targetScore !== 'undefined') {
      data.targetScore = body.targetScore == null ? null : Math.max(0, Math.min(1000, Math.round(body.targetScore)));
    }
    if (typeof body.dailyGoalMins !== 'undefined' && body.dailyGoalMins > 0) {
      data.dailyGoalMins = Math.min(600, Math.round(body.dailyGoalMins));
    }
    if (typeof body.sessionLengthMins !== 'undefined' && body.sessionLengthMins > 0) {
      data.sessionLengthMins = Math.min(600, Math.round(body.sessionLengthMins));
    }
    if (typeof body.focusTopics !== 'undefined') {
      const list = (body.focusTopics ?? []).filter((t): t is string => typeof t === 'string').slice(0, 50).map((t) => t.slice(0, 50));
      data.focusTopics = JSON.stringify(list);
    }
    if (typeof body.confidentTopics !== 'undefined') {
      const list = (body.confidentTopics ?? []).filter((t): t is string => typeof t === 'string').slice(0, 50).map((t) => t.slice(0, 50));
      data.confidentTopics = JSON.stringify(list);
    }
    if (typeof body.city !== 'undefined') data.city = cleanStr(body.city ?? '', 100);
    if (typeof body.preferredPracticeTime !== 'undefined') data.preferredPracticeTime = cleanStr(body.preferredPracticeTime ?? '', 50);

    if (typeof body.displayName !== 'undefined') {
      const trimmed = (body.displayName ?? '').trim().slice(0, 20);
      if (trimmed && !isClean(trimmed)) {
        return NextResponse.json({ error: 'Display name contains inappropriate content.' }, { status: 422 });
      }
      if (trimmed) {
        const taken = await prisma.student.findFirst({
          where:  { displayName: trimmed, id: { not: studentId } },
          select: { id: true },
        });
        if (taken) {
          return NextResponse.json({ error: 'That name is already taken — try adding a number or emoji!' }, { status: 409 });
        }
      }
      data.displayName = trimmed || null;
    }

    if (Object.keys(data).length === 0) {
      return NextResponse.json({ error: 'No fields to update' }, { status: 400 });
    }

    if (parentEmailGuard) {
      // One conditional write: nothing changes unless the parent email is still
      // in the state checked above (and the account is still not linked).
      const { count } = await prisma.student.updateMany({
        where: { id: studentId, deletedAt: null, ...parentEmailGuard },
        data,
      });
      if (count === 0) {
        return NextResponse.json({ error: PARENT_EMAIL_LOCKED_LINE }, { status: 403 });
      }
      // Starts the 24-hour wait before emails go to a new address (src/lib/shareEmailGuard.ts).
      if (data.parentEmail !== previousParentEmail) noteParentEmailChanged(studentId);
      return NextResponse.json({ success: true });
    }

    if (gradeGuard) {
      // One conditional write: nothing changes if the child was linked to a
      // parent account after the check above.
      const { count } = await prisma.student.updateMany({
        where: { id: studentId, deletedAt: null, ...gradeGuard },
        data,
      });
      if (count === 0) {
        return NextResponse.json({ error: GRADE_LOCKED_LINE, code: GRADE_BY_GROWN_UP_CODE }, { status: 403 });
      }
      return NextResponse.json({ success: true });
    }

    await prisma.student.update({ where: { id: studentId }, data });
    return NextResponse.json({ success: true });
  } catch (err) {
    if (err instanceof ValidationError) {
      return NextResponse.json({ error: err.message }, { status: 400 });
    }
    logError('[student] error:', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
