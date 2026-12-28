import PageHeader from '@/components/ui/PageHeader';
import LoadingState from '@/components/ui/LoadingState';

// The one loading skeleton for a lesson level. Used by loading.tsx and by
// page.tsx while the level loads, so both show the same placeholder.
export default function LessonLevelSkeleton({ backHref = '/learn/lessons' }: { backHref?: string }) {
  return (
    <div className="min-h-screen bg-paper pb-24">
      <PageHeader title="Concept lessons" backHref={backHref} backLabel="Back" />
      <div className="max-w-lg mx-auto px-4 pt-5">
        <LoadingState rows={2} shape="card" label="Getting your lesson ready" />
      </div>
    </div>
  );
}
