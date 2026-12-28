import PageHeader from '@/components/ui/PageHeader';
import LoadingState from '@/components/ui/LoadingState';

// Same placeholder as the one inside parent/[studentId]/page.tsx, so the two
// do not show one after the other. Keep the two in step.
export default function Loading() {
  return (
    <div className="min-h-screen bg-paper pb-12">
      <PageHeader title="Progress report" />
      <div className="max-w-lg mx-auto px-4 pt-4">
        <LoadingState rows={4} shape="card" label="Getting the progress report ready" />
      </div>
    </div>
  );
}
