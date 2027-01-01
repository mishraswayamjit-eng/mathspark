/**
 * The most `shownLines` a screen sends to Sparky, and the most the chat route keeps.
 * In its own file, with no React import, so server code (the chat route) can read it:
 * `sparkyContext.ts` holds a client hook and must never be imported by a route.
 */
export const SCREEN_LINES_MAX = 8;
