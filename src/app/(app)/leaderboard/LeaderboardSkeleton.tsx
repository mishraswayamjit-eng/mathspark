// The one loading skeleton for /leaderboard.
// - LeagueListLoading is the loader page.tsx shows in place of the list while
//   this week's league loads (it lives in LeagueParts and is re-exported here).
// - The default export is the whole page in its loading state (header, the
//   switch, the list and the league card in the real page's panes) and is what
//   loading.tsx shows, so the route loader and the page's own loader look the same.
import LoadingState from '@/components/ui/LoadingState';
import { LeagueFrame, LeaguePanes, LeagueListLoading } from './LeagueParts';

export { LeagueListLoading };

const BLOCK = 'bg-soft motion-safe:animate-pulse';

export default function LeaderboardSkeleton() {
  return (
    <LeagueFrame>
      <div className={`h-[56px] w-full max-w-[420px] rounded-control ${BLOCK}`} aria-hidden="true" />
      <LeaguePanes
        list={
          <div className="space-y-4" aria-hidden="true">
            <div className={`h-[56px] rounded-control ${BLOCK}`} />
            <LoadingState rows={6} />
          </div>
        }
        side={<LoadingState rows={1} shape="card" label="Getting your league ready" />}
      />
    </LeagueFrame>
  );
}
