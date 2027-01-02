/**
 * The next practice question is asked for only after the answers already given
 * have been saved.
 *
 * The server picks the next question from the answers it has RECORDED: the
 * topic ladder (`src/lib/practice/ladder.ts`, `pickOnLadder` in
 * `src/lib/adaptive.ts`) and the mastery mix's streak rules both read the
 * child's saved attempts. A question asked for while the answer before it is
 * still being saved is picked one answer behind (for example a third Easy
 * question after two right Warm-up answers, when the third should be Medium).
 *
 * So every save goes through a gate, and the fetch of the next question waits
 * for the gate first. The wait is capped (`SAVE_WAIT_CAP_MS`) so a save that
 * hangs can never hold the child up for ever; past the cap the question is
 * asked for anyway, as before.
 *
 * In the usual case this adds nothing the child can see: the answer is saved
 * while the child is reading the result, and the next question is fetched
 * straight after, before "Next" is pressed.
 *
 * Pure: no React, no fetch. The practice page (`src/app/(app)/practice/[topicId]/page.tsx`)
 * holds one gate for the life of the page.
 */

import type { PracticeLevel } from './level';

/**
 * The longest the next question waits for earlier answers to be saved. The same
 * as the first try's time limit in `fetchWithRetry` (it allows for a cold start);
 * the loading screen says "Still getting your next question…" long before this.
 */
export const SAVE_WAIT_CAP_MS = 8000;

export interface SaveGate {
  /**
   * An answer is being saved. `saved` must settle once the answer is saved or
   * put in the offline queue; if it rejects, that counts as settled.
   */
  track(saved: Promise<unknown>): void;
  /**
   * Resolves once every answer tracked so far has settled, or after the cap,
   * whichever comes first. Never rejects. Answers tracked after the call are
   * not waited for.
   */
  settled(): Promise<void>;
}

/** Timer functions, so tests can pass fakes. */
export interface GateTimers {
  setTimeout: (fn: () => void, ms: number) => unknown;
  clearTimeout: (handle: unknown) => void;
}

const realTimers: GateTimers = {
  setTimeout: (fn, ms) => setTimeout(fn, ms),
  clearTimeout: (handle) => clearTimeout(handle as ReturnType<typeof setTimeout>),
};

export function createSaveGate(capMs: number = SAVE_WAIT_CAP_MS, timers: GateTimers = realTimers): SaveGate {
  // Every save tracked so far, as one promise that settles when all of them have.
  let pending: Promise<void> = Promise.resolve();
  let outstanding = 0;

  return {
    track(saved) {
      outstanding += 1;
      const done = Promise.resolve(saved).then(
        () => { outstanding -= 1; },
        () => { outstanding -= 1; },
      );
      pending = Promise.all([pending, done]).then(() => undefined);
    },
    settled() {
      // Nothing being saved: go straight on (no timer, no extra tick for the child).
      if (outstanding === 0) return Promise.resolve();
      const all = pending;
      return new Promise<void>((resolve) => {
        const timer = timers.setTimeout(resolve, capMs);
        all.then(() => {
          timers.clearTimeout(timer);
          resolve();
        });
      });
    },
  };
}

/**
 * Whether the next question must wait for the answers before it to be saved.
 * Not with a picked level ("Pick a level"): then the server serves that
 * difficulty only, with no ladder, mastery mix or streak rules, and leaves out
 * this lesson's questions by the ids the page sends, so the saved answers
 * cannot change the pick and the question may be fetched ahead, even before the
 * question on screen is answered.
 */
export function nextWaitsForSave(level: PracticeLevel | null): boolean {
  return level === null;
}
