// The child's look: which skin the app wears. Pure values and parsers, safe to
// import on the server and in the browser. See design/PLAYFUL-WORLD-BUILD-PLAN.md.
//
// Two looks, one app: the questions, wording, routes and data never differ by
// look; only tokens (CSS variables under [data-look="…"]) and a few look parts do.
// In code the second look is `world`; children see it called "Adventure".

export type Look = 'notebook' | 'world';

/** Every look, in the order the chooser shows them. */
export const LOOKS: readonly Look[] = ['notebook', 'world'];

/** The look everyone gets until they choose (and everyone gets while LOOK_CHOOSER is off). */
export const DEFAULT_LOOK: Look = 'notebook';

/** The names children see. Never shown as a place name or a heading elsewhere. */
export const LOOK_NAMES: Readonly<Record<Look, string>> = {
  notebook: 'Notebook',
  world: 'Adventure',
};

/**
 * The cookie that keeps the choice on this device. It holds only `notebook` or
 * `world`: no personal data, nothing in the database.
 */
export const LOOK_COOKIE = 'ms_look';

/** One year, in seconds. */
export const LOOK_COOKIE_MAX_AGE = 365 * 24 * 60 * 60;

export function isLook(value: unknown): value is Look {
  return value === 'notebook' || value === 'world';
}

/**
 * Reads the cookie's value. Returns the look, or null when the cookie is missing
 * or holds anything else (junk, an old value, the wrong case, padding).
 */
export function parseLookCookie(value: string | null | undefined): Look | null {
  return isLook(value) ? value : null;
}
