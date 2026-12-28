import type { ReactNode } from 'react';

// The one card: white, 2px line border, card radius. `pop` is the emphasised
// card (ink outline + hard shadow) and there is at most one of those per screen.
// `accent` puts a thick coloured edge on the left (a status, never decoration).

export type CardPad = 'none' | 'sm' | 'md' | 'lg';
export type CardAccent = 'action' | 'success' | 'retry' | 'star' | 'strong';

export interface CardProps {
  children: ReactNode;
  pad?: CardPad;
  pop?: boolean;
  accent?: CardAccent;
  /** `section` when the card has its own heading. */
  as?: 'div' | 'section' | 'article' | 'li';
  className?: string;
  'aria-label'?: string;
}

const PAD: Record<CardPad, string> = { none: 'p-0', sm: 'p-3', md: 'p-4', lg: 'p-6' };
const ACCENT: Record<CardAccent, string> = {
  action: 'border-l-[10px] border-l-action',
  success: 'border-l-[10px] border-l-success',
  retry: 'border-l-[10px] border-l-retry',
  star: 'border-l-[10px] border-l-star',
  strong: 'border-l-[10px] border-l-strong',
};

export function cardClass(opts: { pad?: CardPad; pop?: boolean; accent?: CardAccent; className?: string } = {}): string {
  const { pad = 'md', pop = false, accent, className = '' } = opts;
  return ['ui-card', PAD[pad], pop ? 'ui-card-pop' : '', accent ? ACCENT[accent] : '', className]
    .filter(Boolean)
    .join(' ');
}

export default function Card({ children, pad, pop, accent, as = 'div', className, ...rest }: CardProps) {
  const Tag = as;
  return (
    <Tag className={cardClass({ pad, pop, accent, className })} aria-label={rest['aria-label']}>
      {children}
    </Tag>
  );
}
