import { DEFAULT_LOOK, LOOK_COOKIE_MAX_AGE, parseLookCookie, type Look } from './looks';

// The environment switch for the look chooser, and the pure rules built on it.
// Server-only in practice: LOOK_CHOOSER is not a NEXT_PUBLIC_ variable, so the
// browser never sees it; client code gets the answer from the server (LookProvider).

/**
 * `LOOK_CHOOSER`: a kill switch, default ON (owner decision, 31 Dec 2026). The
 * chooser is on unless the variable says "off" (any case, spaces ignored); unset,
 * empty or any other value means on. This is the one place that decides it.
 *
 * On: the chooser is offered (sign-up step, Home note, Profile "Look" row, laptop
 * sidebar switch). A child who has not chosen (no valid `ms_look` cookie) is
 * still drawn in Notebook; nothing is pre-selected.
 *
 * Off (`LOOK_CHOOSER=off`): every child gets Notebook, `data-look` is never
 * emitted, the <html> element is exactly as before looks existed, no cookie is
 * read or written, and POST /api/look refuses kindly (503).
 *
 * Note: a page that Next.js prerenders reads this at build time, so changing it
 * on Vercel takes effect with the next deployment (as with every env change).
 */
export function isLookChooserOn(env: Record<string, string | undefined> = process.env): boolean {
  const v = env.LOOK_CHOOSER;
  if (v === undefined) return true;
  return v.trim().toLowerCase() !== 'off';
}

/** The look to draw: the cookie's look when the chooser is on and the cookie is valid, else Notebook. */
export function resolveLook(chooserOn: boolean, cookieValue: string | null | undefined): Look {
  if (!chooserOn) return DEFAULT_LOOK;
  return parseLookCookie(cookieValue) ?? DEFAULT_LOOK;
}

/**
 * Developer and story pages (`/dev` and below): they show this device's look without a
 * sign-in, so both looks can be checked there. They are "not found" in production
 * without the developer unlock cookie (src/app/(app)/dev/layout.tsx).
 */
export function isLookPreviewPath(pathname: string | null | undefined): boolean {
  if (!pathname) return false;
  return pathname === '/dev' || pathname.indexOf('/dev/') === 0;
}

/**
 * The look to draw inside the app (owner rule, 1 Jan 2027): a look chosen on this device
 * applies only to a signed-in child. Every page a visitor sees before signing in (the
 * quiz and sign-up at /start, /student/login, /auth/*, a shared report or profile) is
 * Notebook, whatever the device chose earlier. The developer pages are the one exception
 * (isLookPreviewPath).
 *
 * `following` is true for a signed-in child, and from the moment a child picks a look
 * (the last step of sign-up comes straight after the account is made).
 */
export function appLook(
  chooserOn: boolean,
  following: boolean,
  deviceLook: Look,
  pathname: string | null | undefined,
): Look {
  if (!chooserOn) return DEFAULT_LOOK;
  return following || isLookPreviewPath(pathname) ? deviceLook : DEFAULT_LOOK;
}

/**
 * The one-line script the app's layout puts at the top of the page (AppLook), so <html>
 * carries the right look before anything is drawn on a full load. The root layout has
 * already put Notebook there. For a signed-in child it writes the device's look; for
 * anyone else it writes it only on a developer page (the layout cannot see the path, the
 * script can). Nothing to write when the device's look is Notebook.
 */
export function htmlLookScript(signedIn: boolean, deviceLook: Look): string | null {
  if (deviceLook === DEFAULT_LOOK) return null;
  const set = `document.documentElement.setAttribute('data-look',${JSON.stringify(deviceLook)})`;
  if (signedIn) return set;
  return `(function(p){if(p==='/dev'||p.indexOf('/dev/')===0)${set}})(location.pathname)`;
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
