import PageHeader from '@/components/ui/PageHeader';
import LoadingState from '@/components/ui/LoadingState';
import Panes from '@/components/ui/Panes';
import { WidePage } from '@/components/ui/PageColumn';

// The one loading skeleton for a lesson level. Used by loading.tsx and by
// page.tsx while the level loads, so both show the same placeholder.
//
// A generic placeholder in the Notebook look while this screen is being rebuilt:
// the real header (ink bar on a phone, the title on the paper from `tab`), then
// cards, with a list beside them from `tab`. The pulse stops under reduced motion.
export default function LessonLevelSkeleton({ backHref = '/learn/lessons' }: { backHref?: string }) {
  return (
    <WidePage className="pb-24 tab:pb-12">
      <PageHeader title="Concept lessons" backHref={backHref} backLabel="Back" />
      <div className="px-4 pt-4 tab:px-0 tab:pt-2 max-w-[1240px]">
        <Panes
          main={<LoadingState rows={2} shape="card" label="Getting your lesson ready" />}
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
