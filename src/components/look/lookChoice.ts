// Pure pieces of the look chooser (src/components/look/): its words, the
// keyboard rule for the two cards, and the "Not now" flag. No React, so all of
// it is unit-tested. Words from design/looks/world/NOTES.md; the same in every look.

import type { Look } from '@/lib/look/looks';

export const CHOOSER_WORDS = {
  heading: 'Pick your look',
  intro: 'Tap one to try it. You can change this any time.',
  chosen: 'Chosen',
  carryOn: 'Carry on',
  pickFirst: 'Pick one to carry on.',
  /** When the server could not keep the choice (the look has already gone back). */
  notKept: "Sparky couldn't keep that just now. Please try again.",
  noteTitle: 'New: choose your look',
  noteBody: 'Notebook or Adventure. You can change it any time.',
  noteChoose: 'Choose my look',
  noteNotNow: 'Not now',
  rowTitle: 'Look',
  rowChange: 'Change',
  close: 'Close',
} as const;

/** One line under each look's name on its card. */
export const LOOK_DESCRIPTIONS: Readonly<Record<Look, string>> = {
  notebook: 'Graph paper, pencil lines and stickers, like your maths notebook.',
  world: 'Bright places to explore, with gold Sparky as your guide.',
};

/**
 * Arrow keys in a radio group of `count` cards: Right/Down go to the next card,
 * Left/Up to the one before, wrapping round; Home and End to the first and last.
 * Returns the index to move to (and choose), or null for any other key.
 */
export function radioKeyTarget(key: string, index: number, count: number): number | null {
  if (count <= 0) return null;
  switch (key) {
    case 'ArrowRight':
    case 'ArrowDown':
      return (index + 1) % count;
    case 'ArrowLeft':
    case 'ArrowUp':
      return (index - 1 + count) % count;
    case 'Home':
      return 0;
    case 'End':
      return count - 1;
    default:
      return null;
  }
}

/**
 * Which card takes Tab focus (roving tabindex): the chosen one, or the first
 * when nothing is chosen yet.
 */
export function rovingTabIndex(looks: readonly Look[], picked: Look | null, look: Look): 0 | -1 {
  const target = picked && looks.indexOf(picked) >= 0 ? picked : looks[0];
  return look === target ? 0 : -1;
}

// ── "Not now" on the one-time Home note ──────────────────────────────────────
// A small first-party cookie, not localStorage: the Home page is drawn on the
// server, and a cookie lets the server leave the note out of the first paint,
// so a child who said "Not now" never sees it flash up and vanish. It holds one
// word ("hidden"), no personal data, nothing in the database. Readable by the
// page's script on purpose (it is set from the browser when "Not now" is tapped).

export const LOOK_NOTE_COOKIE = 'ms_look_note';
export const LOOK_NOTE_HIDDEN = 'hidden';

/** The Set-Cookie text for "Not now": one year, whole site, Lax; Secure on https. */
export function lookNoteCookie(secure: boolean): string {
  return `${LOOK_NOTE_COOKIE}=${LOOK_NOTE_HIDDEN}; Max-Age=31536000; Path=/; SameSite=Lax${secure ? '; Secure' : ''}`;
}

/** Whether the note's cookie says "Not now" was tapped. */
export function isLookNoteHidden(value: string | null | undefined): boolean {
  return value === LOOK_NOTE_HIDDEN;
}
