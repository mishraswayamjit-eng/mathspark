// The one loading skeleton for /flashcards.
// - FlashcardsBodySkeleton is what page.tsx shows under its (real) header while
//   the decks load. It reserves the stats strip, so nothing jumps when data lands.
// - The default export adds the real header and is what loading.tsx shows while
//   the route itself loads: a generic placeholder in the Notebook look while the
//   page is being rebuilt (ink bar on a phone, the title on the paper from `tab`).
// The pulse stops under reduced motion.

import PageHeader from '@/components/ui/PageHeader';

const BLOCK = 'bg-card border-2 border-line rounded-card motion-safe:animate-pulse';
const TITLE = 'h-7 mx-1 bg-line rounded-full motion-safe:animate-pulse';

export function FlashcardsBodySkeleton() {
  return (
    <>
      {/* Stats strip: totals card + "new cards today" row */}
      <div className="space-y-3">
        <div className={`h-[76px] ${BLOCK}`} />
        <div className={`h-12 ${BLOCK}`} />
      </div>
      {/* Quick Start decks */}
      <div className="space-y-3">
        <div className={`w-28 ${TITLE}`} />
        {Array.from({ length: 3 }).map((_, i) => (
          <div key={i} className={`h-[76px] ${BLOCK}`} />
        ))}
      </div>
      {/* Game modes */}
      <div className="space-y-3">
        <div className={`w-32 ${TITLE}`} />
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className={`h-[76px] ${BLOCK}`} />
        ))}
      </div>
    </>
  );
}

export default function FlashcardsSkeleton() {
  return (
    <div className="pb-24 tab:pb-12">
      <PageHeader title="Sparky's Cards" backHref="/practice" />
      <div className="px-4 pt-4 tab:px-0 tab:pt-2 space-y-6" role="status" aria-live="polite">
        <span className="sr-only">Getting your cards ready</span>
        <FlashcardsBodySkeleton />
      </div>
    </div>
  );
}
