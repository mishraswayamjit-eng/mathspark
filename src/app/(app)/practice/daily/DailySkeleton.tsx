import Sparky from '@/components/Sparky';
import { WidePage } from '@/components/ui/PageColumn';

// The one loader for the daily challenge. Used by loading.tsx and by page.tsx
// while today's challenge loads, so both show the same thing. Drawn like the
// page's other waiting moments (CenteredMoment in page.tsx): Sparky and one
// line on a pop card in the middle of the screen.
export default function DailySkeleton() {
  return (
    <WidePage className="min-h-screen flex items-center justify-center px-4 py-8 tab:px-0">
      <div
        className="ui-card ui-card-pop w-full max-w-[560px] p-6 tab:p-8 flex flex-col items-center gap-4 text-center"
        role="status"
        aria-live="polite"
      >
        <Sparky mood="thinking" size={72} />
        <p className="text-body font-bold text-ink-muted motion-safe:animate-pulse">
          Getting today&apos;s challenge ready…
        </p>
      </div>
    </WidePage>
  );
}
