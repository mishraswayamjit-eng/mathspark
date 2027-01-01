'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { logError } from '@/lib/logger';
import { isParentLockedReply } from '@/lib/parent/grownUpLock';
import { LockedParentScreen } from '../_parts/GrownUpsDialog';
import { useGrownUpLock } from '../_parts/useGrownUpLock';
import EmptyState from '@/components/ui/EmptyState';
import ParentFrame from '../_parts/ParentFrame';
import ChildReport, { type ReportData } from './ChildReport';
import ReportSkeleton from './ReportSkeleton';
import ExamGoalForm from './ExamGoalForm';
import { displayName } from '@/lib/displayName';
import { chatsHref } from '@/lib/parent/childChats';

// ─── Page ──────────────────────────────────────────────────────────────────────
// A child's progress report for the parent account the child was added to. The
// report itself (layout, numbers) is ChildReport; this page only fetches it.
// The report is behind the parent lock (src/lib/parent/grownUpLock.ts): while
// locked it shows "Grown-ups only" and nothing about the child, and loads the
// report once the parent password has been typed.

export default function ParentDashboardPage() {
  const params = useParams<{ studentId: string }>();
  const studentId = params?.studentId ?? '';
  const router = useRouter();

  const [data,    setData]    = useState<ReportData | null>(null);
  const [loading, setLoading] = useState(true);
  const lock = useGrownUpLock();
  const { lock: relock } = lock;

  useEffect(() => {
    if (!studentId) return;
    let live = true;
    setLoading(true);
    fetch(`/api/parent/report/${studentId}`)
      .then(async (r) => {
        if (r.ok) return (await r.json()) as ReportData;
        const body: unknown = await r.json().catch(() => null);
        if (isParentLockedReply(r.status, body)) return 'locked' as const;
        throw new Error("Fetch failed");
      })
      .then((d) => {
        if (!live) return;
        if (d === 'locked') { setData(null); relock(); } else setData(d);
        setLoading(false);
      })
      .catch((err) => { logError('[parent/report] fetch report', err); if (live) setLoading(false); });
    return () => { live = false; };
  }, [studentId, lock.opened, relock]);

  // Same placeholder as parent/[studentId]/loading.tsx (both are ReportSkeleton).
  if (loading) return <ReportSkeleton />;

  if (lock.locked) {
    return (
      <LockedParentScreen
        title="Progress report"
        asking
        onAsk={() => {}}
        dialog={{
          busy: lock.busy,
          message: lock.message,
          onUnlock: (password) => { void lock.unlock(password); },
          onCancel: () => router.push('/parent/dashboard'),
        }}
      />
    );
  }

  if (!data) {
    return (
      <ParentFrame header={{ title: 'Progress report' }} width="narrow">
        <div className="pt-2 tab:pt-6">
          <EmptyState
            icon="parent"
            title="Sign in to see this report"
            line="This report opens for the parent account that the child was added to."
            action={{ label: 'Parent sign in', href: '/auth/login' }}
          />
        </div>
      </ParentFrame>
    );
  }

  const { student } = data;

  return (
    <ParentFrame
      header={{
        title: `${displayName(student.name)}'s progress report`,
        subtitle: `Grade ${student.grade} · MathSpark`,
        backHref: '/parent/dashboard?view=manage',
        backLabel: 'Back to the parent dashboard',
      }}
    >
      <ChildReport
        data={data}
        chatsLink={chatsHref(studentId)}
        examGoal={<ExamGoalForm key={lock.opened} studentId={studentId} childName={student.name} onLocked={() => { setData(null); relock(); }} />}
      />
    </ParentFrame>
  );
}
