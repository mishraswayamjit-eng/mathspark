import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  fetchWithRetry, isAbortError, isRetryableStatus, RetriesUsedUpError,
} from './fetchWithRetry';

/** A fake fetch whose calls are answered by the test, one at a time. */
function scriptedFetch() {
  type Pending = { resolve: (r: Response) => void; reject: (e: unknown) => void; signal: AbortSignal };
  const calls: Pending[] = [];
  let inFlight = 0;
  let maxInFlight = 0;
  const impl = vi.fn((_url: string, init?: RequestInit) => {
    inFlight += 1;
    maxInFlight = Math.max(maxInFlight, inFlight);
    return new Promise<Response>((resolve, reject) => {
      const signal = init?.signal as AbortSignal;
      const done = () => { inFlight -= 1; };
      const entry: Pending = {
        resolve: (r) => { done(); resolve(r); },
        reject: (e) => { done(); reject(e); },
        signal,
      };
      // Like the real fetch: an aborted request rejects.
      signal.addEventListener('abort', () => {
        const err = new Error('aborted');
        err.name = 'AbortError';
        entry.reject(err);
      }, { once: true });
      calls.push(entry);
    });
  });
  return { impl: impl as unknown as typeof fetch, calls, spy: impl, maxInFlight: () => maxInFlight };
}

const ok = () => new Response('{"id":"q1"}', { status: 200 });
const status = (s: number) => new Response('{}', { status: s });

describe('fetchWithRetry', () => {
  beforeEach(() => { vi.useFakeTimers(); });
  afterEach(() => { vi.useRealTimers(); });

  it('returns the first answer when the first try works', async () => {
    const f = scriptedFetch();
    const p = fetchWithRetry('/x', {}, { fetchImpl: f.impl });
    await vi.advanceTimersByTimeAsync(0);
    f.calls[0].resolve(ok());
    const res = await p;
    expect(res.status).toBe(200);
    expect(f.spy).toHaveBeenCalledTimes(1);
  });

  it('works on the third try after a timeout and a server error', async () => {
    const f = scriptedFetch();
    const tries: number[] = [];
    const p = fetchWithRetry('/x', {}, {
      fetchImpl: f.impl, timeoutsMs: [8000, 6000, 6000], backoffMs: [600, 1500],
      onTry: (n) => tries.push(n),
    });
    await vi.advanceTimersByTimeAsync(0);
    expect(f.calls.length).toBe(1);
    // Try 1 runs out of time: aborted, then a wait, then try 2.
    await vi.advanceTimersByTimeAsync(8000);
    expect(f.calls[0].signal.aborted).toBe(true);
    expect(f.calls.length).toBe(1);
    await vi.advanceTimersByTimeAsync(600);
    expect(f.calls.length).toBe(2);
    // Try 2: the server is briefly failing.
    f.calls[1].resolve(status(503));
    await vi.advanceTimersByTimeAsync(1499);
    expect(f.calls.length).toBe(2);
    await vi.advanceTimersByTimeAsync(1);
    expect(f.calls.length).toBe(3);
    f.calls[2].resolve(ok());
    const res = await p;
    expect(res.status).toBe(200);
    expect(tries).toEqual([1, 2, 3]);
  });

  it('rejects with RetriesUsedUpError when every try fails', async () => {
    const f = scriptedFetch();
    const p = fetchWithRetry('/x', {}, { fetchImpl: f.impl, timeoutsMs: [1000, 1000, 1000], backoffMs: [100, 200] });
    const caught = p.catch((e: unknown) => e);
    await vi.advanceTimersByTimeAsync(0);
    f.calls[0].reject(new TypeError('Failed to fetch'));
    await vi.advanceTimersByTimeAsync(100);
    f.calls[1].resolve(status(500));
    await vi.advanceTimersByTimeAsync(200);
    await vi.advanceTimersByTimeAsync(1000); // try 3 runs out of time
    const err = await caught;
    expect(err).toBeInstanceOf(RetriesUsedUpError);
    expect((err as RetriesUsedUpError).tries).toBe(3);
    expect((err as RetriesUsedUpError).lastStatus).toBe(500);
    expect(f.spy).toHaveBeenCalledTimes(3);
  });

  it('returns a final answer such as 404 or 401 at once, without trying again', async () => {
    for (const s of [404, 401, 403, 400]) {
      const f = scriptedFetch();
      const p = fetchWithRetry('/x', {}, { fetchImpl: f.impl });
      await vi.advanceTimersByTimeAsync(0);
      f.calls[0].resolve(status(s));
      expect((await p).status).toBe(s);
      expect(f.spy).toHaveBeenCalledTimes(1);
    }
  });

  it('stops at once, with no further tries, when the page closes (abort)', async () => {
    const f = scriptedFetch();
    const page = new AbortController();
    const p = fetchWithRetry('/x', {}, { fetchImpl: f.impl, signal: page.signal });
    const caught = p.catch((e: unknown) => e);
    await vi.advanceTimersByTimeAsync(0);
    page.abort();
    const err = await caught;
    expect(isAbortError(err)).toBe(true);
    expect(f.calls[0].signal.aborted).toBe(true);
    await vi.advanceTimersByTimeAsync(60_000);
    expect(f.spy).toHaveBeenCalledTimes(1);
  });

  it('stops during the wait between tries when the page closes', async () => {
    const f = scriptedFetch();
    const page = new AbortController();
    const p = fetchWithRetry('/x', {}, { fetchImpl: f.impl, signal: page.signal, backoffMs: [5000] });
    const caught = p.catch((e: unknown) => e);
    await vi.advanceTimersByTimeAsync(0);
    f.calls[0].resolve(status(502));
    await vi.advanceTimersByTimeAsync(1000);
    page.abort();
    expect(isAbortError(await caught)).toBe(true);
    await vi.advanceTimersByTimeAsync(60_000);
    expect(f.spy).toHaveBeenCalledTimes(1);
  });

  it('does not start when already aborted', async () => {
    const f = scriptedFetch();
    const page = new AbortController();
    page.abort();
    await expect(fetchWithRetry('/x', {}, { fetchImpl: f.impl, signal: page.signal })).rejects.toSatisfy(isAbortError);
    expect(f.spy).not.toHaveBeenCalled();
  });

  it('never has two tries in flight at once', async () => {
    const f = scriptedFetch();
    const p = fetchWithRetry('/x', {}, { fetchImpl: f.impl, timeoutsMs: [1000, 1000, 1000], backoffMs: [0] });
    const caught = p.catch((e: unknown) => e);
    await vi.advanceTimersByTimeAsync(0);
    await vi.advanceTimersByTimeAsync(1000);
    await vi.advanceTimersByTimeAsync(1000);
    await vi.advanceTimersByTimeAsync(1000);
    expect(await caught).toBeInstanceOf(RetriesUsedUpError);
    expect(f.spy).toHaveBeenCalledTimes(3);
    expect(f.maxInFlight()).toBe(1);
  });

  it('sends the same request each time (same address, same options)', async () => {
    const f = scriptedFetch();
    const p = fetchWithRetry('/api/questions/next?topicId=t&exclude=a,b', { method: 'GET' }, {
      fetchImpl: f.impl, timeoutsMs: [1000, 1000], backoffMs: [10],
    });
    await vi.advanceTimersByTimeAsync(0);
    f.calls[0].resolve(status(500));
    await vi.advanceTimersByTimeAsync(10);
    f.calls[1].resolve(ok());
    await p;
    expect(f.spy.mock.calls[0][0]).toBe(f.spy.mock.calls[1][0]);
    expect((f.spy.mock.calls[1][1] as RequestInit).method).toBe('GET');
  });
});

describe('isRetryableStatus', () => {
  it('accepts busy and server-error statuses only', () => {
    expect([408, 425, 429, 500, 502, 503, 504].every(isRetryableStatus)).toBe(true);
    expect([200, 204, 400, 401, 403, 404].some(isRetryableStatus)).toBe(false);
  });
});
