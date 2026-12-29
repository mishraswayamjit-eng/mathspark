import LoadingState from '@/components/ui/LoadingState';
import { WidePage } from '@/components/ui/PageColumn';

// The one placeholder for a running test: test/[testId]/page.tsx shows this same
// component while the test loads, so the child never sees the /test menu first.
// The top bar is as tall as the test's own bar (an ink bar on a phone, a title
// strip on the paper from `tab`). Below it, the outline of a question stage:
// the question card, then the answer rows, with a side pane from `lap`. A
// running test has no app navigation, so this brings its own margins. The
// pulse stops under reduced motion.
export default function TestSessionLoading() {
  return (
    <WidePage className="min-h-screen">
      <div className="h-16 bg-ink tab:hidden" aria-hidden="true" />
      {/* From tab the test's header is pinned on a strip of canvas, not an ink bar. */}
      <div className="hidden tab:flex items-center pt-4 pb-3 px-8 lap:px-12 border-b-2 border-line" aria-hidden="true">
        <div className="h-8 bg-line rounded-note w-48 motion-safe:animate-pulse" />
      </div>
      <div className="mx-auto max-w-[1336px] px-4 pt-4 pb-24 tab:px-8 tab:pt-6 lap:px-12 grid grid-cols-1 gap-5 items-start lap:grid-cols-[minmax(0,1fr)_420px] lap:gap-8">
        <div className="space-y-4 min-w-0">
          <div className="h-44 tab:h-56 rounded-card border-2 border-line bg-card p-5 space-y-3 motion-safe:animate-pulse" aria-hidden="true">
            <div className="h-4 w-1/4 rounded-full bg-soft" />
            <div className="h-5 w-3/4 rounded-full bg-soft" />
            <div className="h-5 w-1/2 rounded-full bg-soft" />
          </div>
          <LoadingState rows={4} label="Getting your test ready" />
        </div>
        <div className="hidden lap:block" aria-hidden="true">
          <LoadingState rows={2} shape="card" />
        </div>
      </div>
    </WidePage>
  );
}
