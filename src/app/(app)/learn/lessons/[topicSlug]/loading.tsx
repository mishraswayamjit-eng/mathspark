import PageHeader from '@/components/ui/PageHeader';
import LoadingState from '@/components/ui/LoadingState';

// Used by the route while it loads and by page.tsx while the topic arrives.
export default function TopicLoading() {
  return (
    <div className="min-h-screen bg-paper pb-24">
      <PageHeader title="Concept Lessons" backHref="/learn/lessons" backLabel="Back" />
      <div className="max-w-lg mx-auto px-4 pt-5">
        <LoadingState rows={5} label="Getting the levels ready" />
      </div>
    </div>
  );
}
