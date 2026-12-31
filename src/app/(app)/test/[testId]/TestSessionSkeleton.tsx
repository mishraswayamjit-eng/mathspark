import Stage from '@/components/ui/Stage';
import { WidePage } from '@/components/ui/PageColumn';

// The one placeholder for a running test, in the test's own layout
// (TestSessionView): the ink bar on a phone or the pinned title strip from
// `tab`, the question card on the stage, and the question grid below it or,
// from 1180px, beside it. The page shows it while the test loads, so the child
// never sees the /test menu first. No hooks: a server or a client component.

const BLOCK = 'bg-soft motion-safe:animate-pulse';

export default function TestSessionSkeleton() {
  return (
    <WidePage className="min-h-screen bg-paper">
      <div role="status" aria-live="polite">
        <span className="sr-only">Getting your test ready</span>

        <div aria-hidden="true">
          {/* Phone: the ink bar. From `tab`: the title strip pinned on the paper. */}
          <div className="h-16 bg-night shell-header tab:hidden" />
          <div className="hidden tab:block px-8 pt-4 bg-canvas lap:px-12">
            <div className="mx-auto max-w-[1320px] flex items-center gap-4 pb-3 border-b-2 border-line">
              <div className="w-12 h-12 rounded-control bg-card border-outline border-line shadow-card" />
              <div className="h-8 w-48 rounded-note bg-line motion-safe:animate-pulse" />
              <div className="ml-auto h-12 w-36 rounded-control bg-night" />
            </div>
          </div>

          <div className="px-4 pt-4 tab:px-8 tab:pt-6 lap:px-12">
            <Stage
              stage={
                <div className="ui-card p-4 tab:p-7 lap:px-10 lap:py-8 grid gap-4 tab:gap-5">
                  <div className="flex items-center gap-2">
                    <div className={`h-7 w-12 rounded-full ${BLOCK}`} />
                    <div className={`h-7 w-20 rounded-full ${BLOCK}`} />
                    <div className={`ml-auto h-12 w-24 rounded-full ${BLOCK}`} />
                  </div>
                  <div className={`h-6 w-11/12 rounded-full ${BLOCK}`} />
                  <div className={`h-6 w-2/3 rounded-full ${BLOCK}`} />
                  <div className="grid gap-3 pt-1">
                    {[0, 1, 2, 3].map((i) => (
                      <div key={i} className="h-14 rounded-card border-outline border-line bg-card shadow-card flex items-center gap-3 px-3.5">
                        <div className={`w-9 h-9 rounded-full ${BLOCK}`} />
                        <div className={`h-4 w-1/2 rounded-full ${BLOCK}`} />
                      </div>
                    ))}
                  </div>
                </div>
              }
              side={
                <div className="bg-card border-outline border-line shadow-card rounded-card p-4 grid gap-3">
                  <div className={`h-5 w-28 rounded-full ${BLOCK}`} />
                  <div className="grid grid-cols-[repeat(auto-fill,minmax(48px,1fr))] gap-2.5">
                    {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((i) => (
                      <div key={i} className="h-12 rounded-tile border-2 border-dashed border-line" />
                    ))}
                  </div>
                </div>
              }
            />
          </div>
        </div>
      </div>
    </WidePage>
  );
}
