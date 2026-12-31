import { ProgressFrame, ProgressGrid } from './ProgressView';

// The one Progress placeholder, laid out with the real page's grid (ProgressGrid)
// so nothing jumps when the numbers arrive: the switch, the hero, the week and
// readiness cards, the topic tiles, Sparky's note and the two links, at every
// size. page.tsx shows it while loading; progress/loading.tsx should show it too.
// No hooks: works as a server or a client component.

const BLOCK = 'bg-soft motion-safe:animate-pulse';

function Bones({ className }: { className: string }) {
  return <div className={`rounded-full ${BLOCK} ${className}`} />;
}

export default function ProgressSkeleton() {
  return (
    <ProgressFrame>
      <div role="status" aria-live="polite">
        <span className="sr-only">Getting your progress ready</span>
        <div aria-hidden="true">
          <ProgressGrid
            top={<div className={`h-[56px] w-full max-w-[420px] rounded-control ${BLOCK}`} />}
            numbers={
              <>
                <div className="bg-card rounded-card border-outline border-line shadow-card p-4 min-h-[212px]">
                  <div className="flex items-center gap-4">
                    <div className={`w-28 h-28 rounded-full shrink-0 ${BLOCK}`} />
                    <div className="flex-1 space-y-2.5">
                      <Bones className="h-5 w-4/5" />
                      <Bones className="h-5 w-3/5" />
                      <Bones className="h-3.5 w-full" />
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2 mt-4">
                    <div className={`h-12 w-28 rounded-control ${BLOCK}`} />
                    <div className={`h-12 w-32 rounded-control ${BLOCK}`} />
                    <div className={`h-12 w-24 rounded-control ${BLOCK}`} />
                  </div>
                </div>
                <div className="bg-card rounded-card border-outline border-line shadow-card p-4">
                  <Bones className="h-5 w-28" />
                  <Bones className="h-3.5 w-3/5 mt-2.5" />
                  <div className="flex items-end gap-1.5 h-[118px] mt-3 border-b-2 border-line">
                    {[40, 70, 20, 90, 55, 30, 65].map((h, i) => (
                      <div key={i} className={`flex-1 rounded-t-note ${BLOCK}`} style={{ height: `${h}%` }} />
                    ))}
                  </div>
                </div>
              </>
            }
            topics={
              <div className="space-y-5">
                <Bones className="h-6 w-32" />
                <div className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,9.25rem),1fr))] gap-3">
                  {[0, 1, 2, 3, 4, 5].map((i) => (
                    <div key={i} className="bg-card rounded-card border-outline border-line shadow-card p-3 h-[132px] space-y-3">
                      <div className={`w-11 h-11 rounded-tile ${BLOCK}`} />
                      <Bones className="h-4 w-4/5" />
                      <Bones className="h-3 w-1/2" />
                    </div>
                  ))}
                </div>
              </div>
            }
            aside={
              <>
                <div className="flex items-end gap-3">
                  <div className={`w-14 h-14 rounded-tile shrink-0 ${BLOCK}`} />
                  <div className="flex-1 min-h-[96px] rounded-note bg-hint/60 motion-safe:animate-pulse" />
                </div>
                <div className={`h-16 rounded-card ${BLOCK}`} />
                <div className={`h-16 rounded-card ${BLOCK}`} />
              </>
            }
          />
        </div>
      </div>
    </ProgressFrame>
  );
}
