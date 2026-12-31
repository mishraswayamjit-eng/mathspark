/**
 * The app's note about what was on the child's screen, kept with the child's
 * chat message so later turns of the same conversation still show Sparky the
 * question that message was about.
 *
 * Stored form (in `ChatMessage.content`, at the very start of a user message):
 *
 *   ⟪screen-note q=<question id>⟫
 *   <the note, as built by buildScreenNote>
 *   ⟪/screen-note⟫
 *   <what the child typed, with PHOTO_NOTE in front when a photo was sent>
 *
 * Only the server writes and reads the note. Everything that goes to the
 * browser (`/api/chat/history`, and so the chat views) gets the message without
 * it (`stripStoredScreenNote`). The marker characters ⟪ and ⟫ are removed from
 * the child's words and from the note before storing, so neither can open or
 * close a note of its own.
 *
 * Shared by the chat route (server) and the chat UI (a second safety net), so
 * this file must not import anything server-only.
 */

const OPEN = '⟪screen-note';
const CLOSE = '⟪/screen-note⟫';
/** A question id we are willing to store and later look up again. */
const STORABLE_ID = /^[A-Za-z0-9_.:-]{1,50}$/;

/** Removes the characters the stored note uses as its markers. */
export function withoutNoteMarkers(text: string): string {
  return text.replace(/[⟪⟫]/g, '');
}

/**
 * The message as stored: the note (with the question id it was about, when
 * there is one) in front of the child's words. With no note, just the words.
 * A note about a question whose id cannot be stored safely is not kept at all,
 * since it could not be checked again later (for example against an open test).
 */
export function storeWithScreenNote(note: string, questionId: string | null | undefined, text: string): string {
  const body = withoutNoteMarkers(note).trim();
  if (!body) return text;
  let header = OPEN;
  if (questionId) {
    if (!STORABLE_ID.test(questionId)) return text;
    header += ` q=${questionId}`;
  }
  return `${header}⟫\n${body}\n${CLOSE}\n${text}`;
}

export interface StoredChatParts {
  /** The stored note, '' when the message has none. */
  note: string;
  /** The question the note was about, when it came with one. */
  questionId: string | null;
  /** The message without the note: what the child sees. */
  text: string;
}

/** Splits a stored message into its note (if any) and the words the child sees. */
export function parseStoredChat(content: string): StoredChatParts {
  if (content.indexOf(OPEN) !== 0) return { note: '', questionId: null, text: content };
  const headerEnd = content.indexOf('⟫');
  const close = content.indexOf(CLOSE, headerEnd + 1);
  if (headerEnd < 0 || close < 0) {
    // Not one we wrote: never show half a marker to the child.
    return { note: '', questionId: null, text: withoutNoteMarkers(content) };
  }
  const header = content.slice(OPEN.length, headerEnd).trim();
  const idMatch = /^q=(\S+)$/.exec(header);
  const questionId = idMatch && STORABLE_ID.test(idMatch[1]) ? idMatch[1] : null;
  let text = content.slice(close + CLOSE.length);
  if (text.charAt(0) === '\n') text = text.slice(1);
  // A header we cannot read names a question we cannot check again: drop the note.
  if (header !== '' && !questionId) return { note: '', questionId: null, text };
  return { note: content.slice(headerEnd + 1, close).trim(), questionId, text };
}

/** The message as the child may see it: without the app's note. */
export function stripStoredScreenNote(content: string): string {
  return parseStoredChat(content).text;
}
