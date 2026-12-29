// The one loading skeleton for /flashcards.
// - FlashcardsBodySkeleton is what page.tsx shows under its (real) header while
//   the decks load. It reserves the stats strip, so nothing jumps when data lands.
// - The default export adds a header bar of the same height and is what
//   loading.tsx shows while the route itself loads.

import PageHeader from '@/components/ui/PageHeader';

export function FlashcardsBodySkeleton() {
  return (
    <>
      {/* Stats strip: totals card + "new cards today" row */}
      <div className="space-y-3">
        <div className="h-[76px] bg-card border-2 border-line rounded-card animate-pulse" />
        <div className="h-12 bg-card border-2 border-line rounded-card animate-pulse" />
      </div>
      {/* Quick Start decks */}
      <div className="space-y-3">
        <div className="h-7 w-28 mx-1 bg-line rounded animate-pulse" />
        {Array.from({ length: 3 }).map((_, i) => (
          <div key={i} className="h-[76px] bg-card border-2 border-line rounded-card animate-pulse" />
        ))}
      </div>
      {/* Game modes */}
      <div className="space-y-3">
        <div className="h-7 w-32 mx-1 bg-line rounded animate-pulse" />
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="h-[76px] bg-card border-2 border-line rounded-card animate-pulse" />
        ))}
      </div>
    </>
  );
}

export default function FlashcardsSkeleton() {
  return (
    <div className="min-h-screen bg-paper pb-24">
      <PageHeader title="Sparky's Cards" backHref="/practice" />
      <div className="max-w-lg mx-auto px-4 pt-4 space-y-6" role="status" aria-live="polite">
        <span className="sr-only">Getting your cards ready</span>
        <FlashcardsBodySkeleton />
      </div>
    </div>
  );
}
