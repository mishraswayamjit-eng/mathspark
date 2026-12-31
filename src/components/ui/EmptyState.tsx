import type { ReactNode } from 'react';
import Sparky from '@/components/Sparky';
import type { SparkyMood } from '@/components/Sparky';
import Button from '@/components/ui/Button';
import Glyph, { type GlyphValue } from './Glyph';

// What a screen shows when there is nothing to list yet: Sparky (or a drawn
// icon), one friendly line, and one thing to do about it. Never a bare grey
// sentence. A white card with a dashed outline ("not yet", as in the mock-ups),
// in both looks: the dashed outline is a meaning, not decoration. The icon's
// disc has an ink ring in Notebook and none in Adventure.
//
//   <EmptyState title="No practice yet" line="Try a few questions." action={{ label: 'Start practising', href: '/practice' }} />
//   <EmptyState title="Nothing saved" icon="book" bare />
//
// The title is an <h2>; `titleAs="h1"` when it is the page's only heading (a full-page error).

export interface EmptyStateProps {
  title: string;
  /** One more short line, if the title is not enough. */
  line?: string;
  mood?: SparkyMood;
  /** A drawn icon (name or element) instead of Sparky. An emoji string still works but is legacy. */
  icon?: GlyphValue;
  action?: { label: string; href?: string; onClick?: () => void };
  /** Inside a card that already has a border. */
  bare?: boolean;
  children?: ReactNode;
  /** The title's heading level. Default h2; h1 when nothing else on the page is a heading. */
  titleAs?: 'h1' | 'h2';
}

export default function EmptyState({ title, line, mood = 'encouraging', icon, action, bare = false, children, titleAs = 'h2' }: EmptyStateProps) {
  const Title = titleAs;
  return (
    <div
      className={`flex flex-col items-center text-center gap-2 ${
        bare ? 'py-4' : 'bg-card rounded-card border-2 border-dashed border-ink-muted/40 px-4 py-6'
      }`}
    >
      {icon ? (
        <span
          className="w-[72px] h-[72px] rounded-full bg-soft border-outline border-line-strong grid place-items-center text-ink [--icon-fill:var(--color-sparky)]"
          aria-hidden="true"
        >
          <Glyph value={icon} size={40} />
        </span>
      ) : (
        <Sparky mood={mood} size={72} />
      )}
      <Title className="font-display text-title text-ink">{title}</Title>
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
