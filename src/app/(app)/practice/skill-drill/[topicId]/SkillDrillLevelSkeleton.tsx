import PageHeader from '@/components/ui/PageHeader';
import LoadingState from '@/components/ui/LoadingState';
import Panes from '@/components/ui/Panes';
import { WidePage } from '@/components/ui/PageColumn';

// The one loading skeleton for a skill-drill level (the list of sessions).
// Used by loading.tsx and by [levelId]/page.tsx while the sessions load.
//
// A generic placeholder in the Notebook look while this screen is being rebuilt:
// the real header (ink bar on a phone, the title on the paper from `tab`), then
// cards, with a list beside them from `tab`. The pulse stops under reduced motion.
export default function SkillDrillLevelSkeleton() {
  return (
    <WidePage className="pb-24 tab:pb-12">
      <PageHeader title="Skill drills" backHref="/practice/skill-drill" backLabel="Back to skill drills" />
      <div className="px-4 pt-4 tab:px-0 tab:pt-2 max-w-[1240px]">
        <Panes
          main={<LoadingState rows={4} shape="row" label="Getting this level ready" />}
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
