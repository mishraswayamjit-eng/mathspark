import { beforeEach, describe, expect, it, vi } from 'vitest';

// "Sparky chats" in the parent area (src/lib/parent/childChats.ts):
// GET /api/parent/children/[childId]/chats and .../chats/[sessionId].
// No database: prisma (a small in-memory store), the parent session and the
// request cookies are mocked; the unlock token signing and the rate limiter are
// the real ones.

if (!process.env.NEXTAUTH_SECRET) process.env.NEXTAUTH_SECRET = 'test-only-secret-for-parent-chats';

const jar = new Map<string, string>();
vi.mock('next/headers', () => ({
  cookies: () => ({ get: (name: string) => (jar.has(name) ? { name, value: jar.get(name) } : undefined) }),
}));

interface Kid { id: string; name: string; parentId: string; deletedAt: Date | null }
interface Chat { id: string; studentId: string; createdAt: Date; updatedAt: Date }
interface Msg { id: string; sessionId: string; role: string; content: string; createdAt: Date }

const store = vi.hoisted(() => ({ kids: [] as Kid[], chats: [] as Chat[], msgs: [] as Msg[] }));
const db = vi.hoisted(() => ({
  student: { findFirst: vi.fn() },
  conversationSession: { findMany: vi.fn(), findFirst: vi.fn() },
  chatMessage: { findMany: vi.fn() },
}));
vi.mock('@/lib/db', () => ({ prisma: db }));
vi.mock('@/lib/logger', () => ({ logError: vi.fn() }));
vi.mock('@/lib/auth', () => ({ authOptions: {} }));
const session = vi.fn();
vi.mock('next-auth', () => ({ getServerSession: () => session() }));

import { PARENT_UNLOCK_COOKIE, createParentUnlockToken } from '../parent/unlock';
import { PARENT_LOCKED_CODE } from '../parent/grownUpLock';
import {
  CHATS_PAGE_SIZE, CHATS_READS_PER_HOUR, FIRST_LINE_CHARS, MESSAGES_PAGE_SIZE, chatWhen, chatsEmptyLine, chatsIntro,
  chatsPageTitle, firstLineOf, pageOf, readCursor, reportChatsLine,
} from '../parent/childChats';
import { storeWithScreenNote } from '../chatScreenNote';
import { GET as LIST } from '@/app/api/parent/children/[childId]/chats/route';
import { GET as READ } from '@/app/api/parent/children/[childId]/chats/[sessionId]/route';

const UNKIND = /error|failed|wrong|incorrect/i;
const NOTE = storeWithScreenNote('Screen: practice\nQuestion: What is 3/4 of 20?', 'Q_G5_FRAC_001', 'Why is it 15?');

let n = 0;
let parentA = '';
let parentB = '';

function get(url: string) {
  return new Request(url, { method: 'GET' });
}
function list(childId: string, cursor?: string) {
  const q = cursor === undefined ? '' : `?cursor=${encodeURIComponent(cursor)}`;
  return LIST(get(`http://localhost/api/parent/children/${childId}/chats${q}`), { params: { childId } });
}
function read(childId: string, sessionId: string, cursor?: string) {
  const q = cursor === undefined ? '' : `?cursor=${encodeURIComponent(cursor)}`;
  return READ(get(`http://localhost/api/parent/children/${childId}/chats/${sessionId}${q}`), { params: { childId, sessionId } });
}
async function signInAndUnlock(id: string) {
  session.mockResolvedValue({ user: { id } });
  jar.set(PARENT_UNLOCK_COOKIE, await createParentUnlockToken(id));
}

const at = (min: number) => new Date(Date.UTC(2026, 11, 31, 10, 0) + min * 60_000);

beforeEach(() => {
  vi.clearAllMocks();
  jar.clear();
  n += 1;
  parentA = `parent-a-${n}`;
  parentB = `parent-b-${n}`;
  store.kids = [
    { id: 'kidA', name: 'Meera', parentId: parentA, deletedAt: null },
    { id: 'kidB', name: 'Arjun', parentId: parentB, deletedAt: null },
    { id: 'kidGone', name: 'Old', parentId: parentA, deletedAt: new Date() },
  ];
  store.chats = [
    { id: 'chatA1', studentId: 'kidA', createdAt: at(0), updatedAt: at(5) },
    { id: 'chatA2', studentId: 'kidA', createdAt: at(10), updatedAt: at(20) },
    { id: 'chatB1', studentId: 'kidB', createdAt: at(0), updatedAt: at(3) },
  ];
  store.msgs = [
    { id: 'm1', sessionId: 'chatA1', role: 'user', content: NOTE, createdAt: at(0) },
    { id: 'm2', sessionId: 'chatA1', role: 'assistant', content: '3/4 of 20: 20 ÷ 4 = 5, then 5 × 3 = 15.', createdAt: at(1) },
    { id: 'm3', sessionId: 'chatA2', role: 'user', content: 'Give me a fraction quiz', createdAt: at(10) },
    { id: 'm4', sessionId: 'chatB1', role: 'user', content: 'Arjun secret question', createdAt: at(0) },
  ];

  db.student.findFirst.mockImplementation(async ({ where }: { where: { id: string; parentId: string; deletedAt: null } }) => {
    const k = store.kids.find((x) => x.id === where.id && x.parentId === where.parentId && x.deletedAt === null);
    return k ? { id: k.id, name: k.name } : null;
  });
  db.conversationSession.findFirst.mockImplementation(async ({ where }: { where: { id: string; studentId: string } }) => {
    const c = store.chats.find((x) => x.id === where.id && x.studentId === where.studentId);
    return c ? { id: c.id, createdAt: c.createdAt, updatedAt: c.updatedAt } : null;
  });
  db.conversationSession.findMany.mockImplementation(async ({ where }: { where: { studentId: string } }) =>
    store.chats
      .filter((c) => c.studentId === where.studentId)
      .sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime())
      .map((c) => {
        const mine = store.msgs.filter((m) => m.sessionId === c.id);
        return {
          id: c.id, createdAt: c.createdAt, updatedAt: c.updatedAt,
          _count: { messages: mine.length },
          messages: mine.filter((m) => m.role === 'user').slice(0, 1).map((m) => ({ content: m.content })),
        };
      }));
  db.chatMessage.findMany.mockImplementation(async ({ where }: { where: { sessionId: string } }) =>
    store.msgs.filter((m) => m.sessionId === where.sessionId));
});

// ─── Who may read ────────────────────────────────────────────────────────────

describe('who may read a child\'s Sparky chats', () => {
  it('needs a signed-in parent', async () => {
    session.mockResolvedValue(null);
    expect((await list('kidA')).status).toBe(401);
    expect((await read('kidA', 'chatA1')).status).toBe(401);
    expect(db.student.findFirst).not.toHaveBeenCalled();
  });

  it('is behind the parent lock ("Grown-ups only")', async () => {
    session.mockResolvedValue({ user: { id: parentA } });
    for (const res of [await list('kidA'), await read('kidA', 'chatA1')]) {
      expect(res.status).toBe(403);
      expect((await res.json()).code).toBe(PARENT_LOCKED_CODE);
    }
    expect(db.student.findFirst).not.toHaveBeenCalled();
  });

  it("another parent's unlock does not open it", async () => {
    session.mockResolvedValue({ user: { id: parentA } });
    jar.set(PARENT_UNLOCK_COOKIE, await createParentUnlockToken(parentB));
    expect((await list('kidA')).status).toBe(403);
  });

  it("parent A cannot read parent B's child: not the list, not a chat", async () => {
    await signInAndUnlock(parentA);
    const res = await list('kidB');
    expect(res.status).toBe(404);
    expect(await res.text()).not.toContain('Arjun');
    const one = await read('kidB', 'chatB1');
    expect(one.status).toBe(404);
    expect(await one.text()).not.toContain('secret');
    expect(db.conversationSession.findMany).not.toHaveBeenCalled();
    expect(db.chatMessage.findMany).not.toHaveBeenCalled();
    // The ownership check names this parent.
    expect(db.student.findFirst.mock.calls[0][0].where).toEqual({ id: 'kidB', parentId: parentA, deletedAt: null });
  });

  it("parent A cannot reach parent B's chat through their own child's address", async () => {
    await signInAndUnlock(parentA);
    const res = await read('kidA', 'chatB1');
    expect(res.status).toBe(404);
    expect(db.conversationSession.findFirst.mock.calls[0][0].where).toEqual({ id: 'chatB1', studentId: 'kidA' });
    expect(db.chatMessage.findMany).not.toHaveBeenCalled();
  });

  it('parent B reads their own child', async () => {
    await signInAndUnlock(parentB);
    expect((await list('kidB')).status).toBe(200);
    expect((await read('kidB', 'chatB1')).status).toBe(200);
  });

  it('a removed child is not found', async () => {
    await signInAndUnlock(parentA);
    expect((await list('kidGone')).status).toBe(404);
  });

  it('refuses ids and cursors that are not ids', async () => {
    await signInAndUnlock(parentA);
    expect((await list('kid A')).status).toBe(400);
    expect((await list('kidA', '../x')).status).toBe(400);
    expect((await read('kidA', 'x'.repeat(51))).status).toBe(400);
    expect((await read('kidA', 'chatA1', 'a b')).status).toBe(400);
    expect(db.student.findFirst).not.toHaveBeenCalled();
  });

  it(`is rate limited: ${CHATS_READS_PER_HOUR} reads an hour per parent, over both routes`, async () => {
    await signInAndUnlock(parentA);
    for (let i = 0; i < CHATS_READS_PER_HOUR / 2; i++) {
      expect((await list('kidA')).status).toBe(200);
      expect((await read('kidA', 'chatA1')).status).toBe(200);
    }
    const res = await list('kidA');
    expect(res.status).toBe(429);
    expect((await res.json()).error).not.toMatch(UNKIND);
    expect((await read('kidA', 'chatA1')).status).toBe(429);
  });

  it('is never cached', async () => {
    await signInAndUnlock(parentA);
    expect((await list('kidA')).headers.get('Cache-Control')).toBe('private, no-store');
    expect((await read('kidA', 'chatA1')).headers.get('Cache-Control')).toBe('private, no-store');
  });
});

// ─── What they see ───────────────────────────────────────────────────────────

describe('the list of chats', () => {
  it('newest first, with the date and the first line (no screen note)', async () => {
    await signInAndUnlock(parentA);
    const body = await (await list('kidA')).json();
    expect(body.child).toEqual({ name: 'Meera' });
    expect(body.sessions.map((s: { id: string }) => s.id)).toEqual(['chatA2', 'chatA1']);
    const a1 = body.sessions[1];
    expect(a1).toEqual({
      id: 'chatA1', startedAt: at(0).toISOString(), lastAt: at(5).toISOString(), firstLine: 'Why is it 15?', messageCount: 2,
    });
    expect(JSON.stringify(body)).not.toMatch(/screen-note|⟪|⟫|Q_G5_FRAC_001/);
    expect(body.nextCursor).toBeNull();
  });

  it('reads one page at a time, leaving unused chats out', async () => {
    await signInAndUnlock(parentA);
    await list('kidA', 'chatA2');
    const q = db.conversationSession.findMany.mock.calls[0][0];
    expect(q.where).toEqual({ studentId: 'kidA', messages: { some: {} } });
    expect(q.take).toBe(CHATS_PAGE_SIZE + 1);
    expect(q.cursor).toEqual({ id: 'chatA2' });
    expect(q.skip).toBe(1);
    expect(q.orderBy).toEqual([{ updatedAt: 'desc' }, { id: 'desc' }]);
  });

  it('gives the next cursor when there are more', async () => {
    await signInAndUnlock(parentA);
    store.chats = Array.from({ length: CHATS_PAGE_SIZE + 3 }, (_, i) => ({
      id: `c${String(i).padStart(2, '0')}`, studentId: 'kidA', createdAt: at(i), updatedAt: at(i),
    }));
    const body = await (await list('kidA')).json();
    expect(body.sessions).toHaveLength(CHATS_PAGE_SIZE);
    expect(body.nextCursor).toBe(body.sessions[CHATS_PAGE_SIZE - 1].id);
  });
});

describe('one chat', () => {
  it('the messages as the child saw them: the screen note taken out, as /api/chat/history does', async () => {
    await signInAndUnlock(parentA);
    const res = await read('kidA', 'chatA1');
    expect(res.status).toBe(200);
    const text = await res.text();
    expect(text).not.toMatch(/screen-note|⟪|⟫|Q_G5_FRAC_001|Question: What is/);
    const body = JSON.parse(text);
    expect(body.session).toEqual({ id: 'chatA1', startedAt: at(0).toISOString(), lastAt: at(5).toISOString() });
    expect(body.messages).toEqual([
      { id: 'm1', role: 'user', text: 'Why is it 15?', at: at(0).toISOString() },
      { id: 'm2', role: 'assistant', text: '3/4 of 20: 20 ÷ 4 = 5, then 5 × 3 = 15.', at: at(1).toISOString() },
    ]);
    expect(body.nextCursor).toBeNull();
  });

  it('oldest first, one page at a time, only the child\'s and Sparky\'s lines', async () => {
    await signInAndUnlock(parentA);
    await read('kidA', 'chatA1', 'm2');
    const q = db.chatMessage.findMany.mock.calls[0][0];
    expect(q.where).toEqual({ sessionId: 'chatA1', role: { in: ['user', 'assistant'] } });
    expect(q.orderBy).toEqual([{ createdAt: 'asc' }, { id: 'asc' }]);
    expect(q.take).toBe(MESSAGES_PAGE_SIZE + 1);
    expect(q.cursor).toEqual({ id: 'm2' });
    expect(q.skip).toBe(1);
  });

  it('never writes anything', async () => {
    await signInAndUnlock(parentA);
    await list('kidA');
    await read('kidA', 'chatA1');
    // The mocked prisma has no write methods at all: any write would have thrown.
    expect(Object.keys(db.conversationSession)).toEqual(['findMany', 'findFirst']);
    expect(Object.keys(db.chatMessage)).toEqual(['findMany']);
  });
});

// ─── The helpers and the words ───────────────────────────────────────────────

describe('helpers', () => {
  it('firstLineOf: one line, no note, cut short', () => {
    expect(firstLineOf(NOTE)).toBe('Why is it 15?');
    expect(firstLineOf('  two\n\nlines  ')).toBe('two lines');
    expect(firstLineOf(null)).toBe('');
    const long = firstLineOf('a'.repeat(500));
    expect(long.length).toBe(FIRST_LINE_CHARS);
    expect(long.endsWith('…')).toBe(true);
  });

  it('readCursor and pageOf', () => {
    expect(readCursor(null)).toEqual({ ok: true, cursor: null });
    expect(readCursor('')).toEqual({ ok: true, cursor: null });
    expect(readCursor('clx_1-a')).toEqual({ ok: true, cursor: 'clx_1-a' });
    expect(readCursor('a;b')).toEqual({ ok: false });
    expect(pageOf([{ id: 'a' }, { id: 'b' }], 2)).toEqual({ items: [{ id: 'a' }, { id: 'b' }], nextCursor: null });
    expect(pageOf([{ id: 'a' }, { id: 'b' }, { id: 'c' }], 2)).toEqual({ items: [{ id: 'a' }, { id: 'b' }], nextCursor: 'b' });
  });

  it('chatWhen shows India time', () => {
    expect(chatWhen('2026-12-31T10:35:00.000Z')).toMatch(/31 Dec.*4:05\s?pm/i);
    expect(chatWhen('nonsense')).toBe('');
  });

  it('the parent words are plain and kind', () => {
    for (const line of [chatsPageTitle('Meera'), chatsIntro('Meera'), chatsEmptyLine('Meera'), reportChatsLine('Meera')]) {
      expect(line).not.toMatch(UNKIND);
    }
    expect(chatsIntro('Meera')).toMatch(/can make mistakes/);
    expect(chatsIntro('Meera')).toMatch(/grown-ups can see these chats/);
  });
});
