import { describe, expect, it, vi } from 'vitest';
import { fetchDashboardWithRetry, PROGRESS_RETRY_DELAYS_MS } from '@/components/topics/useTopicProgress';

// The topic rows' progress: a slow or failed /api/dashboard is tried again before
// the list falls back to "no numbers" (it used to give up after one try and leave
// every row with an empty bar).

function res(status: number, body: unknown = {}): Response {
  return { status, ok: status >= 200 && status < 300, json: async () => body } as Response;
}

const noWait = () => Promise.resolve();

describe('fetchDashboardWithRetry', () => {
  it('answers at once when the first try works', async () => {
    const fetchFn = vi.fn(async () => res(200, { topics: [] }));
    await expect(fetchDashboardWithRetry({ fetchFn: fetchFn as unknown as typeof fetch, sleep: noWait })).resolves.toEqual({ topics: [] });
    expect(fetchFn).toHaveBeenCalledTimes(1);
  });

  it('tries again after a failure, with growing waits, and then answers', async () => {
    const waits: number[] = [];
    const fetchFn = vi
      .fn()
      .mockRejectedValueOnce(new Error('network'))
      .mockResolvedValueOnce(res(503))
      .mockResolvedValueOnce(res(200, { topics: [1] }));
    const out = await fetchDashboardWithRetry({
      fetchFn: fetchFn as unknown as typeof fetch,
      sleep: async (ms) => { waits.push(ms); },
    });
    expect(out).toEqual({ topics: [1] });
    expect(fetchFn).toHaveBeenCalledTimes(3);
    expect(waits).toEqual([...PROGRESS_RETRY_DELAYS_MS]);
    expect(waits[1]).toBeGreaterThan(waits[0]);
  });

  it('gives up after the last retry (the caller then shows the quiet fallback)', async () => {
    const fetchFn = vi.fn(async () => res(500));
    await expect(fetchDashboardWithRetry({ fetchFn: fetchFn as unknown as typeof fetch, sleep: noWait })).rejects.toThrow();
    expect(fetchFn).toHaveBeenCalledTimes(PROGRESS_RETRY_DELAYS_MS.length + 1);
  });

  it('never retries a signed-out answer', async () => {
    const fetchFn = vi.fn(async () => res(401));
    await expect(fetchDashboardWithRetry({ fetchFn: fetchFn as unknown as typeof fetch, sleep: noWait })).resolves.toBeNull();
    expect(fetchFn).toHaveBeenCalledTimes(1);
  });

  it('a try that hangs is cut off by the timeout and retried', async () => {
    let calls = 0;
    const fetchFn = vi.fn((_url: string, init?: RequestInit) => {
      calls++;
      if (calls === 1) {
        return new Promise<Response>((_, reject) => {
          init?.signal?.addEventListener('abort', () => reject(new Error('aborted')));
        });
      }
      return Promise.resolve(res(200, { ok: true }));
    });
    const out = await fetchDashboardWithRetry({ fetchFn: fetchFn as unknown as typeof fetch, sleep: noWait, timeoutMs: 20 });
    expect(out).toEqual({ ok: true });
    expect(calls).toBe(2);
  });
});
