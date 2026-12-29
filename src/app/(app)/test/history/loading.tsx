import PageHeader from '@/components/ui/PageHeader';
import LoadingState from '@/components/ui/LoadingState';
import Panes from '@/components/ui/Panes';
import { WidePage } from '@/components/ui/PageColumn';

// The one placeholder for the list of past tests: test/history/page.tsx shows this
// same component while the list loads.
//
// This screen has no app navigation (chrome-free), so the placeholder brings its own margins.
// A generic placeholder in the Notebook look while this screen is being rebuilt:
// the real header (ink bar on a phone, the title on the paper from `tab`), then
// cards, with a list beside them from `tab`. The pulse stops under reduced motion.
export default function TestHistoryLoading() {
  return (
    <WidePage className="mx-auto max-w-[1336px] pb-24 tab:pb-12 tab:px-4 lap:px-8">
      <PageHeader title="Test history" backHref="/test" backLabel="Back to tests" />
      <div className="px-4 pt-4 tab:pt-2">
        <Panes
          main={<LoadingState rows={4} shape="row" label="Getting your past tests ready" />}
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
