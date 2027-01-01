import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/db';
import { checkRateLimit } from '@/lib/rateLimit';
import { logError } from '@/lib/logger';
import { requireParentUnlock } from '@/lib/parent/unlock';
import {
  CHATS_PAGE_SIZE, CHATS_READS_PER_HOUR, firstLineOf, isChatId, pageOf, readCursor, type ChildChatsPage,
} from '@/lib/parent/childChats';

export const dynamic = 'force-dynamic';

const NO_STORE = { 'Cache-Control': 'private, no-store' };

// GET /api/parent/children/[childId]/chats?cursor=<last chat id>
// One child's Sparky chats for their parent, newest first, CHATS_PAGE_SIZE at a
// time (src/lib/parent/childChats.ts). Read only. Needs the parent session, the
// parent lock open (403 { code: 'parent_locked' } while locked) and the child to
// be this parent's own: any other child, or a removed one, is "not found".
export async function GET(
  req: Request,
  { params }: { params: { childId: string } },
) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  const parentId = session.user.id;
  const locked = await requireParentUnlock(parentId);
  if (locked) return locked;

  if (!checkRateLimit(`parent-chats:${parentId}`, CHATS_READS_PER_HOUR, 3_600_000)) {
    return NextResponse.json({ error: 'Too many requests.' }, { status: 429 });
  }

  const { childId } = params;
  if (!isChatId(childId)) {
    return NextResponse.json({ error: 'Invalid child ID' }, { status: 400 });
  }
  const cursor = readCursor(new URL(req.url).searchParams.get('cursor'));
  if (!cursor.ok) {
    return NextResponse.json({ error: 'Invalid cursor' }, { status: 400 });
  }

  try {
    // Ownership: only this parent's own child, not removed.
    const child = await prisma.student.findFirst({
      where: { id: childId, parentId, deletedAt: null },
      select: { id: true, name: true },
    });
    if (!child) {
      return NextResponse.json({ error: 'Child not found' }, { status: 404, headers: NO_STORE });
    }

    const rows = await prisma.conversationSession.findMany({
      // Chats with at least one message (a new chat that was never used is left out).
      where: { studentId: child.id, messages: { some: {} } },
      orderBy: [{ updatedAt: 'desc' }, { id: 'desc' }],
      take: CHATS_PAGE_SIZE + 1,
      ...(cursor.cursor ? { cursor: { id: cursor.cursor }, skip: 1 } : {}),
      select: {
        id: true,
        createdAt: true,
        updatedAt: true,
        _count: { select: { messages: true } },
        messages: {
          where: { role: 'user' },
          orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
          take: 1,
          select: { content: true },
        },
      },
    });

    const { items, nextCursor } = pageOf(rows, CHATS_PAGE_SIZE);
    const body: ChildChatsPage = {
      child: { name: child.name },
      sessions: items.map((s) => ({
        id: s.id,
        startedAt: s.createdAt.toISOString(),
        lastAt: s.updatedAt.toISOString(),
        firstLine: firstLineOf(s.messages[0]?.content),
        messageCount: s._count.messages,
      })),
      nextCursor,
    };
    return NextResponse.json(body, { headers: NO_STORE });
  } catch (err) {
    logError('[parent/chats GET]', err);
    return NextResponse.json({ error: "We couldn't load the chats just now. Please try again." }, { status: 500 });
  }
}
