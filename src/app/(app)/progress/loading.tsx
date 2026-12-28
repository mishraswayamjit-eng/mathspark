import PageHeader from '@/components/ui/PageHeader';
import LoadingState from '@/components/ui/LoadingState';

// Same as the loading state inside progress/page.tsx, so the route loader and
// the page's own loader are one placeholder. Keep the two in step.
export default function ProgressLoading() {
  return (
    <div className="min-h-screen bg-paper pb-24">
      <PageHeader title="My progress" avatar />
      <div className="max-w-lg mx-auto px-4 pt-4">
        <LoadingState rows={4} shape="card" label="Getting your progress ready" />
      </div>
    </div>
  );
}
