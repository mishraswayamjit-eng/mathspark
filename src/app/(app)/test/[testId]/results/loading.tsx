import PageHeader from '@/components/ui/PageHeader';
import LoadingState from '@/components/ui/LoadingState';

// The one placeholder for test results: test/[testId]/results/page.tsx shows this
// same component while the results load.
export default function TestResultsLoading() {
  return (
    <div className="min-h-screen bg-paper pb-8">
      <PageHeader title="Your results" backHref="/test" backLabel="Back to tests" />
      <div className="max-w-lg mx-auto px-4 pt-5">
        <LoadingState rows={3} shape="card" label="Getting your results ready" />
      </div>
    </div>
  );
}
