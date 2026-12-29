import type { ReactNode } from 'react';
import Sparky from '@/components/Sparky';
import type { SparkyMood } from '@/components/Sparky';
import Button from '@/components/ui/Button';

// What a screen shows when there is nothing to list yet: Sparky, one friendly
// line, and one thing to do about it. Never a bare grey sentence.

export interface EmptyStateProps {
  title: string;
  /** One more short line, if the title is not enough. */
  line?: string;
  mood?: SparkyMood;
  action?: { label: string; href?: string; onClick?: () => void };
  /** Inside a card that already has a border. */
  bare?: boolean;
  children?: ReactNode;
}

export default function EmptyState({ title, line, mood = 'encouraging', action, bare = false, children }: EmptyStateProps) {
  return (
    <div className={`flex flex-col items-center text-center gap-2 ${bare ? 'py-4' : 'ui-card py-6'}`}>
      <Sparky mood={mood} size={72} />
      <h2 className="font-display text-title text-ink">{title}</h2>
      {line ? <p className="text-label text-ink-muted max-w-[32ch]">{line}</p> : null}
      {children}
      {action ? (
        <div className="mt-2">
          <Button href={action.href} onClick={action.onClick}>
            {action.label}
          </Button>
        </div>
      ) : null}
    </div>
  );
}
