import PageHeader from '@/components/ui/PageHeader';
import LoadingState from '@/components/ui/LoadingState';

// The one loading skeleton for a worked example. Used by loading.tsx and by
// page.tsx while the example loads, so both show the same placeholder.
export default function ExampleSkeleton() {
  return (
    <div className="min-h-screen bg-paper pb-24">
      <PageHeader title="Sparky explains" backHref="/learn/examples" backLabel="Back to examples" />
      <div className="max-w-lg mx-auto px-4 pt-5">
        <LoadingState rows={2} shape="card" label="Getting the example ready" />
      </div>
    </div>
  );
}
