'use client';

import ListRow from '@/components/ui/ListRow';
import Sparky from '@/components/Sparky';
import type { WhatsNextSuggestion } from '@/lib/whatsNext';

export default function WhatsNextSheet({ suggestions }: { suggestions: WhatsNextSuggestion[] }) {
  if (suggestions.length === 0) return null;

  return (
    <div className="w-full space-y-3">
      {/* Header */}
      <div className="flex items-center gap-2">
        <Sparky mood="happy" size={28} />
        <p className="text-label font-extrabold text-ink-muted">
          What&apos;s Next?
        </p>
      </div>

      {/* Suggestion cards */}
      <div className="space-y-2">
        {suggestions.map((s, i) => (
          <ListRow key={i} href={s.url} emoji={s.icon} title={s.label} sub={s.sublabel} />
        ))}
      </div>
    </div>
  );
}
