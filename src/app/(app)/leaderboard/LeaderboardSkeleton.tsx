// The one loading skeleton for /leaderboard.
// - LeagueListLoading is the loader page.tsx shows in place of the list while
//   this week's league loads.
// - The default export is the whole page in its loading state (header, status
//   card, list) and is what loading.tsx shows, so the route loader and the
//   page's own loader look the same.
import PageHeader from '@/components/ui/PageHeader';
import LoadingState from '@/components/ui/LoadingState';

export function LeagueListLoading() {
  return <LoadingState rows={6} label="Getting your league ready" />;
}

export default function LeaderboardSkeleton() {
  return (
    <div className="min-h-screen bg-paper pb-24">
      <PageHeader
        title={<><span aria-hidden="true">🏆 </span>League</>}
        subtitle="Earn XP and get promoted!"
        backHref="/progress"
      />
      <main className="max-w-lg mx-auto px-4 pt-4 space-y-4">
        <LoadingState rows={1} shape="card" label="Getting your league ready" />
        <div aria-hidden="true">
          <LoadingState rows={6} />
        </div>
      </main>
    </div>
  );
}
