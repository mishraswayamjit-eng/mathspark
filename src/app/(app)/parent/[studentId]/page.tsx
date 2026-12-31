'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { logError } from '@/lib/logger';
import EmptyState from '@/components/ui/EmptyState';
import ParentFrame from '../_parts/ParentFrame';
import ChildReport, { type ReportData } from './ChildReport';
import ReportSkeleton from './ReportSkeleton';
import ExamGoalForm from './ExamGoalForm';
import { displayName } from '@/lib/displayName';

// ─── Page ──────────────────────────────────────────────────────────────────────
// A child's progress report for the parent account the child was added to. The
// report itself (layout, numbers) is ChildReport; this page only fetches it.

export default function ParentDashboardPage() {
  const params = useParams<{ studentId: string }>();
  const studentId = params?.studentId ?? '';

  const [data,    setData]    = useState<ReportData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!studentId) return;
    fetch(`/api/parent/report/${studentId}`)
      .then((r) => { if (!r.ok) throw new Error("Fetch failed"); return r.json(); })
      .then((d: ReportData) => { setData(d); setLoading(false); })
      .catch((err) => { logError('[parent/report] fetch report', err); setLoading(false); });
  }, [studentId]);

  // Same placeholder as parent/[studentId]/loading.tsx (both are ReportSkeleton).
  if (loading) return <ReportSkeleton />;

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
      <ChildReport data={data} examGoal={<ExamGoalForm studentId={studentId} childName={student.name} />} />
    </ParentFrame>
  );
}
