import PageHeader from '@/components/ui/PageHeader';
import LoadingState from '@/components/ui/LoadingState';

// Mirrors test/page.tsx: the header, then the three test cards.
export default function TestLoading() {
  return (
    <div className="min-h-screen bg-paper pb-24">
      <PageHeader title="Tests" subtitle="Timed · No hints · Your score at the end" backHref="/practice" backLabel="Back" />
      <div className="max-w-lg mx-auto px-4 pt-5">
        <LoadingState rows={3} shape="card" label="Getting the tests ready" />
      </div>
    </div>
  );
}
