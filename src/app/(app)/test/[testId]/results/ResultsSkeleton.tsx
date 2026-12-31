import PageHeader from '@/components/ui/PageHeader';
import Panes from '@/components/ui/Panes';
import LoadingState from '@/components/ui/LoadingState';
import { WidePage } from '@/components/ui/PageColumn';

// The one placeholder for test results, in the results' own layout
// (ResultsView): the score card and the next step, and from `tab` the details
// in a second pane. The page shows it while the results load. No hooks.

const BLOCK = 'bg-soft motion-safe:animate-pulse';

export default function ResultsSkeleton() {
  return (
    <WidePage className="min-h-screen bg-paper pb-10">
      <PageHeader title="Your results" backHref="/test" backLabel="Back to tests" column="max-w-[1240px]" />
      <div className="px-4 pt-5 tab:px-8 tab:pt-3 lap:px-12">
        <div className="mx-auto w-full max-w-[1240px]">
          <Panes
            tab="minmax(0,1fr) minmax(0,1.1fr)"
            lap="minmax(0,0.9fr) minmax(0,1.1fr)"
            main={
              <div className="grid gap-7">
                <div className="ui-card p-6 grid gap-4" aria-hidden="true">
                  <div className="flex flex-col items-center gap-3 tab:flex-row">
                    <div className={`h-16 w-32 rounded-note ${BLOCK}`} />
                    <div className="grid gap-2 w-full max-w-[16rem]">
                      <div className={`h-8 rounded-note ${BLOCK}`} />
                      <div className={`h-4 w-2/3 rounded-full ${BLOCK}`} />
                    </div>
                  </div>
                  <div className={`h-4 w-3/4 rounded-full ${BLOCK}`} />
                  <div className={`h-4 w-1/2 rounded-full ${BLOCK}`} />
                </div>
                <LoadingState rows={1} shape="card" label="Getting your results ready" />
              </div>
            }
            side={
              <div className="grid gap-4" aria-hidden="true">
                <div className="flex flex-wrap gap-2">
                  {[0, 1, 2, 3, 4].map((i) => (
                    <div key={i} className={`h-12 w-24 rounded-full ${BLOCK}`} />
                  ))}
                </div>
                {[0, 1, 2].map((i) => (
                  <div key={i} className="h-24 rounded-card border-outline border-line bg-card shadow-card" />
                ))}
              </div>
            }
          />
        </div>
      </div>
    </WidePage>
  );
}
