'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useStudent } from '@/components/shell/StudentProvider';
import { resolveStudentId } from '@/components/shell/restoreStudentId';
import type { HomeRecentActivity } from '@/lib/student/homeData';
import { logError } from '@/lib/logger';
import ProgressView, { ProgressMessage, type ProgressData } from './ProgressView';
import ProgressSkeleton from './ProgressSkeleton';

/** Sign-in is gone: forget this device's child and ask them to log in again. */
function clearChildFromDevice(): void {
  try {
    // Only who is signed in is forgotten. Progress kept on this device (plan
    // ticks, drill unlocks, voice choice) stays for when the same child logs
    // back in; a real "Log out" from Profile clears everything.
    Object.keys(localStorage)
      .filter((k) =>
        k === 'mathspark_student_id' || k === 'mathspark_student_name' ||
        k === 'mathspark_student_grade' || k === 'mathspark_subscription_tier' ||
        k.indexOf('mathspark_dashboard_') === 0)
      .forEach((k) => localStorage.removeItem(k));
  } catch {
    // Storage blocked: nothing to forget.
  }
}

// ── Page ──────────────────────────────────────────────────────────────────────

export default function ProgressPage() {
  const router = useRouter();
  const { student: shellStudent } = useStudent();
  const [data, setData] = useState<ProgressData | null>(null);
  // "Lately" comes from the Home data, which names the topic inside a keyed
  // grade ("Fractions", not "Grade 5"). It arrives on its own and the section
  // simply stays away if it cannot be fetched.
  const [lately, setLately] = useState<HomeRecentActivity[]>([]);
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState(false);

  useEffect(() => {
    let cancelled = false;
    // An empty localStorage (iOS clears it) is not "signed out": ask the
    // session first, and only send a truly signed-out visitor to /start.
    resolveStudentId(shellStudent).then((who) => {
      if (cancelled) return;
      if (who.status === 'signed-out') { router.replace('/start'); return; }
      if (who.status === 'unknown') { setFetchError(true); setLoading(false); return; }
      loadProgress();
      loadLately();
    });

    function loadProgress(): void {
      fetch('/api/dashboard', { cache: 'no-store' })
        .then((r) => {
          // The sign-in has run out (or the account is gone). That is not a
          // connection problem: send the child to log in again, and keep the
          // loading screen up meanwhile.
          if (r.status === 401 || r.status === 404) {
            if (!cancelled) {
              clearChildFromDevice();
              router.replace('/student/login');
            }
            return null;
          }
          if (!r.ok) throw new Error('Dashboard fetch failed');
          return r.json();
        })
        .then((dashData: ProgressData | null) => {
          if (cancelled || !dashData) return;
          setData(dashData);
          setLoading(false);
        })
        .catch((err) => {
          if (cancelled) return;
          logError('[progress] fetch dashboard', err);
          setFetchError(true);
          setLoading(false);
        });
    }

    function loadLately(): void {
      fetch('/api/home', { cache: 'no-store' })
        .then((r) => (r.ok ? r.json() : null))
        .then((home: { recentActivity?: unknown } | null) => {
          if (cancelled || !home || !Array.isArray(home.recentActivity)) return;
          setLately(home.recentActivity as HomeRecentActivity[]);
        })
        .catch((err) => logError('[progress] fetch recent activity', err));
    }

    return () => { cancelled = true; };
  }, []);  // eslint-disable-line react-hooks/exhaustive-deps

  if (!loading && (fetchError || !data)) {
    return <ProgressMessage onRetry={() => window.location.reload()} />;
  }

  if (loading || !data) {
    return <ProgressSkeleton />;
  }

  return <ProgressView data={data} lately={lately} />;
}
