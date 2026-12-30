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
        <Sparky mood="hello" size={32} />
        <p className="font-display text-title text-ink">
          What&apos;s next?
        </p>
      </div>

      {/* Suggestion cards */}
      <div className="space-y-2">
        {suggestions.map((s, i) => (
          <ListRow key={i} href={s.url} icon={s.icon} title={s.label} sub={s.sublabel} />
        ))}
      </div>
    </div>
  );
}
