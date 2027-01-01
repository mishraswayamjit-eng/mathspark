import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/db';
import { checkRateLimit } from '@/lib/rateLimit';
import { logError } from '@/lib/logger';
import { requireParentUnlock } from '@/lib/parent/unlock';
import {
  CHATS_READS_PER_HOUR, MESSAGES_PAGE_SIZE, forParent, isChatId, pageOf, readCursor, type ChildChatPage,
} from '@/lib/parent/childChats';

export const dynamic = 'force-dynamic';

const NO_STORE = { 'Cache-Control': 'private, no-store' };

// GET /api/parent/children/[childId]/chats/[sessionId]?cursor=<last message id>
// One of the child's Sparky chats for their parent: the messages oldest first,
// MESSAGES_PAGE_SIZE at a time, as the child saw them (the app's hidden screen
// note taken out, as /api/chat/history does). Read only. Same checks as the
// list: parent session, parent lock open, the child is this parent's own, and
// the chat is that child's. Anything else is "not found".
export async function GET(
  req: Request,
  { params }: { params: { childId: string; sessionId: string } },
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

  const { childId, sessionId } = params;
  if (!isChatId(childId) || !isChatId(sessionId)) {
    return NextResponse.json({ error: 'Invalid ID' }, { status: 400 });
  }
  const cursor = readCursor(new URL(req.url).searchParams.get('cursor'));
  if (!cursor.ok) {
    return NextResponse.json({ error: 'Invalid cursor' }, { status: 400 });
  }

  try {
    // Ownership: only this parent's own child, not removed ...
    const child = await prisma.student.findFirst({
      where: { id: childId, parentId, deletedAt: null },
      select: { id: true },
    });
    if (!child) {
      return NextResponse.json({ error: 'Not found' }, { status: 404, headers: NO_STORE });
    }
    // ... and only a chat of that child.
    const chat = await prisma.conversationSession.findFirst({
      where: { id: sessionId, studentId: child.id },
      select: { id: true, createdAt: true, updatedAt: true },
    });
    if (!chat) {
      return NextResponse.json({ error: 'Not found' }, { status: 404, headers: NO_STORE });
    }

    const rows = await prisma.chatMessage.findMany({
      where: { sessionId: chat.id, role: { in: ['user', 'assistant'] } },
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
      take: MESSAGES_PAGE_SIZE + 1,
      ...(cursor.cursor ? { cursor: { id: cursor.cursor }, skip: 1 } : {}),
      select: { id: true, role: true, content: true, createdAt: true },
    });

    const { items, nextCursor } = pageOf(rows, MESSAGES_PAGE_SIZE);
    const body: ChildChatPage = {
      session: { id: chat.id, startedAt: chat.createdAt.toISOString(), lastAt: chat.updatedAt.toISOString() },
      messages: items.map((m) => ({
        id: m.id,
        role: m.role === 'assistant' ? 'assistant' : 'user',
        text: forParent(m.content),
        at: m.createdAt.toISOString(),
      })),
      nextCursor,
    };
    return NextResponse.json(body, { headers: NO_STORE });
  } catch (err) {
    logError('[parent/chats/session GET]', err);
    return NextResponse.json({ error: "We couldn't load this chat just now. Please try again." }, { status: 500 });
  }
}
