import PageHeader from '@/components/ui/PageHeader';
import LoadingState from '@/components/ui/LoadingState';
import Panes from '@/components/ui/Panes';
import { WidePage } from '@/components/ui/PageColumn';

// The one loading skeleton for a worked example. Used by loading.tsx and by
// page.tsx while the example loads, so both show the same placeholder.
//
// A generic placeholder in the Notebook look while this screen is being rebuilt:
// the real header (ink bar on a phone, the title on the paper from `tab`), then
// cards, with a list beside them from `tab`. The pulse stops under reduced motion.
export default function ExampleSkeleton() {
  return (
    <WidePage className="pb-24 tab:pb-12">
      <PageHeader title="Sparky explains" backHref="/learn/examples" backLabel="Back to examples" />
      <div className="px-4 pt-4 tab:px-0 tab:pt-2 max-w-[1240px]">
        <Panes
          main={<LoadingState rows={2} shape="card" label="Getting the example ready" />}
          side={
            <div className="hidden tab:block" aria-hidden="true">
              <LoadingState rows={2} shape="card" />
            </div>
          }
        />
      </div>
    </WidePage>
  );
}
