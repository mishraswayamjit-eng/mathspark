import PageHeader from '@/components/ui/PageHeader';
import { WidePage } from '@/components/ui/PageColumn';

// The placeholder for the Tests screen, in its own layout (TestHubView): the
// header, then the three test cards (stacked on a phone, two and one on a
// tablet, three in a row on a laptop). No hooks: for test/loading.tsx.

const BLOCK = 'bg-soft motion-safe:animate-pulse';

function CardBones({ className = '' }: { className?: string }) {
  return (
    <div className={`ui-card p-6 grid gap-4 ${className}`}>
      <div className="flex items-start gap-3">
        <div className={`w-14 h-14 rounded-tile shrink-0 ${BLOCK}`} />
        <div className="flex-1 grid gap-2">
          <div className={`h-5 w-1/2 rounded-full ${BLOCK}`} />
          <div className={`h-4 w-2/3 rounded-full ${BLOCK}`} />
          <div className={`h-4 w-5/6 rounded-full ${BLOCK}`} />
        </div>
      </div>
      <div className={`h-12 rounded-control ${BLOCK}`} />
    </div>
  );
}

export default function TestHubSkeleton() {
  return (
    <WidePage className="min-h-screen pb-24 tab:pb-12">
      <PageHeader title="Tests" subtitle="Timed · No hints · Your score at the end" backHref="/practice" backLabel="Back" />
      <div className="px-4 pt-5 tab:px-0 tab:pt-2" role="status" aria-live="polite">
        <span className="sr-only">Getting the tests ready</span>
        <div className="max-w-[1240px] grid gap-6 tab:grid-cols-2 tab:items-start lap:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,1.3fr)]" aria-hidden="true">
          <CardBones />
          <CardBones />
          <CardBones className="tab:col-span-2 lap:col-span-1" />
        </div>
      </div>
    </WidePage>
  );
}
