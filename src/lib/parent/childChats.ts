// "Sparky chats" in the parent area: a read-only view of one child's chats with
// Sparky (the AI tutor), for the parent account the child belongs to.
//
//   GET /api/parent/children/[childId]/chats                the child's recent chats, newest first
//   GET /api/parent/children/[childId]/chats/[sessionId]    one chat's messages, oldest first
//
// Both need the parent's session, the parent lock open (src/lib/parent/unlock.ts)
// and the child to be this parent's own (a parent never reads another family's
// child). Read only: nothing here writes. Messages reach the browser exactly as
// the child sees them in the chat: the app's hidden screen note is taken out
// (stripStoredScreenNote, as /api/chat/history does).
//
// Pure: no database, no server imports. Safe for server and client code.

import { stripStoredScreenNote } from '@/lib/chatScreenNote';

/** Chats per page in the list. */
export const CHATS_PAGE_SIZE = 20;
/** Messages per page in one chat. */
export const MESSAGES_PAGE_SIZE = 50;
/** Reads per parent per hour, over both routes (a page of chats or of messages is one read). */
export const CHATS_READS_PER_HOUR = 120;
/** The first line of a chat is cut to this many characters in the list. */
export const FIRST_LINE_CHARS = 120;

/** A database id we accept from the address bar or a cursor (cuid): letters, digits, _ and -. */
const ID_RE = /^[A-Za-z0-9_-]{1,50}$/;

export function isChatId(value: unknown): value is string {
  return typeof value === 'string' && ID_RE.test(value);
}

/**
 * The `cursor` query value: absent or empty means the first page; a valid id is
 * the last item of the previous page; anything else is refused (`invalid`).
 */
export function readCursor(raw: string | null): { ok: true; cursor: string | null } | { ok: false } {
  if (raw === null || raw === '') return { ok: true, cursor: null };
  return isChatId(raw) ? { ok: true, cursor: raw } : { ok: false };
}

/** One chat in the list. Dates are ISO strings. */
export interface ChildChatSession {
  id: string;
  startedAt: string;
  lastAt: string;
  /** What the child first asked (no screen note), cut to FIRST_LINE_CHARS; '' when they asked nothing. */
  firstLine: string;
  /** How many messages the chat has (the child's and Sparky's). */
  messageCount: number;
}

/** One message of a chat. `text` is what the child saw (Sparky's may still carry a whiteboard picture tag). */
export interface ChildChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  at: string;
}

export interface ChildChatsPage {
  child: { name: string };
  sessions: ChildChatSession[];
  nextCursor: string | null;
}

export interface ChildChatPage {
  session: { id: string; startedAt: string; lastAt: string };
  messages: ChildChatMessage[];
  nextCursor: string | null;
}

/** A stored message as the parent may read it: the same text the child saw. */
export function forParent(content: string): string {
  return stripStoredScreenNote(content);
}

/** The list's line for a chat: the child's first message, on one line, cut short. */
export function firstLineOf(content: string | null | undefined): string {
  if (!content) return '';
  const line = forParent(content).replace(/\s+/g, ' ').trim();
  if (line.length <= FIRST_LINE_CHARS) return line;
  return `${line.slice(0, FIRST_LINE_CHARS - 1).trimEnd()}…`;
}

/**
 * Splits a page read with `take: size + 1` into the page and the cursor for the
 * next one (the last id shown), or null when there is nothing more.
 */
export function pageOf<T extends { id: string }>(rows: T[], size: number): { items: T[]; nextCursor: string | null } {
  if (rows.length <= size) return { items: rows, nextCursor: null };
  const items = rows.slice(0, size);
  return { items, nextCursor: items[items.length - 1].id };
}

// ── Words the parent sees ────────────────────────────────────────────────────

export const CHATS_TITLE = 'Sparky chats';

export function chatsPageTitle(name: string): string {
  return `${name}'s Sparky chats`;
}

export const CHATS_SUBTITLE = 'Read only · MathSpark';

export function chatsIntro(name: string): string {
  return `What ${name} asked Sparky, the AI maths tutor, and what Sparky said. ${name} is told that Sparky is a computer helper that can make mistakes, and that grown-ups can see these chats. Chats never count towards marks.`;
}

export const CHATS_EMPTY_TITLE = 'No Sparky chats yet';

export function chatsEmptyLine(name: string): string {
  return `When ${name} chats with Sparky, the conversations show here.`;
}

export const CHATS_PICK_LINE = 'Pick a chat to read it.';
export const CHATS_MORE = 'Show more chats';
export const MESSAGES_MORE = 'Show more messages';
export const CHATS_NOT_NOW_LINE = "We couldn't load the chats just now. Please try again.";
export const CHAT_NOT_NOW_LINE = "We couldn't load this chat just now. Please try again.";
export const CHAT_NO_FIRST_LINE = '(Started a chat)';

/** "12 messages" / "1 message". */
export function messageCountLabel(n: number): string {
  return `${n} ${n === 1 ? 'message' : 'messages'}`;
}

/** A chat's date and time in India, for example "31 Dec, 4:05 pm". */
export function chatWhen(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleString('en-IN', {
    day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', hour12: true, timeZone: 'Asia/Kolkata',
  });
}

/** The link on the child's card (Manage children) and in the report. */
export function chatsHref(childId: string): string {
  return `/parent/${childId}/chats`;
}

export function reportChatsLine(name: string): string {
  return `Read what ${name} has asked Sparky, the AI maths tutor. Read only.`;
}

export const REPORT_CHATS_BUTTON = 'Read Sparky chats';
