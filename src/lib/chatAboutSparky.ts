/**
 * "About Sparky": what a child is told about the chat, in words a 9-year-old
 * can read. Sparky is a computer helper (an AI tutor, see
 * src/lib/llm/tutorPrompt.ts), not a person; like any AI it can make mistakes;
 * and the child's grown-ups can read the chats (the parent area's "Sparky chats",
 * /parent/<child>/chats).
 *
 * Shown the first time the chat is opened on a device (the full /chat page or
 * the Sparky panel), until the child taps "Got it", and again whenever the
 * child taps "About Sparky" in the chat header. Whether it has been seen is kept
 * on the device only (localStorage), never in the database.
 *
 * Pure: no imports. Safe for server and client code.
 */

export const ABOUT_SPARKY_TITLE = 'About Sparky';

/** The one line. Plain, warm, no fault words. */
export const ABOUT_SPARKY_LINE =
  'Sparky is a computer helper, not a person. Sparky can make mistakes, and your grown-ups can see your chats.';

export const ABOUT_SPARKY_OK = 'Got it';

/** localStorage key: '1' once the child has tapped "Got it" on this device. */
export const ABOUT_SPARKY_SEEN_KEY = 'mathspark_sparky_about_seen';
