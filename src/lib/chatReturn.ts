/**
 * The full-screen Sparky chat remembers the screen it was opened from, so its Back
 * button returns there (a practice question, a lesson) instead of always going Home.
 * The place travels in the link as `from=<path>`. Only a path inside this app is
 * accepted; anything else falls back to Home.
 *
 * Pure: no browser, no database.
 */

const HOME = '/home';

/** The path to go back to, or Home when `raw` is missing or not a plain in-app path. */
export function chatReturnPath(raw: string | null | undefined): string {
  const value = (raw ?? '').trim();
  if (value.length === 0 || value.length > 600) return HOME;
  // One leading slash only: no other site ("//host", "/\host"), no scheme.
  if (value[0] !== '/' || value[1] === '/' || value[1] === '\\') return HOME;
  if (/[\u0000-\u001f\\]/.test(value)) return HOME;
  // Never back into the chat itself.
  if (value === '/chat' || value.startsWith('/chat?') || value.startsWith('/chat/')) return HOME;
  return value;
}

/** The link to the full-screen chat from the screen at `here` (its path and query). */
export function fullChatHref(here: string | null | undefined): string {
  const back = chatReturnPath(here);
  return back === HOME ? '/chat' : `/chat?from=${encodeURIComponent(back)}`;
}
