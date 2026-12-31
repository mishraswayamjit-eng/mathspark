import LoadingState from '@/components/ui/LoadingState';
import Panes from '@/components/ui/Panes';
import { WidePage } from '@/components/ui/PageColumn';

// Shown while a route under /practice loads. It has the outline of the
// Practise hub (practice/page.tsx): the 64px header bar on a phone, a title and
// subtitle on the paper from `tab`, then the hub's panes (one column on a phone,
// two from `tab`, the first a little wider from `lap`). The bar carries no
// title, because the routes beneath /practice that have no loading file of
// their own show it too, so it is drawn here instead of with PageHeader (which
// needs a title). The pulse stops under reduced motion.
export default function PracticeLoading() {
  return (
    <WidePage className="min-h-screen pb-24 tab:pb-12">
      <div className="shell-header sticky top-0 z-40 bg-night px-4 min-h-[64px] py-2 flex items-center tab:hidden" aria-hidden="true">
        <div className="h-5 bg-card/20 rounded-note w-28 motion-safe:animate-pulse" />
      </div>
      {/* From tab the header is a title on the paper, not an ink bar. */}
      <div className="hidden tab:block pt-7 pb-4 space-y-2" aria-hidden="true">
        <div className="h-8 bg-line rounded-note w-48 motion-safe:animate-pulse" />
        <div className="h-4 bg-line rounded-note w-64 motion-safe:animate-pulse" />
      </div>
      <Panes
        className="px-4 pt-5 tab:px-0 tab:pt-2"
        lap="minmax(0,1.2fr) minmax(0,1fr)"
        main={<LoadingState rows={3} label="Getting things ready" />}
        side={
          <div className="hidden tab:block" aria-hidden="true">
            <LoadingState rows={4} />
          </div>
        }
      />
    </WidePage>
  );
}
