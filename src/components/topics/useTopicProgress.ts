'use client';

import { useEffect, useState } from 'react';
import { logError } from '@/lib/logger';
import type { TopicProgress } from '@/components/topics/TopicList';

// Progress for the topic list, from /api/dashboard (the same source, and the
// same device copy, that Practise → By topic uses). The copy shows at once,
// and the server is always asked as well, so mastery colours catch up straight
// after a practice session instead of up to five minutes later.

const CACHE_TTL_MS = 5 * 60 * 1000;

interface ProgressRow {
  id: string;
  mastery: string;
  attempted: number;
  correct: number;
}

/** /api/dashboard `topics` → progress keyed by database topic id. */
export function progressByTopicId(topics: ProgressRow[] | null | undefined): Record<string, TopicProgress> {
  const out: Record<string, TopicProgress> = {};
  if (!topics) return out;
  for (let i = 0; i < topics.length; i++) {
    const t = topics[i];
    out[t.id] = { mastery: t.mastery, attempted: t.attempted, correct: t.correct };
  }
  return out;
}

interface DashboardSlice {
  student?: { id?: string };
  topics?: ProgressRow[];
}

/**
 * The signed-in child's progress by database topic id. Null until it is known,
 * and it stays null if it cannot be loaded (the list then shows no numbers).
 */
export function useTopicProgress(): Record<string, TopicProgress> | null {
  const [progress, setProgress] = useState<Record<string, TopicProgress> | null>(null);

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
            setProgress(progressByTopicId(parsed.data.topics));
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
        if (cancelled || !data) return;
        setProgress(progressByTopicId(data.topics));
        const id = data.student && typeof data.student.id === 'string' ? data.student.id : studentId;
        if (!id) return;
        try {
          localStorage.setItem(`mathspark_dashboard_${id}`, JSON.stringify({ data, ts: Date.now() }));
        } catch { /* storage full or unavailable */ }
      })
      .catch((err) => {
        // The list still works without numbers (or with the copy above).
        logError('[topics] progress', err);
      });

    return () => { cancelled = true; };
  }, []);

  return progress;
}
