import PageHeader from '@/components/ui/PageHeader';
import LoadingState from '@/components/ui/LoadingState';
import Stage from '@/components/ui/Stage';
import { WidePage } from '@/components/ui/PageColumn';

// The one loading skeleton for a lesson level, in the stage's layout
// (LessonViewer): the pinned header with its right-hand chip, the big card on a
// narrow-side Stage, and the side pane beside it from 1180px. Used by
// loading.tsx and by page.tsx while the level loads, so both show the same
// placeholder. No hooks.
export default function LessonLevelSkeleton({ backHref = '/learn/lessons' }: { backHref?: string }) {
  return (
    <WidePage className="min-h-screen pb-6 tab:pb-10">
      <PageHeader
        title="Concept lessons"
        backHref={backHref}
        backLabel="Back"
        right={<span aria-hidden="true" className="block h-4 w-14 rounded-full bg-card/30" />}
      />
      <div className="px-3 pt-5 tab:px-0 tab:pt-1">
        <Stage
          sideWidth="narrow"
          stage={
            <div role="status" aria-live="polite" className="h-[60vh] rounded-card border-outline border-line bg-card shadow-card motion-safe:animate-pulse">
              <span className="sr-only">Getting your lesson ready</span>
            </div>
          }
          side={
            <div className="hidden min-[1180px]:block" aria-hidden="true">
              <LoadingState rows={2} shape="card" />
            </div>
          }
        />
      </div>
    </WidePage>
  );
}
