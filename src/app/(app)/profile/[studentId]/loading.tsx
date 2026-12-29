// Same loading state as the one inside profile/[studentId]/page.tsx, so a
// public profile does not show the "my profile" skeleton first. Keep the two in step.
import PageHeader from '@/components/ui/PageHeader';
import LoadingState from '@/components/ui/LoadingState';

export default function PublicProfileLoading() {
  return (
    <div className="min-h-screen bg-paper pb-24">
      <PageHeader title="Profile" />
      <main className="max-w-lg mx-auto px-4 pt-4">
        <LoadingState rows={3} shape="card" label="Getting this profile ready" />
      </main>
    </div>
  );
}
