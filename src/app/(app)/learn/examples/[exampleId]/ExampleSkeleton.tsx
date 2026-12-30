import PageHeader from '@/components/ui/PageHeader';
import LoadingState from '@/components/ui/LoadingState';
import Stage from '@/components/ui/Stage';
import { WidePage } from '@/components/ui/PageColumn';

// The one loading skeleton for a worked example, in the stage's layout
// (WorkedExampleView): the pinned header with its right-hand chip, the question
// card on the Stage, and the side pane below it (phone, tablet upright) or
// beside it from 1180px. Used by loading.tsx and by page.tsx while the example
// loads, so both show the same placeholder. No hooks.
export default function ExampleSkeleton() {
  return (
    <WidePage className="min-h-screen pb-6 tab:pb-10">
      <PageHeader
        title="Sparky explains"
        backHref="/learn/examples"
        backLabel="Back to examples"
        right={<span aria-hidden="true" className="block h-4 w-14 rounded-full bg-card/30" />}
      />
      <div className="px-3 pt-5 tab:px-0 tab:pt-1">
        <Stage
          stage={<LoadingState rows={2} shape="card" label="Getting the example ready" />}
          side={
            <div aria-hidden="true">
              <LoadingState rows={1} shape="card" />
            </div>
          }
        />
      </div>
    </WidePage>
  );
}
