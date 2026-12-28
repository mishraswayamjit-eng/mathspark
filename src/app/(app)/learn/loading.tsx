import PageHeader from '@/components/ui/PageHeader';
import LoadingState from '@/components/ui/LoadingState';

export default function LearnLoading() {
  return (
    <div className="min-h-screen bg-paper pb-24">
      <PageHeader title="Learn" subtitle="Pick a topic and see how far you are" />
      <div className="max-w-lg mx-auto px-4 pt-5">
        <LoadingState rows={6} label="Getting your topics ready" />
      </div>
    </div>
  );
}
