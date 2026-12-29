import type { CSSProperties } from 'react';
import Icon, { type IconName } from './Icon';
import { topicIconName } from './topicIcon';
import { topicFamily, topicFamilyClasses, type TopicFamily } from '@/data/topicColors';

// A topic's sticker: its drawn icon on a rounded square in the family colour,
// with a white edge, an ink ring and a hard ink shadow, stuck on slightly
// crooked (learn.html, home.html). The colour is the family's mid shade, which
// is a fill only; the icon stays ink.
//
//   <TopicSticker topic="gr5_fractions" />                 56px, tilted left
//   <TopicSticker topic="ch14" size="sm" tilt="right" />   44px, for list rows
//   <TopicSticker family="shape" icon="angles" size="lg" />
//   <TopicSticker topic="gr5_ratio" quiet />               no shadow (an unselected shelf item)
//
// Decorative by default (the row or card beside it names the topic). Give
// `title` when the sticker is the only thing that says which topic it is.
// The ring and shadow draw outside the box: keep 6px clear around it and do not
// put it inside `overflow-hidden`. Never on text a child must read to answer.

export type StickerSize = 'sm' | 'md' | 'lg';

const PX: Record<StickerSize, number> = { sm: 44, md: 56, lg: 72 };

export interface TopicStickerProps {
  /** A topic id (database or topic-tree node id). Gives the family and the icon. */
  topic?: string;
  /** The family, when there is no topic id. Default `number`. */
  family?: TopicFamily;
  /** Overrides the icon chosen from `topic`. */
  icon?: IconName;
  size?: StickerSize;
  /** Which way it leans. Default `left` (-5deg); `right` is +4deg. */
  tilt?: 'left' | 'right' | 'none';
  /** No hard shadow, only the ink ring (an item that is not selected). */
  quiet?: boolean;
  /** Spoken name; only when nothing next to the sticker names the topic. */
  title?: string;
  className?: string;
}

const TILT = { left: '-rotate-[5deg]', right: 'rotate-[4deg]', none: '' } as const;

export default function TopicSticker({
  topic,
  family,
  icon,
  size = 'md',
  tilt = 'left',
  quiet = false,
  title,
  className = '',
}: TopicStickerProps) {
  const fam: TopicFamily = family ?? (topic !== undefined ? topicFamily(topic) : 'number');
  const name: IconName = icon ?? (topic !== undefined ? topicIconName(topic) : 'book');
  const px = PX[size];
  const ring = size === 'sm' ? 'border-2' : 'border-[3px]';
  const shadow = quiet
    ? 'shadow-[0_0_0_2px_var(--color-ink)]'
    : size === 'sm'
      ? 'shadow-[0_0_0_2px_var(--color-ink),2px_3px_0_2px_var(--color-ink)]'
      : 'shadow-[0_0_0_2px_var(--color-ink),3px_4px_0_2px_var(--color-ink)]';
  const style = { width: px, height: px, '--icon-fill': 'var(--color-card)' } as CSSProperties;
  const a11y = title ? { role: 'img' as const, 'aria-label': title } : { 'aria-hidden': true as const };

  return (
    <span
      data-family={fam}
      className={`inline-grid place-items-center shrink-0 rounded-[30%] border-card text-ink ${ring} ${shadow} ${
        topicFamilyClasses(fam).bg
      } ${TILT[tilt]} ${className}`}
      style={style}
      {...a11y}
    >
      <Icon name={name} size={Math.round(px * 0.58)} />
    </span>
  );
}
