import Sparky from '@/components/Sparky';

// The one loader for the daily challenge. Used by loading.tsx and by page.tsx
// while today's challenge loads, so both show the same thing.
export default function DailySkeleton() {
  return (
    <div
      className="min-h-screen bg-paper flex flex-col items-center justify-center px-6 gap-4"
      role="status"
      aria-live="polite"
    >
      <Sparky mood="thinking" size={64} />
      <p className="text-body font-bold text-ink-muted motion-safe:animate-pulse">
        Getting today&apos;s challenge ready…
      </p>
    </div>
  );
}
