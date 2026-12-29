import LoadingState from '@/components/ui/LoadingState';

// The one placeholder for a running test: test/[testId]/page.tsx shows this same
// component while the test loads, so the child never sees the /test menu first.
// The top bar is as tall as the test's own bar.
export default function TestSessionLoading() {
  return (
    <div className="min-h-screen bg-paper">
      <div className="h-16 bg-ink" aria-hidden="true" />
      <div className="max-w-lg mx-auto px-4 pt-4">
        <LoadingState rows={5} label="Getting your test ready" />
      </div>
    </div>
  );
}
