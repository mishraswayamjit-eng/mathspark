import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { getAuthenticatedStudentId } from '@/lib/studentAuth';
import { stripStoredScreenNote } from '@/lib/chatScreenNote';

export const dynamic = 'force-dynamic';

interface StoredMessage { content: string }

/**
 * The messages oldest first, as the child may see them: the app's screen note
 * stored with a child's message is server-only and never leaves this route.
 */
function forBrowser<M extends StoredMessage>(messages: M[]): M[] {
  return [...messages].reverse().map((m) => ({ ...m, content: stripStoredScreenNote(m.content) }));
}

// GET /api/chat/history?sessionId=xxx
export async function GET(req: Request) {
  const studentId = await getAuthenticatedStudentId();
  if (!studentId) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const sessionId = searchParams.get('sessionId');

  if (sessionId) {
    // Return specific session
    const session = await prisma.conversationSession.findUnique({
      where: { id: sessionId },
      // Newest first so `take` keeps the latest messages; reversed below for display.
      include: { messages: { orderBy: { createdAt: 'desc' }, take: 100 } },
    });
    if (!session || session.studentId !== studentId) {
      return NextResponse.json({ error: 'Not found' }, { status: 404 });
    }
    return NextResponse.json({ ...session, messages: forBrowser(session.messages) });
  }

  // Return most recent session
  const session = await prisma.conversationSession.findFirst({
    where: { studentId },
    orderBy: { updatedAt: 'desc' },
    include: { messages: { orderBy: { createdAt: 'desc' }, take: 50 } },
  });

  return NextResponse.json(session ? { ...session, messages: forBrowser(session.messages) } : null);
}
