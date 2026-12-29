// The one loading skeleton for /leaderboard.
// - LeagueListLoading is the loader page.tsx shows in place of the list while
//   this week's league loads.
// - The default export is the whole page in its loading state (header, status
//   card, list) and is what loading.tsx shows. A generic placeholder in the
//   Notebook look while the page is being rebuilt: the real header (ink bar on a
//   phone, the title on the paper from `tab`), the status card, then the list
//   (beside the card from `tab`). The pulse stops under reduced motion.
import PageHeader from '@/components/ui/PageHeader';
import LoadingState from '@/components/ui/LoadingState';
import Panes from '@/components/ui/Panes';
import { WidePage } from '@/components/ui/PageColumn';

export function LeagueListLoading() {
  return <LoadingState rows={6} label="Getting your league ready" />;
}

export default function LeaderboardSkeleton() {
  return (
    <WidePage className="pb-24 tab:pb-12">
      <PageHeader title="League" subtitle="Earn XP and get promoted!" backHref="/progress" />
      <div className="px-4 pt-4 tab:px-0 tab:pt-2 max-w-[1240px]">
        <Panes
          main={<LoadingState rows={1} shape="card" label="Getting your league ready" />}
          side={
            <div aria-hidden="true">
              <LoadingState rows={6} />
            </div>
          }
        />
      </div>
    </WidePage>
  );
}
