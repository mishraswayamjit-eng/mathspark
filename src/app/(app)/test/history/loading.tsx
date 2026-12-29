import PageHeader from '@/components/ui/PageHeader';
import LoadingState from '@/components/ui/LoadingState';

// The one placeholder for the list of past tests: test/history/page.tsx shows this
// same component while the list loads.
export default function TestHistoryLoading() {
  return (
    <div className="min-h-screen bg-paper pb-8">
      <PageHeader title="Test history" backHref="/test" backLabel="Back to tests" />
      <div className="max-w-lg mx-auto px-4 pt-5">
        <LoadingState rows={4} label="Getting your past tests ready" />
      </div>
    </div>
  );
}
