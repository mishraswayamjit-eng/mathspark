import PageHeader from '@/components/ui/PageHeader';
import LoadingState from '@/components/ui/LoadingState';

// The one placeholder for /chapters. Used by both loading.tsx (while the route
// loads) and page.tsx (until the child's grade is known), so the child sees a
// single placeholder in the page's real layout: the header, then topic rows.
export default function ChaptersSkeleton() {
  return (
    <div className="min-h-screen bg-paper pb-24">
      <PageHeader title="Pick a topic to practise" backHref="/practice" backLabel="Back to Practise" />
      <div className="max-w-lg mx-auto px-4 pt-5">
        <LoadingState rows={6} label="Getting your topics ready" />
      </div>
    </div>
  );
}
