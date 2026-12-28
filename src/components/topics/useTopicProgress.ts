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
}

/** The signed-in child's progress, for looking topics up with `standingFor`. */
export function useTopicProgress(): TopicProgressState {
  const [state, setState] = useState<TopicProgressState>({ progress: null, settled: false, subscriptionTier: null });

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
            });
          }
        }
      } catch { /* unreadable copy: the server answer below replaces it */ }
    }

    // Then the server, every time. The session cookie decides who is asking,
    // so this works even when localStorage has been cleared.
    fetch('/api/dashboard', { cache: 'no-store' })
      .then((r) => {
        // Signed out: nothing to show, and the page itself sends the child on.
        if (r.status === 401 || r.status === 404) return null;
        if (!r.ok) throw new Error('dashboard not available');
        return r.json() as Promise<DashboardSlice>;
      })
      .then((data: DashboardSlice | null) => {
        if (cancelled) return;
        if (!data) {
          setState((was) => ({ progress: was.progress, settled: true, subscriptionTier: was.subscriptionTier }));
          return;
        }
        setState({
          progress: toProgressData(data),
          settled: true,
          subscriptionTier: typeof data.subscriptionTier === 'number' ? data.subscriptionTier : null,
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
        setState((was) => ({ progress: was.progress, settled: true, subscriptionTier: was.subscriptionTier }));
      });

    return () => { cancelled = true; };
  }, []);

  return state;
}
