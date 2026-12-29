'use client';

import ListRow from '@/components/ui/ListRow';
import Sparky from '@/components/Sparky';
import type { IconName } from '@/components/ui/Icon';
import type { WhatsNextSuggestion } from '@/lib/whatsNext';

// The suggestions still carry an emoji (`icon`) from src/lib/whatsNext.ts; the
// row draws the matching Notebook icon instead.
const ICON_FOR: Record<string, IconName> = {
  '📝': 'practise',
  '👁️': 'play',
  '🚀': 'rocket',
  '🃏': 'cards',
  '💪': 'target',
  '🔥': 'streak',
  '🗺️': 'learn',
};

function suggestionIcon(s: WhatsNextSuggestion): IconName {
  return ICON_FOR[s.icon] ?? 'arrow-right';
}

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
          <ListRow key={i} href={s.url} icon={suggestionIcon(s)} title={s.label} sub={s.sublabel} />
        ))}
      </div>
    </div>
  );
}
