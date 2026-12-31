import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/db';
import { checkRateLimit } from '@/lib/rateLimit';
import { logError } from '@/lib/logger';
import { validateBody, ValidationError } from '@/lib/validateBody';
import { parseChildEdit } from '@/lib/parent/childEdit';
import { requireParentUnlock } from '@/lib/parent/unlock';
import bcrypt from 'bcryptjs';

// PATCH /api/parent/children/[childId]
// The owning parent changes one of their children. Two kinds of change, each
// with its own rate limit, never mixed in one request:
//
//   { pin: "1234" }                  set (or replace) the child's 4-digit PIN.
//     This is how a child added from the parent dashboard gets a PIN in the
//     first place, and how a forgotten PIN is recovered. The old PIN is not
//     needed: being signed in as the owning parent is the proof.
//   { name?: "Meera", grade?: 5 }    "Edit" on the dashboard: the first name
//     and/or the grade (one of CHILD_GRADES). At least one is needed.
//
// Ownership is enforced atomically by updateMany (same pattern as DELETE below):
// a child who is not this parent's, or was removed, is "not found".
// Both (and DELETE) are the grown-up area: 403 { code: 'parent_locked' } until
// the parent password has been typed again (src/lib/parent/unlock.ts).
export async function PATCH(
  req: Request,
  { params }: { params: { childId: string } },
) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  const locked = await requireParentUnlock(session.user.id);
  if (locked) return locked;

  const { childId } = params;
  if (typeof childId !== 'string' || childId.length === 0 || childId.length > 50) {
    return NextResponse.json({ error: 'Invalid child ID' }, { status: 400 });
  }

  let rawBody: unknown;
  try {
    rawBody = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }
  const isPinChange =
    typeof rawBody === 'object' && rawBody !== null && !Array.isArray(rawBody) && 'pin' in rawBody;

  // Rate limits: 10 PIN changes, 20 edits per parent per hour.
  const allowed = isPinChange
    ? checkRateLimit(`set-child-pin:${session.user.id}`, 10, 3_600_000)
    : checkRateLimit(`edit-child:${session.user.id}`, 20, 3_600_000);
  if (!allowed) {
    return NextResponse.json({ error: 'Too many requests.' }, { status: 429 });
  }

  try {
    if (isPinChange) {
      const body = validateBody<{ pin: string; name?: unknown; grade?: unknown }>(rawBody, { pin: 'string' });
      if (body.name !== undefined || body.grade !== undefined) {
        return NextResponse.json({ error: 'Change the PIN on its own.' }, { status: 400 });
      }
      if (!/^\d{4}$/.test(body.pin)) {
        return NextResponse.json({ error: 'PIN must be exactly 4 digits.' }, { status: 400 });
      }

      const pinHash = await bcrypt.hash(body.pin, 10);
      const { count } = await prisma.student.updateMany({
        where: { id: childId, parentId: session.user.id, deletedAt: null },
        data:  { pinHash },
      });
      if (count === 0) {
        return NextResponse.json({ error: 'Child not found' }, { status: 404 });
      }
      return NextResponse.json({ success: true });
    }

    const body = validateBody<{ name?: string | null; grade?: number | null }>(
      rawBody,
      { name: 'string?', grade: 'number?' },
    );
    const parsed = parseChildEdit(body);
    if (!parsed.ok) {
      return NextResponse.json({ error: parsed.error }, { status: 400 });
    }

    const { count } = await prisma.student.updateMany({
      where: { id: childId, parentId: session.user.id, deletedAt: null },
      data:  parsed.edit,
    });
    if (count === 0) {
      return NextResponse.json({ error: 'Child not found' }, { status: 404 });
    }
    return NextResponse.json({ success: true, ...parsed.edit });
  } catch (err) {
    if (err instanceof ValidationError) {
      return NextResponse.json({ error: err.message }, { status: 400 });
    }
    logError('[parent/children PATCH]', err);
    return NextResponse.json({ error: "We couldn't finish that. Please try again." }, { status: 500 });
  }
}

// DELETE /api/parent/children/[childId] — soft-delete a child the parent owns
export async function DELETE(
  _req: Request,
  { params }: { params: { childId: string } },
) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  const locked = await requireParentUnlock(session.user.id);
  if (locked) return locked;

  // Rate limit: 20 deletions per parent per hour
  if (!checkRateLimit(`delete-child:${session.user.id}`, 20, 3_600_000)) {
    return NextResponse.json({ error: 'Too many requests.' }, { status: 429 });
  }

  try {
    const { childId } = params;

    if (typeof childId !== 'string' || childId.length === 0 || childId.length > 50) {
      return NextResponse.json({ error: 'Invalid child ID' }, { status: 400 });
    }

    // Soft-delete only if the child belongs to this parent and isn't already deleted.
    // updateMany enforces ownership atomically and returns a count we can check.
    const { count } = await prisma.student.updateMany({
      where: { id: childId, parentId: session.user.id, deletedAt: null },
      data:  { deletedAt: new Date() },
    });

    if (count === 0) {
      return NextResponse.json({ error: 'Child not found' }, { status: 404 });
    }

    return NextResponse.json({ success: true });
  } catch (err) {
    logError('[parent/children DELETE]', err);
    return NextResponse.json({ error: "We couldn't finish that. Please try again." }, { status: 500 });
  }
}
