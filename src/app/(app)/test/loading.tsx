import PageHeader from '@/components/ui/PageHeader';
import LoadingState from '@/components/ui/LoadingState';
import Panes from '@/components/ui/Panes';
import { WidePage } from '@/components/ui/PageColumn';

// A generic placeholder in the Notebook look while this screen is being rebuilt:
// the real header (ink bar on a phone, the title on the paper from `tab`), then
// cards, with a list beside them from `tab`. The pulse stops under reduced motion.
export default function TestLoading() {
  return (
    <WidePage className="pb-24 tab:pb-12">
      <PageHeader title="Tests" subtitle="Timed · No hints · Your score at the end" backHref="/practice" backLabel="Back" />
      <div className="px-4 pt-4 tab:px-0 tab:pt-2 max-w-[1240px]">
        <Panes
          main={<LoadingState rows={3} shape="card" label="Getting the tests ready" />}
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
