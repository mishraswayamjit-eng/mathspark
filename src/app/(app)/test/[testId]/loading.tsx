import LoadingState from '@/components/ui/LoadingState';

// The one placeholder for a running test: test/[testId]/page.tsx shows this same
// component while the test loads, so the child never sees the /test menu first.
// The top bar is as tall as the test's own bar (an ink bar on a phone, a title
// strip on the paper from `tab`).
export default function TestSessionLoading() {
  return (
    <div className="min-h-screen bg-paper">
      <div className="h-16 bg-ink tab:hidden" aria-hidden="true" />
      {/* From tab the test's header is pinned on a strip of canvas, not an ink bar. */}
      <div className="hidden tab:flex items-center pt-4 pb-3 px-4 border-b-2 border-line" aria-hidden="true">
        <div className="h-8 bg-line rounded-note w-48 animate-pulse" />
      </div>
      <div className="max-w-lg mx-auto px-4 pt-4">
        <LoadingState rows={5} label="Getting your test ready" />
      </div>
    </div>
  );
}
