import { afterEach, describe, expect, it, vi } from 'vitest';
import { askTeachAvailable, checkTeachAvailable } from '@/components/teach/player/useTeachAvailable';

// Whether "Explain it to me" / "See it move" is offered. A check that gets no answer
// (busy server, dropped network) is asked again, and never hides the lesson for good.

function reply(status: number, body?: unknown): Response {
  return new Response(body === undefined ? null : JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

const noWait = () => Promise.resolve();
let n = 0;
/** A fresh question id per test: answers are remembered for the visit. */
const qid = () => `TEST_Q_${++n}_${Date.now()}`;

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('teach availability check', () => {
  it('says yes or no as the server does, and asks once', async () => {
    const fetchMock = vi.fn().mockResolvedValue(reply(200, { available: true }));
    vi.stubGlobal('fetch', fetchMock);
    const id = qid();
    expect(await askTeachAvailable(id, { wait: noWait })).toBe(true);
    expect(await askTeachAvailable(id, { wait: noWait })).toBe(true);
    expect(fetchMock).toHaveBeenCalledTimes(1);

    const noMock = vi.fn().mockResolvedValue(reply(200, { available: false }));
    vi.stubGlobal('fetch', noMock);
    expect(await askTeachAvailable(qid(), { wait: noWait })).toBe(false);
    expect(noMock).toHaveBeenCalledTimes(1);
  });

  it('asks again after a busy server, and takes the later answer', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(reply(500, { error: 'busy' }))
      .mockRejectedValueOnce(new TypeError('network'))
      .mockResolvedValueOnce(reply(200, { available: false }));
    vi.stubGlobal('fetch', fetchMock);
    const waits: number[] = [];
    const answer = await askTeachAvailable(qid(), { delays: [10, 20], wait: async (ms) => { waits.push(ms); } });
    expect(answer).toBe(false);
    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(waits).toEqual([10, 20]);
  });

  it('offers the lesson when no answer ever comes (the lesson then explains itself)', async () => {
    const fetchMock = vi.fn().mockResolvedValue(reply(429, { error: 'Too many requests' }));
    vi.stubGlobal('fetch', fetchMock);
    const id = qid();
    expect(await askTeachAvailable(id, { delays: [1, 1], wait: noWait })).toBe(true);
    expect(fetchMock).toHaveBeenCalledTimes(3);
    // Not remembered: the next screen for this question asks again.
    fetchMock.mockResolvedValue(reply(200, { available: false }));
    expect(await checkTeachAvailable(id)).toBe(false);
  });

  it('counts a check that takes too long as no answer', async () => {
    vi.useFakeTimers();
    try {
      // A server that never answers until the request is cancelled.
      const fetchMock = vi.fn((_url: string, init?: { signal?: AbortSignal }) =>
        new Promise<Response>((_resolve, reject) => {
          if (init && init.signal) init.signal.addEventListener('abort', () => reject(new Error('aborted')));
        }),
      );
      vi.stubGlobal('fetch', fetchMock);
      const one = checkTeachAvailable(qid());
      await vi.advanceTimersByTimeAsync(8000);
      expect(await one).toBeNull();
    } finally {
      vi.useRealTimers();
    }
  });

  it('stops asking once the screen has moved on', async () => {
    const fetchMock = vi.fn().mockResolvedValue(reply(503));
    vi.stubGlobal('fetch', fetchMock);
    let live = true;
    const answer = askTeachAvailable(qid(), { delays: [5, 5], wait: async () => { live = false; }, alive: () => live });
    await answer;
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
