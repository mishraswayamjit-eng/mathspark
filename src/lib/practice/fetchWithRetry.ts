/**
 * One request, tried a few times before anyone is told it did not work.
 *
 * Practice fetches its questions one at a time. A server that is starting up
 * (a cold function, a database waking up) or a patchy connection can make one
 * try slow or fail; the next try usually works. So each try gets its own time
 * limit, a short wait follows a try that did not work, and only after the last
 * try does the caller get an error (and the child the "try again" screen).
 *
 * The tries never overlap: a try that runs out of time is aborted before the
 * next one starts. Aborting `signal` (the page closing) stops everything at
 * once, with no further tries.
 *
 * Only GET-style reads belong here: a request is sent again as it is, so it
 * must be safe to send twice (it must not record anything).
 */

/** The default time limit of each try, in order. The first one allows for a cold start. */
export const DEFAULT_TIMEOUTS_MS: readonly number[] = [8000, 6000, 6000];

/** The default waits between tries: after the first try, after the second. */
export const DEFAULT_BACKOFF_MS: readonly number[] = [600, 1500];

/** Statuses that a later try can fix: the server was busy, starting up or briefly failing. */
export function isRetryableStatus(status: number): boolean {
  return status === 408 || status === 425 || status === 429 || status >= 500;
}

export interface RetryOptions {
  /** Time limit of each try, in order. Its length is the number of tries (at least one). */
  timeoutsMs?: readonly number[];
  /** Wait before try 2, try 3, … (the last value is reused if there are more tries). */
  backoffMs?: readonly number[];
  /** Stops the current try and any further ones (for example when the page closes). */
  signal?: AbortSignal;
  /** Called as each try starts, with its number (1 for the first). */
  onTry?: (tryNumber: number) => void;
  /** The fetch to use (tests pass their own). */
  fetchImpl?: typeof fetch;
}

/** Every try was used up. `lastStatus` is the last HTTP status seen, when there was one. */
export class RetriesUsedUpError extends Error {
  readonly tries: number;
  readonly lastStatus: number | null;
  constructor(tries: number, lastStatus: number | null, cause?: unknown) {
    super(`request did not succeed after ${tries} ${tries === 1 ? 'try' : 'tries'}` +
      (lastStatus !== null ? ` (last status ${lastStatus})` : ''));
    this.name = 'RetriesUsedUpError';
    this.tries = tries;
    this.lastStatus = lastStatus;
    if (cause !== undefined) (this as { cause?: unknown }).cause = cause;
  }
}

/** The error thrown when `signal` is aborted. */
function abortError(): Error {
  const err = new Error('the request was stopped');
  err.name = 'AbortError';
  return err;
}

/** True for the error `fetchWithRetry` throws when its `signal` was aborted. */
export function isAbortError(err: unknown): boolean {
  return err instanceof Error && err.name === 'AbortError';
}

/** Waits `ms`, or rejects at once when `signal` is aborted. */
function wait(ms: number, signal: AbortSignal | undefined): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal && signal.aborted) { reject(abortError()); return; }
    const onAbort = () => { clearTimeout(timer); reject(abortError()); };
    const timer = setTimeout(() => {
      if (signal) signal.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    if (signal) signal.addEventListener('abort', onAbort, { once: true });
  });
}

/**
 * Fetches `url`, trying again after a network failure, a try that runs out of
 * time, or a status that `isRetryableStatus` accepts. Any other response (OK,
 * 404, 401, 403, …) is returned as it is, on the first try that gets one.
 *
 * Rejects with `RetriesUsedUpError` once every try is used up, or with an
 * `AbortError` (see `isAbortError`) when `signal` is aborted.
 */
export async function fetchWithRetry(
  url: string,
  init: RequestInit = {},
  opts: RetryOptions = {},
): Promise<Response> {
  const timeouts = opts.timeoutsMs && opts.timeoutsMs.length > 0 ? opts.timeoutsMs : DEFAULT_TIMEOUTS_MS;
  const backoff = opts.backoffMs ?? DEFAULT_BACKOFF_MS;
  const doFetch = opts.fetchImpl ?? fetch;
  const outer = opts.signal;
  let lastStatus: number | null = null;
  let lastError: unknown;

  for (let i = 0; i < timeouts.length; i++) {
    if (outer && outer.aborted) throw abortError();
    if (i > 0) {
      const pause = backoff.length > 0 ? backoff[Math.min(i - 1, backoff.length - 1)] : 0;
      if (pause > 0) await wait(pause, outer);
    }
    if (opts.onTry) opts.onTry(i + 1);

    // This try's own controller: aborted when its time runs out or the caller stops.
    const controller = new AbortController();
    const onOuterAbort = () => controller.abort();
    if (outer) outer.addEventListener('abort', onOuterAbort, { once: true });
    const timer = setTimeout(() => controller.abort(), timeouts[i]);
    try {
      const res = await doFetch(url, { ...init, signal: controller.signal });
      if (!isRetryableStatus(res.status)) return res;
      lastStatus = res.status;
      lastError = undefined;
    } catch (err) {
      if (outer && outer.aborted) throw abortError();
      // A network failure, or this try ran out of time: try again.
      lastError = err;
    } finally {
      clearTimeout(timer);
      if (outer) outer.removeEventListener('abort', onOuterAbort);
    }
  }
  throw new RetriesUsedUpError(timeouts.length, lastStatus, lastError);
}
