import { DEFAULT_LOOK, LOOK_COOKIE_MAX_AGE, parseLookCookie, type Look } from './looks';

// The environment switch for the look chooser, and the pure rules built on it.
// Server-only in practice: LOOK_CHOOSER is not a NEXT_PUBLIC_ variable, so the
// browser never sees it; client code gets the answer from the server (LookProvider).

/**
 * `LOOK_CHOOSER`: default OFF. On only when set to "on", "true", "1" or "yes"
 * (any case), the same reading as the other default-off switches
 * (src/lib/llm/featureFlags.ts).
 *
 * Off: every child gets Notebook, `data-look="world"` is never emitted, the
 * <html> element is exactly as before, and POST /api/look refuses kindly.
 *
 * Note: a page that Next.js prerenders reads this at build time, so changing it
 * on Vercel takes effect with the next deployment (as with every env change).
 */
export function isLookChooserOn(env: Record<string, string | undefined> = process.env): boolean {
  const v = env.LOOK_CHOOSER;
  if (!v) return false;
  const s = v.trim().toLowerCase();
  return s === 'true' || s === '1' || s === 'on' || s === 'yes';
}

/** The look to draw: the cookie's look when the chooser is on and the cookie is valid, else Notebook. */
export function resolveLook(chooserOn: boolean, cookieValue: string | null | undefined): Look {
  if (!chooserOn) return DEFAULT_LOOK;
  return parseLookCookie(cookieValue) ?? DEFAULT_LOOK;
}

/**
 * Attributes for the <html> element. With the chooser off this is empty, so the
 * element is exactly what it was before looks existed (`<html lang="en">`).
 * With it on, `data-look` is always present, so CSS and tests can rely on it.
 */
export function lookHtmlAttributes(chooserOn: boolean, look: Look): { 'data-look'?: Look } {
  return chooserOn ? { 'data-look': look } : {};
}

/**
 * Flags for the `ms_look` cookie. Not HttpOnly, on purpose: the page writes the
 * same cookie itself the moment a look is picked (./keep.ts), so a reload or a
 * new page straight after a pick is drawn in that look even before this server
 * reply arrives, and a browser will not let a page overwrite an HttpOnly cookie.
 * Nothing secret is in it (only `notebook` or `world`), and the server accepts
 * nothing else (parseLookCookie). SameSite=Lax, path /, one year, Secure in
 * production (local development runs on plain http).
 */
export function lookCookieOptions(nodeEnv: string | undefined = process.env.NODE_ENV) {
  return {
    httpOnly: false,
    sameSite: 'lax' as const,
    secure: nodeEnv === 'production',
    path: '/',
    maxAge: LOOK_COOKIE_MAX_AGE,
  };
}
