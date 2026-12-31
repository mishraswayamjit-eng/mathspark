import PageHeader from '@/components/ui/PageHeader';
import { WidePage } from '@/components/ui/PageColumn';

// The one loading skeleton for a skill-drill level (the list of sessions).
// Used by loading.tsx and by [levelId]/page.tsx while the sessions load, so
// both show the same placeholder, in the level page's layout: the level chips,
// then the sessions (two to a row on a tablet, one column on a laptop) with the level's note beside
// them on a laptop.

const BLOCK = 'bg-soft motion-safe:animate-pulse';

export default function SkillDrillLevelSkeleton() {
  return (
    <WidePage className="min-h-screen pb-24 tab:pb-12">
      <PageHeader title="Skill drills" backHref="/practice/skill-drill" backLabel="Back to skill drills" />
      <div className="px-4 pt-5 tab:px-0 tab:pt-2" role="status" aria-live="polite">
        <span className="sr-only">Getting this level ready</span>
        <div className="max-w-[1240px] grid gap-6" aria-hidden="true">
          <div className="flex flex-wrap gap-2">
            {[0, 1, 2, 3].map((i) => <div key={i} className={`h-12 w-28 rounded-full ${BLOCK}`} />)}
          </div>
          <div className="grid gap-6 lap:grid-cols-[minmax(0,1fr)_340px] lap:items-start lap:gap-8">
            <div className={`h-24 rounded-card tab:max-w-[560px] lap:max-w-none lap:col-start-2 lap:row-start-1 ${BLOCK}`} />
            <div className="grid grid-cols-1 gap-3 tab:grid-cols-2 tab:gap-4 lap:grid-cols-1 lap:max-w-[720px] lap:col-start-1 lap:row-start-1">
              {[0, 1, 2, 3].map((i) => (
                <div key={i} className="h-16 rounded-card border-outline border-line bg-card shadow-card px-4 flex items-center gap-3">
                  <div className={`w-12 h-12 rounded-tile shrink-0 ${BLOCK}`} />
                  <div className="flex-1 grid gap-2">
                    <div className={`h-3.5 w-1/2 rounded-full ${BLOCK}`} />
                    <div className={`h-3 w-1/3 rounded-full ${BLOCK}`} />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </WidePage>
  );
}
