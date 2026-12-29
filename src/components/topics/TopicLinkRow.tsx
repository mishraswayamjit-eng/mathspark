import ListRow from '@/components/ui/ListRow';
import type { GlyphValue } from '@/components/ui/Glyph';

// One tappable row: a drawn icon in a tile, title, one line of help, chevron.
// It is the shared ListRow; kept under this name for any screen that uses it.

export interface TopicLinkRowProps {
  href: string;
  /** A drawn icon name (src/components/ui/Icon.tsx) or an element. */
  icon: GlyphValue;
  title: string;
  sub: string;
}

export default function TopicLinkRow({ href, icon, title, sub }: TopicLinkRowProps) {
  return <ListRow href={href} icon={icon} title={title} sub={sub} />;
}
