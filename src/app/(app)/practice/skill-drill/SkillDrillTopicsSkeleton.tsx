import PageHeader from '@/components/ui/PageHeader';
import { WidePage } from '@/components/ui/PageColumn';

// The one loading skeleton for /practice/skill-drill. Used by loading.tsx and
// by page.tsx while the topics load, so both show the same placeholder: the
// real header, the note and the levels (beside the topics on a laptop), then
// topic rows in families (two to a row from `tab`).

const BLOCK = 'bg-soft motion-safe:animate-pulse';

function RowBones() {
  return (
    <div className="min-h-[108px] rounded-card border-outline border-line bg-card shadow-card px-4 py-3 flex items-center gap-3">
      <div className={`w-11 h-11 rounded-[30%] shrink-0 ${BLOCK}`} />
      <div className="flex-1 grid gap-2">
        <div className={`h-4 w-1/2 rounded-full ${BLOCK}`} />
        <div className={`h-3 w-3/4 rounded-full ${BLOCK}`} />
        <div className="flex gap-1.5">
          {[0, 1, 2, 3, 4].map((i) => <div key={i} className={`w-7 h-7 rounded-[8px] ${BLOCK}`} />)}
        </div>
      </div>
    </div>
  );
}

export default function SkillDrillTopicsSkeleton() {
  return (
    <WidePage className="min-h-screen pb-24 tab:pb-12">
      <PageHeader title="Skill drills" backHref="/practice" backLabel="Back to Practise" />
      <div className="px-4 pt-5 tab:px-0 tab:pt-2" role="status" aria-live="polite">
        <span className="sr-only">Getting the skill drills ready</span>
        <div className="max-w-[1240px] grid gap-7 lap:grid-cols-[minmax(0,1fr)_340px] lap:items-start lap:gap-8" aria-hidden="true">
          <div className="grid gap-4 tab:grid-cols-2 lap:grid-cols-1 lap:col-start-2 lap:row-start-1">
            <div className={`h-28 rounded-card ${BLOCK}`} />
            <div className="h-28 rounded-card border-outline border-line bg-card shadow-card" />
          </div>
          <div className="grid gap-3 lap:col-start-1 lap:row-start-1">
            <div className={`h-6 w-32 rounded-full ${BLOCK}`} />
            <div className="grid gap-3 tab:grid-cols-2 tab:gap-4">
              {[0, 1, 2, 3, 4, 5].map((i) => <RowBones key={i} />)}
            </div>
          </div>
        </div>
      </div>
    </WidePage>
  );
}
