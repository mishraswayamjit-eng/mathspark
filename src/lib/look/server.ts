import { cookies } from 'next/headers';
import { LOOK_COOKIE, parseLookCookie, type Look } from './looks';
import { isLookChooserOn, resolveLook } from './switch';

// Server readers for the child's look. Use in server components and route handlers.
//
// While LOOK_CHOOSER is off these do not touch the request's cookies at all, so a
// page that was prerendered (static) before looks existed stays prerendered.
// With it on, reading the cookie makes the page render per request: that is the
// price of drawing the right look on the first paint with no flash.

/** The look to draw for this request: Notebook unless the chooser is on and the cookie holds a valid look. */
export function getLook(): Look {
  if (!isLookChooserOn()) return resolveLook(false, null);
  return resolveLook(true, cookies().get(LOOK_COOKIE)?.value);
}

/**
 * Whether this device holds a valid look choice. Needed for "every child chooses,
 * nothing pre-selected": the chooser is shown (at sign-up, or once on Home) while
 * this is false. It reports the cookie only; callers should also check
 * isLookChooserOn(), and with the switch off nothing reads the cookie and this is false.
 */
export function hasChosenLook(): boolean {
  if (!isLookChooserOn()) return false;
  return parseLookCookie(cookies().get(LOOK_COOKIE)?.value) !== null;
}
