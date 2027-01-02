// Device notes for Adventure (design/adventure/ADVENTURE-2-PLAN.md 2.14): the one thing
// kept is which mastery band camp last showed for a topic, so a new lighthouse window is
// celebrated once. It lives in localStorage on this device only; nothing is sent to the
// server. Losing it is harmless: with no note camp shows the windows without a "new
// window" moment (campLandmark() never invents one), and writes the note again.

import { isBandId } from './landmark';
import type { MasteryBandId } from '@/lib/masteryBand';

const PREFIX = 'ms_adv_band_';

/** The storage key for one child and one topic (two children on one tablet keep their own). */
export function bandNoteKey(childId: string | null | undefined, topicId: string): string {
  const who = childId && childId.length <= 64 ? childId : 'anon';
  return `${PREFIX}${who}_${topicId.slice(0, 64)}`;
}

/** The band camp last showed, or null (never shown, storage blocked, or junk in it). */
export function readShownBand(key: string): MasteryBandId | null {
  try {
    const v = typeof window !== 'undefined' ? window.localStorage.getItem(key) : null;
    return isBandId(v) ? v : null;
  } catch {
    return null; // storage unavailable (private mode): no note, no moment
  }
}

/** Keeps the band camp showed. Failing to keep it only means a moment may not show next time. */
export function keepShownBand(key: string, band: MasteryBandId): void {
  try {
    if (typeof window !== 'undefined') window.localStorage.setItem(key, band);
  } catch {
    /* storage unavailable or full: harmless, see above */
  }
}
