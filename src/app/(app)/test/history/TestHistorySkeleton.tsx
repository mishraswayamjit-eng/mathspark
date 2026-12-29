import PageHeader from '@/components/ui/PageHeader';
import LoadingState from '@/components/ui/LoadingState';
import { WidePage } from '@/components/ui/PageColumn';

// The one placeholder for the list of past tests, in the list's own layout
// (TestHistoryView): the header, then rows where the tests will be. The page
// shows it while the list loads. No hooks: also for history/loading.tsx.
export default function TestHistorySkeleton() {
  return (
    <WidePage className="min-h-screen bg-paper pb-10">
      <PageHeader title="Test history" backHref="/test" backLabel="Back to tests" column="max-w-[1100px]" />
      <div className="px-4 pt-5 tab:px-8 tab:pt-3 lap:px-12">
        <div className="mx-auto w-full max-w-[1100px]">
          <div className="max-w-[720px]">
            <LoadingState rows={4} label="Getting your past tests ready" />
          </div>
        </div>
      </div>
    </WidePage>
  );
}
