import PageHeader from '@/components/ui/PageHeader';
import LoadingState from '@/components/ui/LoadingState';
import { WidePage } from '@/components/ui/PageColumn';

// The placeholder for a lesson topic's level map, in the page's own layout:
// the topic card and the stops (stacked on a phone; side by side from `tab`).
// Used by page.tsx while the topic arrives (loading.tsx can render it too).
export default function LevelMapSkeleton() {
  return (
    <WidePage className="max-w-[1240px] min-h-screen pb-24 tab:pb-12">
      <PageHeader title="Concept lessons" backHref="/learn/lessons" backLabel="Back" />
      <div className="px-4 pt-5 tab:pt-1 grid grid-cols-1 gap-6 tab:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)] lap:grid-cols-[minmax(0,1fr)_380px] lap:gap-8">
        <div className="tab:order-2">
          <LoadingState rows={1} shape="card" label="Getting the levels ready" />
        </div>
        <div className="tab:order-1" aria-hidden="true">
          <LoadingState rows={5} label="Getting the levels ready" />
        </div>
      </div>
    </WidePage>
  );
}
