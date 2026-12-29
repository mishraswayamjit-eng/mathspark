'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import PageHeader from '@/components/ui/PageHeader';
import EmptyState from '@/components/ui/EmptyState';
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
  const [error, setError] = useState('');

  useEffect(() => {
    fetch(`/api/worked-examples?id=${exampleId}`)
      .then((r) => { if (!r.ok) throw new Error("Fetch failed"); return r.json(); })
      .then((data) => {
        if (data.example) {
          setExample(data.example);
        } else {
          setError("We couldn't find that example.");
        }
      })
      .catch((err) => { logError('[examples] fetch example', err); setError("We couldn't open that example. Let's try again!"); })
      .finally(() => setLoading(false));
  }, [exampleId]);

  // ── Loading ─────────────────────────────────────────────────────────────────

  if (loading) {
    return <ExampleSkeleton />;
  }

  if (error || !example) {
    return (
      <WidePage className="min-h-screen pb-24 tab:pb-12">
        <PageHeader title="Sparky explains" backHref="/learn/examples" backLabel="Back to examples" />
        <div className="px-4 pt-5 tab:pt-1 max-w-[560px]">
          <EmptyState
            mood="thinking"
            title={error || "We couldn't finish that. Let's try again!"}
            action={{ label: 'Try again', onClick: () => window.location.reload() }}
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
