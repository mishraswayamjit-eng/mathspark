'use client';

import { useEffect, useState } from 'react';
import { logError } from '@/lib/logger';
import {
  toProgressData,
  type DashboardProgressSlice,
  type TopicProgressData,
} from '@/components/topics/topicStanding';

// Progress for the topic list and the topic page, from /api/dashboard. This
// device's copy shows at once, and the server is always asked as well, so the
// bands catch up straight after a practice session instead of up to five
// minutes later. The reading of the answer is in ./topicStanding.ts.

export { progressByTopicId } from '@/components/topics/topicStanding';

const CACHE_TTL_MS = 5 * 60 * 1000;

interface DashboardSlice extends DashboardProgressSlice {
  student?: { id?: string };
  subscriptionTier?: number;
}

export interface TopicProgressState {
  /** Null until it is known, and it stays null if it cannot be loaded. */
  progress: TopicProgressData | null;
  /** True once the server has answered (or could not): nothing more will arrive. */
  settled: boolean;
  /** The child's plan as the dashboard reports it; null until known. */
  subscriptionTier: number | null;
  /**
   * True when the server could not be reached even after the retries (not when the
   * child is signed out). `progress` may still hold this device's copy; when it is
   * null the list shows its quiet "no numbers" fallback instead of empty bars.
   */
  unavailable: boolean;
}

/** Waits before the second and third try when the dashboard does not answer. */
export const PROGRESS_RETRY_DELAYS_MS: readonly number[] = [1500, 4000];
/** One try gives up (and is retried) after this long. */
export const PROGRESS_TIMEOUT_MS = 12_000;

/**
 * Asks /api/dashboard, retrying a failed or timed-out try (network, 5xx, 429)
 * after each of `delays`. Resolves to the answer, or to null when the child is
 * signed out (401/404, never retried); rejects once every try has failed.
 * `fetchFn` and `sleep` are injectable for the unit tests.
 */
export async function fetchDashboardWithRetry<T>(
  opts: {
    fetchFn?: typeof fetch;
    delays?: readonly number[];
    timeoutMs?: number;
    sleep?: (ms: number) => Promise<void>;
    isCancelled?: () => boolean;
  } = {},
): Promise<T | null> {
  const fetchFn = opts.fetchFn ?? fetch;
  const delays = opts.delays ?? PROGRESS_RETRY_DELAYS_MS;
  const timeoutMs = opts.timeoutMs ?? PROGRESS_TIMEOUT_MS;
  const sleep = opts.sleep ?? ((ms: number) => new Promise<void>((done) => setTimeout(done, ms)));
  for (let attempt = 0; ; attempt++) {
    const ctrl = typeof AbortController === 'function' ? new AbortController() : null;
    const timer = ctrl ? setTimeout(() => ctrl.abort(), timeoutMs) : null;
    try {
      const r = await fetchFn('/api/dashboard', { cache: 'no-store', signal: ctrl ? ctrl.signal : undefined });
      // Signed out: nothing to show, and the page itself sends the child on.
      if (r.status === 401 || r.status === 404) return null;
      if (!r.ok) throw new Error(`dashboard not available (${r.status})`);
      return (await r.json()) as T;
    } catch (err) {
      if (attempt >= delays.length || (opts.isCancelled && opts.isCancelled())) throw err;
      await sleep(delays[attempt]);
    } finally {
      if (timer) clearTimeout(timer);
    }
  }
}

/** The signed-in child's progress, for looking topics up with `standingFor`. */
export function useTopicProgress(): TopicProgressState {
  const [state, setState] = useState<TopicProgressState>({ progress: null, settled: false, subscriptionTier: null, unavailable: false });

  useEffect(() => {
    let cancelled = false;

    let studentId: string | null = null;
    try { studentId = localStorage.getItem('mathspark_student_id'); } catch { /* storage unavailable */ }

    // This device's copy first, for an instant paint.
    if (studentId) {
      try {
        const cached = localStorage.getItem(`mathspark_dashboard_${studentId}`);
        if (cached) {
          const parsed = JSON.parse(cached) as { data?: DashboardSlice; ts?: number } | null;
          if (parsed && parsed.data && typeof parsed.ts === 'number' && Date.now() - parsed.ts < CACHE_TTL_MS) {
            setState({
              progress: toProgressData(parsed.data),
              settled: false,
              subscriptionTier: typeof parsed.data.subscriptionTier === 'number' ? parsed.data.subscriptionTier : null,
              unavailable: false,
            });
          }
        }
      } catch { /* unreadable copy: the server answer below replaces it */ }
    }

    // Then the server, every time. The session cookie decides who is asking,
    // so this works even when localStorage has been cleared. A slow or failed
    // answer is tried again twice (PROGRESS_RETRY_DELAYS_MS) before giving up.
    fetchDashboardWithRetry<DashboardSlice>({ isCancelled: () => cancelled })
      .then((data) => {
        if (cancelled) return;
        if (!data) {
          setState((was) => ({ ...was, settled: true }));
          return;
        }
        setState({
          progress: toProgressData(data),
          settled: true,
          subscriptionTier: typeof data.subscriptionTier === 'number' ? data.subscriptionTier : null,
          unavailable: false,
        });
        const id = data.student && typeof data.student.id === 'string' ? data.student.id : studentId;
        if (!id) return;
        try {
          localStorage.setItem(`mathspark_dashboard_${id}`, JSON.stringify({ data, ts: Date.now() }));
        } catch { /* storage full or unavailable */ }
      })
      .catch((err) => {
        // The list still works without numbers (or with the copy above).
        logError('[topics] progress', err);
        if (cancelled) return;
        setState((was) => ({ ...was, settled: true, unavailable: true }));
      });

    return () => { cancelled = true; };
  }, []);

  return state;
}
