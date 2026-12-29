import LoadingState from '@/components/ui/LoadingState';
import { WidePage } from '@/components/ui/PageColumn';

// Shown while a route under /practice loads. It has the outline of the
// Practise hub (practice/page.tsx): the 64px header bar on a phone, a title on
// the paper from `tab`, then rows (one column on a phone, two from `tab`). The
// bar carries no title, because the routes beneath /practice that have no
// loading file of their own show it too, so it is drawn here instead of with
// PageHeader (which needs a title).
export default function PracticeLoading() {
  return (
    <WidePage className="min-h-screen pb-24">
      <div className="sticky top-0 z-40 bg-ink px-4 min-h-[64px] py-2 flex items-center tab:hidden" aria-hidden="true">
        <div className="h-5 bg-card/20 rounded-note w-28 animate-pulse" />
      </div>
      {/* From tab the header is a title on the paper, not an ink bar. */}
      <div className="hidden tab:flex items-center pt-7 pb-4" aria-hidden="true">
        <div className="h-8 bg-line rounded-note w-48 animate-pulse" />
      </div>
      <div className="px-4 pt-4 tab:px-0 tab:pt-2 grid gap-6 tab:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <LoadingState rows={3} label="Getting things ready" />
        <div className="hidden tab:block" aria-hidden="true">
          <LoadingState rows={4} />
        </div>
      </div>
    </WidePage>
  );
}
