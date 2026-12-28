import LoadingState from '@/components/ui/LoadingState';

// Shown while a route under /practice loads. It has the outline of a page in
// the app (the 64px header bar, then rows). The bar carries no title, because
// the routes beneath /practice that have no loading file of their own show it
// too, so it is drawn here instead of with PageHeader (which needs a title).
export default function PracticeLoading() {
  return (
    <div className="min-h-screen bg-paper pb-24">
      <div className="sticky top-0 z-40 bg-ink px-4 min-h-[64px] py-2 flex items-center" aria-hidden="true">
        <div className="h-5 bg-white/20 rounded-note w-28 animate-pulse" />
      </div>
      <div className="max-w-lg mx-auto px-4 pt-4">
        <LoadingState rows={5} label="Getting things ready" />
      </div>
    </div>
  );
}
