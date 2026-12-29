'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { logError } from '@/lib/logger';
import { useStudent } from '@/components/shell/StudentProvider';
import { resolveStudentId } from '@/components/shell/restoreStudentId';
import ReportView, { ReportMessage, ReportSkeleton, type ReportData } from './ReportView';

// ── Page ──────────────────────────────────────────────────────────────────────

export default function ParentReportPage() {
  const router = useRouter();
  const { student: shellStudent } = useStudent();
  const [data, setData] = useState<ReportData | null>(null);
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);
  const [copyFailed, setCopyFailed] = useState(false);
  const [loadFailed, setLoadFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    // An empty localStorage (iOS clears it) is not "signed out": ask the
    // session first, and only send a truly signed-out visitor to /start.
    resolveStudentId(shellStudent).then((who) => {
      if (cancelled) return;
      if (who.status === 'signed-out') { router.replace('/start'); return; }
      if (who.status === 'unknown') { setLoadFailed(true); setLoading(false); return; }

      fetch('/api/dashboard', { cache: 'no-store' })
        .then((r) => {
          // Signed out (the session ran out): go and sign in again.
          if (r.status === 401 || r.status === 404) { router.replace('/student/login'); return null; }
          if (!r.ok) throw new Error('Fetch failed');
          return r.json();
        })
        .then((d: ReportData | null) => { if (d && !cancelled) { setData(d); setLoading(false); } })
        .catch((err) => {
          if (cancelled) return;
          logError('[progress/report] fetch dashboard', err);
          setLoadFailed(true);
          setLoading(false);
        });
    });
    return () => { cancelled = true; };
  }, []);  // eslint-disable-line react-hooks/exhaustive-deps

  function goBack(): void {
    if (window.history.length > 1) router.back();
    else router.push('/progress');
  }

  if (loadFailed) {
    return <ReportMessage onBack={goBack} onRetry={() => window.location.reload()} />;
  }

  if (loading || !data) {
    return <ReportSkeleton onBack={goBack} />;
  }

  const { student } = data;

  // Share link
  const shareUrl = typeof window !== 'undefined' ? `${window.location.origin}/parent/${student.id}` : '';

  const today = new Date();
  const dateStr = today.toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' });

  function copyLink(): void {
    // The clipboard is missing on some older browsers and on plain http; then
    // the link is shown so it can be copied by hand.
    const done = () => {
      setCopyFailed(false);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    };
    try {
      if (!navigator.clipboard) { setCopyFailed(true); return; }
      navigator.clipboard.writeText(shareUrl).then(done, () => setCopyFailed(true));
    } catch {
      setCopyFailed(true);
    }
  }

  return (
    <ReportView
      data={data}
      dateStr={dateStr}
      shareUrl={shareUrl}
      copied={copied}
      copyFailed={copyFailed}
      onCopy={copyLink}
      onBack={goBack}
    />
  );
}
