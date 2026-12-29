import PageHeader from '@/components/ui/PageHeader';
import LoadingState from '@/components/ui/LoadingState';
import Panes from '@/components/ui/Panes';
import { WidePage } from '@/components/ui/PageColumn';

// A public profile has its own placeholder, so it does not show the "my profile" one first.
//
// This screen has no app navigation (chrome-free), so the placeholder brings its own margins.
// A generic placeholder in the Notebook look while this screen is being rebuilt:
// the real header (ink bar on a phone, the title on the paper from `tab`), then
// cards, with a list beside them from `tab`. The pulse stops under reduced motion.
export default function PublicProfileLoading() {
  return (
    <WidePage className="mx-auto max-w-[1336px] pb-24 tab:pb-12 tab:px-4 lap:px-8">
      <PageHeader title="Profile" />
      <div className="px-4 pt-4 tab:pt-2">
        <Panes
          main={<LoadingState rows={2} shape="card" label="Getting this profile ready" />}
          side={
            <div className="hidden tab:block" aria-hidden="true">
              <LoadingState rows={3} />
            </div>
          }
        />
      </div>
    </WidePage>
  );
}
