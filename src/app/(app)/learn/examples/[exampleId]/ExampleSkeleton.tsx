import PageHeader from '@/components/ui/PageHeader';
import LoadingState from '@/components/ui/LoadingState';
import { WidePage } from '@/components/ui/PageColumn';

// The one loading skeleton for a worked example, in the stage's layout: the
// question card, with the side pane beside it from 1180px. Used by loading.tsx
// and by page.tsx while the example loads, so both show the same placeholder.
export default function ExampleSkeleton() {
  return (
    <WidePage className="min-h-screen pb-24">
      <PageHeader title="Sparky explains" backHref="/learn/examples" backLabel="Back to examples" />
      <div className="px-3 pt-5 tab:px-0 tab:pt-1 grid grid-cols-1 gap-5 min-[1180px]:grid-cols-[minmax(0,1fr)_360px] lap:grid-cols-[minmax(0,1fr)_420px]">
        <LoadingState rows={2} shape="card" label="Getting the example ready" />
        <div className="hidden min-[1180px]:block" aria-hidden="true">
          <LoadingState rows={1} shape="card" label="Getting the example ready" />
        </div>
      </div>
    </WidePage>
  );
}
