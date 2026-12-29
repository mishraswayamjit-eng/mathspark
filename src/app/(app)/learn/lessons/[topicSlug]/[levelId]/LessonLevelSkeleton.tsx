import PageHeader from '@/components/ui/PageHeader';
import LoadingState from '@/components/ui/LoadingState';
import { WidePage } from '@/components/ui/PageColumn';

// The one loading skeleton for a lesson level, in the stage's layout: the big
// card, with the side pane beside it from 1180px. Used by loading.tsx and by
// page.tsx while the level loads, so both show the same placeholder.
export default function LessonLevelSkeleton({ backHref = '/learn/lessons' }: { backHref?: string }) {
  return (
    <WidePage className="min-h-screen pb-24">
      <PageHeader title="Concept lessons" backHref={backHref} backLabel="Back" />
      <div className="px-3 pt-5 tab:px-0 tab:pt-1 grid grid-cols-1 gap-5 min-[1180px]:grid-cols-[minmax(0,1fr)_300px] lap:grid-cols-[minmax(0,1fr)_360px]">
        <div role="status" aria-live="polite" className="h-[60vh] rounded-card border-2 border-line bg-card motion-safe:animate-pulse">
          <span className="sr-only">Getting your lesson ready</span>
        </div>
        <div className="hidden min-[1180px]:block" aria-hidden="true">
          <LoadingState rows={2} shape="card" label="Getting your lesson ready" />
        </div>
      </div>
    </WidePage>
  );
}
