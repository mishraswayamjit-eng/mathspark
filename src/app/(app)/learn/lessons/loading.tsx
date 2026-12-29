import PageHeader from '@/components/ui/PageHeader';
import LoadingState from '@/components/ui/LoadingState';

export default function LessonsLoading() {
  return (
    <div className="min-h-screen bg-paper pb-24">
      <PageHeader title="Concept lessons" backHref="/learn" backLabel="Back" />
      <div className="max-w-lg mx-auto px-4 pt-5">
        <LoadingState rows={5} label="Getting your lessons ready" />
      </div>
    </div>
  );
}
