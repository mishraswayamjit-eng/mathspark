import { LOOK_COOKIE, LOOK_COOKIE_MAX_AGE, isLook, type Look } from './looks';

// Keeping the child's look on this device the moment it is picked.
//
// The race this closes: the screen switches at once, but before this the choice
// was kept only when POST /api/look answered and set the cookie. A child who
// reloaded, moved to another page or closed the tab first (a busy server took
// 3.8s) came back to the old look. Now a pick:
//
//   1. writes the `ms_look` cookie from the page straight away (synchronously),
//      so the very next request, a reload included, is drawn in the picked look
//      by the server with no flash;
//   2. notes "not saved yet" in localStorage (`ms_look_unsaved`);
//   3. sends POST /api/look with `keepalive`, so the save survives navigation
//      and tab close. The server checks the name and sets the same cookie with
//      its own flags (Secure in production). When it answers OK the note goes.
//
// Offline (no answer at all): the pick stays on screen and in the cookie, the
// child is told nothing, and the provider re-sends the save quietly on the next
// load. Refused (the server answered no, e.g. too many changes): the look goes
// back, as before.
//
// Only the two look names are ever written, and the server ignores anything else
// in the cookie (parseLookCookie), so a hand-edited cookie can do no more than
// pick Notebook. Nothing here runs while LOOK_CHOOSER is off: the provider never
// calls it, so no cookie is set and nothing changes.

/** localStorage key: the look picked on this device that the server has not confirmed yet. */
export const LOOK_UNSAVED_KEY = 'ms_look_unsaved';

/**
 * The text for `document.cookie`: the same cookie POST /api/look sets (one year,
 * whole site, SameSite=Lax; Secure on https). `null` deletes it (used when a
 * refused first pick goes back to "nothing chosen").
 */
export function lookCookieText(look: Look | null, secure: boolean): string {
  const value = look ?? '';
  const age = look ? LOOK_COOKIE_MAX_AGE : 0;
  return `${LOOK_COOKIE}=${value}; Max-Age=${age}; Path=/; SameSite=Lax${secure ? '; Secure' : ''}`;
}

type StorageLike = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

/** What the keeping needs from the browser; a fake in unit tests. */
export interface LookDevice {
  writeCookie(text: string): void;
  /** Whether the page is on https (the cookie is then Secure). */
  secure: boolean;
  /** null when storage is blocked (private mode, settings): the cookie still holds the pick. */
  storage: StorageLike | null;
}

/** This browser, or null on the server. */
export function browserDevice(): LookDevice | null {
  if (typeof document === 'undefined' || typeof window === 'undefined') return null;
  let storage: StorageLike | null = null;
  try {
    storage = window.localStorage;
  } catch {
    storage = null; // storage blocked: the cookie alone holds the pick
  }
  return {
    writeCookie: (text) => {
      document.cookie = text;
    },
    secure: window.location.protocol === 'https:',
    storage,
  };
}

function storageSafely(run: () => void): void {
  try {
    run();
  } catch {
    // Storage full or blocked: the cookie still holds the pick; only the quiet retry is lost.
  }
}

/**
 * Keeps `look` on this device now: the cookie, plus the "not saved yet" note.
 * `null` puts the device back to "nothing chosen" (cookie deleted, note cleared).
 */
export function holdLook(device: LookDevice, look: Look | null): void {
  device.writeCookie(lookCookieText(look, device.secure));
  const storage = device.storage;
  if (!storage) return;
  storageSafely(() => (look ? storage.setItem(LOOK_UNSAVED_KEY, look) : storage.removeItem(LOOK_UNSAVED_KEY)));
}

/** The server kept `look`: clear the note, unless a later pick has replaced it. */
export function markLookSaved(device: LookDevice, look: Look): void {
  const storage = device.storage;
  if (!storage) return;
  storageSafely(() => {
    if (storage.getItem(LOOK_UNSAVED_KEY) === look) storage.removeItem(LOOK_UNSAVED_KEY);
  });
}

/** Forget the note whatever it says. */
export function clearUnsavedLook(device: LookDevice): void {
  const storage = device.storage;
  if (!storage) return;
  storageSafely(() => storage.removeItem(LOOK_UNSAVED_KEY));
}

/** The look picked here that the server has not confirmed, or null (none, or not a look name). */
export function unsavedLook(device: LookDevice): Look | null {
  const storage = device.storage;
  if (!storage) return null;
  try {
    const v = storage.getItem(LOOK_UNSAVED_KEY);
    return isLook(v) ? v : null;
  } catch {
    return null;
  }
}

/** kept: the server set the cookie. refused: it answered no. offline: no answer (retry later). */
export type LookSaveResult = 'kept' | 'refused' | 'offline';

/** How a reply from POST /api/look counts: OK kept; a client error or "switched off" (503) refused; else retry. */
export function saveResultFor(status: number): LookSaveResult {
  if (status >= 200 && status < 300) return 'kept';
  if ((status >= 400 && status < 500) || status === 503) return 'refused';
  return 'offline';
}

/**
 * POST /api/look with `keepalive`, so the save is not cancelled when the child
 * moves on, reloads or closes the tab. Never throws.
 */
export async function sendLookSave(look: Look, fetchImpl: typeof fetch = fetch): Promise<LookSaveResult> {
  try {
    const res = await fetchImpl('/api/look', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ look }),
      cache: 'no-store',
      credentials: 'same-origin',
      keepalive: true,
    });
    return saveResultFor(res.status);
  } catch {
    return 'offline'; // no network, or the request was cut off
  }
}

/** How a pick ended, for the provider. */
export interface LookPickSettled {
  /** True when the choice holds: the server kept it, or there was no answer (kept here, re-sent on the next load). */
  ok: boolean;
  /** False when a later pick has been made since: only the latest pick decides what is on screen. */
  latest: boolean;
  /** When the latest pick was refused: the look to show again (null: nothing was chosen before, so the default). */
  back: Look | null;
}

export interface LookKeeper {
  /**
   * Keeps `look` on this device at once (synchronously, before this returns) and
   * starts the save. Resolves when the server answers or the network fails.
   */
  pick(look: Look): Promise<LookPickSettled>;
  /** On a fresh load: re-sends a save that never got its answer, if this device's cookie still holds that look. */
  resendUnsaved(): Promise<void>;
}

/**
 * The keeping rules, apart from React so they are unit-tested.
 * `kept`: the look this device held when the page was drawn (null: none chosen yet).
 * `device` null (no browser): only the save is sent.
 */
export function createLookKeeper({
  device,
  send = sendLookSave,
  kept: keptAtStart,
}: {
  device: LookDevice | null;
  send?: (look: Look) => Promise<LookSaveResult>;
  kept: Look | null;
}): LookKeeper {
  let kept = keptAtStart; // the look to go back to if a pick is refused
  let held = keptAtStart; // what the cookie holds now
  let ticket = 0;
  let resent = false; // once per page load (React's development double effect asks twice)

  const writeOnly = (look: Look | null) => device?.writeCookie(lookCookieText(look, device.secure));

  return {
    async pick(look) {
      const mine = ++ticket;
      held = look;
      if (device) holdLook(device, look);
      const result = await send(look);
      const latest = mine === ticket;

      if (result === 'kept') {
        kept = look;
        if (device) markLookSaved(device, look);
        // Two saves in flight can be answered out of order: a late answer for an
        // older pick has just set the cookie to that pick. Put the newest back.
        if (!latest) writeOnly(held);
        return { ok: true, latest, back: null };
      }
      if (result === 'offline') {
        if (latest) kept = look;
        return { ok: true, latest, back: null };
      }
      // Refused.
      if (!latest) return { ok: false, latest, back: null };
      held = kept;
      writeOnly(kept);
      if (device) clearUnsavedLook(device);
      return { ok: false, latest, back: kept };
    },

    async resendUnsaved() {
      if (!device || resent) return;
      resent = true;
      const waiting = unsavedLook(device);
      if (!waiting) return;
      // The cookie is the truth: if it holds another look, or none, the note is stale.
      if (waiting !== keptAtStart) {
        clearUnsavedLook(device);
        return;
      }
      const result = await send(waiting);
      if (result === 'offline') return; // keep the note and try again on the next load
      // Kept, or refused (the cookie still holds the child's pick; the server reads it).
      markLookSaved(device, waiting); // clears the note only if no newer pick replaced it
      // The child picked again while this was in flight: its answer just set the old look.
      if (result === 'kept' && held !== waiting) writeOnly(held);
    },
  };
}
