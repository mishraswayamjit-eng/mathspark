import type { ReactNode } from 'react';
import Icon, { ICON_NAMES, type IconName } from './Icon';

// The picture slot of a shared part (a ListRow tile, an EmptyState, a pill).
// It takes, in order of preference:
//   - an icon name from the drawn set:   icon="fractions"
//   - an element:                        icon={<Icon name="star" tone="star" />}
//   - an emoji string (legacy):          emoji="🍕"
// so screens can move from emoji to drawn icons one at a time. An emoji is
// drawn as text, hidden from screen readers (the part's text names the thing).
// Phase 4 removes the emoji path.
//
//   <Glyph value="lock" size={28} />

export type GlyphValue = IconName | ReactNode;

/** True when `value` is the name of a drawn icon (not an emoji or other text). */
export function isIconName(value: unknown): value is IconName {
  return typeof value === 'string' && (ICON_NAMES as readonly string[]).includes(value);
}

// Emoji have no pixel type token; pick the nearest step for the tile size.
function emojiSize(size: number): string {
  if (size <= 20) return 'text-body';
  if (size <= 30) return 'text-heading';
  return 'text-display';
}

export interface GlyphProps {
  value: GlyphValue;
  /** Icon size in px (an emoji is set at the nearest type step). */
  size?: number;
  className?: string;
}

export default function Glyph({ value, size = 24, className = '' }: GlyphProps) {
  if (value === null || value === undefined || value === false || value === '') return null;
  if (isIconName(value)) return <Icon name={value} size={size} className={className} />;
  if (typeof value === 'string') {
    return (
      <span aria-hidden="true" className={`leading-none ${emojiSize(size)} ${className}`.trim()}>
        {value}
      </span>
    );
  }
  return <>{value}</>;
}
