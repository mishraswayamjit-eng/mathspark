import ListRow from '@/components/ui/ListRow';

// One tappable row: emoji tile, title, one line of help, chevron. Used for the
// content on a topic page and for the "More ways to learn" links on Learn.
// It is the shared ListRow; kept under this name for the screens that already use it.

export interface TopicLinkRowProps {
  href: string;
  emoji: string;
  title: string;
  sub: string;
}

export default function TopicLinkRow({ href, emoji, title, sub }: TopicLinkRowProps) {
  return <ListRow href={href} emoji={emoji} title={title} sub={sub} />;
}
