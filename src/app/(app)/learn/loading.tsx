import PageHeader from '@/components/ui/PageHeader';
import LoadingState from '@/components/ui/LoadingState';

// Same header and placeholder rows as learn/page.tsx shows while its topics
// arrive, so the route loader and the page's own loader are one placeholder.
export default function LearnLoading() {
  return (
    <div className="min-h-screen bg-paper pb-24">
      <PageHeader title="Learn" subtitle="Pick a topic and see how far you are" avatar />
      <div className="max-w-lg mx-auto px-4 pt-4">
        <LoadingState rows={6} label="Getting your topics ready" />
      </div>
    </div>
  );
}
