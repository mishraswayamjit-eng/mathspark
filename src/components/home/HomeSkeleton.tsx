import { WidePage } from '@/components/ui/PageColumn';
import { HomeGrid } from '@/components/home/HomeLayout';

// The one Home skeleton. Used by home/loading.tsx and by anything else that has
// to wait on the Home screen, so the child only ever sees a single placeholder.
// It uses the real page's layout (HomeGrid) and mirrors it block for block
// (greeting, "Next up" card, stats, "Then" list, Sparky's note) at every size,
// so nothing jumps when the content arrives.
// No hooks: works as a server or a client component.

const BLOCK = 'bg-soft animate-pulse';

function GreetingBones() {
  return (
    <div className="flex items-end justify-between gap-3">
      <div className="flex-1 min-w-0 space-y-2.5">
        <div className={`h-4 rounded w-44 ${BLOCK}`} />
        <div className={`h-9 rounded-note w-72 max-w-full bg-line animate-pulse`} />
      </div>
      <div className={`tab:hidden w-12 h-12 rounded-full shrink-0 ${BLOCK}`} />
    </div>
  );
}

function NextUpBones() {
  return (
    <div className="mt-4 bg-card rounded-card border-2 border-line px-[18px] pt-[22px] pb-[18px] tab:p-6 lap:px-[30px] lap:py-7 min-h-[236px] lap:min-h-[180px]">
      <div className={`h-3.5 rounded w-28 ml-[62px] ${BLOCK}`} />
      <div className={`mt-4 h-8 rounded-note w-3/4 ${BLOCK}`} />
      <div className={`mt-3 h-4 rounded w-full ${BLOCK}`} />
      <div className={`mt-2 h-4 rounded w-2/3 ${BLOCK}`} />
      <div className={`mt-5 h-12 rounded-control w-full lap:w-40 ${BLOCK}`} />
    </div>
  );
}

function StatsBones() {
  return (
    <div className="flex flex-wrap gap-2">
      <div className={`h-12 rounded-control w-36 ${BLOCK}`} />
      <div className={`h-12 rounded-control w-32 ${BLOCK}`} />
      <div className={`h-12 rounded-control w-28 ${BLOCK}`} />
    </div>
  );
}

function ThenBones() {
  return (
    <div>
      <div className="flex items-center justify-between mb-3">
        <div className={`h-6 rounded w-16 ${BLOCK}`} />
        <div className={`h-4 rounded w-14 ${BLOCK}`} />
      </div>
      <div className="flex flex-col gap-2.5">
        {[0, 1, 2].map((i) => (
          <div key={i} className="flex items-center gap-3 min-h-[72px] px-3.5 py-2.5 bg-card border-2 border-line rounded-card">
            <div className={`w-7 h-7 rounded-note shrink-0 ${BLOCK}`} />
            <div className={`w-11 h-11 rounded-tile shrink-0 ${BLOCK}`} />
            <div className="flex-1 space-y-2">
              <div className={`h-4 rounded w-3/4 ${BLOCK}`} />
              <div className={`h-3 rounded w-1/2 ${BLOCK}`} />
            </div>
          </div>
        ))}
        <div className="min-h-[72px] bg-card border-2 border-line rounded-card animate-pulse" />
      </div>
    </div>
  );
}

function SparkyBones() {
  return (
    <div className="flex items-end gap-3 tab:flex-col tab:items-stretch tab:gap-0">
      <div className={`shrink-0 w-[52px] h-[52px] rounded-tile tab:w-[72px] tab:h-[72px] tab:self-end tab:mr-4 tab:-mb-3 lap:w-[104px] lap:h-[104px] ${BLOCK}`} />
      <div className="flex-1 min-h-[96px] rounded-note bg-hint/60 animate-pulse" />
    </div>
  );
}

export default function HomeSkeleton() {
  return (
    <WidePage>
      <div aria-busy="true" aria-label="Getting your home screen ready">
        <HomeGrid
          greeting={<GreetingBones />}
          next={<NextUpBones />}
          stats={<StatsBones />}
          then={<ThenBones />}
          sparky={<SparkyBones />}
        />
      </div>
    </WidePage>
  );
}
