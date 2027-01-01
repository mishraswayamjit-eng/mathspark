import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/db';
import { validateBody, ValidationError } from '@/lib/validateBody';
import { checkRateLimit } from '@/lib/rateLimit';
import { logError } from '@/lib/logger';
import { isChildGrade } from '@/lib/parent/childEdit';
import { secondEmailForNewChild } from '@/lib/parent/signInEmails';
import { isParentUnlocked, requireParentUnlock } from '@/lib/parent/unlock';
import { ACCOUNT_CHILD_LIMIT } from '@/lib/billing/plans';
import { paymentsOn } from '@/lib/billing/paymentsMode';
import { entitlementsForFamily } from '@/lib/billing/loadEntitlements';
import { ADD_CHILD_BLOCKED_CODE, canAddChild } from '@/lib/billing/addChild';

const NO_STORE = { 'Cache-Control': 'private, no-store' };

// GET /api/parent/children — list parent's children
//   Locked (src/lib/parent/unlock.ts): only what "Who's practising?" needs, each
//   child's id, first name and grade, and `locked: true`. The picker is for the
//   whole family, so it needs no password.
//   Unlocked: the details the Manage children cards show.
export async function GET() {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    if (!(await isParentUnlocked(session.user.id))) {
      const kids = await prisma.student.findMany({
        where: { parentId: session.user.id, deletedAt: null },
        select: { id: true, name: true, grade: true },
        orderBy: { createdAt: 'asc' },
      });
      return NextResponse.json({ children: kids, locked: true }, { headers: NO_STORE });
    }

    const rows = await prisma.student.findMany({
      where: { parentId: session.user.id, deletedAt: null },
      select: {
        pinHash:                 true,
        id:                      true,
        name:                    true,
        grade:                   true,
        createdAt:               true,
        subscriptionId:          true,
        dailyUsageMinutes:       true,
        lastActiveDate:          true,
        aiChatMessagesUsedToday: true,
        subscription: {
          select: { name: true, tier: true, dailyLimitMinutes: true, aiChatDailyLimit: true },
        },
      },
      orderBy: { createdAt: 'asc' },
    });

    // The hash never leaves the server; the dashboard only needs to know
    // whether a PIN has been set.
    const children = rows.map(({ pinHash, ...child }) => ({ ...child, hasPin: Boolean(pinHash) }));

    return NextResponse.json({ children, locked: false }, { headers: NO_STORE });
  } catch (err) {
    logError('[parent/children GET]', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

// POST /api/parent/children — add a child (grown-up area: needs the parent lock open)
export async function POST(req: Request) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  const locked = await requireParentUnlock(session.user.id);
  if (locked) return locked;

  // Rate limit: 10 child additions per parent per hour
  if (!checkRateLimit(`add-child:${session.user.id}`, 10, 3_600_000)) {
    return NextResponse.json({ error: 'Too many requests.' }, { status: 429 });
  }

  try {
    const { name, grade } = validateBody<{ name: string; grade?: number }>(
      await req.json(),
      { name: 'string', grade: 'number?' },
    );
    if (!name?.trim()) {
      return NextResponse.json({ error: 'Child name is required.' }, { status: 400 });
    }
    if (!isChildGrade(grade)) {
      return NextResponse.json({ error: 'Grade must be between 2 and 9.' }, { status: 400 });
    }

    const count = await prisma.student.count({ where: { parentId: session.user.id, deletedAt: null } });
    if (count >= ACCOUNT_CHILD_LIMIT) {
      return NextResponse.json({ error: `Maximum ${ACCOUNT_CHILD_LIMIT} children per account.` }, { status: 400 });
    }

    // With payments on, the family's plan must have a free place
    // (src/lib/billing/addChild.ts). Paused children (outside the plan) do not
    // take a place, so the family's own count of active children is used. 402
    // with a kind note, never a fault: the page shows what would make room and
    // leads to "Your plan". With payments off (the default) this is skipped and
    // adding a child works as it always has.
    if (paymentsOn()) {
      const ent = await entitlementsForFamily(session.user.id, count);
      const gate = canAddChild(ent, ent.children.active);
      if (!gate.allowed) {
        return NextResponse.json(
          { error: gate.block.title, code: ADD_CHILD_BLOCKED_CODE, block: gate.block },
          { status: 402, headers: NO_STORE },
        );
      }
    }

    // A second grown-up's email set on the brothers and sisters (the "Sign-in
    // emails" card) is given to the new child too, so it signs them all in.
    const owner = await prisma.parent.findUnique({
      where:  { id: session.user.id },
      select: { email: true, children: { where: { deletedAt: null }, select: { parentEmail: true } } },
    });
    const secondEmail = owner ? secondEmailForNewChild(owner.email, owner.children.map((c) => c.parentEmail)) : null;

    const child = await prisma.student.create({
      data: {
        name:     name.trim().slice(0, 60),
        grade,
        parentId: session.user.id,
        ...(secondEmail ? { parentEmail: secondEmail } : {}),
      },
    });

    return NextResponse.json({ id: child.id, name: child.name, grade: child.grade }, { status: 201 });
  } catch (err) {
    if (err instanceof ValidationError) {
      return NextResponse.json({ error: err.message }, { status: 400 });
    }
    logError('[parent/children POST]', err);
    return NextResponse.json({ error: "We couldn't finish that. Please try again." }, { status: 500 });
  }
}
