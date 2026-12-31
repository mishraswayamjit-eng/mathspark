/**
 * The earlier turns of a Sparky conversation, as sent to the model (`/api/chat`).
 *
 * A child's stored message can carry the app's note about what was on their
 * screen (see `src/lib/chatScreenNote.ts`). The note is shown to the model
 * again with the message it came with, so a later turn still knows which
 * question the conversation is about, even when that later turn brings no
 * note of its own (the full /chat page, or any turn sent without context).
 *
 * - A note is shown once per run: when the next note is the same text, it is
 *   left out (the model has just seen it). Which notes are shown depends only on
 *   earlier messages, so the history stays the same from turn to turn and the
 *   API's prompt cache keeps working.
 * - A note is never cut: only the child's or Sparky's words are shortened.
 * - A note about a question that is now part of a test the child is sitting
 *   (`heldBack`) is replaced by a short line that does not show the question.
 */

import type { LlmMessage } from './types';
import { parseStoredChat } from '@/lib/chatScreenNote';
import { HELD_BACK_SCREEN_NOTE } from './tutorPrompt';

// At most this much text of the earlier messages in all (roughly 12k tokens), newest kept.
export const MAX_HISTORY_CHARS = 48_000;
// One long earlier message is shortened to its start and end before it is sent again.
export const MAX_HISTORY_MESSAGE_CHARS = 12_000;

/** An earlier message, shortened to its start and end when it is very long. */
export function clipForHistory(text: string): string {
  if (text.length <= MAX_HISTORY_MESSAGE_CHARS) return text;
  const half = Math.floor(MAX_HISTORY_MESSAGE_CHARS / 2);
  return `${text.slice(0, half)}\n[…]\n${text.slice(text.length - half)}`;
}

export interface StoredTurn {
  role: string;
  content: string;
}

/** The question ids named by the notes stored in these messages (each once). */
export function storedNoteQuestionIds(stored: StoredTurn[]): string[] {
  const ids: string[] = [];
  for (let i = 0; i < stored.length; i++) {
    if (stored[i].role !== 'user') continue;
    const { note, questionId } = parseStoredChat(stored[i].content);
    if (note && questionId && ids.indexOf(questionId) < 0) ids.push(questionId);
  }
  return ids;
}

export interface ChatHistory {
  messages: LlmMessage[];
  /** The last note shown in `messages` ('' when none): this turn need not repeat it. */
  lastNote: string;
}

interface Item {
  role: LlmMessage['role'];
  text: string;
  note: string;
}

/**
 * @param stored  the session's recent messages, oldest first
 * @param heldBack  question ids now in a test the child is sitting
 * @param skip  messages to leave out (for example the fallback lines shown on an error)
 */
export function buildChatHistory(
  stored: StoredTurn[],
  heldBack: Set<string>,
  skip: (m: StoredTurn) => boolean = () => false,
): ChatHistory {
  const items: Item[] = [];
  for (let i = 0; i < stored.length; i++) {
    const m = stored[i];
    const role: LlmMessage['role'] | null =
      m.role === 'assistant' ? 'assistant' : m.role === 'user' ? 'user' : null;
    if (!role || skip(m)) continue;
    if (role === 'assistant') {
      items.push({ role, text: clipForHistory(m.content), note: '' });
      continue;
    }
    const parts = parseStoredChat(m.content);
    const note = !parts.note
      ? ''
      : parts.questionId && heldBack.has(parts.questionId) ? HELD_BACK_SCREEN_NOTE : parts.note;
    items.push({ role, text: clipForHistory(parts.text), note });
  }

  // Keep the newest messages that fit the size cap, so one long chat cannot
  // make every turn huge (and costly). A run of the same note is counted once,
  // as it will be shown once.
  let start = items.length;
  let total = 0;
  let newerNote = '';
  while (start > 0) {
    const it = items[start - 1];
    let size = it.text.length;
    if (it.note) {
      if (it.note !== newerNote) size += it.note.length + 2;
      newerNote = it.note;
    }
    if (total + size > MAX_HISTORY_CHARS) break;
    total += size;
    start--;
  }

  const messages: LlmMessage[] = [];
  let lastNote = '';
  for (let i = start; i < items.length; i++) {
    const it = items[i];
    // The API needs the conversation to open with the student.
    if (messages.length === 0 && it.role === 'assistant') continue;
    if (it.note && it.note !== lastNote) {
      messages.push({ role: it.role, content: `${it.note}\n\n${it.text}` });
      lastNote = it.note;
    } else {
      messages.push({ role: it.role, content: it.text });
    }
  }
  return { messages, lastNote };
}
