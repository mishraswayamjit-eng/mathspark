'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import PageHeader from '@/components/ui/PageHeader';
import EmptyState from '@/components/ui/EmptyState';
import LoadFailed from '@/components/ui/LoadFailed';
import { WidePage } from '@/components/ui/PageColumn';
import { logError } from '@/lib/logger';
import ExampleSkeleton from './ExampleSkeleton';
import WorkedExampleView, { type WorkedExample } from './WorkedExampleView';

// ── Page ──────────────────────────────────────────────────────────────────────

export default function WorkedExampleDetailPage() {
  const params = useParams<{ exampleId: string }>();
  const exampleId = params.exampleId;

  const [example, setExample] = useState<WorkedExample | null>(null);
  const [loading, setLoading] = useState(true);
  // No such example (an empty answer or a 404): the "couldn't find it" state.
  const [missing, setMissing] = useState(false);
  // The request did not come back (network, server): a kind "try again".
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let live = true;
    setLoading(true);
    setFailed(false);
    setMissing(false);
    fetch(`/api/worked-examples?id=${exampleId}`)
      .then((r) => {
        if (r.status === 404) return { example: null };
        if (!r.ok) throw new Error(`worked-example ${r.status}`);
        return r.json();
      })
      .then((data) => {
        if (!live) return;
        if (data.example) setExample(data.example);
        else setMissing(true);
      })
      .catch((err) => {
        logError('[examples] fetch example', err);
        if (live) setFailed(true);
      })
      .finally(() => { if (live) setLoading(false); });
    return () => { live = false; };
  }, [exampleId, attempt]);

  // ── Loading ─────────────────────────────────────────────────────────────────

  if (loading) {
    return <ExampleSkeleton />;
  }

  if (failed) {
    return (
      <LoadFailed
        layout="shell"
        header={<PageHeader title="Sparky explains" backHref="/learn/examples" backLabel="Back to examples" />}
        onRetry={() => setAttempt((n) => n + 1)}
      />
    );
  }

  if (missing || !example) {
    return (
      <WidePage className="min-h-screen pb-24 tab:pb-12">
        <PageHeader title="Sparky explains" backHref="/learn/examples" backLabel="Back to examples" />
        <div className="px-4 pt-5 tab:pt-1 max-w-[560px]">
          <EmptyState
            mood="thinking"
            title="We couldn't find that example."
            action={{ label: 'See all examples', href: '/learn/examples' }}
          />
        </div>
      </WidePage>
    );
  }

  return (
    <WidePage className="min-h-screen pb-6 tab:pb-10">
      <PageHeader
        title="Sparky explains"
        subtitle={<><span className="capitalize">{example.topic.replace(/_/g, ' ')}</span> &middot; Grade {example.grade}</>}
        backHref="/learn/examples"
        backLabel="Back to examples"
        right={<span className="shrink-0 text-caption font-extrabold text-white">{example.difficulty}</span>}
      />
      <WorkedExampleView key={example.id} example={example} />
    </WidePage>
  );
}
